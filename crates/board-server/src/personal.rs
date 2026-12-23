//! The personal templates of the signed-in owners (change `personal-page-templates`, design D1 to
//! D7): one-page `.ttufx` files kept under the account that made them, at `/templates`, apart from
//! the boards and from the catalogue. Every route checks the session, its CSRF token and, on a
//! write, the origin, before it reads a body.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::Hub;
use crate::documents::{ImportSlot, caller, forbidden, unavailable};
use crate::session::answer;
use crate::store::TemplateFile;

/// `response` with the headers of every template route (design D3).
fn with_headers(mut response: Response) -> Response {
    let headers = response.headers_mut();
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-cache"),
    );
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    response
}

/// The code of a refused answer, kept on the response for its log line (design D6).
#[derive(Clone)]
struct Refusal(String);

/// A refusal of a template route: `status` and its `code`, with the headers of the routes.
fn refused(status: StatusCode, code: &str) -> Response {
    let mut response = with_headers(answer(status, json!({ "code": code })));
    response.extensions_mut().insert(Refusal(code.to_owned()));
    response
}

/// `response` of the write route `route`, a refusal logged as `personal-template-refused` with
/// its route and reason only (design D6).
fn logged(route: &str, response: Response) -> Response {
    if let Some(Refusal(reason)) = response.extensions().get::<Refusal>() {
        crate::log::info(
            "personal-template-refused",
            json!({ "route": route, "reason": reason }),
        );
    }
    response
}

/// Logs the event `personal-template-<action>` of the template `id`, with the size of its file
/// when one was written (design D6): never a title, a page name, a text or an owner.
fn log_event(action: &str, id: &str, bytes: Option<usize>) {
    let mut fields = json!({ "id": id });
    if let Some(bytes) = bytes {
        fields["bytes"] = json!(bytes);
    }
    crate::log::info(&format!("personal-template-{action}"), fields);
}

/// An answer of a template route: `status` and the JSON `body`, with the headers of the routes.
fn answered(status: StatusCode, body: serde_json::Value) -> Response {
    with_headers(answer(status, body))
}

/// `GET /templates` (design D3): the templates of the caller, the most recently changed first.
pub(crate) async fn list(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some(owner) = caller(&hub, &headers, false).await else {
        return with_headers(forbidden());
    };
    let store = Arc::clone(&hub.store);
    let Ok(Ok(templates)) =
        tokio::task::spawn_blocking(move || store.personal_templates(owner)).await
    else {
        return with_headers(unavailable());
    };
    let templates: Vec<serde_json::Value> = templates
        .iter()
        .map(|t| {
            json!({
                "id": t.id,
                "title": t.title,
                "page": t.page,
                "elements": t.elements,
                "images": t.images,
                "sha256": t.sha256,
                "updated": t.updated,
            })
        })
        .collect();
    answered(StatusCode::OK, json!({ "templates": templates }))
}

/// The time of a save for the codec (ISO 8601, UTC, to the second).
fn now_iso() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs()) as i64;
    let (days, rest) = (secs.div_euclid(86_400), secs.rem_euclid(86_400));
    // The civil date of a day count since 1970-01-01 (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z",
        rest / 3600,
        rest % 3600 / 60,
        rest % 60
    )
}

/// `POST /templates` (design D3): a new empty template of the caller, one page "Page 1".
async fn create_unlogged(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let doc = board_model::patch::fold(board_model::Document::default());
    let Ok(bytes) = board_file::encode(
        &doc,
        &Default::default(),
        &now_iso(),
        env!("CARGO_PKG_VERSION"),
    ) else {
        return with_headers(unavailable());
    };
    let file = TemplateFile {
        page: doc
            .pages
            .first()
            .map(|p| p.name.clone())
            .unwrap_or_default(),
        elements: 0,
        images: 0,
        sha256: board_file::asset_id(&bytes),
        bytes,
    };
    stored(&hub, owner, String::new(), file, false).await
}

/// `POST /templates/import` (design D3, D4): a `.ttufx` body becomes a new template of the
/// caller, titled with the file's title.
async fn import_unlogged(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let Some(_slot) = ImportSlot::take(&hub, owner) else {
        return import_running();
    };
    let (file, title) = match checked(&hub, body).await {
        Ok(checked) => checked,
        Err(refusal) => return refusal,
    };
    stored(&hub, owner, title, file, true).await
}

/// The refusal of a file write while an import of the same owner runs (design D4).
fn import_running() -> Response {
    refused(StatusCode::TOO_MANY_REQUESTS, "import-running")
}

/// The refusal of a write with the code `code` of the store: 507 for `disk-full`, else 400.
fn refused_write(code: &str) -> Response {
    if code == "disk-full" {
        refused(StatusCode::INSUFFICIENT_STORAGE, code)
    } else {
        refused(StatusCode::BAD_REQUEST, code)
    }
}

/// The checks of a template file (design D4), shared by every route that stores one: the body
/// read up to the cap, the archive bounds, the one-page decode and the checks of an import. The
/// file and its title (trimmed, cut to `max_title_chars`), or the refusal.
async fn checked(hub: &Hub, body: axum::body::Body) -> Result<(TemplateFile, String), Response> {
    let Ok(bytes) = axum::body::to_bytes(body, hub.config.max_personal_template_bytes).await else {
        return Err(refused(StatusCode::PAYLOAD_TOO_LARGE, "too-large"));
    };
    let bytes = bytes.to_vec();
    let config = hub.config.clone();
    let decoded = tokio::task::spawn_blocking(move || -> Result<_, &'static str> {
        let limits = board_file::Bounds {
            entries: config.max_import_entries,
            unpacked: config.max_import_unpacked_bytes,
        };
        let opened = board_file::decode_template(&bytes, limits).map_err(|e| match e {
            board_file::TemplateError::TooLarge => "too-large-unpacked",
            board_file::TemplateError::NotOnePage => "not-one-page",
            board_file::TemplateError::Open(board_file::OpenError::FileFormatTooNew) => "too-new",
            board_file::TemplateError::Open(board_file::OpenError::InvalidFile) => "invalid-file",
        })?;
        let doc = board_model::patch::fold(opened.document);
        if holds_frames(&doc) {
            return Err("has-frames");
        }
        crate::documents::checked_document(&doc, &opened.assets, config.max_shapes_per_document)?;
        let page = doc.pages.first().ok_or("not-one-page")?;
        let title: String = doc
            .meta
            .title
            .as_deref()
            .unwrap_or_default()
            .trim()
            .chars()
            .take(config.max_title_chars)
            .collect();
        let file = TemplateFile {
            page: page.name.clone(),
            elements: page.shapes.len(),
            images: doc.assets.len(),
            sha256: board_file::asset_id(&bytes),
            bytes,
        };
        Ok((file, title))
    })
    .await;
    match decoded {
        Ok(Ok(checked)) => Ok(checked),
        Ok(Err(code)) => Err(refused(StatusCode::BAD_REQUEST, code)),
        Err(_) => Err(with_headers(unavailable())),
    }
}

/// True when `doc` holds a frame (a shape whose definition is of the Frame family, read from the
/// table of shape definitions, never from the key) or a slide sequence (design D4).
fn holds_frames(doc: &board_model::Document) -> bool {
    !doc.presentation.is_empty()
        || doc.all_shapes().any(|s| {
            board_model::definition(&s.kind).is_some_and(|d| d.family == board_model::Family::Frame)
        })
}

/// Stores `file` as a new template of `owner` titled `title` under a new id, and answers it;
/// the free disk is checked when `uploaded` (a file the owner sent, design D4).
async fn stored(
    hub: &Arc<Hub>,
    owner: i64,
    title: String,
    file: TemplateFile,
    uploaded: bool,
) -> Response {
    let size = file.bytes.len();
    loop {
        let id = crate::documents::drawn_name();
        let store = Arc::clone(&hub.store);
        let shared = Arc::clone(hub);
        let (key, title, file) = (id.clone(), title.clone(), file.clone());
        match tokio::task::spawn_blocking(move || {
            let config = &shared.config;
            store.add_personal_template(
                &key,
                owner,
                &title,
                &file,
                config.max_personal_templates,
                |size| !uploaded || crate::media::room_for(config, size),
            )
        })
        .await
        {
            Ok(Ok(Ok(true))) => {
                log_event("created", &id, Some(size));
                return answered(StatusCode::OK, json!({ "id": id }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(Ok(false))) => {}
            Ok(Ok(Err(code))) => return refused_write(code),
            _ => return with_headers(unavailable()),
        }
    }
}

/// The answer to an id that is not a template of the caller (design D5).
fn not_found() -> Response {
    refused(StatusCode::NOT_FOUND, "not-found")
}

/// An empty answer `status` with the headers of the routes.
fn empty(status: StatusCode) -> Response {
    with_headers(status.into_response())
}

/// `GET /templates/` (design D3): an empty 404, never the page; it names no template.
pub(crate) async fn listing() -> Response {
    empty(StatusCode::NOT_FOUND)
}

/// `GET /templates/{id}` (design D3): the stored bytes of the template as a `.ttufx` download.
pub(crate) async fn download(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
) -> Response {
    let Some(owner) = caller(&hub, &headers, false).await else {
        return with_headers(forbidden());
    };
    let store = Arc::clone(&hub.store);
    let key = id.clone();
    let bytes =
        match tokio::task::spawn_blocking(move || store.personal_template_bytes(owner, &key)).await
        {
            Ok(Ok(Some(bytes))) => bytes,
            Ok(Ok(None)) => return not_found(),
            _ => return with_headers(unavailable()),
        };
    let disposition = format!("attachment; filename=\"{id}.ttufx\"");
    with_headers(
        (
            [
                (header::CONTENT_TYPE, "application/zip".to_owned()),
                (header::CONTENT_DISPOSITION, disposition),
            ],
            bytes,
        )
            .into_response(),
    )
}

/// `PUT /templates/{id}` (design D3, D4): replaces the file of the template after the checks of a
/// new one; its title is kept.
async fn save_unlogged(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let Some(_slot) = ImportSlot::take(&hub, owner) else {
        return import_running();
    };
    let (file, _) = match checked(&hub, body).await {
        Ok(checked) => checked,
        Err(refusal) => return refusal,
    };
    let store = Arc::clone(&hub.store);
    let shared = Arc::clone(&hub);
    let (key, size) = (id.clone(), file.bytes.len());
    match tokio::task::spawn_blocking(move || {
        store.replace_personal_template(owner, &key, &file, |size| {
            crate::media::room_for(&shared.config, size)
        })
    })
    .await
    {
        Ok(Ok(Ok(true))) => {
            log_event("saved", &id, Some(size));
            empty(StatusCode::NO_CONTENT)
        }
        Ok(Ok(Ok(false))) => not_found(),
        Ok(Ok(Err(code))) => refused_write(code),
        _ => with_headers(unavailable()),
    }
}

/// The title of a request body, read once the caller is known, up to a small cap (design D4):
/// trimmed, of 1 to `max_title_chars` characters.
async fn title_of(hub: &Hub, body: axum::body::Body) -> Option<String> {
    // A JSON escape spends at most six bytes on a character.
    let cap = hub
        .config
        .max_title_chars
        .saturating_mul(6)
        .saturating_add(64);
    let body = axum::body::to_bytes(body, cap).await.ok()?;
    serde_json::from_slice::<serde_json::Value>(&body)
        .ok()
        .and_then(|v| v["title"].as_str().map(|t| t.trim().to_owned()))
        .filter(|t| (1..=hub.config.max_title_chars).contains(&t.chars().count()))
}

/// `PUT /templates/{id}/title` (design D3): sets the title of the template.
async fn rename_unlogged(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let Some(title) = title_of(&hub, body).await else {
        return refused(StatusCode::BAD_REQUEST, "bad-title");
    };
    let store = Arc::clone(&hub.store);
    let key = id.clone();
    match tokio::task::spawn_blocking(move || store.rename_personal_template(owner, &key, &title))
        .await
    {
        Ok(Ok(true)) => {
            log_event("renamed", &id, None);
            empty(StatusCode::NO_CONTENT)
        }
        Ok(Ok(false)) => not_found(),
        _ => with_headers(unavailable()),
    }
}

/// `POST /templates/{id}/duplicate` (design D3): a new template of the caller holding a copy of
/// the file, titled as the page sends it.
async fn duplicate_unlogged(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let Some(title) = title_of(&hub, body).await else {
        return refused(StatusCode::BAD_REQUEST, "bad-title");
    };
    loop {
        let copy = crate::documents::drawn_name();
        let store = Arc::clone(&hub.store);
        let (source, key, title) = (id.clone(), copy.clone(), title.clone());
        let shared = Arc::clone(&hub);
        match tokio::task::spawn_blocking(move || {
            let config = &shared.config;
            store.duplicate_personal_template(
                &source,
                &key,
                owner,
                &title,
                config.max_personal_templates,
                |size| crate::media::room_for(config, size),
            )
        })
        .await
        {
            Ok(Ok(Ok(Some(true)))) => {
                log_event("duplicated", &copy, None);
                return answered(StatusCode::OK, json!({ "id": copy }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(Ok(Some(false)))) => {}
            Ok(Ok(Ok(None))) => return not_found(),
            Ok(Ok(Err(code))) => return refused_write(code),
            _ => return with_headers(unavailable()),
        }
    }
}

/// `DELETE /templates/{id}` (design D3): removes the template for good.
async fn delete_unlogged(
    Path(id): Path<String>,
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let store = Arc::clone(&hub.store);
    let key = id.clone();
    match tokio::task::spawn_blocking(move || store.delete_personal_template(owner, &key)).await {
        Ok(Ok(true)) => {
            log_event("deleted", &id, None);
            empty(StatusCode::NO_CONTENT)
        }
        Ok(Ok(false)) => not_found(),
        _ => with_headers(unavailable()),
    }
}

/// `POST /templates`, its refusals logged (design D6).
pub(crate) async fn create(state: State<Arc<Hub>>, headers: HeaderMap) -> Response {
    logged("create", create_unlogged(state, headers).await)
}

/// `POST /templates/import`, its refusals logged (design D6).
pub(crate) async fn import(
    state: State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    logged("import", import_unlogged(state, headers, body).await)
}

/// `PUT /templates/{id}`, its refusals logged (design D6).
pub(crate) async fn save(
    id: Path<String>,
    state: State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    logged("save", save_unlogged(id, state, headers, body).await)
}

/// `PUT /templates/{id}/title`, its refusals logged (design D6).
pub(crate) async fn rename(
    id: Path<String>,
    state: State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    logged("rename", rename_unlogged(id, state, headers, body).await)
}

/// `POST /templates/{id}/duplicate`, its refusals logged (design D6).
pub(crate) async fn duplicate(
    id: Path<String>,
    state: State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    logged(
        "duplicate",
        duplicate_unlogged(id, state, headers, body).await,
    )
}

/// `DELETE /templates/{id}`, its refusals logged (design D6).
pub(crate) async fn delete(
    id: Path<String>,
    state: State<Arc<Hub>>,
    headers: HeaderMap,
) -> Response {
    logged("delete", delete_unlogged(id, state, headers).await)
}

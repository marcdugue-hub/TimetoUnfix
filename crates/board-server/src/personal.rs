//! The personal templates of the signed-in owners (change `personal-page-templates`, design D1 to
//! D7): one-page `.ttufx` files kept under the account that made them, at `/templates`, apart from
//! the boards and from the catalogue. Every route checks the session, its CSRF token and, on a
//! write, the origin, before it reads a body.

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::Response;
use serde_json::json;

use crate::Hub;
use crate::documents::{caller, forbidden, unavailable};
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

/// A refusal of a template route: `status` and its `code`, with the headers of the routes.
fn refused(status: StatusCode, code: &str) -> Response {
    with_headers(answer(status, json!({ "code": code })))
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
pub(crate) async fn create(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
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
        page: doc.pages.first().map(|p| p.name.clone()).unwrap_or_default(),
        elements: 0,
        images: 0,
        sha256: board_file::asset_id(&bytes),
        bytes,
    };
    stored(&hub, owner, String::new(), file).await
}

/// `POST /templates/import` (design D3, D4): a `.ttufx` body becomes a new template of the
/// caller, titled with the file's title.
pub(crate) async fn import(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return with_headers(forbidden());
    };
    let (file, title) = match checked(&hub, body).await {
        Ok(checked) => checked,
        Err(refusal) => return refusal,
    };
    stored(&hub, owner, title, file).await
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
            board_file::TemplateError::Open(board_file::OpenError::FileFormatTooNew) => {
                "too-new"
            }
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
            board_model::definition(&s.kind)
                .is_some_and(|d| d.family == board_model::Family::Frame)
        })
}

/// Stores `file` as a new template of `owner` titled `title` under a new id, and answers it.
async fn stored(hub: &Arc<Hub>, owner: i64, title: String, file: TemplateFile) -> Response {
    loop {
        let id = crate::documents::drawn_name();
        let store = Arc::clone(&hub.store);
        let (key, title, file) = (id.clone(), title.clone(), file.clone());
        match tokio::task::spawn_blocking(move || {
            store.add_personal_template(&key, owner, &title, &file)
        })
        .await
        {
            Ok(Ok(true)) => return answered(StatusCode::OK, json!({ "id": id })),
            // A clash, practically impossible, draws again.
            Ok(Ok(false)) => {}
            _ => return with_headers(unavailable()),
        }
    }
}


//! The guest and reader links of a document (change `guest-links`, design D1, D2): the routes a
//! signed-in owner of the document calls to read and set them. A token is never logged.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::Hub;
use crate::session;
use crate::store::Link;

/// The token of the link `kind` (`guest` or `reader`) of `board`, for the operator's command
/// `board-server link` (change `guest-links`, design D7b): the board is stored as an empty
/// document when it is not stored, and the link is made to share every page of the document when
/// it does not exist; an existing link keeps its token and pages. Nothing is logged.
pub fn operator_link(config: &crate::Config, board: &str, kind: &str) -> std::io::Result<String> {
    if !KINDS.contains(&kind) {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "the kind of a link is guest or reader",
        ));
    }
    let store = crate::store::Store::open(std::path::Path::new(&config.data_dir))?;
    let doc = match store.load(board)? {
        Some(stored) => stored.doc,
        None => {
            let doc = board_model::patch::fold(board_model::Document::default());
            store.save(
                board,
                &crate::store::Stored {
                    seq: 0,
                    seeds: Vec::new(),
                    doc: doc.clone(),
                },
            )?;
            doc
        }
    };
    if let Some(link) = store.links(board)?.into_iter().find(|l| l.kind == kind) {
        return Ok(link.token);
    }
    let pages: Vec<String> = doc.pages.iter().map(|p| p.id.0.clone()).collect();
    Ok(store
        .set_link(board, kind, &pages, &session::drawn_token())?
        .token)
}

/// The two kinds of link.
pub(crate) const KINDS: [&str; 2] = ["guest", "reader"];

/// A JSON answer that no cache keeps (design D1).
pub(crate) fn answer(status: StatusCode, body: Value) -> Response {
    let mut response = (
        status,
        [(header::CONTENT_TYPE, "application/json")],
        body.to_string(),
    )
        .into_response();
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

fn forbidden() -> Response {
    answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }))
}

fn unavailable() -> Response {
    answer(
        StatusCode::SERVICE_UNAVAILABLE,
        json!({ "code": "unavailable" }),
    )
}

/// The JSON of a link.
pub(crate) fn link_json(link: &Link) -> Value {
    json!({ "token": link.token, "pages": link.pages })
}

/// The account id of the signed-in owner of `board` the request comes from (design D2): its
/// session, the `X-CSRF-Token` of that session, and the server's `Origin` (required when
/// `origin_required`, else checked only when one is sent); `None` otherwise.
pub(crate) async fn owner_request(
    hub: &Hub,
    headers: &HeaderMap,
    board: &str,
    origin_required: bool,
) -> Option<i64> {
    let (_, session) = session::with_csrf(hub, headers).await?;
    let sent = headers.contains_key(header::ORIGIN);
    if (origin_required || sent) && !session::same_origin(hub, headers) {
        return None;
    }
    let store = Arc::clone(&hub.store);
    let (board, owner) = (board.to_owned(), session.owner);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    matches!(
        tokio::task::spawn_blocking(move || store.is_owner(&board, owner, admin.as_deref())).await,
        Ok(Ok(true))
    )
    .then_some(owner)
}

/// The ids of the pages the document `board` holds now: the room's when it is loaded, else the
/// stored document's (design D2); none for a board that is not stored.
pub(crate) async fn held_pages(hub: &Hub, board: &str) -> Vec<String> {
    let room = hub.boards.lock().await.get(board).map(Arc::clone);
    if let Some(room) = room {
        return room
            .lock()
            .await
            .doc
            .pages
            .iter()
            .map(|p| p.id.0.clone())
            .collect();
    }
    let store = Arc::clone(&hub.store);
    let key = board.to_owned();
    match tokio::task::spawn_blocking(move || store.load(&key)).await {
        Ok(Ok(Some(stored))) => stored.doc.pages.iter().map(|p| p.id.0.clone()).collect(),
        _ => Vec::new(),
    }
}

/// True when `pages` is a non-empty list of ids of `held`, without duplicates (design D2).
fn valid_pages(pages: &[String], held: &[String]) -> bool {
    let unique: std::collections::BTreeSet<&String> = pages.iter().collect();
    !pages.is_empty() && unique.len() == pages.len() && pages.iter().all(|p| held.contains(p))
}

/// `GET /board/{name}/links` (design D2): the guest and reader links of the board.
pub(crate) async fn read(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, false).await.is_none() {
        return forbidden();
    }
    let store = Arc::clone(&hub.store);
    let Ok(Ok(links)) = tokio::task::spawn_blocking(move || store.links(&name)).await else {
        return unavailable();
    };
    let of = |kind: &str| {
        links
            .iter()
            .find(|l| l.kind == kind)
            .map_or(Value::Null, link_json)
    };
    answer(
        StatusCode::OK,
        json!({ "guest": of("guest"), "reader": of("reader") }),
    )
}

/// `PUT /board/{name}/links/{kind}` (design D2): creates the link (a new token) or sets its pages.
pub(crate) async fn set(
    State(hub): State<Arc<Hub>>,
    Path((name, kind)): Path<(String, String)>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if !KINDS.contains(&kind.as_str()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    let pages: Option<Vec<String>> = serde_json::from_slice::<Value>(&body)
        .ok()
        .and_then(|v| serde_json::from_value(v["pages"].clone()).ok());
    let held = held_pages(&hub, &name).await;
    let Some(pages) = pages.filter(|pages| valid_pages(pages, &held)) else {
        return answer(StatusCode::BAD_REQUEST, json!({ "code": "bad-pages" }));
    };
    let store = Arc::clone(&hub.store);
    let (board, k) = (name.clone(), kind.clone());
    let token = session::drawn_token();
    let Ok(Ok(link)) =
        tokio::task::spawn_blocking(move || store.set_link(&board, &k, &pages, &token)).await
    else {
        return unavailable();
    };
    // The participants of that link get their new pages and view at once (design D6).
    let room = hub.boards.lock().await.get(&name).map(Arc::clone);
    if let Some(room) = room {
        room.lock().await.set_link_pages(&kind, &link.pages);
    }
    crate::log::info("link-set", json!({ "board": name, "kind": kind }));
    answer(StatusCode::OK, link_json(&link))
}

/// `POST /board/{name}/links/{kind}/new` (design D2, D6): a new token for the link, its pages
/// kept; the participants of the old token are closed with `link-revoked`.
pub(crate) async fn regenerate(
    State(hub): State<Arc<Hub>>,
    Path((name, kind)): Path<(String, String)>,
    headers: HeaderMap,
) -> Response {
    if !KINDS.contains(&kind.as_str()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    let store = Arc::clone(&hub.store);
    let (board, k) = (name.clone(), kind.clone());
    let token = session::drawn_token();
    let link = match tokio::task::spawn_blocking(move || store.new_token(&board, &k, &token)).await
    {
        Ok(Ok(Some(link))) => link,
        Ok(Ok(None)) => return answer(StatusCode::NOT_FOUND, json!({ "code": "no-link" })),
        _ => return unavailable(),
    };
    let room = hub.boards.lock().await.get(&name).map(Arc::clone);
    if let Some(room) = room {
        room.lock().await.revoke(&kind);
    }
    crate::log::info("link-new", json!({ "board": name, "kind": kind }));
    answer(StatusCode::OK, link_json(&link))
}

//! The documents page of a signed-in owner (change `documents-page`, design D2): the routes that
//! list, create, rename, duplicate, delete, restore and delete forever its boards. Every route
//! checks the session, its CSRF token and the origin, then the owner, then the state of the board.

use std::sync::Arc;

use axum::extract::{RawQuery, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::Hub;
use crate::session::{answer, same_origin, with_csrf};
use crate::store::Listed;

pub(crate) fn forbidden() -> Response {
    answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }))
}

pub(crate) fn unavailable() -> Response {
    answer(
        StatusCode::SERVICE_UNAVAILABLE,
        json!({ "code": "unavailable" }),
    )
}

/// The account of the signed-in owner a request comes from (design D2): its session, the
/// `X-CSRF-Token` of that session, and the server's `Origin` (required when `origin_required`,
/// else checked only when one is sent).
pub(crate) async fn caller(hub: &Hub, headers: &HeaderMap, origin_required: bool) -> Option<i64> {
    let (_, session) = with_csrf(hub, headers).await?;
    let sent = headers.contains_key(header::ORIGIN);
    if (origin_required || sent) && !same_origin(hub, headers) {
        return None;
    }
    Some(session.owner)
}

/// True when a request is a browser opening a page (it accepts HTML).
fn wants_page(headers: &HeaderMap) -> bool {
    headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|accept| accept.contains("text/html"))
}

/// The web page (`index.html` of `web_root`) with the headers of the page's files (design D8).
pub(crate) async fn page(hub: &Hub) -> Response {
    let Some(root) = &hub.config.web_root else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let Ok(html) = tokio::fs::read(std::path::Path::new(root).join("index.html")).await else {
        return StatusCode::NOT_FOUND.into_response();
    };
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/html"),
            (
                header::CONTENT_SECURITY_POLICY,
                crate::CONTENT_SECURITY_POLICY,
            ),
            (header::REFERRER_POLICY, "no-referrer"),
        ],
        html,
    )
        .into_response()
}

/// `GET /` when the server serves the page (design D8): a browser asking the bare root goes to
/// the documents page; an address with a query (a board), or a client asking no HTML, gets the page.
pub(crate) async fn root(
    State(hub): State<Arc<Hub>>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
) -> Response {
    if query.as_deref().is_none_or(str::is_empty) && wants_page(&headers) {
        return (StatusCode::SEE_OTHER, [(header::LOCATION, "/documents")]).into_response();
    }
    page(&hub).await
}

fn listed(boards: &[Listed], date: &str) -> Value {
    boards
        .iter()
        .map(|b| {
            let when = if date == "deleted" {
                b.deleted.unwrap_or_default()
            } else {
                b.updated
            };
            json!({ "name": b.name, "title": b.title, date: when })
        })
        .collect()
}

/// `GET /documents` (design D2): the boards of the caller; a browser opening the address gets
/// the page.
pub(crate) async fn list(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    if wants_page(&headers) && hub.config.web_root.is_some() {
        return page(&hub).await;
    }
    let Some(owner) = caller(&hub, &headers, false).await else {
        return forbidden();
    };
    let store = Arc::clone(&hub.store);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    let Ok(Ok(boards)) =
        tokio::task::spawn_blocking(move || store.documents(owner, admin.as_deref())).await
    else {
        return unavailable();
    };
    answer(
        StatusCode::OK,
        json!({
            "mine": listed(&boards.mine, "updated"),
            "shared": listed(&boards.shared, "updated"),
            "trash": listed(&boards.trash, "deleted"),
        }),
    )
}

/// `POST /documents` (design D4): creates a board of the caller.
pub(crate) async fn create(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    let doc = board_model::patch::fold(board_model::Document::default());
    loop {
        let name = drawn_name();
        let store = Arc::clone(&hub.store);
        let (key, doc) = (name.clone(), doc.clone());
        match tokio::task::spawn_blocking(move || store.create_board(&key, owner, &doc, &[])).await
        {
            Ok(Ok(true)) => {
                crate::log::info("board-created", json!({ "board": name }));
                return answer(StatusCode::OK, json!({ "name": name }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(false)) => {}
            _ => return unavailable(),
        }
    }
}

/// The name of a new board (design D4): 16 bytes of the OS in base64url, 22 characters.
pub(crate) fn drawn_name() -> String {
    use base64::Engine;
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).expect("the random source of the OS");
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

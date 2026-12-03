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

/// The two kinds of link.
pub(crate) const KINDS: [&str; 2] = ["guest", "reader"];

/// A JSON answer that no cache keeps (design D1).
fn answer(status: StatusCode, body: Value) -> Response {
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

/// True when the request comes from a signed-in owner of `board` (design D2): its session, the
/// `X-CSRF-Token` of that session, and the server's `Origin` (required when `origin_required`,
/// else checked only when one is sent).
async fn owner_request(hub: &Hub, headers: &HeaderMap, board: &str, origin_required: bool) -> bool {
    let Some((_, session)) = session::current(hub, headers).await else {
        return false;
    };
    let csrf = headers.get("x-csrf-token").and_then(|v| v.to_str().ok());
    if csrf != Some(session.csrf.as_str()) {
        return false;
    }
    let sent = headers.contains_key(header::ORIGIN);
    if (origin_required || sent) && !session::same_origin(hub, headers) {
        return false;
    }
    let store = Arc::clone(&hub.store);
    let (board, owner) = (board.to_owned(), session.owner);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    matches!(
        tokio::task::spawn_blocking(move || store.is_owner(&board, owner, admin.as_deref())).await,
        Ok(Ok(true))
    )
}

/// `GET /board/{name}/links` (design D2): the guest and reader links of the board.
pub(crate) async fn read(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if !owner_request(&hub, &headers, &name, false).await {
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
    if !owner_request(&hub, &headers, &name, true).await {
        return forbidden();
    }
    let pages: Option<Vec<String>> = serde_json::from_slice::<Value>(&body)
        .ok()
        .and_then(|v| serde_json::from_value(v["pages"].clone()).ok());
    let Some(pages) = pages else {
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
    crate::log::info("link-set", json!({ "board": name, "kind": kind }));
    answer(StatusCode::OK, link_json(&link))
}

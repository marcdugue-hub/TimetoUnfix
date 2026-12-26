//! The previews of the boards on the documents page (change `board-thumbnails`, design D3, D4):
//! `GET` and `PUT /board/{name}/thumbnail?rev=<n>`, for an owner of the board only. The owner
//! check comes before any read of the body; a preview reaches no room and no log line.

use std::sync::Arc;

use axum::extract::{Path, RawQuery, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::Hub;
use crate::documents::{forbidden, unavailable};
use crate::session::{answer, owner_request};

fn refused(status: StatusCode, code: &str) -> Response {
    answer(status, json!({ "code": code }))
}

/// The revision `rev=<n>` of a query.
fn revision(query: Option<&str>) -> Option<u64> {
    query?
        .split('&')
        .find_map(|pair| pair.strip_prefix("rev="))
        .and_then(|n| n.parse().ok())
}

/// The 8-byte signature that starts every PNG.
const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

/// The current revision of board `name` (design D3): the open room's, else the stored one.
async fn current_seq(hub: &Hub, name: &str) -> std::io::Result<u64> {
    let boards = hub.boards.lock().await;
    if let Some(shared) = boards.get(name).map(Arc::clone) {
        let room = shared.lock().await;
        return Ok(room.seq);
    }
    drop(boards);
    let store = Arc::clone(&hub.store);
    let key = name.to_owned();
    tokio::task::spawn_blocking(move || store.stored_seq(&key))
        .await
        .map_err(std::io::Error::other)?
}

/// `GET /board/{name}/thumbnail?rev=<n>` (design D4): the stored PNG of revision `n`.
pub(crate) async fn read(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, false).await.is_none() {
        return forbidden();
    }
    let Some(rev) = revision(query.as_deref()) else {
        return refused(StatusCode::NOT_FOUND, "not-found");
    };
    let store = Arc::clone(&hub.store);
    match tokio::task::spawn_blocking(move || store.thumbnail(&name, rev)).await {
        Ok(Ok(Some(png))) => {
            let mut response = (StatusCode::OK, png).into_response();
            let headers = response.headers_mut();
            headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/png"));
            headers.insert(
                header::X_CONTENT_TYPE_OPTIONS,
                HeaderValue::from_static("nosniff"),
            );
            // The address holds the revision: a cached answer is never stale.
            headers.insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("private, max-age=31536000, immutable"),
            );
            headers.insert(
                header::CONTENT_SECURITY_POLICY,
                HeaderValue::from_static("default-src 'none'"),
            );
            response
        }
        Ok(Ok(None)) => refused(StatusCode::NOT_FOUND, "not-found"),
        _ => unavailable(),
    }
}

/// `PUT /board/{name}/thumbnail?rev=<n>` (design D4): stores a PNG, or a blank preview for an
/// empty body.
pub(crate) async fn store(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    let Some(rev) = revision(query.as_deref()) else {
        return refused(StatusCode::BAD_REQUEST, "bad-thumbnail");
    };
    let Ok(bytes) = axum::body::to_bytes(body, hub.config.max_thumbnail_bytes).await else {
        return refused(StatusCode::BAD_REQUEST, "bad-thumbnail");
    };
    if !bytes.is_empty() && !bytes.starts_with(&PNG_SIGNATURE) {
        return refused(StatusCode::BAD_REQUEST, "bad-thumbnail");
    }
    // Storing a preview reaches no room: the room is only read for its revision.
    let Ok(current) = current_seq(&hub, &name).await else {
        return unavailable();
    };
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let png = (!bytes.is_empty()).then(|| bytes.to_vec());
    match tokio::task::spawn_blocking(move || {
        store.put_thumbnail(&key, rev, png.as_deref(), current)
    })
    .await
    {
        Ok(Ok(false)) => refused(StatusCode::CONFLICT, "stale"),
        Ok(Ok(true)) => {
            crate::log::info("thumbnail-stored", json!({ "board": name, "rev": rev }));
            StatusCode::NO_CONTENT.into_response()
        }
        _ => unavailable(),
    }
}

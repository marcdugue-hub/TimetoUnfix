//! The versions of an online document (change `document-versions`, design D4 to D7): the routes
//! that list and restore them, for the owners of the board only.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::json;

use crate::Hub;
use crate::documents::{forbidden, refused_in_trash, unavailable};
use crate::session::{answer, owner_request};

fn not_yet() -> Response {
    answer(StatusCode::NOT_IMPLEMENTED, json!({ "code": "not-yet" }))
}

/// `GET /board/{name}/versions` (design D4): the versions of the board, newest first.
pub(crate) async fn list(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, false).await.is_none() {
        return forbidden();
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    not_yet()
}

fn no_version() -> Response {
    answer(StatusCode::NOT_FOUND, json!({ "code": "no-version" }))
}

/// `POST /board/{name}/versions/{id}/restore` (design D5): makes version `id` the board's document.
pub(crate) async fn restore(
    State(hub): State<Arc<Hub>>,
    Path((name, id)): Path<(String, String)>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    let Ok(id) = id.parse::<i64>() else {
        return no_version();
    };
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let version = match tokio::task::spawn_blocking(move || store.version(&key, id)).await {
        Ok(Ok(Some(doc))) => doc,
        Ok(Ok(None)) => return no_version(),
        _ => return unavailable(),
    };
    let _ = version;
    not_yet()
}

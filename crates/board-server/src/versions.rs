//! The versions of an online document (change `document-versions`, design D4 to D7): the routes
//! that list and restore them, for the owners of the board only.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::json;

use crate::Hub;
use crate::documents::{forbidden, refused_in_trash};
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

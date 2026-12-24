//! The previews of the boards on the documents page (change `board-thumbnails`, design D3, D4):
//! `GET` and `PUT /board/{name}/thumbnail?rev=<n>`, for an owner of the board only.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};

use crate::Hub;
use crate::documents::forbidden;
use crate::session::owner_request;

/// `GET /board/{name}/thumbnail?rev=<n>`.
pub(crate) async fn read(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, false).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

/// `PUT /board/{name}/thumbnail?rev=<n>`.
pub(crate) async fn store(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

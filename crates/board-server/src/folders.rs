//! The folders of the signed-in owners on the documents page (change `board-folders`, design D4):
//! create, rename and delete a folder, and move a board into one. Every route checks the
//! session, its CSRF token and the server's origin before it reads a body.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};

use crate::Hub;
use crate::documents::{caller, forbidden};

/// `POST /folders` (design D4).
pub(crate) async fn create(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    _body: axum::body::Body,
) -> Response {
    if caller(&hub, &headers, true).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

/// `PUT /folders/{id}/name` (design D4).
pub(crate) async fn rename(
    State(hub): State<Arc<Hub>>,
    Path(_id): Path<String>,
    headers: HeaderMap,
    _body: axum::body::Body,
) -> Response {
    if caller(&hub, &headers, true).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

/// `DELETE /folders/{id}` (design D4).
pub(crate) async fn delete(
    State(hub): State<Arc<Hub>>,
    Path(_id): Path<String>,
    headers: HeaderMap,
) -> Response {
    if caller(&hub, &headers, true).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

/// `PUT /board/{name}/folder` (design D4).
pub(crate) async fn move_board(
    State(hub): State<Arc<Hub>>,
    Path(_name): Path<String>,
    headers: HeaderMap,
    _body: axum::body::Body,
) -> Response {
    if caller(&hub, &headers, true).await.is_none() {
        return forbidden();
    }
    StatusCode::NOT_IMPLEMENTED.into_response()
}

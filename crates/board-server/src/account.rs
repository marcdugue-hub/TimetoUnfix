//! The deletion of an owner's account (change `account-deletion-privacy`, design D3 to D7):
//! `DELETE /auth/account`, the session's account, its sessions, the boards it owns alone and its
//! rows, for good.

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::json;

use crate::Hub;
use crate::session::{answer, checked};

/// `DELETE /auth/account` (design D3): refused 403 `forbidden` without the session, its CSRF
/// token and the server's origin.
pub(crate) async fn delete(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some((_, _session)) = checked(&hub, &headers).await else {
        return answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }));
    };
    answer(
        StatusCode::NOT_IMPLEMENTED,
        json!({ "code": "not-implemented" }),
    )
}

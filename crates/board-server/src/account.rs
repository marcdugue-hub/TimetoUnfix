//! The deletion of an owner's account (change `account-deletion-privacy`, design D3 to D7):
//! `DELETE /auth/account`, the session's account, its sessions, the boards it owns alone and its
//! rows, for good.

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::json;

use crate::Hub;
use crate::session::{SESSION_COOKIE, answer, checked, now_seconds, set_cookie};
use crate::store::Session;

fn unavailable() -> Response {
    answer(
        StatusCode::SERVICE_UNAVAILABLE,
        json!({ "code": "unavailable" }),
    )
}

/// True when the owner of `session` entered its credentials at the provider no more than
/// `reauth_seconds` ago (change `privacy-reauth-retention`, design D2): decided from the stored
/// session only, never from the request.
fn fresh(session: &Session, reauth_seconds: u64) -> bool {
    session
        .authenticated_at
        .is_some_and(|at| now_seconds() - at <= reauth_seconds as i64)
}

/// `DELETE /auth/account` (design D3): refused 403 `forbidden` without the session, its CSRF
/// token and the server's origin; else the account's sessions end, the boards it owns alone are
/// removed for good, and the answer is 204 with the session cookie cleared.
pub(crate) async fn delete(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some((_, session)) = checked(&hub, &headers).await else {
        return answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }));
    };
    // After the session, CSRF and origin checks, before any change (change
    // `privacy-reauth-retention`, design D3); the line names no address, name nor id.
    if !fresh(&session, hub.config.reauth_seconds) {
        crate::log::info("account-delete-reauth", json!({}));
        return answer(StatusCode::FORBIDDEN, json!({ "code": "reauth-required" }));
    }
    let owner = session.owner;
    // Under the lock of the rooms (the order of a join), so that no join of the account
    // interleaves.
    let mut boards = hub.boards.lock().await;
    // 1. The sessions: no other tab of the account acts during the deletion.
    let store = Arc::clone(&hub.store);
    if !matches!(
        tokio::task::spawn_blocking(move || store.end_sessions(owner)).await,
        Ok(Ok(()))
    ) {
        return unavailable();
    }
    // 2. The boards owned alone, removed as a board deleted forever.
    let store = Arc::clone(&hub.store);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    let Ok(Ok(owned)) =
        tokio::task::spawn_blocking(move || store.account_boards(owner, admin.as_deref())).await
    else {
        return unavailable();
    };
    for name in &owned.alone {
        if let Some(shared) = boards.remove(name) {
            let mut room = shared.lock().await;
            // Never written back: neither a scheduled snapshot nor the idle unload writes it.
            room.removed = true;
            room.dirty = false;
            room.close_removed();
        }
        let store = Arc::clone(&hub.store);
        let key = name.clone();
        let removed = tokio::task::spawn_blocking(move || {
            if !store.in_trash(&key)? {
                store.trash(&key)?;
            }
            store.remove_board(&key)
        })
        .await;
        if !matches!(removed, Ok(Ok(()))) {
            return unavailable();
        }
        crate::log::info(
            "board-removed",
            json!({ "board": name, "reason": "account" }),
        );
    }
    // 3. The account, in one transaction.
    let store = Arc::clone(&hub.store);
    if !matches!(
        tokio::task::spawn_blocking(move || store.forget_owner(owner)).await,
        Ok(Ok(()))
    ) {
        return unavailable();
    }
    // The account's connections to the boards it shared close; the others stay.
    for name in &owned.shared {
        if let Some(room) = boards.get(name) {
            room.lock().await.close_owner(owner, "sign-in-required");
        }
    }
    drop(boards);
    // No address, name nor account id in the line (design D7).
    crate::log::info(
        "account-deleted",
        json!({ "removed": owned.alone.len(), "left": owned.shared.len() }),
    );
    let mut response = StatusCode::NO_CONTENT.into_response();
    if let Ok(value) = HeaderValue::from_str(&set_cookie(SESSION_COOKIE, "", 0)) {
        response.headers_mut().insert(header::SET_COOKIE, value);
    }
    response
}

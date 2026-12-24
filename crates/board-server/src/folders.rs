//! The folders of the signed-in owners on the documents page (change `board-folders`, design D4):
//! create, rename and delete a folder, and move a board into one. Every route checks the
//! session, its CSRF token and the server's origin before it reads a body.

use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::Hub;
use crate::documents::{caller, drawn_name, forbidden, refused_in_trash, unavailable};
use crate::session::{answer, owner_request};

/// The JSON body of a folder route, read up to the cap of a title (a JSON escape spends at most
/// six bytes on a character); `None` when it is larger or not JSON.
async fn json_of(hub: &Hub, body: axum::body::Body) -> Option<Value> {
    let cap = hub
        .config
        .max_title_chars
        .saturating_mul(6)
        .saturating_add(64);
    let body = axum::body::to_bytes(body, cap).await.ok()?;
    serde_json::from_slice::<Value>(&body).ok()
}

/// The folder name of a request body (design D4): trimmed, of 1 to `max_title_chars` characters.
async fn name_of(hub: &Hub, body: axum::body::Body) -> Option<String> {
    json_of(hub, body)
        .await
        .and_then(|v| v["name"].as_str().map(|n| n.trim().to_owned()))
        .filter(|n| (1..=hub.config.max_title_chars).contains(&n.chars().count()))
}

fn refused(status: StatusCode, code: &str) -> Response {
    answer(status, json!({ "code": code }))
}

/// Another owner's folder and an unknown one get the same answer (design D4).
fn not_found() -> Response {
    refused(StatusCode::NOT_FOUND, "not-found")
}

/// `POST /folders` (design D4): a new folder of the caller.
pub(crate) async fn create(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    let Some(name) = name_of(&hub, body).await else {
        return refused(StatusCode::BAD_REQUEST, "bad-folder-name");
    };
    loop {
        let id = drawn_name();
        let store = Arc::clone(&hub.store);
        let (key, name) = (id.clone(), name.clone());
        let max = hub.config.max_folders_per_owner;
        match tokio::task::spawn_blocking(move || store.create_folder(owner, &key, &name, max))
            .await
        {
            Ok(Ok(Ok(true))) => {
                // Ids only: never a folder name, an owner name nor an owner id (Security).
                crate::log::info("folder-created", json!({ "folder": id }));
                return answer(StatusCode::OK, json!({ "id": id }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(Ok(false))) => {}
            Ok(Ok(Err(code))) => return refused(StatusCode::BAD_REQUEST, code),
            _ => return unavailable(),
        }
    }
}

/// The refusal of the store's code `code` for a folder route (design D4).
fn refused_folder(code: &str) -> Response {
    if code == "not-found" {
        not_found()
    } else {
        refused(StatusCode::BAD_REQUEST, code)
    }
}

/// `PUT /folders/{id}/name` (design D4): renames a custom folder of the caller.
pub(crate) async fn rename(
    State(hub): State<Arc<Hub>>,
    Path(id): Path<String>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    let Some(name) = name_of(&hub, body).await else {
        return refused(StatusCode::BAD_REQUEST, "bad-folder-name");
    };
    let store = Arc::clone(&hub.store);
    let key = id.clone();
    match tokio::task::spawn_blocking(move || store.rename_folder(owner, &key, &name)).await {
        Ok(Ok(Ok(()))) => {
            crate::log::info("folder-renamed", json!({ "folder": id }));
            StatusCode::NO_CONTENT.into_response()
        }
        Ok(Ok(Err(code))) => refused_folder(code),
        _ => unavailable(),
    }
}

/// `DELETE /folders/{id}` (design D4): deletes a custom folder of the caller, its boards back in
/// the default folder.
pub(crate) async fn delete(
    State(hub): State<Arc<Hub>>,
    Path(id): Path<String>,
    headers: HeaderMap,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    let store = Arc::clone(&hub.store);
    let key = id.clone();
    match tokio::task::spawn_blocking(move || store.delete_folder(owner, &key)).await {
        Ok(Ok(Ok(returned))) => {
            crate::log::info(
                "folder-deleted",
                json!({ "folder": id, "boards": returned }),
            );
            StatusCode::NO_CONTENT.into_response()
        }
        Ok(Ok(Err(code))) => refused_folder(code),
        _ => unavailable(),
    }
}

/// `PUT /board/{name}/folder` (design D4): moves a board of the caller, its creator, into one of
/// its folders.
pub(crate) async fn move_board(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    let store = Arc::clone(&hub.store);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    let key = name.clone();
    match tokio::task::spawn_blocking(move || store.creator(&key, admin.as_deref())).await {
        Ok(Ok(Some(creator))) if creator == owner => {}
        Ok(Ok(_)) => return forbidden(),
        _ => return unavailable(),
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    let Some(folder) = json_of(&hub, body)
        .await
        .and_then(|v| v["folder"].as_str().map(str::to_owned))
    else {
        return not_found();
    };
    let store = Arc::clone(&hub.store);
    let (key, into) = (name.clone(), folder.clone());
    match tokio::task::spawn_blocking(move || store.move_board(&key, owner, &into)).await {
        Ok(Ok(true)) => {
            crate::log::info("board-moved", json!({ "board": name, "folder": folder }));
            StatusCode::NO_CONTENT.into_response()
        }
        Ok(Ok(false)) => not_found(),
        _ => unavailable(),
    }
}

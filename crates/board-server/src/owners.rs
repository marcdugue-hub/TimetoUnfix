//! The owners of a document (change `co-owners`, design D1 to D3): the routes a signed-in owner
//! of the document calls to read, add and remove its owners. No address, hash or account id is
//! logged.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::Response;
use serde_json::{Value, json};

use crate::Hub;
use crate::session::{answer, owner_request};
use crate::store::ListedOwner;

fn forbidden() -> Response {
    answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }))
}

fn unavailable() -> Response {
    answer(
        StatusCode::SERVICE_UNAVAILABLE,
        json!({ "code": "unavailable" }),
    )
}

/// The answer of the owner routes (design D3): the list of `board` seen by `caller`.
async fn list(hub: &Hub, board: &str, caller: i64) -> Response {
    let store = Arc::clone(&hub.store);
    let key = board.to_owned();
    let Ok(Ok(owners)) = tokio::task::spawn_blocking(move || store.owners(&key)).await else {
        return unavailable();
    };
    let owners: Vec<Value> = owners
        .iter()
        .map(|o: &ListedOwner| {
            json!({
                "id": o.id,
                "name": if o.name.is_empty() { Value::Null } else { Value::from(o.name.clone()) },
                "creator": o.creator,
                "you": o.id == caller,
            })
        })
        .collect();
    answer(StatusCode::OK, json!({ "owners": owners }))
}

/// `GET /board/{name}/owners` (design D3): the owners of the board.
pub(crate) async fn read(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    let Some(caller) = owner_request(&hub, &headers, &name, false).await else {
        return forbidden();
    };
    list(&hub, &name, caller).await
}

/// `POST /board/{name}/owners` (design D1): adds the whitelisted owner of the address of the body.
pub(crate) async fn add(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let Some(caller) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    let email = serde_json::from_slice::<Value>(&body)
        .ok()
        .and_then(|v| v["email"].as_str().map(str::to_owned));
    let Some(email) = email else {
        return answer(StatusCode::BAD_REQUEST, json!({ "code": "bad-request" }));
    };
    let hash = crate::whitelist::email_hash(hub.store.salt(), &email);
    if !hub.whitelist.holds(&hash) {
        return answer(
            StatusCode::BAD_REQUEST,
            json!({ "code": "not-whitelisted" }),
        );
    }
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    match tokio::task::spawn_blocking(move || {
        store.add_owner(&key, caller, &hash, admin.as_deref())
    })
    .await
    {
        Ok(Ok(true)) => {}
        Ok(Ok(false)) => return forbidden(),
        _ => return unavailable(),
    }
    crate::log::info("owner-added", json!({ "board": name }));
    list(&hub, &name, caller).await
}

/// `DELETE /board/{name}/owners/{id}` (design D2): removes the owner `id` from the list.
pub(crate) async fn remove(
    State(hub): State<Arc<Hub>>,
    Path((name, id)): Path<(String, String)>,
    headers: HeaderMap,
) -> Response {
    let Some(caller) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    let Ok(id) = id.parse::<i64>() else {
        return answer(StatusCode::NOT_FOUND, json!({ "code": "no-owner" }));
    };
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    match tokio::task::spawn_blocking(move || store.remove_owner(&key, caller, id)).await {
        Ok(Ok(Ok(()))) => {}
        Ok(Ok(Err("forbidden"))) => return forbidden(),
        Ok(Ok(Err("no-owner"))) => {
            return answer(StatusCode::NOT_FOUND, json!({ "code": "no-owner" }));
        }
        Ok(Ok(Err(code))) => return answer(StatusCode::BAD_REQUEST, json!({ "code": code })),
        _ => return unavailable(),
    }
    // The removed owner's connections close at once, under the lock order of `join` (the rooms,
    // then the room), so that no join of it slips through (design D2).
    {
        let boards = hub.boards.lock().await;
        if let Some(room) = boards.get(&name) {
            room.lock().await.close_owner(id, "not-owner");
        }
    }
    crate::log::info("owner-removed", json!({ "board": name }));
    list(&hub, &name, caller).await
}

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
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let Ok(Ok(rows)) = tokio::task::spawn_blocking(move || store.versions(&key)).await else {
        return unavailable();
    };
    let listed: Vec<_> = rows
        .into_iter()
        .map(|(id, time, kind)| json!({ "id": id, "time": time, "kind": kind }))
        .collect();
    answer(StatusCode::OK, json!({ "versions": listed }))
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
    let boards = hub.boards.lock().await;
    let Some(shared) = boards.get(&name).map(Arc::clone) else {
        // A board nobody has open is restored in storage, under the lock of the rooms.
        let store = Arc::clone(&hub.store);
        let key = name.clone();
        let written = tokio::task::spawn_blocking(move || -> std::io::Result<()> {
            let mut stored = store.load(&key)?.unwrap_or_else(|| crate::store::Stored {
                seq: 0,
                seeds: Vec::new(),
                doc: board_model::patch::fold(board_model::Document::default()),
            });
            store.add_version(&key, "before-restore", &stored.doc, stored.seq)?;
            stored.doc = restored(&stored.doc, version);
            stored.seq += 1;
            store.save(&key, &stored)
        })
        .await;
        drop(boards);
        if !matches!(written, Ok(Ok(()))) {
            return unavailable();
        }
        crate::log::info("version-restored", json!({ "board": name, "version": id }));
        return answer(StatusCode::OK, json!({}));
    };
    let mut room = shared.lock().await;
    // The state before the restore is kept first, so that a failure loses nothing (design D5).
    let store = Arc::clone(&hub.store);
    let (key, before, seq) = (name.clone(), room.doc.clone(), room.seq);
    let kept = tokio::task::spawn_blocking(move || {
        store.add_version(&key, "before-restore", &before, seq)
    })
    .await;
    if !matches!(kept, Ok(Ok(()))) {
        return unavailable();
    }
    let target = restored(&room.doc, version);
    let patch = board_model::patch::replacing(&room.doc, &target, room.seq);
    let seq = room.accept(&patch);
    room.broadcast("server", seq, &patch);
    crate::changed(&hub, &name, &shared, &mut room);
    drop(room);
    crate::write(&hub, &name, &shared).await;
    drop(boards);
    crate::log::info("version-restored", json!({ "board": name, "version": id }));
    answer(StatusCode::OK, json!({}))
}

/// The document of a version with the title and the properties of `current` (design D6).
fn restored(
    current: &board_model::Document,
    mut version: board_model::Document,
) -> board_model::Document {
    version.meta = current.meta.clone();
    version.description = current.description.clone();
    version.language = current.language.clone();
    version
}

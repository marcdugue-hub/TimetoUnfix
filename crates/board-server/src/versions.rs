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

fn rate_limited() -> Response {
    answer(
        StatusCode::TOO_MANY_REQUESTS,
        json!({ "code": "rate-limited" }),
    )
}

/// Counts a request of `owner` to the version routes (design D7): a fixed one-minute window per
/// account; false beyond `max_version_requests_per_minute` in the current window.
fn counted(hub: &Hub, owner: i64) -> bool {
    let minute = std::time::Duration::from_secs(60);
    let now = std::time::Instant::now();
    let Ok(mut windows) = hub.version_requests.lock() else {
        return false;
    };
    windows.retain(|_, (start, _)| now.duration_since(*start) < minute);
    let (_, count) = windows.entry(owner).or_insert((now, 0));
    if *count >= hub.config.max_version_requests_per_minute {
        return false;
    }
    *count += 1;
    true
}

/// `GET /board/{name}/versions` (design D4): the versions of the board, newest first.
pub(crate) async fn list(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    let Some(owner) = owner_request(&hub, &headers, &name, false).await else {
        return forbidden();
    };
    if !counted(&hub, owner) {
        return rate_limited();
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

/// `POST /board/{name}/versions` (change `manual-version`, design D2): keeps the board's current
/// state as a version made by hand.
pub(crate) async fn create(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    let Some(owner) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    if !counted(&hub, owner) {
        return rate_limited();
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    if !crate::media::room_for(&hub.config, 0) {
        return disk_low();
    }
    // Under the lock of the rooms, so that a version never races a room loaded or dropped.
    let boards = hub.boards.lock().await;
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let kept = if let Some(shared) = boards.get(&name).map(Arc::clone) {
        // An open board: the room's document, changes not yet written included; no patch.
        let room = shared.lock().await;
        let (doc, seq) = (room.doc.clone(), room.seq);
        let kept = tokio::task::spawn_blocking(move || -> std::io::Result<(i64, i64)> {
            let id = store.add_version(&key, "manual", &doc, seq)?;
            Ok((id, time_of(&store, &key, id)?))
        })
        .await;
        drop(room);
        kept
    } else {
        tokio::task::spawn_blocking(move || -> std::io::Result<(i64, i64)> {
            let stored = store.load(&key)?.unwrap_or_else(|| crate::store::Stored {
                seq: 0,
                seeds: Vec::new(),
                doc: board_model::patch::fold(board_model::Document::default()),
            });
            let id = store.add_version(&key, "manual", &stored.doc, stored.seq)?;
            Ok((id, time_of(&store, &key, id)?))
        })
        .await
    };
    drop(boards);
    let Ok(Ok((id, time))) = kept else {
        return unavailable();
    };
    crate::log::info("version-created", json!({ "board": name, "version": id }));
    answer(
        StatusCode::CREATED,
        json!({ "id": id, "time": time, "kind": "manual" }),
    )
}

/// The time of version `id` of `document`, as the list gives it.
fn time_of(store: &crate::store::Store, document: &str, id: i64) -> std::io::Result<i64> {
    store
        .versions(document)?
        .into_iter()
        .find(|(version, _, _)| *version == id)
        .map(|(_, time, _)| time)
        .ok_or_else(|| std::io::Error::other("the version just stored"))
}

fn disk_low() -> Response {
    answer(
        StatusCode::INSUFFICIENT_STORAGE,
        json!({ "code": "disk-low" }),
    )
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
    let Some(owner) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    if !counted(&hub, owner) {
        return rate_limited();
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
    // A restore writes two documents: refused below the minimum free disk (design D5).
    if !crate::media::room_for(&hub.config, 0) {
        return disk_low();
    }
    // The version is checked like an imported document, before any write.
    let whole = board_model::Patch {
        v: board_model::PATCH_VERSION,
        author: None,
        base: 0,
        ops: Vec::new(),
    };
    if let Err(code) =
        crate::validate::validate(&version, &whole, hub.config.max_shapes_per_document)
    {
        return answer(StatusCode::BAD_REQUEST, json!({ "code": code }));
    }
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
            store.save(&key, &stored)?;
            // Its preview shows the state before the restore (change `board-thumbnails`, D3).
            store.remove_thumbnail(&key)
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
    if !matches!(kept, Ok(Ok(_))) {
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

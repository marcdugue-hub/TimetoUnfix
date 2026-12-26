//! The documents page of a signed-in owner (change `documents-page`, design D2): the routes that
//! list, create, rename, duplicate, delete, restore and delete forever its boards. Every route
//! checks the session, its CSRF token and the origin, then the owner, then the state of the board.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path, RawQuery, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::Hub;
use crate::session::{answer, owner_request, same_origin, with_csrf};
use crate::store::Listed;

pub(crate) fn forbidden() -> Response {
    answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }))
}

pub(crate) fn unavailable() -> Response {
    answer(
        StatusCode::SERVICE_UNAVAILABLE,
        json!({ "code": "unavailable" }),
    )
}

/// The account of the signed-in owner a request comes from (design D2): its session, the
/// `X-CSRF-Token` of that session, and the server's `Origin` (required when `origin_required`,
/// else checked only when one is sent).
pub(crate) async fn caller(hub: &Hub, headers: &HeaderMap, origin_required: bool) -> Option<i64> {
    let (_, session) = with_csrf(hub, headers).await?;
    let sent = headers.contains_key(header::ORIGIN);
    if (origin_required || sent) && !same_origin(hub, headers) {
        return None;
    }
    Some(session.owner)
}

/// True when a request is a browser opening a page (it accepts HTML).
fn wants_page(headers: &HeaderMap) -> bool {
    headers
        .get(header::ACCEPT)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|accept| accept.contains("text/html"))
}

/// The web page (`index.html` of `web_root`) with the headers of the page's files (design D8).
pub(crate) async fn page(hub: &Hub) -> Response {
    let Some(root) = &hub.config.web_root else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let Ok(html) = tokio::fs::read(std::path::Path::new(root).join("index.html")).await else {
        return StatusCode::NOT_FOUND.into_response();
    };
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/html"),
            (
                header::CONTENT_SECURITY_POLICY,
                crate::CONTENT_SECURITY_POLICY,
            ),
            (header::REFERRER_POLICY, "no-referrer"),
        ],
        html,
    )
        .into_response()
}

/// `GET /` when the server serves the page (design D8): a browser asking the bare root goes to
/// the documents page; an address with a query (a board), or a client asking no HTML, gets the page.
pub(crate) async fn root(
    State(hub): State<Arc<Hub>>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
) -> Response {
    if query.as_deref().is_none_or(str::is_empty) && wants_page(&headers) {
        return (StatusCode::SEE_OTHER, [(header::LOCATION, "/documents")]).into_response();
    }
    page(&hub).await
}

fn listed(boards: &[Listed], date: &str) -> Value {
    boards
        .iter()
        .map(|b| {
            let when = if date == "deleted" {
                b.deleted.unwrap_or_default()
            } else {
                b.updated
            };
            json!({ "name": b.name, "title": b.title, date: when })
        })
        .collect()
}

/// The boards of "My boards" with the id of their folder (change `board-folders`, design D4).
fn mine(boards: &[Listed]) -> Value {
    boards
        .iter()
        .map(|b| {
            json!({
                "name": b.name,
                "title": b.title,
                "updated": b.updated,
                "folder": b.folder.as_ref().map(|f| f.id.clone()),
                "thumbnail": b.thumbnail,
            })
        })
        .collect()
}

/// The boards shared with the caller with their creator's folder and display name (design D4).
fn shared(boards: &[Listed]) -> Value {
    boards
        .iter()
        .map(|b| {
            json!({
                "name": b.name,
                "title": b.title,
                "updated": b.updated,
                "folder": b.folder.as_ref().map(|f| {
                    json!({ "id": f.id, "name": f.name, "default": f.default })
                }),
                "creator": b.creator,
                "thumbnail": b.thumbnail,
            })
        })
        .collect()
}

/// `GET /documents` (design D2): the boards of the caller; a browser opening the address gets
/// the page.
pub(crate) async fn list(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    if wants_page(&headers) && hub.config.web_root.is_some() {
        return page(&hub).await;
    }
    let Some(owner) = caller(&hub, &headers, false).await else {
        return forbidden();
    };
    let store = Arc::clone(&hub.store);
    let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
    let Ok(Ok(boards)) =
        tokio::task::spawn_blocking(move || store.documents(owner, admin.as_deref())).await
    else {
        return unavailable();
    };
    answer(
        StatusCode::OK,
        json!({
            "folders": boards
                .folders
                .iter()
                .map(|f| json!({ "id": f.id, "name": f.name, "default": f.default }))
                .collect::<Vec<_>>(),
            "mine": mine(&boards.mine),
            "shared": shared(&boards.shared),
            "trash": listed(&boards.trash, "deleted"),
        }),
    )
}

/// `POST /documents` (design D4): creates a board of the caller.
pub(crate) async fn create(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    let doc = board_model::patch::fold(board_model::Document::default());
    loop {
        let name = drawn_name();
        let store = Arc::clone(&hub.store);
        let (key, doc) = (name.clone(), doc.clone());
        match tokio::task::spawn_blocking(move || store.create_board(&key, owner, &doc, &[])).await
        {
            Ok(Ok(true)) => {
                crate::log::info("board-created", json!({ "board": name }));
                return answer(StatusCode::OK, json!({ "name": name }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(false)) => {}
            _ => return unavailable(),
        }
    }
}

/// `POST /documents/import` (change `online-import-export`, design D1): a `.ttufx` file becomes a
/// new board of the caller. The session, its token and the origin are checked from the headers
/// before the body is read.
pub(crate) async fn import(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: axum::body::Body,
) -> Response {
    let Some(owner) = caller(&hub, &headers, true).await else {
        return forbidden();
    };
    // One import at a time per owner, before the body is read (change `import-one-at-a-time`).
    let Some(slot) = ImportSlot::take(&hub, owner) else {
        return answer(
            StatusCode::TOO_MANY_REQUESTS,
            json!({ "code": "import-running" }),
        );
    };
    let slot = Arc::new(slot);
    let Ok(bytes) = axum::body::to_bytes(body, hub.config.max_import_bytes).await else {
        return answer(
            StatusCode::PAYLOAD_TOO_LARGE,
            json!({ "code": "too-large" }),
        );
    };
    let size = bytes.len();
    // The bounds of the archive first, then a decode that stops at the same limit (design D1b).
    let (entries, unpacked) = (
        hub.config.max_import_entries,
        hub.config.max_import_unpacked_bytes,
    );
    let held = Arc::clone(&slot);
    let decoded = tokio::task::spawn_blocking(move || {
        let _held = held;
        let bounds = board_file::archive_bounds(&bytes).map_err(board_file::UnpackError::Open)?;
        if bounds.entries > entries || bounds.unpacked > unpacked {
            return Err(board_file::UnpackError::TooLarge);
        }
        board_file::decode_bounded(&bytes, unpacked)
    })
    .await;
    let opened = match decoded {
        Ok(Ok(opened)) => opened,
        Ok(Err(board_file::UnpackError::TooLarge)) => return bad_request("too-large-unpacked"),
        Ok(Err(board_file::UnpackError::Open(board_file::OpenError::FileFormatTooNew))) => {
            return bad_request("too-new");
        }
        Ok(Err(board_file::UnpackError::Open(board_file::OpenError::InvalidFile))) => {
            return bad_request("invalid-file");
        }
        Err(_) => return unavailable(),
    };
    let mut doc = board_model::patch::fold(opened.document);
    let title: String = doc
        .meta
        .title
        .as_deref()
        .unwrap_or_default()
        .trim()
        .chars()
        .take(hub.config.max_title_chars)
        .collect();
    doc.meta.title = (!title.is_empty()).then_some(title);
    let (assets, max_shapes) = (opened.assets, hub.config.max_shapes_per_document);
    let held = Arc::clone(&slot);
    let checked = tokio::task::spawn_blocking(move || {
        let _held = held;
        let media = checked_document(&doc, &assets, max_shapes);
        (doc, media)
    })
    .await;
    let (doc, media) = match checked {
        Ok((doc, Ok(media))) => (doc, media),
        Ok((_, Err(code))) => return bad_request(code),
        Err(_) => return unavailable(),
    };
    let assets = media.len();
    loop {
        let name = drawn_name();
        let store = Arc::clone(&hub.store);
        let shared = Arc::clone(&hub);
        let (key, doc, media) = (name.clone(), doc.clone(), media.clone());
        let held = Arc::clone(&slot);
        let made = tokio::task::spawn_blocking(move || {
            let _held = held;
            let config = &shared.config;
            store.import_board(
                &key,
                owner,
                &doc,
                &media,
                |hash| {
                    shared
                        .whitelist
                        .quota(config, hash)
                        .unwrap_or(config.owner_quota_bytes)
                },
                |size| crate::media::room_for(config, size),
            )
        })
        .await;
        match made {
            Ok(Ok(Ok(true))) => {
                crate::log::info(
                    "board-imported",
                    json!({ "board": name, "size": size, "assets": assets }),
                );
                return answer(StatusCode::OK, json!({ "name": name }));
            }
            // A clash, practically impossible, draws again.
            Ok(Ok(Ok(false))) => {}
            Ok(Ok(Err("disk-full"))) => {
                return answer(
                    StatusCode::INSUFFICIENT_STORAGE,
                    json!({ "code": "disk-full" }),
                );
            }
            Ok(Ok(Err(code))) => return bad_request(code),
            _ => return unavailable(),
        }
    }
}

/// A running import of an owner (change `import-one-at-a-time`, design D3): taken before the
/// body is read, freed when the last holder drops it, whatever the outcome.
pub(crate) struct ImportSlot {
    hub: Arc<Hub>,
    owner: i64,
}

impl ImportSlot {
    /// The slot of a new import of `owner`, unless it already runs as many as the configuration
    /// allows.
    pub(crate) fn take(hub: &Arc<Hub>, owner: i64) -> Option<ImportSlot> {
        let mut running = hub
            .running_imports
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let count = running.entry(owner).or_insert(0);
        if *count >= hub.config.max_running_imports_per_owner {
            if *count == 0 {
                running.remove(&owner);
            }
            return None;
        }
        *count += 1;
        Some(ImportSlot {
            hub: Arc::clone(hub),
            owner,
        })
    }
}

impl Drop for ImportSlot {
    fn drop(&mut self) {
        let mut running = self
            .hub
            .running_imports
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some(count) = running.get_mut(&self.owner) {
            *count = count.saturating_sub(1);
            if *count == 0 {
                running.remove(&self.owner);
            }
        }
    }
}

/// The checks of a decoded and folded document shared by an import and a catalogue template
/// (change `server-template-catalogue`, design D4): the validation of a whole document, then each
/// declared image through the pipeline of the online images, which must keep it unchanged (change
/// `online-import-export`, design D3). The images as they are stored, or the code of the refusal.
pub(crate) fn checked_document(
    doc: &board_model::Document,
    assets: &std::collections::BTreeMap<String, Vec<u8>>,
    max_shapes: usize,
) -> Result<Vec<crate::store::Imported>, &'static str> {
    let whole = board_model::Patch {
        v: board_model::PATCH_VERSION,
        author: None,
        base: 0,
        ops: Vec::new(),
    };
    crate::validate::validate(doc, &whole, max_shapes)?;
    doc.assets
        .iter()
        .filter_map(|a| assets.get(&a.id).map(|bytes| (a, bytes)))
        .map(|(asset, bytes)| {
            let prepared = board_file::image::prepare(bytes).map_err(|_| "bad-image")?;
            if board_file::asset_id(&prepared.bytes) == asset.id && prepared.mime == asset.mime {
                Ok(crate::store::Imported {
                    id: asset.id.clone(),
                    mime: asset.mime.clone(),
                    bytes: prepared.bytes,
                })
            } else {
                Err("bad-image")
            }
        })
        .collect()
}

fn bad_request(code: &str) -> Response {
    answer(StatusCode::BAD_REQUEST, json!({ "code": code }))
}

/// The name of a new board (design D4): 16 bytes of the OS in base64url, 22 characters.
pub(crate) fn drawn_name() -> String {
    use base64::Engine;
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).expect("the random source of the OS");
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

/// The title of a request body (design D2): trimmed, of 1 to `max_title_chars` characters.
fn title_of(hub: &Hub, body: &[u8]) -> Option<String> {
    serde_json::from_slice::<Value>(body)
        .ok()
        .and_then(|v| v["title"].as_str().map(|t| t.trim().to_owned()))
        .filter(|t| (1..=hub.config.max_title_chars).contains(&t.chars().count()))
}

fn bad_title() -> Response {
    answer(StatusCode::BAD_REQUEST, json!({ "code": "bad-title" }))
}

/// The patch that sets the title of `doc` to `title` (design D3): one `properties` operation, the
/// document's other properties kept, without an author, on the sequence number `base`.
fn retitled(doc: &board_model::Document, title: &str, base: u64) -> board_model::Patch {
    board_model::Patch {
        v: board_model::PATCH_VERSION,
        author: None,
        base,
        ops: vec![board_model::PatchOp::Properties {
            properties: board_model::patch::DocumentState {
                title: Some(title.to_owned()),
                author: doc.meta.author.clone(),
                description: doc.description.clone(),
                language: doc.language.clone(),
            },
        }],
    }
}

/// `PUT /board/{name}/title` (design D3): sets the title of the board; an open board receives it
/// as a patch of the server, a closed one is written at once.
pub(crate) async fn rename(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    let Some(title) = title_of(&hub, &body) else {
        return bad_title();
    };
    let boards = hub.boards.lock().await;
    if let Some(shared) = boards.get(&name).map(Arc::clone) {
        let mut room = shared.lock().await;
        let patch = retitled(&room.doc, &title, room.seq);
        if crate::validate::validate(&room.doc, &patch, hub.config.max_shapes_per_document).is_err()
        {
            return unavailable();
        }
        let seq = room.accept(&patch);
        room.broadcast("server", seq, &patch);
        crate::changed(&hub, &name, &shared, &mut room);
        drop(room);
        // Written at once, so that the list shows the new title (design D13).
        crate::write(&hub, &name, &shared).await;
    } else {
        let store = Arc::clone(&hub.store);
        let (key, t) = (name.clone(), title.clone());
        let written = tokio::task::spawn_blocking(move || -> std::io::Result<()> {
            // A board joined and never written is stored empty with its title.
            let mut stored = store.load(&key)?.unwrap_or_else(|| crate::store::Stored {
                seq: 0,
                seeds: Vec::new(),
                doc: board_model::patch::fold(board_model::Document::default()),
            });
            let patch = retitled(&stored.doc, &t, stored.seq);
            board_model::patch::apply(&mut stored.doc, &patch);
            stored.seq += 1;
            store.save(&key, &stored)
        })
        .await;
        if !matches!(written, Ok(Ok(()))) {
            return unavailable();
        }
    }
    drop(boards);
    crate::log::info("board-renamed", json!({ "board": name }));
    answer(StatusCode::OK, json!({ "title": title }))
}

/// `POST /board/{name}/duplicate` (design D5): a copy of the board whose only owner is the caller,
/// within its quota.
pub(crate) async fn duplicate(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let Some(caller) = owner_request(&hub, &headers, &name, true).await else {
        return forbidden();
    };
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    let Some(title) = title_of(&hub, &body) else {
        return bad_title();
    };
    // The source: the room's document when it is loaded, read under its lock, else the stored one.
    let room = hub.boards.lock().await.get(&name).map(Arc::clone);
    let source = match room {
        Some(room) => {
            let held = room.lock().await;
            Some((
                held.doc.clone(),
                held.seeds.iter().cloned().collect::<Vec<_>>(),
            ))
        }
        None => {
            let store = Arc::clone(&hub.store);
            let key = name.clone();
            match tokio::task::spawn_blocking(move || store.load(&key)).await {
                Ok(Ok(stored)) => stored.map(|s| (s.doc, s.seeds)),
                _ => return unavailable(),
            }
        }
    };
    let (mut doc, seeds) = source.unwrap_or_else(|| {
        (
            board_model::patch::fold(board_model::Document::default()),
            Vec::new(),
        )
    });
    doc.meta.title = Some(title);
    loop {
        let copy = drawn_name();
        let store = Arc::clone(&hub.store);
        let shared = Arc::clone(&hub);
        let (source, key, doc, seeds) = (name.clone(), copy.clone(), doc.clone(), seeds.clone());
        let made = tokio::task::spawn_blocking(move || {
            store.duplicate_board(&source, &key, caller, &doc, &seeds, |hash| {
                shared
                    .whitelist
                    .quota(&shared.config, hash)
                    .unwrap_or(shared.config.owner_quota_bytes)
            })
        })
        .await;
        match made {
            Ok(Ok(Ok(true))) => {
                crate::log::info("board-duplicated", json!({ "board": copy, "from": name }));
                return answer(StatusCode::OK, json!({ "name": copy }));
            }
            Ok(Ok(Ok(false))) => {}
            Ok(Ok(Err(code))) => {
                return answer(StatusCode::BAD_REQUEST, json!({ "code": code }));
            }
            _ => return unavailable(),
        }
    }
}

/// True when `board` is in the trash; `None` when the database cannot be read.
pub(crate) async fn in_trash(hub: &Hub, board: &str) -> Option<bool> {
    let store = Arc::clone(&hub.store);
    let key = board.to_owned();
    tokio::task::spawn_blocking(move || store.in_trash(&key))
        .await
        .ok()?
        .ok()
}

/// The refusal of a board route on a board in the trash (design D2), else `None`.
pub(crate) async fn refused_in_trash(hub: &Hub, board: &str) -> Option<Response> {
    match in_trash(hub, board).await {
        Some(false) => None,
        Some(true) => Some(answer(
            StatusCode::BAD_REQUEST,
            json!({ "code": "in-trash" }),
        )),
        None => Some(unavailable()),
    }
}

/// `DELETE /board/{name}` (design D6): puts the board in the trash; its participants are closed.
pub(crate) async fn delete(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    if let Some(refused) = refused_in_trash(&hub, &name).await {
        return refused;
    }
    // Under the rooms, then the room (the order of a join): the room is written, closed and
    // dropped, so that no later write re-creates it.
    let mut boards = hub.boards.lock().await;
    // The room is taken and closed under one lock of it, so that no patch makes it dirty again.
    let stored = match boards.remove(&name) {
        Some(shared) => {
            let mut room = shared.lock().await;
            let stored = room.dirty.then(|| room.snapshot());
            room.close_all();
            stored
        }
        None => None,
    };
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    let trashed = tokio::task::spawn_blocking(move || {
        if let Some(stored) = stored {
            store.save(&key, &stored)?;
        }
        store.trash(&key)
    })
    .await;
    drop(boards);
    if !matches!(trashed, Ok(Ok(()))) {
        return unavailable();
    }
    crate::log::info("board-deleted", json!({ "board": name }));
    StatusCode::NO_CONTENT.into_response()
}

fn not_in_trash() -> Response {
    answer(StatusCode::BAD_REQUEST, json!({ "code": "not-in-trash" }))
}

/// `POST /board/{name}/restore` (design D6): takes the board out of the trash, with its owners
/// and links.
pub(crate) async fn restore(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    let store = Arc::clone(&hub.store);
    let key = name.clone();
    match tokio::task::spawn_blocking(move || store.restore(&key)).await {
        Ok(Ok(true)) => {}
        Ok(Ok(false)) => return not_in_trash(),
        _ => return unavailable(),
    }
    crate::log::info("board-restored", json!({ "board": name }));
    StatusCode::NO_CONTENT.into_response()
}

/// `DELETE /board/{name}/forever` (design D7): removes a board of the trash for good.
pub(crate) async fn forever(
    State(hub): State<Arc<Hub>>,
    Path(name): Path<String>,
    headers: HeaderMap,
) -> Response {
    if owner_request(&hub, &headers, &name, true).await.is_none() {
        return forbidden();
    }
    match in_trash(&hub, &name).await {
        Some(true) => {}
        Some(false) => return not_in_trash(),
        None => return unavailable(),
    }
    if remove(&hub, &name).await.is_err() {
        return unavailable();
    }
    crate::log::info("board-removed", json!({ "board": name, "reason": "owner" }));
    StatusCode::NO_CONTENT.into_response()
}

/// Removes the board `name` for good under the lock of the rooms (design D7).
pub(crate) async fn remove(hub: &Hub, name: &str) -> std::io::Result<()> {
    let _boards = hub.boards.lock().await;
    let store = Arc::clone(&hub.store);
    let key = name.to_owned();
    tokio::task::spawn_blocking(move || store.remove_board(&key))
        .await
        .map_err(std::io::Error::other)?
}

/// Removes for good every board that stayed in the trash longer than `trash_seconds` (design D7).
pub(crate) async fn purge(hub: &Hub) {
    let age = i64::try_from(hub.config.trash_seconds.saturating_mul(1000)).unwrap_or(i64::MAX);
    let before = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
        .saturating_sub(age);
    let store = Arc::clone(&hub.store);
    let Ok(Ok(names)) = tokio::task::spawn_blocking(move || store.trashed_before(before)).await
    else {
        return;
    };
    for name in names {
        if remove(hub, &name).await.is_ok() {
            crate::log::info("board-removed", json!({ "board": name, "reason": "trash" }));
        }
    }
}

/// `GET /board/{name}/pages` (design D2): the ids and names of the pages of the board, for the
/// Share dialog of the documents page; the room's when it is loaded, else the stored document's.
pub(crate) async fn pages(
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
    let listed = |doc: &board_model::Document| -> Vec<Value> {
        doc.pages
            .iter()
            .map(|p| json!({ "id": p.id.0, "name": p.name }))
            .collect()
    };
    let room = hub.boards.lock().await.get(&name).map(Arc::clone);
    let pages = match room {
        Some(room) => listed(&room.lock().await.doc),
        None => {
            let store = Arc::clone(&hub.store);
            let key = name.clone();
            match tokio::task::spawn_blocking(move || store.load(&key)).await {
                Ok(Ok(Some(stored))) => listed(&stored.doc),
                Ok(Ok(None)) => listed(&board_model::patch::fold(board_model::Document::default())),
                _ => return unavailable(),
            }
        }
    };
    answer(StatusCode::OK, json!({ "pages": pages }))
}

/// `GET /board/{name}/document` (change `online-import-export`, design D4): the document of the
/// board and its title, for the download of the documents page; the room's when it is loaded,
/// else the stored one, in the wire form of a welcome.
pub(crate) async fn document(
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
    let room = hub.boards.lock().await.get(&name).map(Arc::clone);
    let doc = match room {
        Some(room) => room.lock().await.doc.clone(),
        None => {
            let store = Arc::clone(&hub.store);
            let key = name.clone();
            match tokio::task::spawn_blocking(move || store.load(&key)).await {
                Ok(Ok(Some(stored))) => stored.doc,
                Ok(Ok(None)) => board_model::patch::fold(board_model::Document::default()),
                _ => return unavailable(),
            }
        }
    };
    let title = doc.meta.title.clone();
    answer(
        StatusCode::OK,
        json!({ "document": board_model::patch::unfold(doc), "title": title }),
    )
}

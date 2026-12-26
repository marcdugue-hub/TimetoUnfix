//! The server of the online mode (change `sync-server`, design D1), grown from the relay of the
//! collab-spike: one room per open board, operations numbered, applied last writer wins per shape
//! and rebroadcast to every participant of the board.

mod account;
mod config;
mod documents;
mod facilitation;
mod folders;
mod links;
mod log;
mod media;
mod owners;
mod personal;
mod presence;
mod privacy;
mod protocol;
mod rights;
mod room;
mod session;
mod signin;
mod store;
mod templates;
mod theme;
mod thumbnails;
mod validate;
mod versions;
mod view;
mod whitelist;

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, RawQuery, State};
use axum::http::HeaderMap;
use axum::response::Response;
use axum::routing::get;
use axum::serve::ListenerExt;
use tokio::sync::{Mutex, mpsc};

pub use config::{Config, EXAMPLE, OwnerEntry, Provider, Providers};
pub use links::operator_link;
use protocol::{Incoming, error};
use rights::Role;
use room::{Participant, Room, drawn_key, drawn_seed};

/// The content security policy sent with the web page (change `online-client`, design D8): scripts
/// from the server and WebAssembly, no inline script, connections to the server and to secure
/// WebSockets only. A constant of the server, not a limit of its configuration.
pub const CONTENT_SECURITY_POLICY: &str = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; \
style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; \
connect-src 'self' wss:; object-src 'none'; base-uri 'self'; form-action 'self'; \
frame-ancestors 'none'";

/// Starts the server on `config.listen` and returns the address it listens on (port 0 picks a
/// free port). The server runs on the current `tokio` runtime until the process ends.
pub async fn serve(config: Config) -> std::io::Result<SocketAddr> {
    Ok(run(config).await?.address)
}

/// A running server: its address, and its stop.
pub struct Running {
    pub address: SocketAddr,
    hub: Arc<Hub>,
}

impl Running {
    /// Writes every room that holds changes not written yet (design D4), then logs `stop`.
    pub async fn shutdown(&self) {
        let rooms: Vec<(String, Arc<Mutex<Room>>)> = self
            .hub
            .boards
            .lock()
            .await
            .iter()
            .map(|(name, room)| (name.clone(), Arc::clone(room)))
            .collect();
        for (name, room) in rooms {
            write(&self.hub, &name, &room).await;
        }
        log::info("stop", serde_json::json!({}));
    }
}

/// Starts the server on `config.listen`, its database opened in `config.data_dir`.
pub async fn run(config: Config) -> std::io::Result<Running> {
    let mut store = store::Store::open(std::path::Path::new(&config.data_dir))?;
    store.version_interval_ms =
        i64::try_from(config.version_interval_seconds.saturating_mul(1000)).unwrap_or(i64::MAX);
    store.max_versions = config.max_versions_per_document;
    let store = Arc::new(store);
    let listener = tokio::net::TcpListener::bind(&config.listen).await?;
    let address = listener.local_addr()?;
    let whitelist = whitelist::Whitelist::new(&config, store.salt());
    // The catalogue of page templates, read and checked once (change `server-template-catalogue`,
    // design D4).
    let read = config.clone();
    let catalogue = tokio::task::spawn_blocking(move || templates::load(&read))
        .await
        .unwrap_or_default();
    let hub = Arc::new(Hub {
        whitelist,
        config,
        store,
        boards: Mutex::new(HashMap::new()),
        sign_ins: signin::SignIns::new(),
        version_requests: std::sync::Mutex::new(HashMap::new()),
        running_imports: std::sync::Mutex::new(HashMap::new()),
        catalogue,
    });
    log::info(
        "start",
        serde_json::json!({ "address": address.to_string(), "dataDir": hub.config.data_dir }),
    );
    if hub.config.trust_address_roles {
        // The old trust of the join address, for local development and tests only (design D6).
        log::warn("address-roles-trusted", serde_json::json!({}));
    }
    check_disk(&hub.config);
    theme::check_dir(&hub.config);
    tokio::spawn(media::collect_unused(Arc::clone(&hub)));
    let running = Running {
        address,
        hub: Arc::clone(&hub),
    };
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/healthz", get(healthz))
        .route("/board/{name}", get(upgrade).delete(documents::delete))
        .route(
            "/board/{name}/media",
            axum::routing::post(media::upload)
                .options(media::preflight)
                .layer(axum::extract::DefaultBodyLimit::max(
                    board_file::image::MAX_BYTES + 1,
                )),
        )
        .route("/media/{id}", get(media::serve).options(media::preflight))
        .route("/auth/{provider}/start", get(signin::start))
        .route("/auth/{provider}/callback", get(signin::callback))
        .route("/board/{name}/links", get(links::read))
        .route("/board/{name}/links/{kind}", axum::routing::put(links::set))
        .route(
            "/board/{name}/links/{kind}/new",
            axum::routing::post(links::regenerate),
        )
        .route("/board/{name}/owners", get(owners::read).post(owners::add))
        .route(
            "/board/{name}/owners/{id}",
            axum::routing::delete(owners::remove),
        )
        .route("/documents", get(documents::list).post(documents::create))
        .route(
            "/documents/import",
            axum::routing::post(documents::import).layer(axum::extract::DefaultBodyLimit::max(
                hub.config.max_import_bytes,
            )),
        )
        .route("/board/{name}/title", axum::routing::put(documents::rename))
        .route("/board/{name}/pages", get(documents::pages))
        .route("/board/{name}/document", get(documents::document))
        .route(
            "/board/{name}/forever",
            axum::routing::delete(documents::forever),
        )
        .route(
            "/board/{name}/restore",
            axum::routing::post(documents::restore),
        )
        .route(
            "/board/{name}/duplicate",
            axum::routing::post(documents::duplicate),
        )
        .route(
            "/board/{name}/versions",
            get(versions::list).post(versions::create),
        )
        .route(
            "/board/{name}/versions/{id}/restore",
            axum::routing::post(versions::restore),
        )
        .route("/folders", axum::routing::post(folders::create))
        .route("/folders/{id}", axum::routing::delete(folders::delete))
        .route("/folders/{id}/name", axum::routing::put(folders::rename))
        .route(
            "/board/{name}/folder",
            axum::routing::put(folders::move_board),
        )
        .route(
            "/board/{name}/thumbnail",
            get(thumbnails::read).put(thumbnails::store),
        )
        .route("/templates", get(personal::list).post(personal::create))
        .route(
            "/templates/import",
            axum::routing::post(personal::import).layer(axum::extract::DefaultBodyLimit::max(
                hub.config.max_personal_template_bytes,
            )),
        )
        .route("/templates/", get(personal::listing))
        .route(
            "/templates/{id}",
            get(personal::download)
                .put(personal::save)
                .delete(personal::delete)
                .layer(axum::extract::DefaultBodyLimit::max(
                    hub.config.max_personal_template_bytes,
                )),
        )
        .route(
            "/templates/{id}/title",
            axum::routing::put(personal::rename),
        )
        .route(
            "/templates/{id}/duplicate",
            axum::routing::post(personal::duplicate),
        )
        .route("/privacy/facts", get(privacy::facts))
        .route("/catalogue", get(templates::list))
        .route("/catalogue/", get(templates::listing))
        .route("/catalogue/{id}", get(templates::download))
        .route("/theme", get(theme::describe))
        .route("/theme/", get(theme::listing))
        .route("/theme/{*name}", get(theme::serve))
        .route("/auth/session", get(session::info))
        .route("/auth/account", axum::routing::delete(account::delete))
        .route("/auth/name", axum::routing::post(session::rename))
        .route("/auth/sign-out", axum::routing::post(session::sign_out))
        .with_state(Arc::clone(&hub));
    // The files of the web page beside the boards, `index.html` for any other path (design D12).
    let app = match &hub.config.web_root {
        Some(root) => {
            let root = std::path::Path::new(root);
            let files = tower_http::services::ServeDir::new(root).fallback(
                tower_http::services::ServeFile::new(root.join("index.html")),
            );
            // A missing file of the built page's assets is not found, never `index.html` (change
            // `assets-not-found`, design D1).
            let assets = tower_http::services::ServeDir::new(root.join("assets"));
            app.fallback_service(page_headers(files))
                .nest_service("/assets", page_headers(assets))
        }
        None => app,
    };
    // A bare root opens the documents page (change `documents-page`, design D8).
    let app = match &hub.config.web_root {
        Some(_) => app.route("/", get(documents::root).with_state(Arc::clone(&hub))),
        None => app,
    };
    tokio::spawn(async move {
        let listener = listener.tap_io(|tcp| tune_connection(tcp));
        let _ = axum::serve(listener, app).await;
    });
    Ok(running)
}

/// A file service of the web page with the page's headers: the policy goes with the files of the
/// page only (change `online-client`, D8), and no address of the page, a link's token included,
/// leaves with a referrer (change `guest-links`, design D8).
fn page_headers<S>(
    files: S,
) -> tower_http::set_header::SetResponseHeader<
    tower_http::set_header::SetResponseHeader<S, axum::http::HeaderValue>,
    axum::http::HeaderValue,
> {
    let files = tower_http::set_header::SetResponseHeader::overriding(
        files,
        axum::http::header::CONTENT_SECURITY_POLICY,
        axum::http::HeaderValue::from_static(CONTENT_SECURITY_POLICY),
    );
    tower_http::set_header::SetResponseHeader::overriding(
        files,
        axum::http::header::REFERRER_POLICY,
        axum::http::HeaderValue::from_static("no-referrer"),
    )
}

/// The count from which a limit `max` is approached: ⌈`ratio` × `max`⌉ (design D11).
fn high(ratio: f64, max: usize) -> usize {
    (ratio * max as f64).ceil() as usize
}

/// Logs `disk-low` when the free space of the data directory is under the minimum of the
/// configuration (design D11).
fn check_disk(config: &Config) {
    let minimum = config.min_free_disk_gb.saturating_mul(1_000_000_000);
    if let Ok(free) = fs4::available_space(&config.data_dir)
        && free < minimum
    {
        log::warn(
            "disk-low",
            serde_json::json!({ "free": free, "minimum": minimum }),
        );
    }
}

/// `/healthz` (design D11): 200 `ok` while the database can be read, 503 otherwise.
async fn healthz(State(hub): State<Arc<Hub>>) -> (axum::http::StatusCode, &'static str) {
    let store = Arc::clone(&hub.store);
    match tokio::task::spawn_blocking(move || store.ping()).await {
        Ok(true) => (axum::http::StatusCode::OK, "ok"),
        _ => (axum::http::StatusCode::SERVICE_UNAVAILABLE, "unavailable"),
    }
}

/// Marks room `name` changed (design D4): the first change after a write schedules the next one,
/// never once per patch, at most one interval after the change.
fn changed(hub: &Arc<Hub>, name: &str, shared: &Arc<Mutex<Room>>, room: &mut Room) {
    if room.dirty {
        return;
    }
    room.dirty = true;
    let (hub, name, shared) = (Arc::clone(hub), name.to_owned(), Arc::clone(shared));
    tokio::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(hub.config.snapshot_seconds)).await;
        write(&hub, &name, &shared).await;
    });
}

/// Writes room `name` if it holds changes not written yet, and logs the `snapshot`; the document
/// is taken under the room's lock and written outside it.
async fn write(hub: &Hub, name: &str, room: &Mutex<Room>) {
    let stored = {
        let mut room = room.lock().await;
        // A board removed with its owner's account is never written back (change
        // `account-deletion-privacy`, design D3).
        if !room.dirty || room.removed {
            return;
        }
        room.snapshot()
    };
    let store = Arc::clone(&hub.store);
    let seq = stored.seq;
    let board = name.to_owned();
    let written = tokio::task::spawn_blocking(move || store.save(&board, &stored)).await;
    match written {
        Ok(Ok(())) => {
            log::info("snapshot", serde_json::json!({ "board": name, "seq": seq }));
            check_disk(&hub.config);
        }
        Ok(Err(e)) => log::line(
            "error",
            "write-failed",
            serde_json::json!({ "board": name, "error": e.to_string() }),
        ),
        Err(e) => log::line(
            "error",
            "write-failed",
            serde_json::json!({ "board": name, "error": e.to_string() }),
        ),
    }
}

/// The rooms held in memory, by board name (design D3).
pub(crate) struct Hub {
    pub(crate) config: Config,
    pub(crate) store: Arc<store::Store>,
    pub(crate) boards: Mutex<HashMap<String, Arc<Mutex<Room>>>>,
    /// The whitelist by address hash (change `owner-auth`, design D5).
    pub(crate) whitelist: whitelist::Whitelist,
    /// The sign-ins of owners in progress (change `owner-auth`, design D3).
    pub(crate) sign_ins: signin::SignIns,
    /// The requests of each owner account to the version routes in its current minute (change
    /// `document-versions`, design D7).
    pub(crate) version_requests: std::sync::Mutex<HashMap<i64, (std::time::Instant, u32)>>,
    /// The imports running for each owner account (change `import-one-at-a-time`, design D3); an
    /// owner is listed only while one runs.
    pub(crate) running_imports: std::sync::Mutex<HashMap<i64, usize>>,
    /// The catalogue of page templates, read once at start (change `server-template-catalogue`).
    pub(crate) catalogue: templates::Catalogue,
}

async fn upgrade(
    ws: WebSocketUpgrade,
    Path(name): Path<String>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    // A join by a link (change `guest-links`, design D3): its token and name are checked by `join`
    // under the lock of the rooms (`by_link`), so that a regenerate or a change of pages never
    // misses it; nothing logs the query.
    let fields = query_fields(query.as_deref());
    if let Some(token) = field(&fields, "link") {
        let joining = Joining {
            // Replaced by the role of the link in `join`; a reader of no page until then.
            role: Role::Reader(Some(Vec::new())),
            account: None,
            link: None,
            name: field(&fields, "name").map(str::to_owned),
            token: Some(token.to_owned()),
        };
        return ws.on_upgrade(move |socket| participate(socket, name, joining, hub));
    }
    // Without the trust of the address, its `role` and `pages` are ignored: the join is an owner's
    // (change `guest-links`, design D3), which needs a signed-in owner (design D6).
    let role = if hub.config.trust_address_roles {
        Role::from_query(query.as_deref())
    } else {
        Role::Owner
    };
    let mut account = None;
    if role == Role::Owner && !hub.config.trust_address_roles {
        // The session, and the origin of the server against cross-site WebSocket hijacking.
        match session::current(&hub, &headers).await {
            Some((_, session)) if session::same_origin(&hub, &headers) => {
                account = Some(Account {
                    id: session.owner,
                    name: session.name,
                })
            }
            _ => return ws.on_upgrade(|socket| refuse(socket, "sign-in-required")),
        }
    }
    let joining = Joining {
        role,
        account,
        link: None,
        name: None,
        token: None,
    };
    ws.on_upgrade(move |socket| participate(socket, name, joining, hub))
}

/// Who joins (change `guest-links`, design D3): its role, the signed-in owner, and for a
/// participant of a link the kind of link and the guest's name.
pub(crate) struct Joining {
    pub(crate) role: Role,
    pub(crate) account: Option<Account>,
    pub(crate) link: Option<String>,
    pub(crate) name: Option<String>,
    /// The token of a join by a link, never logged.
    pub(crate) token: Option<String>,
}

/// The role, the kind of link and the guest name of a join to `board` with the link token
/// `token` and the name `name` (design D3): the link of the board whose token matches, compared in
/// constant time, else `link-invalid`; a guest needs a name, trimmed, of 1 to 80 characters, else
/// `bad-name`.
async fn by_link(
    hub: &Hub,
    board: &str,
    token: &str,
    name: Option<&str>,
) -> Result<(Role, Option<String>, Option<String>), &'static str> {
    let store = Arc::clone(&hub.store);
    let key = board.to_owned();
    let links = tokio::task::spawn_blocking(move || store.links(&key))
        .await
        .map_err(|_| "unavailable")?
        .map_err(|_| "unavailable")?;
    let link = links
        .into_iter()
        .find(|l| session::same_secret(&l.token, token))
        .ok_or("link-invalid")?;
    if link.kind == "guest" {
        let name = name
            .map(|n| n.trim().to_owned())
            .filter(|n| (1..=80).contains(&n.chars().count()))
            .ok_or("bad-name")?;
        Ok((Role::Guest(Some(link.pages)), Some(link.kind), Some(name)))
    } else {
        Ok((Role::Reader(Some(link.pages)), Some(link.kind), None))
    }
}

/// The `key=value` pairs of a query, the values percent-decoded (`+` is a space).
fn query_fields(query: Option<&str>) -> Vec<(String, String)> {
    query
        .unwrap_or_default()
        .split('&')
        .filter_map(|pair| pair.split_once('='))
        .map(|(k, v)| (k.to_owned(), percent_decoded(v)))
        .collect()
}

/// The value of `key` in `fields`, if any.
fn field<'a>(fields: &'a [(String, String)], key: &str) -> Option<&'a str> {
    fields
        .iter()
        .find(|(k, _)| k == key)
        .map(|(_, v)| v.as_str())
}

/// `value` with its `%XX` escapes decoded and `+` read as a space; a broken escape stays as is.
fn percent_decoded(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < bytes.len() => {
                let digit = |b: u8| char::from(b).to_digit(16);
                match (digit(bytes[i + 1]), digit(bytes[i + 2])) {
                    (Some(high), Some(low)) => {
                        out.push((high * 16 + low) as u8);
                        i += 2;
                    }
                    _ => out.push(b'%'),
                }
            }
            byte => out.push(byte),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// The signed-in owner of a join (change `owner-auth`, design D6).
pub(crate) struct Account {
    pub(crate) id: i64,
    pub(crate) name: String,
}

/// How long a refused connection waits for the client's Close after its own (change
/// `firefox-smoke-signin`, design D1).
const CLOSE_WAIT: std::time::Duration = std::time::Duration::from_secs(2);

/// Refuses a join: the error `code`, then the close; nothing is stored. It completes the closing
/// handshake (change `firefox-smoke-signin`, design D1): it reads until the client's Close, an
/// error or the end of the stream, at most `CLOSE_WAIT`, every frame discarded. The caller holds
/// no room, lock or counter while it waits: only this socket.
async fn refuse(mut socket: WebSocket, code: &str) {
    let _ = socket.send(error(code)).await;
    let _ = socket.send(Message::Close(None)).await;
    let _ = tokio::time::timeout(CLOSE_WAIT, async {
        while let Some(Ok(message)) = socket.recv().await {
            if matches!(message, Message::Close(_)) {
                break;
            }
        }
    })
    .await;
}

/// The life of one participant: it joins, receives its welcome and the operations of the board
/// through its queue, and leaves when its connection closes.
async fn participate(mut socket: WebSocket, name: String, joining: Joining, hub: Arc<Hub>) {
    let (sender, mut queue) = mpsc::channel(hub.config.queue_per_participant);
    let (board, id) = match join(&hub, &name, joining, sender).await {
        Ok(joined) => joined,
        Err(code) => {
            // Nothing of the board is held while the handshake completes: `join` released the
            // rooms and dropped the sender; the queue and the hub go too.
            drop(queue);
            drop(hub);
            refuse(socket, code).await;
            return;
        }
    };
    let mut bucket = Bucket::new(hub.config.max_messages_per_second);
    // The timeout of the holds (change `presence`, design D4), checked every second.
    let hold = std::time::Duration::from_secs(hub.config.selection_hold_seconds);
    let mut tick = tokio::time::interval(std::time::Duration::from_secs(1));
    loop {
        tokio::select! {
            _ = tick.tick() => {
                let mut room = board.lock().await;
                if presence::expire(&mut room, std::time::Instant::now(), hold) {
                    presence::send_peers(&room);
                }
            },
            outgoing = queue.recv() => match outgoing {
                Some(text) => if socket.send(Message::Text(text)).await.is_err() { break },
                None => break,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                Some(Ok(Message::Text(text))) => {
                    if bucket.take() {
                        receive(&hub, &name, &board, &id, &text).await;
                    } else if presence::is_presence(&text) {
                        // A presence frame beyond the rate is dropped silently (design D2).
                    } else {
                        log::info("refused", serde_json::json!({ "board": name, "code": "rate-limited" }));
                        board.lock().await.refuse(&id, "rate-limited");
                    }
                }
                Some(Ok(_)) => {}
            },
        }
    }
    let mut held = board.lock().await;
    held.participants.remove(&id);
    // The leading and the presentation of a participant who leaves end (change `facilitation`).
    facilitation::leave(&mut held, &id);
    presence::send_peers(&held);
    log::info(
        "leave",
        serde_json::json!({ "board": name, "participant": id, "participants": held.participants.len() }),
    );
    if held.participants.is_empty() {
        let generation = held.generation;
        drop(held);
        tokio::spawn(unload_when_idle(hub, name, board, generation));
    }
}

/// After the idle unload delay (design D3): when the room still has no participant and nobody
/// joined since (its generation did not change), it is written if needed and unloaded. The map of
/// rooms stays locked meanwhile, so that nobody joins a room being unloaded.
async fn unload_when_idle(hub: Arc<Hub>, name: String, room: Arc<Mutex<Room>>, generation: u64) {
    tokio::time::sleep(std::time::Duration::from_secs(
        hub.config.idle_unload_seconds,
    ))
    .await;
    let mut boards = hub.boards.lock().await;
    {
        let held = room.lock().await;
        if !held.participants.is_empty() || held.generation != generation {
            return;
        }
    }
    write(&hub, &name, &room).await;
    if boards.get(&name).is_some_and(|r| Arc::ptr_eq(r, &room)) {
        boards.remove(&name);
        log::info("unload", serde_json::json!({ "board": name }));
    }
}

/// Adds a participant to the board `name`, created if needed, and puts its welcome first in its
/// queue; refused with `board-full` or `too-many-boards` beyond the limits of the configuration.
async fn join(
    hub: &Arc<Hub>,
    name: &str,
    joining: Joining,
    sender: mpsc::Sender<Utf8Bytes>,
) -> Result<(Arc<Mutex<Room>>, String), &'static str> {
    let Joining {
        mut role,
        account,
        mut link,
        name: mut guest_name,
        token,
    } = joining;
    // The map stays locked while the participant is added, so that a board its last participant
    // is leaving is never joined after it was dropped (the same lock order as the leave).
    let mut boards = hub.boards.lock().await;
    // A link is read under that lock: a regenerate or a change of pages, which takes it after
    // writing the link, finds this participant (change `guest-links`, design D6).
    if let Some(token) = token {
        (role, link, guest_name) = by_link(hub, name, &token, guest_name.as_deref()).await?;
    }
    if !boards.contains_key(name) && boards.len() >= hub.config.max_boards {
        return Err("too-many-boards");
    }
    // A signed-in owner opens a board of its list, or creates an unknown one (design D6).
    if let Some(account) = &account {
        let store = Arc::clone(&hub.store);
        let (key, owner) = (name.to_owned(), account.id);
        let admin = hub.whitelist.admin().map(<[u8]>::to_vec);
        let allowed =
            tokio::task::spawn_blocking(move || store.claim(&key, owner, admin.as_deref()))
                .await
                .map_err(|_| "unavailable")?
                .map_err(|_| "unavailable")?;
        if !allowed {
            return Err("not-owner");
        }
    }
    // A board in the trash opens to nobody (change `documents-page`, design D6).
    if documents::in_trash(hub, name).await.unwrap_or(false) {
        return Err(if account.is_some() {
            "in-trash"
        } else {
            "link-invalid"
        });
    }
    if !boards.contains_key(name) {
        let store = Arc::clone(&hub.store);
        let key = name.to_owned();
        let loaded = tokio::task::spawn_blocking(move || store.load(&key))
            .await
            .map_err(|_| "unavailable")?
            .map_err(|_| "unavailable")?;
        let mut room = Room {
            cursor_ms: hub.config.cursor_interval_ms,
            ..Room::default()
        };
        if let Some(stored) = loaded {
            room.doc = stored.doc;
            room.seq = stored.seq;
            room.seeds = stored.seeds.into_iter().collect();
        } else {
            room.doc = board_model::patch::fold(board_model::Document::default());
        }
        boards.insert(name.to_owned(), Arc::new(Mutex::new(room)));
    }
    let board = Arc::clone(&boards[name]);
    let mut held = board.lock().await;
    if held.participants.len() >= hub.config.max_participants_per_board {
        return Err("board-full");
    }
    // A link none of whose pages the document still holds opens nothing (change `guest-links`,
    // design D4); a room loaded for this join alone is unloaded as an idle one.
    let view = match (&link, &role) {
        (Some(_), Role::Guest(pages) | Role::Reader(pages)) => pages.as_deref(),
        _ => None,
    };
    if held.sees_nothing(view) {
        if held.participants.is_empty() {
            let generation = held.generation;
            drop(held);
            tokio::spawn(unload_when_idle(
                Arc::clone(hub),
                name.to_owned(),
                Arc::clone(&board),
                generation,
            ));
        }
        return Err("no-shared-page");
    }
    let color = presence::color(&held);
    held.joined += 1;
    held.generation += 1;
    let id = format!("p{}", held.joined);
    let seed = loop {
        let candidate = drawn_seed();
        if held.seeds.insert(candidate.clone()) {
            break candidate;
        }
    };
    // An owner or a guest may upload images; a reader may not (change `online-images`, D2).
    let upload = (!matches!(role, Role::Reader(_))).then(drawn_key);
    // The seed is stored with the document, so that it is never given again (design D4).
    changed(hub, name, &board, &mut held);
    held.participants.insert(
        id.clone(),
        Participant {
            queue: sender,
            seed,
            role,
            upload,
            owner: account.as_ref().map(|a| a.id),
            account: account.map(|a| a.name),
            link,
            name: guest_name,
            color,
            page: None,
            last_cursor: None,
            held: Default::default(),
            select_n: 0,
            last_seen: std::time::Instant::now(),
            slide: None,
            masked: None,
        },
    );
    // A presentation running lends its slide page to the joiner (change `facilitation`, D2).
    facilitation::joined(&mut held);
    // The welcome is the first message of the queue: any patch numbered later comes after.
    if let Some(welcome) = held.welcome(&id) {
        let _ = held.participants[&id].queue.try_send(welcome);
    }
    // The list of participants follows each welcome, and reaches the others (change `presence`).
    presence::send_peers(&held);
    let count = held.participants.len();
    drop(held);
    log::info(
        "join",
        serde_json::json!({ "board": name, "participant": id, "participants": count }),
    );
    let max = hub.config.max_participants_per_board;
    if count >= high(hub.config.warn_ratio, max) {
        log::warn(
            "participants-high",
            serde_json::json!({ "board": name, "participants": count, "max": max }),
        );
    }
    let rooms = boards.len();
    if rooms >= high(hub.config.warn_ratio, hub.config.max_boards) {
        log::warn(
            "rooms-high",
            serde_json::json!({ "rooms": rooms, "max": hub.config.max_boards }),
        );
    }
    Ok((board, id))
}

/// Takes one message of a participant (design D7): checked, then numbered, applied and put in the
/// queue of every participant of the room under the lock of the room, so that every participant
/// receives the same order (design D2). A refused message is answered, to its sender only, with
/// the error and the board.
async fn receive(hub: &Arc<Hub>, name: &str, shared: &Arc<Mutex<Room>>, from: &str, text: &str) {
    let config = &hub.config;
    let room = shared;
    let parsed = if text.len() > config.max_message_bytes {
        Err("too-large")
    } else {
        match serde_json::from_str::<Incoming>(text) {
            Ok(Incoming::Patch { patch }) => Ok(patch),
            // Facilitation (change `facilitation`, design D2): never numbered, stored nor logged.
            Ok(
                message
                @ (Incoming::Lead { .. } | Incoming::Goto { .. } | Incoming::Present { .. }),
            ) => {
                facilitate(hub, name, room, from, message).await;
                return;
            }
            // Presence (change `presence`, design D4): relayed, never numbered, stored nor logged.
            Ok(presence) => {
                let interval = std::time::Duration::from_millis(config.cursor_interval_ms);
                let mut room = room.lock().await;
                presence::receive(
                    &mut room,
                    from,
                    presence,
                    std::time::Instant::now(),
                    interval,
                    config.max_shapes_per_document,
                );
                return;
            }
            Err(_) => Err("bad-message"),
        }
    };
    let mut room = room.lock().await;
    presence::seen(&mut room, from, std::time::Instant::now());
    let checked = parsed.and_then(|patch| {
        let role = room.participants.get(from).map(|p| &p.role);
        let Some(role) = role.filter(|role| rights::allowed(role, &room.doc, &patch)) else {
            return Err("forbidden");
        };
        // An element another participant holds is not changed (change `presence`, design D4).
        if presence::touches_held(&room, from, &patch) {
            return Err("held");
        }
        // A guest's slides become the full sequence (change `guest-links`, design D5).
        let patch = rights::rewritten(role, &room.doc, &patch);
        validate::validate(&room.doc, &patch, config.max_shapes_per_document).map(|()| patch)
    });
    match checked {
        Ok(patch) => {
            let seq = room.accept(&patch);
            room.broadcast(from, seq, &patch);
            presence::release_deleted(&mut room, from, &patch);
            // A link left without any of its pages closes its participants (design D4).
            room.close_unshared();
            changed(hub, name, shared, &mut room);
        }
        Err(code) => {
            log::info(
                "refused",
                serde_json::json!({ "board": name, "code": code }),
            );
            room.refuse(from, code);
        }
    }
}

/// Takes the facilitation message `message` of `from` on room `name` (change `facilitation`,
/// design D2): a change of the leader sends the list of participants, a `goto` widens the links
/// and leads, a `present` lends the slide page and sends the slide.
async fn facilitate(
    hub: &Arc<Hub>,
    name: &str,
    room: &Arc<Mutex<Room>>,
    from: &str,
    message: Incoming,
) {
    match message {
        Incoming::Lead { on } => {
            let room = &mut *room.lock().await;
            if facilitation::lead(room, from, on) {
                presence::send_peers(room);
            }
        }
        Incoming::Goto { page } => {
            let kinds = facilitation::goto(&mut *room.lock().await, from, &page);
            if let Some(kinds) = kinds {
                lead_to(hub, name, room, from, &page, kinds).await;
            }
        }
        Incoming::Present { frame } => {
            let room = &mut *room.lock().await;
            if let Some(ids) = facilitation::present(room, from, frame) {
                facilitation::send_slide(room, from, &ids);
                // The end takes back the lent pages and the holds on them (design D2).
                if room.presenting.is_none() {
                    presence::send_peers(room);
                }
            }
        }
        Incoming::Patch { .. } | Incoming::Cursor { .. } | Incoming::Select { .. } => {}
    }
}

/// Leads the participants of room `name` to the page `page` of the facilitator `from` (change
/// `facilitation`, design D2): the page is added to the stored links `kinds` outside the lock of
/// the room, their participants get their new view, then every other participant gets `goto`.
async fn lead_to(
    hub: &Arc<Hub>,
    name: &str,
    room: &Arc<Mutex<Room>>,
    from: &str,
    page: &str,
    kinds: Vec<&'static str>,
) {
    for kind in kinds {
        let store = Arc::clone(&hub.store);
        let (board, p) = (name.to_owned(), page.to_owned());
        let added =
            tokio::task::spawn_blocking(move || store.add_link_page(&board, kind, &p)).await;
        if let Ok(Ok(Some(pages))) = added {
            room.lock().await.set_link_pages(kind, &pages);
            log::info(
                "link-set",
                serde_json::json!({ "board": name, "kind": kind }),
            );
        }
    }
    facilitation::send_goto(&*room.lock().await, from, page);
}

/// The rate of one connection (design D7): a token bucket of capacity and refill
/// `max_messages_per_second`; a refused message takes no token.
struct Bucket {
    rate: f64,
    tokens: f64,
    last: std::time::Instant,
}

impl Bucket {
    fn new(per_second: u32) -> Bucket {
        let rate = f64::from(per_second);
        Bucket {
            rate,
            tokens: rate,
            last: std::time::Instant::now(),
        }
    }

    /// True when a message may pass now; it then takes a token.
    fn take(&mut self) -> bool {
        let now = std::time::Instant::now();
        let refill = now.duration_since(self.last).as_secs_f64() * self.rate;
        self.tokens = (self.tokens + refill).min(self.rate);
        self.last = now;
        if self.tokens >= 1.0 {
            self.tokens -= 1.0;
            true
        } else {
            false
        }
    }
}

/// Sets the options of a connection the server accepts: every frame leaves at once (no Nagle
/// delay), since a frame is one small, late-sensitive operation (decision 0102).
pub fn tune_connection(tcp: &tokio::net::TcpStream) {
    let _ = tcp.set_nodelay(true);
}

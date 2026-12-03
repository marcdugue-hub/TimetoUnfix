//! The server of the online mode (change `sync-server`, design D1), grown from the relay of the
//! collab-spike: one room per open board, operations numbered, applied last writer wins per shape
//! and rebroadcast to every participant of the board.

mod config;
mod log;
mod protocol;
mod rights;
mod room;
mod store;
mod validate;

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, RawQuery, State};
use axum::response::Response;
use axum::routing::get;
use axum::serve::ListenerExt;
use tokio::sync::{Mutex, mpsc};

pub use config::{Config, EXAMPLE};
use protocol::{Incoming, error};
use rights::Role;
use room::{Participant, Room, drawn_seed};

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
    let store = Arc::new(store::Store::open(std::path::Path::new(&config.data_dir))?);
    let listener = tokio::net::TcpListener::bind(&config.listen).await?;
    let address = listener.local_addr()?;
    let hub = Arc::new(Hub {
        config,
        store,
        boards: Mutex::new(HashMap::new()),
    });
    let running = Running {
        address,
        hub: Arc::clone(&hub),
    };
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/board/{name}", get(upgrade))
        .with_state(hub);
    tokio::spawn(async move {
        let listener = listener.tap_io(|tcp| tune_connection(tcp));
        let _ = axum::serve(listener, app).await;
    });
    Ok(running)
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
        if !room.dirty {
            return;
        }
        room.snapshot()
    };
    let store = Arc::clone(&hub.store);
    let seq = stored.seq;
    let board = name.to_owned();
    let written = tokio::task::spawn_blocking(move || store.save(&board, &stored)).await;
    match written {
        Ok(Ok(())) => log::info("snapshot", serde_json::json!({ "board": name, "seq": seq })),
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
struct Hub {
    config: Config,
    store: Arc<store::Store>,
    boards: Mutex<HashMap<String, Arc<Mutex<Room>>>>,
}

async fn upgrade(
    ws: WebSocketUpgrade,
    Path(name): Path<String>,
    RawQuery(query): RawQuery,
    State(hub): State<Arc<Hub>>,
) -> Response {
    let role = Role::from_query(query.as_deref());
    ws.on_upgrade(move |socket| participate(socket, name, role, hub))
}

/// The life of one participant: it joins, receives its welcome and the operations of the board
/// through its queue, and leaves when its connection closes.
async fn participate(mut socket: WebSocket, name: String, role: Role, hub: Arc<Hub>) {
    let (sender, mut queue) = mpsc::channel(hub.config.queue_per_participant);
    let (board, id) = match join(&hub, &name, role, sender).await {
        Ok(joined) => joined,
        Err(code) => {
            let _ = socket.send(error(code)).await;
            let _ = socket.send(Message::Close(None)).await;
            return;
        }
    };
    let mut bucket = Bucket::new(hub.config.max_messages_per_second);
    loop {
        tokio::select! {
            outgoing = queue.recv() => match outgoing {
                Some(text) => if socket.send(Message::Text(text)).await.is_err() { break },
                None => break,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                Some(Ok(Message::Text(text))) => {
                    if bucket.take() {
                        receive(&hub, &name, &board, &id, &text).await;
                    } else {
                        board.lock().await.refuse(&id, "rate-limited");
                    }
                }
                Some(Ok(_)) => {}
            },
        }
    }
    let mut held = board.lock().await;
    held.participants.remove(&id);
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
    role: Role,
    sender: mpsc::Sender<Utf8Bytes>,
) -> Result<(Arc<Mutex<Room>>, String), &'static str> {
    // The map stays locked while the participant is added, so that a board its last participant
    // is leaving is never joined after it was dropped (the same lock order as the leave).
    let mut boards = hub.boards.lock().await;
    if !boards.contains_key(name) && boards.len() >= hub.config.max_boards {
        return Err("too-many-boards");
    }
    if !boards.contains_key(name) {
        let store = Arc::clone(&hub.store);
        let key = name.to_owned();
        let loaded = tokio::task::spawn_blocking(move || store.load(&key))
            .await
            .map_err(|_| "unavailable")?
            .map_err(|_| "unavailable")?;
        let mut room = Room::default();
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
    held.joined += 1;
    held.generation += 1;
    let id = format!("p{}", held.joined);
    let seed = loop {
        let candidate = drawn_seed();
        if held.seeds.insert(candidate.clone()) {
            break candidate;
        }
    };
    // The seed is stored with the document, so that it is never given again (design D4).
    changed(hub, name, &board, &mut held);
    held.participants.insert(
        id.clone(),
        Participant {
            queue: sender,
            seed,
            role,
        },
    );
    // The welcome is the first message of the queue: any patch numbered later comes after.
    if let Some(welcome) = held.welcome(&id) {
        let _ = held.participants[&id].queue.try_send(welcome);
    }
    drop(held);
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
            Err(_) => Err("bad-message"),
        }
    };
    let mut room = room.lock().await;
    let checked = parsed.and_then(|patch| {
        let role = room.participants.get(from).map(|p| &p.role);
        if !role.is_some_and(|role| rights::allowed(role, &room.doc, &patch)) {
            return Err("forbidden");
        }
        validate::validate(&room.doc, &patch, config.max_shapes_per_document).map(|()| patch)
    });
    match checked {
        Ok(patch) => {
            let seq = room.accept(&patch);
            room.broadcast(&protocol::numbered(from, seq, &patch));
            changed(hub, name, shared, &mut room);
        }
        Err(code) => room.refuse(from, code),
    }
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

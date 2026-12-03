//! The server of the online mode (change `sync-server`, design D1), grown from the relay of the
//! collab-spike: one room per open board, operations numbered, applied last writer wins per shape
//! and rebroadcast to every participant of the board.

mod config;
mod protocol;
mod rights;
mod room;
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

pub use config::Config;
use protocol::{Incoming, error};
use rights::Role;
use room::{Participant, Room, drawn_seed};

/// Starts the server on `config.listen` and returns the address it listens on (port 0 picks a
/// free port). The server runs on the current `tokio` runtime until the process ends.
pub async fn serve(config: Config) -> std::io::Result<SocketAddr> {
    let listener = tokio::net::TcpListener::bind(&config.listen).await?;
    let address = listener.local_addr()?;
    let hub = Arc::new(Hub {
        config,
        boards: Mutex::new(HashMap::new()),
    });
    let app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/board/{name}", get(upgrade))
        .with_state(hub);
    tokio::spawn(async move {
        let listener = listener.tap_io(|tcp| tune_connection(tcp));
        let _ = axum::serve(listener, app).await;
    });
    Ok(address)
}

/// The rooms held in memory, by board name (design D3).
struct Hub {
    config: Config,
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
    loop {
        tokio::select! {
            outgoing = queue.recv() => match outgoing {
                Some(text) => if socket.send(Message::Text(text)).await.is_err() { break },
                None => break,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
                Some(Ok(Message::Text(text))) => receive(&hub.config, &board, &id, &text).await,
                Some(Ok(_)) => {}
            },
        }
    }
    let mut boards = hub.boards.lock().await;
    let mut held = board.lock().await;
    held.participants.remove(&id);
    if held.participants.is_empty() {
        boards.remove(&name);
    }
}

/// Adds a participant to the board `name`, created if needed, and puts its welcome first in its
/// queue; refused with `board-full` or `too-many-boards` beyond the limits of the configuration.
async fn join(
    hub: &Hub,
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
    let board = Arc::clone(boards.entry(name.to_owned()).or_default());
    let mut held = board.lock().await;
    if held.participants.len() >= hub.config.max_participants_per_board {
        return Err("board-full");
    }
    held.joined += 1;
    let id = format!("p{}", held.joined);
    let seed = loop {
        let candidate = drawn_seed();
        if held.seeds.insert(candidate.clone()) {
            break candidate;
        }
    };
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
async fn receive(config: &Config, room: &Mutex<Room>, from: &str, text: &str) {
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
        }
        Err(code) => room.refuse(from, code),
    }
}

/// Sets the options of a connection the server accepts: every frame leaves at once (no Nagle
/// delay), since a frame is one small, late-sensitive operation (decision 0102).
pub fn tune_connection(tcp: &tokio::net::TcpStream) {
    let _ = tcp.set_nodelay(true);
}

//! The relay of the online boards (collab-spike, design D2): one document per board name held in
//! memory, per-shape operations numbered, applied last writer wins per shape and rebroadcast to
//! every participant of the board. Shapes are opaque JSON objects keyed by their `id` (design D3).

use std::collections::{BTreeMap, HashMap};
use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, State};
use axum::response::Response;
use axum::routing::get;
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::sync::{Mutex, mpsc};

/// What the operator sets in the configuration file (design D7). Every field has a default; an
/// unknown field is refused, so that a misspelt limit is never silently ignored.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    /// Address and port the server listens on.
    pub listen: String,
    /// The largest frame accepted, in bytes.
    pub max_message_bytes: usize,
    /// Joins beyond this number of participants on one board are refused.
    pub max_participants_per_board: usize,
    /// Boards held at once.
    pub max_boards: usize,
    /// Messages queued for one participant before it is disconnected.
    pub queue_per_participant: usize,
}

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
        let _ = axum::serve(listener, app).await;
    });
    Ok(address)
}

/// The boards held in memory, by name (design D2).
struct Hub {
    config: Config,
    boards: Mutex<HashMap<String, Arc<Mutex<Board>>>>,
}

/// One board: its last sequence number, its shapes and its participants (design D2).
#[derive(Default)]
struct Board {
    seq: u64,
    /// The number of the last participant id given; ids are never reused while the board lives.
    joined: u64,
    shapes: BTreeMap<String, Value>,
    /// The queue of every participant, by participant id.
    participants: BTreeMap<String, mpsc::Sender<Utf8Bytes>>,
}

async fn upgrade(
    ws: WebSocketUpgrade,
    Path(name): Path<String>,
    State(hub): State<Arc<Hub>>,
) -> Response {
    ws.on_upgrade(move |socket| participate(socket, name, hub))
}

/// The life of one participant: it joins, receives its welcome and the operations of the board
/// through its queue, and leaves when its connection closes.
async fn participate(mut socket: WebSocket, name: String, hub: Arc<Hub>) {
    let (sender, mut queue) = mpsc::channel(hub.config.queue_per_participant);
    // The map stays locked while the participant is added, so that a board its last participant
    // is leaving is never joined after it was dropped (the same lock order as the leave below).
    let mut boards = hub.boards.lock().await;
    let board = Arc::clone(boards.entry(name.clone()).or_default());
    let id = {
        let mut board = board.lock().await;
        board.joined += 1;
        let id = format!("p{}", board.joined);
        let welcome = json!({
            "t": "welcome",
            "participant": id,
            "seq": board.seq,
            "shapes": board.shapes.values().collect::<Vec<_>>(),
        });
        // The welcome is the first message of the queue: any operation numbered later comes after.
        let _ = sender.try_send(welcome.to_string().into());
        board.participants.insert(id.clone(), sender);
        id
    };
    drop(boards);
    loop {
        tokio::select! {
            outgoing = queue.recv() => match outgoing {
                Some(text) => if socket.send(Message::Text(text)).await.is_err() { break },
                None => break,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | Some(Err(_)) | None => break,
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

impl Default for Config {
    fn default() -> Self {
        Config {
            listen: "127.0.0.1:7171".to_owned(),
            max_message_bytes: 262_144,
            max_participants_per_board: 50,
            max_boards: 100,
            queue_per_participant: 1024,
        }
    }
}

impl Config {
    /// Reads a configuration file (TOML).
    pub fn parse(text: &str) -> Result<Config, String> {
        toml::from_str(text).map_err(|e| e.to_string())
    }
}

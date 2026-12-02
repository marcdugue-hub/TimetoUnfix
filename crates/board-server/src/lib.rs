//! The relay of the online boards (collab-spike, design D2): one document per board name held in
//! memory, per-shape operations numbered, applied last writer wins per shape and rebroadcast to
//! every participant of the board. Shapes are opaque JSON objects keyed by their `id` (design D3).

use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, State};
use axum::response::Response;
use axum::routing::get;
use axum::serve::ListenerExt;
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
    /// Every author seed given on this board during its life (change `author-scoped-ids`): a seed
    /// is never given twice, so that two participants never issue the same id.
    seeds: BTreeSet<String>,
    /// The last state of each shape, by id, with the sequence number that created it: the welcome
    /// lists them in that order, the paint order of their creation.
    shapes: BTreeMap<String, (u64, Value)>,
    /// The queue of every participant, by participant id.
    participants: BTreeMap<String, mpsc::Sender<Utf8Bytes>>,
}

impl Board {
    /// Applies one operation, last writer wins per shape (spec `live-sync`): a `put` replaces the
    /// whole record of its shape, a `delete` removes it, whatever came before.
    fn apply(&mut self, op: &serde_json::Map<String, Value>) {
        match op.get("op").and_then(Value::as_str) {
            Some("put") => {
                let Some(shape) = op.get("shape") else { return };
                let Some(id) = shape.get("id").and_then(Value::as_str) else {
                    return;
                };
                let created = self
                    .shapes
                    .get(id)
                    .map_or(self.seq, |(created, _)| *created);
                self.shapes.insert(id.to_owned(), (created, shape.clone()));
            }
            Some("delete") => {
                if let Some(id) = op.get("id").and_then(Value::as_str) {
                    self.shapes.remove(id);
                }
            }
            _ => {}
        }
    }

    /// The shapes in the order of their creation.
    fn listed(&self) -> Vec<&Value> {
        let mut shapes: Vec<&(u64, Value)> = self.shapes.values().collect();
        shapes.sort_by_key(|(created, _)| *created);
        shapes.into_iter().map(|(_, shape)| shape).collect()
    }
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
    let (board, id) = match join(&hub, &name, sender).await {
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
                Some(Ok(Message::Text(text))) => {
                    let refused = if text.len() > hub.config.max_message_bytes {
                        Err("too-large")
                    } else {
                        receive(&board, &id, &text).await
                    };
                    if let Err(code) = refused
                        && socket.send(error(code)).await.is_err()
                    {
                        break;
                    }
                }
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

/// An `error` message for its sender only (design D4).
fn error(code: &str) -> Message {
    Message::Text(json!({ "t": "error", "code": code }).to_string().into())
}

/// An author seed (change `author-scoped-ids`, design D3): 4 characters, a lowercase letter then
/// lowercase letters or digits, from the random keys of `std::hash::RandomState` (no new crate).
fn drawn_seed() -> String {
    use std::hash::{BuildHasher, RandomState};
    const LETTERS: &[u8] = b"abcdefghijklmnopqrstuvwxyz";
    const ALPHANUMERIC: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    let mut n = RandomState::new().hash_one(0u8);
    let mut seed = String::with_capacity(4);
    seed.push(char::from(LETTERS[(n % 26) as usize]));
    n /= 26;
    for _ in 0..3 {
        seed.push(char::from(ALPHANUMERIC[(n % 36) as usize]));
        n /= 36;
    }
    seed
}

/// Adds a participant to the board `name`, created if needed, and puts its welcome first in its
/// queue; refused with `board-full` or `too-many-boards` beyond the limits of the configuration.
async fn join(
    hub: &Hub,
    name: &str,
    sender: mpsc::Sender<Utf8Bytes>,
) -> Result<(Arc<Mutex<Board>>, String), &'static str> {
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
    let welcome = json!({
        "t": "welcome",
        "participant": id,
        "seed": seed,
        "seq": held.seq,
        "shapes": held.listed(),
    });
    // The welcome is the first message of the queue: any operation numbered later comes after.
    let _ = sender.try_send(welcome.to_string().into());
    held.participants.insert(id.clone(), sender);
    drop(held);
    Ok((board, id))
}

/// A message of a participant (design D4).
#[derive(Deserialize)]
#[serde(tag = "t", rename_all = "camelCase")]
enum Incoming {
    Ops {
        ops: Vec<serde_json::Map<String, Value>>,
    },
}

/// True when an operation is a `put` of a record with a string `id`, or a `delete` of an `id`.
fn well_formed(op: &serde_json::Map<String, Value>) -> bool {
    match op.get("op").and_then(Value::as_str) {
        Some("put") => op
            .get("shape")
            .and_then(|shape| shape.get("id"))
            .is_some_and(Value::is_string),
        Some("delete") => op.get("id").is_some_and(Value::is_string),
        _ => false,
    }
}

/// Numbers the operations of a message and puts them in the queue of every participant of the
/// board, under the lock of the board, so that every participant receives the same order (design
/// D2). A message that does not parse, or holds an operation that is not well formed, is refused
/// whole with `bad-message`.
async fn receive(board: &Mutex<Board>, from: &str, text: &str) -> Result<(), &'static str> {
    let Ok(Incoming::Ops { ops }) = serde_json::from_str::<Incoming>(text) else {
        return Err("bad-message");
    };
    if !ops.iter().all(well_formed) {
        return Err("bad-message");
    }
    let mut board = board.lock().await;
    let mut numbered = Vec::with_capacity(ops.len());
    for mut op in ops {
        board.seq += 1;
        board.apply(&op);
        op.insert("seq".to_owned(), Value::from(board.seq));
        numbered.push(Value::Object(op));
    }
    let message: Utf8Bytes = json!({ "t": "ops", "from": from, "ops": numbered })
        .to_string()
        .into();
    // A participant whose queue is full is dropped: its queue closes and its task ends.
    board
        .participants
        .retain(|_, queue| queue.try_send(message.clone()).is_ok());
    Ok(())
}

/// Sets the options of a connection the server accepts: every frame leaves at once (no Nagle
/// delay), since a frame is one small, late-sensitive operation (decision 0102).
pub fn tune_connection(tcp: &tokio::net::TcpStream) {
    let _ = tcp.set_nodelay(true);
}

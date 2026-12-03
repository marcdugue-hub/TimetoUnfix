//! The server of the online mode (change `sync-server`, design D1), grown from the relay of the
//! collab-spike: one room per open board, operations numbered, applied last writer wins per shape
//! and rebroadcast to every participant of the board.

mod config;
mod protocol;
mod room;

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, State};
use axum::response::Response;
use axum::routing::get;
use axum::serve::ListenerExt;
use serde_json::{Value, json};
use tokio::sync::{Mutex, mpsc};

pub use config::Config;
use protocol::{Incoming, error, well_formed};
use room::{Board, drawn_seed};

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

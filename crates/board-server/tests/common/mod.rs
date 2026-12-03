//! Helpers of the server tests (change `sync-server`): a real server, real WebSocket clients, and
//! patches built with the `board-model` types so that they stay the real wire format.
#![allow(dead_code)]

use std::net::SocketAddr;
use std::time::Duration;

use board_model::{DEFAULT_PAGE_ID, Document, PATCH_VERSION, Page, PageId, Patch, PatchOp, Shape};
use board_server::{Config, serve};
use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

pub type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// How long a test waits for a message that must come.
pub const WAIT: Duration = Duration::from_secs(5);
/// How long a test waits to be sure that a message does not come.
pub const SILENCE: Duration = Duration::from_millis(300);

/// The configuration of an in-process server: a free port, a fresh data directory.
pub fn config() -> Config {
    Config {
        listen: "127.0.0.1:0".to_owned(),
        data_dir: fresh_dir("data").display().to_string(),
        ..Config::default()
    }
}

/// A fresh empty directory of the temporary folder.
pub fn fresh_dir(label: &str) -> std::path::PathBuf {
    use std::sync::atomic::{AtomicU64, Ordering};
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .expect("a clock")
        .as_nanos();
    let dir = std::env::temp_dir().join(format!(
        "board-server-test-{label}-{}-{nanos}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    std::fs::create_dir_all(&dir).expect("a temporary directory");
    dir
}

pub async fn start(config: Config) -> SocketAddr {
    serve(config).await.expect("the server starts")
}

/// Joins `board` with the query `query` (for instance `role=guest&pages=page-0`, design D6).
pub async fn join_with(addr: SocketAddr, board: &str, query: &str) -> Socket {
    let url = if query.is_empty() {
        format!("ws://{addr}/board/{board}")
    } else {
        format!("ws://{addr}/board/{board}?{query}")
    };
    let (socket, _) = connect_async(url)
        .await
        .expect("the board accepts the connection");
    socket
}

/// A participant joined to `board` with `query`, and its welcome.
pub async fn welcomed(addr: SocketAddr, board: &str, query: &str) -> (Socket, Value) {
    let mut socket = join_with(addr, board, query).await;
    let welcome = recv(&mut socket).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    (socket, welcome)
}

/// A participant joined to `board` with `query`, its welcome read.
pub async fn joined_with(addr: SocketAddr, board: &str, query: &str) -> Socket {
    welcomed(addr, board, query).await.0
}

pub async fn recv(socket: &mut Socket) -> Value {
    loop {
        let message = tokio::time::timeout(WAIT, socket.next())
            .await
            .expect("a message in time")
            .expect("the connection stays open")
            .expect("a frame");
        if let Message::Text(text) = message {
            return serde_json::from_str(&text).expect("a JSON message");
        }
    }
}

pub async fn send(socket: &mut Socket, value: Value) {
    socket
        .send(Message::text(value.to_string()))
        .await
        .expect("the frame is sent");
}

/// True when nothing arrives on `socket` for a while.
pub async fn silent(socket: &mut Socket) -> bool {
    tokio::time::timeout(SILENCE, socket.next()).await.is_err()
}

pub fn first_page() -> PageId {
    PageId::new(DEFAULT_PAGE_ID)
}

/// A Post-it at `x`, as the editor writes it.
pub fn post_it(id: &str, x: f64) -> Shape {
    serde_json::from_value(json!({
        "id": id, "kind": "postIt", "x": x, "y": 0.0, "w": 120.0, "h": 120.0
    }))
    .expect("a Post-it")
}

/// A `put` of `shape` on `page`.
pub fn put_on(page: &PageId, shape: Shape) -> PatchOp {
    PatchOp::Put {
        page: page.clone(),
        shape,
        index: None,
    }
}

/// A `put` of a Post-it of the first page at `x`.
pub fn put(id: &str, x: f64) -> PatchOp {
    put_on(&first_page(), post_it(id, x))
}

/// An empty page `id`.
pub fn page(id: &str) -> Page {
    Page {
        id: PageId::new(id),
        name: id.to_owned(),
        shapes: Vec::new(),
        groups: Vec::new(),
        background: None,
        background_ref: None,
    }
}

/// A patch of the current version holding `ops`.
pub fn patch(ops: Vec<PatchOp>) -> Patch {
    Patch {
        v: PATCH_VERSION,
        author: None,
        base: 0,
        ops,
    }
}

/// Sends one patch holding `ops`.
pub async fn send_patch(socket: &mut Socket, ops: Vec<PatchOp>) {
    send(socket, json!({ "t": "patch", "patch": patch(ops) })).await;
}

/// The next `patch` message, with its number.
pub async fn recv_patch(socket: &mut Socket) -> Value {
    let message = recv(socket).await;
    assert_eq!(message["t"], "patch", "{message}");
    message
}

/// Sends one patch holding `ops` and waits for its echo, so that the room applied it.
pub async fn apply(socket: &mut Socket, ops: Vec<PatchOp>) -> u64 {
    send_patch(socket, ops).await;
    recv_patch(socket).await["seq"]
        .as_u64()
        .expect("a sequence number")
}

/// The document of a welcome.
pub fn document_of(welcome: &Value) -> Document {
    serde_json::from_value(welcome["document"].clone()).expect("a document")
}

/// The `error` of `code`, then the board as the server holds it (design D7): its document.
pub async fn refused_with(socket: &mut Socket, code: &str) -> Document {
    assert_eq!(recv(socket).await, json!({ "t": "error", "code": code }));
    let welcome = recv(socket).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    document_of(&welcome)
}

/// The document a participant who joins `board` now receives.
pub async fn board_of(addr: SocketAddr, board: &str) -> Document {
    document_of(&welcomed(addr, board, "").await.1)
}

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

pub mod auth;
pub mod links;
pub mod process;

pub type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// How long a test waits for a message that must come.
pub const WAIT: Duration = Duration::from_secs(5);
/// How long a test waits to be sure that a message does not come.
pub const SILENCE: Duration = Duration::from_millis(300);

/// The configuration of an in-process server: a free port, a fresh data directory, and the join
/// address trusted for the roles (change `owner-auth`, design D10), so that the tests written
/// before owner sign-in keep their meaning.
pub fn config() -> Config {
    Config {
        listen: "127.0.0.1:0".to_owned(),
        data_dir: fresh_dir("data").display().to_string(),
        trust_address_roles: true,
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

/// True when `message` is a presence message (`peers` or `cursor`, change `presence`), which the
/// tests written before presence skip, as an old page ignores them.
pub fn is_presence(message: &Value) -> bool {
    message["t"] == "peers" || message["t"] == "cursor"
}

/// The next text message that is not a presence message.
pub async fn recv(socket: &mut Socket) -> Value {
    loop {
        let message = recv_any(socket).await;
        if !is_presence(&message) {
            return message;
        }
    }
}

/// The next text message, whatever its type (change `presence`).
pub async fn recv_any(socket: &mut Socket) -> Value {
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

/// The next message of type `t`, skipping the others (change `presence`).
pub async fn next_of(socket: &mut Socket, t: &str) -> Value {
    loop {
        let message = recv_any(socket).await;
        if message["t"] == t {
            return message;
        }
    }
}

/// Every message of type `t` that arrives on `socket` until it stays silent for a while (change
/// `presence`); the messages of other types are read and dropped.
pub async fn frames_of(socket: &mut Socket, t: &str) -> Vec<Value> {
    let mut found = Vec::new();
    while let Ok(Some(Ok(message))) = tokio::time::timeout(SILENCE, socket.next()).await {
        if let Message::Text(text) = message {
            let value: Value = serde_json::from_str(&text).expect("a JSON message");
            if value["t"] == t {
                found.push(value);
            }
        }
    }
    found
}

/// Every text message that arrives on `socket` until it stays silent for a while.
pub async fn frames_of_any(socket: &mut Socket) -> Vec<Value> {
    let mut found = Vec::new();
    while let Ok(Some(Ok(message))) = tokio::time::timeout(SILENCE, socket.next()).await {
        if let Message::Text(text) = message {
            found.push(serde_json::from_str(&text).expect("a JSON message"));
        }
    }
    found
}

/// Sends the position `x`, `y` of the pointer on `page`, or its leave when `page` is `None`
/// (change `presence`, design D1).
pub async fn send_cursor(socket: &mut Socket, page: Option<&str>, x: f64, y: f64) {
    let message = match page {
        Some(page) => json!({ "t": "cursor", "page": page, "x": x, "y": y }),
        None => json!({ "t": "cursor", "page": null }),
    };
    send(socket, message).await;
}

/// Sends the whole selection `ids` of `page`, numbered `n` (change `presence`, design D1).
pub async fn send_select(socket: &mut Socket, n: u64, page: &str, ids: &[&str]) {
    send(
        socket,
        json!({ "t": "select", "n": n, "page": page, "ids": ids }),
    )
    .await;
}

/// The held elements of `participant` in the last of the `peers` messages `lists` (none when
/// there is no list or no entry of it).
pub fn held_in(lists: &[Value], participant: &Value) -> Value {
    lists
        .last()
        .and_then(|list| list["peers"].as_array())
        .and_then(|peers| peers.iter().find(|p| &p["participant"] == participant))
        .map_or(json!([]), |entry| entry["held"].clone())
}

pub async fn send(socket: &mut Socket, value: Value) {
    socket
        .send(Message::text(value.to_string()))
        .await
        .expect("the frame is sent");
}

/// True when nothing arrives on `socket` for a while.
pub async fn silent(socket: &mut Socket) -> bool {
    // Presence messages do not count (change `presence`).
    loop {
        match tokio::time::timeout(SILENCE, socket.next()).await {
            Err(_) => return true,
            Ok(Some(Ok(Message::Text(text))))
                if serde_json::from_str::<Value>(&text).is_ok_and(|m| is_presence(&m)) => {}
            Ok(_) => return false,
        }
    }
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
        hidden_tools: Default::default(),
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

/// An HTTP answer read by `http`: its status, its headers (names in lowercase) and its body.
pub struct Answer {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Answer {
    /// The value of header `name` (lowercase), if any.
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers
            .iter()
            .find(|(n, _)| n == name)
            .map(|(_, v)| v.as_str())
    }

    /// The body read as JSON.
    pub fn json(&self) -> Value {
        serde_json::from_slice(&self.body).unwrap_or_else(|_| {
            panic!(
                "a JSON body, got {} {:?}",
                self.status,
                String::from_utf8_lossy(&self.body)
            )
        })
    }
}

/// One HTTP/1.1 request over a fresh connection (`Connection: close`), so that the tests need no
/// HTTP client crate: `headers` are sent as given, `body` with its length.
pub async fn http(
    addr: SocketAddr,
    method: &str,
    path: &str,
    headers: &[(&str, &str)],
    body: &[u8],
) -> Answer {
    use tokio::io::AsyncWriteExt;
    let mut tcp = TcpStream::connect(addr).await.expect("a connection");
    let mut head = format!(
        "{method} {path} HTTP/1.1\r\nHost: {addr}\r\nConnection: close\r\nContent-Length: {}\r\n",
        body.len()
    );
    for (name, value) in headers {
        head.push_str(&format!("{name}: {value}\r\n"));
    }
    head.push_str("\r\n");
    tcp.write_all(head.as_bytes())
        .await
        .expect("the head is sent");
    // The server may answer before the whole body is read (a refusal): a write error is not one.
    let _ = tcp.write_all(body).await;
    read_answer(tcp).await
}

/// The answer read from `tcp` until the server closes it (`Connection: close`).
pub async fn read_answer(mut tcp: TcpStream) -> Answer {
    use tokio::io::AsyncReadExt;
    let mut raw = Vec::new();
    let _ = tokio::time::timeout(Duration::from_secs(30), tcp.read_to_end(&mut raw)).await;
    let split = raw
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .unwrap_or_else(|| panic!("an HTTP answer, got {:?}", String::from_utf8_lossy(&raw)));
    let head = String::from_utf8_lossy(&raw[..split]).to_string();
    let mut lines = head.split("\r\n");
    let status = lines
        .next()
        .and_then(|l| l.split(' ').nth(1))
        .and_then(|s| s.parse().ok())
        .expect("a status line");
    let headers: Vec<(String, String)> = lines
        .filter_map(|l| l.split_once(':'))
        .map(|(n, v)| (n.trim().to_ascii_lowercase(), v.trim().to_owned()))
        .collect();
    let mut body = raw[split + 4..].to_vec();
    if headers
        .iter()
        .any(|(n, v)| n == "transfer-encoding" && v.contains("chunked"))
    {
        body = unchunk(&body);
    }
    Answer {
        status,
        headers,
        body,
    }
}

fn unchunk(mut raw: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    loop {
        let Some(end) = raw.windows(2).position(|w| w == b"\r\n") else {
            return out;
        };
        let size =
            usize::from_str_radix(String::from_utf8_lossy(&raw[..end]).trim(), 16).unwrap_or(0);
        if size == 0 {
            return out;
        }
        out.extend_from_slice(&raw[end + 2..end + 2 + size]);
        raw = &raw[end + 2 + size + 2..];
    }
}

/// Uploads `bytes` to board `board` with the key `key` (no `Authorization` header when `None`).
pub async fn upload(addr: SocketAddr, board: &str, key: Option<&str>, bytes: &[u8]) -> Answer {
    let bearer = key.map(|k| format!("Bearer {k}"));
    let mut headers = vec![("Content-Type", "application/octet-stream")];
    if let Some(bearer) = &bearer {
        headers.push(("Authorization", bearer.as_str()));
    }
    http(
        addr,
        "POST",
        &format!("/board/{board}/media"),
        &headers,
        bytes,
    )
    .await
}

/// The upload key of a welcome.
pub fn key_of(welcome: &Value) -> String {
    welcome["upload"]
        .as_str()
        .unwrap_or_else(|| panic!("an upload key in the welcome {welcome}"))
        .to_owned()
}

fn png_chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
    let mut out = (data.len() as u32).to_be_bytes().to_vec();
    out.extend_from_slice(kind);
    out.extend_from_slice(data);
    out.extend_from_slice(&[1, 2, 3, 4]);
    out
}

/// A PNG whose `IDAT` holds `pixels` and which carries the chunks `extra` before it.
pub fn png_with(pixels: &[u8], extra: &[(&[u8; 4], &[u8])]) -> Vec<u8> {
    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut d = 20u32.to_be_bytes().to_vec();
    d.extend_from_slice(&10u32.to_be_bytes());
    d.extend_from_slice(&[8, 2, 0, 0, 0]);
    out.extend(png_chunk(b"IHDR", &d));
    for (kind, data) in extra {
        out.extend(png_chunk(kind, data));
    }
    out.extend(png_chunk(b"IDAT", pixels));
    out.extend(png_chunk(b"IEND", &[]));
    out
}

/// A small PNG whose `IDAT` holds `pixels`.
pub fn png(pixels: &[u8]) -> Vec<u8> {
    png_with(pixels, &[])
}

/// A PNG of exactly `size` bytes (at least 57), different for each `seed`.
pub fn png_of_size(size: usize, seed: u8) -> Vec<u8> {
    let overhead = png(&[]).len();
    let mut pixels = vec![seed; size - overhead];
    pixels[0] = seed;
    png(&pixels)
}

/// The id the server gives to `bytes`: the SHA-256 of what the pipeline prepares of them.
pub fn prepared_id(bytes: &[u8]) -> String {
    board_file::asset_id(&board_file::image::prepare(bytes).expect("an image").bytes)
}

/// The number of images stored in the database of `config` (read beside the running server).
pub fn media_rows(config: &Config) -> i64 {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row("SELECT COUNT(*) FROM media", [], |row| row.get(0))
        .expect("the media table")
}

/// The chunk types of a PNG, in order.
pub fn png_chunks(bytes: &[u8]) -> Vec<String> {
    let mut out = Vec::new();
    let mut at = 8;
    while at + 8 <= bytes.len() {
        let len = u32::from_be_bytes([bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]]);
        out.push(String::from_utf8_lossy(&bytes[at + 4..at + 8]).to_string());
        at += 12 + len as usize;
    }
    out
}

/// A JPEG of 300 by 200 with an Exif segment.
pub fn jpeg_with_exif() -> Vec<u8> {
    fn segment(marker: u8, payload: &[u8]) -> Vec<u8> {
        let mut out = vec![0xff, marker];
        out.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
        out.extend_from_slice(payload);
        out
    }
    let mut out = vec![0xff, 0xd8];
    out.extend(segment(0xe0, b"JFIF\0\x01\x01\0\0\x01\0\x01\0\0"));
    out.extend(segment(0xe1, b"Exif\0\0MM\0*\0\0\0\x08"));
    out.extend(segment(0xdb, &[0; 65]));
    out.extend(segment(0xc0, &[8, 0, 200, 1, 44, 1, 1, 0x11, 0]));
    out.extend(segment(0xc4, &[0; 17]));
    out.extend(segment(0xda, &[1, 1, 0, 0, 63, 0]));
    out.extend_from_slice(&[0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]);
    out.extend_from_slice(&[0xff, 0xd9]);
    out
}

/// An SVG of 120 by 80 holding `body`.
pub fn svg(body: &str) -> Vec<u8> {
    format!(r#"<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80">{body}</svg>"#)
        .into_bytes()
}

/// An image of the first page at `x` that shows asset `asset`.
pub fn image(id: &str, x: f64, asset: &str) -> Shape {
    serde_json::from_value(json!({
        "id": id, "kind": "image", "x": x, "y": 0.0, "w": 20.0, "h": 10.0, "asset": asset
    }))
    .expect("an image")
}

/// The status of `GET /media/<id>`.
pub async fn media_status(addr: SocketAddr, id: &str) -> u16 {
    http(addr, "GET", &format!("/media/{id}"), &[], &[])
        .await
        .status
}

/// True when the server closes `socket` (a close frame or the end of the stream) in time.
pub async fn closed(socket: &mut Socket) -> bool {
    loop {
        match tokio::time::timeout(WAIT, socket.next()).await {
            Err(_) => return false,
            Ok(None) | Ok(Some(Err(_))) | Ok(Some(Ok(Message::Close(_)))) => return true,
            Ok(Some(Ok(_))) => {}
        }
    }
}

/// The number of stored documents named `name` in the data directory `data_dir`.
pub fn stored_documents(data_dir: &str, name: &str) -> i64 {
    let path = std::path::Path::new(data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row(
        "SELECT COUNT(*) FROM documents WHERE name = ?1",
        [name],
        |row| row.get(0),
    )
    .expect("the documents table")
}

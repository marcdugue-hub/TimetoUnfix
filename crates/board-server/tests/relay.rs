//! The server of `live-sync` and `sync-server` (change `sync-server`, design D2): a real server on
//! port 0 and real WebSocket clients speaking patches. Each test names its requirement and scenario
//! in its doc line.

use std::net::SocketAddr;
use std::time::Duration;

use board_model::{
    DEFAULT_PAGE_ID, Document, PATCH_VERSION, PageId, Patch, PatchOp, Shape, ShapeId,
};
use board_server::{Config, serve};
use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

mod common;

type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// How long a test waits for a message that must come.
const WAIT: Duration = Duration::from_secs(5);
/// How long a test waits to be sure that a message does not come.
const SILENCE: Duration = Duration::from_millis(300);

/// The configuration of an in-process server: a free port, a fresh data directory of the
/// temporary folder (the server stores its documents there, design D4).
/// The directory comes from `common::fresh_dir`, whose counter keeps two servers started in the
/// same clock tick apart (change `flaky-tests-batch7`, design D1).
fn config() -> Config {
    Config {
        listen: "127.0.0.1:0".to_owned(),
        data_dir: common::fresh_dir("relay").display().to_string(),
        // The join address gives the roles (change `owner-auth`, design D10).
        trust_address_roles: true,
        ..Config::default()
    }
}

async fn start(config: Config) -> SocketAddr {
    serve(config).await.expect("the server starts")
}

async fn join(addr: SocketAddr, board: &str) -> Socket {
    let (socket, _) = connect_async(format!("ws://{addr}/board/{board}"))
        .await
        .expect("the board accepts the connection");
    socket
}

/// True when the text `text` is a presence message (`peers` or `cursor`, change `presence`),
/// which these tests skip, as an old page ignores them.
fn is_presence(text: &str) -> bool {
    serde_json::from_str::<Value>(text).is_ok_and(|m| m["t"] == "peers" || m["t"] == "cursor")
}

async fn recv(socket: &mut Socket) -> Value {
    loop {
        let message = tokio::time::timeout(WAIT, socket.next())
            .await
            .expect("a message in time")
            .expect("the connection stays open")
            .expect("a frame");
        if let Message::Text(text) = message
            && !is_presence(&text)
        {
            return serde_json::from_str(&text).expect("a JSON message");
        }
    }
}

async fn send(socket: &mut Socket, value: Value) {
    socket
        .send(Message::text(value.to_string()))
        .await
        .expect("the frame is sent");
}

/// A Post-it of the first page at `x`, as the editor writes it.
fn post_it(id: &str, x: f64) -> Shape {
    serde_json::from_value(json!({
        "id": id, "kind": "postIt", "x": x, "y": 0.0, "w": 120.0, "h": 120.0
    }))
    .expect("a Post-it")
}

fn first_page() -> PageId {
    PageId::new(DEFAULT_PAGE_ID)
}

/// A `put` of a Post-it of the first page at `x`.
fn put(id: &str, x: f64) -> PatchOp {
    put_shape(post_it(id, x))
}

/// A `put` of `shape` on the first page.
fn put_shape(shape: Shape) -> PatchOp {
    PatchOp::Put {
        page: first_page(),
        shape,
        index: None,
    }
}

fn delete(id: &str) -> PatchOp {
    PatchOp::Delete {
        page: first_page(),
        id: ShapeId::new(id),
    }
}

/// A patch of the current version holding `ops`.
fn patch(ops: Vec<PatchOp>) -> Patch {
    Patch {
        v: PATCH_VERSION,
        author: None,
        base: 0,
        ops,
    }
}

/// The message of a participant that sends one patch (design D2).
fn patch_message(ops: Vec<PatchOp>) -> Value {
    json!({ "t": "patch", "patch": patch(ops) })
}

/// Sends one patch holding `ops`.
async fn send_patch(socket: &mut Socket, ops: Vec<PatchOp>) {
    send(socket, patch_message(ops)).await;
}

/// A participant joined to `board`, its welcome read.
async fn joined(addr: SocketAddr, board: &str) -> Socket {
    let mut socket = join(addr, board).await;
    let welcome = recv(&mut socket).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    socket
}

/// The next `patch` message, with its number.
async fn recv_patch(socket: &mut Socket) -> Value {
    let message = recv(socket).await;
    assert_eq!(message["t"], "patch", "{message}");
    message
}

/// The sequence numbers of the next `count` patches received.
async fn recv_seqs(socket: &mut Socket, count: usize) -> Vec<u64> {
    let mut seqs = Vec::new();
    while seqs.len() < count {
        let message = recv_patch(socket).await;
        seqs.push(message["seq"].as_u64().expect("a sequence number"));
    }
    seqs
}

/// True when nothing arrives on `socket` for a while.
async fn silent(socket: &mut Socket) -> bool {
    loop {
        match tokio::time::timeout(SILENCE, socket.next()).await {
            Err(_) => return true,
            Ok(Some(Ok(Message::Text(text)))) if is_presence(&text) => {}
            Ok(_) => return false,
        }
    }
}

/// The document of a welcome.
fn document_of(welcome: &Value) -> Document {
    serde_json::from_value(welcome["document"].clone()).expect("a document")
}

/// A participant who joins receives the board › A participant who joins an empty board gets an id
/// and no shape
#[tokio::test]
async fn a_participant_who_joins_an_empty_board_gets_an_id_and_no_shape() {
    let addr = start(config()).await;
    let mut first = join(addr, "a").await;
    let mut welcome = recv(&mut first).await;
    // The welcome carries an author seed too (change `author-scoped-ids`); it is drawn.
    let seed = welcome
        .as_object_mut()
        .and_then(|w| w.remove("seed"))
        .expect("an author seed");
    assert!(a_seed(&seed), "{seed}");
    // An owner's welcome carries its upload key too (change `online-images`); it is drawn.
    let key = welcome
        .as_object_mut()
        .and_then(|w| w.remove("upload"))
        .expect("an upload key");
    assert!(
        key.as_str()
            .is_some_and(|k| k.len() == 64 && k.bytes().all(|b| b.is_ascii_hexdigit())),
        "{key}"
    );
    let document = welcome
        .as_object_mut()
        .and_then(|w| w.remove("document"))
        .expect("a document");
    assert_eq!(
        serde_json::from_value::<Document>(document).expect("a document"),
        Document::default()
    );
    assert_eq!(
        welcome,
        json!({
            "t": "welcome", "participant": "p1", "role": "owner", "seq": 0,
            "color": 0, "cursorMs": 50
        })
    );
}

/// True when `seed` is an author seed of the server: 4 characters, lowercase ASCII letters and
/// digits, starting with a letter (change `author-scoped-ids`).
fn a_seed(seed: &Value) -> bool {
    seed.as_str().is_some_and(|s| {
        s.len() == 4
            && s.starts_with(|c: char| c.is_ascii_lowercase())
            && s.chars()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
    })
}

/// A participant who joins receives the board › Two participants receive different seeds
#[tokio::test]
async fn two_participants_receive_different_seeds() {
    let addr = start(config()).await;
    let mut first = join(addr, "a").await;
    let one = recv(&mut first).await["seed"].clone();
    let mut second = join(addr, "a").await;
    let two = recv(&mut second).await["seed"].clone();
    assert!(a_seed(&one), "{one}");
    assert!(a_seed(&two), "{two}");
    assert_ne!(one, two);
}

/// A participant who joins receives the board › Each participant who joins gets its own id
#[tokio::test]
async fn each_participant_who_joins_one_board_gets_its_own_id() {
    let addr = start(config()).await;
    let mut first = join(addr, "a").await;
    let mut second = join(addr, "a").await;
    assert_eq!(recv(&mut first).await["participant"], "p1");
    assert_eq!(recv(&mut second).await["participant"], "p2");
}

/// The health route answers before anyone joins.
#[tokio::test]
async fn health_answers_ok_before_anyone_joins() {
    let addr = start(config()).await;
    let mut stream = TcpStream::connect(addr).await.expect("a connection");
    stream
        .write_all(b"GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        .await
        .expect("the request is sent");
    let mut answer = String::new();
    tokio::time::timeout(WAIT, stream.read_to_string(&mut answer))
        .await
        .expect("an answer in time")
        .expect("an answer");
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    assert!(answer.ends_with("ok"), "{answer}");
}

/// The server orders the operations of a board › Each operation gets the next sequence number
#[tokio::test]
async fn the_server_orders_each_operation_gets_the_next_sequence_number() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    send_patch(&mut first, vec![put("s2", 0.0)]).await;
    send_patch(&mut first, vec![put("s3", 0.0)]).await;
    assert_eq!(recv_seqs(&mut first, 3).await, [1, 2, 3]);
    send_patch(&mut first, vec![put("s1", 10.0)]).await;
    send_patch(&mut first, vec![delete("s2")]).await;
    let fourth = recv_patch(&mut first).await;
    let fifth = recv_patch(&mut first).await;
    assert_eq!(fourth["seq"], 4);
    assert_eq!(fourth["patch"], json!(patch(vec![put("s1", 10.0)])));
    assert_eq!(fifth["seq"], 5);
    assert_eq!(fifth["patch"], json!(patch(vec![delete("s2")])));
}

/// The server orders the operations of a board › Every participant receives the operations in the
/// same order
#[tokio::test]
async fn the_server_orders_every_participant_receives_the_operations_in_the_same_order() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    let mut third = joined(addr, "a").await;
    const EACH: usize = 50;
    let a = async {
        for i in 0..EACH {
            send_patch(&mut first, vec![put("s1", i as f64)]).await;
        }
        first
    };
    let b = async {
        for i in 0..EACH {
            send_patch(&mut second, vec![put("s2", i as f64)]).await;
        }
        second
    };
    let (mut first, mut second) = tokio::join!(a, b);
    let mut received = Vec::new();
    for socket in [&mut first, &mut second, &mut third] {
        let mut ops = Vec::new();
        while ops.len() < 2 * EACH {
            let message = recv_patch(socket).await;
            ops.push((
                message["seq"].as_u64().expect("a number"),
                message["from"].clone(),
                message["patch"].clone(),
            ));
        }
        let seqs: Vec<u64> = ops.iter().map(|(seq, _, _)| *seq).collect();
        assert_eq!(seqs, (1..=(2 * EACH) as u64).collect::<Vec<_>>());
        received.push(ops);
    }
    assert_eq!(received[0], received[1]);
    assert_eq!(received[1], received[2]);
}

/// The server orders the operations of a board › The sender receives its own operation back
#[tokio::test]
async fn the_server_orders_the_sender_receives_its_own_operation_back() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    send_patch(&mut first, vec![put("s1", 5.0)]).await;
    let expected = json!({
        "t": "patch",
        "from": "p1",
        "seq": 1,
        "patch": patch(vec![put("s1", 5.0)]),
    });
    assert_eq!(recv(&mut first).await, expected);
    assert_eq!(recv(&mut second).await, expected);
}

/// The server orders the operations of a board › Two boards do not share their operations
#[tokio::test]
async fn the_server_orders_two_boards_do_not_share_their_operations() {
    let addr = start(config()).await;
    let mut on_a = joined(addr, "a").await;
    let mut on_b = joined(addr, "b").await;
    send_patch(&mut on_a, vec![put("s1", 0.0)]).await;
    assert_eq!(recv_seqs(&mut on_a, 1).await, [1]);
    assert!(
        silent(&mut on_b).await,
        "board b received an operation of board a"
    );
}

/// Sends one patch per operation and waits for their echoes, so that the board applied them.
async fn apply(socket: &mut Socket, ops: Vec<PatchOp>) {
    let count = ops.len();
    for op in ops {
        send_patch(socket, vec![op]).await;
    }
    recv_seqs(socket, count).await;
}

/// The shapes of the first page a participant who joins `board` now receives, by id.
async fn board_of(addr: SocketAddr, board: &str) -> Vec<Shape> {
    let mut late = join(addr, board).await;
    let welcome = recv(&mut late).await;
    let mut shapes = document_of(&welcome).shapes;
    shapes.sort_by_key(|s| s.id.0.clone());
    shapes
}

/// The last writer wins per shape › A later change of a shape replaces an earlier one
#[tokio::test]
async fn last_writer_a_later_change_of_a_shape_replaces_an_earlier_one() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    apply(&mut first, vec![put("s1", 10.0)]).await;
    recv_seqs(&mut second, 2).await;
    let mut moved = post_it("s1", 0.0);
    moved.y = 7.0;
    apply(&mut second, vec![put_shape(moved.clone())]).await;
    assert_eq!(board_of(addr, "a").await, [moved]);
}

/// The last writer wins per shape › Changes of different shapes are both kept
#[tokio::test]
async fn last_writer_changes_of_different_shapes_are_both_kept() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0.0), put("s2", 0.0)]).await;
    apply(&mut first, vec![put("s1", 1.0)]).await;
    apply(&mut second, vec![put("s2", 2.0)]).await;
    assert_eq!(
        board_of(addr, "a").await,
        [post_it("s1", 1.0), post_it("s2", 2.0)]
    );
}

/// The last writer wins per shape › A delete removes the shape
#[tokio::test]
async fn last_writer_a_delete_removes_the_shape() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0.0), put("s2", 0.0)]).await;
    apply(&mut first, vec![put("s1", 4.0)]).await;
    apply(&mut second, vec![delete("s1")]).await;
    assert_eq!(board_of(addr, "a").await, [post_it("s2", 0.0)]);
}

/// The last writer wins per shape › A change after a delete brings the shape back
#[tokio::test]
async fn last_writer_a_change_after_a_delete_brings_the_shape_back() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0.0)]).await;
    apply(&mut first, vec![delete("s1")]).await;
    apply(&mut second, vec![put("s1", 9.0)]).await;
    assert_eq!(board_of(addr, "a").await, [post_it("s1", 9.0)]);
}

/// A participant who joins receives the board › The server sends the board to a participant who
/// joins
#[tokio::test]
async fn the_server_sends_the_board_to_a_participant_who_joins() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    apply(
        &mut first,
        vec![
            put("s1", 0.0),
            put("s2", 0.0),
            put("s3", 0.0),
            delete("s3"),
            put("s1", 3.0),
        ],
    )
    .await;
    let mut late = join(addr, "a").await;
    let welcome = recv(&mut late).await;
    assert_eq!(welcome["t"], "welcome");
    assert_eq!(welcome["participant"], "p2");
    assert!(a_seed(&welcome["seed"]), "{welcome}");
    assert_eq!(welcome["role"], "owner");
    assert_eq!(welcome["seq"], 5);
    let mut shapes = document_of(&welcome).shapes;
    shapes.sort_by_key(|s| s.id.0.clone());
    assert_eq!(shapes, [post_it("s1", 3.0), post_it("s2", 0.0)]);
}

/// True when the server closes `socket` without sending another text message.
async fn closed(socket: &mut Socket) -> bool {
    loop {
        match tokio::time::timeout(WAIT, socket.next()).await {
            Err(_) => return false,
            Ok(None) | Ok(Some(Err(_))) | Ok(Some(Ok(Message::Close(_)))) => return true,
            Ok(Some(Ok(Message::Text(text)))) if is_presence(&text) => {}
            Ok(Some(Ok(Message::Text(_)))) => return false,
            Ok(Some(Ok(_))) => {}
        }
    }
}

/// The server's limits come from its configuration file › An oversized message is refused
#[tokio::test]
async fn limits_an_oversized_message_is_refused() {
    let addr = start(Config {
        max_message_bytes: 1024,
        ..config()
    })
    .await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    let message =
        json!({ "t": "patch", "patch": patch(vec![put("s1", 0.0)]), "pad": "" }).to_string();
    let pad = "x".repeat(2048 - message.len());
    let large =
        json!({ "t": "patch", "patch": patch(vec![put("s1", 0.0)]), "pad": pad }).to_string();
    assert_eq!(large.len(), 2048);
    first.send(Message::text(large)).await.expect("sent");
    // The refusal gives the sender the board back (design D7).
    refused_with(&mut first, "too-large").await;
    assert!(
        silent(&mut second).await,
        "the oversized message was relayed"
    );
    send_patch(&mut second, vec![put("s2", 1.0)]).await;
    assert_eq!(recv_seqs(&mut second, 1).await, [1]);
    assert_eq!(recv_seqs(&mut first, 1).await, [1]);
}

/// The server's limits come from its configuration file › A participant beyond the limit is refused
#[tokio::test]
async fn limits_a_participant_beyond_the_limit_is_refused() {
    let addr = start(Config {
        max_participants_per_board: 2,
        ..config()
    })
    .await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    let mut third = join(addr, "a").await;
    assert_eq!(
        recv(&mut third).await,
        json!({ "t": "error", "code": "board-full" })
    );
    assert!(
        closed(&mut third).await,
        "the third participant stays connected"
    );
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    assert_eq!(recv_seqs(&mut first, 1).await, [1]);
    assert_eq!(recv_seqs(&mut second, 1).await, [1]);
}

/// The server's limits come from its configuration file › A board beyond the limit is refused
#[tokio::test]
async fn limits_a_board_beyond_the_limit_is_refused() {
    let addr = start(Config {
        max_boards: 1,
        ..config()
    })
    .await;
    let mut on_a = joined(addr, "a").await;
    let mut on_b = join(addr, "b").await;
    assert_eq!(
        recv(&mut on_b).await,
        json!({ "t": "error", "code": "too-many-boards" })
    );
    assert!(
        closed(&mut on_b).await,
        "the refused participant stays connected"
    );
    apply(&mut on_a, vec![put("s1", 0.0)]).await;
}

/// The server's limits come from its configuration file › A message that does not parse is refused
#[tokio::test]
async fn limits_a_message_that_does_not_parse_is_refused() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    for bad in [
        "not json".to_owned(),
        json!({ "t": "patch", "patch": { "v": 1, "base": 0, "ops": [{ "op": "put" }] } })
            .to_string(),
        json!({ "t": "patch", "patch": { "v": 1, "base": 0, "ops": [{ "op": "move", "id": "s1" }] } })
            .to_string(),
    ] {
        first.send(Message::text(bad)).await.expect("sent");
        // The refusal gives the sender the board back (design D7).
        refused_with(&mut first, "bad-message").await;
    }
    assert!(silent(&mut second).await, "a bad message was relayed");
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    assert_eq!(recv_seqs(&mut second, 1).await, [1]);
}

/// The `error` of `code`, then the board as the server holds it: a refused patch gives its sender
/// the board back (design D7). Returns the document of that welcome.
async fn refused_with(socket: &mut Socket, code: &str) -> Document {
    assert_eq!(recv(socket).await, json!({ "t": "error", "code": code }));
    let welcome = recv(socket).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    document_of(&welcome)
}

/// A Post-it of the first page at `x`, of the kind `kind`.
fn shape_of_kind(id: &str, kind: &str) -> Shape {
    let mut shape = post_it(id, 0.0);
    shape.kind = board_model::KindId::new(kind);
    shape
}

/// The server validates every patch › A patch of another version is refused
#[tokio::test]
async fn validates_a_patch_of_another_version_is_refused() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    let mut other = patch(vec![put("s1", 0.0)]);
    other.v = 2;
    send(&mut first, json!({ "t": "patch", "patch": other })).await;
    let board = refused_with(&mut first, "bad-version").await;
    assert!(board.shapes.is_empty(), "the refused patch was applied");
    assert!(silent(&mut second).await, "the refused patch was relayed");
    send_patch(&mut second, vec![put("s2", 0.0)]).await;
    assert_eq!(recv_seqs(&mut second, 1).await, [1]);
}

/// The server validates every patch › A shape of an unknown kind is refused
#[tokio::test]
async fn validates_a_shape_of_an_unknown_kind_is_refused() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    send_patch(
        &mut first,
        vec![put_shape(shape_of_kind("s1", "unknown-kind"))],
    )
    .await;
    let board = refused_with(&mut first, "bad-shape").await;
    assert!(board.shapes.is_empty(), "the refused patch was applied");
    assert!(silent(&mut second).await, "the refused patch was relayed");
}

/// The server validates every patch › A patch beyond the shape limit is refused
#[tokio::test]
async fn validates_a_patch_beyond_the_shape_limit_is_refused() {
    let addr = start(Config {
        max_shapes_per_document: 2,
        ..config()
    })
    .await;
    let mut first = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0.0), put("s2", 0.0)]).await;
    send_patch(&mut first, vec![put("s3", 0.0)]).await;
    let board = refused_with(&mut first, "too-many-shapes").await;
    assert_eq!(board.shapes.len(), 2, "{:?}", board.shapes);
    assert_eq!(board_of(addr, "a").await.len(), 2);
}

/// The server validates every patch › A message that is not a patch is refused
#[tokio::test]
async fn validates_a_message_that_is_not_a_patch_is_refused() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    first
        .send(Message::text(r#"{"t":"ops","ops":[]}"#))
        .await
        .expect("sent");
    refused_with(&mut first, "bad-message").await;
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    assert_eq!(recv_seqs(&mut first, 1).await, [1]);
}

/// Every limit comes from the configuration file › A missing field takes its default
#[tokio::test]
async fn limits_a_missing_field_takes_its_default() {
    let base = config();
    let only = Config::parse(&format!(
        "listen = {:?}\ndata_dir = {:?}\ntrust_address_roles = true\n",
        base.listen, base.data_dir
    ))
    .expect("a file of three fields");
    let addr = start(only).await;
    let mut participants = Vec::new();
    for _ in 0..20 {
        participants.push(joined(addr, "a").await);
    }
    let mut twenty_first = join(addr, "a").await;
    assert_eq!(
        recv(&mut twenty_first).await,
        json!({ "t": "error", "code": "board-full" })
    );
}

/// Every limit comes from the configuration file › Messages beyond the rate are refused
#[tokio::test]
async fn limits_messages_beyond_the_rate_are_refused() {
    let addr = start(Config {
        max_messages_per_second: 5,
        ..config()
    })
    .await;
    let mut first = joined(addr, "a").await;
    for i in 0..10 {
        send_patch(&mut first, vec![put(&format!("s{i}"), 0.0)]).await;
    }
    let mut numbered = Vec::new();
    let mut limited = 0;
    for _ in 0..15 {
        let message = recv(&mut first).await;
        match message["t"].as_str() {
            Some("patch") => numbered.push(message["seq"].as_u64().expect("a number")),
            Some("error") => {
                assert_eq!(message["code"], "rate-limited", "{message}");
                limited += 1;
            }
            Some("welcome") => {}
            _ => panic!("unexpected {message}"),
        }
    }
    assert_eq!(numbered, [1, 2, 3, 4, 5]);
    assert_eq!(limited, 5);
    tokio::time::sleep(Duration::from_millis(1100)).await;
    send_patch(&mut first, vec![put("s10", 0.0)]).await;
    assert_eq!(recv_seqs(&mut first, 1).await, [6]);
}

/// The server serves the web page › The root gives the page
#[tokio::test]
async fn serves_the_root_gives_the_page() {
    let base = config();
    let web = std::path::PathBuf::from(format!("{}-web", base.data_dir));
    std::fs::create_dir_all(&web).expect("a web folder");
    let page = "<!doctype html><title>TimeToUnfix</title>";
    std::fs::write(web.join("index.html"), page).expect("the page is written");
    let addr = start(Config {
        web_root: Some(web.display().to_string()),
        ..base
    })
    .await;
    let mut stream = TcpStream::connect(addr).await.expect("a connection");
    stream
        .write_all(b"GET / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        .await
        .expect("the request is sent");
    let mut answer = String::new();
    tokio::time::timeout(WAIT, stream.read_to_string(&mut answer))
        .await
        .expect("an answer in time")
        .expect("an answer");
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    assert!(answer.ends_with(page), "{answer}");
}

/// A server whose web page folder holds an `index.html`, and the raw answer to `GET path`.
async fn get_with_web(path: &str) -> String {
    get_with_web_files(path, &[]).await
}

/// The `index.html` of the web page folder of `get_with_web_files`.
const WEB_PAGE: &str = "<!doctype html><title>TimeToUnfix</title>";

/// A server whose web page folder holds an `index.html` and `files` (relative path, content),
/// and the raw answer to `GET path`.
async fn get_with_web_files(path: &str, files: &[(&str, &str)]) -> String {
    let base = config();
    let web = std::path::PathBuf::from(format!("{}-web", base.data_dir));
    std::fs::create_dir_all(&web).expect("a web folder");
    std::fs::write(web.join("index.html"), WEB_PAGE).expect("the page is written");
    for (name, content) in files {
        let file = web.join(name);
        std::fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
        std::fs::write(file, content).expect("the file is written");
    }
    let addr = start(Config {
        web_root: Some(web.display().to_string()),
        ..base
    })
    .await;
    let mut stream = TcpStream::connect(addr).await.expect("a connection");
    let request = format!("GET {path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n");
    stream
        .write_all(request.as_bytes())
        .await
        .expect("the request is sent");
    let mut answer = String::new();
    tokio::time::timeout(WAIT, stream.read_to_string(&mut answer))
        .await
        .expect("an answer in time")
        .expect("an answer");
    answer
}

/// The server serves the web page › A missing file of the assets folder is not found
#[tokio::test]
async fn serves_a_missing_file_of_the_assets_folder_is_not_found() {
    let answer =
        get_with_web_files("/assets/app-old.js", &[("assets/app-1234.js", "app();")]).await;
    assert!(answer.starts_with("HTTP/1.1 404"), "{answer}");
    assert!(!answer.contains(WEB_PAGE), "{answer}");
    assert_eq!(header_of(&answer, "cache-control"), None, "{answer}");
}

/// The server serves the web page › A file of the assets folder is served
#[tokio::test]
async fn serves_a_file_of_the_assets_folder_is_served() {
    let answer =
        get_with_web_files("/assets/app-1234.js", &[("assets/app-1234.js", "app();")]).await;
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    assert!(answer.ends_with("app();"), "{answer}");
    assert_eq!(
        header_of(&answer, "content-security-policy").as_deref(),
        Some(board_server::CONTENT_SECURITY_POLICY),
        "{answer}"
    );
}

/// The server serves the web page › A page route still gives the page
#[tokio::test]
async fn serves_a_page_route_still_gives_the_page() {
    for path in ["/privacy", "/some/page"] {
        let answer = get_with_web(path).await;
        assert!(answer.starts_with("HTTP/1.1 200"), "{path}: {answer}");
        assert!(answer.ends_with(WEB_PAGE), "{path}: {answer}");
    }
}

/// The value of the header `name` of a raw answer, if any.
fn header_of(answer: &str, name: &str) -> Option<String> {
    answer
        .split("\r\n\r\n")
        .next()
        .unwrap_or_default()
        .lines()
        .find_map(|line| {
            let (key, value) = line.split_once(':')?;
            key.eq_ignore_ascii_case(name)
                .then(|| value.trim().to_owned())
        })
}

/// The value of the `Content-Security-Policy` header of a raw answer, if any.
fn policy_of(answer: &str) -> Option<String> {
    answer
        .split("\r\n\r\n")
        .next()
        .unwrap_or_default()
        .lines()
        .find_map(|line| {
            let (name, value) = line.split_once(':')?;
            name.eq_ignore_ascii_case("content-security-policy")
                .then(|| value.trim().to_owned())
        })
}

/// The server sends a content security policy with the web page › The page carries the policy
#[tokio::test]
async fn policy_the_page_carries_the_policy() {
    let answer = get_with_web("/").await;
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    let policy = policy_of(&answer).unwrap_or_else(|| panic!("no policy header: {answer}"));
    let directive = |name: &str| {
        policy
            .split(';')
            .map(str::trim)
            .find_map(|d| d.strip_prefix(name).map(str::trim).map(str::to_owned))
    };
    assert_eq!(
        directive("script-src ").as_deref(),
        Some("'self' 'wasm-unsafe-eval'")
    );
    assert_eq!(directive("connect-src ").as_deref(), Some("'self' wss:"));
}

/// The server sends a content security policy with the web page › The health check carries no policy
#[tokio::test]
async fn policy_the_health_check_carries_no_policy() {
    let answer = get_with_web("/healthz").await;
    assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
    assert_eq!(policy_of(&answer), None, "{answer}");
}

/// Every test server gets its own data directory › Servers started in the same clock tick get two
/// data directories (change `flaky-tests-batch7`, design D1).
#[test]
fn servers_started_in_the_same_clock_tick_get_two_data_directories() {
    let dirs: Vec<String> = (0..1000).map(|_| config().data_dir).collect();
    let distinct: std::collections::HashSet<&String> = dirs.iter().collect();
    let result = std::panic::catch_unwind(|| {
        assert_eq!(
            distinct.len(),
            dirs.len(),
            "a thousand configurations give a thousand data directories"
        );
        for dir in &dirs {
            let entries = std::fs::read_dir(dir)
                .unwrap_or_else(|e| panic!("the data directory {dir} exists: {e}"));
            assert_eq!(entries.count(), 0, "the data directory {dir} is empty");
        }
    });
    for dir in &distinct {
        let _ = std::fs::remove_dir_all(dir);
    }
    if let Err(panic) = result {
        std::panic::resume_unwind(panic);
    }
}

// ------------------------------------------------------------------ edit-bezier-connectors (D9)

/// A `patch` message that puts a curve connector of the first page whose `connector` field holds
/// the raw `path` given, built as JSON so that the field travels whatever the model reads.
fn curve_patch_with_path(path: Value) -> Value {
    let shape: Shape = serde_json::from_value(json!({
        "id": "c1", "kind": "connector", "x": 260.0, "y": 150.0, "w": 120.0, "h": 160.0,
        "connector": {
            "from": {"x": 260.0, "y": 150.0},
            "to": {"x": 380.0, "y": 310.0},
            "route": "curve",
            "points": [[260.0, 150.0], [310.0, 150.0], [315.0, 190.0], [320.0, 230.0],
                       [325.0, 270.0], [330.0, 310.0], [380.0, 310.0]]
        }
    }))
    .expect("a connector");
    let mut message = patch_message(vec![put_shape(shape)]);
    message["patch"]["ops"][0]["shape"]["connector"]["path"] = path;
    message
}

/// The raw `connector` field of the shape `id` in the document of a welcome, current page first.
fn raw_connector(welcome: &Value, id: &str) -> Value {
    let document = &welcome["document"];
    let pages = document["pages"].as_array().cloned().unwrap_or_default();
    std::iter::once(document["shapes"].clone())
        .chain(pages.iter().map(|p| p["shapes"].clone()))
        .filter_map(|shapes| shapes.as_array().cloned())
        .flatten()
        .find(|s| s["id"] == id)
        .map(|s| s["connector"].clone())
        .unwrap_or(Value::Null)
}

/// The connector `c1` a participant who joins `board` later receives.
async fn late_connector(addr: SocketAddr, board: &str) -> Value {
    let mut late = join(addr, board).await;
    let welcome = recv(&mut late).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    raw_connector(&welcome, "c1")
}

mod an_edited_path_travels_with_its_connector {
    use super::*;

    /// An edited path travels with its connector › The server keeps the edited path for a later
    /// participant
    #[tokio::test]
    async fn the_server_keeps_the_edited_path_for_a_later_participant() {
        let addr = start(config()).await;
        let mut first = joined(addr, "a").await;
        let path = json!({
            "start": [50.0, 0.0],
            "end": [-50.0, 0.0],
            "knots": [{"x": 320.0, "y": 230.0, "in": [-5.0, -40.0], "out": [5.0, 40.0]}]
        });
        send(&mut first, curve_patch_with_path(path.clone())).await;
        recv_patch(&mut first).await;
        let connector = late_connector(addr, "a").await;
        assert_eq!(connector["path"], path, "{connector}");
    }

    /// An edited path travels with its connector › The server drops a path that cannot be read
    #[tokio::test]
    async fn the_server_drops_a_path_that_cannot_be_read() {
        let addr = start(config()).await;
        let mut first = joined(addr, "a").await;
        send(
            &mut first,
            curve_patch_with_path(json!({"start": [50, 0], "end": "left", "knots": 7})),
        )
        .await;
        let echo = recv_patch(&mut first).await;
        assert!(
            echo["patch"]["ops"][0]["shape"]["connector"]
                .get("path")
                .is_none(),
            "{echo}"
        );
        let connector = late_connector(addr, "a").await;
        assert_eq!(connector["route"], "curve", "{connector}");
        assert!(connector.get("path").is_none(), "{connector}");
    }
}

// ------------------------------------------------------------- edit-orthogonal-connectors (D9)

/// A `patch` message that puts a right-angle connector of the first page whose `connector` field
/// holds the raw `waypoints` given, built as JSON so that the field travels whatever the model
/// reads.
fn elbow_patch_with_waypoints(waypoints: Value) -> Value {
    let shape: Shape = serde_json::from_value(json!({
        "id": "c1", "kind": "connector", "x": 260.0, "y": 150.0, "w": 140.0, "h": 200.0,
        "connector": {
            "from": {"x": 260.0, "y": 150.0},
            "to": {"x": 400.0, "y": 350.0},
            "route": "elbow",
            "points": [[260.0, 150.0], [370.0, 150.0], [370.0, 350.0], [400.0, 350.0]]
        }
    }))
    .expect("a connector");
    let mut message = patch_message(vec![put_shape(shape)]);
    message["patch"]["ops"][0]["shape"]["connector"]["waypoints"] = waypoints;
    message
}

/// Sends a right-angle connector holding the raw `waypoints`, and checks that the patch is
/// accepted, relayed with no `waypoints`, and stored with none for a later participant.
async fn waypoints_dropped(waypoints: Value) {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    send(&mut first, elbow_patch_with_waypoints(waypoints)).await;
    let echo = recv_patch(&mut first).await;
    let relayed = &echo["patch"]["ops"][0]["shape"]["connector"];
    assert_eq!(relayed["route"], "elbow", "{echo}");
    assert!(relayed.get("waypoints").is_none(), "{echo}");
    let connector = late_connector(addr, "a").await;
    assert_eq!(connector["route"], "elbow", "{connector}");
    assert!(connector.get("waypoints").is_none(), "{connector}");
}

mod an_edited_right_angle_route_travels_with_its_connector {
    use super::*;

    /// An edited right-angle route travels with its connector › The server keeps the waypoints
    /// for a later participant
    #[tokio::test]
    async fn the_server_keeps_the_waypoints_for_a_later_participant() {
        let addr = start(config()).await;
        let mut first = joined(addr, "a").await;
        let waypoints = json!([[370.0, 150.0], [370.0, 350.0]]);
        send(&mut first, elbow_patch_with_waypoints(waypoints.clone())).await;
        recv_patch(&mut first).await;
        let connector = late_connector(addr, "a").await;
        assert_eq!(connector["waypoints"], waypoints, "{connector}");
    }

    /// An edited right-angle route travels with its connector › The server drops waypoints that
    /// cannot be read
    #[tokio::test]
    async fn the_server_drops_waypoints_that_cannot_be_read() {
        waypoints_dropped(json!("left")).await;
    }

    /// An edited right-angle route travels with its connector › The server drops waypoints that
    /// are not orthogonal
    #[tokio::test]
    async fn the_server_drops_waypoints_that_are_not_orthogonal() {
        waypoints_dropped(json!([[330.0, 150.0], [360.0, 350.0]])).await;
    }
}

// ------------------------------------------------------------------------ page-tool-sets (D7)

/// Spec `sharing`, requirement "Only an owner changes the tool set of a page" (change
/// `page-tool-sets`, design D7): the server reads, stores and relays the tool set of a page. The
/// patches are built as JSON, so that the members travel whatever the model reads.
mod only_an_owner_changes_the_tool_set_of_a_page {
    use super::*;

    /// The page `id` of a welcome's document.
    fn page_of<'a>(welcome: &'a Value, id: &str) -> &'a Value {
        welcome["document"]["pages"]
            .as_array()
            .and_then(|pages| pages.iter().find(|p| p["id"] == id))
            .unwrap_or_else(|| panic!("the page {id} in {welcome}"))
    }

    /// Only an owner changes the tool set of a page › The server keeps the tool set of a created
    /// page for a later participant
    #[tokio::test]
    async fn the_server_keeps_the_tool_set_of_a_created_page_for_a_later_participant() {
        let addr = start(config()).await;
        let mut owner = joined(addr, "a").await;
        send(
            &mut owner,
            json!({ "t": "patch", "patch": {
                "v": PATCH_VERSION, "base": 0,
                "ops": [{ "op": "pageCreate", "index": 1, "page": {
                    "id": "target", "name": "Target", "shapes": [],
                    "hiddenTools": { "participants": ["unfix"] }
                } }]
            } }),
        )
        .await;
        recv_patch(&mut owner).await;
        let (_guest, welcome) = common::welcomed(addr, "a", "role=guest").await;
        assert_eq!(
            page_of(&welcome, "target")["hiddenTools"],
            json!({ "participants": ["unfix"] }),
            "{welcome}"
        );
    }

    /// Only an owner changes the tool set of a page › The server reads an unreadable tool set
    /// leniently
    #[tokio::test]
    async fn the_server_reads_an_unreadable_tool_set_leniently() {
        let addr = start(config()).await;
        let mut owner = joined(addr, "a").await;
        send(
            &mut owner,
            json!({ "t": "patch", "patch": {
                "v": PATCH_VERSION, "base": 0,
                "ops": [{ "op": "pageTools", "id": DEFAULT_PAGE_ID,
                          "hidden": { "owner": ["diagram", "laser", 3], "participants": "unfix" } }]
            } }),
        )
        .await;
        let echo = recv_patch(&mut owner).await;
        assert_eq!(
            echo["patch"]["ops"][0]["hidden"],
            json!({ "owner": ["diagram"] }),
            "{echo}"
        );
        let (_late, welcome) = common::welcomed(addr, "a", "").await;
        assert_eq!(
            page_of(&welcome, DEFAULT_PAGE_ID)["hiddenTools"],
            json!({ "owner": ["diagram"] }),
            "{welcome}"
        );
    }
}

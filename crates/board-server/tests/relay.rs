//! The relay of `live-sync` (collab-spike, design D8): a real server on port 0 and real WebSocket
//! clients. Each test names its requirement and scenario in its doc line.

use std::net::SocketAddr;
use std::time::Duration;

use board_server::{Config, serve};
use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// How long a test waits for a message that must come.
const WAIT: Duration = Duration::from_secs(5);
/// How long a test waits to be sure that a message does not come.
const SILENCE: Duration = Duration::from_millis(300);

fn config() -> Config {
    Config {
        listen: "127.0.0.1:0".to_owned(),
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

async fn recv(socket: &mut Socket) -> Value {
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

async fn send(socket: &mut Socket, value: Value) {
    socket
        .send(Message::text(value.to_string()))
        .await
        .expect("the frame is sent");
}

/// A `put` of a shape record with an `id` and an `x`.
fn put(id: &str, x: i64) -> Value {
    json!({ "op": "put", "shape": { "id": id, "x": x } })
}

fn delete(id: &str) -> Value {
    json!({ "op": "delete", "id": id })
}

/// Sends one batch of operations.
async fn send_ops(socket: &mut Socket, ops: Vec<Value>) {
    send(socket, json!({ "t": "ops", "ops": ops })).await;
}

/// A participant joined to `board`, its welcome read.
async fn joined(addr: SocketAddr, board: &str) -> Socket {
    let mut socket = join(addr, board).await;
    let welcome = recv(&mut socket).await;
    assert_eq!(welcome["t"], "welcome");
    socket
}

/// The next `ops` message, with its numbered operations.
async fn recv_ops(socket: &mut Socket) -> Value {
    let message = recv(socket).await;
    assert_eq!(message["t"], "ops", "{message}");
    message
}

/// The sequence numbers of the operations of the next `count` operations received.
async fn recv_seqs(socket: &mut Socket, count: usize) -> Vec<u64> {
    let mut seqs = Vec::new();
    while seqs.len() < count {
        let message = recv_ops(socket).await;
        for op in message["ops"].as_array().expect("operations") {
            seqs.push(op["seq"].as_u64().expect("a sequence number"));
        }
    }
    seqs
}

/// True when nothing arrives on `socket` for a while.
async fn silent(socket: &mut Socket) -> bool {
    tokio::time::timeout(SILENCE, socket.next()).await.is_err()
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
    assert_eq!(
        welcome,
        json!({ "t": "welcome", "participant": "p1", "seq": 0, "shapes": [] })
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
    send_ops(&mut first, vec![put("s1", 0), put("s2", 0), put("s3", 0)]).await;
    assert_eq!(recv_seqs(&mut first, 3).await, [1, 2, 3]);
    send_ops(&mut first, vec![put("s1", 10), delete("s2")]).await;
    let message = recv_ops(&mut first).await;
    assert_eq!(
        message["ops"],
        json!([
            { "seq": 4, "op": "put", "shape": { "id": "s1", "x": 10 } },
            { "seq": 5, "op": "delete", "id": "s2" },
        ])
    );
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
            send_ops(&mut first, vec![put("s1", i as i64)]).await;
        }
        first
    };
    let b = async {
        for i in 0..EACH {
            send_ops(&mut second, vec![put("s2", i as i64)]).await;
        }
        second
    };
    let (mut first, mut second) = tokio::join!(a, b);
    let mut received = Vec::new();
    for socket in [&mut first, &mut second, &mut third] {
        let mut ops = Vec::new();
        while ops.len() < 2 * EACH {
            let message = recv_ops(socket).await;
            for op in message["ops"].as_array().expect("operations") {
                ops.push((
                    op["seq"].as_u64().expect("a number"),
                    message["from"].clone(),
                    op["shape"].clone(),
                ));
            }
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
    send_ops(&mut first, vec![put("s1", 5)]).await;
    let expected = json!({
        "t": "ops",
        "from": "p1",
        "ops": [{ "seq": 1, "op": "put", "shape": { "id": "s1", "x": 5 } }],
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
    send_ops(&mut on_a, vec![put("s1", 0)]).await;
    assert_eq!(recv_seqs(&mut on_a, 1).await, [1]);
    assert!(
        silent(&mut on_b).await,
        "board b received an operation of board a"
    );
}

/// Sends a batch and waits for its echo, so that the board applied it.
async fn apply(socket: &mut Socket, ops: Vec<Value>) {
    let count = ops.len();
    send_ops(socket, ops).await;
    recv_seqs(socket, count).await;
}

/// The shapes a participant who joins `board` now receives, by id.
async fn board_of(addr: SocketAddr, board: &str) -> Vec<Value> {
    let mut late = join(addr, board).await;
    let welcome = recv(&mut late).await;
    let mut shapes = welcome["shapes"].as_array().expect("shapes").clone();
    shapes.sort_by_key(|s| s["id"].as_str().unwrap_or_default().to_owned());
    shapes
}

/// The last writer wins per shape › A later change of a shape replaces an earlier one
#[tokio::test]
async fn last_writer_a_later_change_of_a_shape_replaces_an_earlier_one() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0)]).await;
    apply(&mut first, vec![put("s1", 10)]).await;
    recv_seqs(&mut second, 2).await;
    apply(
        &mut second,
        vec![json!({ "op": "put", "shape": { "id": "s1", "y": 7 } })],
    )
    .await;
    assert_eq!(board_of(addr, "a").await, [json!({ "id": "s1", "y": 7 })]);
}

/// The last writer wins per shape › Changes of different shapes are both kept
#[tokio::test]
async fn last_writer_changes_of_different_shapes_are_both_kept() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0), put("s2", 0)]).await;
    apply(&mut first, vec![put("s1", 1)]).await;
    apply(&mut second, vec![put("s2", 2)]).await;
    assert_eq!(
        board_of(addr, "a").await,
        [json!({ "id": "s1", "x": 1 }), json!({ "id": "s2", "x": 2 })]
    );
}

/// The last writer wins per shape › A delete removes the shape
#[tokio::test]
async fn last_writer_a_delete_removes_the_shape() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0), put("s2", 0)]).await;
    apply(&mut first, vec![put("s1", 4)]).await;
    apply(&mut second, vec![delete("s1")]).await;
    assert_eq!(board_of(addr, "a").await, [json!({ "id": "s2", "x": 0 })]);
}

/// The last writer wins per shape › A change after a delete brings the shape back
#[tokio::test]
async fn last_writer_a_change_after_a_delete_brings_the_shape_back() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    apply(&mut first, vec![put("s1", 0)]).await;
    apply(&mut first, vec![delete("s1")]).await;
    apply(&mut second, vec![put("s1", 9)]).await;
    assert_eq!(board_of(addr, "a").await, [json!({ "id": "s1", "x": 9 })]);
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
            put("s1", 0),
            put("s2", 0),
            put("s3", 0),
            delete("s3"),
            put("s1", 3),
        ],
    )
    .await;
    let mut late = join(addr, "a").await;
    let welcome = recv(&mut late).await;
    assert_eq!(welcome["t"], "welcome");
    assert_eq!(welcome["participant"], "p2");
    assert!(a_seed(&welcome["seed"]), "{welcome}");
    assert_eq!(welcome["seq"], 5);
    let mut shapes = welcome["shapes"].as_array().expect("shapes").clone();
    shapes.sort_by_key(|s| s["id"].as_str().unwrap_or_default().to_owned());
    assert_eq!(
        shapes,
        [json!({ "id": "s1", "x": 3 }), json!({ "id": "s2", "x": 0 })]
    );
}

/// True when the server closes `socket` without sending another text message.
async fn closed(socket: &mut Socket) -> bool {
    loop {
        match tokio::time::timeout(WAIT, socket.next()).await {
            Err(_) => return false,
            Ok(None) | Ok(Some(Err(_))) | Ok(Some(Ok(Message::Close(_)))) => return true,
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
    let message = json!({ "t": "ops", "ops": [put("s1", 0)], "pad": "" }).to_string();
    let pad = "x".repeat(2048 - message.len());
    let large = json!({ "t": "ops", "ops": [put("s1", 0)], "pad": pad }).to_string();
    assert_eq!(large.len(), 2048);
    first.send(Message::text(large)).await.expect("sent");
    assert_eq!(
        recv(&mut first).await,
        json!({ "t": "error", "code": "too-large" })
    );
    assert!(
        silent(&mut second).await,
        "the oversized message was relayed"
    );
    send_ops(&mut second, vec![put("s2", 1)]).await;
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
    send_ops(&mut first, vec![put("s1", 0)]).await;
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
    apply(&mut on_a, vec![put("s1", 0)]).await;
}

/// The server's limits come from its configuration file › A message that does not parse is refused
#[tokio::test]
async fn limits_a_message_that_does_not_parse_is_refused() {
    let addr = start(config()).await;
    let mut first = joined(addr, "a").await;
    let mut second = joined(addr, "a").await;
    for bad in [
        "not json".to_owned(),
        json!({ "t": "ops", "ops": [{ "op": "put" }] }).to_string(),
        json!({ "t": "ops", "ops": [{ "op": "move", "id": "s1" }] }).to_string(),
    ] {
        first.send(Message::text(bad)).await.expect("sent");
        assert_eq!(
            recv(&mut first).await,
            json!({ "t": "error", "code": "bad-message" })
        );
    }
    assert!(silent(&mut second).await, "a bad message was relayed");
    send_ops(&mut first, vec![put("s1", 0)]).await;
    assert_eq!(recv_seqs(&mut second, 1).await, [1]);
}

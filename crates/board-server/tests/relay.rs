//! The relay of `live-sync` (collab-spike, design D8): a real server on port 0 and real WebSocket
//! clients. Each test names its requirement and scenario in its doc line.

use std::net::SocketAddr;
use std::time::Duration;

use board_server::{Config, serve};
use futures_util::StreamExt;
use serde_json::{Value, json};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// How long a test waits for a message that must come.
const WAIT: Duration = Duration::from_secs(5);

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

/// A participant who joins receives the board › A participant who joins an empty board gets an id
/// and no shape
#[tokio::test]
async fn a_participant_who_joins_an_empty_board_gets_an_id_and_no_shape() {
    let addr = start(config()).await;
    let mut first = join(addr, "a").await;
    assert_eq!(
        recv(&mut first).await,
        json!({ "t": "welcome", "participant": "p1", "seq": 0, "shapes": [] })
    );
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

//! The connections the server accepts send each message at once (collab-spike, decision 0102):
//! the measure in the Linux container showed a fan-out latency of about 46 ms at p50 with Nagle's
//! algorithm on, against 6 ms without it.

use board_server::tune_connection;
use tokio::net::{TcpListener, TcpStream};

#[tokio::test]
async fn a_connection_the_server_accepts_sends_without_delay() {
    let listener = TcpListener::bind("127.0.0.1:0").await.expect("a port");
    let address = listener.local_addr().expect("an address");
    let _client = TcpStream::connect(address).await.expect("a connection");
    let (accepted, _) = listener.accept().await.expect("an accepted connection");
    assert!(!accepted.nodelay().expect("the option"), "on by default");
    tune_connection(&accepted);
    assert!(accepted.nodelay().expect("the option"));
}

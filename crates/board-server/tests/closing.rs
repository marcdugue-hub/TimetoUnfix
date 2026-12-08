//! A refused join completes the closing handshake of its connection (change
//! `firefox-smoke-signin`, design D3): a raw TCP client upgrades by hand, reads the error and the
//! Close frame of the server, and checks that the server keeps the connection until the client's
//! own Close. Each test names its requirement and scenario in its doc line.

mod common;

use std::net::SocketAddr;

use board_oidc_fake::start as fake_provider;
use common::auth::*;
use common::*;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

/// A raw client of the WebSocket protocol: the TCP stream and the bytes read but not yet parsed.
struct Raw {
    tcp: TcpStream,
    buffer: Vec<u8>,
}

impl Raw {
    /// Connects to `addr` and upgrades `path` (with its query) by hand; panics unless the server
    /// switches protocols.
    async fn upgrade(addr: SocketAddr, path: &str) -> Raw {
        let mut tcp = TcpStream::connect(addr).await.expect("a connection");
        let request = format!(
            "GET {path} HTTP/1.1\r\nHost: {addr}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\
             Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n"
        );
        tcp.write_all(request.as_bytes())
            .await
            .expect("the request");
        let mut raw = Raw {
            tcp,
            buffer: Vec::new(),
        };
        let end = loop {
            if let Some(end) = raw.buffer.windows(4).position(|w| w == b"\r\n\r\n") {
                break end + 4;
            }
            raw.fill().await;
        };
        let head = String::from_utf8_lossy(&raw.buffer[..end]).into_owned();
        assert!(head.starts_with("HTTP/1.1 101"), "{head}");
        raw.buffer.drain(..end);
        raw
    }

    /// Reads more bytes into the buffer within `WAIT`; panics if the stream ended.
    async fn fill(&mut self) {
        let mut chunk = [0u8; 4096];
        let n = tokio::time::timeout(WAIT, self.tcp.read(&mut chunk))
            .await
            .expect("bytes within the wait")
            .expect("a read");
        assert!(n > 0, "the server ended the connection too early");
        self.buffer.extend_from_slice(&chunk[..n]);
    }

    /// The next frame of the server (unmasked, unfragmented): its opcode and payload.
    async fn frame(&mut self) -> (u8, Vec<u8>) {
        loop {
            if self.buffer.len() >= 2 {
                let opcode = self.buffer[0] & 0x0f;
                let short = usize::from(self.buffer[1] & 0x7f);
                let (start, length) = match short {
                    126 if self.buffer.len() >= 4 => (
                        4,
                        usize::from(u16::from_be_bytes([self.buffer[2], self.buffer[3]])),
                    ),
                    126 => (usize::MAX, 0),
                    127 => panic!("no frame of the test is that long"),
                    n => (2, n),
                };
                if start != usize::MAX && self.buffer.len() >= start + length {
                    let payload = self.buffer[start..start + length].to_vec();
                    self.buffer.drain(..start + length);
                    return (opcode, payload);
                }
            }
            self.fill().await;
        }
    }

    /// Whether the server ends the connection (end of stream or reset) within `wait`, the bytes
    /// it sends in between discarded.
    async fn ended_within(&mut self, wait: std::time::Duration) -> bool {
        let mut chunk = [0u8; 4096];
        let deadline = tokio::time::Instant::now() + wait;
        loop {
            match tokio::time::timeout_at(deadline, self.tcp.read(&mut chunk)).await {
                Err(_) => return false,
                Ok(Ok(0)) | Ok(Err(_)) => return true,
                Ok(Ok(_)) => {}
            }
        }
    }

    /// Sends the client's Close frame, masked and empty.
    async fn close(&mut self) {
        self.tcp
            .write_all(&[0x88, 0x80, 0x12, 0x34, 0x56, 0x78])
            .await
            .expect("the client's Close");
    }
}

/// Upgrades `path` on `addr`, expects the error `code` then the server's Close, and checks the
/// closing handshake: the connection stays open while the client has not answered, and ends once
/// it sends its Close.
async fn refused_with_handshake(addr: SocketAddr, path: &str, code: &str) {
    let mut raw = Raw::upgrade(addr, path).await;
    let (opcode, payload) = raw.frame().await;
    assert_eq!(opcode, 0x1, "a text frame first");
    let message: serde_json::Value = serde_json::from_slice(&payload).expect("a JSON message");
    assert_eq!(message, serde_json::json!({ "t": "error", "code": code }));
    let (opcode, _) = raw.frame().await;
    assert_eq!(opcode, 0x8, "the server's Close after the error");
    assert!(
        !raw.ended_within(SILENCE).await,
        "the server ended the connection before the client's Close"
    );
    raw.close().await;
    assert!(
        raw.ended_within(WAIT).await,
        "the server kept the connection after the client's Close"
    );
}

/// A refusal of the server reaches the page at its first connection › An owner without a session sees the sign-in screen at once in every browser
#[tokio::test]
async fn a_refusal_of_the_server_reaches_the_page_at_its_first_connection_an_owner_without_a_session_sees_the_sign_in_screen_at_once_in_every_browser()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let addr = start(config_signed_in(&fake, &["ada@example.test"])).await;
    refused_with_handshake(addr, "/board/a", "sign-in-required").await;
}

/// A refusal of the server reaches the page at its first connection › A link that does not work is explained at once in every browser
#[tokio::test]
async fn a_refusal_of_the_server_reaches_the_page_at_its_first_connection_a_link_that_does_not_work_is_explained_at_once_in_every_browser()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let addr = start(config_signed_in(&fake, &["ada@example.test"])).await;
    refused_with_handshake(
        addr,
        "/board/a?link=Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE&name=Bob",
        "link-invalid",
    )
    .await;
}

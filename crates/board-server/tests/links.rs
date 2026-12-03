//! The guest and reader links of a document (change `guest-links`, spec `sharing`): the routes of
//! the links, the joins by a link, the regenerate. Each test names its requirement and scenario in
//! its doc line.

mod common;

use common::links::*;
use common::*;

/// An owner on its board "a" of the pages "Today" (id `today`) and "Target" (id `target`): the
/// fake provider, the configuration, the owner and its socket (the room stays loaded).
async fn board_today_target() -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    Owner,
    Socket,
) {
    let (fake, config, owner) = signed_in(&["a@example.test", "b@example.test"]).await;
    let (mut socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    with_pages(
        &mut socket,
        vec![
            named_page("today", "Today", Vec::new()),
            named_page("target", "Target", Vec::new()),
        ],
    )
    .await;
    (fake, config, owner, socket)
}

/// True when `token` is 43 base64url characters.
fn is_token(token: &str) -> bool {
    token.len() == 43
        && token
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// A document has one guest link and one reader link › An owner creates a guest link
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_an_owner_creates_a_guest_link() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let answer = owner.set_link("a", "guest", &["today"]).await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    let link = answer.json();
    let token = link["token"].as_str().expect("a token").to_owned();
    assert!(
        is_token(&token),
        "a token of 43 base64url characters: {token}"
    );
    assert_eq!(link["pages"], serde_json::json!(["today"]));
    let read = owner.read_links("a").await;
    assert_eq!(read.status, 200);
    let links = read.json();
    assert_eq!(links["guest"]["token"], token.as_str());
    assert_eq!(links["guest"]["pages"], serde_json::json!(["today"]));
    assert!(links["reader"].is_null(), "a reader link: {links}");
}

/// A document has one guest link and one reader link › Changing the pages keeps the token
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_changing_the_pages_keeps_the_token() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let first = owner.token("a", "guest", &["today"]).await;
    let answer = owner.set_link("a", "guest", &["today", "target"]).await;
    assert_eq!(answer.status, 200);
    let link = answer.json();
    assert_eq!(link["token"], first.as_str(), "the token changed");
    assert_eq!(link["pages"], serde_json::json!(["today", "target"]));
    let links = owner.read_links("a").await.json();
    assert_eq!(links["guest"]["token"], first.as_str());
    assert_eq!(
        links["guest"]["pages"],
        serde_json::json!(["today", "target"])
    );
}

/// A document has one guest link and one reader link › The guest link and the reader link have
/// different tokens
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_the_guest_link_and_the_reader_link_have_different_tokens()
 {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let guest = owner.token("a", "guest", &["today"]).await;
    let reader = owner.token("a", "reader", &["today"]).await;
    assert_ne!(guest, reader, "the two links share a token");
}

/// A document has one guest link and one reader link › The owner's page reads the links without an
/// Origin header
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_the_owners_page_reads_the_links_without_an_origin_header()
 {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let token = owner.token("a", "guest", &["today"]).await;
    let answer = read_links(
        owner.addr,
        "a",
        &[
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", owner.csrf.as_str()),
        ],
    )
    .await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.json()["guest"]["token"], token.as_str());
    assert_eq!(answer.header("cache-control"), Some("no-store"));
}

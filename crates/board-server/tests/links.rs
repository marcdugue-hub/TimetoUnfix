//! The guest and reader links of a document (change `guest-links`, spec `sharing`): the routes of
//! the links, the joins by a link, the regenerate. Each test names its requirement and scenario in
//! its doc line.

mod common;

use common::auth::holds;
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

/// True when the owner reads no link of `board`.
async fn no_link(owner: &Owner, board: &str) -> bool {
    let links = owner.read_links(board).await.json();
    links["guest"].is_null() && links["reader"].is_null()
}

/// A document has one guest link and one reader link › Another owner cannot read the links
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_another_owner_cannot_read_the_links() {
    let (fake, config, a, _socket) = board_today_target().await;
    let token = a.token("a", "guest", &["today"]).await;
    let b = Owner::sign_in(a.addr, &fake, &config, "b@example.test").await;
    let answer = b.read_links("a").await;
    assert_eq!(answer.status, 403);
    assert_eq!(answer.json(), serde_json::json!({ "code": "forbidden" }));
    assert!(!holds(&answer.body, &token), "the answer holds the token");
}

/// A document has one guest link and one reader link › A visitor without a session cannot set a
/// link
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_a_visitor_without_a_session_cannot_set_a_link()
 {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let answer = put_link(
        owner.addr,
        "a",
        "guest",
        &["today"],
        &[
            ("Origin", owner.origin.as_str()),
            ("Content-Type", "application/json"),
        ],
    )
    .await;
    assert_eq!(answer.status, 403);
    assert_eq!(answer.json(), serde_json::json!({ "code": "forbidden" }));
    assert!(no_link(&owner, "a").await, "a has a link");
}

/// A document has one guest link and one reader link › A link change without the CSRF token is
/// refused
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_a_link_change_without_the_csrf_token_is_refused()
 {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let without_csrf = put_link(
        owner.addr,
        "a",
        "guest",
        &["today"],
        &[
            ("Cookie", owner.cookie.as_str()),
            ("Origin", owner.origin.as_str()),
            ("Content-Type", "application/json"),
        ],
    )
    .await;
    assert_eq!(without_csrf.status, 403);
    assert_eq!(
        without_csrf.json(),
        serde_json::json!({ "code": "forbidden" })
    );
    let other_origin = put_link(
        owner.addr,
        "a",
        "guest",
        &["today"],
        &[
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", owner.csrf.as_str()),
            ("Origin", "http://evil.example"),
            ("Content-Type", "application/json"),
        ],
    )
    .await;
    assert_eq!(other_origin.status, 403);
    assert_eq!(
        other_origin.json(),
        serde_json::json!({ "code": "forbidden" })
    );
    assert!(no_link(&owner, "a").await, "a has a link");
}

/// A document has one guest link and one reader link › A link shares pages of its document only
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_a_link_shares_pages_of_its_document_only()
 {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let unknown = owner.set_link("a", "guest", &["elsewhere"]).await;
    assert_eq!(
        unknown.status,
        400,
        "{:?}",
        String::from_utf8_lossy(&unknown.body)
    );
    assert_eq!(unknown.json(), serde_json::json!({ "code": "bad-pages" }));
    let empty = owner.set_link("a", "guest", &[]).await;
    assert_eq!(
        empty.status,
        400,
        "{:?}",
        String::from_utf8_lossy(&empty.body)
    );
    assert_eq!(empty.json(), serde_json::json!({ "code": "bad-pages" }));
    assert!(no_link(&owner, "a").await, "a has a link");
}

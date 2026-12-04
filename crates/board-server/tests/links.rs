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

/// A client without a session that joins `board` with `query`: the socket and its first message.
async fn visitor(owner: &Owner, board: &str, query: &str) -> (Socket, serde_json::Value) {
    let mut socket = common::auth::join_as(owner.addr, board, query, None, None).await;
    let first = recv(&mut socket).await;
    (socket, first)
}

/// The error `code` as the first message, then the close.
async fn refused_join(owner: &Owner, board: &str, query: &str, code: &str) {
    let (mut socket, first) = visitor(owner, board, query).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": code }),
        "the join of {query}"
    );
    assert!(closed(&mut socket).await, "the connection stays open");
}

/// A link opens its role on its pages › A guest link opens the guest role
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_a_guest_link_opens_the_guest_role() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let token = owner.token("a", "guest", &["today"]).await;
    let (_guest, welcome) = visitor(&owner, "a", &format!("link={token}&name=Ada")).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    assert_eq!(welcome["role"], "guest", "{welcome}");
    assert_eq!(welcome["name"], "Ada", "{welcome}");
    assert!(welcome["upload"].is_string(), "no upload key: {welcome}");
}

/// A link opens its role on its pages › A reader link opens the reader role
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_a_reader_link_opens_the_reader_role() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let token = owner.token("a", "reader", &["today"]).await;
    let (_reader, welcome) = visitor(&owner, "a", &format!("link={token}")).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    assert_eq!(welcome["role"], "reader", "{welcome}");
    assert!(welcome.get("upload").is_none(), "an upload key: {welcome}");
}

/// A link opens its role on its pages › An unknown token is refused
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_an_unknown_token_is_refused() {
    let (_fake, config, owner) = signed_in(&["a@example.test"]).await;
    refused_join(
        &owner,
        "a",
        "link=Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE&name=Ada",
        "link-invalid",
    )
    .await;
    assert_eq!(stored_documents(&config.data_dir, "a"), 0, "a was stored");
}

/// A link opens its role on its pages › The token of another board is refused
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_the_token_of_another_board_is_refused() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let (_b, welcome) = owner.join("b").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let token = owner.token("a", "guest", &["today"]).await;
    refused_join(
        &owner,
        "b",
        &format!("link={token}&name=Ada"),
        "link-invalid",
    )
    .await;
}

/// A link opens its role on its pages › A guest join without a name is refused
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_a_guest_join_without_a_name_is_refused() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let token = owner.token("a", "guest", &["today"]).await;
    refused_join(&owner, "a", &format!("link={token}"), "bad-name").await;
    refused_join(
        &owner,
        "a",
        &format!("link={token}&name=%20%20%20"),
        "bad-name",
    )
    .await;
}

/// A document has one guest link and one reader link › A link survives a restart of the server
#[tokio::test]
async fn a_document_has_one_guest_link_and_one_reader_link_a_link_survives_a_restart_of_the_server()
{
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = common::auth::config_signed_in(&fake, &["a@example.test"]);
    let first = board_server::run(config.clone())
        .await
        .expect("the server starts");
    let owner = Owner::sign_in(first.address, &fake, &config, "a@example.test").await;
    let (mut socket, _) = owner.join("a").await;
    with_pages(
        &mut socket,
        vec![
            named_page("today", "Today", Vec::new()),
            named_page("target", "Target", Vec::new()),
        ],
    )
    .await;
    let token = owner.token("a", "guest", &["today"]).await;
    drop(socket);
    first.shutdown().await;
    // The same data directory, another port.
    let again = board_server::run(board_server::Config {
        listen: "127.0.0.1:0".to_owned(),
        ..config
    })
    .await
    .expect("the server starts again");
    let mut guest = common::auth::join_as(
        again.address,
        "a",
        &format!("link={token}&name=Ada"),
        None,
        None,
    )
    .await;
    let welcome = recv(&mut guest).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    assert!(
        page_names(&document_of(&welcome)).contains(&"Today".to_owned()),
        "no page Today: {welcome}"
    );
}

/// An owner regenerates a link › The old token stops working
#[tokio::test]
async fn an_owner_regenerates_a_link_the_old_token_stops_working() {
    let (_fake, _config, owner, _socket) = board_today_target().await;
    let old = owner.token("a", "guest", &["today", "target"]).await;
    let answer = owner.new_link("a", "guest").await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    let link = answer.json();
    let new = link["token"].as_str().expect("a token").to_owned();
    assert!(is_token(&new), "{new}");
    assert_ne!(new, old, "the token did not change");
    assert_eq!(link["pages"], serde_json::json!(["today", "target"]));
    refused_join(&owner, "a", &format!("link={old}&name=Ada"), "link-invalid").await;
    let (_guest, welcome) = visitor(&owner, "a", &format!("link={new}&name=Ada")).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    let links = owner.read_links("a").await.json();
    assert_eq!(links["guest"]["token"], new.as_str());
    assert_eq!(
        links["guest"]["pages"],
        serde_json::json!(["today", "target"])
    );
}

/// An owner regenerates a link › A guest of the old link is closed
#[tokio::test]
async fn an_owner_regenerates_a_link_a_guest_of_the_old_link_is_closed() {
    let (_fake, _config, owner, mut socket) = board_today_target().await;
    let old = owner.token("a", "guest", &["today"]).await;
    let (mut guest, welcome) = visitor(&owner, "a", &format!("link={old}&name=Ada")).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    let answer = owner.new_link("a", "guest").await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(
        recv(&mut guest).await,
        serde_json::json!({ "t": "error", "code": "link-revoked" })
    );
    assert!(closed(&mut guest).await, "the guest stays connected");
    assert!(silent(&mut socket).await, "the owner received a message");
    apply(
        &mut socket,
        vec![put_on(
            &board_model::PageId::new("today"),
            post_it("s1", 0.0),
        )],
    )
    .await;
}

/// A server process signed in through a new fake provider with the owner A: the fake, the
/// configuration, the process and A signed in.
async fn process_signed_in() -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    common::process::Process,
    Owner,
) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = common::auth::signed_in_text(&fake, &["a@example.test"], "snapshot_seconds = 1");
    let config = board_server::Config::parse(&text).expect("a configuration");
    let server = common::process::Process::start(&text);
    let owner = Owner::sign_in(server.addr, &fake, &config, "a@example.test").await;
    (fake, config, server, owner)
}

/// A link opens its role on its pages › The guest name is neither stored nor logged
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_the_guest_name_is_neither_stored_nor_logged() {
    let (_fake, config, mut server, owner) = process_signed_in().await;
    let (_socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let token = owner.token("a", "guest", &["page-0"]).await;
    let (mut guest, welcome) =
        visitor(&owner, "a", &format!("link={token}&name=Zebulon%20Quartz")).await;
    assert_eq!(welcome["name"], "Zebulon Quartz", "{welcome}");
    apply(&mut guest, vec![put("s1", 0.0)]).await;
    drop(guest);
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    server.stop();
    for (path, bytes) in common::auth::data_files(&config) {
        assert!(!holds(&bytes, "Zebulon Quartz"), "{path} holds the name");
    }
    for line in server.lines() {
        assert!(
            !line.contains("Zebulon"),
            "a log line holds the name: {line}"
        );
    }
}

/// A link opens its role on its pages › No log line holds a token
#[tokio::test]
async fn a_link_opens_its_role_on_its_pages_no_log_line_holds_a_token() {
    let (_fake, _config, mut server, owner) = process_signed_in().await;
    let (_socket, _) = owner.join("a").await;
    let old = owner.token("a", "guest", &["page-0"]).await;
    let (_guest, welcome) = visitor(&owner, "a", &format!("link={old}&name=Ada")).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    let invented = "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE";
    refused_join(
        &owner,
        "a",
        &format!("link={invented}&name=Ada"),
        "link-invalid",
    )
    .await;
    let new = owner.new_link("a", "guest").await.json()["token"]
        .as_str()
        .expect("a new token")
        .to_owned();
    server.stop();
    let lines = server.lines();
    assert!(
        lines.iter().any(|l| l.contains("link-new")),
        "no link-new event: {lines:?}"
    );
    for line in lines {
        for token in [old.as_str(), new.as_str(), invented] {
            assert!(!line.contains(token), "a log line holds a token: {line}");
        }
    }
}

/// The page of a link leaks no token through the referrer › The page is served with no referrer
#[tokio::test]
async fn the_page_of_a_link_leaks_no_token_through_the_referrer_the_page_is_served_with_no_referrer()
 {
    let web = fresh_dir("web");
    std::fs::write(web.join("index.html"), "<!doctype html><title>t</title>").expect("a page");
    let addr = start(board_server::Config {
        web_root: Some(web.display().to_string()),
        ..config()
    })
    .await;
    let answer = http(addr, "GET", "/?board=a&guest=abc", &[], b"").await;
    assert_eq!(answer.status, 200);
    assert_eq!(answer.header("referrer-policy"), Some("no-referrer"));
}

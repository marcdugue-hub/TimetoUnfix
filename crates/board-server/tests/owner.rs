//! An owner join needs a signed-in owner, and a board has a list of owners (change `owner-auth`,
//! design D6). Each test names its requirement and scenario in its doc line.

mod common;

use common::process::Process;
use common::*;

/// The text of a configuration file on a free port and a fresh data directory, with `extra`.
fn file(extra: &str) -> String {
    format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\n{extra}\n",
        fresh_dir("data").display().to_string()
    )
}

/// An owner join needs a signed-in owner › A server that trusts addresses gives the owner role without a session
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_server_that_trusts_addresses_gives_the_owner_role_without_a_session()
 {
    let server = Process::start(&file("trust_address_roles = true"));
    let (_socket, welcome) = welcomed(server.addr, "a", "").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let trusted = server.wait_events("address-roles-trusted").await;
    assert!(
        trusted.iter().any(|line| line["level"] == "warn"),
        "the start logs no address-roles-trusted warning: {:?}",
        server.lines()
    );
}

/// A server with a provider and `trust_address_roles` left out, its data in `data`.
fn with_a_provider(data: &str) -> board_server::Config {
    board_server::Config::parse(&format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {data:?}\nsnapshot_seconds = 1\n\
         public_url = \"https://board.example.test\"\n\
         [providers.google]\nissuer = \"https://accounts.example.test\"\n\
         client_id = \"client\"\nclient_secret = \"secret\"\n"
    ))
    .expect("a server with a provider")
}

/// An owner join needs a signed-in owner › A join without a session is refused
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_join_without_a_session_is_refused() {
    let data = fresh_dir("data").display().to_string();
    let addr = start(with_a_provider(&data)).await;
    let mut socket = join_with(addr, "a", "").await;
    assert_eq!(
        recv(&mut socket).await,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
    assert!(closed(&mut socket).await, "the connection stays open");
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    assert_eq!(stored_documents(&data, "a"), 0, "the board was stored");
}

/// An owner join needs a signed-in owner › A guest still joins by the address
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_guest_still_joins_by_the_address() {
    // A server that trusts the join address (change `guest-links`, design D3), an owner joined.
    let addr = start(config()).await;
    let (_owner, welcome) = welcomed(addr, "a", "").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let (_socket, welcome) = welcomed(addr, "a", "role=guest").await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    let (_socket, welcome) = welcomed(addr, "a", "role=reader").await;
    assert_eq!(welcome["role"], "reader", "{welcome}");
}

use board_oidc_fake::start as fake_provider;
use common::auth::*;

/// A server signed in through a new fake provider with the whitelist A (admin) and B: the fake,
/// the configuration, the address, and the session cookies of A and B.
async fn two_owners() -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    std::net::SocketAddr,
    String,
    String,
) {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["a@example.test", "b@example.test"]);
    let addr = start(config.clone()).await;
    let a = sign_in(addr, &fake, "a@example.test", "google").await;
    let b = sign_in(addr, &fake, "b@example.test", "google").await;
    (fake, config, addr, a, b)
}

/// The id of the owner whose session cookie is `cookie`, read in the database of `config`.
fn owner_id(config: &board_server::Config, cookie: &str) -> i64 {
    use sha2::Digest;
    let token = cookie.split_once('=').expect("name=value").1;
    let hash = sha2::Sha256::digest(token.as_bytes()).to_vec();
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row(
        "SELECT owner_id FROM sessions WHERE token_hash = ?1",
        [hash],
        |row| row.get(0),
    )
    .expect("a session")
}

/// A board has a list of owners › A new board belongs to the owner who opens it
#[tokio::test]
async fn a_board_has_a_list_of_owners_a_new_board_belongs_to_the_owner_who_opens_it() {
    let (_fake, config, addr, a, _b) = two_owners().await;
    let origin = origin(&config);
    let (first, welcome) = owner_join(addr, "a", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    drop(first);
    let (_again, welcome) = owner_join(addr, "a", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// A board has a list of owners › The creator is the first owner of the list
#[tokio::test]
async fn a_board_has_a_list_of_owners_the_creator_is_the_first_owner_of_the_list() {
    let (_fake, config, addr, a, _b) = two_owners().await;
    let origin = origin(&config);
    let (_socket, welcome) = owner_join(addr, "a", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let list = format!(
        "SELECT COUNT(*) FROM document_owners WHERE document = 'a' AND owner_id = {} AND rank = 0",
        owner_id(&config, &a)
    );
    assert_eq!(count(&config, &list), 1, "A first in the list of a");
    assert_eq!(
        count(
            &config,
            "SELECT COUNT(*) FROM document_owners WHERE document = 'a'"
        ),
        1,
        "A alone in the list of a"
    );
}

/// A board has a list of owners › The board of another owner is refused
#[tokio::test]
async fn a_board_has_a_list_of_owners_the_board_of_another_owner_is_refused() {
    let (_fake, config, addr, a, b) = two_owners().await;
    let origin = origin(&config);
    let (_socket, welcome) = owner_join(addr, "a", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let (mut other, first) = owner_join(addr, "a", &b, &origin).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "not-owner" })
    );
    assert!(closed(&mut other).await, "the connection stays open");
}

/// A board has a list of owners › An owner in the list of a board joins it as owner
#[tokio::test]
async fn a_board_has_a_list_of_owners_an_owner_in_the_list_of_a_board_joins_it_as_owner() {
    let (_fake, config, addr, a, b) = two_owners().await;
    let origin = origin(&config);
    let (_socket, welcome) = owner_join(addr, "a", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    // B is added to the list of a in the database (no screen edits the list yet).
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.execute(
        "INSERT INTO document_owners (document, owner_id, rank) VALUES ('a', ?1, 1)",
        [owner_id(&config, &b)],
    )
    .expect("B added to the list of a");
    let (_other, welcome) = owner_join(addr, "a", &b, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// A database of schema version 2 (change `online-images`) in `data_dir`, holding the board
/// `name` with one Post-it, stored by a server without owner accounts.
fn version_2_database(data_dir: &str, name: &str) {
    std::fs::create_dir_all(data_dir).expect("the data directory");
    let path = std::path::Path::new(data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.execute_batch(
        "CREATE TABLE documents (
           name TEXT PRIMARY KEY, seq INTEGER NOT NULL, seeds TEXT NOT NULL,
           content BLOB NOT NULL, updated INTEGER NOT NULL,
           owner TEXT NOT NULL DEFAULT ''
         );
         CREATE TABLE media (
           id TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL,
           bytes BLOB NOT NULL, created INTEGER NOT NULL, unused_since INTEGER
         );
         CREATE TABLE document_media (
           document TEXT NOT NULL, media TEXT NOT NULL, PRIMARY KEY (document, media)
         );
         PRAGMA user_version=2;",
    )
    .expect("the schema of version 2");
    let mut doc = board_model::Document::default();
    doc.shapes.push(post_it("old-1", 10.0));
    let folded = board_model::patch::fold(doc);
    let json = serde_json::to_vec(&folded).expect("JSON");
    let content = zstd::encode_all(json.as_slice(), 3).expect("compressed");
    conn.execute(
        "INSERT INTO documents (name, seq, seeds, content, updated) VALUES (?1, 1, '[]', ?2, 0)",
        rusqlite::params![name, content],
    )
    .expect("the old board");
}

/// A board has a list of owners › The admin owns the boards made before sign-in
#[tokio::test]
async fn a_board_has_a_list_of_owners_the_admin_owns_the_boards_made_before_sign_in() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["a@example.test", "b@example.test"]);
    version_2_database(&config.data_dir, "old");
    let origin = origin(&config);
    let addr = start(config).await;
    let a = sign_in(addr, &fake, "a@example.test", "google").await;
    let (_socket, welcome) = owner_join(addr, "old", &a, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let ids: Vec<String> = document_of(&welcome)
        .shapes
        .iter()
        .map(|s| s.id.0.clone())
        .collect();
    assert_eq!(ids, ["old-1"], "the shapes of old");
    // B, not the admin entry, does not own it.
    let b = sign_in(addr, &fake, "b@example.test", "google").await;
    let (_other, first) = owner_join(addr, "old", &b, &origin).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "not-owner" })
    );
}

/// An owner join needs a signed-in owner › A join with a session from another origin is refused
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_join_with_a_session_from_another_origin_is_refused()
 {
    let (_fake, _config, addr, a, _b) = two_owners().await;
    let (mut socket, first) = owner_join(addr, "a", &a, "http://evil.example").await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
    assert!(closed(&mut socket).await, "the connection stays open");
}

/// An owner join needs a signed-in owner › A role in the address is ignored without trust
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_role_in_the_address_is_ignored_without_trust() {
    let (_fake, _config, owner) = common::links::signed_in(&["a@example.test"]).await;
    let (_socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    for query in ["role=guest", "role=reader"] {
        let mut socket = join_with(owner.addr, "a", query).await;
        assert_eq!(
            recv(&mut socket).await,
            serde_json::json!({ "t": "error", "code": "sign-in-required" }),
            "the join with {query}"
        );
        assert!(closed(&mut socket).await, "the connection stays open");
    }
}

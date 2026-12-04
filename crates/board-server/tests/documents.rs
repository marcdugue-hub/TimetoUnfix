//! The documents page of a signed-in owner on the server (change `documents-page`, design D1 to
//! D7). Each test names its requirement and scenario in its doc line.

mod common;

use common::auth::count;
use common::links::{Owner, signed_in};
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const C: &str = "c@example.test";
const EVIL: &str = "http://evil.example";

/// The code of a refused answer.
fn code_of(answer: &Answer) -> Value {
    serde_json::from_slice::<Value>(&answer.body).map_or(Value::Null, |v| v["code"].clone())
}

/// Asserts that `answer` has the status `status` and the code `code`.
fn assert_refused(answer: &Answer, status: u16, code: &str) {
    assert_eq!(
        (answer.status, code_of(answer)),
        (status, Value::from(code)),
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

/// `method` on `path` with `headers` and the JSON `body`.
async fn call(
    owner: &Owner,
    method: &str,
    path: &str,
    headers: &[(String, String)],
    body: &str,
) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, body.as_bytes()).await
}

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str, body: &str) -> Answer {
    call(
        owner,
        method,
        path,
        &owner.headers_with(true, &owner.origin),
        body,
    )
    .await
}

/// `GET /documents` of `owner`.
async fn documents(owner: &Owner) -> Value {
    let answer = by(owner, "GET", "/documents", "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    answer.json()
}

/// The names of the boards of section `section` of a list.
fn names(list: &Value, section: &str) -> Vec<String> {
    list[section]
        .as_array()
        .unwrap_or_else(|| panic!("a section {section} in {list}"))
        .iter()
        .map(|b| b["name"].as_str().expect("a name").to_owned())
        .collect()
}

/// The entry of board `name` in section `section` of a list.
fn entry<'a>(list: &'a Value, section: &str, name: &str) -> &'a Value {
    list[section]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == name))
        .unwrap_or_else(|| panic!("{name} under {section} in {list}"))
}

/// Only a signed-in owner reaches the documents page › The list needs a signed-in owner
#[tokio::test]
async fn only_a_signed_in_owner_reaches_the_documents_page_the_list_needs_a_signed_in_owner() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (_socket, _) = a.join("a").await;
    let token = a.token("a", "guest", &["page-0"]).await;
    let stored = count(&config, "SELECT COUNT(*) FROM document_owners");
    let none = http(a.addr, "GET", "/documents", &[], b"").await;
    assert_refused(&none, 403, "forbidden");
    let guest = http(a.addr, "GET", &format!("/documents?link={token}"), &[], b"").await;
    assert_refused(&guest, 403, "forbidden");
    let without_token = call(
        &a,
        "GET",
        "/documents",
        &a.headers_with(false, &a.origin),
        "",
    )
    .await;
    assert_refused(&without_token, 403, "forbidden");
    let other_origin = call(&a, "POST", "/documents", &a.headers_with(true, EVIL), "").await;
    assert_refused(&other_origin, 403, "forbidden");
    assert_eq!(
        count(&config, "SELECT COUNT(*) FROM document_owners"),
        stored,
        "no board stored"
    );
}

/// The documents page lists the owner's boards and the boards shared with it › The server lists the boards of the caller only
#[tokio::test]
async fn the_documents_page_lists_the_owners_boards_and_the_boards_shared_with_it_the_server_lists_the_boards_of_the_caller_only()
 {
    let (fake, config, a) = signed_in(&[A, B, C]).await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let (_a, _) = a.join("a").await;
    let (_b, _) = b.join("b").await;
    assert_eq!(b.add_owner("b", A).await.status, 200);
    let (_c, _) = c.join("c").await;
    let list = documents(&a).await;
    assert_eq!(names(&list, "mine"), vec!["a"], "{list}");
    assert_eq!(names(&list, "shared"), vec!["b"], "{list}");
    assert_eq!(names(&list, "trash"), Vec::<String>::new(), "{list}");
    assert!(!list.to_string().contains("\"c\""), "{list}");
    assert_eq!(entry(&list, "mine", "a")["title"], "", "{list}");
    assert!(entry(&list, "mine", "a")["updated"].is_i64(), "{list}");
}

/// Only a signed-in owner reaches the documents page › The root of the server opens the documents page
#[tokio::test]
async fn only_a_signed_in_owner_reaches_the_documents_page_the_root_of_the_server_opens_the_documents_page()
 {
    let web = fresh_dir("web");
    std::fs::write(web.join("index.html"), "<!doctype html><p>page</p>").expect("a page");
    let config = board_server::Config {
        web_root: Some(web.display().to_string()),
        ..config()
    };
    let addr = start(config).await;
    // A browser asks for HTML; a client that does not keeps the page at the root (spec
    // `sync-server`, The root gives the page).
    let root = http(addr, "GET", "/", &[("Accept", "text/html")], b"").await;
    assert_eq!(root.status, 303, "{}", String::from_utf8_lossy(&root.body));
    assert_eq!(root.header("location"), Some("/documents"));
    // A board's address and the documents page opened by a browser are the page.
    let board = http(addr, "GET", "/?board=a", &[], b"").await;
    assert_eq!(board.status, 200);
    assert!(String::from_utf8_lossy(&board.body).contains("page"));
    let page = http(addr, "GET", "/documents", &[("Accept", "text/html")], b"").await;
    assert_eq!(page.status, 200);
    assert!(String::from_utf8_lossy(&page.body).contains("page"));
}

/// A database of schema version 4 (change `guest-links`) in `data_dir`, holding the board `name`
/// stored before owner accounts (`owner = ''`, no list), stored as that server stored it: the
/// document JSON without the title of its manifest.
fn version_4_database(data_dir: &str, name: &str) {
    std::fs::create_dir_all(data_dir).expect("the data directory");
    let path = std::path::Path::new(data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.execute_batch(
        "CREATE TABLE documents (
           name TEXT PRIMARY KEY, seq INTEGER NOT NULL, seeds TEXT NOT NULL,
           content BLOB NOT NULL, updated INTEGER NOT NULL, owner TEXT NOT NULL DEFAULT ''
         );
         CREATE TABLE media (
           id TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL,
           bytes BLOB NOT NULL, created INTEGER NOT NULL, unused_since INTEGER
         );
         CREATE TABLE document_media (
           document TEXT NOT NULL, media TEXT NOT NULL, PRIMARY KEY (document, media)
         );
         CREATE TABLE meta (key TEXT PRIMARY KEY, value BLOB NOT NULL);
         CREATE TABLE owners (
           id INTEGER PRIMARY KEY, email_hash BLOB NOT NULL UNIQUE,
           name TEXT NOT NULL, created INTEGER NOT NULL
         );
         CREATE TABLE identities (
           provider TEXT NOT NULL, subject TEXT NOT NULL, owner_id INTEGER NOT NULL,
           PRIMARY KEY (provider, subject)
         );
         CREATE TABLE sessions (
           token_hash BLOB PRIMARY KEY, owner_id INTEGER NOT NULL,
           csrf TEXT NOT NULL, expires INTEGER NOT NULL
         );
         CREATE TABLE document_owners (
           document TEXT NOT NULL, owner_id INTEGER NOT NULL, rank INTEGER NOT NULL,
           PRIMARY KEY (document, owner_id)
         );
         CREATE TABLE links (
           document TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('guest', 'reader')),
           token TEXT NOT NULL UNIQUE, pages TEXT NOT NULL, PRIMARY KEY (document, kind)
         );
         INSERT INTO meta (key, value) VALUES ('email_salt', x'0102030405060708');
         PRAGMA user_version=4;",
    )
    .expect("the schema of version 4");
    let doc = board_model::Document::default();
    let folded = board_model::patch::fold(doc);
    let json = serde_json::to_vec(&folded).expect("JSON");
    let content = zstd::encode_all(json.as_slice(), 3).expect("compressed");
    conn.execute(
        "INSERT INTO documents (name, seq, seeds, content, updated) VALUES (?1, 1, '[]', ?2, 0)",
        rusqlite::params![name, content],
    )
    .expect("the old board");
}

/// The documents page lists the owner's boards and the boards shared with it › A board stored before the title column is listed
#[tokio::test]
async fn the_documents_page_lists_the_owners_boards_and_the_boards_shared_with_it_a_board_stored_before_the_title_column_is_listed()
 {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = common::auth::config_signed_in(&fake, &[A]);
    version_4_database(&config.data_dir, "a");
    let addr = start(config.clone()).await;
    let admin = Owner::sign_in(addr, &fake, &config, A).await;
    let list = documents(&admin).await;
    assert_eq!(names(&list, "mine"), vec!["a"], "{list}");
    assert_eq!(entry(&list, "mine", "a")["title"], "", "{list}");
}

/// The name of a board an answer gives.
fn name_of(answer: &Answer) -> String {
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()["name"]
        .as_str()
        .unwrap_or_else(|| panic!("a name in {}", String::from_utf8_lossy(&answer.body)))
        .to_owned()
}

/// True when `doc` holds no shape on any page.
fn empty(doc: &board_model::Document) -> bool {
    doc.shapes.is_empty() && doc.pages.iter().all(|p| p.shapes.is_empty())
}

/// An owner creates a board from the documents page › The server creates a board of the caller
#[tokio::test]
async fn an_owner_creates_a_board_from_the_documents_page_the_server_creates_a_board_of_the_caller()
{
    let (_fake, config, a) = signed_in(&[A]).await;
    let name = name_of(&by(&a, "POST", "/documents", "").await);
    assert_eq!(name.chars().count(), 22, "{name}");
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM documents WHERE name = '{name}' AND title = ''")
        ),
        1
    );
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM document_owners WHERE document = '{name}' AND rank = 0")
        ),
        1
    );
    assert_eq!(
        count(
            &config,
            &format!("SELECT COUNT(*) FROM document_owners WHERE document = '{name}'")
        ),
        1
    );
    let (_socket, welcome) = a.join(&name).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert!(empty(&document_of(&welcome)), "{welcome}");
    assert_eq!(names(&documents(&a).await, "mine"), vec![name]);
}

/// `PUT /board/<board>/title` of `owner` with `title`.
async fn rename(owner: &Owner, board: &str, title: &str) -> Answer {
    let body = serde_json::json!({ "title": title }).to_string();
    by(owner, "PUT", &format!("/board/{board}/title"), &body).await
}

/// The title of board `name` in the list of `owner`.
async fn title_in_list(owner: &Owner, name: &str) -> Value {
    let list = documents(owner).await;
    ["mine", "shared", "trash"]
        .iter()
        .find_map(|section| {
            list[*section]
                .as_array()
                .and_then(|boards| boards.iter().find(|b| b["name"] == name))
                .map(|b| b["title"].clone())
        })
        .unwrap_or_else(|| panic!("{name} in {list}"))
}

/// An owner renames a board from the documents page › A rename reaches the participants of an open board
#[tokio::test]
async fn an_owner_renames_a_board_from_the_documents_page_a_rename_reaches_the_participants_of_an_open_board()
 {
    let (fake, config, a) = signed_in(&[A, B]).await;
    let (_a, _) = a.join("a").await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let (mut b_socket, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let answer = rename(&a, "a", "Target").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.json()["title"], "Target");
    let message = recv_patch(&mut b_socket).await;
    let op = &message["patch"]["ops"][0];
    assert_eq!(op["op"], "properties", "{message}");
    assert_eq!(op["properties"]["title"], "Target", "{message}");
}

/// An owner renames a board from the documents page › A rename of a board nobody has open is stored
#[tokio::test]
async fn an_owner_renames_a_board_from_the_documents_page_a_rename_of_a_board_nobody_has_open_is_stored()
 {
    let (_fake, _config, a) = signed_in(&[A]).await;
    let name = name_of(&by(&a, "POST", "/documents", "").await);
    let answer = rename(&a, &name, "Target").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(title_in_list(&a, &name).await, "Target");
    let (_socket, welcome) = a.join(&name).await;
    assert_eq!(welcome["title"], "Target", "{welcome}");
}

/// An owner renames a board from the documents page › A rename of a board never written is stored
#[tokio::test]
async fn an_owner_renames_a_board_from_the_documents_page_a_rename_of_a_board_never_written_is_stored()
 {
    let (config, a, _b) = a_with_b_and("idle_unload_seconds = 1").await;
    // The room of "a" is unloaded: nobody has it open.
    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    // Its stored document is taken away, as for a server stopped before writing it: "a" keeps its
    // owners and has no row of `documents`.
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    rusqlite::Connection::open(path)
        .expect("the database")
        .execute("DELETE FROM documents WHERE name = 'a'", [])
        .expect("a unwritten");
    assert_eq!(names(&documents(&a).await, "mine"), vec!["a"]);
    let answer = rename(&a, "a", "Target").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(title_in_list(&a, "a").await, "Target");
}

/// An owner renames a board from the documents page › A blank title is refused
#[tokio::test]
async fn an_owner_renames_a_board_from_the_documents_page_a_blank_title_is_refused() {
    let (_fake, _config, a) = signed_in(&[A]).await;
    let name = name_of(&by(&a, "POST", "/documents", "").await);
    assert_refused(&rename(&a, &name, "   ").await, 400, "bad-title");
    assert_eq!(title_in_list(&a, &name).await, "");
}

/// `POST /board/<board>/duplicate` of `owner` with the title `title`.
async fn duplicate(owner: &Owner, board: &str, title: &str) -> Answer {
    let body = serde_json::json!({ "title": title }).to_string();
    by(owner, "POST", &format!("/board/{board}/duplicate"), &body).await
}

/// A server whose whitelist gives A (the admin) a quota of `quota_a` bytes and holds B, with A
/// and B signed in.
async fn a_with_quota(quota_a: u64) -> (board_server::Config, Owner, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = common::auth::signed_in_text(&fake, &[A, B], "").replacen(
        "admin = true\n",
        &format!("admin = true\nquota_bytes = {quota_a}\n"),
        1,
    );
    let config = board_server::Config::parse(&text).expect("a whitelist with a quota");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    (config, a, b)
}

/// An owner duplicates a board › A duplicate beyond the quota is refused
#[tokio::test]
async fn an_owner_duplicates_a_board_a_duplicate_beyond_the_quota_is_refused() {
    let (config, a, b) = a_with_quota(1000).await;
    let (mut socket, welcome) = b.join("b").await;
    let bytes = png_of_size(2000, 7);
    let uploaded = upload(b.addr, "b", Some(&key_of(&welcome)), &bytes).await;
    assert_eq!(uploaded.status, 201);
    apply(
        &mut socket,
        vec![put_on(
            &first_page(),
            image("i1", 0.0, &prepared_id(&bytes)),
        )],
    )
    .await;
    assert_eq!(b.add_owner("b", A).await.status, 200);
    let owned = "SELECT COUNT(*) FROM document_owners WHERE rank = 0";
    let before = count(&config, owned);
    assert_refused(
        &duplicate(&a, "b", "Copy of b").await,
        400,
        "quota-exceeded",
    );
    assert_eq!(count(&config, owned), before, "A owns no new board");
    assert!(names(&documents(&a).await, "mine").is_empty());
}

/// An owner duplicates a board › The server duplicates a board for the caller only
#[tokio::test]
async fn an_owner_duplicates_a_board_the_server_duplicates_a_board_for_the_caller_only() {
    let (config, a, b) = a_with_quota(1_000_000).await;
    let (mut socket, welcome) = b.join("b").await;
    let bytes = png_of_size(2000, 9);
    let asset = prepared_id(&bytes);
    assert_eq!(
        upload(b.addr, "b", Some(&key_of(&welcome)), &bytes)
            .await
            .status,
        201
    );
    apply(
        &mut socket,
        vec![
            put("n1", 0.0),
            put_on(&first_page(), image("i1", 200.0, &asset)),
        ],
    )
    .await;
    assert_eq!(b.add_owner("b", A).await.status, 200);
    b.token("b", "guest", &["page-0"]).await;
    assert_eq!(rename(&b, "b", "Target").await.status, 200);
    let name = name_of(&duplicate(&a, "b", "Copy of Target").await);
    assert_ne!(name, "b");
    let q = |sql: &str| count(&config, &sql.replace("{name}", &name));
    assert_eq!(
        q("SELECT COUNT(*) FROM documents WHERE name = '{name}' AND title = 'Copy of Target'"),
        1
    );
    assert_eq!(
        q("SELECT COUNT(*) FROM document_owners WHERE document = '{name}'"),
        1
    );
    assert_eq!(
        q(
            "SELECT COUNT(*) FROM document_owners WHERE document = '{name}' AND rank = 0
           AND owner_id = (SELECT owner_id FROM document_owners WHERE document = 'b' AND rank = 1)"
        ),
        1,
        "A alone in the list of the copy"
    );
    assert_eq!(q("SELECT COUNT(*) FROM links WHERE document = '{name}'"), 0);
    assert_eq!(
        count(
            &config,
            &format!(
                "SELECT COUNT(*) FROM document_media WHERE document = '{name}' AND media = '{asset}'"
            )
        ),
        1
    );
    let (_copy, welcome) = a.join(&name).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let doc = document_of(&welcome);
    // The welcome holds the document unfolded: the shapes of a single page at its top.
    let ids: Vec<String> = doc
        .shapes
        .iter()
        .chain(doc.pages.iter().flat_map(|p| p.shapes.iter()))
        .map(|s| s.id.0.clone())
        .collect();
    assert_eq!(ids, vec!["n1", "i1"], "{welcome}");
    assert_eq!(welcome["title"], "Copy of Target", "{welcome}");
    assert_eq!(
        q("SELECT COUNT(*) FROM document_owners WHERE document = 'b'"),
        2
    );
    assert_eq!(q("SELECT COUNT(*) FROM links WHERE document = 'b'"), 1);
    assert_eq!(title_in_list(&b, "b").await, "Target");
}

/// `DELETE /board/<board>` of `owner`: to the trash.
async fn delete(owner: &Owner, board: &str) -> Answer {
    by(owner, "DELETE", &format!("/board/{board}"), "").await
}

/// A signed in with its board "a" (joined, then left) and B added to its list and signed in.
async fn a_with_b() -> (board_server::Config, Owner, Owner) {
    a_with_b_and("").await
}

/// `a_with_b` on a server whose configuration holds the `extra` lines.
async fn a_with_b_and(extra: &str) -> (board_server::Config, Owner, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = common::auth::signed_in_text(&fake, &[A, B, C], extra);
    let config = board_server::Config::parse(&text).expect("a configuration");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let (socket, _) = a.join("a").await;
    drop(socket);
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    (config, a, b)
}

/// The first message of a join by the link `token` as the guest "Gus".
async fn guest_join(addr: std::net::SocketAddr, board: &str, token: &str) -> (Socket, Value) {
    let mut socket = join_with(addr, board, &format!("link={token}&name=Gus")).await;
    let first = recv(&mut socket).await;
    (socket, first)
}

/// Deleting a board puts it in the trash › A co-owner deletes a board
#[tokio::test]
async fn deleting_a_board_puts_it_in_the_trash_a_co_owner_deletes_a_board() {
    let (_config, a, b) = a_with_b().await;
    let answer = delete(&b, "a").await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    for owner in [&a, &b] {
        let list = documents(owner).await;
        assert_eq!(names(&list, "trash"), vec!["a"], "{list}");
        assert!(names(&list, "mine").is_empty(), "{list}");
        assert!(names(&list, "shared").is_empty(), "{list}");
        assert!(entry(&list, "trash", "a")["deleted"].is_i64(), "{list}");
    }
}

/// Deleting a board puts it in the trash › A board in the trash closes and refuses its participants
#[tokio::test]
async fn deleting_a_board_puts_it_in_the_trash_a_board_in_the_trash_closes_and_refuses_its_participants()
 {
    let (_config, a, b) = a_with_b().await;
    let (mut b_socket, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let token = a.token("a", "guest", &["page-0"]).await;
    let (mut guest, welcome) = guest_join(a.addr, "a", &token).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    assert_eq!(delete(&a, "a").await.status, 204);
    let in_trash = serde_json::json!({ "t": "error", "code": "in-trash" });
    let link_invalid = serde_json::json!({ "t": "error", "code": "link-invalid" });
    assert_eq!(recv(&mut b_socket).await, in_trash);
    assert!(closed(&mut b_socket).await, "B stays connected");
    assert_eq!(recv(&mut guest).await, link_invalid);
    assert!(closed(&mut guest).await, "the guest stays connected");
    let (mut again, first) = b.join("a").await;
    assert_eq!(first, in_trash);
    assert!(closed(&mut again).await);
    let (mut again, first) = guest_join(a.addr, "a", &token).await;
    assert_eq!(first, link_invalid);
    assert!(closed(&mut again).await);
}

/// `POST /board/<board>/restore` of `owner`.
async fn restore(owner: &Owner, board: &str) -> Answer {
    by(owner, "POST", &format!("/board/{board}/restore"), "").await
}

/// The trash keeps a board for a configured time › The server restores a board
#[tokio::test]
async fn the_trash_keeps_a_board_for_a_configured_time_the_server_restores_a_board() {
    let (_config, a, b) = a_with_b().await;
    let token = a.token("a", "guest", &["page-0"]).await;
    assert_eq!(delete(&a, "a").await.status, 204);
    let answer = restore(&a, "a").await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let list = documents(&a).await;
    assert_eq!(names(&list, "mine"), vec!["a"], "{list}");
    assert!(names(&list, "trash").is_empty(), "{list}");
    let (_b, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let (_guest, welcome) = guest_join(a.addr, "a", &token).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
}

/// The trash keeps a board for a configured time › A board outside the trash is not restored
#[tokio::test]
async fn the_trash_keeps_a_board_for_a_configured_time_a_board_outside_the_trash_is_not_restored() {
    let (_config, a, _b) = a_with_b().await;
    assert_refused(&restore(&a, "a").await, 400, "not-in-trash");
}

/// `DELETE /board/<board>/forever` of `owner`.
async fn forever(owner: &Owner, board: &str) -> Answer {
    by(owner, "DELETE", &format!("/board/{board}/forever"), "").await
}

/// The number of rows of `board` in each table that names a document.
fn rows_of(config: &board_server::Config, board: &str) -> Vec<i64> {
    [
        "SELECT COUNT(*) FROM documents WHERE name = '{b}'",
        "SELECT COUNT(*) FROM document_owners WHERE document = '{b}'",
        "SELECT COUNT(*) FROM links WHERE document = '{b}'",
        "SELECT COUNT(*) FROM document_media WHERE document = '{b}'",
    ]
    .iter()
    .map(|sql| count(config, &sql.replace("{b}", board)))
    .collect()
}

/// The trash keeps a board for a configured time › A board outside the trash is not deleted forever
#[tokio::test]
async fn the_trash_keeps_a_board_for_a_configured_time_a_board_outside_the_trash_is_not_deleted_forever()
 {
    let (config, a, _b) = a_with_b().await;
    assert_refused(&forever(&a, "a").await, 400, "not-in-trash");
    assert_eq!(
        count(
            &config,
            "SELECT COUNT(*) FROM document_owners WHERE document = 'a'"
        ),
        2,
        "a is still stored with its owners"
    );
    assert_eq!(names(&documents(&a).await, "mine"), vec!["a"]);
}

/// The trash keeps a board for a configured time › The server deletes forever a board in the trash
#[tokio::test]
async fn the_trash_keeps_a_board_for_a_configured_time_the_server_deletes_forever_a_board_in_the_trash()
 {
    let (config, a, b) = a_with_b_and("media_gc_seconds = 1").await;
    a.token("a", "guest", &["page-0"]).await;
    let (mut socket, welcome) = b.join("a").await;
    let bytes = png_of_size(500, 3);
    assert_eq!(
        upload(b.addr, "a", Some(&key_of(&welcome)), &bytes)
            .await
            .status,
        201
    );
    apply(
        &mut socket,
        vec![put_on(
            &first_page(),
            image("i1", 0.0, &prepared_id(&bytes)),
        )],
    )
    .await;
    send_patch(&mut socket, vec![put("n1", 0.0)]).await;
    assert_eq!(delete(&a, "a").await.status, 204);
    let answer = forever(&a, "a").await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    tokio::time::sleep(std::time::Duration::from_secs(3)).await;
    assert_eq!(rows_of(&config, "a"), vec![0, 0, 0, 0]);
}

/// The trash keeps a board for a configured time › The server empties the trash after its time
#[tokio::test]
async fn the_trash_keeps_a_board_for_a_configured_time_the_server_empties_the_trash_after_its_time()
{
    let (config, a, _b) = a_with_b_and("trash_seconds = 1\nmedia_gc_seconds = 1").await;
    assert_eq!(delete(&a, "a").await.status, 204);
    assert_eq!(stored_documents(&config.data_dir, "a"), 1);
    tokio::time::sleep(std::time::Duration::from_secs(3)).await;
    assert_eq!(stored_documents(&config.data_dir, "a"), 0);
}

/// The board routes of design D2 on `a` and on `t` (in the trash): method, path, body.
fn board_routes() -> Vec<(&'static str, &'static str, &'static str)> {
    vec![
        ("PUT", "/board/a/title", r#"{"title":"Stolen"}"#),
        ("POST", "/board/a/duplicate", r#"{"title":"Copy of Plan"}"#),
        ("GET", "/board/a/pages", ""),
        ("DELETE", "/board/a", ""),
        ("POST", "/board/t/restore", ""),
        ("DELETE", "/board/t/forever", ""),
    ]
}

/// A signed in with its board "a" titled "Plan" and its board "t" in the trash.
async fn a_plan_and_trash(
    owners: &[&str],
) -> (board_oidc_fake::FakeProvider, board_server::Config, Owner) {
    let (fake, config, a) = signed_in(owners).await;
    let (socket, _) = a.join("a").await;
    drop(socket);
    assert_eq!(rename(&a, "a", "Plan").await.status, 200);
    let (socket, _) = a.join("t").await;
    drop(socket);
    assert_eq!(delete(&a, "t").await.status, 204);
    (fake, config, a)
}

/// Asserts that "a" kept its title outside the trash, "t" is still in the trash, and A owns
/// `owners_boards` boards (no copy was made).
async fn nothing_changed(a: &Owner, owners_boards: usize) {
    let list = documents(a).await;
    assert_eq!(names(&list, "mine"), vec!["a"], "{list}");
    assert_eq!(entry(&list, "mine", "a")["title"], "Plan", "{list}");
    assert_eq!(names(&list, "trash"), vec!["t"], "{list}");
    assert_eq!(
        list["mine"].as_array().map(Vec::len),
        Some(owners_boards),
        "{list}"
    );
}

/// Only a signed-in owner reaches the documents page › The routes of a board refuse an owner outside its list
#[tokio::test]
async fn only_a_signed_in_owner_reaches_the_documents_page_the_routes_of_a_board_refuse_an_owner_outside_its_list()
 {
    let (fake, config, a) = a_plan_and_trash(&[A, C]).await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    for (method, path, body) in board_routes() {
        let answer = by(&c, method, path, body).await;
        assert_eq!(
            (answer.status, code_of(&answer)),
            (403, Value::from("forbidden")),
            "{method} {path}: {}",
            String::from_utf8_lossy(&answer.body)
        );
    }
    nothing_changed(&a, 1).await;
    let list = documents(&c).await;
    assert!(names(&list, "mine").is_empty(), "{list}");
}

/// Only a signed-in owner reaches the documents page › The routes of a board need the session, its token and the server's origin
#[tokio::test]
async fn only_a_signed_in_owner_reaches_the_documents_page_the_routes_of_a_board_need_the_session_its_token_and_the_servers_origin()
 {
    let (_fake, _config, a) = a_plan_and_trash(&[A]).await;
    let no_session = vec![
        ("Origin".to_owned(), a.origin.clone()),
        ("X-CSRF-Token".to_owned(), a.csrf.clone()),
        ("Content-Type".to_owned(), "application/json".to_owned()),
    ];
    let variants = [
        ("without a session", no_session),
        ("without its token", a.headers_with(false, &a.origin)),
        ("from another origin", a.headers_with(true, EVIL)),
    ];
    for (label, headers) in &variants {
        for (method, path, body) in board_routes() {
            let answer = call(&a, method, path, headers, body).await;
            assert_eq!(
                (answer.status, code_of(&answer)),
                (403, Value::from("forbidden")),
                "{method} {path} {label}: {}",
                String::from_utf8_lossy(&answer.body)
            );
        }
    }
    nothing_changed(&a, 1).await;
}

/// Each board of the documents page has a Share button › The server gives the pages of a board to its owners
#[tokio::test]
async fn each_board_of_the_documents_page_has_a_share_button_the_server_gives_the_pages_of_a_board_to_its_owners()
 {
    use common::links::{named_page, with_pages};
    let (_fake, _config, a) = signed_in(&[A]).await;
    let (mut socket, _) = a.join("a").await;
    with_pages(
        &mut socket,
        vec![
            named_page("p-today", "Today", Vec::new()),
            named_page("p-target", "Target", Vec::new()),
        ],
    )
    .await;
    let answer = by(&a, "GET", "/board/a/pages", "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    assert_eq!(
        answer.json(),
        serde_json::json!({ "pages": [
            { "id": "p-today", "name": "Today" },
            { "id": "p-target", "name": "Target" },
        ] })
    );
}

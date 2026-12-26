//! The deletion of an owner's account (change `account-deletion-privacy`, design D3 to D7). Each
//! test names its requirement and scenario in its doc line.

mod common;

use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::{config_signed_in, count, signed_in_text};
use common::links::Owner;
use common::*;
use serde_json::Value;

const A: &str = "ada@example.test";
const B: &str = "bob@example.test";

/// A server signed in through a new fake provider with the whitelist `owners` (the first the
/// admin) and the `extra` configuration lines.
async fn server(owners: &[&str], extra: &str) -> (FakeProvider, Config, std::net::SocketAddr) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = if extra.is_empty() {
        config_signed_in(&fake, owners)
    } else {
        Config::parse(&signed_in_text(&fake, owners, extra)).expect("a configuration")
    };
    let addr = start(config.clone()).await;
    (fake, config, addr)
}

/// `DELETE /auth/account` with the headers `headers`, at `path` (`/auth/account` and a query).
async fn delete_with(addr: std::net::SocketAddr, path: &str, headers: &[(&str, &str)]) -> Answer {
    http(addr, "DELETE", path, headers, b"").await
}

/// The deletion of `owner`'s account with its cookie, its token and the server's origin.
async fn delete_account(owner: &Owner) -> Answer {
    delete_with(
        owner.addr,
        "/auth/account",
        &[
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", owner.csrf.as_str()),
            ("Origin", owner.origin.as_str()),
        ],
    )
    .await
}

/// The code of a refused answer.
fn code_of(answer: &Answer) -> Value {
    serde_json::from_slice::<Value>(&answer.body).map_or(Value::Null, |v| v["code"].clone())
}

/// The rows of `table` whose column `column` is `value`.
fn rows(config: &Config, table: &str, column: &str, value: &str) -> i64 {
    count(
        config,
        &format!("SELECT COUNT(*) FROM {table} WHERE {column} = '{value}'"),
    )
}

/// An owner deletes its account › A deletion without the token or from another origin is refused
#[tokio::test]
async fn an_owner_deletes_its_account_a_deletion_without_the_token_or_from_another_origin_is_refused()
 {
    let (fake, config, addr) = server(&[A], "snapshot_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let (_socket, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let token = a.token("a", "guest", &["page-0"]).await;
    let link = format!("/auth/account?link={token}");
    let cookie = a.cookie.as_str();
    let origin = a.origin.as_str();
    let attempts: Vec<(&str, Vec<(&str, &str)>)> = vec![
        ("/auth/account", vec![("Origin", origin)]),
        (link.as_str(), vec![("Origin", origin)]),
        (
            "/auth/account",
            vec![("Cookie", cookie), ("Origin", origin)],
        ),
        (
            "/auth/account",
            vec![
                ("Cookie", cookie),
                ("X-CSRF-Token", "wrong"),
                ("Origin", origin),
            ],
        ),
        (
            "/auth/account",
            vec![("Cookie", cookie), ("X-CSRF-Token", a.csrf.as_str())],
        ),
        (
            "/auth/account",
            vec![
                ("Cookie", cookie),
                ("X-CSRF-Token", a.csrf.as_str()),
                ("Origin", "http://evil.example"),
            ],
        ),
    ];
    for (path, headers) in &attempts {
        let answer = delete_with(addr, path, headers).await;
        assert_eq!(
            (answer.status, code_of(&answer)),
            (403, Value::from("forbidden")),
            "{path} {headers:?}: {}",
            String::from_utf8_lossy(&answer.body)
        );
    }
    let (_again, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    assert_eq!(rows(&config, "documents", "name", "a"), 1);
    assert_eq!(rows(&config, "document_owners", "document", "a"), 1);
}

/// Waits `ms` milliseconds.
async fn wait_ms(ms: u64) {
    tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
}

/// The rows naming the board `board` in the documents, the owner lists, the links and the
/// versions.
fn board_rows(config: &Config, board: &str) -> Vec<(&'static str, i64)> {
    [
        ("documents", "name"),
        ("document_owners", "document"),
        ("links", "document"),
        ("versions", "document"),
    ]
    .into_iter()
    .map(|(table, column)| (table, rows(config, table, column, board)))
    .collect()
}

/// An owner deletes its account › A board owned alone is removed with its versions and links
#[tokio::test]
async fn an_owner_deletes_its_account_a_board_owned_alone_is_removed_with_its_versions_and_links() {
    let (fake, config, addr) =
        server(&[A], "snapshot_seconds = 1\nversion_interval_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("A", 0.0)]).await;
    wait_ms(1500).await;
    apply(&mut socket, vec![put("B", 200.0)]).await;
    wait_ms(2000).await;
    a.token("a", "guest", &["page-0"]).await;
    assert!(
        rows(&config, "versions", "document", "a") >= 1,
        "a has a version"
    );
    assert_eq!(rows(&config, "links", "document", "a"), 1, "a has a link");
    let (t, _) = a.join("t").await;
    drop(t);
    let trashed = http(
        addr,
        "DELETE",
        "/board/t",
        &[
            ("Cookie", a.cookie.as_str()),
            ("X-CSRF-Token", a.csrf.as_str()),
            ("Origin", a.origin.as_str()),
        ],
        b"",
    )
    .await;
    assert_eq!(trashed.status, 204, "t goes to the trash");
    apply(&mut socket, vec![put("C", 400.0)]).await;
    let answer = delete_account(&a).await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let cleared = answer.header("set-cookie").unwrap_or_default();
    assert!(
        cleared.starts_with("__Host-ttufx_session=;") && cleared.contains("Max-Age=0"),
        "{cleared}"
    );
    wait_ms(3000).await;
    for board in ["a", "t"] {
        assert_eq!(
            board_rows(&config, board),
            vec![
                ("documents", 0),
                ("document_owners", 0),
                ("links", 0),
                ("versions", 0)
            ],
            "{board}"
        );
    }
}

/// The id of the `nth` account created (from 0), read in the database.
fn account_id(config: &Config, nth: i64) -> i64 {
    count(
        config,
        &format!("SELECT id FROM owners ORDER BY id LIMIT 1 OFFSET {nth}"),
    )
}

/// The rows naming the account `id`: owners, identities, sessions, owner lists, stored owners.
fn account_rows(config: &Config, id: i64) -> Vec<(&'static str, i64)> {
    let id = id.to_string();
    [
        ("owners", "id"),
        ("identities", "owner_id"),
        ("sessions", "owner_id"),
        ("document_owners", "owner_id"),
        ("documents", "owner"),
    ]
    .into_iter()
    .map(|(table, column)| (table, rows(config, table, column, &id)))
    .collect()
}

/// No row names the account.
const NO_ROW: [(&str, i64); 5] = [
    ("owners", 0),
    ("identities", 0),
    ("sessions", 0),
    ("document_owners", 0),
    ("documents", 0),
];

/// An owner deletes its account › The account leaves no row
#[tokio::test]
async fn an_owner_deletes_its_account_the_account_leaves_no_row() {
    let (fake, config, addr) = server(&[A], "").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let second = common::auth::sign_in(addr, &fake, A, "microsoft").await;
    let id = account_id(&config, 0);
    assert_eq!(rows(&config, "identities", "owner_id", &id.to_string()), 2);
    let (socket, _) = a.join("a").await;
    drop(socket);
    let answer = delete_account(&a).await;
    assert_eq!(answer.status, 204);
    assert_eq!(account_rows(&config, id), NO_ROW.to_vec());
    let (_socket, first) = common::auth::owner_join(addr, "a", &second, &a.origin).await;
    assert_eq!(first["t"], "error", "{first}");
    assert_eq!(first["code"], "sign-in-required", "{first}");
}

/// The ids of the shapes of a document, on the board or its pages.
fn shape_ids(doc: &board_model::Document) -> Vec<String> {
    doc.shapes
        .iter()
        .chain(doc.pages.iter().flat_map(|p| p.shapes.iter()))
        .map(|s| s.id.0.clone())
        .collect()
}

/// The owner ids of the list of `board` with their rank, in the order of the ranks.
fn ranks(config: &Config, board: &str) -> Vec<(i64, i64)> {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    let mut statement = conn
        .prepare("SELECT owner_id, rank FROM document_owners WHERE document = ?1 ORDER BY rank")
        .expect("a query");
    statement
        .query_map([board], |row| Ok((row.get(0)?, row.get(1)?)))
        .expect("the ranks")
        .collect::<Result<_, _>>()
        .expect("the ranks")
}

/// The stored owner (`documents.owner`) of `board`.
fn stored_owner(config: &Config, board: &str) -> String {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row(
        "SELECT owner FROM documents WHERE name = ?1",
        [board],
        |row| row.get(0),
    )
    .expect("the stored owner")
}

/// An owner deletes its account › A co-owned board stays with the other owners
#[tokio::test]
async fn an_owner_deletes_its_account_a_co_owned_board_stays_with_the_other_owners() {
    let (fake, config, addr) = server(&[A, B], "snapshot_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (id_a, id_b) = (account_id(&config, 0), account_id(&config, 1));
    let (mut socket, _) = a.join("s").await;
    assert_eq!(a.add_owner("s", B).await.status, 200);
    apply(&mut socket, vec![put("P", 0.0)]).await;
    wait_ms(2000).await;
    assert_eq!(stored_owner(&config, "s"), id_a.to_string());
    let answer = delete_account(&a).await;
    assert_eq!(answer.status, 204);
    assert_eq!(ranks(&config, "s"), vec![(id_b, 0)]);
    assert_eq!(stored_owner(&config, "s"), id_b.to_string());
    let (_b, welcome) = b.join("s").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(shape_ids(&document_of(&welcome)), vec!["P".to_owned()]);
}

const C: &str = "cy@example.test";

/// The names of the boards of `owner` under `section` (`mine`, `shared`) of `GET /documents`.
async fn listed(owner: &Owner, section: &str) -> Vec<String> {
    let answer = http(
        owner.addr,
        "GET",
        "/documents",
        &[
            ("Cookie", owner.cookie.as_str()),
            ("X-CSRF-Token", owner.csrf.as_str()),
            ("Origin", owner.origin.as_str()),
        ],
        b"",
    )
    .await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()[section]
        .as_array()
        .expect("a list")
        .iter()
        .map(|b| b["name"].as_str().expect("a name").to_owned())
        .collect()
}

/// A board of a deleted co-owner stays in the documents page of the others › The next owner
/// finds the board in My boards
#[tokio::test]
async fn a_board_of_a_deleted_co_owner_stays_in_the_documents_page_of_the_others_the_next_owner_finds_the_board_in_my_boards()
 {
    let (fake, config, addr) = server(&[A, B, C], "snapshot_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let c = Owner::sign_in(addr, &fake, &config, C).await;
    let (mut socket, _) = a.join("shared").await;
    assert_eq!(a.add_owner("shared", B).await.status, 200);
    assert_eq!(a.add_owner("shared", C).await.status, 200);
    apply(&mut socket, vec![put("P", 0.0)]).await;
    wait_ms(2000).await;
    assert_eq!(listed(&b, "shared").await, vec!["shared".to_owned()]);
    assert_eq!(delete_account(&a).await.status, 204);
    assert_eq!(listed(&b, "mine").await, vec!["shared".to_owned()]);
    assert_eq!(listed(&b, "shared").await, Vec::<String>::new());
    assert_eq!(listed(&c, "mine").await, Vec::<String>::new());
    assert_eq!(listed(&c, "shared").await, vec!["shared".to_owned()]);
}

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str, body: &str) -> Answer {
    let headers = owner.headers_with(true, &owner.origin);
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, body.as_bytes()).await
}

/// The id of a new folder `name` of `owner` (change `board-folders`).
async fn new_folder(owner: &Owner, name: &str) -> String {
    let body = serde_json::json!({ "name": name }).to_string();
    let answer = by(owner, "POST", "/folders", &body).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()["id"].as_str().expect("an id").to_owned()
}

/// Moves `board` of `owner` into the folder `folder`.
async fn move_into(owner: &Owner, board: &str, folder: &str) {
    let body = serde_json::json!({ "folder": folder }).to_string();
    let answer = by(owner, "PUT", &format!("/board/{board}/folder"), &body).await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

/// `GET /documents` of `owner`.
async fn listing(owner: &Owner) -> Value {
    let answer = by(owner, "GET", "/documents", "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()
}

/// The entry of board `name` under `section` of a listing.
fn entry_of(list: &Value, section: &str, name: &str) -> Value {
    list[section]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == name))
        .unwrap_or_else(|| panic!("{name} under {section} in {list}"))
        .clone()
}

/// The id of the default folder of a listing.
fn default_of(list: &Value) -> Value {
    list["folders"]
        .as_array()
        .and_then(|folders| folders.iter().find(|f| f["default"] == true))
        .unwrap_or_else(|| panic!("a default folder in {list}"))["id"]
        .clone()
}

/// An owner deletes its account › The folders of a deleted account are erased
#[tokio::test]
async fn an_owner_deletes_its_account_the_folders_of_a_deleted_account_are_erased() {
    let (fake, config, addr) = server(&[A, B], "").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let id_a = account_id(&config, 0);
    let clients = new_folder(&a, "Clients").await;
    for board in ["a", "s"] {
        let (socket, _) = a.join(board).await;
        drop(socket);
        move_into(&a, board, &clients).await;
    }
    assert_eq!(a.add_owner("s", B).await.status, 200);
    assert_eq!(delete_account(&a).await.status, 204);
    assert_eq!(rows(&config, "folders", "owner_id", &id_a.to_string()), 0);
    assert_eq!(rows(&config, "board_folders", "folder", &clients), 0);
    assert_eq!(rows(&config, "document_owners", "document", "a"), 0);
    let list = listing(&b).await;
    assert_eq!(entry_of(&list, "mine", "s")["folder"], default_of(&list));
}

/// A board of a deleted co-owner stays in the documents page of the others › The board goes to the default folder of the next owner
#[tokio::test]
async fn a_board_of_a_deleted_co_owner_stays_in_the_documents_page_of_the_others_the_board_goes_to_the_default_folder_of_the_next_owner()
 {
    let (fake, config, addr) = server(&[A, B, C], "snapshot_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let c = Owner::sign_in(addr, &fake, &config, C).await;
    let (id_b, id_c) = (account_id(&config, 1), account_id(&config, 2));
    let clients = new_folder(&a, "Clients").await;
    let (mut socket, _) = a.join("s").await;
    apply(&mut socket, vec![put("P", 0.0)]).await;
    move_into(&a, "s", &clients).await;
    assert_eq!(a.add_owner("s", B).await.status, 200);
    assert_eq!(a.add_owner("s", C).await.status, 200);
    let token = a.token("s", "guest", &["page-0"]).await;
    let _mine = new_folder(&b, "Mine").await;
    wait_ms(2000).await;
    drop(socket);
    assert_eq!(delete_account(&a).await.status, 204);
    let list = listing(&b).await;
    let b_default = default_of(&list);
    assert_eq!(entry_of(&list, "mine", "s")["folder"], b_default, "{list}");
    let list = listing(&c).await;
    assert_eq!(
        entry_of(&list, "shared", "s")["folder"]["id"],
        b_default,
        "{list}"
    );
    assert_eq!(ranks(&config, "s"), vec![(id_b, 0), (id_c, 2)]);
    let mut guest =
        common::auth::join_as(addr, "s", &format!("link={token}&name=Gus"), None, None).await;
    let welcome = recv(&mut guest).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    let (_b, welcome) = b.join("s").await;
    assert_eq!(shape_ids(&document_of(&welcome)), vec!["P".to_owned()]);
}

/// An owner deletes its account › A board the account created and left names it no more
#[tokio::test]
async fn an_owner_deletes_its_account_a_board_the_account_created_and_left_names_it_no_more() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = format!(
        "{}[[owners]]\nemail = {A:?}\n[[owners]]\nemail = {B:?}\nquota_bytes = 1000\n",
        signed_in_text(&fake, &[], "snapshot_seconds = 1")
    );
    let config = Config::parse(&text).expect("a whitelist with a quota");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (id_a, id_b) = (account_id(&config, 0), account_id(&config, 1));
    let (mut socket, welcome) = a.join("r").await;
    assert_eq!(a.add_owner("r", B).await.status, 200);
    apply(&mut socket, vec![put("P", 0.0)]).await;
    wait_ms(2000).await;
    let uploaded = upload(addr, "r", Some(&key_of(&welcome)), &png_of_size(800, 1)).await;
    assert_eq!(uploaded.status, 201);
    assert_eq!(b.remove_owner("r", id_a).await.status, 200);
    assert_eq!(stored_owner(&config, "r"), id_a.to_string());
    assert_eq!(delete_account(&a).await.status, 204);
    assert_eq!(ranks(&config, "r"), vec![(id_b, 0)]);
    assert_eq!(stored_owner(&config, "r"), id_b.to_string());
    let (_b, welcome_b) = b.join("r").await;
    let refused = upload(addr, "r", Some(&key_of(&welcome_b)), &png_of_size(300, 2)).await;
    assert_eq!(
        (refused.status, code_of(&refused)),
        (507, Value::from("quota-exceeded")),
        "the image of r counts against B"
    );
}

/// The code of the next error `socket` receives, then whether it closes.
async fn closed_with(socket: &mut Socket) -> (Value, bool) {
    let error = next_of(socket, "error").await;
    (error["code"].clone(), closed(socket).await)
}

/// An owner deletes its account › The connections of the account are closed
#[tokio::test]
async fn an_owner_deletes_its_account_the_connections_of_the_account_are_closed() {
    let (fake, config, addr) = server(&[A, B], "").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (mut a_on_a, _) = a.join("a").await;
    let token = a.token("a", "guest", &["page-0"]).await;
    let mut guest =
        common::auth::join_as(addr, "a", &format!("link={token}&name=Gus"), None, None).await;
    assert_eq!(recv(&mut guest).await["t"], "welcome");
    let (mut a_on_s, _) = a.join("s").await;
    assert_eq!(a.add_owner("s", B).await.status, 200);
    let (mut b_on_s, welcome) = b.join("s").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(delete_account(&a).await.status, 204);
    assert_eq!(
        closed_with(&mut a_on_a).await,
        (Value::from("sign-in-required"), true),
        "A on a"
    );
    assert_eq!(
        closed_with(&mut a_on_s).await,
        (Value::from("sign-in-required"), true),
        "A on s"
    );
    assert_eq!(
        closed_with(&mut guest).await,
        (Value::from("link-invalid"), true),
        "the guest of a"
    );
    assert!(apply(&mut b_on_s, vec![put("P", 0.0)]).await > 0);
}

/// Uploads `bytes` to `board` with the upload key of `welcome` and places an image of it: its id.
async fn placed_image(
    addr: std::net::SocketAddr,
    socket: &mut Socket,
    welcome: &Value,
    board: &str,
    shape: &str,
    bytes: &[u8],
) -> String {
    let answer = upload(addr, board, Some(&key_of(welcome)), bytes).await;
    assert!(matches!(answer.status, 200 | 201), "{}", answer.status);
    let id = answer.json()["id"].as_str().expect("an id").to_owned();
    apply(socket, vec![put_on(&first_page(), image(shape, 0.0, &id))]).await;
    id
}

/// An owner deletes its account › The images of the removed boards are collected
#[tokio::test]
async fn an_owner_deletes_its_account_the_images_of_the_removed_boards_are_collected() {
    let (fake, config, addr) = server(
        &[A, B],
        "snapshot_seconds = 1\nmedia_gc_seconds = 1\nmedia_grace_seconds = 1",
    )
    .await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (mut on_a, welcome_a) = a.join("a").await;
    let (mut on_b, welcome_b) = b.join("b").await;
    let x = placed_image(addr, &mut on_a, &welcome_a, "a", "x", &png(&[1, 1, 1])).await;
    let y = placed_image(addr, &mut on_a, &welcome_a, "a", "y", &png(&[2, 2, 2])).await;
    let y_on_b = placed_image(addr, &mut on_b, &welcome_b, "b", "y", &png(&[2, 2, 2])).await;
    assert_eq!(y, y_on_b, "one image stored once");
    wait_ms(3000).await;
    assert_eq!(media_status(addr, &x).await, 200);
    assert_eq!(delete_account(&a).await.status, 204);
    wait_ms(4000).await;
    assert_eq!(media_status(addr, &x).await, 404, "X is collected");
    assert_eq!(media_status(addr, &y).await, 200, "Y stays for b");
}

/// The deletion of an account is final › A deleted owner signs in to a new empty account
#[tokio::test]
async fn the_deletion_of_an_account_is_final_a_deleted_owner_signs_in_to_a_new_empty_account() {
    let (fake, config, addr) = server(&[A], "snapshot_seconds = 1").await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let renamed = common::auth::post(
        addr,
        "/auth/name",
        &a.cookie,
        &a.csrf,
        &a.origin,
        r#"{"name":"Ada"}"#,
    )
    .await;
    assert_eq!(renamed.status, 200);
    let (mut socket, _) = a.join("a").await;
    apply(&mut socket, vec![put("P", 0.0)]).await;
    wait_ms(2000).await;
    assert_eq!(listed(&a, "mine").await, vec!["a".to_owned()]);
    assert_eq!(delete_account(&a).await.status, 204);
    let identity = board_oidc_fake::Identity {
        name: "Ada Lovelace".to_owned(),
        ..board_oidc_fake::Identity::of(A)
    };
    let cookie = common::auth::sign_in_as(addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let session = common::auth::session_of(addr, &cookie).await;
    assert_eq!(session["name"], "Ada Lovelace", "{session}");
    let again = Owner {
        addr,
        cookie,
        csrf: session["csrf"].as_str().expect("a CSRF token").to_owned(),
        origin: a.origin.clone(),
    };
    assert_eq!(listed(&again, "mine").await, Vec::<String>::new());
    assert_eq!(listed(&again, "shared").await, Vec::<String>::new());
    let (_socket, welcome) = again.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(shape_ids(&document_of(&welcome)), Vec::<String>::new());
}

/// An owner deletes its account › The admin's boards made before sign-in go with its account
#[tokio::test]
async fn an_owner_deletes_its_account_the_admins_boards_made_before_sign_in_go_with_its_account() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = config_signed_in(&fake, &[A, B]);
    common::auth::version_2_database(&config.data_dir, "old");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    assert_eq!(listed(&a, "mine").await, vec!["old".to_owned()]);
    assert_eq!(delete_account(&a).await.status, 204);
    assert_eq!(rows(&config, "documents", "name", "old"), 0);
}

/// True when `value` holds, at any depth, the number `id` or the string of it.
fn names_id(value: &Value, id: i64) -> bool {
    match value {
        Value::Number(n) => n.as_i64() == Some(id),
        Value::String(s) => s == &id.to_string(),
        Value::Array(items) => items.iter().any(|v| names_id(v, id)),
        Value::Object(fields) => fields.values().any(|v| names_id(v, id)),
        _ => false,
    }
}

/// An owner deletes its account › The logs of a deletion hold no address nor name
#[tokio::test]
async fn an_owner_deletes_its_account_the_logs_of_a_deletion_hold_no_address_nor_name() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    // Four accounts made before A, so that A's id is not a small count of the lines.
    let others = ["o1@example.test", "o2@example.test", "o3@example.test", B];
    let mut whitelist = others.to_vec();
    whitelist.push(A);
    let text = signed_in_text(&fake, &whitelist, "");
    let config = Config::parse(&text).expect("a configuration");
    let server = common::process::Process::start(&text);
    let addr = server.addr;
    for email in others {
        common::auth::sign_in(addr, &fake, email, "google").await;
    }
    let identity = board_oidc_fake::Identity {
        name: "Ada Example".to_owned(),
        ..board_oidc_fake::Identity::of(A)
    };
    let cookie = common::auth::sign_in_as(addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let session = common::auth::session_of(addr, &cookie).await;
    assert_eq!(session["name"], "Ada Example", "{session}");
    let a = Owner {
        addr,
        cookie,
        csrf: session["csrf"].as_str().expect("a CSRF token").to_owned(),
        origin: common::auth::origin(&config),
    };
    let id = account_id(&config, 4);
    assert!(id > 4, "A's id {id}");
    let (_on_a, _) = a.join("a").await;
    let (_on_s, _) = a.join("s").await;
    assert_eq!(a.add_owner("s", B).await.status, 200);
    wait_ms(300).await;
    let before = server.lines().len();
    assert_eq!(delete_account(&a).await.status, 204);
    let deleted = server.wait_events("account-deleted").await;
    assert_eq!(deleted.len(), 1, "{:?}", server.lines());
    assert_eq!(deleted[0]["removed"], 1, "{}", deleted[0]);
    assert_eq!(deleted[0]["left"], 1, "{}", deleted[0]);
    for line in &server.lines()[before..] {
        let lower = line.to_lowercase();
        assert!(
            !lower.contains(A) && !lower.contains("ada example"),
            "{line}"
        );
        let value: Value = serde_json::from_str(line).expect("a JSON line");
        assert!(!names_id(&value, id), "A's id {id} in {line}");
    }
}

// Change `privacy-reauth-retention`: a deletion needs a recent sign-in at the provider (design
// D2, D3), and the re-authentication that makes a session fresh (design D4, D11).

use board_oidc_fake::Identity;
use common::auth::{SignedOwner, delete_account as delete_as, sign_in_identity};

/// A signed-in `identity` of `provider` as an `Owner` of the server at `addr` of `config`.
async fn owner_of(
    addr: std::net::SocketAddr,
    fake: &FakeProvider,
    config: &Config,
    provider: &str,
    identity: &Identity,
) -> Owner {
    let SignedOwner { cookie, csrf } = sign_in_identity(addr, fake, provider, identity).await;
    Owner {
        addr,
        cookie,
        csrf,
        origin: common::auth::origin(config),
    }
}

/// `identity` of `email` with an `auth_time` `age` seconds old (`None`: no claim).
fn aged(email: &str, age: Option<i64>) -> Identity {
    Identity {
        auth_age: age,
        ..Identity::of(email)
    }
}

/// The status and code of `owner`'s deletion with its cookie, its token and the server's origin.
async fn deletion(owner: &Owner) -> (u16, Value) {
    delete_as(
        owner.addr,
        &owner.cookie,
        &owner.csrf,
        Some(&owner.origin),
        "/auth/account",
        &[],
        "",
    )
    .await
}

fn reauth_required() -> (u16, Value) {
    (403, Value::from("reauth-required"))
}

/// Deleting an account needs a recent sign-in at the provider › A deletion long after the sign-in
/// asks for a fresh one
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_a_deletion_long_after_the_sign_in_asks_for_a_fresh_one()
 {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = signed_in_text(&fake, &[A], "reauth_seconds = 1\nsnapshot_seconds = 1");
    let config = Config::parse(&text).expect("a configuration");
    let server = common::process::Process::start(&text);
    let addr = server.addr;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(0))).await;
    let (_socket, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    wait_ms(2000).await;
    assert_eq!(deletion(&a).await, reauth_required());
    let (_again, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(rows(&config, "documents", "name", "a"), 1);
    assert_eq!(server.wait_events("account-delete-reauth").await.len(), 1);
    assert!(server.events("account-deleted").is_empty());
}

/// Deleting an account needs a recent sign-in at the provider › A sign-in without `auth_time` is
/// not fresh
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_a_sign_in_without_auth_time_is_not_fresh()
 {
    let (fake, config, addr) = server(&[A], "snapshot_seconds = 1").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, None)).await;
    let (_socket, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(deletion(&a).await, reauth_required());
    wait_ms(1500).await;
    assert_eq!(rows(&config, "documents", "name", "a"), 1);
}

/// Deleting an account needs a recent sign-in at the provider › A sign-in whose `auth_time` is old
/// is not fresh
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_a_sign_in_whose_auth_time_is_old_is_not_fresh()
 {
    let (fake, config, addr) = server(&[A], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    assert_eq!(deletion(&a).await, reauth_required());
}

/// Deleting an account needs a recent sign-in at the provider › A request cannot claim freshness
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_a_request_cannot_claim_freshness()
 {
    let (fake, config, addr) = server(&[A], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    let answer = delete_as(
        addr,
        &a.cookie,
        &a.csrf,
        Some(&a.origin),
        "/auth/account?reauth=1",
        &[("X-Reauth", "1"), ("Content-Type", "application/json")],
        r#"{"fresh": true}"#,
    )
    .await;
    assert_eq!(answer, reauth_required());
    assert_eq!(count(&config, "SELECT COUNT(*) FROM owners"), 1);
}

/// Deleting an account needs a recent sign-in at the provider › A fresh session elsewhere does not
/// make a session fresh
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_a_fresh_session_elsewhere_does_not_make_a_session_fresh()
 {
    let (fake, config, addr) = server(&[A], "").await;
    let first = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    let second = owner_of(addr, &fake, &config, "google", &aged(A, Some(0))).await;
    assert_eq!(deletion(&first).await, reauth_required());
    assert_eq!(deletion(&second).await.0, 204);
}

/// Deleting an account needs a recent sign-in at the provider › Freshness is not told without the
/// token and the origin
#[tokio::test]
async fn deleting_an_account_needs_a_recent_sign_in_at_the_provider_freshness_is_not_told_without_the_token_and_the_origin()
 {
    let (fake, config, addr) = server(&[A], "reauth_seconds = 1").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(0))).await;
    wait_ms(2000).await;
    let forbidden = (403, Value::from("forbidden"));
    let without_token = delete_as(
        addr,
        &a.cookie,
        "",
        Some(&a.origin),
        "/auth/account",
        &[],
        "",
    )
    .await;
    assert_eq!(without_token, forbidden);
    let other_origin = delete_as(
        addr,
        &a.cookie,
        &a.csrf,
        Some("http://evil.example"),
        "/auth/account",
        &[],
        "",
    )
    .await;
    assert_eq!(other_origin, forbidden);
}

/// The value of the parameter `name` in the query of `url`, if any.
fn param(url: &str, name: &str) -> Option<String> {
    url.split_once('?')?
        .1
        .split('&')
        .filter_map(|pair| pair.split_once('='))
        .find(|(n, _)| *n == name)
        .map(|(_, v)| v.to_owned())
}

/// An owner re-authenticates at its provider › A re-authentication asks the provider for a fresh
/// sign-in
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_asks_the_provider_for_a_fresh_sign_in()
 {
    let (fake, config, addr) = server(&[A], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(0))).await;
    let provider = fake.url.as_str();
    let (status, microsoft, _) =
        common::auth::start_reauth(addr, "microsoft", "/documents", &a.cookie).await;
    assert_eq!(status, 303, "{microsoft}");
    assert!(microsoft.starts_with(provider), "{microsoft}");
    assert_eq!(param(&microsoft, "max_age").as_deref(), Some("300"));
    assert_eq!(param(&microsoft, "prompt").as_deref(), Some("login"));
    let (status, google, _) =
        common::auth::start_reauth(addr, "google", "/documents", &a.cookie).await;
    assert_eq!(status, 303, "{google}");
    assert!(google.starts_with(provider), "{google}");
    assert_eq!(param(&google, "max_age").as_deref(), Some("300"));
    assert_eq!(param(&google, "prompt"), None, "{google}");
    let (plain, _) = common::auth::start_sign_in(addr, "google", "/documents").await;
    assert_eq!(param(&plain, "max_age"), None, "{plain}");
    assert_eq!(param(&plain, "prompt"), None, "{plain}");
}

/// An owner re-authenticates at its provider › A re-authentication without a session goes nowhere
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_without_a_session_goes_nowhere()
 {
    let (_fake, _config, addr) = server(&[A], "").await;
    let (status, location, signin) =
        common::auth::start_reauth(addr, "google", "/documents", "").await;
    assert_eq!(
        (status, location.as_str()),
        (303, "/documents?sign-in=refused")
    );
    assert_eq!(signin, "", "a sign-in cookie was set");
}

/// A re-authentication of `owner` with `provider` and the return path `back`, confirmed at the
/// provider as `identity`: what the callback, opened with the sign-in cookie of the start and
/// `owner`'s session cookie, left in the browser.
async fn reauthenticate(
    owner: &Owner,
    fake: &FakeProvider,
    provider: &str,
    back: &str,
    identity: &Identity,
) -> common::auth::Signed {
    let (status, authorize, signin) =
        common::auth::start_reauth(owner.addr, provider, back, &owner.cookie).await;
    assert_eq!(status, 303, "{authorize}");
    assert!(!signin.is_empty(), "a sign-in cookie");
    let back_to = common::auth::confirm(fake, &authorize, identity).await;
    common::auth::callback(owner.addr, &back_to, &format!("{signin}; {}", owner.cookie)).await
}

/// An owner re-authenticates at its provider › A re-authentication makes the session fresh
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_makes_the_session_fresh() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = signed_in_text(&fake, &[A], "reauth_seconds = 2");
    let config = Config::parse(&text).expect("a configuration");
    let server = common::process::Process::start(&text);
    let addr = server.addr;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(0))).await;
    let (_socket, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    wait_ms(3000).await;
    assert_eq!(deletion(&a).await, reauth_required());
    let sessions = count(&config, "SELECT COUNT(*) FROM sessions");
    let back = reauthenticate(
        &a,
        &fake,
        "google",
        "/documents?account=delete",
        &aged(A, Some(0)),
    )
    .await;
    assert_eq!(back.location, "/documents?account=delete");
    assert_eq!(back.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), sessions);
    assert_eq!(
        server.wait_events("reauth").await.len(),
        1,
        "{:?}",
        server.lines()
    );
    for line in server.lines() {
        assert!(!line.to_lowercase().contains(A), "{line}");
    }
    assert_eq!(deletion(&a).await.0, 204);
}

/// An owner re-authenticates at its provider › A re-authentication without `auth_time` that comes
/// back late is refused
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_without_auth_time_that_comes_back_late_is_refused()
 {
    let (fake, config, addr) = server(&[A], "reauth_seconds = 1").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, None)).await;
    let (status, authorize, signin) =
        common::auth::start_reauth(addr, "google", "/documents", &a.cookie).await;
    assert_eq!(status, 303, "{authorize}");
    wait_ms(2000).await;
    let back_to = common::auth::confirm(&fake, &authorize, &aged(A, None)).await;
    let back = common::auth::callback(addr, &back_to, &format!("{signin}; {}", a.cookie)).await;
    assert_eq!(back.location, "/documents?sign-in=refused");
    assert_eq!(deletion(&a).await, reauth_required());
}

/// An owner re-authenticates at its provider › A re-authentication whose `auth_time` is old is
/// refused
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_whose_auth_time_is_old_is_refused()
 {
    let (fake, config, addr) = server(&[A], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    let back = reauthenticate(&a, &fake, "google", "/documents", &aged(A, Some(3600))).await;
    assert_eq!(back.location, "/documents?sign-in=refused");
    assert_eq!(deletion(&a).await, reauth_required());
}

/// An owner re-authenticates at its provider › A re-authentication as another account is refused
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_as_another_account_is_refused()
 {
    let (fake, config, addr) = server(&[A, B], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    let sessions = count(&config, "SELECT COUNT(*) FROM sessions");
    let back = reauthenticate(&a, &fake, "google", "/documents", &aged(B, Some(0))).await;
    assert_eq!(back.location, "/documents?sign-in=refused");
    assert_eq!(back.session(), None, "a session cookie was set");
    assert_eq!(
        count(&config, "SELECT COUNT(*) FROM owners"),
        1,
        "B's owner row"
    );
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), sessions);
    assert_eq!(deletion(&a).await, reauth_required());
}

/// An owner re-authenticates at its provider › A re-authentication callback with another session
/// is refused
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_callback_with_another_session_is_refused()
 {
    let (fake, config, addr) = server(&[A, B], "").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, Some(3600))).await;
    let b = owner_of(addr, &fake, &config, "google", &aged(B, Some(3600))).await;
    let (status, authorize, signin) =
        common::auth::start_reauth(addr, "google", "/documents", &a.cookie).await;
    assert_eq!(status, 303, "{authorize}");
    let back_to = common::auth::confirm(&fake, &authorize, &aged(A, Some(0))).await;
    let back = common::auth::callback(addr, &back_to, &format!("{signin}; {}", b.cookie)).await;
    assert_eq!(back.location, "/documents?sign-in=refused");
    assert_eq!(deletion(&a).await, reauth_required());
    assert_eq!(deletion(&b).await, reauth_required());
}

/// An owner re-authenticates at its provider › A re-authentication without `auth_time` counts from
/// its start
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_re_authentication_without_auth_time_counts_from_its_start()
 {
    let (fake, config, addr) = server(&[A, B], "reauth_seconds = 2").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, None)).await;
    let b = owner_of(addr, &fake, &config, "microsoft", &aged(B, None)).await;
    let back = reauthenticate(&a, &fake, "google", "/documents", &aged(A, None)).await;
    assert_eq!(back.location, "/documents");
    let back = reauthenticate(&b, &fake, "microsoft", "/documents", &aged(B, None)).await;
    assert_eq!(back.location, "/documents");
    assert_eq!(deletion(&a).await.0, 204);
    assert_eq!(deletion(&b).await.0, 204);
}

/// An owner re-authenticates at its provider › A replayed re-authentication callback is refused
#[tokio::test]
async fn an_owner_re_authenticates_at_its_provider_a_replayed_re_authentication_callback_is_refused()
 {
    let (fake, config, addr) = server(&[A], "reauth_seconds = 2").await;
    let a = owner_of(addr, &fake, &config, "google", &aged(A, None)).await;
    let (status, authorize, signin) =
        common::auth::start_reauth(addr, "google", "/documents", &a.cookie).await;
    assert_eq!(status, 303, "{authorize}");
    let back_to = common::auth::confirm(&fake, &authorize, &aged(A, Some(0))).await;
    let cookies = format!("{signin}; {}", a.cookie);
    let first = common::auth::callback(addr, &back_to, &cookies).await;
    assert_eq!(first.location, "/documents");
    wait_ms(3000).await;
    let again = common::auth::callback(addr, &back_to, &cookies).await;
    assert!(
        again.location.ends_with("sign-in=refused"),
        "{}",
        again.location
    );
    assert_eq!(deletion(&a).await, reauth_required());
}

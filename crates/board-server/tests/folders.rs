//! The folders of the owners on the server (change `board-folders`, design D1 to D5). Each test
//! names its requirement and scenario in its doc line.

mod common;

use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::{origin, post, session_of, sign_in_with};
use common::links::Owner;
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const C: &str = "c@example.test";

/// Signs `email` in with Google, the `name` and `given_name` claims given when not empty.
async fn owner_named(
    addr: std::net::SocketAddr,
    fake: &FakeProvider,
    config: &Config,
    email: &str,
    name: &str,
    given_name: &str,
) -> Owner {
    let cookie = sign_in_with(addr, fake, email, "google", name, given_name).await;
    let csrf = session_of(addr, &cookie).await["csrf"]
        .as_str()
        .expect("a CSRF token")
        .to_owned();
    Owner {
        addr,
        cookie,
        csrf,
        origin: origin(config),
    }
}

/// Ends the session of `owner`.
async fn sign_out(owner: &Owner) {
    let answer = post(
        owner.addr,
        "/auth/sign-out",
        &owner.cookie,
        &owner.csrf,
        &owner.origin,
        "",
    )
    .await;
    assert_eq!(answer.status, 204, "the owner signs out");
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

/// `GET /documents` of `owner`.
async fn documents(owner: &Owner) -> Value {
    let answer = by(owner, "GET", "/documents", "").await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()
}

/// The folders of a listing; panics when it has none.
fn folders(list: &Value) -> Vec<Value> {
    list["folders"]
        .as_array()
        .unwrap_or_else(|| panic!("a member folders in {list}"))
        .clone()
}

/// The default folder of a listing.
fn default_folder(list: &Value) -> Value {
    let found: Vec<Value> = folders(list)
        .into_iter()
        .filter(|f| f["default"] == true)
        .collect();
    assert_eq!(found.len(), 1, "one default folder in {list}");
    found[0].clone()
}

/// `POST /folders` of `owner` with the name `name`.
async fn create_folder_answer(owner: &Owner, name: &str) -> Answer {
    let body = serde_json::json!({ "name": name }).to_string();
    by(owner, "POST", "/folders", &body).await
}

/// The id of a new folder `name` of `owner`; panics when the server refuses it.
async fn create_folder(owner: &Owner, name: &str) -> String {
    let answer = create_folder_answer(owner, name).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()["id"].as_str().expect("an id").to_owned()
}

/// `PUT /board/<board>/folder` of `owner` with the folder id `folder`.
async fn move_to(owner: &Owner, board: &str, folder: &str) -> Answer {
    let body = serde_json::json!({ "folder": folder }).to_string();
    by(owner, "PUT", &format!("/board/{board}/folder"), &body).await
}

/// Moves `board` of `owner` into `folder`; panics when the server refuses it.
async fn moved(owner: &Owner, board: &str, folder: &str) {
    let answer = move_to(owner, board, folder).await;
    assert_eq!(
        answer.status,
        204,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
}

/// The entry of board `name` in section `section` of a listing.
fn entry(list: &Value, section: &str, name: &str) -> Value {
    list[section]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == name))
        .unwrap_or_else(|| panic!("{name} under {section} in {list}"))
        .clone()
}

/// The folder of a listing named `name`, the only one of that name.
fn folder_named(list: &Value, name: &str) -> Value {
    let found: Vec<Value> = folders(list)
        .into_iter()
        .filter(|f| f["name"] == name)
        .collect();
    assert_eq!(found.len(), 1, "one folder {name} in {list}");
    found[0].clone()
}

/// `PUT /folders/<id>/name` of `owner` with the name `name`.
async fn rename_folder(owner: &Owner, id: &str, name: &str) -> Answer {
    let body = serde_json::json!({ "name": name }).to_string();
    by(owner, "PUT", &format!("/folders/{id}/name"), &body).await
}

/// `DELETE /folders/<id>` of `owner`.
async fn delete_folder(owner: &Owner, id: &str) -> Answer {
    by(owner, "DELETE", &format!("/folders/{id}"), "").await
}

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

/// A server signed in through a new fake provider with the whitelist `owners` and the `extra`
/// lines of configuration: the fake, the configuration and the address.
async fn server_with(owners: &[&str], extra: &str) -> (FakeProvider, Config, std::net::SocketAddr) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = Config::parse(&common::auth::signed_in_text(&fake, owners, extra))
        .expect("a signed-in configuration");
    let addr = start(config.clone()).await;
    (fake, config, addr)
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

mod an_owner_creates_renames_and_deletes_its_folders {
    use super::*;

    /// An owner creates, renames and deletes its folders › The server creates, renames and deletes a folder of the caller
    #[tokio::test]
    async fn the_server_creates_renames_and_deletes_a_folder_of_the_caller() {
        let (fake, config, addr) = server_with(&[A], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let created = create_folder_answer(&a, "  Clients  ").await;
        assert_eq!(created.status, 200);
        let id = created.json()["id"].as_str().expect("an id").to_owned();
        assert_eq!(id.len(), 22, "{id}");
        let list = documents(&a).await;
        assert_eq!(folder_named(&list, "Clients")["id"], id.as_str());
        assert_eq!(rename_folder(&a, &id, "Customers").await.status, 204);
        let list = documents(&a).await;
        assert_eq!(folder_named(&list, "Customers")["id"], id.as_str());
        assert_eq!(delete_folder(&a, &id).await.status, 204);
        let list = documents(&a).await;
        assert!(
            folders(&list).iter().all(|f| f["id"] != id.as_str()),
            "{list}"
        );
        assert_eq!(folders(&list).len(), 1, "{list}");
    }

    /// An owner creates, renames and deletes its folders › A blank or too long folder name is refused
    #[tokio::test]
    async fn a_blank_or_too_long_folder_name_is_refused() {
        let (fake, config, addr) = server_with(&[A], "max_title_chars = 10").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let clients = create_folder(&a, "Clients").await;
        assert_refused(
            &create_folder_answer(&a, "   ").await,
            400,
            "bad-folder-name",
        );
        assert_refused(
            &create_folder_answer(&a, "Workshops 2027").await,
            400,
            "bad-folder-name",
        );
        assert_refused(
            &rename_folder(&a, &clients, "").await,
            400,
            "bad-folder-name",
        );
        let list = documents(&a).await;
        assert_eq!(folders(&list).len(), 2, "{list}");
        assert_eq!(folder_named(&list, "Clients")["id"], clients.as_str());
    }
}

mod a_board_belongs_to_one_folder_of_its_creator {
    use super::*;

    /// A board belongs to one folder of its creator › The listing gives the folders and the folder of each board
    #[tokio::test]
    async fn the_listing_gives_the_folders_and_the_folder_of_each_board() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let config = common::auth::config_signed_in(&fake, &[A, B]);
        let addr = start(config.clone()).await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let clients = create_folder(&a, "Clients").await;
        for board in ["a", "b", "c"] {
            let _ = a.join(board).await;
        }
        moved(&a, "a", &clients).await;
        moved(&a, "c", &clients).await;
        assert_eq!(a.add_owner("c", B).await.status, 200);
        let list = documents(&a).await;
        let mine = folders(&list);
        assert_eq!(mine.len(), 2, "{list}");
        let default = default_folder(&list);
        assert_eq!(default["name"], "Ada", "{list}");
        let named = folder_named(&list, "Clients");
        assert_eq!(named["id"], clients.as_str(), "{list}");
        assert_eq!(named["default"], false, "{list}");
        assert_eq!(entry(&list, "mine", "a")["folder"], clients.as_str());
        assert_eq!(entry(&list, "mine", "c")["folder"], clients.as_str());
        assert_eq!(entry(&list, "mine", "b")["folder"], default["id"]);
        let list = documents(&b).await;
        let shared = entry(&list, "shared", "c");
        assert_eq!(shared["folder"]["id"], clients.as_str(), "{list}");
        assert_eq!(shared["folder"]["name"], "Clients", "{list}");
        assert_eq!(shared["folder"]["default"], false, "{list}");
        assert_eq!(shared["creator"], "Ada Lovelace", "{list}");
        assert!(
            folders(&list).iter().all(|f| f["id"] != clients.as_str()),
            "no folder of A among B's: {list}"
        );
        assert_eq!(folders(&list).len(), 1, "{list}");
    }

    /// A board belongs to one folder of its creator › Two folders with the same name stay two folders
    #[tokio::test]
    async fn two_folders_with_the_same_name_stay_two_folders() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let config = common::auth::config_signed_in(&fake, &[A]);
        let addr = start(config.clone()).await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let first = create_folder(&a, "Clients").await;
        let second = create_folder(&a, "Clients").await;
        assert_ne!(first, second);
        let _ = a.join("a").await;
        let _ = a.join("b").await;
        moved(&a, "a", &first).await;
        moved(&a, "b", &second).await;
        let list = documents(&a).await;
        let named: Vec<Value> = folders(&list)
            .into_iter()
            .filter(|f| f["name"] == "Clients")
            .collect();
        assert_eq!(named.len(), 2, "{list}");
        assert_eq!(entry(&list, "mine", "a")["folder"], first.as_str());
        assert_eq!(entry(&list, "mine", "b")["folder"], second.as_str());
    }
}

mod each_owner_has_a_default_folder_that_cannot_be_deleted {
    use super::*;

    /// Each owner has a default folder that cannot be deleted › The default folder takes the given name of the sign-in
    #[tokio::test]
    async fn the_default_folder_takes_the_given_name_of_the_sign_in() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let config = common::auth::config_signed_in(&fake, &[A]);
        let addr = start(config.clone()).await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let list = documents(&a).await;
        assert_eq!(folders(&list).len(), 1, "{list}");
        let folder = default_folder(&list);
        assert_eq!(folder["name"], "Ada", "{list}");
        assert_eq!(
            folder["id"].as_str().map(str::len),
            Some(22),
            "a drawn id: {list}"
        );
    }

    /// Each owner has a default folder that cannot be deleted › A later sign-in names a default folder still without a name
    #[tokio::test]
    async fn a_later_sign_in_names_a_default_folder_still_without_a_name() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let config = common::auth::config_signed_in(&fake, &[A]);
        let addr = start(config.clone()).await;
        let first = owner_named(addr, &fake, &config, A, "Ada Lovelace", "").await;
        let list = documents(&first).await;
        assert_eq!(default_folder(&list)["name"], Value::Null, "{list}");
        sign_out(&first).await;
        let second = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let list = documents(&second).await;
        assert_eq!(default_folder(&list)["name"], "Ada", "{list}");
        sign_out(&second).await;
        let third = owner_named(addr, &fake, &config, A, "Ada Lovelace", "").await;
        let list = documents(&third).await;
        assert_eq!(default_folder(&list)["name"], "Ada", "{list}");
        assert_eq!(folders(&list).len(), 1, "{list}");
    }

    /// Each owner has a default folder that cannot be deleted › The default folder is neither renamed nor deleted
    #[tokio::test]
    async fn the_default_folder_is_neither_renamed_nor_deleted() {
        let (fake, config, addr) = server_with(&[A], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let _ = a.join("a").await;
        let default = default_folder(&documents(&a).await)["id"]
            .as_str()
            .expect("an id")
            .to_owned();
        assert_refused(
            &rename_folder(&a, &default, "Workshops").await,
            400,
            "default-folder",
        );
        assert_refused(&delete_folder(&a, &default).await, 400, "default-folder");
        let list = documents(&a).await;
        let folder = default_folder(&list);
        assert_eq!(folder["name"], "Ada", "{list}");
        assert_eq!(folder["id"], default.as_str(), "{list}");
        assert_eq!(entry(&list, "mine", "a")["folder"], default.as_str());
    }
}

mod existing_boards_are_in_their_creators_default_folder_after_the_migration {
    use super::*;

    /// The ids of the owners of `board` in the order of its list, read by `owner`.
    async fn owner_ids(owner: &Owner, board: &str) -> Vec<i64> {
        let answer = owner.read_owners(board).await;
        assert_eq!(
            answer.status,
            200,
            "{}",
            String::from_utf8_lossy(&answer.body)
        );
        answer.json()["owners"]
            .as_array()
            .expect("owners")
            .iter()
            .map(|o| o["id"].as_i64().expect("an id"))
            .collect()
    }

    /// Existing boards are in their creator's default folder after the migration › The boards of an older database land in the default folders
    #[tokio::test]
    async fn the_boards_of_an_older_database_land_in_the_default_folders() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let config = common::auth::config_signed_in(&fake, &[A, B, C]);
        common::auth::version_9_database(&config.data_dir, &[A, B, C]);
        let addr = start(config.clone()).await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "").await;
        let list = documents(&a).await;
        let a_default = default_folder(&list)["id"]
            .as_str()
            .expect("an id")
            .to_owned();
        for board in ["a", "s", "old"] {
            assert_eq!(
                entry(&list, "mine", board)["folder"],
                a_default.as_str(),
                "{board}: {list}"
            );
        }
        assert_eq!(entry(&list, "trash", "t")["title"], "Trashed", "{list}");
        assert_eq!(entry(&list, "mine", "a")["title"], "Alpha", "{list}");
        assert_eq!(entry(&list, "mine", "a")["updated"], 1_000_000, "{list}");
        assert_eq!(entry(&list, "mine", "old")["title"], "Old", "{list}");
        let list = documents(&b).await;
        let b_default = default_folder(&list)["id"]
            .as_str()
            .expect("an id")
            .to_owned();
        let shared = entry(&list, "shared", "s");
        assert_eq!(shared["folder"]["id"], a_default.as_str(), "{list}");
        assert_eq!(shared["updated"], 2_000_000, "{list}");
        let rest = entry(&list, "mine", "r");
        assert_eq!(rest["folder"], b_default.as_str(), "{list}");
        assert_eq!(rest["title"], "Rest", "{list}");
        assert_eq!(rest["updated"], 3_000_000, "{list}");
        assert_eq!(owner_ids(&a, "s").await, vec![1, 2]);
        assert_eq!(owner_ids(&b, "r").await, vec![2, 3]);
    }
}

mod the_folders_of_an_owner_are_capped_by_the_configuration {
    use super::*;

    /// The folders of an owner are capped by the configuration › A folder beyond the cap is refused
    #[tokio::test]
    async fn a_folder_beyond_the_cap_is_refused() {
        let (fake, config, addr) = server_with(&[A], "max_folders_per_owner = 2").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let _clients = create_folder(&a, "Clients").await;
        assert_refused(
            &create_folder_answer(&a, "More").await,
            400,
            "too-many-folders",
        );
        assert_eq!(folders(&documents(&a).await).len(), 2);
    }
}

mod only_the_creator_manages_its_folders_and_moves_its_boards {
    use super::*;

    const EVIL: &str = "http://evil.example";

    /// A refused variant of a request: the address suffix, the headers and the body.
    type Variant = (String, Vec<(String, String)>, String);

    /// Each folder route once with the headers `headers` and the address suffix `query`, the body
    /// `body` for the routes that take one: the four answers.
    async fn every_route(
        addr: std::net::SocketAddr,
        folder: &str,
        board: &str,
        query: &str,
        headers: &[(String, String)],
        body: &str,
    ) -> Vec<Answer> {
        let headers: Vec<(&str, &str)> = headers
            .iter()
            .map(|(n, v)| (n.as_str(), v.as_str()))
            .collect();
        let mut answers = Vec::new();
        for (method, path) in [
            ("POST", "/folders".to_owned()),
            ("PUT", format!("/folders/{folder}/name")),
            ("DELETE", format!("/folders/{folder}")),
            ("PUT", format!("/board/{board}/folder")),
        ] {
            let sent = if method == "DELETE" { "" } else { body };
            answers.push(
                http(
                    addr,
                    method,
                    &format!("{path}{query}"),
                    &headers,
                    sent.as_bytes(),
                )
                .await,
            );
        }
        answers
    }

    /// Only the creator manages its folders and moves its boards › The folder routes need the session, its token and the server's origin
    #[tokio::test]
    async fn the_folder_routes_need_the_session_its_token_and_the_servers_origin() {
        let (fake, config, addr) = server_with(&[A], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let clients = create_folder(&a, "Clients").await;
        let _ = a.join("a").await;
        let token = a.token("a", "guest", &["page-0"]).await;
        let json = serde_json::json!({ "name": "Taken", "folder": clients }).to_string();
        let plain = vec![("Content-Type".to_owned(), "application/json".to_owned())];
        let variants: Vec<Variant> = vec![
            (String::new(), plain.clone(), json.clone()),
            (String::new(), plain.clone(), "not json".to_owned()),
            (format!("?link={token}"), plain, json.clone()),
            (
                String::new(),
                a.headers_with(false, &a.origin),
                json.clone(),
            ),
            (String::new(), a.headers_with(true, EVIL), json.clone()),
        ];
        for (query, headers, body) in variants {
            for answer in every_route(addr, &clients, "a", &query, &headers, &body).await {
                assert_refused(&answer, 403, "forbidden");
            }
        }
        let list = documents(&a).await;
        assert_eq!(folders(&list).len(), 2, "{list}");
        assert_eq!(folder_named(&list, "Clients")["id"], clients.as_str());
        assert_eq!(default_folder(&list)["name"], "Ada", "{list}");
        assert_eq!(
            entry(&list, "mine", "a")["folder"],
            default_folder(&list)["id"]
        );
    }

    /// Only the creator manages its folders and moves its boards › Another owner's folder is not reached
    #[tokio::test]
    async fn another_owners_folder_is_not_reached() {
        let (fake, config, addr) = server_with(&[A, C], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let c = owner_named(addr, &fake, &config, C, "Cleo Example", "Cleo").await;
        let clients = create_folder(&a, "Clients").await;
        let _ = a.join("a").await;
        moved(&a, "a", &clients).await;
        let _ = c.join("c").await;
        let unknown = "AAAAAAAAAAAAAAAAAAAAAA";
        let mut bodies = Vec::new();
        for folder in [clients.as_str(), unknown] {
            for answer in [
                rename_folder(&c, folder, "Mine").await,
                delete_folder(&c, folder).await,
                move_to(&c, "c", folder).await,
            ] {
                assert_refused(&answer, 404, "not-found");
                bodies.push(answer.body.clone());
            }
        }
        assert_eq!(bodies[0..3], bodies[3..6], "the same answers");
        let list = documents(&a).await;
        assert_eq!(folder_named(&list, "Clients")["id"], clients.as_str());
        assert_eq!(entry(&list, "mine", "a")["folder"], clients.as_str());
        let list = documents(&c).await;
        assert_eq!(
            entry(&list, "mine", "c")["folder"],
            default_folder(&list)["id"]
        );
    }

    /// Only the creator manages its folders and moves its boards › A co-owner does not move the creator's board
    #[tokio::test]
    async fn a_co_owner_does_not_move_the_creators_board() {
        let (fake, config, addr) = server_with(&[A, B], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let _ = a.join("s").await;
        assert_eq!(a.add_owner("s", B).await.status, 200);
        let mine = create_folder(&b, "Mine").await;
        let a_default = default_folder(&documents(&a).await)["id"]
            .as_str()
            .expect("an id")
            .to_owned();
        assert_refused(&move_to(&b, "s", &mine).await, 403, "forbidden");
        assert_refused(&move_to(&b, "s", &a_default).await, 403, "forbidden");
        let list = documents(&a).await;
        assert_eq!(entry(&list, "mine", "s")["folder"], a_default.as_str());
    }

    /// Only the creator manages its folders and moves its boards › A board in the trash is not moved
    #[tokio::test]
    async fn a_board_in_the_trash_is_not_moved() {
        let (fake, config, addr) = server_with(&[A], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let clients = create_folder(&a, "Clients").await;
        let (socket, _) = a.join("t").await;
        drop(socket);
        assert_eq!(by(&a, "DELETE", "/board/t", "").await.status, 204);
        assert_refused(&move_to(&a, "t", &clients).await, 400, "in-trash");
        assert_eq!(by(&a, "POST", "/board/t/restore", "").await.status, 204);
        let list = documents(&a).await;
        assert_eq!(
            entry(&list, "mine", "t")["folder"],
            default_folder(&list)["id"]
        );
    }
    /// Only the creator manages its folders and moves its boards › The logs of folders hold no folder name
    #[tokio::test]
    async fn the_logs_of_folders_hold_no_folder_name() {
        let fake = board_oidc_fake::start().await.expect("the fake provider");
        // Four accounts made before A, so that A's id is not a small count of the lines.
        let mut whitelist = vec!["o1@example.test", "o2@example.test", "o3@example.test", B];
        whitelist.push(A);
        let text = common::auth::signed_in_text(&fake, &whitelist, "");
        let config = Config::parse(&text).expect("a configuration");
        let server = common::process::Process::start(&text);
        for email in &whitelist[..4] {
            common::auth::sign_in(server.addr, &fake, email, "google").await;
        }
        let a = owner_named(server.addr, &fake, &config, A, "Ada Lovelace", "Augusta").await;
        let id = common::auth::count(&config, "SELECT MAX(id) FROM owners");
        assert!(id > 4, "A's id {id}");
        let _ = a.join("a").await;
        let folder = create_folder(&a, "Secret clients").await;
        assert_eq!(
            rename_folder(&a, &folder, "Hidden clients").await.status,
            204
        );
        moved(&a, "a", &folder).await;
        assert_eq!(delete_folder(&a, &folder).await.status, 204);
        for event in [
            "folder-created",
            "folder-renamed",
            "board-moved",
            "folder-deleted",
        ] {
            assert!(
                !server.wait_events(event).await.is_empty(),
                "no {event} in {:?}",
                server.lines()
            );
        }
        for line in server.lines() {
            for word in ["Secret clients", "Hidden clients", "Lovelace", "Augusta"] {
                assert!(!line.contains(word), "{word} in {line}");
            }
            let value: Value = serde_json::from_str(&line).expect("a JSON line");
            assert!(!names_id(&value, id), "A's id {id} in {line}");
        }
    }
}

mod moving_a_board_changes_only_its_folder {
    use super::*;

    /// Moving a board changes only its folder › The server moves a board of the caller
    #[tokio::test]
    async fn the_server_moves_a_board_of_the_caller() {
        let (fake, config, addr) = server_with(&[A, B], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let clients = create_folder(&a, "Clients").await;
        let (mut socket_a, _) = a.join("s").await;
        apply(&mut socket_a, vec![put("p1", 10.0)]).await;
        assert_eq!(a.add_owner("s", B).await.status, 200);
        let titled = by(&a, "PUT", "/board/s/title", r#"{"title":"Plan"}"#).await;
        assert_eq!(titled.status, 200);
        let _token = a.token("s", "guest", &["page-0"]).await;
        assert_eq!(by(&a, "POST", "/board/s/versions", "").await.status, 201);
        let (mut socket_b, _) = b.join("s").await;
        let _ = frames_of_any(&mut socket_b).await;
        let owners = a.read_owners("s").await.json();
        let links = a.read_links("s").await.json();
        let versions = by(&a, "GET", "/board/s/versions", "").await.json();
        let before = entry(&documents(&a).await, "mine", "s");
        assert_eq!(move_to(&a, "s", &clients).await.status, 204);
        let after = entry(&documents(&a).await, "mine", "s");
        assert_eq!(after["folder"], clients.as_str());
        assert_eq!(after["title"], "Plan");
        assert_eq!(after["updated"], before["updated"]);
        assert!(silent(&mut socket_b).await, "B receives no change");
        assert_eq!(a.read_owners("s").await.json(), owners);
        assert_eq!(a.read_links("s").await.json(), links);
        assert_eq!(
            by(&a, "GET", "/board/s/versions", "").await.json(),
            versions
        );
        let welcome = b.join("s").await.1;
        assert_eq!(document_of(&welcome).shapes.len(), 1, "the Post-it is kept");
    }
}

mod new_imported_and_duplicated_boards_start_in_the_callers_default_folder {
    use super::*;

    /// The name of the board an answer gives.
    fn name_of(answer: &Answer) -> String {
        assert_eq!(
            answer.status,
            200,
            "{}",
            String::from_utf8_lossy(&answer.body)
        );
        answer.json()["name"].as_str().expect("a name").to_owned()
    }

    /// New, imported and duplicated boards start in the caller's default folder › Every new board of the caller starts in its default folder
    #[tokio::test]
    async fn every_new_board_of_the_caller_starts_in_its_default_folder() {
        let (fake, config, addr) = server_with(&[A, B], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let clients = create_folder(&a, "Clients").await;
        let _ = a.join("a").await;
        moved(&a, "a", &clients).await;
        let kept = create_folder(&b, "Kept").await;
        let _ = b.join("b").await;
        moved(&b, "b", &kept).await;
        assert_eq!(b.add_owner("b", A).await.status, 200);
        let created = name_of(&by(&a, "POST", "/documents", "").await);
        let _ = a.join("fresh").await;
        let mut doc = board_model::Document::default();
        doc.meta.title = Some("Imported".to_owned());
        let file = board_file::encode(
            &doc,
            &Default::default(),
            "2026-01-01T00:00:00Z",
            "0.0.0-test",
        )
        .expect("an encoded file");
        let headers: Vec<(String, String)> = a
            .headers_with(true, &a.origin)
            .into_iter()
            .filter(|(n, _)| n != "Content-Type")
            .chain([(
                "Content-Type".to_owned(),
                "application/octet-stream".to_owned(),
            )])
            .collect();
        let headers: Vec<(&str, &str)> = headers
            .iter()
            .map(|(n, v)| (n.as_str(), v.as_str()))
            .collect();
        let imported = name_of(&http(addr, "POST", "/documents/import", &headers, &file).await);
        let copy_a = name_of(&by(&a, "POST", "/board/a/duplicate", r#"{"title":"Copy a"}"#).await);
        let copy_b = name_of(&by(&a, "POST", "/board/b/duplicate", r#"{"title":"Copy b"}"#).await);
        let list = documents(&a).await;
        let default = default_folder(&list)["id"].clone();
        for board in [
            created.as_str(),
            "fresh",
            imported.as_str(),
            copy_a.as_str(),
            copy_b.as_str(),
        ] {
            assert_eq!(
                entry(&list, "mine", board)["folder"],
                default,
                "{board}: {list}"
            );
        }
        assert_eq!(entry(&list, "mine", "a")["folder"], clients.as_str());
    }
}

mod deleting_a_folder_returns_its_boards_to_the_default_folder {
    use super::*;

    /// Deleting a folder returns its boards to the default folder › The server returns the boards of a deleted folder to the default folder
    #[tokio::test]
    async fn the_server_returns_the_boards_of_a_deleted_folder_to_the_default_folder() {
        let (fake, config, addr) = server_with(&[A, B], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let clients = create_folder(&a, "Clients").await;
        for board in ["a", "s", "t"] {
            let (socket, _) = a.join(board).await;
            drop(socket);
            moved(&a, board, &clients).await;
        }
        assert_eq!(a.add_owner("s", B).await.status, 200);
        assert_eq!(by(&a, "DELETE", "/board/t", "").await.status, 204);
        assert_eq!(delete_folder(&a, &clients).await.status, 204);
        assert_eq!(by(&a, "POST", "/board/t/restore", "").await.status, 204);
        let list = documents(&a).await;
        let default = default_folder(&list)["id"].clone();
        for board in ["a", "s", "t"] {
            assert_eq!(
                entry(&list, "mine", board)["folder"],
                default,
                "{board}: {list}"
            );
        }
        let list = documents(&b).await;
        assert_eq!(entry(&list, "shared", "s")["folder"]["id"], default);
        assert_eq!(
            common::auth::count(
                &config,
                &format!("SELECT COUNT(*) FROM board_folders WHERE folder = '{clients}'")
            ),
            0,
            "no placement names the deleted folder, the trashed board's included"
        );
    }
}

mod sharing_a_board_neither_copies_nor_moves_it {
    use super::*;

    /// Sharing a board neither copies nor moves it › Adding a co-owner keeps the board in the creator's folder
    #[tokio::test]
    async fn adding_a_co_owner_keeps_the_board_in_the_creators_folder() {
        let (fake, config, addr) = server_with(&[A, B], "").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let b = owner_named(addr, &fake, &config, B, "Bea Example", "Bea").await;
        let clients = create_folder(&a, "Clients").await;
        let _ = a.join("s").await;
        moved(&a, "s", &clients).await;
        assert_eq!(a.add_owner("s", B).await.status, 200);
        assert_eq!(
            common::auth::count(
                &config,
                "SELECT COUNT(DISTINCT document) FROM document_owners"
            ),
            1,
            "one board"
        );
        let list = documents(&a).await;
        assert_eq!(entry(&list, "mine", "s")["folder"], clients.as_str());
        let list = documents(&b).await;
        let shared = entry(&list, "shared", "s");
        assert_eq!(shared["folder"]["id"], clients.as_str(), "{list}");
        assert_eq!(shared["folder"]["name"], "Clients", "{list}");
        assert_eq!(list["mine"], serde_json::json!([]), "{list}");
    }
}

mod the_trash_keeps_the_folder_of_a_board {
    use super::*;

    /// The trash keeps the folder of a board › The server forgets the folder of a board deleted for good
    #[tokio::test]
    async fn the_server_forgets_the_folder_of_a_board_deleted_for_good() {
        let (fake, config, addr) =
            server_with(&[A], "trash_seconds = 1\nmedia_gc_seconds = 1").await;
        let a = owner_named(addr, &fake, &config, A, "Ada Lovelace", "Ada").await;
        let clients = create_folder(&a, "Clients").await;
        for board in ["a", "b"] {
            let (socket, _) = a.join(board).await;
            drop(socket);
            moved(&a, board, &clients).await;
            assert_eq!(
                by(&a, "DELETE", &format!("/board/{board}"), "")
                    .await
                    .status,
                204
            );
        }
        assert_eq!(by(&a, "DELETE", "/board/a/forever", "").await.status, 204);
        tokio::time::sleep(std::time::Duration::from_secs(3)).await;
        assert_eq!(
            common::auth::count(
                &config,
                "SELECT COUNT(*) FROM documents WHERE name IN ('a', 'b')"
            ),
            0,
            "both boards are removed"
        );
        assert_eq!(
            common::auth::count(
                &config,
                "SELECT COUNT(*) FROM board_folders WHERE document IN ('a', 'b')"
            ),
            0,
            "no placement names a nor b"
        );
        let list = documents(&a).await;
        assert_eq!(folder_named(&list, "Clients")["id"], clients.as_str());
    }
}

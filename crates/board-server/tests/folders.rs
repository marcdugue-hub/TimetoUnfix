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
}

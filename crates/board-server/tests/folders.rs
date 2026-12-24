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

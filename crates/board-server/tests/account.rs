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

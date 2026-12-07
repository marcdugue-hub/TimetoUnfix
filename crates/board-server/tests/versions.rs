//! The versions of an online document on the server (change `document-versions`, design D1 to
//! D8). Each test names its requirement and scenario in its doc line.

mod common;

use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::{count, signed_in_text};
use common::links::Owner;
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const C: &str = "c@example.test";
const EVIL: &str = "http://evil.example";

/// A server signed in through a new fake provider with the whitelist `owners` (the first the
/// admin) and the configuration lines `extra`, and the first owner signed in.
async fn signed_in_with(owners: &[&str], extra: &str) -> (FakeProvider, Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = Config::parse(&signed_in_text(&fake, owners, extra)).expect("a configuration");
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, owners[0]).await;
    (fake, config, owner)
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

/// `method` on `path` with `headers`.
async fn call(owner: &Owner, method: &str, path: &str, headers: &[(String, String)]) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(owner.addr, method, path, &headers, b"").await
}

/// `method` on `path` by `owner` with its session, its token and the server's origin.
async fn by(owner: &Owner, method: &str, path: &str) -> Answer {
    call(owner, method, path, &owner.headers_with(true, &owner.origin)).await
}

/// `GET /board/<board>/versions` by `owner`.
async fn versions(owner: &Owner, board: &str) -> Answer {
    by(owner, "GET", &format!("/board/{board}/versions")).await
}

/// An owner lists the versions of a board › The versions are refused outside the owners
#[tokio::test]
async fn an_owner_lists_the_versions_of_a_board_the_versions_are_refused_outside_the_owners() {
    let (fake, config, a) = signed_in_with(&[A, C], "").await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let (_socket, _) = a.join("a").await;
    let guest = a.token("a", "guest", &["page-0"]).await;
    let reader = a.token("a", "reader", &["page-0"]).await;
    let (socket_t, _) = a.join("t").await;
    drop(socket_t);
    assert_eq!(by(&a, "DELETE", "/board/t").await.status, 204);
    let path = "/board/a/versions";
    assert_refused(&http(a.addr, "GET", path, &[], b"").await, 403, "forbidden");
    let with_guest = http(a.addr, "GET", &format!("{path}?link={guest}"), &[], b"").await;
    assert_refused(&with_guest, 403, "forbidden");
    let with_reader = http(a.addr, "GET", &format!("{path}?link={reader}"), &[], b"").await;
    assert_refused(&with_reader, 403, "forbidden");
    let without_token = call(&a, "GET", path, &a.headers_with(false, &a.origin)).await;
    assert_refused(&without_token, 403, "forbidden");
    assert_refused(&versions(&c, "a").await, 403, "forbidden");
    assert_refused(&versions(&a, "t").await, 400, "in-trash");
}

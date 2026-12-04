//! The owners of a board edited by its owners (change `co-owners`, design D1 to D4). Each test
//! names its requirement and scenario in its doc line.

mod common;

use common::auth::{
    config_signed_in, count, data_files, holds, signed_in_text, version_2_database,
};
use common::links::{Owner, add_owner, signed_in};
use common::process::Process;
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const OUTSIDE: &str = "zed@example.test";

/// The owner entries of an answer of the owner routes.
fn owners_of(answer: &Answer) -> Vec<Value> {
    answer.json()["owners"]
        .as_array()
        .unwrap_or_else(|| {
            panic!(
                "a list of owners, got {} {}",
                answer.status,
                String::from_utf8_lossy(&answer.body)
            )
        })
        .clone()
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

/// The number of owners in the list of `board`, read in the database.
fn listed(config: &board_server::Config, board: &str) -> i64 {
    count(
        config,
        &format!("SELECT COUNT(*) FROM document_owners WHERE document = '{board}'"),
    )
}

/// The number of distinct owners in the list of `board`.
fn distinct(config: &board_server::Config, board: &str) -> i64 {
    count(
        config,
        &format!("SELECT COUNT(DISTINCT owner_id) FROM document_owners WHERE document = '{board}'"),
    )
}

/// An owner adds a co-owner by e-mail › An owner adds a whitelisted address
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_an_owner_adds_a_whitelisted_address() {
    let (fake, config, a) = signed_in(&[A, B]).await;
    let (_a, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let answer = a.add_owner("a", B).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    let owners = owners_of(&answer);
    assert_eq!(owners.len(), 2, "{owners:?}");
    assert_eq!(owners[0]["name"], "Owner", "{owners:?}");
    assert_eq!(owners[0]["you"], true, "{owners:?}");
    assert_eq!(owners[0]["creator"], true, "{owners:?}");
    assert!(owners[1]["name"].is_null(), "{owners:?}");
    assert_eq!(owners[1]["you"], false, "{owners:?}");
    assert_eq!(owners[1]["creator"], false, "{owners:?}");
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let (_b, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// An owner adds a co-owner by e-mail › An address outside the whitelist is refused
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_an_address_outside_the_whitelist_is_refused() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (_a, _) = a.join("a").await;
    assert_refused(&a.add_owner("a", OUTSIDE).await, 400, "not-whitelisted");
    assert_eq!(listed(&config, "a"), 1, "A alone in the list of a");
}

/// An owner adds a co-owner by e-mail › Adding an owner twice keeps one entry
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_adding_an_owner_twice_keeps_one_entry() {
    let (_fake, config, a) = signed_in(&[A, B]).await;
    let (_a, _) = a.join("a").await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let again = a.add_owner("a", "  B@EXAMPLE.TEST  ").await;
    assert_eq!(
        again.status,
        200,
        "{}",
        String::from_utf8_lossy(&again.body)
    );
    assert_eq!(owners_of(&again).len(), 2);
    assert_eq!(listed(&config, "a"), 2, "A and B in the list of a");
    assert_eq!(distinct(&config, "a"), 2, "A and B once each");
}

/// An owner adds a co-owner by e-mail › Only an owner of the board changes its owners
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_only_an_owner_of_the_board_changes_its_owners() {
    let (fake, config, a) = signed_in(&[A, B]).await;
    let (_a, _) = a.join("a").await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    assert_refused(&b.add_owner("a", B).await, 403, "forbidden");
    let without_token = a.headers_with(false, &a.origin);
    assert_refused(
        &add_owner(a.addr, "a", B, &without_token).await,
        403,
        "forbidden",
    );
    let other_origin = a.headers_with(true, "http://evil.example");
    assert_refused(
        &add_owner(a.addr, "a", B, &other_origin).await,
        403,
        "forbidden",
    );
    // B cannot read the list either, and the list is A's alone.
    assert_refused(&b.read_owners("a").await, 403, "forbidden");
    assert_eq!(listed(&config, "a"), 1, "A alone in the list of a");
    assert_eq!(owners_of(&a.read_owners("a").await).len(), 1);
}

/// An owner adds a co-owner by e-mail › The address of a co-owner is neither stored nor logged
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_the_address_of_a_co_owner_is_neither_stored_nor_logged()
{
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = signed_in_text(&fake, &[A, B], "snapshot_seconds = 1");
    let config = board_server::Config::parse(&text).expect("a configuration");
    let mut server = Process::start(&text);
    let a = Owner::sign_in(server.addr, &fake, &config, A).await;
    let (socket, _) = a.join("a").await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    assert_refused(&a.add_owner("a", OUTSIDE).await, 400, "not-whitelisted");
    drop(socket);
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    let added = server.wait_events("owner-added").await;
    server.stop();
    assert_eq!(
        added.len(),
        1,
        "one owner-added event: {:?}",
        server.lines()
    );
    for (path, bytes) in data_files(&config) {
        assert!(!holds(&bytes, B), "{path} holds the address of B");
        assert!(!holds(&bytes, OUTSIDE), "{path} holds the refused address");
    }
    for line in server.lines() {
        assert!(
            !line.contains(B) && !line.contains(OUTSIDE),
            "a log line holds an address: {line}"
        );
    }
}

/// An owner adds a co-owner by e-mail › A board made before sign-in keeps the admin
#[tokio::test]
async fn an_owner_adds_a_co_owner_by_e_mail_a_board_made_before_sign_in_keeps_the_admin() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = config_signed_in(&fake, &[A, B]);
    version_2_database(&config.data_dir, "old");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let answer = a.add_owner("old", B).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let owners = owners_of(&answer);
    assert_eq!(owners.len(), 2, "{owners:?}");
    assert_eq!(owners[0]["you"], true, "A first: {owners:?}");
    assert_eq!(owners[1]["you"], false, "B second: {owners:?}");
    let (_a, welcome) = a.join("old").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (_b, welcome) = b.join("old").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// A board has a list of owners › An owner added before its first sign-in takes the provider's name
#[tokio::test]
async fn a_board_has_a_list_of_owners_an_owner_added_before_its_first_sign_in_takes_the_providers_name()
 {
    use board_oidc_fake::Identity;
    use common::auth::{session_of, sign_in_as};
    let (fake, _config, a) = signed_in(&[A, B]).await;
    let (_a, _) = a.join("a").await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let identity = Identity {
        name: "Bea Example".to_owned(),
        ..Identity::of(B)
    };
    let cookie = sign_in_as(a.addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let session = session_of(a.addr, &cookie).await;
    assert_eq!(session["name"], "Bea Example", "{session}");
    let owners = owners_of(&a.read_owners("a").await);
    assert_eq!(owners[1]["name"], "Bea Example", "{owners:?}");
}

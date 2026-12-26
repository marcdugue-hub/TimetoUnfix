//! The owners of a board edited by its owners (change `co-owners`, design D1 to D4). Each test
//! names its requirement and scenario in its doc line.

mod common;

use common::auth::{
    config_signed_in, count, data_files, holds, signed_in_text, version_2_database,
};
use common::links::{Owner, add_owner, remove_owner, signed_in};
use common::process::Process;
use common::*;
use serde_json::Value;

const A: &str = "a@example.test";
const B: &str = "b@example.test";
const C: &str = "c@example.test";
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

/// The account id of the owner that reads `answer` (its `you` entry).
fn own_id(answer: &Answer) -> i64 {
    owners_of(answer)
        .iter()
        .find(|o| o["you"] == true)
        .and_then(|o| o["id"].as_i64())
        .expect("the caller in the list")
}

/// A signed-in on its board "a" with B added and signed in: the fake, the configuration, A, B,
/// and A's socket on "a".
async fn a_and_b(
    owners: &[&str],
) -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    Owner,
    Owner,
    Socket,
) {
    let (fake, config, a) = signed_in(owners).await;
    let (socket, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    (fake, config, a, b, socket)
}

/// An owner removes an owner › A co-owner removes the creator
#[tokio::test]
async fn an_owner_removes_an_owner_a_co_owner_removes_the_creator() {
    let (_fake, _config, a, b, socket) = a_and_b(&[A, B]).await;
    drop(socket);
    let a_id = own_id(&a.read_owners("a").await);
    let answer = b.remove_owner("a", a_id).await;
    assert_eq!(
        answer.status,
        200,
        "{}",
        String::from_utf8_lossy(&answer.body)
    );
    let owners = owners_of(&answer);
    assert_eq!(owners.len(), 1, "{owners:?}");
    assert_eq!(owners[0]["you"], true, "B alone: {owners:?}");
    assert_refused(&a.read_links("a").await, 403, "forbidden");
    let (mut again, first) = a.join("a").await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "not-owner" })
    );
    assert!(closed(&mut again).await, "the connection stays open");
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

/// The entry of board `name` in section `section` of a listing of `GET /documents`.
fn listed_in<'a>(list: &'a Value, section: &str, name: &str) -> &'a Value {
    list[section]
        .as_array()
        .and_then(|boards| boards.iter().find(|b| b["name"] == name))
        .unwrap_or_else(|| panic!("{name} under {section} in {list}"))
}

/// The id of the default folder of a listing of `GET /documents`.
fn default_folder_id(list: &Value) -> Value {
    list["folders"]
        .as_array()
        .and_then(|folders| folders.iter().find(|f| f["default"] == true))
        .unwrap_or_else(|| panic!("a default folder in {list}"))["id"]
        .clone()
}

/// An owner removes an owner › Removing the creator gives the board to the next owner
#[tokio::test]
async fn an_owner_removes_an_owner_removing_the_creator_gives_the_board_to_the_next_owner() {
    let (fake, config, a) = signed_in(&[A, B, C]).await;
    let b = Owner::sign_in(a.addr, &fake, &config, B).await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let (socket, _) = a.join("a").await;
    drop(socket);
    let created = by(&a, "POST", "/folders", r#"{"name":"Clients"}"#).await;
    assert_eq!(created.status, 200);
    let clients = created.json()["id"].as_str().expect("an id").to_owned();
    let into = serde_json::json!({ "folder": clients }).to_string();
    assert_eq!(by(&a, "PUT", "/board/a/folder", &into).await.status, 204);
    assert_eq!(a.add_owner("a", B).await.status, 200);
    assert_eq!(a.add_owner("a", C).await.status, 200);
    let a_id = own_id(&a.read_owners("a").await);
    assert_eq!(b.remove_owner("a", a_id).await.status, 200);
    let owners = owners_of(&b.read_owners("a").await);
    let ids: Vec<i64> = owners.iter().filter_map(|o| o["id"].as_i64()).collect();
    assert_eq!(
        ids,
        vec![
            own_id(&b.read_owners("a").await),
            own_id(&c.read_owners("a").await)
        ],
        "B then C: {owners:?}"
    );
    let list = by(&b, "GET", "/documents", "").await.json();
    let b_default = default_folder_id(&list);
    assert_eq!(listed_in(&list, "mine", "a")["folder"], b_default, "{list}");
    let list = by(&c, "GET", "/documents", "").await.json();
    assert_eq!(
        listed_in(&list, "shared", "a")["folder"]["id"],
        b_default,
        "{list}"
    );
}

/// An owner removes an owner › The last owner cannot be removed
#[tokio::test]
async fn an_owner_removes_an_owner_the_last_owner_cannot_be_removed() {
    let (_fake, _config, a) = signed_in(&[A]).await;
    let (socket, _) = a.join("a").await;
    drop(socket);
    let a_id = own_id(&a.read_owners("a").await);
    assert_refused(&a.remove_owner("a", a_id).await, 400, "last-owner");
    let (_again, welcome) = a.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// An owner removes an owner › An account outside the list cannot be removed
#[tokio::test]
async fn an_owner_removes_an_owner_an_account_outside_the_list_cannot_be_removed() {
    let (_fake, config, a) = signed_in(&[A]).await;
    let (_socket, _) = a.join("a").await;
    let a_id = own_id(&a.read_owners("a").await);
    assert_refused(&a.remove_owner("a", a_id + 1000).await, 404, "no-owner");
    assert_eq!(listed(&config, "a"), 1, "A alone in the list of a");
}

/// An owner removes an owner › Only an owner of the board removes its owners
#[tokio::test]
async fn an_owner_removes_an_owner_only_an_owner_of_the_board_removes_its_owners() {
    let (fake, config, a, _b, _socket) = a_and_b(&[A, B, C]).await;
    let c = Owner::sign_in(a.addr, &fake, &config, C).await;
    let b_id = owners_of(&a.read_owners("a").await)[1]["id"]
        .as_i64()
        .expect("the id of B");
    assert_refused(&c.remove_owner("a", b_id).await, 403, "forbidden");
    let without_token = a.headers_with(false, &a.origin);
    assert_refused(
        &remove_owner(a.addr, "a", b_id, &without_token).await,
        403,
        "forbidden",
    );
    let other_origin = a.headers_with(true, "http://evil.example");
    assert_refused(
        &remove_owner(a.addr, "a", b_id, &other_origin).await,
        403,
        "forbidden",
    );
    assert_eq!(listed(&config, "a"), 2, "A and B in the list of a");
}

/// An owner removes an owner › Two owners who remove each other at once leave one owner
#[tokio::test]
async fn an_owner_removes_an_owner_two_owners_who_remove_each_other_at_once_leave_one_owner() {
    let (_fake, config, a, b, _socket) = a_and_b(&[A, B]).await;
    let a_id = own_id(&a.read_owners("a").await);
    let b_id = own_id(&b.read_owners("a").await);
    let (first, second) = tokio::join!(a.remove_owner("a", b_id), b.remove_owner("a", a_id));
    let answers = [&first, &second];
    let removed = answers.iter().filter(|x| x.status == 200).count();
    assert_eq!(
        removed, 1,
        "exactly one removal passes: {} {}",
        first.status, second.status
    );
    let refused = answers
        .iter()
        .find(|x| x.status != 200)
        .expect("one refused");
    assert!(
        matches!(
            (refused.status, code_of(refused).as_str()),
            (403, Some("forbidden")) | (400, Some("last-owner"))
        ),
        "{} {}",
        refused.status,
        String::from_utf8_lossy(&refused.body)
    );
    assert_eq!(listed(&config, "a"), 1, "one owner left in the list of a");
}

/// An owner removes an owner › A removed owner is closed
#[tokio::test]
async fn an_owner_removes_an_owner_a_removed_owner_is_closed() {
    let (_fake, _config, a, b, mut a_socket) = a_and_b(&[A, B]).await;
    let (mut b_socket, welcome) = b.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let key = key_of(&welcome);
    let b_id = own_id(&b.read_owners("a").await);
    assert_eq!(a.remove_owner("a", b_id).await.status, 200);
    // A stays connected: its patch is applied and comes back.
    apply(&mut a_socket, vec![put("s1", 0.0)]).await;
    assert_eq!(
        recv(&mut b_socket).await,
        serde_json::json!({ "t": "error", "code": "not-owner" })
    );
    assert!(closed(&mut b_socket).await, "the connection stays open");
    assert_refused(
        &upload(a.addr, "a", Some(&key), &png_of_size(300, 1)).await,
        403,
        "forbidden",
    );
}

/// Every owner has the same rights › A co-owner manages the links
#[tokio::test]
async fn every_owner_has_the_same_rights_a_co_owner_manages_the_links() {
    let (_fake, _config, a, b, _socket) = a_and_b(&[A, B]).await;
    let set = b.set_link("a", "guest", &["page-0"]).await;
    assert_eq!(set.status, 200, "{}", String::from_utf8_lossy(&set.body));
    let renewed = b.new_link("a", "guest").await;
    assert_eq!(
        renewed.status,
        200,
        "{}",
        String::from_utf8_lossy(&renewed.body)
    );
    let token = renewed.json()["token"].clone();
    assert_ne!(token, set.json()["token"], "a new token");
    let read = a.read_links("a").await;
    assert_eq!(read.status, 200);
    assert_eq!(read.json()["guest"]["token"], token);
}

/// A server signed in through `fake` whose whitelist is `entries` (address, quota in bytes,
/// admin), with `extra` configuration lines: the configuration.
fn with_quotas(
    fake: &board_oidc_fake::FakeProvider,
    entries: &[(&str, u64, bool)],
    extra: &str,
) -> board_server::Config {
    let mut text = signed_in_text(fake, &[], extra);
    for (email, quota, admin) in entries {
        text.push_str(&format!(
            "[[owners]]\nemail = {email:?}\nquota_bytes = {quota}\nadmin = {admin}\n"
        ));
    }
    board_server::Config::parse(&text).expect("a whitelist with quotas")
}

/// Every owner has the same rights › A co-owner's image counts against the creator
#[tokio::test]
async fn every_owner_has_the_same_rights_a_co_owners_image_counts_against_the_creator() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = with_quotas(&fake, &[(A, 1_000, true), (B, 10_000_000, false)], "");
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let (_a, _) = a.join("a").await;
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (_b, welcome) = b.join("a").await;
    assert_refused(
        &upload(addr, "a", Some(&key_of(&welcome)), &png_of_size(5_000, 1)).await,
        507,
        "quota-exceeded",
    );
}

/// Every owner has the same rights › A removed creator still carries the board's images
#[tokio::test]
async fn every_owner_has_the_same_rights_a_removed_creator_still_carries_the_boards_images() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = with_quotas(
        &fake,
        &[
            (C, 10_000_000, true),
            (B, 10_000_000, false),
            (A, 8_000, false),
        ],
        "snapshot_seconds = 3600",
    );
    let addr = start(config.clone()).await;
    let a = Owner::sign_in(addr, &fake, &config, A).await;
    let (a_socket, welcome) = a.join("a").await;
    assert_eq!(
        upload(addr, "a", Some(&key_of(&welcome)), &png_of_size(5_000, 1))
            .await
            .status,
        201
    );
    assert_eq!(a.add_owner("a", B).await.status, 200);
    let b = Owner::sign_in(addr, &fake, &config, B).await;
    let (_b, welcome) = b.join("a").await;
    drop(a_socket);
    let a_id = own_id(&a.read_owners("a").await);
    assert_eq!(b.remove_owner("a", a_id).await.status, 200);
    assert_refused(
        &upload(addr, "a", Some(&key_of(&welcome)), &png_of_size(5_000, 2)).await,
        507,
        "quota-exceeded",
    );
}

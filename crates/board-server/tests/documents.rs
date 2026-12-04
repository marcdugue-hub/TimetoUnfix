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

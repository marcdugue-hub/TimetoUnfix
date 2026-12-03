//! An owner join needs a signed-in owner, and a board has a list of owners (change `owner-auth`,
//! design D6). Each test names its requirement and scenario in its doc line.

mod common;

use common::process::Process;
use common::*;

/// The text of a configuration file on a free port and a fresh data directory, with `extra`.
fn file(extra: &str) -> String {
    format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\n{extra}\n",
        fresh_dir("data").display().to_string()
    )
}

/// An owner join needs a signed-in owner › A server that trusts addresses gives the owner role without a session
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_server_that_trusts_addresses_gives_the_owner_role_without_a_session()
 {
    let server = Process::start(&file("trust_address_roles = true"));
    let (_socket, welcome) = welcomed(server.addr, "a", "").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let trusted = server.wait_events("address-roles-trusted").await;
    assert!(
        trusted.iter().any(|line| line["level"] == "warn"),
        "the start logs no address-roles-trusted warning: {:?}",
        server.lines()
    );
}

/// A server with a provider and `trust_address_roles` left out, its data in `data`.
fn with_a_provider(data: &str) -> board_server::Config {
    board_server::Config::parse(&format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {data:?}\nsnapshot_seconds = 1\n\
         public_url = \"https://board.example.test\"\n\
         [providers.google]\nissuer = \"https://accounts.example.test\"\n\
         client_id = \"client\"\nclient_secret = \"secret\"\n"
    ))
    .expect("a server with a provider")
}

/// An owner join needs a signed-in owner › A join without a session is refused
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_join_without_a_session_is_refused() {
    let data = fresh_dir("data").display().to_string();
    let addr = start(with_a_provider(&data)).await;
    let mut socket = join_with(addr, "a", "").await;
    assert_eq!(
        recv(&mut socket).await,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
    assert!(closed(&mut socket).await, "the connection stays open");
    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
    assert_eq!(stored_documents(&data, "a"), 0, "the board was stored");
}

/// An owner join needs a signed-in owner › A guest still joins by the address
#[tokio::test]
async fn an_owner_join_needs_a_signed_in_owner_a_guest_still_joins_by_the_address() {
    let data = fresh_dir("data").display().to_string();
    let addr = start(with_a_provider(&data)).await;
    let (_socket, welcome) = welcomed(addr, "a", "role=guest").await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    let (_socket, welcome) = welcomed(addr, "a", "role=reader").await;
    assert_eq!(welcome["role"], "reader", "{welcome}");
}

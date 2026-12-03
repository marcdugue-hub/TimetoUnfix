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

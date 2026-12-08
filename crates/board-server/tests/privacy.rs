//! The facts of the privacy page (change `account-deletion-privacy`, design D2): a public route
//! built from the configuration only, which sets no cookie and writes no log line.

mod common;

use board_server::Config;
use common::process::Process;
use common::*;

/// The configuration text of a server on a free port with the `extra` lines.
fn text_with(extra: &str) -> String {
    format!(
        "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\n{extra}\n",
        fresh_dir("data").display().to_string()
    )
}

/// The server gives the facts of the privacy page from its configuration › The facts come from
/// the configuration
#[tokio::test]
async fn the_server_gives_the_facts_of_the_privacy_page_from_its_configuration_the_facts_come_from_the_configuration()
 {
    let server = Process::start(&text_with(
        "privacy_contact = \"privacy@example.test\"\nprivacy_country = \"ca\"\n\
         trash_seconds = 2592000\nversion_retention_seconds = 604800\nmedia_grace_seconds = 86400\n\
         session_seconds = 2592000\nlog_retention_days = 14",
    ));
    tokio::time::sleep(SILENCE).await;
    let before = server.lines().len();
    let answer = http(server.addr, "GET", "/privacy/facts", &[], b"").await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    assert_eq!(
        answer.json(),
        serde_json::json!({
            "contact": "privacy@example.test",
            "country": "CA",
            "trashDays": 30,
            "versionDays": 7,
            "imageDays": 1,
            "sessionDays": 30,
            "logDays": 14,
        })
    );
    assert_eq!(answer.header("set-cookie"), None);
    assert_eq!(answer.header("cache-control"), Some("no-store"));
    tokio::time::sleep(SILENCE).await;
    assert_eq!(
        server.lines()[before..].to_vec(),
        Vec::<String>::new(),
        "no log line for the facts"
    );
}

/// The server gives the facts of the privacy page from its configuration › A server without a
/// contact gives none
#[tokio::test]
async fn the_server_gives_the_facts_of_the_privacy_page_from_its_configuration_a_server_without_a_contact_gives_none()
 {
    let addr = start(Config {
        trash_seconds: 5,
        ..config()
    })
    .await;
    let answer = http(addr, "GET", "/privacy/facts", &[], b"").await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    let facts = answer.json();
    assert_eq!(facts["contact"], serde_json::Value::Null);
    assert_eq!(facts["country"], serde_json::Value::Null);
    // Given as null, not left out (change `privacy-reauth-retention`, design D7).
    assert_eq!(
        facts.get("logDays"),
        Some(&serde_json::Value::Null),
        "{facts}"
    );
    // A few seconds read as one day, rounded up.
    assert_eq!(facts["trashDays"], 1);
}

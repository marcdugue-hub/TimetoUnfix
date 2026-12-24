//! Owners sign in with Google or Microsoft through OpenID Connect done by the server (change
//! `owner-auth`, design D1 to D5), against the fake provider of the tests. Each test names its
//! requirement and scenario in its doc line.

mod common;

use board_oidc_fake::{Identity, start as fake_provider};
use common::auth::*;
use common::*;

/// Owners sign in with Google or Microsoft › A sign-in through either provider opens the owner role
#[tokio::test]
async fn owners_sign_in_with_google_or_microsoft_a_sign_in_through_either_provider_opens_the_owner_role()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test", "grace@example.test"]);
    let origin = origin(&config);
    let addr = start(config).await;
    let first = sign_in_as(
        addr,
        &fake,
        "google",
        "/?board=a",
        &Identity::of("ada@example.test"),
    )
    .await;
    assert_eq!(first.location, "/?board=a");
    let second = sign_in_as(
        addr,
        &fake,
        "microsoft",
        "/?board=b",
        &Identity::of("grace@example.test"),
    )
    .await;
    assert_eq!(second.location, "/?board=b");
    let (_a, welcome) = owner_join(addr, "a", &first.cookie(), &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let (_b, welcome) = owner_join(addr, "b", &second.cookie(), &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// Owners sign in with Google or Microsoft › The same address through both providers is one owner
#[tokio::test]
async fn owners_sign_in_with_google_or_microsoft_the_same_address_through_both_providers_is_one_owner()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let origin = origin(&config);
    let addr = start(config.clone()).await;
    let google = sign_in(addr, &fake, "ada@example.test", "google").await;
    let (mut created, welcome) = owner_join(addr, "a", &google, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    apply(&mut created, vec![put("s1", 0.0)]).await;
    let microsoft = sign_in(addr, &fake, "ada@example.test", "microsoft").await;
    let (_again, welcome) = owner_join(addr, "a", &microsoft, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    assert_eq!(
        count(&config, "SELECT COUNT(*) FROM owners"),
        1,
        "one owner"
    );
    assert_eq!(
        count(&config, "SELECT COUNT(DISTINCT owner_id) FROM identities"),
        1,
        "both identities of one owner"
    );
    assert_eq!(
        count(&config, "SELECT COUNT(*) FROM identities"),
        2,
        "two identities"
    );
}

/// Only the addresses of the whitelist become owners › An address outside the whitelist gets no account
#[tokio::test]
async fn only_the_addresses_of_the_whitelist_become_owners_an_address_outside_the_whitelist_gets_no_account()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    let signed = sign_in_as(
        addr,
        &fake,
        "google",
        "/?board=a",
        &Identity::of("eve@example.test"),
    )
    .await;
    assert_eq!(signed.location, "/?board=a&sign-in=refused");
    assert_eq!(signed.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM owners"), 0);
    assert_eq!(count(&config, "SELECT COUNT(*) FROM identities"), 0);
}

/// Only the addresses of the whitelist become owners › An unverified address is refused
#[tokio::test]
async fn only_the_addresses_of_the_whitelist_become_owners_an_unverified_address_is_refused() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    let identity = Identity {
        verified: false,
        ..Identity::of("ada@example.test")
    };
    let signed = sign_in_as(addr, &fake, "google", "/?board=a", &identity).await;
    assert_eq!(signed.location, "/?board=a&sign-in=refused");
    assert_eq!(signed.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM owners"), 0);
}

/// Only the addresses of the whitelist become owners › A Microsoft work address without `xms_edov` is refused
#[tokio::test]
async fn only_the_addresses_of_the_whitelist_become_owners_a_microsoft_work_address_without_xms_edov_is_refused()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    let identity = Identity {
        verified: false,
        tenant: board_oidc_fake::WORK_TENANT.to_owned(),
        ..Identity::of("ada@example.test")
    };
    let signed = sign_in_as(addr, &fake, "microsoft", "/?board=a", &identity).await;
    assert_eq!(signed.location, "/?board=a&sign-in=refused");
    assert_eq!(signed.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM owners"), 0);
}

/// Only the addresses of the whitelist become owners › The whitelist ignores case and spaces
#[tokio::test]
async fn only_the_addresses_of_the_whitelist_become_owners_the_whitelist_ignores_case_and_spaces() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["Owner@Example.test"]);
    let origin = origin(&config);
    let addr = start(config).await;
    let cookie = sign_in(addr, &fake, " owner@example.TEST ", "google").await;
    let (_socket, welcome) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// Only the addresses of the whitelist become owners › An address taken off the whitelist loses its sessions
#[tokio::test]
async fn only_the_addresses_of_the_whitelist_become_owners_an_address_taken_off_the_whitelist_loses_its_sessions()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    // The server restarted on the same data directory with another whitelist.
    let mut again = config_signed_in(&fake, &["grace@example.test"]);
    again.data_dir = config.data_dir.clone();
    let origin = origin(&again);
    let addr = start(again).await;
    let (_socket, first) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
    let signed = sign_in_as(
        addr,
        &fake,
        "google",
        "/",
        &Identity::of("ada@example.test"),
    )
    .await;
    assert_eq!(signed.location, "/?sign-in=refused");
}

/// A server signed in through a new fake provider, with the whitelisted address `ada`.
async fn signed_in_server() -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    std::net::SocketAddr,
) {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    (fake, config, addr)
}

/// The sign-in of `ada` through `provider` with the fault `fault` of the fake provider is refused.
async fn refused_with_fault(provider: &str, fault: &str) {
    let (fake, config, addr) = signed_in_server().await;
    let identity = Identity {
        fault: fault.to_owned(),
        ..Identity::of("ada@example.test")
    };
    let signed = sign_in_as(addr, &fake, provider, "/?board=a", &identity).await;
    assert_eq!(signed.location, "/?board=a&sign-in=refused", "{fault}");
    assert_eq!(signed.session(), None, "a session cookie was set ({fault})");
    assert_eq!(
        count(&config, "SELECT COUNT(*) FROM sessions"),
        0,
        "{fault}"
    );
}

/// The sign-in checks the answer of the provider › A callback with an unknown state is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_callback_with_an_unknown_state_is_refused()
{
    let (_fake, config, addr) = signed_in_server().await;
    let signed = callback(
        addr,
        "/auth/google/callback?code=a-code&state=never-given",
        "__Host-ttufx_signin=never-given",
    )
    .await;
    assert_eq!(signed.location, "/?sign-in=refused");
    assert_eq!(signed.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), 0);
}

/// The sign-in checks the answer of the provider › A callback in another browser is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_callback_in_another_browser_is_refused() {
    let (fake, config, addr) = signed_in_server().await;
    let (authorize, _cookie_of_the_first) = start_sign_in(addr, "google", "/").await;
    let back = confirm(&fake, &authorize, &Identity::of("ada@example.test")).await;
    let second = callback(addr, &back, "").await;
    assert_eq!(
        second.session(),
        None,
        "the second browser holds a session cookie"
    );
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), 0);
}

/// The sign-in checks the answer of the provider › A token for another client is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_token_for_another_client_is_refused() {
    refused_with_fault("google", "wrong-audience").await;
    refused_with_fault("microsoft", "wrong-audience").await;
}

/// The sign-in checks the answer of the provider › A token with a wrong signature is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_token_with_a_wrong_signature_is_refused() {
    refused_with_fault("google", "wrong-signature").await;
    refused_with_fault("microsoft", "wrong-signature").await;
}

/// The sign-in checks the answer of the provider › A Microsoft token whose issuer is not its tenant is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_microsoft_token_whose_issuer_is_not_its_tenant_is_refused()
 {
    refused_with_fault("microsoft", "issuer-other-tenant").await;
}

/// The sign-in checks the answer of the provider › A token with another nonce is refused
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_token_with_another_nonce_is_refused() {
    refused_with_fault("google", "wrong-nonce").await;
    refused_with_fault("microsoft", "wrong-nonce").await;
}

/// The sign-in checks the answer of the provider › A return address of another origin is not followed
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_return_address_of_another_origin_is_not_followed()
 {
    let (fake, _config, addr) = signed_in_server().await;
    for back in [
        "https://evil.example/",
        "//evil.example/",
        "/\\evil.example/",
    ] {
        let signed = sign_in_as(
            addr,
            &fake,
            "google",
            back,
            &Identity::of("ada@example.test"),
        )
        .await;
        assert_eq!(signed.location, "/", "{back}");
        assert!(signed.session().is_some(), "the sign-in succeeds ({back})");
    }
}

/// The sign-in checks the answer of the provider › A return address that leaves the site is ignored
#[tokio::test]
async fn the_sign_in_checks_the_answer_of_the_provider_a_return_address_that_leaves_the_site_is_ignored()
 {
    let (fake, _config, addr) = signed_in_server().await;
    let unverified = Identity {
        verified: false,
        ..Identity::of("ada@example.test")
    };
    for back in [
        "/\t/evil.example/",
        "/\n/evil.example/",
        "/\r/evil.example/",
        "/\t\t//evil.example/",
        "/a\\b",
        "\\\\evil.example/",
        "//evil.example/",
        "https:evil.example",
        "https://evil.example/",
        "/%09/evil.example/",
        "/%2F/evil.example/",
        "/%5Cevil.example/",
        "/%0d%0a/evil.example/",
    ] {
        let signed = sign_in_as(
            addr,
            &fake,
            "google",
            back,
            &Identity::of("ada@example.test"),
        )
        .await;
        assert_eq!(signed.location, "/", "a successful sign-in with {back:?}");
        assert!(
            signed.session().is_some(),
            "the sign-in succeeds ({back:?})"
        );
        let refused = sign_in_as(addr, &fake, "google", back, &unverified).await;
        assert_eq!(
            refused.location, "/?sign-in=refused",
            "a refused sign-in with {back:?}"
        );
    }
    let kept = sign_in_as(
        addr,
        &fake,
        "google",
        "/?board=a",
        &Identity::of("ada@example.test"),
    )
    .await;
    assert_eq!(kept.location, "/?board=a", "a path of the site is kept");
}

/// State-changing requests are protected against cross-site requests › A sign out without the token is refused
#[tokio::test]
async fn state_changing_requests_are_protected_against_cross_site_requests_a_sign_out_without_the_token_is_refused()
 {
    let (fake, config, addr) = signed_in_server().await;
    let origin = origin(&config);
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    let answer = post(addr, "/auth/sign-out", &cookie, "", &origin, "").await;
    assert_eq!(answer.status, 403);
    assert_eq!(answer.json()["code"], "forbidden");
    let (_socket, welcome) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

/// State-changing requests are protected against cross-site requests › A change of name from another origin is refused
#[tokio::test]
async fn state_changing_requests_are_protected_against_cross_site_requests_a_change_of_name_from_another_origin_is_refused()
 {
    let (fake, _config, addr) = signed_in_server().await;
    let identity = Identity {
        name: "Ada Lovelace".to_owned(),
        ..Identity::of("ada@example.test")
    };
    let cookie = sign_in_as(addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let session = session_of(addr, &cookie).await;
    let csrf = session["csrf"].as_str().expect("a CSRF token").to_owned();
    let answer = post(
        addr,
        "/auth/name",
        &cookie,
        &csrf,
        "http://evil.example",
        r#"{"name":"Mallory"}"#,
    )
    .await;
    assert_eq!(answer.status, 403);
    assert_eq!(answer.json()["code"], "forbidden");
    assert_eq!(session_of(addr, &cookie).await["name"], "Ada Lovelace");
}

/// An owner signs out › The cookie of an ended session no longer works
#[tokio::test]
async fn an_owner_signs_out_the_cookie_of_an_ended_session_no_longer_works() {
    let (fake, config, addr) = signed_in_server().await;
    let origin = origin(&config);
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    let csrf = session_of(addr, &cookie).await["csrf"]
        .as_str()
        .expect("a CSRF token")
        .to_owned();
    let answer = post(addr, "/auth/sign-out", &cookie, &csrf, &origin, "").await;
    assert!(matches!(answer.status, 200 | 204), "{}", answer.status);
    let cleared = set_cookies(&answer);
    assert!(
        cleared
            .iter()
            .any(|c| c.starts_with("__Host-ttufx_session=;") && c.contains("Max-Age=0")),
        "{cleared:?}"
    );
    let (_socket, first) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
    assert_eq!(session_of(addr, &cookie).await["signedIn"], false);
}

/// An owner has a display name it can change › The display name comes from the provider (the
/// server's part: the welcome of the owner carries its account, design D6; a later change of name
/// reaches the next welcome).
#[tokio::test]
async fn an_owner_has_a_display_name_it_can_change_the_welcome_carries_the_account() {
    let (fake, config, addr) = signed_in_server().await;
    let origin = origin(&config);
    let identity = Identity {
        name: "Ada Lovelace".to_owned(),
        ..Identity::of("ada@example.test")
    };
    let cookie = sign_in_as(addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let (_first, welcome) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(
        welcome["account"],
        serde_json::json!({ "name": "Ada Lovelace" })
    );
    let csrf = session_of(addr, &cookie).await["csrf"]
        .as_str()
        .expect("a CSRF token")
        .to_owned();
    let renamed = post(
        addr,
        "/auth/name",
        &cookie,
        &csrf,
        &origin,
        r#"{"name":" Ada "}"#,
    )
    .await;
    assert_eq!(renamed.status, 200);
    let (_second, welcome) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(welcome["account"], serde_json::json!({ "name": "Ada" }));
    let empty = post(
        addr,
        "/auth/name",
        &cookie,
        &csrf,
        &origin,
        r#"{"name":"  "}"#,
    )
    .await;
    assert_eq!(empty.status, 400);
    assert_eq!(empty.json()["code"], "bad-name");
    assert_eq!(session_of(addr, &cookie).await["name"], "Ada");
}

/// The session lives in a protected cookie › The session cookie is HttpOnly, Secure and Lax
#[tokio::test]
async fn the_session_lives_in_a_protected_cookie_the_session_cookie_is_http_only_secure_and_lax() {
    let (fake, _config, addr) = signed_in_server().await;
    let signed = sign_in_as(
        addr,
        &fake,
        "google",
        "/",
        &Identity::of("ada@example.test"),
    )
    .await;
    let set = signed
        .set_cookies
        .iter()
        .find(|c| {
            c.starts_with("__Host-ttufx_session=") && !c.starts_with("__Host-ttufx_session=;")
        })
        .unwrap_or_else(|| panic!("a session cookie in {:?}", signed.set_cookies))
        .clone();
    let attributes: Vec<String> = set
        .split(';')
        .skip(1)
        .map(|a| a.trim().to_ascii_lowercase())
        .collect();
    for wanted in ["httponly", "secure", "samesite=lax", "path=/"] {
        assert!(attributes.iter().any(|a| a == wanted), "{wanted} in {set}");
    }
    assert!(
        !attributes.iter().any(|a| a.starts_with("domain")),
        "no Domain in {set}"
    );
}

/// The session lives in a protected cookie › The database does not hold the token
#[tokio::test]
async fn the_session_lives_in_a_protected_cookie_the_database_does_not_hold_the_token() {
    let (fake, config, addr) = signed_in_server().await;
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    let token = cookie.split_once('=').expect("name=value").1.to_owned();
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), 1);
    for (path, bytes) in data_files(&config) {
        assert!(!holds(&bytes, &token), "{path} holds the session token");
    }
}

/// The session lives in a protected cookie › A session ends after its lifetime
#[tokio::test]
async fn the_session_lives_in_a_protected_cookie_a_session_ends_after_its_lifetime() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = board_server::Config::parse(&signed_in_text(
        &fake,
        &["ada@example.test"],
        "session_seconds = 1",
    ))
    .expect("a lifetime of one second");
    let origin = origin(&config);
    let addr = start(config).await;
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    let (_socket, first) = owner_join(addr, "a", &cookie, &origin).await;
    assert_eq!(
        first,
        serde_json::json!({ "t": "error", "code": "sign-in-required" })
    );
}

/// The server keeps the least personal data › The database holds no e-mail address
#[tokio::test]
async fn the_server_keeps_the_least_personal_data_the_database_holds_no_e_mail_address() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["Ada.Lovelace@Example.test"]);
    let addr = start(config.clone()).await;
    let identity = Identity {
        subject: "google-subject-1".to_owned(),
        name: "Ada Lovelace".to_owned(),
        ..Identity::of("Ada.Lovelace@Example.test")
    };
    let cookie = sign_in_as(addr, &fake, "google", "/", &identity)
        .await
        .cookie();
    let (_socket, welcome) = owner_join(addr, "a", &cookie, &origin(&config)).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    for (path, bytes) in data_files(&config) {
        for form in [
            "Ada.Lovelace@Example.test",
            "ada.lovelace@example.test",
            "ADA.LOVELACE@EXAMPLE.TEST",
        ] {
            assert!(!holds(&bytes, form), "{path} holds {form}");
        }
    }
    assert_eq!(count(&config, "SELECT COUNT(*) FROM owners"), 1);
    assert_eq!(
        count(
            &config,
            "SELECT COUNT(*) FROM owners WHERE length(email_hash) = 32 AND name = 'Ada Lovelace'"
        ),
        1
    );
    assert_eq!(
        count(
            &config,
            "SELECT COUNT(*) FROM identities WHERE provider = 'google' AND subject = 'google-subject-1'"
        ),
        1
    );
}

/// The stored address hash of the only owner of `config`.
fn stored_hash(config: &board_server::Config) -> Vec<u8> {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row("SELECT email_hash FROM owners", [], |row| row.get(0))
        .expect("an owner")
}

/// The server keeps the least personal data › The hash is salted per server
#[tokio::test]
async fn the_server_keeps_the_least_personal_data_the_hash_is_salted_per_server() {
    let fake = fake_provider().await.expect("the fake provider");
    let mut hashes = Vec::new();
    for _ in 0..2 {
        let config = config_signed_in(&fake, &["ada@example.test"]);
        let addr = start(config.clone()).await;
        sign_in(addr, &fake, "ada@example.test", "google").await;
        hashes.push(stored_hash(&config));
    }
    assert_ne!(hashes[0], hashes[1], "the same hash on two servers");
}

/// The server keeps the least personal data › The logs hold no e-mail address
#[tokio::test]
async fn the_server_keeps_the_least_personal_data_the_logs_hold_no_e_mail_address() {
    let fake = fake_provider().await.expect("the fake provider");
    let text = signed_in_text(&fake, &["ada@example.test"], "");
    let config = board_server::Config::parse(&text).expect("a configuration");
    let server = common::process::Process::start(&text);
    let addr = server.addr;
    let origin = origin(&config);
    let cookie = sign_in(addr, &fake, "ada@example.test", "google").await;
    let refused = sign_in_as(
        addr,
        &fake,
        "google",
        "/",
        &Identity::of("eve@example.test"),
    )
    .await;
    assert_eq!(refused.location, "/?sign-in=refused");
    let csrf = session_of(addr, &cookie).await["csrf"]
        .as_str()
        .expect("a CSRF token")
        .to_owned();
    let out = post(addr, "/auth/sign-out", &cookie, &csrf, &origin, "").await;
    assert!(matches!(out.status, 200 | 204), "{}", out.status);
    for event in ["sign-in", "sign-in-refused", "sign-out"] {
        assert!(
            !server.wait_events(event).await.is_empty(),
            "no {event} in {:?}",
            server.lines()
        );
    }
    for line in server.lines() {
        let lower = line.to_lowercase();
        assert!(
            !lower.contains("ada@example.test") && !lower.contains("eve@example.test"),
            "{line}"
        );
    }
}

/// The server keeps the least personal data › The given name is kept only as the default folder's name
#[tokio::test]
async fn the_server_keeps_the_least_personal_data_the_given_name_is_kept_only_as_the_default_folders_name()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let text = signed_in_text(&fake, &["ada@example.test"], "");
    let config = board_server::Config::parse(&text).expect("a configuration");
    let mut server = common::process::Process::start(&text);
    let cookie = sign_in_with(
        server.addr,
        &fake,
        "ada@example.test",
        "google",
        "Ada Lovelace",
        "Augusta",
    )
    .await;
    assert!(!cookie.is_empty());
    server.stop();
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    let tables: Vec<String> = {
        let mut statement = conn
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
            .expect("a query");
        statement
            .query_map([], |row| row.get(0))
            .expect("the tables")
            .collect::<Result<_, _>>()
            .expect("the tables")
    };
    let mut found = Vec::new();
    for table in tables {
        let columns: Vec<String> = {
            let mut statement = conn
                .prepare(&format!("SELECT name FROM pragma_table_info('{table}')"))
                .expect("a query");
            statement
                .query_map([], |row| row.get(0))
                .expect("the columns")
                .collect::<Result<_, _>>()
                .expect("the columns")
        };
        for column in columns {
            let held: i64 = conn
                .query_row(
                    &format!(
                        "SELECT COUNT(*) FROM \"{table}\" WHERE CAST(\"{column}\" AS TEXT) LIKE '%Augusta%'"
                    ),
                    [],
                    |row| row.get(0),
                )
                .expect("a count");
            if held > 0 {
                found.push((table.clone(), column, held));
            }
        }
    }
    assert_eq!(
        found,
        vec![("folders".to_owned(), "name".to_owned(), 1)],
        "the given name only as a folder name"
    );
    let default: String = conn
        .query_row("SELECT name FROM folders WHERE is_default = 1", [], |row| {
            row.get(0)
        })
        .expect("a default folder");
    assert_eq!(default, "Augusta");
    let name: String = conn
        .query_row("SELECT name FROM owners", [], |row| row.get(0))
        .expect("an owner");
    assert_eq!(name, "Ada Lovelace");
    for line in server.lines() {
        assert!(!line.contains("Augusta"), "{line}");
    }
}

/// A session knows when its owner signed in at the provider › The session names its provider
#[tokio::test]
async fn a_session_knows_when_its_owner_signed_in_at_the_provider_the_session_names_its_provider() {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config).await;
    let cookie = sign_in(addr, &fake, "ada@example.test", "microsoft").await;
    let session = session_of(addr, &cookie).await;
    let mut members: Vec<&str> = session
        .as_object()
        .expect("an object")
        .keys()
        .map(String::as_str)
        .collect();
    members.sort_unstable();
    assert_eq!(
        members,
        vec!["csrf", "name", "provider", "providers", "signedIn"],
        "{session}"
    );
    assert_eq!(session["provider"], "microsoft", "{session}");
}

/// A session knows when its owner signed in at the provider › A token from the future is refused
#[tokio::test]
async fn a_session_knows_when_its_owner_signed_in_at_the_provider_a_token_from_the_future_is_refused()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test"]);
    let addr = start(config.clone()).await;
    let identity = Identity {
        auth_age: Some(-3600),
        ..Identity::of("ada@example.test")
    };
    let signed = sign_in_as(addr, &fake, "google", "/?board=a", &identity).await;
    assert_eq!(signed.location, "/?board=a&sign-in=refused");
    assert_eq!(signed.session(), None, "a session cookie was set");
    assert_eq!(count(&config, "SELECT COUNT(*) FROM sessions"), 0);
}

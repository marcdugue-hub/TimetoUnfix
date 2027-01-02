//! The deployment examples of the server (change `server-packaging`, design D7): only the server's
//! own configuration reader and security policy are the truth, so these checks are Rust tests.

mod common;

use board_server::{CONTENT_SECURITY_POLICY, Config};

const CADDYFILE: &str = include_str!("../../../deploy/Caddyfile");
const CONFIGURATION: &str = include_str!("../../../deploy/board-server.toml");

/// The quoted value of the `header ?<field> "<value>"` line of the Caddy example, if any.
fn default_header(field: &str) -> Option<&'static str> {
    CADDYFILE.lines().find_map(|line| {
        let rest = line.trim().strip_prefix("header ")?;
        let rest = rest.strip_prefix(&format!("?{field} "))?;
        rest.strip_prefix('"')?.strip_suffix('"')
    })
}

#[test]
fn the_caddy_example_proxies_the_server_the_proxy_keeps_the_servers_security_policy() {
    assert_eq!(
        default_header("Content-Security-Policy"),
        Some(CONTENT_SECURITY_POLICY)
    );
    assert!(CONTENT_SECURITY_POLICY.contains("connect-src 'self' wss:"));
    for line in CADDYFILE.lines().map(str::trim) {
        if let Some(rest) = line.strip_prefix("header") {
            let field = rest.split_whitespace().next().unwrap_or("");
            assert!(
                field.starts_with('?'),
                "every header line sets a default only: {line}"
            );
        }
    }
}

#[test]
fn the_example_configuration_documents_every_guard_the_server_accepts_the_example_configuration() {
    let config = Config::parse(CONFIGURATION).expect("the server accepts the example");
    assert_eq!(config.listen, "0.0.0.0:7171");
    assert_eq!(config.data_dir, "/data");
    assert_eq!(config.web_root.as_deref(), Some("/srv/web"));
    let public_url = config.public_url.as_deref().expect("a public address");
    assert!(public_url.starts_with("https://"), "{public_url}");
    assert!(config.providers.google.is_some(), "the Google provider");
    assert!(
        config.providers.microsoft.is_some(),
        "the Microsoft provider"
    );
    assert!(!config.trust_address_roles);
}

/// The deployment example holds a placeholder theme › The example theme is served whole
#[tokio::test]
async fn the_deployment_example_holds_a_placeholder_theme_the_example_theme_is_served_whole() {
    // Read at run time, so that a missing example theme fails an assertion.
    let theme = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../deploy/theme");
    assert!(theme.is_dir(), "the example theme {}", theme.display());
    let addr = common::start(Config {
        theme_dir: Some(theme.display().to_string()),
        ..common::config()
    })
    .await;
    let described = common::http(addr, "GET", "/theme", &[], b"").await.json();
    let stylesheet = described["stylesheet"].as_str().expect("a stylesheet");
    let logo = described["logo"]["src"].as_str().expect("a logo");
    let alt = described["logo"]["alt"].as_str().expect("an alt text");
    assert!(!alt.trim().is_empty(), "{described}");
    for path in [stylesheet, logo] {
        let answer = common::http(addr, "GET", path, &[], b"").await;
        assert_eq!(answer.status, 200, "{path}");
        assert!(!answer.body.is_empty(), "{path}");
    }
}

mod the_image_carries_the_versioned_catalogue {
    use super::*;
    use common::auth::signed_in_text;
    use common::http;
    use common::links::Owner;
    use common::process::Process;

    const OWNER: &str = "a@example.test";

    /// The image carries the versioned catalogue › The versioned catalogue passes the server's checks
    #[tokio::test]
    async fn the_versioned_catalogue_passes_the_servers_checks() {
        // Read at run time, so that a missing folder fails an assertion.
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/templates");
        assert!(dir.is_dir(), "the versioned catalogue {}", dir.display());
        let mut expected: Vec<String> = std::fs::read_dir(&dir)
            .expect("the catalogue folder is read")
            .map(|entry| {
                entry
                    .expect("an entry")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .filter_map(|name| name.strip_suffix(".ttufx").map(str::to_owned))
            .collect();
        expected.sort();

        let fake = board_oidc_fake::start().await.expect("the fake provider");
        let text = signed_in_text(
            &fake,
            &[OWNER],
            &format!("templates_dir = {:?}\n", dir.display().to_string()),
        );
        let config = Config::parse(&text).expect("a configuration");
        let process = Process::start(&text);
        let owner = Owner::sign_in(process.addr, &fake, &config, OWNER).await;

        assert_eq!(
            process.events("template-refused"),
            Vec::<serde_json::Value>::new()
        );
        assert_eq!(
            process.events("catalogue-refused"),
            Vec::<serde_json::Value>::new()
        );
        assert_eq!(
            process.events("templates-missing"),
            Vec::<serde_json::Value>::new()
        );
        let loaded = process.events("catalogue-loaded");
        assert_eq!(loaded.len(), 1, "{:?}", process.lines());
        assert_eq!(loaded[0]["templates"], expected.len(), "{:?}", loaded);

        let headers = owner.headers_with(true, &owner.origin);
        let headers: Vec<(&str, &str)> = headers
            .iter()
            .map(|(n, v)| (n.as_str(), v.as_str()))
            .collect();
        let answer = http(process.addr, "GET", "/catalogue", &headers, b"").await;
        assert_eq!(answer.status, 200);
        let listing = answer.json();
        let ids: Vec<String> = listing["templates"]
            .as_array()
            .expect("a list of templates")
            .iter()
            .map(|t| t["id"].as_str().expect("an id").to_owned())
            .collect();
        assert_eq!(ids, expected, "{listing}");
    }
}

mod the_deployment_examples_name_the_catalogue {
    use super::*;

    /// The deployment examples name the catalogue › The example configuration points at the image's catalogue
    #[test]
    fn the_example_configuration_points_at_the_images_catalogue() {
        let config = Config::parse(CONFIGURATION).expect("the server accepts the example");
        assert_eq!(config.templates_dir.as_deref(), Some("/srv/templates"));
    }
}

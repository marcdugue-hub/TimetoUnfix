//! The deployment examples of the server (change `server-packaging`, design D7): only the server's
//! own configuration reader and security policy are the truth, so these checks are Rust tests.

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

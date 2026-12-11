//! The theme of a server (change `server-theme`): its files served at `/theme/<name>` (design D2,
//! D3, D4) and its description at `/theme` (design D5, D6). Raw HTTP requests, a temporary web
//! page folder, data directory and theme directory per test.

mod common;

use std::net::SocketAddr;
use std::path::PathBuf;

use board_server::Config;
use common::{Answer, http};

/// The `index.html` of the web page folder of every test.
const WEB_PAGE: &str = "<!doctype html><title>TimeToUnfix</title>";

/// The folders of one test: `<root>/web` (with `index.html`), `<root>/data` and `<root>/theme`.
struct Folders {
    root: PathBuf,
}

impl Folders {
    fn new() -> Folders {
        let root = common::fresh_dir("theme");
        std::fs::create_dir_all(root.join("web")).expect("a web folder");
        std::fs::write(root.join("web/index.html"), WEB_PAGE).expect("the page is written");
        std::fs::create_dir_all(root.join("data")).expect("a data folder");
        std::fs::create_dir_all(root.join("theme")).expect("a theme folder");
        Folders { root }
    }

    fn theme(&self) -> PathBuf {
        self.root.join("theme")
    }

    /// Writes `content` as the theme file `name`.
    fn put(&self, name: &str, content: impl AsRef<[u8]>) {
        let file = self.theme().join(name);
        std::fs::create_dir_all(file.parent().expect("a folder")).expect("the folder is made");
        std::fs::write(file, content).expect("the theme file is written");
    }

    /// The configuration of an in-process server on these folders, with the theme directory.
    fn config(&self) -> Config {
        Config {
            listen: "127.0.0.1:0".to_owned(),
            data_dir: self.root.join("data").display().to_string(),
            web_root: Some(self.root.join("web").display().to_string()),
            theme_dir: Some(self.theme().display().to_string()),
            ..Config::default()
        }
    }

    /// The configuration file (TOML) of the binary on these folders, with `extra` lines.
    fn toml(&self, extra: &str) -> String {
        format!(
            "listen = \"127.0.0.1:0\"\ndata_dir = {:?}\nweb_root = {:?}\ntheme_dir = {:?}\n{extra}\n",
            self.root.join("data").display().to_string(),
            self.root.join("web").display().to_string(),
            self.theme().display().to_string(),
        )
    }

    async fn start(&self) -> SocketAddr {
        common::start(self.config()).await
    }
}

async fn get(addr: SocketAddr, path: &str) -> Answer {
    http(addr, "GET", path, &[], b"").await
}

fn text(answer: &Answer) -> String {
    String::from_utf8_lossy(&answer.body).to_string()
}

/// The server serves the files of its theme › A theme stylesheet is served
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_theme_stylesheet_is_served() {
    let folders = Folders::new();
    folders.put("theme.css", ":root { --ttufx-color-surface: #102030; }");
    let addr = folders.start().await;
    let answer = get(addr, "/theme/theme.css").await;
    assert_eq!(answer.status, 200, "{}", text(&answer));
    assert_eq!(text(&answer), ":root { --ttufx-color-surface: #102030; }");
    assert_eq!(
        answer.header("content-type"),
        Some("text/css; charset=utf-8")
    );
    assert_eq!(answer.header("cache-control"), Some("no-cache"));
    assert_eq!(answer.header("x-content-type-options"), Some("nosniff"));
    assert_eq!(answer.header("referrer-policy"), Some("no-referrer"));
}

/// The server serves the files of its theme › Each allowed extension has its content type
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_each_allowed_extension_has_its_content_type() {
    let folders = Folders::new();
    let types = [
        ("a.json", "application/json"),
        ("a.woff2", "font/woff2"),
        ("a.svg", "image/svg+xml"),
        ("a.png", "image/png"),
        ("a.webp", "image/webp"),
        ("a.ico", "image/x-icon"),
    ];
    for (name, _) in types {
        folders.put(name, format!("content of {name}"));
    }
    let addr = folders.start().await;
    for (name, kind) in types {
        let answer = get(addr, &format!("/theme/{name}")).await;
        assert_eq!(answer.status, 200, "{name}: {}", text(&answer));
        assert_eq!(text(&answer), format!("content of {name}"), "{name}");
        assert_eq!(answer.header("content-type"), Some(kind), "{name}");
    }
}

/// The server serves the files of its theme › A theme SVG carries a restrictive policy
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_theme_svg_carries_a_restrictive_policy() {
    let folders = Folders::new();
    let svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>";
    folders.put("logo.svg", svg);
    let addr = folders.start().await;
    let answer = get(addr, "/theme/logo.svg").await;
    assert_eq!(answer.status, 200, "{}", text(&answer));
    assert_eq!(text(&answer), svg);
    assert_eq!(answer.header("content-type"), Some("image/svg+xml"));
    let policy = answer
        .header("content-security-policy")
        .expect("a security policy");
    assert!(policy.contains("default-src 'none'"), "{policy}");
    assert!(policy.contains("sandbox"), "{policy}");
    assert!(!policy.contains("script-src"), "{policy}");
}

/// Asserts that `answer` (to `path`) is a 404 with an empty body.
fn assert_empty_not_found(answer: &Answer, path: &str) {
    assert_eq!(answer.status, 404, "{path}: {}", text(answer));
    assert!(answer.body.is_empty(), "{path}: {}", text(answer));
}

/// The server serves the files of its theme › A disallowed extension is not found
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_disallowed_extension_is_not_found() {
    let folders = Folders::new();
    let names = [
        "page.html",
        "run.js",
        "notes.txt",
        "font.ttf",
        "noextension",
    ];
    for name in names {
        folders.put(name, format!("content of {name}"));
    }
    let addr = folders.start().await;
    for name in names {
        let path = format!("/theme/{name}");
        assert_empty_not_found(&get(addr, &path).await, &path);
    }
}

/// The server serves the files of its theme › A path traversal is not found
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_path_traversal_is_not_found() {
    let folders = Folders::new();
    folders.put("sub/theme.css", "a style");
    folders.put("theme.css", "the style");
    let addr = folders.start().await;
    // The server is running: its database is in the data directory, beside the theme directory.
    assert!(
        folders.root.join("data/board-server.sqlite").exists(),
        "the database is in the data directory"
    );
    for path in [
        "/theme/../data/board-server.sqlite",
        "/theme/..%2Fdata%2Fboard-server.sqlite",
        "/theme/%2e%2e/index.html",
        "/theme/..%5Cconfig.css",
        "/theme/sub/theme.css",
        "/theme/sub%2Ftheme.css",
    ] {
        let answer = get(addr, path).await;
        assert_empty_not_found(&answer, path);
        assert!(!text(&answer).contains(WEB_PAGE), "{path}");
    }
}

/// The server serves the files of its theme › A hidden file and a symbolic link are not found
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_hidden_file_and_a_symbolic_link_are_not_found()
{
    let folders = Folders::new();
    folders.put(".secret.css", "a secret");
    let outside = folders.root.join("outside.css");
    std::fs::write(&outside, "outside the theme").expect("a file outside the theme");
    std::os::unix::fs::symlink(&outside, folders.theme().join("link.css"))
        .expect("a symbolic link");
    let addr = folders.start().await;
    for path in ["/theme/.secret.css", "/theme/link.css"] {
        assert_empty_not_found(&get(addr, path).await, path);
    }
}

/// The server serves the files of its theme › The theme directory is not listed
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_the_theme_directory_is_not_listed() {
    let folders = Folders::new();
    folders.put("theme.css", "the style");
    let addr = folders.start().await;
    let answer = get(addr, "/theme/").await;
    assert_empty_not_found(&answer, "/theme/");
}

/// The server serves the files of its theme › A file over the file cap is not found
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_file_over_the_file_cap_is_not_found() {
    let folders = Folders::new();
    folders.put("big.woff2", vec![7u8; 1001]);
    folders.put("small.woff2", vec![7u8; 1000]);
    let server = common::process::Process::start(&folders.toml("max_theme_file_bytes = 1000"));
    let big = get(server.addr, "/theme/big.woff2").await;
    assert_empty_not_found(&big, "/theme/big.woff2");
    let small = get(server.addr, "/theme/small.woff2").await;
    assert_eq!(small.status, 200);
    assert_eq!(small.body.len(), 1000);
    let refused = server.wait_events("theme-refused").await;
    assert!(
        refused
            .iter()
            .any(|line| line["level"] == "warn" && line["name"] == "big.woff2"),
        "{refused:?}"
    );
    assert!(
        refused.iter().all(|line| line["name"] != "small.woff2"),
        "{refused:?}"
    );
}

/// The server serves the files of its theme › A theme over the theme cap is not served
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_theme_over_the_theme_cap_is_not_served() {
    let folders = Folders::new();
    folders.put("theme.css", vec![b'a'; 900]);
    folders.put("one.woff2", vec![7u8; 900]);
    folders.put("two.woff2", vec![7u8; 900]);
    let server = common::process::Process::start(
        &folders.toml("max_theme_file_bytes = 1000\nmax_theme_bytes = 2500"),
    );
    let answer = get(server.addr, "/theme/theme.css").await;
    assert_empty_not_found(&answer, "/theme/theme.css");
    let refused = server.wait_events("theme-refused").await;
    assert!(
        refused
            .iter()
            .any(|line| line["level"] == "warn" && line["reason"] == "theme-too-large"),
        "{refused:?}"
    );
}

/// The server serves the files of its theme › No theme serves nothing
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_no_theme_serves_nothing() {
    let folders = Folders::new();
    folders.put("theme.css", "the style");
    let addr = common::start(Config {
        theme_dir: None,
        ..folders.config()
    })
    .await;
    assert_empty_not_found(&get(addr, "/theme/theme.css").await, "/theme/theme.css");
}

/// The server serves the files of its theme › A changed theme file is served at the next request
#[tokio::test]
async fn the_server_serves_the_files_of_its_theme_a_changed_theme_file_is_served_at_the_next_request()
 {
    let folders = Folders::new();
    folders.put("theme.css", "the first style");
    let addr = folders.start().await;
    assert_eq!(
        text(&get(addr, "/theme/theme.css").await),
        "the first style"
    );
    folders.put("theme.css", "the second style, longer");
    assert_eq!(
        text(&get(addr, "/theme/theme.css").await),
        "the second style, longer"
    );
}

/// The theme comes from the configuration › A missing theme directory leaves the neutral default
#[tokio::test]
async fn the_theme_comes_from_the_configuration_a_missing_theme_directory_leaves_the_neutral_default()
 {
    let folders = Folders::new();
    std::fs::remove_dir(folders.theme()).expect("the theme directory is removed");
    let server = common::process::Process::start(&folders.toml(""));
    assert_empty_not_found(
        &get(server.addr, "/theme/theme.css").await,
        "/theme/theme.css",
    );
    let missing = server.wait_events("theme-missing").await;
    assert_eq!(missing.len(), 1, "{:?}", server.lines());
    assert_eq!(missing[0]["level"], "warn");
}

/// The answer to `GET /theme`, checked to be a 200 JSON answer with `Cache-Control: no-cache`.
async fn description(addr: SocketAddr) -> serde_json::Value {
    let answer = get(addr, "/theme").await;
    assert_eq!(answer.status, 200, "{}", text(&answer));
    assert_eq!(answer.header("cache-control"), Some("no-cache"));
    answer.json()
}

/// The server describes its theme › Without a theme the description is empty
#[tokio::test]
async fn the_server_describes_its_theme_without_a_theme_the_description_is_empty() {
    let folders = Folders::new();
    folders.put("theme.css", "the style");
    let addr = common::start(Config {
        theme_dir: None,
        ..folders.config()
    })
    .await;
    assert_eq!(
        description(addr).await,
        serde_json::json!({ "stylesheet": null, "logo": null })
    );
}

/// The server describes its theme › The description names the stylesheet and the logo
#[tokio::test]
async fn the_server_describes_its_theme_the_description_names_the_stylesheet_and_the_logo() {
    let folders = Folders::new();
    folders.put("theme.css", ":root { --ttufx-color-surface: #102030; }");
    folders.put("logo.svg", "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
    folders.put(
        "theme.json",
        r#"{ "logo": "logo.svg", "logoAlt": "Example organisation", "logoLink": "https://example.org" }"#,
    );
    let addr = folders.start().await;
    assert_eq!(
        description(addr).await,
        serde_json::json!({
            "stylesheet": "/theme/theme.css",
            "logo": {
                "src": "/theme/logo.svg",
                "alt": "Example organisation",
                "link": "https://example.org"
            }
        })
    );
}

/// The server describes its theme › A logo without a link is described without one
#[tokio::test]
async fn the_server_describes_its_theme_a_logo_without_a_link_is_described_without_one() {
    let folders = Folders::new();
    folders.put("logo.png", [0x89u8, b'P', b'N', b'G']);
    folders.put(
        "theme.json",
        r#"{ "logo": "logo.png", "logoAlt": "Example" }"#,
    );
    let addr = folders.start().await;
    assert_eq!(
        description(addr).await,
        serde_json::json!({
            "stylesheet": null,
            "logo": { "src": "/theme/logo.png", "alt": "Example", "link": null }
        })
    );
}

/// The `theme-refused` lines of `server` naming `name`, waiting up to two seconds for at least
/// `count` of them.
async fn refusals_of(
    server: &common::process::Process,
    name: &str,
    count: usize,
) -> Vec<serde_json::Value> {
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(2);
    loop {
        let found: Vec<_> = server
            .events("theme-refused")
            .into_iter()
            .filter(|line| line["name"] == name)
            .collect();
        if found.len() >= count || std::time::Instant::now() > deadline {
            return found;
        }
        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
    }
}

/// The server describes its theme › An invalid theme description drops the logo only
#[tokio::test]
async fn the_server_describes_its_theme_an_invalid_theme_description_drops_the_logo_only() {
    let folders = Folders::new();
    folders.put("theme.css", ":root { --ttufx-color-surface: #102030; }");
    folders.put("logo.svg", "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
    let server = common::process::Process::start(&folders.toml(""));
    let invalid = [
        "{ not json",
        r#"{ "logo": "logo.svg" }"#,
        r#"{ "logo": "logo.svg", "logoAlt": "Example", "logoLink": "http://example.org" }"#,
        r#"{ "logo": "logo.svg", "logoAlt": "Example", "logoLink": "javascript:alert(1)" }"#,
        r#"{ "logo": "theme.css", "logoAlt": "Example" }"#,
        r#"{ "logo": "../logo.svg", "logoAlt": "Example" }"#,
        r#"{ "logo": "missing.svg", "logoAlt": "Example" }"#,
        r#"{ "logo": "logo.svg", "logoAlt": "Example", "favicon": "logo.svg" }"#,
    ];
    for (index, json) in invalid.iter().enumerate() {
        folders.put("theme.json", json);
        assert_eq!(
            description(server.addr).await,
            serde_json::json!({ "stylesheet": "/theme/theme.css", "logo": null }),
            "{json}"
        );
        let refused = refusals_of(&server, "theme.json", index + 1).await;
        assert_eq!(refused.len(), index + 1, "{json}: {refused:?}");
        assert_eq!(refused[index]["level"], "warn", "{json}");
    }
}

/// The server describes its theme › A theme stylesheet cannot set the base font
#[tokio::test]
async fn the_server_describes_its_theme_a_theme_stylesheet_cannot_set_the_base_font() {
    let folders = Folders::new();
    folders.put("theme.css", ":root { --ttufx-font-base: monospace; }");
    let server = common::process::Process::start(&folders.toml(""));
    assert_eq!(
        description(server.addr).await,
        serde_json::json!({ "stylesheet": null, "logo": null })
    );
    assert_empty_not_found(
        &get(server.addr, "/theme/theme.css").await,
        "/theme/theme.css",
    );
    let refused = refusals_of(&server, "theme.css", 1).await;
    assert!(
        refused
            .iter()
            .any(|line| line["level"] == "warn" && line["reason"] == "font-base"),
        "{refused:?}"
    );
}

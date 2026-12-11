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

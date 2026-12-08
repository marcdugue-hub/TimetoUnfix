//! Helpers of the sign-in tests (change `owner-auth`, design D10): a server configured with the
//! two providers of a fake OpenID Connect provider and a whitelist, the sign-in flow driven like a
//! browser (the start, the form of the provider, the callback), and joins carrying a cookie.

use std::net::SocketAddr;

use board_oidc_fake::{FakeProvider, Identity, Kind, encode};
use board_server::Config;
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::client::IntoClientRequest;

use super::{Answer, Socket, fresh_dir, http};

/// A free port of the loopback interface, so that the public address is known before the start.
pub fn free_port() -> u16 {
    std::net::TcpListener::bind("127.0.0.1:0")
        .expect("a free port")
        .local_addr()
        .expect("its address")
        .port()
}

/// The configuration text of a server on a free port signed in through `fake`, with the
/// whitelist `owners` (the first one the admin) and the `extra` lines (before any table).
pub fn signed_in_text(fake: &FakeProvider, owners: &[&str], extra: &str) -> String {
    let port = free_port();
    let mut text = format!(
        "listen = \"127.0.0.1:{port}\"\ndata_dir = {:?}\npublic_url = \"http://127.0.0.1:{port}\"\n{extra}\n\
         [providers.google]\nissuer = {:?}\nclient_id = \"google-client\"\nclient_secret = \"google-secret\"\n\
         [providers.microsoft]\nissuer = {:?}\nclient_id = \"microsoft-client\"\nclient_secret = \"microsoft-secret\"\n",
        fresh_dir("data").display().to_string(),
        fake.issuer(Kind::Google),
        fake.issuer(Kind::Microsoft),
    );
    for (i, email) in owners.iter().enumerate() {
        text.push_str(&format!("[[owners]]\nemail = {email:?}\n"));
        if i == 0 {
            text.push_str("admin = true\n");
        }
    }
    text
}

/// A server configuration signed in through `fake` with the whitelist `owners`, the join address
/// not trusted (design D10).
pub fn config_signed_in(fake: &FakeProvider, owners: &[&str]) -> Config {
    Config::parse(&signed_in_text(fake, owners, "")).expect("a signed-in configuration")
}

/// The origin of the server of `config` (its public address).
pub fn origin(config: &Config) -> String {
    config.public_url.clone().expect("a public address")
}

/// What a sign-in left in the browser: the redirect of the callback and the cookies it set.
pub struct Signed {
    pub status: u16,
    pub location: String,
    /// The `Set-Cookie` headers of the callback, whole.
    pub set_cookies: Vec<String>,
}

impl Signed {
    /// The `name=value` of the session cookie the callback set, if any.
    pub fn session(&self) -> Option<String> {
        self.set_cookies
            .iter()
            .map(|c| c.split(';').next().unwrap_or_default().trim().to_owned())
            .find(|c| {
                c.starts_with("__Host-ttufx_session=") && c.len() > "__Host-ttufx_session=".len()
            })
    }

    /// The session cookie; panics when the sign-in set none.
    pub fn cookie(&self) -> String {
        self.session().unwrap_or_else(|| {
            panic!(
                "a session cookie, got {} {} {:?}",
                self.status, self.location, self.set_cookies
            )
        })
    }
}

/// The `Set-Cookie` headers of an answer.
pub fn set_cookies(answer: &Answer) -> Vec<String> {
    answer
        .headers
        .iter()
        .filter(|(n, _)| n == "set-cookie")
        .map(|(_, v)| v.clone())
        .collect()
}

/// The path and query of an absolute address.
pub fn path_of(url: &str) -> String {
    let rest = url.split_once("://").map_or(url, |(_, rest)| rest);
    rest.find('/')
        .map_or("/".to_owned(), |at| rest[at..].to_owned())
}

/// The start of a sign-in with `provider` and the return path `back`: the address of the
/// provider's form and the sign-in cookie (`name=value`).
pub async fn start_sign_in(addr: SocketAddr, provider: &str, back: &str) -> (String, String) {
    let started = http(
        addr,
        "GET",
        &format!("/auth/{provider}/start?return={}", encode(back)),
        &[],
        &[],
    )
    .await;
    assert!(
        matches!(started.status, 302 | 303),
        "the start of a sign-in redirects to the provider, got {} {:?}",
        started.status,
        String::from_utf8_lossy(&started.body)
    );
    let authorize = started.header("location").expect("a location").to_owned();
    let cookie = set_cookies(&started)
        .iter()
        .map(|c| c.split(';').next().unwrap_or_default().to_owned())
        .find(|c| c.starts_with("__Host-ttufx_signin="))
        .expect("a sign-in cookie");
    (authorize, cookie)
}

/// The person confirms `identity` in the form at `authorize`: the address of the callback.
pub async fn confirm(fake: &FakeProvider, authorize: &str, identity: &Identity) -> String {
    let path = path_of(authorize);
    let (route, query) = path.split_once('?').expect("an authorization request");
    let body = format!("{query}&{}", identity.form_fields());
    let answer = http(
        fake.address,
        "POST",
        route,
        &[("Content-Type", "application/x-www-form-urlencoded")],
        body.as_bytes(),
    )
    .await;
    assert_eq!(answer.status, 303, "the provider redirects back");
    answer.header("location").expect("a callback").to_owned()
}

/// The browser opens the callback `callback` with the cookie `cookie` (none when empty).
pub async fn callback(addr: SocketAddr, callback: &str, cookie: &str) -> Signed {
    let headers: Vec<(&str, &str)> = if cookie.is_empty() {
        Vec::new()
    } else {
        vec![("Cookie", cookie)]
    };
    let answer = http(addr, "GET", &path_of(callback), &headers, &[]).await;
    Signed {
        status: answer.status,
        location: answer.header("location").unwrap_or_default().to_owned(),
        set_cookies: set_cookies(&answer),
    }
}

/// A whole sign-in with `provider` (`google` or `microsoft`) of `identity`, started with the
/// return path `back`.
pub async fn sign_in_as(
    addr: SocketAddr,
    fake: &FakeProvider,
    provider: &str,
    back: &str,
    identity: &Identity,
) -> Signed {
    let (authorize, cookie) = start_sign_in(addr, provider, back).await;
    let back_to = confirm(fake, &authorize, identity).await;
    callback(addr, &back_to, &cookie).await
}

/// A successful sign-in of `email` with `provider`: its session cookie (`name=value`).
pub async fn sign_in(addr: SocketAddr, fake: &FakeProvider, email: &str, provider: &str) -> String {
    sign_in_as(addr, fake, provider, "/", &Identity::of(email))
        .await
        .cookie()
}

/// Joins `board` with `query`, sending the `cookie` and the `origin` headers when given.
pub async fn join_as(
    addr: SocketAddr,
    board: &str,
    query: &str,
    cookie: Option<&str>,
    origin: Option<&str>,
) -> Socket {
    let url = if query.is_empty() {
        format!("ws://{addr}/board/{board}")
    } else {
        format!("ws://{addr}/board/{board}?{query}")
    };
    let mut request = url.into_client_request().expect("a request");
    if let Some(cookie) = cookie {
        request
            .headers_mut()
            .insert("Cookie", cookie.parse().expect("a header"));
    }
    if let Some(origin) = origin {
        request
            .headers_mut()
            .insert("Origin", origin.parse().expect("a header"));
    }
    let (socket, _) = connect_async(request)
        .await
        .expect("the board accepts the connection");
    socket
}

/// The first message an owner join of `board` with `cookie` from `origin` receives.
pub async fn owner_join(
    addr: SocketAddr,
    board: &str,
    cookie: &str,
    origin: &str,
) -> (Socket, serde_json::Value) {
    let mut socket = join_as(addr, board, "", Some(cookie), Some(origin)).await;
    let first = super::recv(&mut socket).await;
    (socket, first)
}

/// The answer of `query` (one integer) on the database of `config`, read beside the server.
pub fn count(config: &Config, query: &str) -> i64 {
    let path = std::path::Path::new(&config.data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.query_row(query, [], |row| row.get(0))
        .unwrap_or_else(|e| panic!("{query}: {e}"))
}

/// The answer of `GET /auth/session` for a browser holding `cookie` (none when empty).
pub async fn session_of(addr: SocketAddr, cookie: &str) -> serde_json::Value {
    let headers: Vec<(&str, &str)> = if cookie.is_empty() {
        Vec::new()
    } else {
        vec![("Cookie", cookie)]
    };
    let answer = http(addr, "GET", "/auth/session", &headers, &[]).await;
    assert_eq!(
        answer.status,
        200,
        "{:?}",
        String::from_utf8_lossy(&answer.body)
    );
    answer.json()
}

/// A `POST` of `path` with `cookie`, the CSRF token `csrf` (none when empty), `origin` and the
/// JSON `body`.
pub async fn post(
    addr: SocketAddr,
    path: &str,
    cookie: &str,
    csrf: &str,
    origin: &str,
    body: &str,
) -> Answer {
    let mut headers = vec![
        ("Cookie", cookie),
        ("Origin", origin),
        ("Content-Type", "application/json"),
    ];
    if !csrf.is_empty() {
        headers.push(("X-CSRF-Token", csrf));
    }
    http(addr, "POST", path, &headers, body.as_bytes()).await
}

/// The bytes of every file of the data directory of `config` (the database and its journal).
pub fn data_files(config: &Config) -> Vec<(String, Vec<u8>)> {
    std::fs::read_dir(&config.data_dir)
        .expect("the data directory")
        .filter_map(Result::ok)
        .filter(|e| e.path().is_file())
        .map(|e| {
            (
                e.path().display().to_string(),
                std::fs::read(e.path()).expect("a file"),
            )
        })
        .collect()
}

/// True when `haystack` holds the bytes of `needle`.
pub fn holds(haystack: &[u8], needle: &str) -> bool {
    haystack
        .windows(needle.len())
        .any(|w| w == needle.as_bytes())
}

/// A database of schema version 2 (change `online-images`) in `data_dir`, holding the board
/// `name` with one Post-it, stored by a server without owner accounts.
pub fn version_2_database(data_dir: &str, name: &str) {
    std::fs::create_dir_all(data_dir).expect("the data directory");
    let path = std::path::Path::new(data_dir).join("board-server.sqlite");
    let conn = rusqlite::Connection::open(path).expect("the database");
    conn.execute_batch(
        "CREATE TABLE documents (
           name TEXT PRIMARY KEY, seq INTEGER NOT NULL, seeds TEXT NOT NULL,
           content BLOB NOT NULL, updated INTEGER NOT NULL,
           owner TEXT NOT NULL DEFAULT ''
         );
         CREATE TABLE media (
           id TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL,
           bytes BLOB NOT NULL, created INTEGER NOT NULL, unused_since INTEGER
         );
         CREATE TABLE document_media (
           document TEXT NOT NULL, media TEXT NOT NULL, PRIMARY KEY (document, media)
         );
         PRAGMA user_version=2;",
    )
    .expect("the schema of version 2");
    let mut doc = board_model::Document::default();
    doc.shapes.push(super::post_it("old-1", 10.0));
    let folded = board_model::patch::fold(doc);
    let json = serde_json::to_vec(&folded).expect("JSON");
    let content = zstd::encode_all(json.as_slice(), 3).expect("compressed");
    conn.execute(
        "INSERT INTO documents (name, seq, seeds, content, updated) VALUES (?1, 1, '[]', ?2, 0)",
        rusqlite::params![name, content],
    )
    .expect("the old board");
}

/// A signed-in browser of the re-authentication tests (change `privacy-reauth-retention`): its
/// session cookie and the CSRF token of its session.
pub struct SignedOwner {
    pub cookie: String,
    pub csrf: String,
}

/// A sign-in of `identity` with `provider`: its session cookie and CSRF token.
pub async fn sign_in_identity(
    addr: SocketAddr,
    fake: &FakeProvider,
    provider: &str,
    identity: &Identity,
) -> SignedOwner {
    let cookie = sign_in_as(addr, fake, provider, "/", identity)
        .await
        .cookie();
    let csrf = session_of(addr, &cookie).await["csrf"]
        .as_str()
        .expect("a CSRF token")
        .to_owned();
    SignedOwner { cookie, csrf }
}

/// The start of a re-authentication with `provider` and the return path `back`, from a browser
/// holding `cookie` (none when empty): the status, the `Location` and the sign-in cookie
/// (`name=value`, empty when none was set).
pub async fn start_reauth(
    addr: SocketAddr,
    provider: &str,
    back: &str,
    cookie: &str,
) -> (u16, String, String) {
    let headers: Vec<(&str, &str)> = if cookie.is_empty() {
        Vec::new()
    } else {
        vec![("Cookie", cookie)]
    };
    let started = http(
        addr,
        "GET",
        &format!("/auth/{provider}/start?reauth=1&return={}", encode(back)),
        &headers,
        &[],
    )
    .await;
    let location = started.header("location").unwrap_or_default().to_owned();
    let signin = set_cookies(&started)
        .iter()
        .map(|c| c.split(';').next().unwrap_or_default().trim().to_owned())
        .find(|c| c.starts_with("__Host-ttufx_signin=") && c.len() > "__Host-ttufx_signin=".len())
        .unwrap_or_default();
    (started.status, location, signin)
}

/// `DELETE <path>` with `cookie`, the CSRF token `csrf` (none when empty), `origin` (none when
/// `None`), the `extra` headers and `body`: the status and the `code` of the answer (null when
/// none).
pub async fn delete_account(
    addr: SocketAddr,
    cookie: &str,
    csrf: &str,
    origin: Option<&str>,
    path: &str,
    extra: &[(&str, &str)],
    body: &str,
) -> (u16, serde_json::Value) {
    let mut headers = vec![("Cookie", cookie)];
    if !csrf.is_empty() {
        headers.push(("X-CSRF-Token", csrf));
    }
    if let Some(origin) = origin {
        headers.push(("Origin", origin));
    }
    headers.extend_from_slice(extra);
    let answer = http(addr, "DELETE", path, &headers, body.as_bytes()).await;
    let code = serde_json::from_slice::<serde_json::Value>(&answer.body)
        .map_or(serde_json::Value::Null, |v| v["code"].clone());
    (answer.status, code)
}

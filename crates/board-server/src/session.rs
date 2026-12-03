//! The session of a signed-in owner (change `owner-auth`, design D4): a random token in a
//! `__Host-` cookie, stored hashed; the cookies read from a request.

use axum::http::HeaderMap;
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use sha2::{Digest, Sha256};

/// The cookie of the session.
pub(crate) const SESSION_COOKIE: &str = "__Host-ttufx_session";
/// The cookie that binds a sign-in in progress to its browser (the `state`, design D3).
pub(crate) const SIGN_IN_COOKIE: &str = "__Host-ttufx_signin";
/// How long a sign-in in progress lives, in seconds (design D3).
pub(crate) const SIGN_IN_SECONDS: u64 = 600;

/// 32 random bytes of the OS in base64url: a session token, a CSRF token.
pub(crate) fn drawn_token() -> String {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the random source of the OS");
    URL_SAFE_NO_PAD.encode(bytes)
}

/// What the database keeps of a session token: its SHA-256.
pub(crate) fn token_hash(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

/// The value of cookie `name` in the `Cookie` headers of a request.
pub(crate) fn cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get_all(axum::http::header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
        .find(|(n, _)| *n == name)
        .map(|(_, v)| v.to_owned())
}

/// A `Set-Cookie` value of a protected cookie (design D4): host-only, `HttpOnly`, `Secure`,
/// `SameSite=Lax`, `Path=/`, for `max_age` seconds (0 clears it).
pub(crate) fn set_cookie(name: &str, value: &str, max_age: u64) -> String {
    format!("{name}={value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age={max_age}")
}

/// Now, in Unix seconds.
pub(crate) fn now_seconds() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
}

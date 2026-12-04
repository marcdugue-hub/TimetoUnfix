//! The session of a signed-in owner (change `owner-auth`, design D4): a random token in a
//! `__Host-` cookie, stored hashed; the cookies read from a request.

use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde_json::json;
use sha2::{Digest, Sha256};

use crate::Hub;
use crate::store::Session;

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

/// The session of the owner whose session cookie `headers` carry, if it is stored and its owner
/// still on the whitelist (design D4, D5).
pub(crate) async fn current(hub: &Hub, headers: &HeaderMap) -> Option<(String, Session)> {
    let token = cookie(headers, SESSION_COOKIE)?;
    let store = Arc::clone(&hub.store);
    let hash = token_hash(&token);
    let session = tokio::task::spawn_blocking(move || store.session(&hash))
        .await
        .ok()?
        .ok()??;
    // An address taken off the whitelist is no longer an owner (design D5).
    hub.whitelist
        .holds(&session.email_hash)
        .then_some((token, session))
}

/// The origin (`scheme://host[:port]`) of an address.
pub(crate) fn origin_of(url: &str) -> &str {
    let after = url.find("://").map_or(0, |at| at + 3);
    url[after..]
        .find('/')
        .map_or(url, |end| &url[..after + end])
}

/// True when the `Origin` of `headers` is the origin of the server's public address (design D4).
pub(crate) fn same_origin(hub: &Hub, headers: &HeaderMap) -> bool {
    let Some(public) = hub.config.public_url.as_deref() else {
        return false;
    };
    headers
        .get(header::ORIGIN)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|origin| origin == origin_of(public))
}

fn answer(status: StatusCode, body: serde_json::Value) -> Response {
    (
        status,
        [(header::CONTENT_TYPE, "application/json")],
        body.to_string(),
    )
        .into_response()
}

fn forbidden() -> Response {
    answer(StatusCode::FORBIDDEN, json!({ "code": "forbidden" }))
}

/// The session of a request that carries its CSRF token in `X-CSRF-Token` (design D4; the link
/// routes of change `guest-links` too); the origin is the caller's check.
pub(crate) async fn with_csrf(hub: &Hub, headers: &HeaderMap) -> Option<(String, Session)> {
    let (token, session) = current(hub, headers).await?;
    let csrf = headers.get("x-csrf-token").and_then(|v| v.to_str().ok())?;
    (csrf == session.csrf).then_some((token, session))
}

/// The session of a state-changing request (design D4): a stored session, its CSRF token in
/// `X-CSRF-Token`, and the server's origin; else `None`.
async fn checked(hub: &Hub, headers: &HeaderMap) -> Option<(String, Session)> {
    with_csrf(hub, headers)
        .await
        .filter(|_| same_origin(hub, headers))
}

/// `GET /auth/session` (design D3): whether the browser is signed in, its name and CSRF token,
/// and the providers of the server.
pub(crate) async fn info(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let providers: Vec<&str> = hub.config.providers.all().map(|(key, _)| key).collect();
    let body = match current(&hub, &headers).await {
        Some((_, session)) => json!({
            "signedIn": true,
            "name": session.name,
            "csrf": session.csrf,
            "providers": providers,
        }),
        None => json!({ "signedIn": false, "providers": providers }),
    };
    let mut response = answer(StatusCode::OK, body);
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/// `POST /auth/name` (design D3): the display name, trimmed, of 1 to 80 characters.
pub(crate) async fn rename(
    State(hub): State<Arc<Hub>>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let Some((_, session)) = checked(&hub, &headers).await else {
        return forbidden();
    };
    let name = serde_json::from_slice::<serde_json::Value>(&body)
        .ok()
        .and_then(|v| v["name"].as_str().map(|n| n.trim().to_owned()))
        .filter(|n| (1..=80).contains(&n.chars().count()));
    let Some(name) = name else {
        return answer(StatusCode::BAD_REQUEST, json!({ "code": "bad-name" }));
    };
    let store = Arc::clone(&hub.store);
    let owner = session.owner;
    let stored = name.clone();
    match tokio::task::spawn_blocking(move || store.rename(owner, &stored)).await {
        Ok(Ok(())) => answer(StatusCode::OK, json!({ "name": name })),
        _ => answer(
            StatusCode::SERVICE_UNAVAILABLE,
            json!({ "code": "unavailable" }),
        ),
    }
}

/// `POST /auth/sign-out` (design D3): the session ended on the server and its cookie cleared.
pub(crate) async fn sign_out(State(hub): State<Arc<Hub>>, headers: HeaderMap) -> Response {
    let Some((token, _)) = checked(&hub, &headers).await else {
        return forbidden();
    };
    let store = Arc::clone(&hub.store);
    let hash = token_hash(&token);
    if !matches!(
        tokio::task::spawn_blocking(move || store.end_session(&hash)).await,
        Ok(Ok(()))
    ) {
        return answer(
            StatusCode::SERVICE_UNAVAILABLE,
            json!({ "code": "unavailable" }),
        );
    }
    crate::log::info("sign-out", json!({}));
    let mut response = StatusCode::NO_CONTENT.into_response();
    if let Ok(value) = HeaderValue::from_str(&set_cookie(SESSION_COOKIE, "", 0)) {
        response.headers_mut().insert(header::SET_COOKIE, value);
    }
    response
}

/// True when the secrets `a` and `b` are equal, compared in constant time (change `guest-links`,
/// design D1).
pub(crate) fn same_secret(a: &str, b: &str) -> bool {
    // A length difference is public (every token has 43 characters); the bytes are folded whole.
    if a.len() != b.len() {
        return false;
    }
    let folded = a
        .bytes()
        .zip(b.bytes())
        .fold(0u8, |acc, (x, y)| acc | (x ^ y));
    std::hint::black_box(folded) == 0
}

#[cfg(test)]
mod tests {
    use super::same_secret;

    #[test]
    fn same_secret_of_equal_tokens_is_true() {
        let token = "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE";
        assert!(same_secret(token, &String::from(token)));
    }

    #[test]
    fn same_secret_of_one_differing_byte_is_false() {
        assert!(!same_secret(
            "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE",
            "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhF"
        ));
    }

    #[test]
    fn same_secret_of_another_length_is_false() {
        assert!(!same_secret(
            "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjhE",
            "Kle_q0rmuCQ5Ofo0rFdqEJwGbwSR0Wbsjg1ztn3vjh"
        ));
    }
}

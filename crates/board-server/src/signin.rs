//! The sign-in of the owners with OpenID Connect (change `owner-auth`, design D1, D3): the
//! routes `/auth/{provider}/start` and `/auth/{provider}/callback`, wired to the `openidconnect`
//! crate, which draws PKCE, `state` and `nonce` and checks the ID token (signature against the
//! provider's keys, issuer, audience, expiry, nonce). No hand-written token check.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::extract::{Path, RawQuery, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use openidconnect::core::{
    CoreAuthDisplay, CoreAuthPrompt, CoreAuthenticationFlow, CoreErrorResponseType,
    CoreGenderClaim, CoreJsonWebKey, CoreJweContentEncryptionAlgorithm, CoreJwsSigningAlgorithm,
    CoreProviderMetadata, CoreRevocableToken, CoreRevocationErrorResponse,
    CoreTokenIntrospectionResponse, CoreTokenType,
};
use openidconnect::{
    AdditionalClaims, AuthType, AuthorizationCode, Client, ClientId, ClientSecret, CsrfToken,
    EmptyExtraTokenFields, EndpointMaybeSet, EndpointNotSet, EndpointSet, IdTokenFields, IssuerUrl,
    JsonWebKeySet, Nonce, PkceCodeChallenge, PkceCodeVerifier, RedirectUrl, Scope,
    StandardErrorResponse, StandardTokenResponse, TokenResponse, reqwest,
};
use serde::{Deserialize, Serialize};

use crate::session::{
    SESSION_COOKIE, SIGN_IN_COOKIE, SIGN_IN_SECONDS, cookie, drawn_token, now_seconds, set_cookie,
    token_hash,
};
use crate::{Hub, log, whitelist};

/// The claims of Microsoft the server reads besides the standard ones (design D1, D2): the
/// tenant of the account and "email domain owner verified".
#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub(crate) struct Extra {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) tid: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) xms_edov: Option<serde_json::Value>,
}

impl AdditionalClaims for Extra {}

type Fields = IdTokenFields<
    Extra,
    EmptyExtraTokenFields,
    CoreGenderClaim,
    CoreJweContentEncryptionAlgorithm,
    CoreJwsSigningAlgorithm,
>;

/// The client of one provider, as `from_provider_metadata` builds it.
type OidcClient = Client<
    Extra,
    CoreAuthDisplay,
    CoreGenderClaim,
    CoreJweContentEncryptionAlgorithm,
    CoreJsonWebKey,
    CoreAuthPrompt,
    StandardErrorResponse<CoreErrorResponseType>,
    StandardTokenResponse<Fields, CoreTokenType>,
    CoreTokenIntrospectionResponse,
    CoreRevocableToken,
    CoreRevocationErrorResponse,
    EndpointSet,
    EndpointNotSet,
    EndpointNotSet,
    EndpointNotSet,
    EndpointMaybeSet,
    EndpointMaybeSet,
>;

/// The two providers the configuration may name.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Kind {
    Google,
    Microsoft,
}

impl Kind {
    fn of(key: &str) -> Option<Kind> {
        match key {
            "google" => Some(Kind::Google),
            "microsoft" => Some(Kind::Microsoft),
            _ => None,
        }
    }

    pub(crate) fn key(self) -> &'static str {
        match self {
            Kind::Google => "google",
            Kind::Microsoft => "microsoft",
        }
    }
}

/// A sign-in in progress (design D3), kept in memory under its `state`.
struct Pending {
    kind: Kind,
    nonce: Nonce,
    verifier: PkceCodeVerifier,
    back: String,
    until: Instant,
    /// A re-authentication (change `privacy-reauth-retention`, design D4): the session it is
    /// bound to. Kept server side only.
    reauth: Option<Reauth>,
    /// The server's Unix seconds at the start (design D11).
    started: i64,
}

/// The session a re-authentication is bound to (design D4): the hash of its token, its owner and
/// the email hash of that owner.
struct Reauth {
    token_hash: Vec<u8>,
    owner: i64,
    email_hash: Vec<u8>,
}

/// What a callback that passed did: a new session (its `Set-Cookie`), or a session made fresh.
enum Done {
    Session(String),
    Reauth,
}

/// The sign-ins in progress and the HTTP client of the providers.
pub(crate) struct SignIns {
    pending: Mutex<HashMap<String, Pending>>,
    http: reqwest::Client,
}

impl SignIns {
    pub(crate) fn new() -> SignIns {
        SignIns {
            pending: Mutex::new(HashMap::new()),
            // No redirect followed: the crate's advice against SSRF (design D1).
            http: reqwest::ClientBuilder::new()
                .redirect(reqwest::redirect::Policy::none())
                .build()
                .expect("an HTTP client"),
        }
    }
}

/// Why a sign-in did not open a session: refused (the answer of the provider or the whitelist),
/// or failed (the provider could not be reached).
enum Outcome {
    /// Refused, with the reason the log gives (never an address).
    Refused(&'static str),
    Failed,
}

/// The client of the provider `kind` of the configuration, built from its discovery document and
/// its key set (design D1). For Microsoft's multi-tenant endpoint, whose discovery names an issuer
/// template, the document is read without the crate's issuer equality check.
/// With the client, the issuer its discovery names (Microsoft's: a template with `{tenantid}`).
async fn client(hub: &Hub, kind: Kind) -> Result<(OidcClient, String), Outcome> {
    let config = &hub.config;
    let provider = match kind {
        Kind::Google => config.providers.google.as_ref(),
        Kind::Microsoft => config.providers.microsoft.as_ref(),
    }
    .ok_or(Outcome::Refused("not-configured"))?;
    let public = config
        .public_url
        .as_deref()
        .ok_or(Outcome::Refused("not-configured"))?;
    let issuer = IssuerUrl::new(provider.issuer.clone()).map_err(|_| Outcome::Failed)?;
    let http = &hub.sign_ins.http;
    let metadata = match kind {
        Kind::Google => CoreProviderMetadata::discover_async(issuer, http)
            .await
            .map_err(|_| Outcome::Failed)?,
        Kind::Microsoft => {
            let url = issuer
                .join(".well-known/openid-configuration")
                .map_err(|_| Outcome::Failed)?;
            let body = http
                .get(url)
                .send()
                .await
                .map_err(|_| Outcome::Failed)?
                .bytes()
                .await
                .map_err(|_| Outcome::Failed)?;
            let metadata: CoreProviderMetadata =
                serde_json::from_slice(&body).map_err(|_| Outcome::Failed)?;
            let keys = JsonWebKeySet::fetch_async(metadata.jwks_uri(), http)
                .await
                .map_err(|_| Outcome::Failed)?;
            metadata.set_jwks(keys)
        }
    };
    let redirect = RedirectUrl::new(format!(
        "{}/auth/{}/callback",
        public.trim_end_matches('/'),
        kind.key()
    ))
    .map_err(|_| Outcome::Failed)?;
    let named = metadata.issuer().as_str().to_owned();
    let client = OidcClient::from_provider_metadata(
        metadata,
        ClientId::new(provider.client_id.clone()),
        Some(ClientSecret::new(provider.client_secret.clone())),
    )
    .set_redirect_uri(redirect)
    .set_auth_type(AuthType::RequestBody);
    Ok((client, named))
}

/// The return path of a sign-in (design D3): a path of the server's own origin, else `/`.
///
/// The value is checked as given and once more decoded (a browser may decode it again): it starts
/// with a single `/` and holds no control character and no backslash. It is then resolved by a URL
/// parser against a fixed base, and only its path and query are kept when the origin is unchanged.
fn own_path(back: String) -> String {
    let plain = |text: &str| {
        text.starts_with('/')
            && !text.starts_with("//")
            && !text.chars().any(|c| c.is_control() || c == '\\')
    };
    if !plain(&back) || !plain(&decode(&back)) {
        return "/".to_owned();
    }
    let Ok(base) = openidconnect::url::Url::parse("http://own.invalid/") else {
        return "/".to_owned();
    };
    match base.join(&back) {
        Ok(url) if url.origin() == base.origin() => match url.query() {
            Some(query) => format!("{}?{query}", url.path()),
            None => url.path().to_owned(),
        },
        _ => "/".to_owned(),
    }
}

/// The value of `name` in a query string, percent-decoded.
pub(crate) fn query_value(query: Option<&str>, name: &str) -> Option<String> {
    query?
        .split('&')
        .filter_map(|pair| pair.split_once('=').or(Some((pair, ""))))
        .find(|(n, _)| *n == name)
        .map(|(_, v)| decode(v))
}

fn decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let hex = |b: u8| char::from(b).to_digit(16);
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => out.push(b' '),
            b'%' => {
                match (
                    bytes.get(i + 1).and_then(|&b| hex(b)),
                    bytes.get(i + 2).and_then(|&b| hex(b)),
                ) {
                    (Some(high), Some(low)) => {
                        out.push((high * 16 + low) as u8);
                        i += 2;
                    }
                    _ => out.push(b'%'),
                }
            }
            byte => out.push(byte),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// A redirect to `location` with the `Set-Cookie` values `cookies`.
fn redirect(location: &str, cookies: &[String]) -> Response {
    let mut response = StatusCode::SEE_OTHER.into_response();
    let headers = response.headers_mut();
    if let Ok(value) = HeaderValue::from_str(location) {
        headers.insert(header::LOCATION, value);
    }
    for c in cookies {
        if let Ok(value) = HeaderValue::from_str(c) {
            headers.append(header::SET_COOKIE, value);
        }
    }
    response
}

/// `GET /auth/{provider}/start?return=<path>` (design D3): a sign-in in progress, its cookie, and
/// the redirect to the provider.
pub(crate) async fn start(
    Path(provider): Path<String>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    let Some(kind) = Kind::of(&provider) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let back = own_path(query_value(query.as_deref(), "return").unwrap_or_default());
    // A re-authentication (change `privacy-reauth-retention`, design D4) is bound to the stored
    // session of the browser; without one it never reaches the provider.
    let reauth = if query_value(query.as_deref(), "reauth").as_deref() == Some("1") {
        let Some((token, session)) = crate::session::current(&hub, &headers).await else {
            log::info(
                "sign-in-refused",
                serde_json::json!({ "provider": kind.key(), "reason": "reauth-without-session" }),
            );
            let separator = if back.contains('?') { '&' } else { '?' };
            return redirect(&format!("{back}{separator}sign-in=refused"), &[]);
        };
        Some(Reauth {
            token_hash: token_hash(&token),
            owner: session.owner,
            email_hash: session.email_hash,
        })
    } else {
        None
    };
    let client = match client(&hub, kind).await {
        Ok((client, _)) => client,
        Err(Outcome::Refused(_)) => return StatusCode::NOT_FOUND.into_response(),
        Err(Outcome::Failed) => return StatusCode::BAD_GATEWAY.into_response(),
    };
    let (challenge, verifier) = PkceCodeChallenge::new_random_sha256();
    let mut request = client
        .authorize_url(
            CoreAuthenticationFlow::AuthorizationCode,
            CsrfToken::new_random,
            Nonce::new_random,
        )
        .add_scope(Scope::new("email".to_owned()))
        .add_scope(Scope::new("profile".to_owned()))
        .set_pkce_challenge(challenge);
    if reauth.is_some() {
        // `max_age` for both providers (the provider then returns `auth_time`); `prompt=login`
        // for Microsoft only, Google documents no such value (design D4).
        request = request.set_max_age(Duration::from_secs(hub.config.reauth_seconds));
        if kind == Kind::Microsoft {
            request = request.add_prompt(CoreAuthPrompt::Login);
        }
    }
    let (url, state, nonce) = request.url();
    {
        let mut pending = hub.sign_ins.pending.lock().expect("the sign-ins");
        let now = Instant::now();
        pending.retain(|_, p| p.until > now);
        if pending.len() >= hub.config.max_pending_sign_ins {
            return StatusCode::SERVICE_UNAVAILABLE.into_response();
        }
        pending.insert(
            state.secret().clone(),
            Pending {
                kind,
                nonce,
                verifier,
                back,
                until: now + Duration::from_secs(SIGN_IN_SECONDS),
                reauth,
                started: now_seconds(),
            },
        );
    }
    redirect(
        url.as_str(),
        &[set_cookie(SIGN_IN_COOKIE, state.secret(), SIGN_IN_SECONDS)],
    )
}

/// `GET /auth/{provider}/callback` (design D3): the code exchanged, the ID token checked by the
/// crate, the owner found or made, the session opened, and the redirect to the return path.
pub(crate) async fn callback(
    Path(provider): Path<String>,
    RawQuery(query): RawQuery,
    headers: HeaderMap,
    State(hub): State<Arc<Hub>>,
) -> Response {
    let Some(kind) = Kind::of(&provider) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let state = query_value(query.as_deref(), "state").unwrap_or_default();
    let code = query_value(query.as_deref(), "code").unwrap_or_default();
    let pending = {
        let mut pending = hub.sign_ins.pending.lock().expect("the sign-ins");
        pending.remove(&state)
    };
    let clear = set_cookie(SIGN_IN_COOKIE, "", 0);
    let Some(pending) = pending.filter(|p| p.kind == kind && p.until > Instant::now()) else {
        log::info(
            "sign-in-refused",
            serde_json::json!({ "provider": kind.key(), "reason": "state" }),
        );
        return redirect("/?sign-in=refused", &[clear]);
    };
    let back = pending.back.clone();
    // The sign-in cookie binds the state to the browser that started it (login CSRF, design D3).
    let outcome = if cookie(&headers, SIGN_IN_COOKIE).as_deref() == Some(state.as_str()) {
        let browser = cookie(&headers, SESSION_COOKIE).map(|t| token_hash(&t));
        signed_in(&hub, kind, code, pending, browser).await
    } else {
        Err(Outcome::Refused("browser"))
    };
    match outcome {
        Ok(Done::Session(session)) => {
            log::info("sign-in", serde_json::json!({ "provider": kind.key() }));
            redirect(&back, &[clear, session])
        }
        // No new session nor cookie: the bound session was made fresh (design D4).
        Ok(Done::Reauth) => {
            log::info("reauth", serde_json::json!({ "provider": kind.key() }));
            redirect(&back, &[clear])
        }
        Err(outcome) => {
            // The provider and the reason only: never an address (design D5).
            let marker = match outcome {
                Outcome::Refused(reason) => {
                    log::info(
                        "sign-in-refused",
                        serde_json::json!({ "provider": kind.key(), "reason": reason }),
                    );
                    "sign-in=refused"
                }
                Outcome::Failed => {
                    log::warn(
                        "sign-in-failed",
                        serde_json::json!({ "provider": kind.key() }),
                    );
                    "sign-in=failed"
                }
            };
            let separator = if back.contains('?') { '&' } else { '?' };
            redirect(&format!("{back}{separator}{marker}"), &[clear])
        }
    }
}

/// The exchange of `code` and the checks of the ID token; the `Set-Cookie` of the new session, or
/// for a re-authentication the bound session made fresh (design D4). `browser` is the hash of the
/// session cookie the browser of the callback carries.
async fn signed_in(
    hub: &Hub,
    kind: Kind,
    code: String,
    pending: Pending,
    browser: Option<Vec<u8>>,
) -> Result<Done, Outcome> {
    let (client, issuer) = client(hub, kind).await?;
    let answer = client
        .exchange_code(AuthorizationCode::new(code))
        .map_err(|_| Outcome::Failed)?
        .set_pkce_verifier(pending.verifier)
        .request_async(&hub.sign_ins.http)
        .await
        .map_err(|_| Outcome::Refused("token-exchange"))?;
    let token = answer.id_token().ok_or(Outcome::Refused("no-id-token"))?;
    let mut verifier = client.id_token_verifier();
    if kind == Kind::Microsoft {
        // The multi-tenant issuer is a template (design D1).
        verifier = verifier.require_issuer_match(false);
    }
    let claims = token
        .claims(&verifier, &pending.nonce)
        .map_err(|_| Outcome::Refused("token"))?;
    // The time of the credential entry at the provider, read after the crate's checks; a time
    // more than a minute ahead is refused. Stored as is, or unknown: never the time of the
    // callback (change `privacy-reauth-retention`, design D2).
    let auth_time = claims.auth_time().map(|t| t.timestamp());
    if auth_time.is_some_and(|t| t > now_seconds() + 60) {
        return Err(Outcome::Refused("auth-time"));
    }
    if kind == Kind::Microsoft {
        // The issuer must be the template with the tenant of the token (design D1).
        let tenant = claims
            .additional_claims()
            .tid
            .as_deref()
            .ok_or(Outcome::Refused("tenant"))?;
        if claims.issuer().as_str() != issuer.replace("{tenantid}", tenant) {
            return Err(Outcome::Refused("tenant"));
        }
    }
    if !verified(kind, claims.email_verified(), claims.additional_claims()) {
        return Err(Outcome::Refused("unverified"));
    }
    let email = claims
        .email()
        .ok_or(Outcome::Refused("no-email"))?
        .as_str()
        .to_owned();
    let subject = claims.subject().as_str().to_owned();
    let name = claims
        .name()
        .and_then(|n| n.get(None))
        .map(|n| n.as_str().to_owned())
        .unwrap_or_else(|| "Owner".to_owned());
    // The given name names the default folder (change `board-folders`, design D3): trimmed, cut
    // to `max_title_chars`, a blank one as none. Kept nowhere else, never logged.
    let given_name: Option<String> = claims
        .given_name()
        .and_then(|n| n.get(None))
        .map(|n| {
            n.as_str()
                .trim()
                .chars()
                .take(hub.config.max_title_chars)
                .collect::<String>()
        })
        .filter(|n| !n.is_empty());
    let hash = whitelist::email_hash(hub.store.salt(), &email);
    if !hub.whitelist.holds(&hash) {
        return Err(Outcome::Refused("not-on-whitelist"));
    }
    if let Some(reauth) = pending.reauth {
        // The time of the re-authentication: `auth_time`, else the start (design D11).
        let at = auth_time.unwrap_or(pending.started);
        return made_fresh(hub, reauth, &hash, browser, at).await;
    }
    let store = Arc::clone(&hub.store);
    let token = drawn_token();
    let csrf = drawn_token();
    let expires = now_seconds() + hub.config.session_seconds as i64;
    let stored_hash = token_hash(&token);
    let provider = kind.key();
    tokio::task::spawn_blocking(move || {
        let owner =
            store.owner_signed_in(provider, &subject, &hash, &name, given_name.as_deref())?;
        store.create_session(&stored_hash, owner, &csrf, expires, provider, auth_time)
    })
    .await
    .map_err(|_| Outcome::Failed)?
    .map_err(|_| Outcome::Failed)?;
    Ok(Done::Session(set_cookie(
        SESSION_COOKIE,
        &token,
        hub.config.session_seconds,
    )))
}

/// The callback of a re-authentication that passed every check of a sign-in (change
/// `privacy-reauth-retention`, design D4, D11): the browser carries the bound session, the token
/// confirms the bound account, and `at`, the time of the re-authentication, is no older than
/// `reauth_seconds`; then the bound session is made fresh from `at` (design D2, read by the
/// deletion, design D3). No session opened, no owner nor identity changed.
async fn made_fresh(
    hub: &Hub,
    reauth: Reauth,
    hash: &[u8],
    browser: Option<Vec<u8>>,
    at: i64,
) -> Result<Done, Outcome> {
    // The browser of the callback carries the bound session.
    if browser.as_deref() != Some(reauth.token_hash.as_slice()) {
        return Err(Outcome::Refused("browser"));
    }
    // The same account, never another one, even a whitelisted one.
    if hash != reauth.email_hash.as_slice() {
        return Err(Outcome::Refused("other-account"));
    }
    if now_seconds() - at > hub.config.reauth_seconds as i64 {
        return Err(Outcome::Refused("stale"));
    }
    let store = Arc::clone(&hub.store);
    let refreshed = tokio::task::spawn_blocking(move || {
        store.refresh_session(&reauth.token_hash, reauth.owner, at)
    })
    .await
    .map_err(|_| Outcome::Failed)?
    .map_err(|_| Outcome::Failed)?;
    // A session ended, expired or deleted between the start and the callback changes nothing.
    if refreshed {
        Ok(Done::Reauth)
    } else {
        Err(Outcome::Refused("browser"))
    }
}

/// True when the provider `kind` states the address of the token verified (design D2).
pub(crate) fn verified(kind: Kind, email_verified: Option<bool>, extra: &Extra) -> bool {
    match kind {
        Kind::Google => email_verified == Some(true),
        // A work tenant may set any address on its users: only "email domain owner verified"
        // counts; the addresses of personal Microsoft accounts are verified by Microsoft.
        Kind::Microsoft => {
            let edov = matches!(&extra.xms_edov, Some(serde_json::Value::Bool(true)))
                || matches!(&extra.xms_edov, Some(serde_json::Value::String(s)) if s == "true" || s == "1")
                || matches!(&extra.xms_edov, Some(serde_json::Value::Number(n)) if n.as_u64() == Some(1));
            edov || extra.tid.as_deref() == Some(PERSONAL_TENANT)
        }
    }
}

/// The tenant of the personal Microsoft accounts (design D2).
const PERSONAL_TENANT: &str = "9188040d-6c67-4c5b-b112-36a304b66dad";

#[cfg(test)]
mod tests {
    use super::{Extra, Kind, verified};

    fn microsoft(tid: Option<&str>, xms_edov: Option<serde_json::Value>) -> Extra {
        Extra {
            tid: tid.map(str::to_owned),
            xms_edov,
        }
    }

    const WORK: &str = "0f0f0f0f-0000-4000-8000-00000000c0de";
    const PERSONAL: &str = "9188040d-6c67-4c5b-b112-36a304b66dad";

    #[test]
    fn google_trusts_email_verified_only() {
        let none = Extra::default();
        assert!(verified(Kind::Google, Some(true), &none));
        assert!(!verified(Kind::Google, Some(false), &none));
        assert!(!verified(Kind::Google, None, &none));
    }

    #[test]
    fn a_microsoft_work_account_needs_xms_edov() {
        let yes = microsoft(Some(WORK), Some(serde_json::json!(true)));
        assert!(verified(Kind::Microsoft, None, &yes));
        assert!(!verified(
            Kind::Microsoft,
            None,
            &microsoft(Some(WORK), None)
        ));
        let no = microsoft(Some(WORK), Some(serde_json::json!(false)));
        assert!(!verified(Kind::Microsoft, None, &no));
        // `email_verified` of a work tenant is not trusted (design D2).
        assert!(!verified(
            Kind::Microsoft,
            Some(true),
            &microsoft(Some(WORK), None)
        ));
    }

    #[test]
    fn a_personal_microsoft_account_is_verified() {
        assert!(verified(
            Kind::Microsoft,
            None,
            &microsoft(Some(PERSONAL), None)
        ));
    }

    #[test]
    fn a_microsoft_token_without_claims_is_not_verified() {
        assert!(!verified(Kind::Microsoft, None, &microsoft(None, None)));
    }
}

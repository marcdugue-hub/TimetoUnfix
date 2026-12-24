//! A fake OpenID Connect provider for the tests of `owner-auth` (design D9): the real
//! `openidconnect` client of board-server talks to it as to Google or Microsoft. It draws an RSA
//! key at start, serves the discovery documents, the key set, an authorization form that a test
//! fills like a person (or posts), and the token endpoint. Two issuers: `/google`, and
//! `/microsoft/common/v2.0` whose discovery names the issuer template `{tenantid}` like
//! Microsoft's. Never shipped, never calls a real provider, holds no committed key.

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{Arc, Mutex};

use axum::extract::{Form, Query, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use rsa::pkcs1v15::SigningKey;
use rsa::sha2::{Digest, Sha256};
use rsa::signature::{SignatureEncoding, Signer};
use rsa::traits::PublicKeyParts;
use rsa::{RsaPrivateKey, RsaPublicKey};
use serde_json::{Value, json};

/// The tenant of the personal Microsoft accounts.
pub const PERSONAL_TENANT: &str = "9188040d-6c67-4c5b-b112-36a304b66dad";
/// The work tenant the form proposes.
pub const WORK_TENANT: &str = "0f0f0f0f-0000-4000-8000-00000000c0de";
/// The tenant named by the issuer of the fault `issuer-other-tenant`.
pub const OTHER_TENANT: &str = "ffffffff-0000-4000-8000-0000000bad00";
/// The `kid` of the published key (the rogue key of `wrong-signature` uses it too).
const KID: &str = "fake-key";

/// The two kinds of provider the fake plays.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Google,
    Microsoft,
}

impl Kind {
    /// The path of the issuer of this kind under the base address.
    fn path(self) -> &'static str {
        match self {
            Kind::Google => "/google",
            Kind::Microsoft => "/microsoft/common/v2.0",
        }
    }
}

/// A running fake provider.
pub struct FakeProvider {
    /// Its base address, `http://127.0.0.1:<port>`.
    pub url: String,
    pub address: SocketAddr,
}

impl FakeProvider {
    /// The issuer of `kind` as the configuration of board-server names it.
    pub fn issuer(&self, kind: Kind) -> String {
        format!("{}{}", self.url, kind.path())
    }
}

/// What a person types in the authorization form (design D9).
#[derive(Clone, Debug)]
pub struct Identity {
    pub email: String,
    /// The provider's subject id; empty, derived from the address.
    pub subject: String,
    /// The `name` claim; empty, no claim.
    pub name: String,
    /// The `given_name` claim; empty, no claim (change `board-folders`, design D3).
    pub given_name: String,
    /// Google: `email_verified`; Microsoft: `xms_edov` (left out when false).
    pub verified: bool,
    /// The Microsoft tenant (`tid`).
    pub tenant: String,
    /// `none`, `wrong-audience`, `wrong-signature`, `wrong-nonce` or `issuer-other-tenant`.
    pub fault: String,
    /// The age of the `auth_time` claim in seconds (negative: in the future); `None`, no claim
    /// (design D8 of privacy-reauth-retention). `Some(0)` by default: the person signed in now.
    pub auth_age: Option<i64>,
}

impl Identity {
    /// A verified identity of `email`, in the work tenant, without fault.
    pub fn of(email: &str) -> Identity {
        Identity {
            email: email.to_owned(),
            subject: String::new(),
            name: String::new(),
            given_name: String::new(),
            verified: true,
            tenant: WORK_TENANT.to_owned(),
            fault: "none".to_owned(),
            auth_age: Some(0),
        }
    }

    /// The fields of the form, URL-encoded, to append to the query of the authorization request.
    pub fn form_fields(&self) -> String {
        let mut out = format!(
            "email={}&subject={}&name={}&tenant={}&fault={}",
            encode(&self.email),
            encode(&self.subject),
            encode(&self.name),
            encode(&self.tenant),
            encode(&self.fault)
        );
        if !self.given_name.is_empty() {
            out.push_str(&format!("&given_name={}", encode(&self.given_name)));
        }
        if self.verified {
            out.push_str("&verified=on");
        }
        match self.auth_age {
            Some(0) => {}
            Some(age) => out.push_str(&format!("&auth_age={age}")),
            None => out.push_str("&auth_age=none"),
        }
        out
    }
}

/// One authorization granted, waiting for its code to be exchanged.
struct Grant {
    kind: Kind,
    client_id: String,
    redirect_uri: String,
    challenge: String,
    nonce: String,
    form: HashMap<String, String>,
}

struct Fake {
    base: String,
    key: SigningKey<Sha256>,
    rogue: SigningKey<Sha256>,
    public: RsaPublicKey,
    grants: Mutex<HashMap<String, Grant>>,
}

/// Starts a fake provider on a free port of the loopback interface, on the current runtime.
pub async fn start() -> std::io::Result<FakeProvider> {
    start_on(0).await
}

/// Starts a fake provider on `port` of the loopback interface (0 picks a free one).
pub async fn start_on(port: u16) -> std::io::Result<FakeProvider> {
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await?;
    let address = listener.local_addr()?;
    let url = format!("http://{address}");
    let fake = Arc::new(Fake::new(url.clone())?);
    let mut app = Router::new().route("/jwks", get(jwks));
    for kind in [Kind::Google, Kind::Microsoft] {
        let path = kind.path();
        app = app
            .route(
                &format!("{path}/.well-known/openid-configuration"),
                get(move |state| discovery(state, kind)),
            )
            .route(
                &format!("{path}/authorize"),
                get(form).post(move |state, fields| authorize(state, kind, fields)),
            )
            .route(&format!("{path}/token"), axum::routing::post(token));
    }
    let app = app.with_state(fake);
    tokio::spawn(async move {
        let _ = axum::serve(listener, app).await;
    });
    Ok(FakeProvider { url, address })
}

impl Fake {
    fn new(base: String) -> std::io::Result<Fake> {
        let mut rng = rsa::rand_core::OsRng;
        let drawn = |rng: &mut rsa::rand_core::OsRng| {
            RsaPrivateKey::new(rng, 2048).map_err(|e| std::io::Error::other(e.to_string()))
        };
        let private = drawn(&mut rng)?;
        let public = private.to_public_key();
        let rogue = drawn(&mut rng)?;
        Ok(Fake {
            base,
            key: SigningKey::new(private),
            rogue: SigningKey::new(rogue),
            public,
            grants: Mutex::new(HashMap::new()),
        })
    }

    fn issuer(&self, kind: Kind) -> String {
        format!("{}{}", self.base, kind.path())
    }

    /// A compact JWS (RS256) of `claims`, signed by `key`.
    fn sign(&self, claims: &Value, key: &SigningKey<Sha256>) -> String {
        let head = json!({ "alg": "RS256", "kid": KID, "typ": "JWT" });
        let signed = format!(
            "{}.{}",
            URL_SAFE_NO_PAD.encode(head.to_string()),
            URL_SAFE_NO_PAD.encode(claims.to_string())
        );
        let signature = key.sign(signed.as_bytes()).to_bytes();
        format!("{signed}.{}", URL_SAFE_NO_PAD.encode(signature))
    }

    /// The ID token of `grant` (design D9), with the fault its form chose.
    fn id_token(&self, grant: &Grant) -> String {
        let field = |name: &str| grant.form.get(name).map(String::as_str).unwrap_or("");
        let fault = field("fault");
        let email = field("email");
        let subject = match field("subject") {
            "" => subject_of(email),
            given => given.to_owned(),
        };
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs());
        let audience = if fault == "wrong-audience" {
            "another-client".to_owned()
        } else {
            grant.client_id.clone()
        };
        let nonce = if fault == "wrong-nonce" {
            "another-nonce".to_owned()
        } else {
            grant.nonce.clone()
        };
        let verified = field("verified") == "on";
        let mut claims = json!({
            "sub": subject,
            "aud": audience,
            "iat": now,
            "exp": now + 600,
            "nonce": nonce,
            "email": email,
        });
        match grant.kind {
            Kind::Google => {
                claims["iss"] = json!(self.issuer(Kind::Google));
                claims["email_verified"] = json!(verified);
            }
            Kind::Microsoft => {
                let tenant = match field("tenant") {
                    "" => WORK_TENANT,
                    given => given,
                };
                let named = if fault == "issuer-other-tenant" {
                    OTHER_TENANT
                } else {
                    tenant
                };
                claims["iss"] = json!(format!("{}/microsoft/{named}/v2.0", self.base));
                claims["tid"] = json!(tenant);
                if verified {
                    claims["xms_edov"] = json!(true);
                }
            }
        }
        if !field("name").is_empty() {
            claims["name"] = json!(field("name"));
        }
        if !field("given_name").is_empty() {
            claims["given_name"] = json!(field("given_name"));
        }
        // `auth_age`: empty, now; `none`, no claim; a whole number, that many seconds ago.
        match field("auth_age").trim() {
            "" => claims["auth_time"] = json!(now),
            "none" => {}
            age => {
                let age: i64 = age.parse().unwrap_or(0);
                claims["auth_time"] = json!(now as i64 - age);
            }
        }
        let key = if fault == "wrong-signature" {
            &self.rogue
        } else {
            &self.key
        };
        self.sign(&claims, key)
    }
}

/// A subject id derived from an address, so that the address itself is never the subject (an
/// FNV-1a hash of it).
fn subject_of(email: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in email.trim().to_lowercase().bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    format!("subject-{hash:016x}")
}

/// Percent-encodes `text` for a query (every byte but the unreserved ones).
pub fn encode(text: &str) -> String {
    text.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                char::from(b).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

async fn discovery(State(fake): State<Arc<Fake>>, kind: Kind) -> Json<Value> {
    let endpoint = format!("{}{}", fake.base, kind.path());
    let issuer = match kind {
        Kind::Google => fake.issuer(kind),
        // Microsoft's multi-tenant endpoint names a template, not its own issuer (design D1).
        Kind::Microsoft => format!("{}/microsoft/{{tenantid}}/v2.0", fake.base),
    };
    Json(json!({
        "issuer": issuer,
        "authorization_endpoint": format!("{endpoint}/authorize"),
        "token_endpoint": format!("{endpoint}/token"),
        "jwks_uri": format!("{}/jwks", fake.base),
        "response_types_supported": ["code"],
        "subject_types_supported": ["public", "pairwise"],
        "id_token_signing_alg_values_supported": ["RS256"],
        "scopes_supported": ["openid", "email", "profile"],
        "token_endpoint_auth_methods_supported": ["client_secret_post", "client_secret_basic"],
        "claims_supported": ["sub", "iss", "aud", "exp", "iat", "nonce", "email", "name", "given_name", "auth_time"],
        "code_challenge_methods_supported": ["S256"],
    }))
}

async fn jwks(State(fake): State<Arc<Fake>>) -> Json<Value> {
    Json(json!({
        "keys": [{
            "kty": "RSA",
            "use": "sig",
            "alg": "RS256",
            "kid": KID,
            "n": URL_SAFE_NO_PAD.encode(fake.public.n().to_bytes_be()),
            "e": URL_SAFE_NO_PAD.encode(fake.public.e().to_bytes_be()),
        }]
    }))
}

/// The authorization form (design D9): the request kept in hidden fields, the identity typed.
async fn form(Query(request): Query<HashMap<String, String>>) -> Html<String> {
    let hidden: String = request
        .iter()
        .map(|(name, value)| {
            format!(
                "<input type=\"hidden\" name=\"{}\" value=\"{}\">",
                escape(name),
                escape(value)
            )
        })
        .collect();
    Html(format!(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Fake provider</title></head>\
         <body><h1>Fake provider</h1><form method=\"post\">{hidden}\
         <p><label>E-mail <input name=\"email\" type=\"text\"></label></p>\
         <p><label>Subject <input name=\"subject\" type=\"text\"></label></p>\
         <p><label>Name <input name=\"name\" type=\"text\"></label></p>\
         <p><label>Given name <input name=\"given_name\" type=\"text\"></label></p>\
         <p><label><input name=\"verified\" type=\"checkbox\" checked> Verified</label></p>\
         <p><label>Tenant <input name=\"tenant\" type=\"text\" value=\"{WORK_TENANT}\"></label></p>\
         <p><label>Auth age <input name=\"auth_age\" type=\"text\"></label></p>\
         <p><label>Fault <select name=\"fault\">\
         <option value=\"none\">none</option>\
         <option value=\"wrong-audience\">wrong audience</option>\
         <option value=\"wrong-signature\">wrong signature</option>\
         <option value=\"wrong-nonce\">wrong nonce</option>\
         <option value=\"issuer-other-tenant\">issuer of another tenant</option>\
         </select></label></p>\
         <p><button type=\"submit\">Continue</button></p></form></body></html>"
    ))
}

/// The person confirmed the form: a code, and the redirect to the client with its state.
async fn authorize(
    State(fake): State<Arc<Fake>>,
    kind: Kind,
    Form(fields): Form<HashMap<String, String>>,
) -> Response {
    let field = |name: &str| fields.get(name).cloned().unwrap_or_default();
    let redirect_uri = field("redirect_uri");
    if redirect_uri.is_empty() || field("response_type") != "code" {
        return (StatusCode::BAD_REQUEST, "a code request").into_response();
    }
    let code = random_hex();
    let state = field("state");
    let grant = Grant {
        kind,
        client_id: field("client_id"),
        redirect_uri: redirect_uri.clone(),
        challenge: field("code_challenge"),
        nonce: field("nonce"),
        form: fields,
    };
    fake.grants
        .lock()
        .expect("the grants")
        .insert(code.clone(), grant);
    let separator = if redirect_uri.contains('?') { '&' } else { '?' };
    let location = format!(
        "{redirect_uri}{separator}code={}&state={}",
        encode(&code),
        encode(&state)
    );
    let mut response = StatusCode::SEE_OTHER.into_response();
    if let Ok(value) = HeaderValue::from_str(&location) {
        response.headers_mut().insert(header::LOCATION, value);
    }
    response
}

/// The token endpoint: the code exchanged once, with its PKCE verifier, for an ID token.
async fn token(
    State(fake): State<Arc<Fake>>,
    Form(fields): Form<HashMap<String, String>>,
) -> Response {
    let field = |name: &str| fields.get(name).cloned().unwrap_or_default();
    let refused = |error: &str| (StatusCode::BAD_REQUEST, Json(json!({ "error": error })));
    if field("grant_type") != "authorization_code" {
        return refused("unsupported_grant_type").into_response();
    }
    let Some(grant) = fake
        .grants
        .lock()
        .expect("the grants")
        .remove(&field("code"))
    else {
        return refused("invalid_grant").into_response();
    };
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(field("code_verifier").as_bytes()));
    if challenge != grant.challenge || field("redirect_uri") != grant.redirect_uri {
        return refused("invalid_grant").into_response();
    }
    Json(json!({
        "access_token": random_hex(),
        "token_type": "Bearer",
        "expires_in": 600,
        "id_token": fake.id_token(&grant),
    }))
    .into_response()
}

fn random_hex() -> String {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).expect("the random source of the OS");
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

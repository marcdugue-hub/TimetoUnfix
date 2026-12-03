//! The fake provider is tooling, not product behavior (owner-auth, task 3.2): a smoke test that
//! its discovery names its key set and that an ID token it issues verifies against that set.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use board_oidc_fake::{Identity, Kind, encode, start};
use rsa::pkcs1v15::{Signature, VerifyingKey};
use rsa::sha2::{Digest, Sha256};
use rsa::signature::Verifier;
use rsa::{BigUint, RsaPublicKey};
use serde_json::Value;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

/// One HTTP/1.1 request; the head and the body of the answer.
async fn http(
    addr: std::net::SocketAddr,
    method: &str,
    path: &str,
    body: &str,
) -> (String, String) {
    let mut tcp = tokio::net::TcpStream::connect(addr)
        .await
        .expect("a connection");
    let head = format!(
        "{method} {path} HTTP/1.1\r\nHost: {addr}\r\nConnection: close\r\n\
         Content-Type: application/x-www-form-urlencoded\r\nContent-Length: {}\r\n\r\n{body}",
        body.len()
    );
    tcp.write_all(head.as_bytes()).await.expect("sent");
    let mut raw = String::new();
    tcp.read_to_string(&mut raw).await.expect("an answer");
    let (head, body) = raw.split_once("\r\n\r\n").expect("an HTTP answer");
    (head.to_owned(), body.to_owned())
}

fn json(body: &str) -> Value {
    serde_json::from_str(body).unwrap_or_else(|_| panic!("JSON, got {body:?}"))
}

#[tokio::test]
async fn the_fake_provider_issues_tokens_its_key_set_verifies() {
    let fake = start().await.expect("the fake starts");
    let issuer = fake.issuer(Kind::Google);
    let path = issuer.trim_start_matches(&fake.url);
    let (_, body) = http(
        fake.address,
        "GET",
        &format!("{path}/.well-known/openid-configuration"),
        "",
    )
    .await;
    let discovery = json(&body);
    assert_eq!(discovery["issuer"], issuer);
    assert_eq!(discovery["jwks_uri"], format!("{}/jwks", fake.url));
    let (_, body) = http(fake.address, "GET", "/jwks", "").await;
    let key = &json(&body)["keys"][0];
    let number = |name: &str| {
        BigUint::from_bytes_be(
            &URL_SAFE_NO_PAD
                .decode(key[name].as_str().expect(name))
                .expect("base64"),
        )
    };
    let public = RsaPublicKey::new(number("n"), number("e")).expect("an RSA key");

    let verifier = "a-verifier-of-the-client-long-enough-for-pkce-0123456789";
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let redirect = "http://127.0.0.1:1/auth/google/callback";
    let request = format!(
        "response_type=code&client_id=client&redirect_uri={}&state=s1&nonce=n1&\
         code_challenge={challenge}&code_challenge_method=S256&{}",
        encode(redirect),
        Identity::of("owner@example.test").form_fields()
    );
    let (head, _) = http(fake.address, "POST", &format!("{path}/authorize"), &request).await;
    let location = head
        .lines()
        .find_map(|l| l.strip_prefix("location: "))
        .expect("a redirect");
    assert!(
        location.starts_with(redirect) && location.contains("state=s1"),
        "{location}"
    );
    let code = location
        .split("code=")
        .nth(1)
        .and_then(|c| c.split('&').next())
        .expect("a code");
    let exchange = format!(
        "grant_type=authorization_code&code={code}&redirect_uri={}&code_verifier={verifier}",
        encode(redirect)
    );
    let (_, body) = http(fake.address, "POST", &format!("{path}/token"), &exchange).await;
    let token = json(&body)["id_token"]
        .as_str()
        .expect("an ID token")
        .to_owned();
    let (signed, signature) = token.rsplit_once('.').expect("a JWS");
    let signature = Signature::try_from(
        URL_SAFE_NO_PAD
            .decode(signature)
            .expect("base64")
            .as_slice(),
    )
    .expect("a signature");
    VerifyingKey::<Sha256>::new(public)
        .verify(signed.as_bytes(), &signature)
        .expect("the token verifies against the published key set");
    let claims = json(
        &String::from_utf8(
            URL_SAFE_NO_PAD
                .decode(signed.split('.').nth(1).expect("claims"))
                .expect("base64"),
        )
        .expect("UTF-8"),
    );
    assert_eq!(claims["aud"], "client");
    assert_eq!(claims["nonce"], "n1");
    assert_eq!(claims["email_verified"], true);
}

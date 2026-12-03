//! Owners sign in with Google or Microsoft through OpenID Connect done by the server (change
//! `owner-auth`, design D1 to D5), against the fake provider of the tests. Each test names its
//! requirement and scenario in its doc line.

mod common;

use board_oidc_fake::{Identity, start as fake_provider};
use common::auth::*;
use common::*;

/// Owners sign in with Google or Microsoft › A sign-in through either provider opens the owner role
#[tokio::test]
async fn owners_sign_in_with_google_or_microsoft_a_sign_in_through_either_provider_opens_the_owner_role()
 {
    let fake = fake_provider().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["ada@example.test", "grace@example.test"]);
    let origin = origin(&config);
    let addr = start(config).await;
    let first = sign_in_as(
        addr,
        &fake,
        "google",
        "/?board=a",
        &Identity::of("ada@example.test"),
    )
    .await;
    assert_eq!(first.location, "/?board=a");
    let second = sign_in_as(
        addr,
        &fake,
        "microsoft",
        "/?board=b",
        &Identity::of("grace@example.test"),
    )
    .await;
    assert_eq!(second.location, "/?board=b");
    let (_a, welcome) = owner_join(addr, "a", &first.cookie(), &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let (_b, welcome) = owner_join(addr, "b", &second.cookie(), &origin).await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
}

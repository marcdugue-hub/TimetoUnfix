//! The addresses of the owners (change `owner-auth`, design D5): never stored in clear, only
//! their hash salted with a secret of the server.

use hmac::{Hmac, Mac};
use sha2::Sha256;

use crate::config::normalised;

/// The salted hash of an address: HMAC-SHA256 of the address trimmed and in lowercase, keyed by
/// the salt of the server (design D5).
pub(crate) fn email_hash(salt: &[u8], email: &str) -> Vec<u8> {
    let mut mac = Hmac::<Sha256>::new_from_slice(salt).expect("HMAC takes a key of any size");
    mac.update(normalised(email).as_bytes());
    mac.finalize().into_bytes().to_vec()
}

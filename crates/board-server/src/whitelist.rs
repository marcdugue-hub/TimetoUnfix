//! The addresses of the owners (change `owner-auth`, design D5): never stored in clear, only
//! their hash salted with a secret of the server.

use std::collections::HashMap;

use hmac::{Hmac, Mac};
use sha2::Sha256;

use crate::config::{Config, normalised};

/// The whitelist of the configuration by the salted hash of its addresses, made at start (design
/// D5): the index of each entry in the configuration.
pub(crate) struct Whitelist {
    entries: HashMap<Vec<u8>, usize>,
    /// The address hash of the admin entry, owner of the documents made before sign-in.
    admin: Option<Vec<u8>>,
}

impl Whitelist {
    pub(crate) fn new(config: &Config, salt: &[u8]) -> Whitelist {
        Whitelist {
            admin: config
                .owners
                .iter()
                .find(|o| o.admin)
                .map(|o| email_hash(salt, &o.email)),
            entries: config
                .owners
                .iter()
                .enumerate()
                .map(|(i, entry)| (email_hash(salt, &entry.email), i))
                .collect(),
        }
    }

    /// The address hash of the admin entry, if any.
    pub(crate) fn admin(&self) -> Option<&[u8]> {
        self.admin.as_deref()
    }

    /// The storage quota of the entry of address hash `hash`, if it is on the whitelist.
    pub(crate) fn quota(&self, config: &Config, hash: &[u8]) -> Option<u64> {
        let index = *self.entries.get(hash)?;
        Some(config.entry_quota(&config.owners[index]))
    }

    /// The quota of the admin account: its entry's, else the admin quota of the configuration.
    pub(crate) fn admin_quota(&self, config: &Config) -> u64 {
        self.admin
            .as_deref()
            .and_then(|hash| self.quota(config, hash))
            .unwrap_or(config.admin_quota_bytes)
    }

    /// True when the address of hash `hash` is on the whitelist.
    pub(crate) fn holds(&self, hash: &[u8]) -> bool {
        self.entries.contains_key(hash)
    }
}

/// The salted hash of an address: HMAC-SHA256 of the address trimmed and in lowercase, keyed by
/// the salt of the server (design D5).
pub(crate) fn email_hash(salt: &[u8], email: &str) -> Vec<u8> {
    let mut mac = Hmac::<Sha256>::new_from_slice(salt).expect("HMAC takes a key of any size");
    mac.update(normalised(email).as_bytes());
    mac.finalize().into_bytes().to_vec()
}

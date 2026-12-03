//! One room: the document of an open board held in memory, its sequence number, the author seeds
//! given on it and its participants (design D3).

use std::collections::{BTreeMap, BTreeSet};

use axum::extract::ws::Utf8Bytes;
use board_model::{Document, Patch};
use tokio::sync::mpsc;

/// One room (design D3): the document as the accepted patches leave it, folded (every page holds
/// its own content, `board_model::patch::fold`), the number of the last patch applied, every
/// author seed given on the document, and the queue of every participant.
#[derive(Default)]
pub(crate) struct Room {
    pub(crate) doc: Document,
    pub(crate) seq: u64,
    /// The number of the last participant id given; ids are never reused while the room lives.
    pub(crate) joined: u64,
    /// Every author seed given on this document (change `author-scoped-ids`): a seed is never
    /// given twice, so that two participants never issue the same id.
    pub(crate) seeds: BTreeSet<String>,
    /// The queue of every participant, by participant id.
    pub(crate) participants: BTreeMap<String, mpsc::Sender<Utf8Bytes>>,
}

impl Room {
    /// Numbers a patch and applies it, last writer wins per shape (spec `live-sync`): the next
    /// sequence number of the room.
    pub(crate) fn accept(&mut self, patch: &Patch) -> u64 {
        self.seq += 1;
        board_model::patch::apply(&mut self.doc, patch);
        self.seq
    }

    /// The document in its wire form: the first page current, its content at the top level.
    pub(crate) fn wire_document(&self) -> Document {
        board_model::patch::unfold(self.doc.clone())
    }
}

/// An author seed (change `author-scoped-ids`, design D3): 4 characters, a lowercase letter then
/// lowercase letters or digits, from the random keys of `std::hash::RandomState` (no new crate).
pub(crate) fn drawn_seed() -> String {
    use std::hash::{BuildHasher, RandomState};
    const LETTERS: &[u8] = b"abcdefghijklmnopqrstuvwxyz";
    const ALPHANUMERIC: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    let mut n = RandomState::new().hash_one(0u8);
    let mut seed = String::with_capacity(4);
    seed.push(char::from(LETTERS[(n % 26) as usize]));
    n /= 26;
    for _ in 0..3 {
        seed.push(char::from(ALPHANUMERIC[(n % 36) as usize]));
        n /= 36;
    }
    seed
}

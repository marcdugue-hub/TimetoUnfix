//! One room: the document of a board held in memory, its sequence number and its participants
//! (design D3).

use std::collections::{BTreeMap, BTreeSet};

use axum::extract::ws::Utf8Bytes;
use serde_json::Value;
use tokio::sync::mpsc;

/// One board: its last sequence number, its shapes and its participants (design D2).
#[derive(Default)]
pub(crate) struct Board {
    pub(crate) seq: u64,
    /// The number of the last participant id given; ids are never reused while the board lives.
    pub(crate) joined: u64,
    /// Every author seed given on this board during its life (change `author-scoped-ids`): a seed
    /// is never given twice, so that two participants never issue the same id.
    pub(crate) seeds: BTreeSet<String>,
    /// The last state of each shape, by id, with the sequence number that created it: the welcome
    /// lists them in that order, the paint order of their creation.
    pub(crate) shapes: BTreeMap<String, (u64, Value)>,
    /// The queue of every participant, by participant id.
    pub(crate) participants: BTreeMap<String, mpsc::Sender<Utf8Bytes>>,
}

impl Board {
    /// Applies one operation, last writer wins per shape (spec `live-sync`): a `put` replaces the
    /// whole record of its shape, a `delete` removes it, whatever came before.
    pub(crate) fn apply(&mut self, op: &serde_json::Map<String, Value>) {
        match op.get("op").and_then(Value::as_str) {
            Some("put") => {
                let Some(shape) = op.get("shape") else { return };
                let Some(id) = shape.get("id").and_then(Value::as_str) else {
                    return;
                };
                let created = self
                    .shapes
                    .get(id)
                    .map_or(self.seq, |(created, _)| *created);
                self.shapes.insert(id.to_owned(), (created, shape.clone()));
            }
            Some("delete") => {
                if let Some(id) = op.get("id").and_then(Value::as_str) {
                    self.shapes.remove(id);
                }
            }
            _ => {}
        }
    }

    /// The shapes in the order of their creation.
    pub(crate) fn listed(&self) -> Vec<&Value> {
        let mut shapes: Vec<&(u64, Value)> = self.shapes.values().collect();
        shapes.sort_by_key(|(created, _)| *created);
        shapes.into_iter().map(|(_, shape)| shape).collect()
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

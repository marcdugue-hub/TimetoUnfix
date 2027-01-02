//! The parity fixtures (`tests/fixtures`), recorded from real sessions by
//! `tests/e2e/replay-fixtures.spec.ts`: the starting document, the raw input events, and the state the
//! page ended with. Shared by the replay test and the round trip of the patches (change
//! `shape-patches`, design D8).

use std::path::PathBuf;

use board_core::{Camera, Document, HistoryCounts, Input};
use serde::Deserialize;

#[derive(Deserialize)]
pub struct Expected {
    pub document: Document,
    pub history: HistoryCounts,
    pub selection: Vec<String>,
    pub camera: Camera,
}

#[derive(Deserialize)]
pub struct Fixture {
    pub name: String,
    pub document: Document,
    pub camera: Option<Camera>,
    pub log: Vec<Input>,
    pub expected: Expected,
}

/// Every fixture, in the order of their file names.
pub fn fixtures() -> Vec<Fixture> {
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures");
    let mut paths: Vec<PathBuf> = std::fs::read_dir(&dir)
        .expect("fixtures directory")
        .map(|e| e.expect("entry").path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    paths.sort();
    paths
        .iter()
        .map(|p| {
            let text = std::fs::read_to_string(p).expect("readable fixture");
            serde_json::from_str(&text).unwrap_or_else(|e| panic!("{}: {e}", p.display()))
        })
        .collect()
}

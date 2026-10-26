//! `document-file` / "The parents of an opened document are recomputed": a decoded document is
//! handed to the editor with a containment tree the file made wrong, and the whole chain is
//! recomputed once in memory, at every depth (nested-containment, design D3.4). Black-box tests on
//! the public surface of the editor.

mod common;

use std::collections::BTreeMap;

use board_core::{Document, Editor, ShapeId};
use common::*;

#[test]
fn opening_a_document_recomputes_a_whole_chain_of_wrong_parents() {
    // A holds the Turf T, which holds the Crew bar C, which holds the avatar V. The parents the
    // document carries are all wrong: T has none, C names its own child, V names the Base.
    let mut e = Editor::new();
    e.open(
        Document {
            shapes: vec![
                shape("A", "base", None, (100.0, 100.0, 500.0, 450.0)),
                shape("T", "turf", None, (130.0, 160.0, 400.0, 150.0)),
                shape("C", "crewBar", Some("V"), (150.0, 200.0, 300.0, 44.0)),
                shape("V", "avatar", Some("A"), (200.0, 190.0, 40.0, 40.0)),
            ],
            ..Document::default()
        },
        BTreeMap::new(),
    );
    let parent = |id: &str| {
        e.document()
            .find(&ShapeId::new(id))
            .and_then(|s| s.parent.clone())
    };
    assert_eq!(parent("A"), None);
    assert_eq!(parent("T"), Some(ShapeId::new("A")));
    assert_eq!(parent("C"), Some(ShapeId::new("T")));
    assert_eq!(parent("V"), Some(ShapeId::new("C")));
    // The recomputation is not an undo step.
    assert_eq!(e.undo_count(), 0);
}

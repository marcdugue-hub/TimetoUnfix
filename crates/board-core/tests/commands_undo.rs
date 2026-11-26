//! One command is one undo step (change `agent-commands`, spec `undo-redo`, "A command is one undo
//! step").

mod common;

use board_core::{Editor, Shape};
use common::commands::apply;
use common::*;

/// Every shape of the current page with its box, its parent and its place in the paint order.
fn layout(e: &Editor) -> Vec<Shape> {
    e.document().shapes.clone()
}

const SUBTREE: &str = r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout","members":3},{"kind":"crewPlatform","label":"Payments","members":3}]}"#;

/// A command is one undo step › Undo removes a whole created subtree
#[test]
fn undo_removes_a_whole_created_subtree() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, SUBTREE);
    assert!(o.ok, "{o:?}");
    assert!(!e.document().shapes.is_empty());
    undo(&mut e);
    assert!(e.document().shapes.is_empty(), "{:?}", ids(&e));
    assert!(!e.can_undo(), "the history holds no other step");
}

/// A command is one undo step › Redo gives back the same subtree
#[test]
fn redo_gives_back_the_same_subtree() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout"},{"kind":"crewPlatform","label":"Payments"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    let after = layout(&e);
    undo(&mut e);
    assert!(e.document().shapes.is_empty());
    redo(&mut e);
    assert_eq!(
        layout(&e),
        after,
        "same ids, boxes, parents and paint order"
    );
}

/// A command is one undo step › A failed command adds no step
#[test]
fn a_failed_command_adds_no_step() {
    let mut e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    guides_off(&mut e);
    let original = e.document().clone();
    drag(&mut e, (208.0, 200.0), (308.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    let o = apply(&mut e, r#"{"op":"create","kind":"nothing"}"#);
    assert!(!o.ok);
    assert_eq!(e.undo_count(), 1, "no step for the failed command");
    undo(&mut e);
    assert_eq!(
        e.document(),
        &original,
        "the move is undone, and nothing else"
    );
    assert!(!e.can_undo());
}

/// A command is one undo step › A command marks the document as modified
#[test]
fn a_command_marks_the_document_as_modified() {
    let mut e = editor(Vec::new());
    assert!(!e.modified());
    let o = apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    assert!(e.modified(), "the command marks the document as modified");
    undo(&mut e);
    assert!(!e.modified(), "one undo makes it unmodified again");
}

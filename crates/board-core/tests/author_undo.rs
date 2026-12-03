//! Change `author-undo`: in a shared document, undo and redo touch only the author's own steps;
//! an own step another participant changed since is skipped (spec `undo-redo`, `board-core`).
//! Black-box tests on the editor, remote patches handed as a server would relay them.

mod common;

use board_core::{Editor, PatchOp, Shape, ShapeId};
use common::patches::*;
use common::*;

/// A frame of 320 by 180 at `(x, y)`, named `name`.
fn frame(id: &str, x: f64, y: f64, name: &str) -> Shape {
    let mut s = shape(id, "frame", None, (x, y, 320.0, 180.0));
    s.name = Some(name.to_owned());
    s
}

/// The ids of the sequence of the slides, in order.
fn seq(e: &Editor) -> Vec<String> {
    e.document()
        .presentation
        .iter()
        .map(|id| id.0.clone())
        .collect()
}

/// A remote patch that sets the sequence of the slides to `ids`.
fn slides(ids: &[&str]) -> PatchOp {
    PatchOp::Slides {
        ids: ids.iter().map(|id| ShapeId::new(id)).collect(),
    }
}

/// The frames "A" and "B" in a row on one page, in that sequence.
fn two_frames() -> Editor {
    let mut e = editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
    ]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    settle(&mut e);
    assert_eq!(seq(&e), ["A", "B"]);
    e
}

// ------------------------------------------------------------------ the order of the slides

/// A remote patch marks the own steps it overtakes › The next own step records the order of the slides a remote patch left
#[test]
fn marks_the_next_own_step_records_the_order_of_the_slides_a_remote_patch_left() {
    let mut e = two_frames();
    remote(&mut e, vec![slides(&["B", "A"])], 1);
    assert_eq!(seq(&e), ["B", "A"]);
    create(&mut e, "frame", 300.0, 900.0);
    assert_eq!(seq(&e).len(), 3, "the created frame joins the sequence");
    undo(&mut e);
    assert_eq!(seq(&e), ["B", "A"]);
}

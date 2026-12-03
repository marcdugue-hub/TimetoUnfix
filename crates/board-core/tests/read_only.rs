//! Change `online-client`, design D4: while an online page has lost its connection the board is
//! read-only. A gesture changes nothing in the document, gives no patch and records no step; the
//! history before the loss stays as it was.

mod common;

use board_core::{Editor, Input, Mods, Patch};
use common::patches::*;
use common::*;

fn read_only(e: &mut Editor, on: bool) {
    e.handle(Input::SetReadOnly { on, t: 0.0 });
}

/// Feeds the inputs of a press, a move in 20 steps and a release, keeping every patch given.
fn drag_patches(e: &mut Editor, from: (f64, f64), to: (f64, f64)) -> Vec<Patch> {
    let mut inputs = vec![Input::PointerDown {
        x: from.0,
        y: from.1,
        button: 0,
        mods: Mods::default(),
        t: 0.0,
    }];
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        inputs.push(Input::PointerMove {
            x: from.0 + (to.0 - from.0) * t,
            y: from.1 + (to.1 - from.1) * t,
            mods: Mods::default(),
            t: 0.0,
        });
    }
    inputs.push(Input::PointerUp {
        x: to.0,
        y: to.1,
        button: 0,
        mods: Mods::default(),
        t: 0.0,
    });
    inputs
        .into_iter()
        .filter_map(|i| e.handle(i).patch)
        .collect()
}

/// One post-it "P" at (100, 100), guides off, the author seed `ab`.
fn one_note() -> Editor {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    settle(&mut e);
    e
}

/// A lost connection makes the board read-only › A gesture while reconnecting changes nothing
#[test]
fn a_gesture_while_reconnecting_changes_nothing() {
    let mut e = one_note();
    read_only(&mut e, true);
    let before = e.document().clone();
    // The drag first: a created post-it would open its text, which takes the pointer.
    let mut patches = drag_patches(&mut e, (200.0, 200.0), (400.0, 200.0));
    arm(&mut e, "postIt");
    patches.extend(drag_patches(&mut e, (800.0, 600.0), (800.0, 600.0)));
    assert_eq!(pos(&e, "P"), (100.0, 100.0), "the dragged post-it moved");
    assert_eq!(ids(&e), ["P"], "a post-it was created");
    assert!(
        patches.iter().all(|p| p.ops.is_empty()),
        "the patch is not empty: {patches:?}"
    );
    assert_eq!(*e.document(), before);
}

/// A read-only board records no step › Undo while reconnecting does nothing
#[test]
fn undo_while_reconnecting_does_nothing() {
    let mut e = one_note();
    let note = create_note(&mut e, 800.0, 600.0);
    read_only(&mut e, true);
    undo(&mut e);
    assert!(ids(&e).contains(&note), "the created post-it was undone");
    redo(&mut e);
    read_only(&mut e, false);
    undo(&mut e);
    assert!(
        !ids(&e).contains(&note),
        "the undo stack lost the creation while read-only"
    );
}

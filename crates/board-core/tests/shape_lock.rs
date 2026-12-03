//! `shape-lock`, `board-interaction`, `undo-redo`: the lock of an element. Black-box tests on the
//! public surface of the editor.

mod common;

use board_core::{Editor, Input};
use common::*;

/// Sends the lock command: `None` toggles, as the shortcut and the menu item do.
fn lock(e: &mut Editor, locked: Option<bool>) -> board_core::Delta {
    e.handle(Input::SetLocked { locked, t: 0.0 })
}

fn is_locked(e: &Editor, id: &str) -> bool {
    get(e, id).locked
}

/// A Post-it `P` at (0, 0) and a free text `T` at (400, 0), nothing locked.
fn note_and_text() -> Editor {
    let mut e = editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (400.0, 0.0, 200.0, 20.8)),
    ]);
    guides_off(&mut e);
    e
}

// ------------------------------------------------------------------ the lock command

/// The selection is locked and unlocked with one command › The shortcut locks the selected Post-it
#[test]
fn locked_and_unlocked_the_shortcut_locks_the_selected_post_it() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    assert_eq!(sel(&e), ["P"]);
    lock(&mut e, None);
    assert!(is_locked(&e, "P"), "the Post-it is locked");
    assert!(!is_locked(&e, "T"));
    assert_eq!(sel(&e), ["P"], "the Post-it is still the only selected element");
    assert_eq!(e.undo_count(), 1, "one step");
}

/// The selection is locked and unlocked with one command › The shortcut unlocks a locked selection
#[test]
fn locked_and_unlocked_the_shortcut_unlocks_a_locked_selection() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    lock(&mut e, None);
    assert!(is_locked(&e, "P"));
    lock(&mut e, None);
    assert!(!is_locked(&e, "P"), "the Post-it is unlocked");
    assert_eq!(e.undo_count(), 2);
}

/// The selection is locked and unlocked with one command › A mixed selection is locked whole
#[test]
fn locked_and_unlocked_a_mixed_selection_is_locked_whole() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    lock(&mut e, Some(true));
    assert!(is_locked(&e, "P"));
    shift_click(&mut e, 450.0, 10.0);
    assert_eq!(sel(&e), ["P", "T"]);
    lock(&mut e, None);
    assert!(is_locked(&e, "P") && is_locked(&e, "T"), "both are locked");
    assert_eq!(sel(&e), ["P", "T"]);
}

/// The selection is locked and unlocked with one command › The shortcut does nothing with no selection
#[test]
fn locked_and_unlocked_the_shortcut_does_nothing_with_no_selection() {
    let mut e = note_and_text();
    let before = e.undo_count();
    lock(&mut e, None);
    assert!(!is_locked(&e, "P") && !is_locked(&e, "T"), "no element is locked");
    assert_eq!(e.undo_count(), before, "no new step");
}

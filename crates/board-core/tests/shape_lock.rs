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
    assert_eq!(
        sel(&e),
        ["P"],
        "the Post-it is still the only selected element"
    );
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
    assert!(
        !is_locked(&e, "P") && !is_locked(&e, "T"),
        "no element is locked"
    );
    assert_eq!(e.undo_count(), before, "no new step");
}

// ------------------------------------------------------------------ no change to a locked element

/// The shape `s`, locked.
fn locked(mut s: board_core::Shape) -> board_core::Shape {
    s.locked = true;
    s
}

/// A drag of the selection's shapes or of a Base, guides off so that nothing snaps.
fn free_editor(shapes: Vec<board_core::Shape>) -> Editor {
    let mut e = editor(shapes);
    guides_off(&mut e);
    e
}

/// A locked element is selected but not changed › A drag on a locked Post-it moves nothing
#[test]
fn not_changed_a_drag_on_a_locked_post_it_moves_nothing() {
    let mut e = free_editor(vec![locked(shape(
        "P",
        "postIt",
        None,
        (0.0, 0.0, 200.0, 200.0),
    ))]);
    let steps = e.undo_count();
    drag(&mut e, (100.0, 100.0), (200.0, 100.0));
    assert_eq!(sel(&e), ["P"], "the Post-it is selected");
    assert_eq!(pos(&e, "P"), (0.0, 0.0), "the Post-it is at its place");
    assert_eq!(e.undo_count(), steps, "no new step");
}

/// A locked element is selected but not changed › A drag of a mixed selection moves the unlocked elements only
#[test]
fn not_changed_a_drag_of_a_mixed_selection_moves_the_unlocked_elements_only() {
    let mut e = free_editor(vec![
        locked(shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))),
        shape("Q", "postIt", None, (400.0, 0.0, 200.0, 200.0)),
    ]);
    click(&mut e, 100.0, 100.0);
    shift_click(&mut e, 500.0, 100.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    drag(&mut e, (500.0, 100.0), (600.0, 100.0));
    assert_eq!(
        pos(&e, "Q"),
        (500.0, 0.0),
        "the unlocked Post-it moved by 100"
    );
    assert_eq!(
        pos(&e, "P"),
        (0.0, 0.0),
        "the locked Post-it is at its place"
    );
    assert_eq!(sel(&e), ["P", "Q"], "both are still selected");
}

/// A locked element is selected but not changed › A locked member stays when its Base moves
#[test]
fn not_changed_a_locked_member_stays_when_its_base_moves() {
    let mut e = free_editor(vec![
        shape("B", "base", None, (0.0, 0.0, 600.0, 500.0)),
        locked(shape(
            "C",
            "crewGovernance",
            Some("B"),
            (100.0, 100.0, 200.0, 44.0),
        )),
    ]);
    drag(&mut e, (500.0, 400.0), (600.0, 400.0));
    assert_eq!(pos(&e, "B"), (100.0, 0.0), "the Base moved by 100");
    assert_eq!(pos(&e, "C"), (100.0, 100.0), "the Crew is at its place");
}

/// A locked element is selected but not changed › The arrow keys leave a locked element
#[test]
fn not_changed_the_arrow_keys_leave_a_locked_element() {
    let mut e = free_editor(vec![locked(shape(
        "P",
        "postIt",
        None,
        (0.0, 0.0, 200.0, 200.0),
    ))]);
    click(&mut e, 100.0, 100.0);
    let steps = e.undo_count();
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "P"), (0.0, 0.0), "the Post-it is at its place");
    assert_eq!(e.undo_count(), steps, "no new step");
}

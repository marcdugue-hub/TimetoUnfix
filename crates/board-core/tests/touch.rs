//! Change `mobile-touch` (spec `touch-input`, design D4): what the core gives the touch input of the
//! page. The query that tells the background from a shape or a handle, the cancel of a press when a
//! second finger lands, and the Undo and Redo inputs of the touch toolbar. Black-box tests on the
//! public surface of the editor.

mod common;

use board_core::{Editor, Input};
use common::*;

/// A Post-it `P` at (100, 100), 200 by 200, the camera at its default (screen = document).
fn one_note() -> Editor {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    e
}

// ------------------------------------------------------------------ touches_background

#[test]
fn touches_background_on_an_empty_place() {
    let e = one_note();
    assert!(e.touches_background(600.0, 600.0));
}

#[test]
fn does_not_touch_background_on_a_shape() {
    let e = one_note();
    assert!(
        e.touches_background(600.0, 600.0),
        "the empty place is background"
    );
    assert!(!e.touches_background(200.0, 200.0));
}

#[test]
fn does_not_touch_background_inside_a_base() {
    let mut e = editor(vec![shape("B", "base", None, (100.0, 100.0, 600.0, 400.0))]);
    guides_off(&mut e);
    assert!(
        e.touches_background(900.0, 900.0),
        "outside the Base is background"
    );
    assert!(!e.touches_background(400.0, 300.0));
}

#[test]
fn does_not_touch_background_on_a_resize_handle_of_the_selection() {
    let mut e = one_note();
    assert!(
        e.touches_background(305.0, 200.0),
        "next to an unselected Post-it is background"
    );
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    assert!(!e.touches_background(305.0, 200.0));
}

#[test]
fn does_not_touch_background_on_a_locked_shape() {
    let mut e = one_note();
    click(&mut e, 200.0, 200.0);
    e.handle(Input::SetLocked {
        locked: Some(true),
        t: 0.0,
    });
    click(&mut e, 600.0, 600.0);
    assert!(get(&e, "P").locked);
    assert!(e.touches_background(600.0, 600.0));
    assert!(!e.touches_background(200.0, 200.0));
}

#[test]
fn does_not_touch_background_with_a_tool_armed() {
    let mut e = one_note();
    assert!(e.touches_background(600.0, 600.0));
    arm(&mut e, "postIt");
    assert!(!e.touches_background(600.0, 600.0));
}

// ------------------------------------------------------------------ CancelPress

fn cancel(e: &mut Editor) {
    e.handle(Input::CancelPress { t: 0.0 });
}

#[test]
fn cancel_press_restores_a_drag() {
    let mut e = one_note();
    down(&mut e, 200.0, 200.0);
    for i in 1..=10 {
        mv(&mut e, 200.0 + 10.0 * f64::from(i), 200.0);
    }
    assert_eq!(pos(&e, "P"), (200.0, 100.0), "the drag moved the Post-it");
    cancel(&mut e);
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
    up(&mut e, 300.0, 200.0);
    assert_eq!(pos(&e, "P"), (100.0, 100.0), "the release moves nothing");
    assert_eq!(e.undo_count(), 0, "no step");
}

#[test]
fn cancel_press_drops_a_rectangle_and_gives_back_the_selection() {
    let mut e = one_note();
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    down(&mut e, 500.0, 500.0);
    mv(&mut e, 550.0, 550.0);
    mv(&mut e, 600.0, 600.0);
    cancel(&mut e);
    up(&mut e, 600.0, 600.0);
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn cancel_press_with_no_press_keeps_the_selection() {
    let mut e = one_note();
    click(&mut e, 200.0, 200.0);
    cancel(&mut e);
    assert_eq!(sel(&e), ["P"]);
    arm(&mut e, "postIt");
    cancel(&mut e);
    assert_eq!(
        tool(&mut e).as_deref(),
        Some("postIt"),
        "the tool stays armed"
    );
}

#[test]
fn cancel_press_before_the_drag_threshold_selects_nothing() {
    let mut e = one_note();
    down(&mut e, 200.0, 200.0);
    mv(&mut e, 201.0, 200.0);
    cancel(&mut e);
    up(&mut e, 201.0, 200.0);
    assert!(sel(&e).is_empty(), "the selection of before the press");
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
}

// ------------------------------------------------------------------ Undo and Redo

// A drag, not a placed Post-it: a created Post-it opens for editing, and while a text is open the
// keyboard and these inputs belong to the text, as Cmd/Ctrl+Z does.

#[test]
fn undo_input_takes_back_the_last_gesture() {
    let mut e = one_note();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    assert_eq!(pos(&e, "P"), (300.0, 100.0), "the drag moved the Post-it");
    e.handle(Input::Undo { t: 0.0 });
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
    assert_eq!(e.redo_count(), 1);
}

#[test]
fn redo_input_replays_it() {
    let mut e = one_note();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    e.handle(Input::Undo { t: 0.0 });
    assert_eq!(pos(&e, "P"), (100.0, 100.0), "the Undo input took it back");
    e.handle(Input::Redo { t: 0.0 });
    assert_eq!(pos(&e, "P"), (300.0, 100.0));
    assert_eq!(e.undo_count(), 1);
}

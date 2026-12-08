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

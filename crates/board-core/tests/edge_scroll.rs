//! Spec `board-interaction` (change `drag-edge-scroll`): the core tells the page, in each delta,
//! whether the running gesture may scroll the board near the edge of the board area
//! (`Delta::edge_scroll`, design D1). The page drives the frames; the core only says which gesture
//! may scroll. Black-box tests through the editor, the camera at 100 % on the origin.

mod common;

use board_core::{Anchor, Delta, Editor, Input, Mods};
use common::*;

/// Presses at `from` holding `m`, then moves the pointer by `(dx, dy)` in four steps, and returns
/// the delta of the last move.
fn press_and_move(e: &mut Editor, from: (f64, f64), m: Mods, dx: f64, dy: f64) -> Delta {
    e.handle(Input::PointerDown {
        x: from.0,
        y: from.1,
        button: 0,
        mods: m,
        t: 0.0,
    });
    let mut last = Delta::default();
    for i in 1..=4 {
        let k = f64::from(i) / 4.0;
        last = e.handle(Input::PointerMove {
            x: from.0 + dx * k,
            y: from.1 + dy * k,
            mods: m,
            t: 0.0,
        });
    }
    last
}

fn alt() -> Mods {
    Mods {
        alt: true,
        ..Mods::default()
    }
}

fn ctrl() -> Mods {
    Mods {
        ctrl: true,
        ..Mods::default()
    }
}

/// A Crew bar at (100, 100), 300 by 44, and a rectangle A at (600, 100), with the guides off.
fn world() -> Editor {
    let mut e = editor_free(vec![
        shape("C", "crewBar", None, (100.0, 100.0, 300.0, 44.0)),
        rect("A", 600.0, 100.0),
    ]);
    guides_off(&mut e);
    e
}

// ------------------------------------------------------------------ gestures that may scroll

/// board-interaction / Dragging near the edge of the board area scrolls the board / A move of a
/// shape may scroll.
#[test]
fn a_move_may_scroll() {
    let mut e = world();
    let delta = press_and_move(&mut e, (200.0, 120.0), mods(), 40.0, 0.0);
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / An Alt drag
/// duplicate may scroll.
#[test]
fn an_alt_duplicate_may_scroll() {
    let mut e = world();
    let delta = press_and_move(&mut e, (200.0, 120.0), alt(), 40.0, 0.0);
    assert!(ids(&e).len() > 2, "the drag duplicated the Crew bar");
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A rectangle
/// selection may scroll.
#[test]
fn a_rectangle_may_scroll() {
    let mut e = world();
    let delta = press_and_move(&mut e, (100.0, 400.0), mods(), 40.0, 40.0);
    assert!(delta.brush.is_some(), "a rectangle is drawn");
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A lasso
/// selection may scroll.
#[test]
fn a_lasso_may_scroll() {
    let mut e = world();
    let delta = press_and_move(&mut e, (100.0, 400.0), ctrl(), 40.0, 40.0);
    assert!(delta.brush.is_some(), "a lasso is drawn");
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A resize may
/// scroll.
#[test]
fn a_resize_may_scroll() {
    let mut e = world();
    click(&mut e, 680.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    // The bottom right handle of A.
    let delta = press_and_move(&mut e, (760.0, 200.0), mods(), 40.0, 40.0);
    assert!(delta.resizing.is_some(), "the resize started");
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / Drawing a
/// connector from a connection handle may scroll.
#[test]
fn drawing_a_connector_may_scroll() {
    let mut e = world();
    click(&mut e, 680.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    // The right connection handle of A, 14 pixels outside the middle of its right side.
    let delta = press_and_move(&mut e, (774.0, 150.0), mods(), 40.0, 0.0);
    assert!(delta.connecting, "a connector is drawn");
    assert!(delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / Moving an end
/// of a selected connector may scroll.
#[test]
fn moving_a_connector_end_may_scroll() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 100.0),
        elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
    ]);
    guides_off(&mut e);
    click(&mut e, 330.0, 150.0);
    assert_eq!(sel(&e), ["k"]);
    let delta = press_and_move(&mut e, (400.0, 150.0), mods(), 40.0, 40.0);
    assert!(delta.connecting, "the end is dragged");
    assert!(delta.edge_scroll);
}

// ------------------------------------------------------------------ gestures that never scroll

/// board-interaction / Dragging near the edge of the board area scrolls the board / A press that
/// has not passed the threshold does not scroll.
#[test]
fn a_press_under_the_threshold_does_not_scroll() {
    let mut e = world();
    let delta = press_and_move(&mut e, (200.0, 120.0), mods(), 3.0, 0.0);
    assert!(!delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A rotation
/// does not scroll.
#[test]
fn a_rotation_does_not_scroll() {
    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    click(&mut e, 200.0, 200.0);
    let (hx, hy) = rotate_handle(&mut e).expect("a rotation handle");
    let (sx, sy) = e.to_screen(hx, hy);
    let delta = press_and_move(&mut e, (sx, sy), mods(), 40.0, 40.0);
    assert!(delta.dragging, "the rotation runs");
    assert!(!delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A drag of a
/// text box does not scroll.
#[test]
fn a_text_box_move_does_not_scroll() {
    let mut crew = shape("C", "crewGovernance", None, (100.0, 100.0, 452.0, 44.0));
    crew.text = Some("Ops".to_owned());
    let mut e = editor_free(vec![crew]);
    guides_off(&mut e);
    click(&mut e, 150.0, 130.0);
    assert_eq!(sel(&e), ["C"]);
    click(&mut e, 300.0, 120.0);
    assert!(
        e.full_delta().text_box.is_some(),
        "the text box is selected"
    );
    let delta = press_and_move(&mut e, (300.0, 120.0), mods(), 40.0, 10.0);
    assert!(delta.dragging, "the text box move runs");
    assert!(!delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / A free shape
/// drawn by its tool does not scroll.
#[test]
fn drawing_a_free_shape_does_not_scroll() {
    let mut e = editor(vec![]);
    arm(&mut e, "shapeDiamond");
    let delta = press_and_move(&mut e, (300.0, 300.0), mods(), 40.0, 40.0);
    assert!(!delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / Escape stops
/// the scroll.
#[test]
fn escape_during_a_move_does_not_scroll() {
    let mut e = world();
    press_and_move(&mut e, (200.0, 120.0), mods(), 40.0, 0.0);
    let delta = e.handle(Input::KeyDown {
        key: "Escape".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(!delta.edge_scroll);
    let delta = e.handle(Input::PointerMove {
        x: 260.0,
        y: 120.0,
        mods: mods(),
        t: 0.0,
    });
    assert!(!delta.edge_scroll);
}

/// board-interaction / Dragging near the edge of the board area scrolls the board / The release
/// stops the scroll.
#[test]
fn the_release_does_not_scroll() {
    let mut e = world();
    press_and_move(&mut e, (200.0, 120.0), mods(), 40.0, 0.0);
    let delta = e.handle(Input::PointerUp {
        x: 240.0,
        y: 120.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(!delta.edge_scroll);
}

// ------------------------------------------------------------------ the scroll in the log

/// The log of a move that scrolled the board, as the page records it: a press on the Crew bar,
/// moves past the threshold to the right, three frames that each move the camera 20 pixels right
/// (`SetCamera` on a 1000 by 800 view) and repeat the pointer at the same screen point, the
/// release.
fn scrolled_move_log() -> Vec<Input> {
    let mv = |x: f64| Input::PointerMove {
        x,
        y: 120.0,
        mods: mods(),
        t: 0.0,
    };
    let mut log = vec![Input::PointerDown {
        x: 200.0,
        y: 120.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    }];
    for x in [220.0, 240.0, 250.0] {
        log.push(mv(x));
    }
    for frame in 1..=3 {
        let shift = 20.0 * f64::from(frame);
        log.push(Input::SetCamera {
            center_x: 500.0 + shift,
            center_y: 400.0,
            zoom: 1.0,
            width: 1000.0,
            height: 800.0,
            t: 0.0,
        });
        log.push(mv(250.0));
    }
    log.push(Input::PointerUp {
        x: 250.0,
        y: 120.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    log
}

/// board-interaction / An edge scroll is camera state inside the one undo step of its gesture / A
/// gesture that scrolled the board replays from its log.
#[test]
fn a_gesture_that_scrolled_the_board_replays_from_its_log() {
    let mut e = world();
    for input in scrolled_move_log() {
        e.handle(input);
    }
    assert_eq!(e.undo_count(), 1, "the gesture is one step");
    // The drag moved the bar 50 pixels, the three frames 60 more.
    assert_eq!(pos(&e, "C"), (210.0, 100.0));
    assert_eq!(e.camera().x, 60.0);

    let mut fresh = world();
    for input in scrolled_move_log() {
        fresh.handle(input);
    }
    assert_eq!(fresh.document(), e.document());
    assert_eq!(fresh.camera(), e.camera());
    assert_eq!(fresh.undo_count(), e.undo_count());
    assert_eq!(fresh.redo_count(), e.redo_count());
}

//! `post-it` and `undo-redo`: the edit mode as state of the core, the three ways in, the commit
//! of a session and its place in the history (rich-post-it, design D3). The text editor itself is
//! in the page; the core only sees raw input and `CommitText`.

mod common;

use board_core::{Editor, Input, Mods, Shape};
use common::*;

fn world() -> Editor {
    editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
        shape("T", "turf", None, (100.0, 400.0, 200.0, 100.0)),
        shape("A", "base", None, (700.0, 100.0, 200.0, 200.0)),
        shape("M", "crewBar", Some("A"), (750.0, 180.0, 100.0, 40.0)),
    ])
}

fn press(e: &mut Editor, x: f64, y: f64, t: f64) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: mods(),
        t,
    });
}

fn release(e: &mut Editor, x: f64, y: f64, t: f64) {
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: mods(),
        t,
    });
}

/// A click: a press at `t` and a release 10 ms later.
fn click_at(e: &mut Editor, x: f64, y: f64, t: f64) {
    press(e, x, y, t);
    release(e, x, y, t + 10.0);
}

/// The shape open for editing, read from the delta of an input the core never acts on.
fn editing(e: &mut Editor) -> Option<String> {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .editing
    .map(|id| id.0)
}

fn commit(e: &mut Editor, text: &str, min_height: f64) {
    e.handle(Input::CommitText {
        text: text.to_owned(),
        min_height,
        t: 0.0,
    });
}

fn shape_of(e: &Editor, id: &str) -> Shape {
    get(e, id).clone()
}

/// A post-it open for editing: selected, then opened with Enter.
fn opened() -> Editor {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
    e
}

// ---------------------------------------------------------------- Entering the edit mode

#[test]
fn a_double_click_opens_a_post_it() {
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    assert_eq!(editing(&mut e), None, "one click is not enough");
    click_at(&mut e, 200.0, 200.0, 1200.0);
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn the_double_click_is_read_from_the_timestamps_of_the_events() {
    // 450 ms between the presses is still a double click, 451 is not.
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 200.0, 200.0, 1450.0);
    assert_eq!(editing(&mut e).as_deref(), Some("P"));

    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 200.0, 200.0, 1451.0);
    assert_eq!(editing(&mut e), None);
}

#[test]
fn two_slow_clicks_are_not_a_double_click() {
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 200.0, 200.0, 1600.0);
    assert_eq!(editing(&mut e), None);
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn two_clicks_far_apart_are_not_a_double_click() {
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 210.0, 200.0, 1100.0);
    assert_eq!(editing(&mut e), None);
    // Four pixels apart still count.
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 204.0, 200.0, 1100.0);
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
}

#[test]
fn two_clicks_on_different_shapes_are_not_a_double_click() {
    let mut e = world();
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 500.0, 200.0, 1100.0);
    assert_eq!(editing(&mut e), None);
    assert_eq!(sel(&e), ["Q"]);
}

#[test]
fn a_click_that_became_a_drag_does_not_count() {
    let mut e = world();
    press(&mut e, 200.0, 200.0, 1000.0);
    e.handle(Input::PointerMove {
        x: 260.0,
        y: 200.0,
        mods: mods(),
        t: 1005.0,
    });
    release(&mut e, 260.0, 200.0, 1010.0);
    click_at(&mut e, 260.0, 200.0, 1100.0);
    assert_eq!(editing(&mut e), None);
}

#[test]
fn a_double_click_opens_the_label_of_a_turf_a_base_and_a_crew() {
    // Every kind carries text now: the label of a Turf, of a Crew and of a Base (by its outline).
    // The point of the Base is on its outline at 45 degrees, away from the eight handles: a
    // selected Base offers them, and a press on one resizes it instead of selecting it.
    for (x, y, id) in [
        (200.0, 450.0, "T"),
        (870.71, 129.29, "A"),
        (800.0, 200.0, "M"),
    ] {
        let mut e = world();
        click_at(&mut e, x, y, 1000.0);
        click_at(&mut e, x, y, 1100.0);
        assert_eq!(editing(&mut e).as_deref(), Some(id), "{id}");
        assert_eq!(sel(&e), [id]);
    }
}

#[test]
fn a_double_click_inside_a_base_away_from_its_members_opens_its_label() {
    let mut e = world();
    click_at(&mut e, 800.0, 130.0, 1000.0);
    click_at(&mut e, 800.0, 130.0, 1100.0);
    assert_eq!(editing(&mut e).as_deref(), Some("A"));
    assert_eq!(sel(&e), ["A"]);
}

#[test]
fn enter_opens_the_only_selected_post_it() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn enter_does_nothing_with_no_shape_or_two_shapes() {
    let mut e = world();
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e), None, "no shape");

    click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e), None, "two post-its");
    assert_eq!(sel(&e), ["P", "Q"]);
}

#[test]
fn enter_opens_the_label_of_the_selected_turf() {
    let mut e = world();
    click(&mut e, 200.0, 450.0);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e).as_deref(), Some("T"));
}

#[test]
fn the_end_of_a_creation_opens_a_kind_that_carries_text() {
    let mut e = world();
    arm(&mut e, "postIt");
    click(&mut e, 1000.0, 600.0);
    let created = e.document().shapes.last().unwrap().id.0.clone();
    assert_eq!(editing(&mut e), Some(created.clone()));
    assert_eq!(sel(&e), [created]);
    assert_eq!(tool(&mut e), None);
}

#[test]
fn the_end_of_a_creation_of_another_kind_opens_nothing() {
    let mut e = world();
    for kind in ["turf", "crewBar", "base", "crewGovernance", "forumRegional"] {
        arm(&mut e, kind);
        click(&mut e, 1000.0, 700.0);
        assert_eq!(editing(&mut e), None, "{kind}");
    }
}

// ---------------------------------------------------------------- While editing, the board is left alone

#[test]
fn while_editing_the_core_ignores_pointer_and_key_inputs() {
    let mut e = opened();
    let before = e.document().clone();
    let steps = e.undo_count();

    key(&mut e, "Delete", mods());
    key(&mut e, "Backspace", mods());
    key(&mut e, "z", accel());
    key(&mut e, "Escape", mods());
    key(&mut e, "Enter", mods());
    drag(&mut e, (200.0, 200.0), (300.0, 260.0));
    click(&mut e, 500.0, 200.0);
    click(&mut e, 1000.0, 900.0);
    arm(&mut e, "turf");
    click(&mut e, 1000.0, 900.0);

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(sel(&e), ["P"]);
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
}

#[test]
fn while_editing_the_wheel_still_moves_the_camera() {
    let mut e = opened();
    let before = e.camera();
    e.handle(Input::Wheel {
        x: 300.0,
        y: 300.0,
        dx: 0.0,
        dy: 120.0,
        mods: mods(),
        t: 0.0,
    });
    assert_ne!(e.camera(), before);
    e.handle(Input::Wheel {
        x: 300.0,
        y: 300.0,
        dx: 0.0,
        dy: -100.0,
        mods: Mods {
            ctrl: true,
            ..Mods::default()
        },
        t: 0.0,
    });
    assert_ne!(e.camera().zoom, before.zoom);
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
}

#[test]
fn no_handle_is_offered_while_editing_and_they_come_back_after() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    assert!(
        e.handle(Input::KeyUp {
            key: "x".to_owned(),
            mods: mods(),
            t: 0.0
        })
        .handles
    );
    key(&mut e, "Enter", mods());
    let d = e.handle(Input::KeyUp {
        key: "x".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(!d.handles);
    // A press where a handle would be does not start a resize.
    drag(&mut e, (300.0, 300.0), (400.0, 400.0));
    assert_eq!((get(&e, "P").w, get(&e, "P").h), (200.0, 200.0));
    commit(&mut e, "", 0.0);
    let d = e.handle(Input::KeyUp {
        key: "x".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(d.handles);
}

#[test]
fn a_new_document_closes_the_edit_mode() {
    let mut e = opened();
    e.seed(board_core::Document::default());
    assert_eq!(editing(&mut e), None);
}

// ---------------------------------------------------------------- The commit of a session

#[test]
fn the_commit_stores_the_canonical_text_and_closes_the_edit_mode() {
    let mut e = opened();
    commit(&mut e, "::left:: un **deux**", 0.0);
    assert_eq!(get(&e, "P").text.as_deref(), Some("un **deux**"));
    assert_eq!(editing(&mut e), None);
    assert_eq!(sel(&e), ["P"], "the post-it is still selected");
}

#[test]
fn an_empty_text_is_stored_as_no_text() {
    let mut e = world();
    e.seed(board_core::Document {
        shapes: vec![{
            let mut s = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
            s.text = Some("avant".to_owned());
            s
        }],
        ..board_core::Document::default()
    });
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    commit(&mut e, "", 0.0);
    assert_eq!(get(&e, "P").text, None);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn the_commit_grows_the_height_to_the_text_and_never_shrinks_it() {
    let mut e = opened();
    commit(&mut e, "long", 350.0);
    assert_eq!(get(&e, "P").h, 350.0);
    assert_eq!(get(&e, "P").w, 200.0);

    key(&mut e, "Enter", mods());
    commit(&mut e, "court", 90.0);
    assert_eq!(get(&e, "P").h, 350.0, "the height only grows");
    assert_eq!(get(&e, "P").text.as_deref(), Some("court"));
}

#[test]
fn a_session_that_changed_the_text_is_one_step() {
    let mut e = opened();
    let steps = e.undo_count();
    commit(&mut e, "Plan", 0.0);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(e.redo_count(), 0);
}

#[test]
fn a_session_that_changed_nothing_adds_no_step_and_keeps_the_redo_stack() {
    let mut e = world();
    drag(&mut e, (200.0, 200.0), (260.0, 200.0));
    key(&mut e, "z", accel());
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    commit(&mut e, "", 0.0);
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    assert_eq!(get(&e, "P").text, None);
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(get(&e, "P").x, 160.0);
}

#[test]
fn reopening_a_text_and_leaving_it_as_it_was_adds_no_step() {
    let mut e = world();
    e.seed(board_core::Document {
        shapes: vec![{
            let mut s = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
            // Not canonical: the left marker is never written.
            s.text = Some("::left:: Texte".to_owned());
            s
        }],
        ..board_core::Document::default()
    });
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    commit(&mut e, "Texte", 0.0);
    assert_eq!(e.undo_count(), 0);
    assert_eq!(get(&e, "P").text.as_deref(), Some("::left:: Texte"));
}

#[test]
fn undo_and_redo_give_back_the_text_and_the_height_together() {
    let mut e = opened();
    let before = shape_of(&e, "P");
    commit(&mut e, "Plan **long**", 320.0);
    let after = shape_of(&e, "P");
    assert_eq!(
        (after.text.as_deref(), after.h),
        (Some("Plan **long**"), 320.0)
    );

    key(&mut e, "z", accel());
    assert_eq!(shape_of(&e, "P"), before);
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(shape_of(&e, "P"), after);
}

#[test]
fn creating_and_typing_are_two_steps() {
    let mut e = world();
    arm(&mut e, "postIt");
    click(&mut e, 1000.0, 600.0);
    let id = e.document().shapes.last().unwrap().id.0.clone();
    assert_eq!(e.undo_count(), 1);
    commit(&mut e, "Plan", 0.0);
    assert_eq!(e.undo_count(), 2);
    key(&mut e, "z", accel());
    assert_eq!(get(&e, &id).text, None);
    key(&mut e, "z", accel());
    assert!(e.document().find(&board_core::ShapeId::new(&id)).is_none());
}

#[test]
fn an_empty_created_post_it_is_kept() {
    let mut e = world();
    arm(&mut e, "postIt");
    click(&mut e, 1000.0, 600.0);
    let count = e.document().shapes.len();
    commit(&mut e, "", 0.0);
    assert_eq!(e.document().shapes.len(), count);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_commit_outside_a_session_does_nothing() {
    let mut e = world();
    let before = e.document().clone();
    commit(&mut e, "Plan", 500.0);
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_height_that_is_not_a_number_is_ignored() {
    let mut e = opened();
    commit(&mut e, "Plan", f64::NAN);
    assert_eq!(get(&e, "P").h, 200.0);
    assert_eq!(get(&e, "P").text.as_deref(), Some("Plan"));
}

//! `unfix-shapes-icon-toolbar`, core side: what a kind says through its flags (`opens_on_create`,
//! `grow`, `resize`), the resize of a member that stops at another Base, and the document setting
//! that governs it. Black-box tests on the public surface of the editor, with raw input.

mod common;

use board_core::{Delta, Editor, Input, ShapeId};
use common::*;

#[derive(Clone, Copy, Debug)]
enum H {
    T,
    R,
    Br,
    B,
    L,
}

type Box4 = (f64, f64, f64, f64);

fn box_of(e: &Editor, id: &str) -> Box4 {
    let s = get(e, id);
    (s.x, s.y, s.w, s.h)
}

fn handle_point(e: &Editor, h: H, b: Box4) -> (f64, f64) {
    let (x, y, w, hh) = b;
    let (px, py) = match h {
        H::T => (x + w / 2.0, y),
        H::R => (x + w, y + hh / 2.0),
        H::Br => (x + w, y + hh),
        H::B => (x + w / 2.0, y + hh),
        H::L => (x, y + hh / 2.0),
    };
    e.to_screen(px, py)
}

/// Selects `id` with a click at `at`, then presses its handle `h` and moves toward `offset` in
/// ten steps, keeping the button down.
fn grab_and_move(e: &mut Editor, id: &str, at: (f64, f64), h: H, offset: (f64, f64)) {
    click(e, at.0, at.1);
    assert_eq!(sel(e), [id]);
    let (x, y) = handle_point(e, h, box_of(e, id));
    down(e, x, y);
    for i in 1..=10 {
        let t = f64::from(i) / 10.0;
        mv(e, x + offset.0 * t, y + offset.1 * t);
    }
}

fn release(e: &mut Editor) {
    // The release position does not matter to the core: the last move is the position.
    up(e, 0.0, 0.0);
}

/// The whole gesture.
fn resize(e: &mut Editor, id: &str, at: (f64, f64), h: H, offset: (f64, f64)) {
    grab_and_move(e, id, at, h, offset);
    release(e);
}

fn set_member_rule(e: &mut Editor, enabled: bool) -> Delta {
    e.handle(Input::SetMemberNonOverlap { enabled, t: 0.0 })
}

fn set_base_rule(e: &mut Editor, enabled: bool) -> Delta {
    e.handle(Input::SetNonOverlap { enabled, t: 0.0 })
}

fn editing(e: &mut Editor) -> Option<ShapeId> {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .editing
}

fn approx(a: f64, b: f64) -> bool {
    (a - b).abs() < 1e-3
}

// ---------------------------------------------------------------- opens_on_create

/// Creates a shape of `kind` with a click at (400, 400) and returns the editing shape, if any.
fn created_open(kind: &str) -> Option<ShapeId> {
    let mut e = editor(vec![]);
    arm(&mut e, kind);
    click(&mut e, 400.0, 400.0);
    assert_eq!(e.document().shapes.len(), 1, "{kind} was created");
    editing(&mut e)
}

#[test]
fn creating_a_governance_crew_does_not_open_the_edit_mode() {
    assert_eq!(created_open("crewGovernance"), None);
}

#[test]
fn creating_a_post_it_still_opens_the_edit_mode() {
    assert!(created_open("postIt").is_some());
}

#[test]
fn creating_any_other_kind_does_not_open_the_edit_mode() {
    for kind in [
        "base",
        "baseFullySegregated",
        "turf",
        "crewBar",
        "crewCapability",
        "crewFacilitation",
        "forumRegional",
        "forumSeasonal",
    ] {
        assert_eq!(created_open(kind), None, "{kind}");
    }
}

#[test]
fn a_shape_created_without_edit_mode_is_selected_and_the_tool_is_disarmed() {
    let mut e = editor(vec![]);
    arm(&mut e, "crewPlatform");
    click(&mut e, 400.0, 400.0);
    assert_eq!(sel(&e), ["crewPlatform-0"]);
    assert_eq!(tool(&mut e), None);
}

#[test]
fn a_label_opens_with_enter_on_a_crew_and_a_double_click_on_a_forum() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 400.0, 400.0)),
        shape(
            "C",
            "crewGovernance",
            Some("A"),
            (150.0, 200.0, 300.0, 44.0),
        ),
        shape("F", "forumMarket", Some("A"), (200.0, 300.0, 143.0, 150.0)),
    ]);
    click(&mut e, 300.0, 220.0);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e), Some(ShapeId::new("C")));
    // The text comes back with the label unchanged: the session ends.
    e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    for t in [1000.0, 1100.0] {
        e.handle(Input::PointerDown {
            x: 250.0,
            y: 350.0,
            button: 0,
            mods: mods(),
            t,
        });
        e.handle(Input::PointerUp {
            x: 250.0,
            y: 350.0,
            button: 0,
            mods: mods(),
            t: t + 10.0,
        });
    }
    assert_eq!(editing(&mut e), Some(ShapeId::new("F")));
}

// ---------------------------------------------------------------- grow

const LONG_LABEL: &str = "A very long label that would need many lines in a bar this thin";

#[test]
fn a_label_committed_with_a_min_height_does_not_grow_a_crew() {
    let mut e = editor(vec![shape(
        "C",
        "crewGovernance",
        None,
        (100.0, 100.0, 452.0, 44.0),
    )]);
    click(&mut e, 200.0, 120.0);
    key(&mut e, "Enter", mods());
    e.handle(Input::CommitText {
        text: LONG_LABEL.to_owned(),
        min_height: 400.0,
        t: 0.0,
    });
    assert_eq!(box_of(&e, "C"), (100.0, 100.0, 452.0, 44.0));
    assert_eq!(get(&e, "C").text.as_deref(), Some(LONG_LABEL));
}

#[test]
fn a_post_it_still_grows_to_its_text() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    e.handle(Input::CommitText {
        text: "x".to_owned(),
        min_height: 350.0,
        t: 0.0,
    });
    assert_eq!(box_of(&e, "P"), (100.0, 100.0, 200.0, 350.0));
}

#[test]
fn a_resize_cannot_go_below_forty_by_forty_whatever_the_text_measure_says() {
    let mut e = editor(vec![shape(
        "C",
        "crewPlatform",
        None,
        (100.0, 100.0, 452.0, 44.0),
    )]);
    grab_and_move(&mut e, "C", (200.0, 120.0), H::Br, (-900.0, -900.0));
    e.handle(Input::TextMeasured {
        id: "C".to_owned(),
        width: 40.0,
        min_height: 500.0,
        t: 0.0,
    });
    release(&mut e);
    assert_eq!(box_of(&e, "C"), (100.0, 100.0, 40.0, 40.0));
}

#[test]
fn a_post_it_measure_still_raises_the_minimum_height() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    grab_and_move(&mut e, "P", (200.0, 200.0), H::B, (0.0, -150.0));
    e.handle(Input::TextMeasured {
        id: "P".to_owned(),
        width: 200.0,
        min_height: 150.0,
        t: 0.0,
    });
    release(&mut e);
    assert_eq!(box_of(&e, "P"), (100.0, 100.0, 200.0, 150.0));
}

// ---------------------------------------------------------------- resizable kinds

#[test]
fn every_resizable_kind_shows_handles() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 300.0, 300.0)),
        shape(
            "C",
            "crewCapability",
            Some("A"),
            (150.0, 150.0, 136.0, 128.0),
        ),
        shape("F", "forumChannel", Some("A"), (300.0, 150.0, 80.0, 200.0)),
        shape("T", "turf", None, (500.0, 100.0, 200.0, 100.0)),
    ]);
    for (at, handles) in [
        ((200.0, 200.0), true),
        ((340.0, 250.0), true),
        ((600.0, 150.0), true),
        // The Base of every type is resizable since `base-resize` (spec `shape-resize`).
        ((100.0, 250.0), true),
    ] {
        down(&mut e, at.0, at.1);
        let d = e.handle(Input::PointerUp {
            x: at.0,
            y: at.1,
            button: 0,
            mods: mods(),
            t: 0.0,
        });
        assert_eq!(d.handles, handles, "{:?} at {at:?}", sel(&e));
    }
}

// ---------------------------------------------------------------- the member resize clamp

/// Base A at (100,100) 200 by 200 with the Platform Crew M at (130,180) 100 by 40 and the Market
/// Forum F at (240,150) 40 by 100; Base B on the right at (500,100) and Base C above at
/// (100,-250). The Turf T lies between A and B, and the post-it P below A.
fn world() -> Vec<board_core::Shape> {
    vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
        shape("C", "base", None, (100.0, -250.0, 200.0, 200.0)),
        shape("M", "crewPlatform", Some("A"), (130.0, 180.0, 100.0, 40.0)),
        shape("F", "forumMarket", Some("A"), (240.0, 150.0, 40.0, 100.0)),
        shape("T", "turf", None, (350.0, 50.0, 100.0, 100.0)),
        shape("P", "postIt", None, (100.0, 500.0, 100.0, 100.0)),
    ]
}

/// Where the right edge of M stops against the ellipse of B: M spans y 180 to 220 and the
/// ellipse is at its leftmost point, x = 500, at y = 200. The polygon that stands for an ellipse
/// is inscribed, so a contact against the curve may come up to 0.1 later.
const CONTACT_X: f64 = 500.0;

fn at_contact(value: f64, expected: f64) -> bool {
    value >= expected - 0.01 && value <= expected + 0.1
}

#[test]
fn a_crew_stops_growing_at_contact_with_another_base() {
    let mut e = editor(world());
    resize(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    let (x, y, w, h) = box_of(&e, "M");
    assert!(approx(x, 130.0) && approx(y, 180.0) && approx(h, 40.0));
    assert!(
        at_contact(x + w, CONTACT_X),
        "right edge {} for a contact at {CONTACT_X}",
        x + w
    );
}

#[test]
fn a_crew_follows_the_pointer_again_after_retreating() {
    let mut e = editor(world());
    grab_and_move(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    let stopped = box_of(&e, "M");
    assert!(stopped.0 + stopped.2 < 503.0, "stopped at contact");
    // Back to 50 px right of the edge: free again, so the width follows the pointer exactly.
    let (x, y) = handle_point(&e, H::R, (130.0, 180.0, 100.0, 40.0));
    mv(&mut e, x + 50.0, y);
    release(&mut e);
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 150.0, 40.0));
}

#[test]
fn a_resize_that_overlaps_nothing_is_free() {
    let mut e = editor(world());
    resize(&mut e, "M", (180.0, 200.0), H::R, (100.0, 0.0));
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 200.0, 40.0));
    let mut e = editor(world());
    resize(&mut e, "M", (180.0, 200.0), H::L, (-30.0, 0.0));
    assert_eq!(box_of(&e, "M"), (100.0, 180.0, 130.0, 40.0));
}

#[test]
fn a_forum_stops_at_contact_too() {
    let mut e = editor(world());
    // Its top handle is dragged up toward Base C, whose lowest point is at y = -50.
    resize(&mut e, "F", (260.0, 200.0), H::T, (0.0, -500.0));
    let (x, y, w, h) = box_of(&e, "F");
    assert!(approx(x, 240.0) && approx(w, 40.0));
    assert!(approx(y + h, 250.0), "the bottom edge stays");
    // The forum spans x 240..280, so the lowest point of C (x = 200) is not in its way: the
    // contact is against the ellipse at x = 240, 40 right of its center.
    let ellipse_bottom = -150.0 + 100.0 * (1.0_f64 - 0.16).sqrt();
    assert!(
        at_contact(-y, -ellipse_bottom),
        "top edge {y} for a contact at {ellipse_bottom}"
    );
}

#[test]
fn a_turf_and_a_post_it_may_be_resized_over_a_base() {
    let mut e = editor(world());
    resize(&mut e, "T", (400.0, 100.0), H::R, (300.0, 0.0));
    assert_eq!(box_of(&e, "T"), (350.0, 50.0, 400.0, 100.0));
    assert_eq!(box_of(&e, "B"), (500.0, 100.0, 200.0, 200.0));
    let mut e = editor(world());
    resize(&mut e, "P", (150.0, 550.0), H::Br, (600.0, -300.0));
    // Dragged 300 up the height would be -200: it is held at the 60 of a post-it.
    assert_eq!(box_of(&e, "P"), (100.0, 500.0, 700.0, 60.0));
}

#[test]
fn escape_cancels_a_stopped_resize() {
    let mut e = editor(world());
    grab_and_move(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    assert!(box_of(&e, "M").2 > 100.0);
    key(&mut e, "Escape", mods());
    release(&mut e);
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 100.0, 40.0));
}

#[test]
fn a_stopped_resize_is_one_undo_step_back_to_the_size_before_the_gesture() {
    let mut e = editor(world());
    let steps = e.undo_count();
    resize(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    assert_eq!(e.undo_count(), steps + 1);
    key(&mut e, "z", accel());
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 100.0, 40.0));
}

#[test]
fn the_clamp_holds_at_another_zoom() {
    let mut e = editor(world());
    e.set_camera(board_core::Camera {
        x: 0.0,
        y: 0.0,
        zoom: 0.5,
    });
    resize(&mut e, "M", (90.0, 100.0), H::R, (400.0, 0.0));
    let (x, _, w, _) = box_of(&e, "M");
    assert!(at_contact(x + w, CONTACT_X), "{}", x + w);
}

#[test]
fn the_resize_is_free_when_the_member_rule_is_off() {
    let mut e = editor_with(world(), true, false);
    resize(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 500.0, 40.0));
}

#[test]
fn a_member_with_no_base_is_never_constrained() {
    let mut shapes = world();
    shapes.push(shape(
        "L",
        "crewPlatform",
        None,
        (130.0, 700.0, 100.0, 40.0),
    ));
    shapes.push(shape("D", "base", None, (400.0, 600.0, 200.0, 200.0)));
    let mut e = editor(shapes);
    resize(&mut e, "L", (180.0, 720.0), H::R, (400.0, 0.0));
    assert_eq!(box_of(&e, "L"), (130.0, 700.0, 500.0, 40.0));
}

#[test]
fn a_base_already_overlapped_at_the_start_does_not_constrain_the_resize() {
    // M's Base A already overlaps Base B: the user can always resize.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (250.0, 100.0, 200.0, 200.0)),
        shape("M", "crewPlatform", Some("A"), (130.0, 180.0, 100.0, 40.0)),
    ]);
    resize(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 500.0, 40.0));
}

// ---------------------------------------------------------------- the setting

#[test]
fn the_member_rule_works_with_the_base_rule_off() {
    let mut e = editor_with(world(), false, true);
    resize(&mut e, "M", (180.0, 200.0), H::R, (400.0, 0.0));
    let (x, _, w, _) = box_of(&e, "M");
    assert!(at_contact(x + w, CONTACT_X));
}

#[test]
fn the_base_rule_works_with_the_member_rule_off() {
    let mut e = editor_with(world(), true, false);
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    // A is dragged toward B by its outline: it stops at contact, 200 to the right.
    assert!(approx(get(&e, "A").x, 300.0), "A at {}", get(&e, "A").x);
    assert!(approx(get(&e, "M").x, 330.0), "its member follows");
}

#[test]
fn set_member_non_overlap_changes_only_that_setting() {
    let mut e = editor(world());
    let before = e.document().clone();
    let d = set_member_rule(&mut e, false);
    assert!(!d.member_non_overlap);
    assert!(d.non_overlap, "the Base rule is as it was");
    let mut expected = before.clone();
    expected.settings.member_non_overlap = false;
    assert_eq!(e.document(), &expected);
    let d = set_member_rule(&mut e, true);
    assert!(d.member_non_overlap);
    assert_eq!(e.document(), &before);
}

#[test]
fn set_non_overlap_does_not_touch_the_member_rule() {
    let mut e = editor(world());
    let d = set_base_rule(&mut e, false);
    assert!(!d.non_overlap);
    assert!(d.member_non_overlap);
    set_member_rule(&mut e, false);
    let d = set_base_rule(&mut e, true);
    assert!(d.non_overlap);
    assert!(!d.member_non_overlap);
}

#[test]
fn the_member_switch_is_not_an_undo_step_and_keeps_the_redo_stack() {
    let mut e = editor(world());
    arm(&mut e, "crewPlatform");
    click(&mut e, 600.0, 600.0);
    key(&mut e, "z", accel());
    let (undo, redo) = (e.undo_count(), e.redo_count());
    assert_eq!(redo, 1);
    let d = set_member_rule(&mut e, false);
    assert_eq!((e.undo_count(), e.redo_count()), (undo, redo));
    assert!(d.can_redo);
    // Undo acts on the step before the switch, and the switch stays as it was.
    let mut e = editor(world());
    resize(&mut e, "M", (180.0, 200.0), H::R, (100.0, 0.0));
    set_member_rule(&mut e, false);
    key(&mut e, "z", accel());
    assert_eq!(box_of(&e, "M"), (130.0, 180.0, 100.0, 40.0));
    assert!(!e.document().settings.member_non_overlap);
}

#[test]
fn every_delta_carries_the_member_setting() {
    let mut e = editor(world());
    assert!(e.full_delta().member_non_overlap);
    set_member_rule(&mut e, false);
    assert!(!e.full_delta().member_non_overlap);
}

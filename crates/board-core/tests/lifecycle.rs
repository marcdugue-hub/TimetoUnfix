//! `shape-lifecycle`: the armed tool, where a created shape sits in the paint order, and which
//! Base it belongs to. Black-box tests on the public surface of the editor.

mod common;

use board_core::{Camera, Input};
use common::*;

fn world() -> board_core::Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
    ])
}

// ---------------------------------------------------------------- Creating a shape with an armed tool

#[test]
fn a_click_creates_one_shape_centered_on_the_press_point_at_the_default_size() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 700.0, 600.0);
    assert_eq!(e.document().shapes.len(), 3);
    let created = e.document().shapes.last().unwrap();
    assert_eq!(created.kind.as_str(), "crewBar");
    assert_eq!((created.w, created.h), (452.0, 44.0));
    assert_eq!(center(&e, &created.id.0), (700.0, 600.0));
}

#[test]
fn the_tool_disarms_and_the_new_shape_is_the_only_selection() {
    let mut e = world();
    click(&mut e, 100.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    arm(&mut e, "crewBar");
    click(&mut e, 700.0, 600.0);
    assert_eq!(tool(&mut e), None);
    let created = e.document().shapes.last().unwrap().id.0.clone();
    assert_eq!(sel(&e), [created]);
}

#[test]
fn a_second_click_does_not_create_again() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 700.0, 600.0);
    click(&mut e, 800.0, 700.0);
    assert_eq!(e.document().shapes.len(), 3);
}

#[test]
fn a_press_with_a_tool_armed_does_not_change_the_selection() {
    let mut e = world();
    click(&mut e, 100.0, 200.0);
    arm(&mut e, "crewBar");
    down(&mut e, 800.0, 700.0);
    assert_eq!(
        sel(&e),
        ["A"],
        "the empty canvas must not clear the selection"
    );
    up(&mut e, 800.0, 700.0);
}

#[test]
fn a_click_on_an_existing_shape_creates_instead_of_selecting() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 100.0, 200.0);
    assert_eq!(e.document().shapes.len(), 3);
    assert!(!sel(&e).contains(&"A".to_owned()));
    assert_eq!(sel(&e).len(), 1);
}

#[test]
fn a_press_that_becomes_a_drag_creates_nothing_and_keeps_the_tool() {
    let mut e = world();
    arm(&mut e, "crewBar");
    drag(&mut e, (800.0, 700.0), (840.0, 700.0));
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(tool(&mut e).as_deref(), Some("crewBar"));
    assert!(!e.can_undo());
}

#[test]
fn a_press_that_moves_less_than_the_threshold_still_creates() {
    let mut e = world();
    arm(&mut e, "turf");
    down(&mut e, 800.0, 700.0);
    mv(&mut e, 802.0, 702.0);
    up(&mut e, 802.0, 702.0);
    assert_eq!(e.document().shapes.len(), 3);
    assert_eq!(
        center(&e, &e.document().shapes[2].id.0.clone()),
        (800.0, 700.0)
    );
}

#[test]
fn escape_disarms_the_tool_and_a_click_creates_nothing() {
    let mut e = world();
    arm(&mut e, "crewBar");
    key(&mut e, "Escape", mods());
    assert_eq!(tool(&mut e), None);
    click(&mut e, 800.0, 700.0);
    assert_eq!(e.document().shapes.len(), 2);
}

#[test]
fn escape_during_a_press_cancels_the_creation() {
    let mut e = world();
    arm(&mut e, "crewBar");
    down(&mut e, 800.0, 700.0);
    key(&mut e, "Escape", mods());
    up(&mut e, 800.0, 700.0);
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(tool(&mut e), None);
}

#[test]
fn creation_is_exact_when_the_camera_is_moved_and_zoomed() {
    let mut e = world();
    e.set_camera(Camera {
        x: 30.0,
        y: 50.0,
        zoom: 2.0,
    });
    arm(&mut e, "crewBar");
    click(&mut e, 210.0, 330.0);
    let (cx, cy) = center(&e, &e.document().shapes[2].id.0.clone());
    assert!(
        (cx - 135.0).abs() < 0.01 && (cy - 215.0).abs() < 0.01,
        "{cx} {cy}"
    );
}

#[test]
fn creating_a_shape_is_one_undo_step_and_arming_adds_none() {
    let mut e = world();
    arm(&mut e, "crewBar");
    assert_eq!(e.undo_count(), 0);
    click(&mut e, 800.0, 700.0);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(e.document().shapes.len(), 2);
    assert!(sel(&e).is_empty());
}

#[test]
fn redo_gives_back_the_same_shape() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 800.0, 700.0);
    let created = e.document().shapes[2].clone();
    key(&mut e, "z", accel());
    key(
        &mut e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
    assert_eq!(e.document().shapes[2], created);
}

#[test]
fn a_wheel_or_key_event_does_not_create() {
    let mut e = world();
    arm(&mut e, "crewBar");
    e.handle(Input::Wheel {
        x: 10.0,
        y: 10.0,
        dx: 0.0,
        dy: 5.0,
        mods: mods(),
        t: 0.0,
    });
    key(&mut e, "a", mods());
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(tool(&mut e).as_deref(), Some("crewBar"));
}

// ---------------------------------------------------------------- Paint order

fn created_ids(e: &board_core::Editor) -> Vec<String> {
    ids(e)
}

#[test]
fn a_turf_goes_behind_existing_bars() {
    let mut e = editor(vec![shape("m", "crewBar", None, (0.0, 0.0, 50.0, 20.0))]);
    arm(&mut e, "turf");
    click(&mut e, 400.0, 400.0);
    assert_eq!(kinds(&e), ["turf", "crewBar"]);
}

#[test]
fn a_crew_bar_goes_in_front_of_an_existing_turf() {
    let mut e = editor(vec![shape("t", "turf", None, (0.0, 0.0, 50.0, 20.0))]);
    arm(&mut e, "crewBar");
    click(&mut e, 400.0, 400.0);
    assert_eq!(kinds(&e), ["turf", "crewBar"]);
}

#[test]
fn shapes_of_the_same_kind_stack_in_creation_order() {
    let mut e = editor(vec![]);
    arm(&mut e, "crewBar");
    click(&mut e, 100.0, 100.0);
    arm(&mut e, "crewBar");
    click(&mut e, 300.0, 300.0);
    let order = created_ids(&e);
    assert_eq!(order.len(), 2);
    assert_eq!(center(&e, &order[0]), (100.0, 100.0));
    assert_eq!(center(&e, &order[1]), (300.0, 300.0));
}

#[test]
fn a_shape_is_inserted_after_the_last_shape_of_the_same_or_a_lower_rank() {
    let mut e = editor_free(vec![
        shape("A", "base", None, (0.0, 0.0, 50.0, 50.0)),
        shape("T", "turf", None, (0.0, 100.0, 50.0, 20.0)),
        shape("M", "crewBar", None, (0.0, 200.0, 50.0, 20.0)),
    ]);
    arm(&mut e, "turf");
    click(&mut e, 600.0, 600.0);
    assert_eq!(kinds(&e), ["base", "turf", "turf", "crewBar"]);
    arm(&mut e, "base");
    click(&mut e, 900.0, 900.0);
    assert_eq!(kinds(&e), ["base", "base", "turf", "turf", "crewBar"]);
    arm(&mut e, "crewBar");
    click(&mut e, 1200.0, 1200.0);
    assert_eq!(
        kinds(&e),
        ["base", "base", "turf", "turf", "crewBar", "crewBar"]
    );
}

#[test]
fn a_document_whose_order_breaks_the_ranks_keeps_its_order() {
    let mut e = editor(vec![
        shape("M", "crewBar", None, (0.0, 0.0, 50.0, 20.0)),
        // A Base must reach the threshold of its kind: a 50 by 50 one is a marker, drawn in front
        // of the Crew bar (spec `base-marker`).
        shape("A", "base", None, (0.0, 200.0, 200.0, 200.0)),
    ]);
    arm(&mut e, "turf");
    click(&mut e, 600.0, 600.0);
    // After the last shape of rank 4 or lower, which is the Base at the end.
    assert_eq!(kinds(&e), ["crewBar", "base", "turf"]);
}

// ---------------------------------------------------------------- Membership

fn bases_overlapping() -> board_core::Editor {
    editor_free(vec![
        shape("A", "base", None, (100.0, 100.0, 300.0, 300.0)),
        shape("B", "base", None, (200.0, 100.0, 300.0, 300.0)),
    ])
}

#[test]
fn a_crew_bar_created_inside_a_base_becomes_its_member() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 200.0, 200.0);
    let created = e.document().shapes.last().unwrap();
    assert_eq!(created.parent.as_ref().map(|p| p.0.as_str()), Some("A"));
}

#[test]
fn a_crew_bar_created_outside_every_base_has_no_parent() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 800.0, 700.0);
    assert_eq!(e.document().shapes.last().unwrap().parent, None);
}

#[test]
fn the_base_in_front_wins_when_several_contain_the_center() {
    let mut e = bases_overlapping();
    arm(&mut e, "crewBar");
    click(&mut e, 300.0, 250.0);
    let created = e.document().shapes.last().unwrap();
    assert_eq!(created.parent.as_ref().map(|p| p.0.as_str()), Some("B"));
}

#[test]
fn a_turf_created_inside_a_base_is_not_a_member() {
    // The Turf drawn on a Forum of the Base belongs to the Forum: the Forum is below it in the
    // paint order (nested-containment keeps this scenario, its case is the one that still holds).
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 300.0, 300.0)),
        shape("F", "forumMarket", Some("A"), (150.0, 150.0, 143.0, 226.0)),
    ]);
    arm(&mut e, "turf");
    click(&mut e, 220.0, 200.0);
    let turf = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "turf")
        .unwrap();
    assert_eq!(turf.parent.as_ref().map(|p| p.0.as_str()), Some("F"));
}

#[test]
fn a_turf_created_inside_a_base_with_nothing_below_it_is_contained_by_it() {
    let mut e = world();
    arm(&mut e, "turf");
    click(&mut e, 200.0, 200.0);
    let turf = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "turf")
        .unwrap();
    assert_eq!(turf.parent.as_ref().map(|p| p.0.as_str()), Some("A"));
}

#[test]
fn a_base_created_on_another_base_is_contained_by_it() {
    let mut e = bases_overlapping();
    arm(&mut e, "base");
    click(&mut e, 300.0, 250.0);
    let created = e.document().shapes.last().unwrap();
    assert_eq!(created.kind.as_str(), "base");
    assert_eq!(created.parent.as_ref().map(|p| p.0.as_str()), Some("B"));
}

#[test]
fn the_new_member_follows_its_base() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 200.0, 200.0);
    let member = e.document().shapes.last().unwrap().id.0.clone();
    let before = pos(&e, &member);
    // The top of the outline: the new bar is wider than the Base and covers its left side.
    drag(&mut e, (200.0, 100.0), (230.0, 100.0));
    let after = pos(&e, &member);
    assert_eq!((after.0 - before.0, after.1 - before.1), (30.0, 0.0));
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
}

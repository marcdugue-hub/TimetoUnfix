//! `shape-lifecycle` / Deleting shapes: Delete and Backspace remove the selection as one undo
//! step; a Base takes its members with it. Black-box tests on the public surface of the editor.

mod common;

use board_core::{Editor, Input, Mods};
use common::*;

/// A at (100, 100) with members `m1` and `o1`; B and C are other Bases. The outline of A is
/// reachable at (100, 200); `m1` is hit at (200, 200); `o1` at (200, 245).
fn world() -> Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
        shape("C", "base", None, (100.0, 400.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
        shape("o1", "crewBar", Some("A"), (60.0, 230.0, 280.0, 30.0)),
    ])
}

fn delete(e: &mut Editor) -> board_core::Delta {
    e.handle(Input::KeyDown {
        key: "Delete".to_owned(),
        mods: mods(),
        t: 0.0,
    })
}

#[test]
fn delete_removes_the_selected_shape_and_clears_the_selection() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
    let d = delete(&mut e);
    assert_eq!(ids(&e), ["A", "B", "C", "o1"]);
    assert!(sel(&e).is_empty());
    assert_eq!(d.removed, [board_core::ShapeId::new("m1")]);
    assert!(d.selection.is_empty());
    assert!(d.order.is_some());
}

#[test]
fn backspace_removes_the_selected_shape() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Backspace", mods());
    assert_eq!(ids(&e), ["A", "B", "C", "o1"]);
}

#[test]
fn deleting_a_base_deletes_its_members_in_one_step() {
    let mut e = world();
    click(&mut e, 100.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    delete(&mut e);
    assert_eq!(ids(&e), ["B", "C"]);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn deleting_a_turf_deletes_its_crew_and_its_avatar_in_one_step_and_undo_restores_the_tree() {
    // Three depths: the Turf T holds the Crew bar C, which holds the avatar V. A is the Base.
    let mut e = editor_free(vec![
        shape("A", "base", None, (100.0, 100.0, 500.0, 450.0)),
        shape("T", "turf", Some("A"), (130.0, 160.0, 400.0, 150.0)),
        shape("C", "crewBar", Some("T"), (150.0, 200.0, 300.0, 44.0)),
        shape("V", "avatar", Some("C"), (200.0, 190.0, 40.0, 40.0)),
    ]);
    let before = e.document().clone();
    // The top band of the Turf, above the bar and away from the outline of the Base.
    click(&mut e, 160.0, 180.0);
    assert_eq!(sel(&e), ["T"]);
    delete(&mut e);
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(e.document(), &before);
    assert!(sel(&e).is_empty());
}

#[test]
fn deleting_a_member_leaves_its_base_and_the_other_member() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    delete(&mut e);
    assert!(e.document().find(&board_core::ShapeId::new("A")).is_some());
    assert!(e.document().find(&board_core::ShapeId::new("o1")).is_some());
}

#[test]
fn a_member_is_not_deleted_twice_when_its_base_is_also_selected() {
    let mut e = world();
    let before = e.document().clone();
    click(&mut e, 100.0, 200.0);
    shift_click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["A", "m1"]);
    delete(&mut e);
    assert_eq!(ids(&e), ["B", "C"]);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(e.document(), &before);
}

#[test]
fn a_selection_of_two_bars_is_deleted_as_one_step() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 200.0, 245.0);
    assert_eq!(sel(&e), ["m1", "o1"]);
    delete(&mut e);
    assert_eq!(ids(&e), ["A", "B", "C"]);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn delete_with_nothing_selected_does_nothing_and_records_nothing() {
    let mut e = world();
    let before = e.document().clone();
    let d = delete(&mut e);
    assert_eq!(e.document(), &before);
    assert!(!e.can_undo());
    assert!(d.removed.is_empty());
}

#[test]
fn delete_during_a_drag_does_nothing_and_the_drag_continues() {
    let mut e = world();
    down(&mut e, 500.0, 200.0);
    mv(&mut e, 520.0, 200.0);
    mv(&mut e, 540.0, 200.0);
    delete(&mut e);
    assert_eq!(ids(&e).len(), 5);
    mv(&mut e, 560.0, 200.0);
    assert_eq!(pos(&e, "B"), (560.0, 100.0));
    up(&mut e, 560.0, 200.0);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn undo_of_a_deletion_restores_every_shape_at_its_former_place() {
    let mut e = world();
    let before = e.document().clone();
    click(&mut e, 100.0, 200.0);
    shift_click(&mut e, 500.0, 200.0);
    shift_click(&mut e, 100.0, 500.0);
    assert_eq!(sel(&e), ["A", "B", "C"]);
    delete(&mut e);
    assert!(ids(&e).is_empty());
    key(&mut e, "z", accel());
    assert_eq!(e.document(), &before);
    assert!(sel(&e).is_empty());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert!(ids(&e).is_empty());
}

#[test]
fn the_counter_is_not_reused_after_a_deletion() {
    let mut e = world();
    arm(&mut e, "crewBar");
    click(&mut e, 800.0, 700.0);
    let first = ids(&e).last().unwrap().clone();
    delete(&mut e);
    arm(&mut e, "crewBar");
    click(&mut e, 800.0, 700.0);
    let second = ids(&e).last().unwrap().clone();
    assert_ne!(first, second);
}

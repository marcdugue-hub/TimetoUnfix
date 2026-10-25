//! `shape-definitions` / Every kind has a definition: the rules read the role of a kind, not its
//! name. The Turf is the free kind of this change: hit on its surface, no footprint, no members.

mod common;

use board_core::{KindId, Role, definition};
use common::*;

fn world() -> board_core::Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
    ])
}

#[test]
fn the_turf_is_a_free_kind() {
    let turf = definition(&KindId::new("turf")).expect("a definition for the turf");
    assert_eq!(turf.role, Role::Free);
}

#[test]
fn a_free_shape_is_hit_on_its_whole_surface() {
    let mut e = editor(vec![shape("T", "turf", None, (400.0, 100.0, 200.0, 100.0))]);
    click(&mut e, 500.0, 150.0);
    assert_eq!(sel(&e), ["T"]);
}

#[test]
fn a_container_is_hit_inside_its_outline_and_a_member_by_its_surface() {
    let mut e = world();
    click(&mut e, 200.0, 140.0);
    assert_eq!(sel(&e), ["A"], "inside the Base, away from the outline");
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
}

#[test]
fn a_free_shape_adds_nothing_to_any_footprint() {
    // The turf starts clear of the Base and is dragged across it with the rule on: it neither
    // stops at the Base nor pushes it.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("T", "turf", None, (350.0, 150.0, 100.0, 50.0)),
    ]);
    drag(&mut e, (400.0, 175.0), (100.0, 175.0));
    assert_eq!(pos(&e, "T"), (50.0, 150.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn a_free_shape_moves_alone() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
        shape("T", "turf", None, (140.0, 120.0, 120.0, 150.0)),
    ]);
    // The test is about the free shape moving alone, not about the alignment lines.
    guides_off(&mut e);
    drag(&mut e, (200.0, 250.0), (600.0, 250.0));
    assert_eq!(pos(&e, "T"), (540.0, 120.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(pos(&e, "m1"), (150.0, 180.0));
}

#[test]
fn a_container_carries_its_members_and_a_member_adds_to_the_footprint() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (140.0, 200.0));
    assert_eq!(pos(&e, "A"), (140.0, 100.0));
    assert_eq!(pos(&e, "m1"), (190.0, 180.0));
}

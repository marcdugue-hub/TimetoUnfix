//! The two entries of the online client (collab-spike, design D5): remote shapes applied with no
//! history record, and the author seed of the new ids (change `author-scoped-ids`, design D1,
//! which replaced the spike prefix). Black-box tests on the editor.

mod common;

use board_core::{Delta, Editor, Input, Shape, ShapeId};
use common::*;

fn remote(e: &mut Editor, put: Vec<Shape>, delete: &[&str]) -> Delta {
    e.handle(Input::RemoteShapes {
        put,
        delete: delete.iter().map(|id| ShapeId::new(id)).collect(),
        t: 0.0,
    })
}

fn seed(e: &mut Editor, seed: Option<&str>) {
    e.handle(Input::SetAuthorSeed {
        seed: seed.map(str::to_owned),
        t: 0.0,
    });
}

/// A at (100, 100) and B at (500, 100), two Bases; `m1` a member of A hit at (200, 200).
fn world() -> Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
    ])
}

#[test]
fn remote_shapes_insert_a_new_record_on_top_of_the_paint_order() {
    let mut e = world();
    let d = remote(
        &mut e,
        vec![shape(
            "p1.post-it-4",
            "postIt",
            None,
            (900.0, 100.0, 120.0, 120.0),
        )],
        &[],
    );
    assert_eq!(ids(&e), ["A", "B", "m1", "p1.post-it-4"]);
    assert_eq!(pos(&e, "p1.post-it-4"), (900.0, 100.0));
    assert!(d.changed.iter().any(|s| s.id.0 == "p1.post-it-4"));
    assert!(d.order.is_some());
}

#[test]
fn remote_shapes_replace_a_known_record_in_place() {
    let mut e = world();
    let d = remote(
        &mut e,
        vec![shape("B", "base", None, (520.0, 140.0, 240.0, 200.0))],
        &[],
    );
    assert_eq!(ids(&e), ["A", "B", "m1"]);
    assert_eq!(pos(&e, "B"), (520.0, 140.0));
    assert_eq!(get(&e, "B").w, 240.0);
    assert!(d.changed.iter().any(|s| s.id.0 == "B"));
}

#[test]
fn remote_shapes_delete_a_record() {
    let mut e = world();
    let d = remote(&mut e, vec![], &["B"]);
    assert_eq!(ids(&e), ["A", "m1"]);
    assert_eq!(d.removed, [ShapeId::new("B")]);
}

#[test]
fn remote_shapes_record_no_history_entry() {
    let mut e = world();
    remote(
        &mut e,
        vec![shape(
            "p1.post-it-4",
            "postIt",
            None,
            (900.0, 100.0, 120.0, 120.0),
        )],
        &["B"],
    );
    assert!(!e.can_undo());
    assert_eq!(e.undo_count(), 0);
    // An own gesture is still one step, and its undo leaves the remote changes alone. A Base,
    // since a new post-it opens its text, which takes the keyboard.
    create(&mut e, "base", 1500.0, 1500.0);
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(ids(&e), ["A", "m1", "p1.post-it-4"]);
}

#[test]
fn remote_shapes_drop_a_deleted_id_from_the_selection() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
    let d = remote(&mut e, vec![], &["m1"]);
    assert!(sel(&e).is_empty());
    assert!(d.selection.is_empty());
}

#[test]
fn author_seed_makes_new_ids_carry_the_participant_seed() {
    let mut e = editor(vec![]);
    seed(&mut e, Some("p1"));
    create(&mut e, "base", 400.0, 400.0);
    assert_eq!(ids(&e), ["base-p1-0"]);
}

#[test]
fn author_seed_none_restores_the_plain_form() {
    let mut e = editor(vec![]);
    seed(&mut e, Some("p1"));
    create(&mut e, "base", 400.0, 400.0);
    seed(&mut e, None);
    create(&mut e, "base", 1600.0, 400.0);
    assert_eq!(ids(&e), ["base-p1-0", "base-1"]);
}

#[test]
fn author_seed_is_not_an_undo_step() {
    let mut e = editor(vec![]);
    seed(&mut e, Some("p2"));
    assert!(!e.can_undo());
    create(&mut e, "base", 400.0, 400.0);
    assert_eq!(ids(&e), ["base-p2-0"]);
}

//! Change `presence`, design D5: the elements another participant of an online board holds by its
//! selection. Here they are neither selectable nor changeable; a step or an undo that would change
//! one changes nothing and records nothing, and the undo stays for after the hold.

mod common;

use board_core::{Editor, Input, ShapeId};
use common::*;

fn held(e: &mut Editor, ids: &[&str]) {
    e.handle(Input::SetHeld {
        ids: ids.iter().map(|s| ShapeId::new(s)).collect(),
        t: 0.0,
    });
}

/// Two Post-its: `a` at (0, 0) and `b` at (400, 0), both 200 x 200.
fn two_notes() -> Editor {
    let mut e = editor(vec![
        shape("a", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("b", "postIt", None, (400.0, 0.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    e
}

#[test]
fn held_a_press_on_a_held_element_selects_nothing() {
    let mut e = two_notes();
    click(&mut e, 500.0, 100.0);
    assert_eq!(sel(&e), ["b"]);
    held(&mut e, &["a"]);
    click(&mut e, 100.0, 100.0);
    assert!(sel(&e).is_empty(), "the press selected {:?}", sel(&e));
    drag(&mut e, (100.0, 100.0), (100.0, 400.0));
    assert_eq!(pos(&e, "a"), (0.0, 0.0), "the held Post-it moved");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn held_marquee_and_select_all_leave_a_held_element_out() {
    let mut e = two_notes();
    held(&mut e, &["a"]);
    drag(&mut e, (-50.0, -50.0), (650.0, 250.0));
    assert_eq!(sel(&e), ["b"], "the marquee");
    key(&mut e, "Escape", mods());
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["b"], "Select all");
}

#[test]
fn held_a_newly_held_element_leaves_the_selection() {
    let mut e = two_notes();
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["a", "b"]);
    held(&mut e, &["a"]);
    assert_eq!(sel(&e), ["b"]);
    drag(&mut e, (500.0, 100.0), (500.0, 400.0));
    assert_eq!(pos(&e, "b"), (400.0, 300.0), "the Post-it b moved");
    assert_eq!(pos(&e, "a"), (0.0, 0.0), "the held Post-it moved");
}

#[test]
fn held_a_step_that_deletes_a_held_element_records_nothing() {
    // A Base whose member is held: deleting the Base would delete its member.
    let mut e = editor(vec![
        shape("B", "base", None, (0.0, 0.0, 400.0, 400.0)),
        shape("m", "crewBar", Some("B"), (100.0, 300.0, 200.0, 40.0)),
    ]);
    guides_off(&mut e);
    held(&mut e, &["m"]);
    click(&mut e, 200.0, 100.0);
    assert_eq!(sel(&e), ["B"]);
    key(&mut e, "Delete", mods());
    assert_eq!(ids(&e), ["B", "m"], "the step deleted something");
    assert_eq!(e.undo_count(), 0, "the refused step was recorded");
}

#[test]
fn held_an_undo_that_moves_a_held_element_waits_for_the_release() {
    let mut e = two_notes();
    drag(&mut e, (100.0, 100.0), (100.0, 400.0));
    assert_eq!(pos(&e, "a"), (0.0, 300.0));
    assert_eq!(e.undo_count(), 1);
    held(&mut e, &["a"]);
    undo(&mut e);
    assert_eq!(
        pos(&e, "a"),
        (0.0, 300.0),
        "the undo moved the held Post-it"
    );
    assert_eq!(e.undo_count(), 1, "the undo left its stack");
    held(&mut e, &[]);
    undo(&mut e);
    assert_eq!(pos(&e, "a"), (0.0, 0.0), "the undo after the release");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn held_clear_selection_drops_the_selection_and_records_nothing() {
    let mut e = two_notes();
    drag(&mut e, (100.0, 100.0), (100.0, 400.0));
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["a", "b"]);
    e.handle(Input::ClearSelection { t: 0.0 });
    assert!(sel(&e).is_empty(), "the selection is {:?}", sel(&e));
    assert_eq!(e.undo_count(), 1, "a step was recorded");
    assert_eq!(pos(&e, "a"), (0.0, 300.0));
}

/// A Turf whose disc follows the slot 2 of the document colours (`#336699`), held by another
/// participant.
fn held_turf_on_slot_2() -> board_core::Editor {
    let mut turf = shape("T", "turfHouse", None, (100.0, 100.0, 400.0, 300.0));
    turf.icon_fill = Some("#336699".to_owned());
    turf.color_refs = Some(board_model::ColorRefs {
        icon_fill: Some(2),
        ..Default::default()
    });
    let mut e = Editor::new();
    e.seed(board_core::Document {
        shapes: vec![turf],
        document_colors: vec![slot_2("#336699")],
        ..board_core::Document::default()
    });
    held(&mut e, &["T"]);
    e
}

fn slot_2(hex: &str) -> board_model::DocumentColor {
    board_model::DocumentColor {
        slot: 2,
        hex: hex.to_owned(),
        name: None,
    }
}

/// A selected element is held by its selector › An Apply of the document colours that would
/// recolour a held element changes nothing (design D5: such a step changes nothing on the board
/// and sends nothing, like any other step that touches a held element).
#[test]
fn held_an_apply_of_the_document_colours_that_recolours_a_held_element_changes_nothing() {
    let mut e = held_turf_on_slot_2();
    e.handle(Input::SetDocumentColors {
        colors: vec![slot_2("#ff0000")],
        t: 0.0,
    });
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
    assert_eq!(e.document().document_colors, vec![slot_2("#336699")]);
    assert_eq!(e.undo_count(), 0, "the refused Apply was recorded");

    let mut e = held_turf_on_slot_2();
    e.handle(Input::ApplyDocumentStyle {
        colors: Some(vec![slot_2("#ff0000")]),
        text_sizes: None,
        heights: Vec::new(),
        t: 0.0,
    });
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
    assert_eq!(e.document().document_colors, vec![slot_2("#336699")]);
    assert_eq!(e.undo_count(), 0, "the refused Apply was recorded");
}

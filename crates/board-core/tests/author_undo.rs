//! Change `author-undo`: in a shared document, undo and redo touch only the author's own steps;
//! an own step another participant changed since is skipped (spec `undo-redo`, `board-core`).
//! Black-box tests on the editor, remote patches handed as a server would relay them.

mod common;

use board_core::{Editor, PatchOp, Shape, ShapeId};
use common::patches::*;
use common::*;

/// A frame of 320 by 180 at `(x, y)`, named `name`.
fn frame(id: &str, x: f64, y: f64, name: &str) -> Shape {
    let mut s = shape(id, "frame", None, (x, y, 320.0, 180.0));
    s.name = Some(name.to_owned());
    s
}

/// The ids of the sequence of the slides, in order.
fn seq(e: &Editor) -> Vec<String> {
    e.document()
        .presentation
        .iter()
        .map(|id| id.0.clone())
        .collect()
}

/// A remote patch that sets the sequence of the slides to `ids`.
fn slides(ids: &[&str]) -> PatchOp {
    PatchOp::Slides {
        ids: ids.iter().map(|id| ShapeId::new(id)).collect(),
    }
}

/// The frames "A" and "B" in a row on one page, in that sequence.
fn two_frames() -> Editor {
    let mut e = editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
    ]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    settle(&mut e);
    assert_eq!(seq(&e), ["A", "B"]);
    e
}

// ------------------------------------------------------------------ the order of the slides

/// A remote patch marks the own steps it overtakes › The next own step records the order of the slides a remote patch left
#[test]
fn marks_the_next_own_step_records_the_order_of_the_slides_a_remote_patch_left() {
    let mut e = two_frames();
    remote(&mut e, vec![slides(&["B", "A"])], 1);
    assert_eq!(seq(&e), ["B", "A"]);
    create(&mut e, "frame", 300.0, 900.0);
    assert_eq!(seq(&e).len(), 3, "the created frame joins the sequence");
    undo(&mut e);
    assert_eq!(seq(&e), ["B", "A"]);
}

// ------------------------------------------------------------------ a step of shapes

/// Two Post-its: "P" at (100, 100) and "Q" at (100, 600), guides off, the author seed `ab`.
fn two_notes() -> Editor {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (100.0, 600.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    settle(&mut e);
    e
}

/// A remote patch marks the own steps it overtakes › A remote move of a shape of my step marks it
#[test]
fn skip_a_remote_move_of_a_shape_of_my_step_marks_it() {
    let mut e = two_notes();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    assert_eq!(pos(&e, "P"), (300.0, 100.0));
    let elsewhere = moved(&e, "P", 900.0, 100.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    let undone = undo(&mut e);
    assert_eq!(pos(&e, "P"), (900.0, 100.0));
    assert!(undone.patch.is_none(), "{:?}", undone.patch);
    assert!(!e.can_undo());
}

/// A remote patch marks the own steps it overtakes › A remote move of another shape marks nothing
#[test]
fn marks_nothing_for_a_remote_move_of_another_shape() {
    let mut e = two_notes();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    let elsewhere = moved(&e, "Q", 900.0, 600.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    undo(&mut e);
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
    assert_eq!(pos(&e, "Q"), (900.0, 600.0));
}

/// Undo skips a step another participant changed since › Undo skips a move of a shape another participant moved since
#[test]
fn skip_undo_skips_a_move_of_a_shape_another_participant_moved_since() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    let elsewhere = moved(&e, "P", 700.0, 500.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    let undone = undo(&mut e);
    assert_eq!(pos(&e, "P"), (700.0, 500.0));
    assert!(undone.patch.is_none(), "{:?}", undone.patch);
    assert!(!e.can_undo());
    assert!(!e.can_redo());
}

/// Undo skips a step another participant changed since › The same undo goes on below a skipped step
#[test]
fn skip_the_same_undo_goes_on_below_a_skipped_step() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    create(&mut e, "baseStronglyAligned", 900.0, 900.0);
    let base = ids(&e)
        .into_iter()
        .find(|id| id != "P")
        .expect("the created Base");
    click(&mut e, 2000.0, 2000.0);
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    assert_eq!(pos(&e, "P"), (300.0, 100.0));
    let elsewhere = moved(&e, "P", 100.0, 500.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    let undone = undo(&mut e);
    assert_eq!(
        ids(&e),
        ["P"],
        "one press skips the drag and takes back the Base"
    );
    assert_eq!(pos(&e, "P"), (100.0, 500.0));
    let patch = patch_of(&undone, "undo");
    assert_eq!(
        patch.ops,
        vec![PatchOp::Delete {
            page: page_id("page-0"),
            id: ShapeId::new(&base),
        }]
    );
    redo(&mut e);
    assert!(ids(&e).contains(&base));
    assert_eq!(pos(&e, "P"), (100.0, 500.0));
}

/// Undo skips a step another participant changed since › A step over several shapes is skipped whole
#[test]
fn skip_a_step_over_several_shapes_is_skipped_whole() {
    let mut e = two_notes();
    click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 200.0, 700.0);
    assert_eq!(sel(&e).len(), 2);
    drag(&mut e, (200.0, 200.0), (500.0, 200.0));
    assert_eq!(pos(&e, "P"), (400.0, 100.0));
    assert_eq!(pos(&e, "Q"), (400.0, 600.0));
    let elsewhere = moved(&e, "Q", 1200.0, 900.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    undo(&mut e);
    assert_eq!(pos(&e, "P"), (400.0, 100.0));
    assert_eq!(pos(&e, "Q"), (1200.0, 900.0));
}

/// Undo skips a step another participant changed since › A change of another shape does not skip the step
#[test]
fn does_not_skip_for_a_change_of_another_shape() {
    let mut e = two_notes();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    let mut red = get(&e, "Q").clone();
    red.fill = Some("#ff0000".to_owned());
    remote(&mut e, vec![put("page-0", red)], 1);
    let undone = undo(&mut e);
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
    assert_eq!(get(&e, "Q").fill.as_deref(), Some("#ff0000"));
    assert!(undone.patch.is_some());
}

/// Undo skips a step another participant changed since › Redo skips a step another participant changed since
#[test]
fn skip_redo_skips_a_step_another_participant_changed_since() {
    let mut e = two_notes();
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    undo(&mut e);
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
    let elsewhere = moved(&e, "P", 900.0, 100.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    let redone = redo(&mut e);
    assert_eq!(pos(&e, "P"), (900.0, 100.0));
    assert!(redone.patch.is_none(), "{:?}", redone.patch);
    assert!(!e.can_redo());
}

/// A remote patch marks the own steps it overtakes › A remote change held aside and dropped marks nothing
#[test]
fn marks_nothing_for_a_remote_change_held_aside_and_dropped() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    press_and_move(&mut e, (200.0, 200.0), (400.0, 200.0));
    let elsewhere = moved(&e, "P", 900.0, 700.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    up(&mut e, 400.0, 200.0);
    assert_eq!(
        pos(&e, "P"),
        (300.0, 100.0),
        "the own drag is the last writer"
    );
    undo(&mut e);
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
}

// ------------------------------------------------------------------ a page step

/// Undo skips a step another participant changed since › A step on a page another participant deleted is skipped
#[test]
fn page_a_step_on_a_page_another_participant_deleted_is_skipped() {
    let mut e = two_pages();
    guides_off(&mut e);
    seed(&mut e, "ab");
    switch(&mut e, "page-5");
    let note = create_note(&mut e, 300.0, 300.0);
    assert!(page_ids(&e, "page-5").contains(&note));
    remote(
        &mut e,
        vec![PatchOp::PageDelete {
            id: page_id("page-5"),
        }],
        1,
    );
    assert_eq!(page_list(&e), ["page-0"]);
    let undone = undo(&mut e);
    assert_eq!(page_list(&e), ["page-0"]);
    assert!(undone.patch.is_none(), "{:?}", undone.patch);
    assert!(!e.can_undo());
    assert!(!e.can_redo(), "a skipped step goes to neither stack");
}

/// Undo skips a step another participant changed since › Undoing a page creation is skipped when another participant drew on it
#[test]
fn page_undoing_a_page_creation_is_skipped_when_another_participant_drew_on_it() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    create_page(&mut e, Some("Ideas"));
    let created = current(&e);
    assert_eq!(page_list(&e).len(), 2);
    let note = shape("postIt-cd-0", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    remote(&mut e, vec![put(&created, note)], 1);
    let undone = undo(&mut e);
    assert!(page_list(&e).contains(&created));
    assert_eq!(page_ids(&e, &created), ["postIt-cd-0"]);
    assert!(undone.patch.is_none(), "{:?}", undone.patch);
}

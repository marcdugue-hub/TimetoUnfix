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

/// Undo skips a step another participant changed since › A rename of a page another participant renamed since is skipped
#[test]
fn page_a_rename_of_a_page_another_participant_renamed_since_is_skipped() {
    let mut e = two_pages();
    seed(&mut e, "ab");
    rename_page(&mut e, "page-5", "Plan");
    create_page(&mut e, None);
    let created = current(&e);
    assert_eq!(page_names(&e), ["Page 1", "Plan", "Page 3"]);
    remote(
        &mut e,
        vec![
            PatchOp::PageRename {
                id: page_id("page-5"),
                name: "Ideas".to_owned(),
            },
            PatchOp::PageRename {
                id: page_id(&created),
                name: "Notes".to_owned(),
            },
        ],
        1,
    );
    undo(&mut e);
    undo(&mut e);
    assert_eq!(page_names(&e), ["Page 1", "Ideas", "Notes"]);
    assert!(!e.can_undo());
}

/// Undo skips a step another participant changed since › A move or a background of a page another participant changed since is skipped
#[test]
fn page_a_move_or_a_background_of_a_page_another_participant_changed_since_is_skipped() {
    let mut e = three_pages();
    seed(&mut e, "ab");
    reorder_page(&mut e, "page-6", 1);
    e.handle(board_core::Input::SetPageBackground {
        page: "page-0".to_owned(),
        color: Some("#ffcccc".to_owned()),
        slot: None,
        t: 0.0,
    });
    assert_eq!(page_list(&e), ["page-0", "page-6", "page-5"]);
    remote(
        &mut e,
        vec![
            PatchOp::PageMove {
                id: page_id("page-6"),
                index: 0,
            },
            PatchOp::PageBackground {
                id: page_id("page-0"),
                color: Some("#ccffcc".to_owned()),
                slot: None,
            },
        ],
        1,
    );
    undo(&mut e);
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-6", "page-0", "page-5"]);
    let first = e.document().pages.iter().find(|p| p.id.0 == "page-0");
    assert_eq!(first.and_then(|p| p.background.as_deref()), Some("#ccffcc"));
    assert!(!e.can_undo());
}

// ------------------------------------------------------------------ the document level

/// A remote patch marks the own steps it overtakes › A remote setting that leaves the text sizes marks no text size step
#[test]
fn marks_no_text_sizes_step_for_a_remote_setting_that_leaves_the_text_sizes() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    let former = e.document().settings.text_sizes;
    e.handle(board_core::Input::ApplyDocumentStyle {
        colors: None,
        text_sizes: Some(board_model::TextSizes {
            avatar_name: Some(12),
            ..board_model::TextSizes::default()
        }),
        heights: Vec::new(),
        t: 0.0,
    });
    assert_ne!(e.document().settings.text_sizes, former);
    let mut settings = e.document().settings.clone();
    assert!(!settings.grid);
    settings.grid = true;
    remote(&mut e, vec![PatchOp::Settings { settings }], 1);
    undo(&mut e);
    assert_eq!(e.document().settings.text_sizes, former);
    assert!(e.document().settings.grid, "the grid stays on");
}

/// Moves the slide `id` to `index` of the sequence, as Move up and Move down do.
fn reorder_slide(e: &mut Editor, id: &str, index: usize) {
    e.handle(board_core::Input::ReorderSlide {
        id: id.to_owned(),
        index,
        t: 0.0,
    });
}

/// Undo skips a step another participant changed since › A reorder of the slides another participant changed since is skipped
#[test]
fn slides_a_reorder_of_the_slides_another_participant_changed_since_is_skipped() {
    let mut e = editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
        frame("C", 1100.0, 100.0, "C"),
    ]);
    seed(&mut e, "ab");
    settle(&mut e);
    reorder_slide(&mut e, "A", 1);
    assert_eq!(seq(&e), ["B", "A", "C"]);
    remote(&mut e, vec![slides(&["B", "C", "A"])], 1);
    let undone = undo(&mut e);
    assert_eq!(seq(&e), ["B", "C", "A"]);
    assert!(undone.patch.is_none(), "{:?}", undone.patch);
    assert!(!e.can_undo());
}

/// Undo keeps the order of the slides another participant changed › Undo of a frame creation overtaken by a remote reorder keeps the remote order
#[test]
fn slides_undo_of_a_frame_creation_overtaken_by_a_remote_reorder_keeps_the_remote_order() {
    let mut e = two_frames();
    create(&mut e, "frame", 300.0, 900.0);
    let created = seq(&e)[2].clone();
    remote(&mut e, vec![slides(&["B", "A", &created])], 1);
    undo(&mut e);
    assert_eq!(seq(&e), ["B", "A"]);
    assert!(e.document().find(&ShapeId::new(&created)).is_none());
    redo(&mut e);
    assert_eq!(seq(&e), ["B", "A", created.as_str()]);
}

/// A remote patch marks the own steps it overtakes › A remote change of a document-level part marks the own step of that part
#[test]
fn marks_the_own_step_of_a_document_level_part_a_remote_change_changed() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    let color = |hex: &str| board_model::DocumentColor {
        slot: 1,
        hex: hex.to_owned(),
        name: None,
    };
    let sizes = |n: u16| board_model::TextSizes {
        avatar_name: Some(n),
        ..board_model::TextSizes::default()
    };
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![color("#123456")],
        t: 0.0,
    });
    e.handle(board_core::Input::ApplyDocumentStyle {
        colors: None,
        text_sizes: Some(sizes(12)),
        heights: Vec::new(),
        t: 0.0,
    });
    common::commands::apply(&mut e, r#"{"op":"setDocument","title":"Retail"}"#);
    assert_eq!(e.document().meta.title.as_deref(), Some("Retail"));
    let mut settings = e.document().settings.clone();
    settings.text_sizes = sizes(20);
    remote(
        &mut e,
        vec![
            PatchOp::DocumentColors {
                colors: vec![color("#abcdef")],
            },
            PatchOp::Settings { settings },
            PatchOp::Properties {
                properties: board_model::DocumentState {
                    title: Some("Wholesale".to_owned()),
                    author: None,
                    description: None,
                    language: None,
                },
            },
        ],
        1,
    );
    for _ in 0..3 {
        undo(&mut e);
    }
    let d = e.document();
    assert_eq!(d.document_colors, vec![color("#abcdef")]);
    assert_eq!(d.settings.text_sizes, sizes(20));
    assert_eq!(d.meta.title.as_deref(), Some("Wholesale"));
    assert!(!e.can_undo());
}

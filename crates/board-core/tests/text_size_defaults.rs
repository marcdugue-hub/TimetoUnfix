//! Change `text-size-defaults`, core side: the Apply of the Properties dialog that writes the text
//! sizes of the document (spec `document-properties`, "Applying the text sizes is one undo step
//! that every element of the family follows"; spec `undo-redo`, "Changing the text sizes of the
//! document is one undo step"), and the heights that follow a family size (spec `text-style`, "The
//! document gives a text size to each family of elements").

mod common;

use board_core::input::TextHeight;
use board_core::{Document, DocumentColor, Editor, Input, Settings, Shape};
use board_model::TextSizes;
use common::*;

fn slot(n: u8, hex: &str) -> DocumentColor {
    DocumentColor {
        slot: n,
        hex: hex.to_owned(),
        name: None,
    }
}

fn avatar(id: &str, name: &str, x: f64) -> Shape {
    let mut s = shape(id, "avatar", None, (x, 100.0, 20.0, 20.0));
    s.text = Some(name.to_owned());
    s
}

fn avatar_names(size: u16) -> TextSizes {
    TextSizes {
        avatar_name: Some(size),
        ..TextSizes::default()
    }
}

/// Two pages: "Alice" on the first (current), "Bob" on the second.
fn two_pages() -> Editor {
    paged_editor(
        vec![avatar("A", "Alice", 100.0)],
        vec![page("page-1", "Page 2", vec![avatar("B", "Bob", 100.0)])],
        10,
    )
}

fn apply(
    e: &mut Editor,
    colors: Option<Vec<DocumentColor>>,
    text_sizes: Option<TextSizes>,
    heights: Vec<TextHeight>,
) -> board_core::Delta {
    e.handle(Input::ApplyDocumentStyle {
        colors,
        text_sizes,
        heights,
        t: 0.0,
    })
}

fn sizes(e: &Editor) -> TextSizes {
    e.document().settings.text_sizes
}

/// Every shape of every page, in page order.
fn all(e: &Editor) -> Vec<Shape> {
    e.document().all_shapes().cloned().collect()
}

/// Applying the text sizes is one undo step that every element of the family follows › Avatar
/// names at 12 draw every avatar name at 12: the document holds the size, the shapes hold none.
#[test]
fn avatar_names_at_12_draw_every_avatar_name_at_12() {
    let mut e = two_pages();
    let shapes = all(&e);
    let steps = e.undo_count();
    apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    assert_eq!(sizes(&e).avatar_name, Some(12));
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(all(&e), shapes);
    assert!(all(&e).iter().all(|s| s.font_size.is_none()));
}

/// Applying the text sizes is one undo step that every element of the family follows › Apply with
/// unchanged text sizes adds no step: the redo stack is kept.
#[test]
fn apply_with_unchanged_text_sizes_adds_no_step() {
    let mut e = editor(vec![shape("S", "base", None, (100.0, 100.0, 416.0, 400.0))]);
    drag(&mut e, (300.0, 150.0), (350.0, 200.0));
    undo(&mut e);
    assert_eq!(e.redo_count(), 1);
    let steps = e.undo_count();
    apply(&mut e, None, Some(TextSizes::default()), Vec::new());
    apply(&mut e, Some(Vec::new()), None, Vec::new());
    assert_eq!(e.undo_count(), steps);
    assert_eq!(e.redo_count(), 1);
}

/// Applying the text sizes is one undo step that every element of the family follows › Colors and
/// text sizes of one Apply are one step.
#[test]
fn colors_and_text_sizes_of_one_apply_are_one_step() {
    let mut e = Editor::new();
    let mut rect = shape("R", "shapeRect", None, (100.0, 100.0, 160.0, 100.0));
    rect.stroke = Some("#336699".to_owned());
    rect.color_refs = Some(board_core::ColorRefs {
        stroke: Some(2),
        ..Default::default()
    });
    #[allow(clippy::needless_update)]
    e.seed(Document {
        shapes: vec![rect],
        settings: Settings::default(),
        document_colors: vec![slot(2, "#336699")],
        ..Document::default()
    });
    let steps = e.undo_count();
    let post_its = TextSizes {
        post_it: Some(30),
        ..TextSizes::default()
    };
    apply(
        &mut e,
        Some(vec![slot(2, "#aa3300")]),
        Some(post_its),
        Vec::new(),
    );
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#aa3300"));
    assert_eq!(sizes(&e).post_it, Some(30));
    undo(&mut e);
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#336699"));
    assert_eq!(e.document().document_colors, vec![slot(2, "#336699")]);
    assert_eq!(sizes(&e), TextSizes::default());
    redo(&mut e);
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#aa3300"));
    assert_eq!(sizes(&e).post_it, Some(30));
}

/// Applying the text sizes is one undo step that every element of the family follows › Applying
/// text sizes marks the document.
#[test]
fn applying_text_sizes_marks_the_document() {
    let mut e = editor(vec![avatar("A", "Alice", 100.0)]);
    assert!(!e.modified());
    apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    assert!(e.modified());
    undo(&mut e);
    assert!(!e.modified());
}

/// Changing the text sizes of the document is one undo step › Undo and redo of a family size.
#[test]
fn undo_and_redo_of_a_family_size() {
    let mut e = editor(vec![avatar("A", "Alice", 100.0)]);
    apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    let steps = e.undo_count();
    undo(&mut e);
    assert_eq!(sizes(&e).avatar_name, None);
    assert_eq!(e.undo_count(), steps - 1);
    redo(&mut e);
    assert_eq!(sizes(&e).avatar_name, Some(12));
    assert_eq!(e.undo_count(), steps);
}

/// Changing the text sizes of the document is one undo step › Undo of a family size does not
/// switch page.
#[test]
fn undo_of_a_family_size_does_not_switch_page() {
    let mut e = two_pages();
    switch(&mut e, "page-1");
    apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    undo(&mut e);
    assert_eq!(current(&e), "page-1");
    assert_eq!(sizes(&e).avatar_name, None);
    redo(&mut e);
    assert_eq!(current(&e), "page-1");
    assert_eq!(sizes(&e).avatar_name, Some(12));
    switch(&mut e, "page-0");
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
}

/// Changing the text sizes of the document is one undo step › The controls of the Text sizes
/// section add no step: nothing is written while a gesture runs.
#[test]
fn nothing_during_a_gesture() {
    let mut e = editor(vec![shape("S", "base", None, (100.0, 100.0, 416.0, 400.0))]);
    down(&mut e, 300.0, 150.0);
    mv(&mut e, 320.0, 170.0);
    let steps = e.undo_count();
    apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    assert_eq!(sizes(&e), TextSizes::default());
    assert_eq!(e.undo_count(), steps);
    up(&mut e, 320.0, 170.0);
}

/// Applying the document colors is one undo step that recolors the elements › Changing a slot
/// recolors every referencing element on every page: the existing input keeps its own one step.
#[test]
fn set_document_colors_is_unchanged() {
    let mut e = editor(vec![avatar("A", "Alice", 100.0)]);
    let steps = e.undo_count();
    e.handle(Input::SetDocumentColors {
        colors: vec![slot(1, "#336699")],
        t: 0.0,
    });
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(e.document().document_colors, vec![slot(1, "#336699")]);
    assert_eq!(sizes(&e), TextSizes::default());
}

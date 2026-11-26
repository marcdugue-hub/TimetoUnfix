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

// ------------------------------------------------------------------ heights (text-style)

fn post_it(id: &str) -> Shape {
    let mut s = shape(id, "postIt", None, (600.0, 100.0, 200.0, 200.0));
    s.text = Some("one\n\ntwo".to_owned());
    s
}

fn post_its(size: u16) -> TextSizes {
    TextSizes {
        post_it: Some(size),
        ..TextSizes::default()
    }
}

fn height(id: &str, min_height: f64) -> Vec<TextHeight> {
    vec![TextHeight {
        id: board_core::ShapeId::new(id),
        min_height,
    }]
}

/// A shape of any page, current or parked.
fn anywhere(e: &Editor, id: &str) -> Shape {
    e.document()
        .all_shapes()
        .find(|s| s.id.0 == id)
        .cloned()
        .unwrap_or_else(|| panic!("no shape {id}"))
}

/// The document gives a text size to each family of elements › Post-its at 30 grow: in the same
/// step as the size, and the undo gives the former height back.
#[test]
fn post_its_at_30_grow() {
    let mut e = editor(vec![post_it("P")]);
    let steps = e.undo_count();
    apply(&mut e, None, Some(post_its(30)), height("P", 320.0));
    assert_eq!(get(&e, "P").h, 320.0);
    assert_eq!(get(&e, "P").font_size, None);
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(get(&e, "P").h, 200.0);
    assert_eq!(sizes(&e).post_it, None);
    redo(&mut e);
    assert_eq!(get(&e, "P").h, 320.0);
}

/// Applying the text sizes is one undo step that every element of the family follows › Post-its at
/// 30 grow in the same step: a Post-it of a page that is not current grows too.
#[test]
fn post_its_at_30_grow_on_another_page() {
    let mut e = paged_editor(
        Vec::new(),
        vec![page("page-1", "Page 2", vec![post_it("Q")])],
        10,
    );
    apply(&mut e, None, Some(post_its(30)), height("Q", 320.0));
    assert_eq!(anywhere(&e, "Q").h, 320.0);
    assert_eq!(current(&e), "page-0");
    undo(&mut e);
    assert_eq!(anywhere(&e, "Q").h, 200.0);
    assert_eq!(current(&e), "page-0");
}

/// The document gives a text size to each family of elements › Post-its at 30 grow: a Post-it only
/// grows, a smaller size never shrinks it.
#[test]
fn a_smaller_family_size_does_not_shrink_a_post_it() {
    let mut e = editor(vec![post_it("P")]);
    apply(&mut e, None, Some(post_its(10)), height("P", 60.0));
    assert_eq!(get(&e, "P").h, 200.0);
    assert_eq!(sizes(&e).post_it, Some(10));
}

/// The document gives a text size to each family of elements › A free text takes its family size:
/// an auto free text is one line of that size high.
#[test]
fn a_free_text_takes_its_family_size() {
    let mut t = shape("T", "text", None, (100.0, 100.0, 200.0, 20.8));
    t.text = Some("Plan".to_owned());
    let mut e = editor(vec![t]);
    let free_texts = TextSizes {
        free_text: Some(30),
        ..TextSizes::default()
    };
    apply(&mut e, None, Some(free_texts), height("T", 0.0));
    assert!((get(&e, "T").h - 39.0).abs() < 1e-9, "{}", get(&e, "T").h);
    undo(&mut e);
    assert_eq!(get(&e, "T").h, 20.8);
}

/// The document gives a text size to each family of elements › An avatar with its own size keeps
/// it: an element that holds a size of its own keeps its height too.
#[test]
fn an_element_with_its_own_size_keeps_its_height() {
    let mut p = post_it("P");
    p.font_size = Some(20);
    let mut e = editor(vec![p]);
    apply(&mut e, None, Some(post_its(30)), height("P", 320.0));
    assert_eq!(get(&e, "P").h, 200.0);
    assert_eq!(get(&e, "P").font_size, Some(20));
}

/// Applying the text sizes is one undo step that every element of the family follows › Post-its at
/// 30 grow in the same step: a height of an element whose family did not change is ignored.
#[test]
fn a_height_of_an_unchanged_family_is_ignored() {
    let mut e = editor(vec![post_it("P")]);
    apply(&mut e, None, Some(avatar_names(12)), height("P", 320.0));
    assert_eq!(get(&e, "P").h, 200.0);
}

/// The document gives a text size to each family of elements › Base and Turf titles at 20 impose
/// 20: the family follows the mode of the shape, a Base drawn as a marker is a marker name.
#[test]
fn the_family_of_a_marker_is_the_marker_name() {
    use board_core::text_family::text_family;
    use board_model::TextFamily;
    let base = shape("B", "baseStronglyAligned", None, (0.0, 0.0, 416.0, 400.0));
    let marker = shape("M", "baseStronglyAligned", None, (0.0, 0.0, 64.0, 64.0));
    assert_eq!(text_family(&base), Some(TextFamily::BaseTitle));
    assert_eq!(text_family(&marker), Some(TextFamily::MarkerName));
    assert_eq!(
        text_family(&shape(
            "C",
            "crewCapability",
            None,
            (0.0, 0.0, 136.0, 128.0)
        )),
        Some(TextFamily::CrewTitle)
    );
    assert_eq!(
        text_family(&shape("S", "starMaintenance", None, (0.0, 0.0, 28.0, 28.0))),
        None
    );
}

/// Applying the text sizes is one undo step that every element of the family follows › Avatar
/// names at 12 draw every avatar name at 12: the delta carries the sizes, and the undo the former.
#[test]
fn the_delta_carries_the_text_sizes() {
    let mut e = editor(vec![avatar("A", "Alice", 100.0)]);
    let d = apply(&mut e, None, Some(avatar_names(12)), Vec::new());
    assert_eq!(d.text_sizes.avatar_name, Some(12));
    let d = undo(&mut e);
    assert_eq!(d.text_sizes.avatar_name, None);
    let d = redo(&mut e);
    assert_eq!(d.text_sizes.avatar_name, Some(12));
}

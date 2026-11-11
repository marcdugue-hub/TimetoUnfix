//! Spec `frames` (change `frames`): the frame, a named rectangle with the ratio of the document that
//! marks one slide on a page. Each test names its requirement in its doc comment.

mod common;

use board_core::{Document, Editor, FrameRatio, Settings, Shape};
use common::*;

/// A frame of `w` by `h` at `(x, y)`, named `name`.
fn frame(id: &str, x: f64, y: f64, w: f64, h: f64, name: &str) -> Shape {
    let mut s = shape(id, "frame", None, (x, y, w, h));
    s.name = (!name.is_empty()).then(|| name.to_owned());
    s
}

/// An editor whose document has the frame ratio 4:3.
#[allow(clippy::needless_update)]
fn editor_4_3(shapes: Vec<Shape>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        settings: Settings {
            frame_ratio: FrameRatio::Standard,
            ..Settings::default()
        },
        ..Document::default()
    });
    e
}

/// An editor whose document is in `language`.
#[allow(clippy::needless_update)]
fn editor_in(language: &str, shapes: Vec<Shape>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        language: Some(language.to_owned()),
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// The frames of the current page, in paint order.
fn frames(e: &Editor) -> Vec<&Shape> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "frame")
        .collect()
}

fn the_frame(e: &Editor) -> &Shape {
    let all = frames(e);
    assert_eq!(all.len(), 1, "one frame");
    all[0]
}

fn bx(s: &Shape) -> (f64, f64, f64, f64) {
    (s.x, s.y, s.w, s.h)
}

fn close(a: (f64, f64, f64, f64), b: (f64, f64, f64, f64)) {
    let near = |x: f64, y: f64| (x - y).abs() < 1e-6;
    assert!(
        near(a.0, b.0) && near(a.1, b.1) && near(a.2, b.2) && near(a.3, b.3),
        "{a:?} != {b:?}"
    );
}

fn names(e: &Editor) -> Vec<String> {
    frames(e)
        .iter()
        .map(|s| s.name.clone().unwrap_or_default())
        .collect()
}

/// Press at `from`, move in steps to `to` and release, with the armed tool.
fn draw(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    drag(e, from, to);
}

// ------------------------------------------------ The Frame tile creates a frame of the document ratio

/// The Frame tile creates a frame of the document ratio › A click places a frame of the default size.
#[test]
fn a_click_places_a_frame_of_the_default_size() {
    let mut e = editor(vec![]);
    create(&mut e, "frame", 2000.0, 1000.0);
    let f = the_frame(&e);
    close(bx(f), (1360.0, 640.0, 1280.0, 720.0));
    assert_eq!(sel(&e), vec![f.id.0.clone()]);
    assert_eq!(tool(&mut e), None);
}

/// The Frame tile creates a frame of the document ratio › A click in a 4:3 document places a 960 by
/// 720 frame.
#[test]
fn a_click_in_a_4_3_document_places_a_960_by_720_frame() {
    let mut e = editor_4_3(vec![]);
    create(&mut e, "frame", 2000.0, 1000.0);
    close(bx(the_frame(&e)), (1520.0, 640.0, 960.0, 720.0));
}

/// The Frame tile creates a frame of the document ratio › A drag draws a frame with the locked ratio.
#[test]
fn a_drag_draws_a_frame_with_the_locked_ratio() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (900.0, 200.0));
    let f = the_frame(&e);
    close(bx(f), (100.0, 100.0, 800.0, 450.0));
    assert_eq!(sel(&e), vec![f.id.0.clone()]);
    assert_eq!(tool(&mut e), None);
}

/// The Frame tile creates a frame of the document ratio › A tall drag takes its width from the
/// height.
#[test]
fn a_tall_drag_takes_its_width_from_the_height() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (200.0, 700.0));
    close(bx(the_frame(&e)), (100.0, 100.0, 600.0 * 16.0 / 9.0, 600.0));
}

/// The Frame tile creates a frame of the document ratio › A drag towards the top left draws from
/// the press.
#[test]
fn a_drag_towards_the_top_left_draws_from_the_press() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (900.0, 550.0), (100.0, 100.0));
    close(bx(the_frame(&e)), (100.0, 100.0, 800.0, 450.0));
}

/// The Frame tile creates a frame of the document ratio › A short drag gives the minimum size.
#[test]
fn a_short_drag_gives_the_minimum_size() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (120.0, 110.0));
    close(bx(the_frame(&e)), (100.0, 100.0, 160.0, 90.0));
}

/// The Frame tile creates a frame of the document ratio › Escape cancels the drawing of a frame.
#[test]
fn escape_cancels_the_drawing_of_a_frame() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    down(&mut e, 100.0, 100.0);
    for i in 1..=10 {
        mv(
            &mut e,
            100.0 + 60.0 * f64::from(i),
            100.0 + 20.0 * f64::from(i),
        );
    }
    assert_eq!(
        frames(&e).len(),
        1,
        "the frame is drawn while the pointer moves"
    );
    key(&mut e, "Escape", mods());
    up(&mut e, 700.0, 300.0);
    assert!(frames(&e).is_empty());
    assert_eq!(tool(&mut e), None);
    assert!(!e.can_undo());
}

// ------------------------------------- A new frame is named Frame N in the language of the document

/// A new frame is named Frame N in the language of the document › The first frame is named Frame 1.
#[test]
fn the_first_frame_is_named_frame_1() {
    let mut e = editor_in("en", vec![]);
    create(&mut e, "frame", 2000.0, 1000.0);
    assert_eq!(names(&e), vec!["Frame 1"]);
}

/// A new frame is named Frame N in the language of the document › A French document names it
/// Cadre 1.
#[test]
fn a_french_document_names_it_cadre_1() {
    let mut e = editor_in("fr", vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (900.0, 200.0));
    assert_eq!(names(&e), vec!["Cadre 1"]);
}

/// A new frame is named Frame N in the language of the document › The number is the smallest one
/// free on the page.
#[test]
fn the_number_is_the_smallest_one_free_on_the_page() {
    let mut e = editor(vec![]);
    create(&mut e, "frame", 1000.0, 1000.0);
    create(&mut e, "frame", 3000.0, 1000.0);
    create(&mut e, "frame", 5000.0, 1000.0);
    assert_eq!(names(&e), vec!["Frame 1", "Frame 2", "Frame 3"]);
    // Select the first one by its border and delete it.
    let first = frames(&e)[0].id.0.clone();
    click(&mut e, 362.0, 1000.0);
    assert_eq!(sel(&e), vec![first]);
    key(&mut e, "Delete", mods());
    create(&mut e, "frame", 7000.0, 1000.0);
    assert_eq!(names(&e), vec!["Frame 2", "Frame 3", "Frame 1"]);
}

/// A new frame is named Frame N in the language of the document › Each page counts its own frames.
#[test]
fn each_page_counts_its_own_frames() {
    let other = page("page-1", "Page 2", vec![]);
    let mut e = paged_editor(
        vec![frame("F", 0.0, 0.0, 1280.0, 720.0, "Frame 1")],
        vec![other],
        10,
    );
    switch(&mut e, "page-1");
    create(&mut e, "frame", 2000.0, 1000.0);
    assert_eq!(names(&e), vec!["Frame 1"]);
}

/// A new frame is named Frame N in the language of the document › The name keeps its language.
#[test]
fn the_name_keeps_its_language() {
    let mut e = editor_in("en", vec![]);
    create(&mut e, "frame", 1000.0, 1000.0);
    e.handle(board_core::Input::SetDocumentLanguage {
        language: "fr".to_owned(),
        t: 0.0,
    });
    create(&mut e, "frame", 4000.0, 1000.0);
    assert_eq!(names(&e), vec!["Frame 1", "Cadre 1"]);
}

// -------------------------------------------------------------- A frame lies behind every other shape

/// A frame lies behind every other shape › A frame is drawn behind a Base.
#[test]
fn a_frame_is_drawn_behind_a_base() {
    let mut e = editor(vec![]);
    create(&mut e, "baseStronglyAligned", 1000.0, 1000.0);
    create(&mut e, "frame", 1000.0, 1000.0);
    assert_eq!(kinds(&e), vec!["frame", "baseStronglyAligned"]);
}

/// A frame lies behind every other shape › A frame created after a Post-it stays behind it.
#[test]
fn a_frame_created_after_a_post_it_stays_behind_it() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (900.0, 900.0, 200.0, 200.0),
    )]);
    create(&mut e, "frame", 1000.0, 1000.0);
    assert_eq!(kinds(&e), vec!["frame", "postIt"]);
    let post_it = e.document().shapes[1].id.0.clone();
    click(&mut e, 1000.0, 1000.0);
    assert_eq!(sel(&e), vec![post_it]);
}

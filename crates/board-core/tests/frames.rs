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

// ---------------------------------------------------- A frame is selected by its border and its name

/// A frame of 1280 by 720 at (100, 100) named "Intro", and the name measured by the page as 40 by
/// 14 screen pixels.
fn intro() -> Shape {
    frame("F", 100.0, 100.0, 1280.0, 720.0, "Intro")
}

fn measure_name(e: &mut Editor, id: &str, name: &str) {
    e.handle(board_core::Input::NameExtent {
        id: id.to_owned(),
        name: name.to_owned(),
        width: 40.0,
        height: 14.0,
        t: 0.0,
    });
}

/// The delta of a no-op input: what the editor shows now.
fn now(e: &mut Editor) -> board_core::Delta {
    e.handle(board_core::Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
}

/// A frame is selected by its border and its name › A click on the border selects the frame.
#[test]
fn a_click_on_the_border_selects_the_frame() {
    let mut e = editor(vec![intro()]);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
}

/// A frame is selected by its border and its name › A click on the name selects the frame.
#[test]
fn a_click_on_the_name_selects_the_frame() {
    let mut e = editor(vec![intro()]);
    measure_name(&mut e, "F", "Intro");
    // The name: 40 by 14 from the left edge, its bottom 4 pixels above the top edge.
    click(&mut e, 120.0, 89.0);
    assert_eq!(sel(&e), vec!["F"]);
}

/// A frame is selected by its border and its name › A click inside the frame selects what lies
/// under it.
#[test]
fn a_click_inside_the_frame_selects_what_lies_under_it() {
    let bar = shape("C", "crewBar", None, (400.0, 400.0, 300.0, 44.0));
    let mut e = editor(vec![intro(), bar]);
    click(&mut e, 550.0, 422.0);
    assert_eq!(sel(&e), vec!["C"]);
}

/// A frame is selected by its border and its name › A click inside an empty frame clears the
/// selection.
#[test]
fn a_click_inside_an_empty_frame_clears_the_selection() {
    let mut e = editor(vec![intro()]);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
    click(&mut e, 200.0, 400.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

/// A frame is selected by its border and its name › A rectangle inside a frame does not select it.
#[test]
fn a_rectangle_inside_a_frame_does_not_select_it() {
    let a = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let b = shape("Q", "postIt", None, (600.0, 400.0, 100.0, 100.0));
    let mut e = editor(vec![intro(), a, b]);
    drag(&mut e, (300.0, 300.0), (900.0, 700.0));
    assert_eq!(sel(&e), vec!["P", "Q"]);
    assert_eq!(pos(&e, "F"), (100.0, 100.0));
}

/// A frame is selected by its border and its name › A rectangle around the frame selects it.
#[test]
fn a_rectangle_around_the_frame_selects_it() {
    let a = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let mut e = editor(vec![intro(), a]);
    drag(&mut e, (50.0, 50.0), (1450.0, 900.0));
    assert_eq!(sel(&e), vec!["F", "P"]);
}

/// A frame is selected by its border and its name › The hit band keeps its screen size.
#[test]
fn the_hit_band_keeps_its_screen_size() {
    let mut e = editor(vec![frame("F", 100.0, 100.0, 640.0, 360.0, "Intro")]);
    e.handle(board_core::Input::ZoomTo {
        level: 2.0,
        x: 0.0,
        y: 0.0,
        t: 0.0,
    });
    let zoom = now(&mut e).camera.zoom;
    assert_eq!(zoom, 2.0);
    let c = now(&mut e).camera;
    // The top edge, at the document y 100, on the screen; 5 and then 10 screen pixels inside it.
    let top = (100.0 - c.y) * zoom;
    let x = (400.0 - c.x) * zoom;
    click(&mut e, x, top + 5.0);
    assert_eq!(sel(&e), vec!["F"]);
    click(&mut e, x, top + 10.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

/// A frame is selected by its border and its name › Select all selects the frames.
#[test]
fn select_all_selects_the_frames() {
    let bar = shape("C", "crewBar", None, (400.0, 400.0, 300.0, 44.0));
    let mut e = editor(vec![intro(), bar]);
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), vec!["F", "C"]);
}

/// A frame is a discreet marker drawn only while editing › A selected frame shows no rotation
/// handle and no connection handle.
#[test]
fn a_selected_frame_shows_no_rotation_handle_and_no_connection_handle() {
    let mut e = editor(vec![intro()]);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
    let d = now(&mut e);
    assert!(d.rotate.is_none());
    assert!(d.connection_handles.is_empty());
}

// ------------------------------------------------------------- Moving a frame moves nothing else

/// Moving a frame moves nothing else › Dragging the border moves the frame alone.
#[test]
fn dragging_the_border_moves_the_frame_alone() {
    let bar = shape("C", "crewBar", None, (400.0, 400.0, 300.0, 44.0));
    let mut e = editor(vec![intro(), bar]);
    guides_off(&mut e);
    drag(&mut e, (101.0, 400.0), (201.0, 400.0));
    assert_eq!(pos(&e, "F"), (200.0, 100.0));
    assert_eq!(pos(&e, "C"), (400.0, 400.0));
}

/// Moving a frame moves nothing else › The arrow keys move a selected frame.
#[test]
fn the_arrow_keys_move_a_selected_frame() {
    let bar = shape("C", "crewBar", None, (400.0, 400.0, 300.0, 44.0));
    let mut e = editor(vec![intro(), bar]);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
    key(&mut e, "ArrowRight", mods());
    assert!(get(&e, "F").x > 100.0);
    assert_eq!(get(&e, "F").y, 100.0);
    assert_eq!(pos(&e, "C"), (400.0, 400.0));
}

/// Moving a frame moves nothing else › A Base moves across a frame.
#[test]
fn a_base_moves_across_a_frame() {
    let b = shape("B", "base", None, (2000.0, 300.0, 200.0, 200.0));
    let mut e = editor_with(vec![intro(), b], true, true);
    guides_off(&mut e);
    drag(&mut e, (2100.0, 400.0), (700.0, 400.0));
    assert_eq!(pos(&e, "B"), (600.0, 300.0));
    assert_eq!(pos(&e, "F"), (100.0, 100.0));
}

/// Moving a frame moves nothing else › A frame is never a parent.
#[test]
fn a_frame_is_never_a_parent() {
    let text = shape("T", "text", None, (400.0, 400.0, 200.0, 21.0));
    let mut e = editor(vec![intro(), text]);
    guides_off(&mut e);
    drag(&mut e, (101.0, 400.0), (201.0, 400.0));
    assert_eq!(pos(&e, "F"), (200.0, 100.0));
    assert_eq!(pos(&e, "T"), (400.0, 400.0));
    assert_eq!(get(&e, "T").parent, None);
    // A shape dropped inside a frame takes no parent from it.
    drag(&mut e, (500.0, 410.0), (700.0, 510.0));
    assert_eq!(get(&e, "T").parent, None);
}

// ------------------------------- A frame keeps the ratio of the document when it is resized

/// The frame "F" of `intro()`, selected by its border.
fn selected_intro() -> Editor {
    let mut e = editor(vec![intro()]);
    guides_off(&mut e);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
    e
}

/// A frame keeps the ratio of the document when it is resized › A selected frame shows four corner
/// handles: a press on each corner starts a resize.
#[test]
fn a_selected_frame_shows_four_corner_handles() {
    for corner in [
        (100.0, 100.0),
        (1380.0, 100.0),
        (1380.0, 820.0),
        (100.0, 820.0),
    ] {
        let mut e = selected_intro();
        assert!(now(&mut e).handles);
        let before = bx(get(&e, "F"));
        // Outwards, off the diagonal: the ratio of the document is kept all the same.
        let to = (
            corner.0 + if corner.0 > 500.0 { 160.0 } else { -160.0 },
            corner.1 + if corner.1 > 500.0 { 10.0 } else { -10.0 },
        );
        drag(&mut e, corner, to);
        let after = bx(get(&e, "F"));
        assert!(after.2 > before.2, "{corner:?}: {after:?}");
        assert!(
            (after.2 / after.3 - 16.0 / 9.0).abs() < 1e-9,
            "{corner:?}: {after:?}"
        );
    }
}

/// A frame keeps the ratio of the document when it is resized › Dragging a corner keeps the ratio.
#[test]
fn dragging_a_corner_keeps_the_ratio() {
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 820.0), (1700.0, 1000.0));
    close(bx(get(&e, "F")), (100.0, 100.0, 1600.0, 900.0));
    // A pointer off the diagonal still gives the ratio.
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 820.0), (1700.0, 830.0));
    let f = get(&e, "F");
    assert!((f.w / f.h - 16.0 / 9.0).abs() < 1e-9, "{:?}", bx(f));
}

/// A frame keeps the ratio of the document when it is resized › Dragging a corner inwards keeps the
/// ratio.
#[test]
fn dragging_a_corner_inwards_keeps_the_ratio() {
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 820.0), (740.0, 460.0));
    close(bx(get(&e, "F")), (100.0, 100.0, 640.0, 360.0));
}

/// A frame keeps the ratio of the document when it is resized › The minimum size of a frame.
#[test]
fn the_minimum_size_of_a_frame() {
    let mut e = editor_4_3(vec![frame("F", 100.0, 100.0, 960.0, 720.0, "Intro")]);
    guides_off(&mut e);
    click(&mut e, 103.0, 400.0);
    drag(&mut e, (1060.0, 820.0), (110.0, 110.0));
    close(bx(get(&e, "F")), (100.0, 100.0, 160.0, 120.0));
}

/// Eight handles on a selected resizable shape › A frame shows its four corners only (spec
/// `shape-resize`): a press in the middle of an edge starts no resize, it moves the frame.
#[test]
fn a_press_on_the_middle_of_an_edge_moves_the_frame() {
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 460.0), (1480.0, 460.0));
    close(bx(get(&e, "F")), (200.0, 100.0, 1280.0, 720.0));
}

// ------------------------------------------- The frame ratio of the document re-fits every frame

fn set_ratio(e: &mut Editor, ratio: &str) {
    e.handle(board_core::Input::SetFrameRatio {
        ratio: ratio.to_owned(),
        t: 0.0,
    });
}

/// The frame ratio of the document re-fits every frame › Changing the ratio re-fits every frame.
#[test]
fn changing_the_ratio_re_fits_every_frame() {
    let other = page(
        "page-1",
        "Page 2",
        vec![frame("G", 0.0, 0.0, 1280.0, 720.0, "Frame 1")],
    );
    let mut e = paged_editor(
        vec![frame("F", 0.0, 0.0, 1280.0, 720.0, "Frame 1")],
        vec![other],
        10,
    );
    set_ratio(&mut e, "4:3");
    assert_eq!(e.document().settings.frame_ratio, FrameRatio::Standard);
    close(bx(get(&e, "F")), (0.0, 0.0, 1280.0, 960.0));
    switch(&mut e, "page-1");
    close(bx(get(&e, "G")), (0.0, 0.0, 1280.0, 960.0));
}

/// The frame ratio of the document re-fits every frame › Changing the ratio is not an undo step.
#[test]
fn changing_the_ratio_is_not_an_undo_step() {
    let mut e = editor(vec![intro()]);
    guides_off(&mut e);
    drag(&mut e, (101.0, 400.0), (201.0, 400.0));
    assert_eq!(e.undo_count(), 1);
    set_ratio(&mut e, "4:3");
    assert_eq!(e.undo_count(), 1);
    close(bx(get(&e, "F")), (200.0, 100.0, 1280.0, 960.0));
    undo(&mut e);
    close(bx(get(&e, "F")), (100.0, 100.0, 1280.0, 960.0));
    assert_eq!(e.document().settings.frame_ratio, FrameRatio::Standard);
}

/// The frame ratio of the document re-fits every frame › Changing the ratio marks the document
/// modified.
#[test]
fn changing_the_ratio_marks_the_document_modified() {
    let mut e = editor(vec![intro()]);
    e.mark_saved();
    assert!(!e.modified());
    set_ratio(&mut e, "4:3");
    assert!(e.modified());
}

/// The frame ratio of the document re-fits every frame › A new frame follows the ratio of the
/// document.
#[test]
fn a_new_frame_follows_the_ratio_of_the_document() {
    let mut e = editor(vec![]);
    set_ratio(&mut e, "4:3");
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (900.0, 200.0));
    close(bx(the_frame(&e)), (100.0, 100.0, 800.0, 600.0));
}

/// The frame ratio of the document re-fits every frame › An undone resize takes the current ratio.
#[test]
fn an_undone_resize_takes_the_current_ratio() {
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 820.0), (1700.0, 1000.0));
    close(bx(get(&e, "F")), (100.0, 100.0, 1600.0, 900.0));
    set_ratio(&mut e, "4:3");
    close(bx(get(&e, "F")), (100.0, 100.0, 1600.0, 1200.0));
    undo(&mut e);
    close(bx(get(&e, "F")), (100.0, 100.0, 1280.0, 960.0));
}

/// The document knows whether it has changed since it was saved › A change of the frame ratio marks
/// the document (spec `undo-redo`).
#[test]
fn a_change_of_the_frame_ratio_marks_the_document() {
    let mut e = editor(vec![intro()]);
    e.mark_saved();
    set_ratio(&mut e, "4:3");
    assert!(e.modified());
    set_ratio(&mut e, "16:9");
    assert!(!e.modified());
    assert!(!e.can_undo());
}

/// The frame ratio of the document re-fits every frame › A frame read from a file or pasted from
/// another document takes the height of the ratio of the document.
#[test]
fn a_frame_pasted_from_a_document_of_the_other_ratio_takes_its_ratio() {
    let mut e = editor_4_3(vec![]);
    e.handle(board_core::Input::Paste {
        fragment: board_core::Fragment {
            shapes: vec![frame("x", 0.0, 0.0, 1280.0, 720.0, "Intro")],
            groups: Vec::new(),
        },
        x: 1000.0,
        y: 1000.0,
        t: 0.0,
    });
    let f = the_frame(&e);
    assert_eq!(f.name.as_deref(), Some("Intro"));
    assert!(
        (f.w - 1280.0).abs() < 1e-6 && (f.h - 960.0).abs() < 1e-6,
        "{:?}",
        bx(f)
    );
}

// ------------------------------------------------------ Double clicking the name renames the frame

fn rename(e: &mut Editor, id: &str, name: &str) {
    e.handle(board_core::Input::RenameFrame {
        id: id.to_owned(),
        name: name.to_owned(),
        t: 0.0,
    });
}

fn name_of(e: &Editor, id: &str) -> Option<String> {
    get(e, id).name.clone()
}

/// Double clicking the name renames the frame › A double click on the name opens the field.
#[test]
fn a_double_click_on_the_name_opens_the_frame_for_editing() {
    let mut e = editor(vec![intro()]);
    measure_name(&mut e, "F", "Intro");
    click(&mut e, 120.0, 89.0);
    click(&mut e, 120.0, 89.0);
    let d = now(&mut e);
    assert_eq!(
        d.editing.as_ref().map(|i| i.0.clone()),
        Some("F".to_owned())
    );
    assert_eq!(sel(&e), vec!["F"]);
}

/// Double clicking the name renames the frame › A double click on the line opens nothing.
#[test]
fn a_double_click_on_the_line_opens_nothing() {
    let mut e = editor(vec![intro()]);
    measure_name(&mut e, "F", "Intro");
    click(&mut e, 103.0, 400.0);
    click(&mut e, 103.0, 400.0);
    assert_eq!(now(&mut e).editing, None);
    assert_eq!(sel(&e), vec!["F"]);
}

/// Double clicking the name renames the frame › Enter applies the name (the field sends the name
/// trimmed by the core).
#[test]
fn rename_frame_applies_a_trimmed_name() {
    let mut e = editor(vec![intro()]);
    measure_name(&mut e, "F", "Intro");
    click(&mut e, 120.0, 89.0);
    click(&mut e, 120.0, 89.0);
    rename(&mut e, "F", "  Target  ");
    assert_eq!(name_of(&e, "F").as_deref(), Some("Target"));
    assert_eq!(now(&mut e).editing, None);
    assert_eq!(sel(&e), vec!["F"]);
}

/// Double clicking the name renames the frame › The name is trimmed and cut at 80 characters.
#[test]
fn rename_frame_cuts_the_name_at_80_characters() {
    let mut e = editor(vec![intro()]);
    let long: String = "é".repeat(60) + &"a".repeat(40);
    rename(&mut e, "F", &long);
    let name = name_of(&e, "F").unwrap_or_default();
    assert_eq!(name.chars().count(), 80);
    assert_eq!(name, long.chars().take(80).collect::<String>());
}

/// Double clicking the name renames the frame › An empty name keeps the former name.
#[test]
fn an_empty_name_keeps_the_former_name() {
    let mut e = editor(vec![intro()]);
    rename(&mut e, "F", "   ");
    assert_eq!(name_of(&e, "F").as_deref(), Some("Intro"));
    assert!(!e.can_undo());
}

/// Double clicking the name renames the frame › Applying the same name records nothing.
#[test]
fn the_same_name_records_nothing() {
    let mut e = editor(vec![intro()]);
    rename(&mut e, "F", " Intro ");
    assert_eq!(name_of(&e, "F").as_deref(), Some("Intro"));
    assert!(!e.can_undo());
}

/// Double clicking the name renames the frame › Renaming is one undo step.
#[test]
fn renaming_is_one_undo_step() {
    let mut e = editor(vec![intro()]);
    rename(&mut e, "F", "Target");
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(name_of(&e, "F").as_deref(), Some("Intro"));
    redo(&mut e);
    assert_eq!(name_of(&e, "F").as_deref(), Some("Target"));
}

// -------------------------------------------- Copying, pasting, duplicating and deleting a frame

fn delete(e: &mut Editor) {
    key(e, "Delete", mods());
}

/// Copying, pasting, duplicating and deleting a frame › Delete removes a frame and leaves what lies
/// in it.
#[test]
fn delete_removes_a_frame_and_leaves_what_lies_in_it() {
    let bar = shape("C", "crewBar", None, (400.0, 400.0, 300.0, 44.0));
    let mut e = editor(vec![intro(), bar]);
    click(&mut e, 103.0, 400.0);
    delete(&mut e);
    assert_eq!(ids(&e), vec!["C"]);
    assert_eq!(pos(&e, "C"), (400.0, 400.0));
}

/// Copying, pasting, duplicating and deleting a frame › A pasted frame keeps its name and goes
/// behind every shape.
#[test]
fn a_pasted_frame_keeps_its_name_and_goes_behind_every_shape() {
    let p = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let mut e = editor(vec![intro(), p]);
    e.handle(board_core::Input::Paste {
        fragment: board_core::Fragment {
            shapes: vec![frame("x", 100.0, 100.0, 1280.0, 720.0, "Intro")],
            groups: Vec::new(),
        },
        x: 900.0,
        y: 600.0,
        t: 0.0,
    });
    assert_eq!(kinds(&e), vec!["frame", "frame", "postIt"]);
    assert_eq!(names(&e), vec!["Intro", "Intro"]);
    let pasted = e.document().shapes[1].id.0.clone();
    assert_eq!(sel(&e), vec![pasted]);
}

/// Copying, pasting, duplicating and deleting a frame › Duplicating a frame.
#[test]
fn duplicating_a_frame() {
    let mut e = selected_intro();
    key(&mut e, "d", accel());
    let all = frames(&e);
    assert_eq!(all.len(), 2);
    let copy = all[1];
    assert_eq!(copy.name.as_deref(), Some("Intro"));
    assert_eq!((copy.w, copy.h), (1280.0, 720.0));
    assert_eq!(sel(&e), vec![copy.id.0.clone()]);
}

/// Copying, pasting, duplicating and deleting a frame › Alt and a drag duplicate a frame.
#[test]
fn alt_and_a_drag_duplicate_a_frame() {
    let mut e = editor(vec![intro()]);
    guides_off(&mut e);
    let alt = board_core::Mods {
        alt: true,
        ..board_core::Mods::default()
    };
    e.handle(board_core::Input::PointerDown {
        x: 101.0,
        y: 400.0,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    for i in 1..=10 {
        e.handle(board_core::Input::PointerMove {
            x: 101.0 + 20.0 * f64::from(i),
            y: 400.0,
            mods: alt,
            t: 0.0,
        });
    }
    e.handle(board_core::Input::PointerUp {
        x: 301.0,
        y: 400.0,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    let all = frames(&e);
    assert_eq!(all.len(), 2, "{:?}", ids(&e));
    assert_eq!(pos(&e, "F"), (100.0, 100.0));
    assert_eq!(all[1].name.as_deref(), Some("Intro"));
    assert_eq!((all[1].x, all[1].y), (300.0, 100.0));
}

// ------------------------------------------------------------- Every frame gesture is one undo step

/// Every frame gesture is one undo step › Creating a frame by a click is one undo step.
#[test]
fn creating_a_frame_by_a_click_is_one_undo_step() {
    let mut e = editor(vec![]);
    create(&mut e, "frame", 2000.0, 1000.0);
    let made = the_frame(&e).clone();
    undo(&mut e);
    assert!(frames(&e).is_empty());
    redo(&mut e);
    assert_eq!(the_frame(&e), &made);
}

/// Every frame gesture is one undo step › Drawing a frame is one undo step.
#[test]
fn drawing_a_frame_is_one_undo_step() {
    let mut e = editor(vec![]);
    arm(&mut e, "frame");
    draw(&mut e, (100.0, 100.0), (900.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert!(frames(&e).is_empty());
    assert!(!e.can_undo());
}

/// Every frame gesture is one undo step › Moving a frame is one undo step.
#[test]
fn moving_a_frame_is_one_undo_step() {
    let mut e = editor(vec![intro()]);
    guides_off(&mut e);
    drag(&mut e, (101.0, 400.0), (201.0, 400.0));
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(pos(&e, "F"), (100.0, 100.0));
}

/// Every frame gesture is one undo step › Resizing a frame is one undo step.
#[test]
fn resizing_a_frame_is_one_undo_step() {
    let mut e = selected_intro();
    drag(&mut e, (1380.0, 820.0), (1700.0, 1000.0));
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    close(bx(get(&e, "F")), (100.0, 100.0, 1280.0, 720.0));
}

/// Every frame gesture is one undo step › Deleting a frame is one undo step.
#[test]
fn deleting_a_frame_is_one_undo_step() {
    let p = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let mut e = editor(vec![intro(), p]);
    click(&mut e, 103.0, 400.0);
    delete(&mut e);
    undo(&mut e);
    assert_eq!(ids(&e), vec!["F", "P"]);
    assert_eq!(name_of(&e, "F").as_deref(), Some("Intro"));
}

/// Every frame gesture is one undo step › Pasting a frame is one undo step.
#[test]
fn pasting_a_frame_is_one_undo_step() {
    let mut e = editor(vec![intro()]);
    e.handle(board_core::Input::Paste {
        fragment: board_core::Fragment {
            shapes: vec![frame("x", 100.0, 100.0, 1280.0, 720.0, "Intro")],
            groups: Vec::new(),
        },
        x: 900.0,
        y: 600.0,
        t: 0.0,
    });
    assert_eq!(frames(&e).len(), 2);
    undo(&mut e);
    assert_eq!(ids(&e), vec!["F"]);
}

// ------------------------------------------------ The frames and the frame ratio travel in the file

/// The frames and the frame ratio travel in the file › The height of a frame is fitted when the
/// file is opened (spec `document-file`).
#[test]
fn the_height_of_a_frame_is_fitted_when_the_file_is_opened() {
    let mut e = Editor::new();
    e.open(
        Document {
            shapes: vec![frame("F", 40.0, 60.0, 1280.0, 500.0, "Intro")],
            ..Document::default()
        },
        Default::default(),
    );
    close(bx(get(&e, "F")), (40.0, 60.0, 1280.0, 720.0));
    assert!(!e.can_undo());
    assert!(!e.modified());
}

/// The frames and the frame ratio travel in the file › A frame with no name opens unnamed.
#[test]
fn a_frame_with_no_name_opens_unnamed() {
    let mut e = Editor::new();
    e.open(
        Document {
            shapes: vec![frame("F", 100.0, 100.0, 1280.0, 720.0, "")],
            ..Document::default()
        },
        Default::default(),
    );
    assert_eq!(get(&e, "F").name, None);
    click(&mut e, 103.0, 400.0);
    assert_eq!(sel(&e), vec!["F"]);
}

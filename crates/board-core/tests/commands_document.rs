//! Presentation and document commands (change `agent-commands-board`, spec `agent-commands`, "The
//! presentation is ordered and given its transition by a command", "The document is set by a
//! command").

mod common;

use board_core::commands::ErrorCode;
use board_core::{Editor, Shape};
use common::commands::{apply, id};
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The frames "A", "B" and "C" created in that order by commands, beside the Base "Acme" holding
/// the Crew "Payments". Returns the editor and the ids of the frames.
fn three_frames() -> (Editor, Vec<String>) {
    let mut e = editor(vec![
        labelled(
            shape("BA", "base", None, (0.0, 2000.0, 416.0, 400.0)),
            "Acme",
        ),
        labelled(
            shape(
                "CR",
                "crewPlatform",
                Some("BA"),
                (20.0, 2100.0, 376.0, 44.0),
            ),
            "Payments",
        ),
    ]);
    let frames = ["A", "B", "C"]
        .iter()
        .map(|name| {
            let o = apply(
                &mut e,
                &format!(r#"{{"op":"create","kind":"frame","label":"{name}"}}"#),
            );
            assert!(o.ok, "{o:?}");
            id(&o, 0)
        })
        .collect();
    (e, frames)
}

fn order(e: &Editor) -> Vec<String> {
    e.document()
        .presentation
        .iter()
        .map(|s| s.0.clone())
        .collect()
}

// ------------------------------------------------------------ The presentation is ordered and given its transition by a command

/// The presentation is ordered and given its transition by a command › Three frames are put in presentation order with a transition
#[test]
fn three_frames_are_put_in_presentation_order_with_a_transition() {
    let (mut e, f) = three_frames();
    let o = apply(
        &mut e,
        r#"{"op":"setPresentation","order":["C","A"],"transition":"cut"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(order(&e), vec![f[2].clone(), f[0].clone(), f[1].clone()]);
    assert_eq!(
        e.document().settings.transition,
        board_model::Transition::Cut
    );
}

/// The presentation is ordered and given its transition by a command › An element that is not a frame is refused in the order
#[test]
fn an_element_that_is_not_a_frame_is_refused_in_the_order() {
    let (mut e, _) = three_frames();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"setPresentation","order":["A","Payments"]}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/order/1");
    assert_eq!(e.document(), &before, "the order is unchanged");
}

/// The presentation is ordered and given its transition by a command › A frame named twice is refused in the order
#[test]
fn a_frame_named_twice_is_refused_in_the_order() {
    let (mut e, _) = three_frames();
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"setPresentation","order":["A","A"]}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/order/1");
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ The document is set by a command

fn color(slot: u8, hex: &str) -> board_core::DocumentColor {
    board_core::DocumentColor {
        slot,
        hex: hex.to_owned(),
        name: None,
    }
}

/// An editor on `shapes` whose document colours are `colors`.
fn with_colors(shapes: Vec<Shape>, colors: Vec<board_core::DocumentColor>) -> Editor {
    let mut e = editor(shapes);
    e.handle(board_core::Input::SetDocumentColors { colors, t: 0.0 });
    e
}

/// A rectangle whose stroke refers to slot 2, `#336699`.
fn stroked() -> Shape {
    let mut r = rect("R", 0.0, 0.0);
    r.stroke = Some("#336699".to_owned());
    r.color_refs = Some(board_model::ColorRefs {
        stroke: Some(2),
        ..board_model::ColorRefs::default()
    });
    r
}

/// The document is set by a command › The properties of the document are set
#[test]
fn the_properties_of_the_document_are_set() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"setDocument","title":"Retail","author":"Ana","description":"**Goal**\nOne board","format":"markdown","language":"fr"}"#,
    );
    assert!(o.ok, "{o:?}");
    let d = e.document();
    assert_eq!(d.meta.title.as_deref(), Some("Retail"));
    assert_eq!(d.meta.author.as_deref(), Some("Ana"));
    assert_eq!(d.language.as_deref(), Some("fr"));
    let text = board_core::richtext::read(d.description.as_deref().unwrap_or_default());
    assert_eq!(text.paragraphs.len(), 2, "{text:?}");
    assert!(text.paragraphs[0].runs.iter().all(|r| r.bold), "{text:?}");
    assert_eq!(text.paragraphs[0].runs[0].text, "Goal");
}

/// The document is set by a command › An empty title removes it
#[test]
fn an_empty_title_removes_it() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"setDocument","title":"Retail"}"#);
    assert!(o.ok, "{o:?}");
    let o = apply(&mut e, r#"{"op":"setDocument","title":""}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(e.document().meta.title, None);
}

/// The document is set by a command › The document colours are set and followed
#[test]
fn the_document_colours_are_set_and_followed() {
    let mut e = with_colors(
        vec![stroked()],
        vec![color(1, "#111111"), color(2, "#336699")],
    );
    let o = apply(
        &mut e,
        r##"{"op":"setDocument","colors":[{"slot":2,"hex":"#aa3300","name":"Brand"}]}"##,
    );
    assert!(o.ok, "{o:?}");
    let colors = &e.document().document_colors;
    let two = colors.iter().find(|c| c.slot == 2).expect("slot 2");
    assert_eq!(
        (two.hex.as_str(), two.name.as_deref()),
        ("#aa3300", Some("Brand"))
    );
    let one = colors.iter().find(|c| c.slot == 1).expect("slot 1");
    assert_eq!(one.hex, "#111111", "the other slots are unchanged");
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#aa3300"));
}

/// The document is set by a command › A document colour is emptied
#[test]
fn a_document_colour_is_emptied() {
    let colors = vec![color(1, "#111111"), color(3, "#00aa00")];
    let mut by_dialog = with_colors(vec![stroked()], colors.clone());
    by_dialog.handle(board_core::Input::ApplyDocumentStyle {
        colors: Some(vec![color(1, "#111111")]),
        text_sizes: None,
        heights: Vec::new(),
        t: 0.0,
    });
    let mut e = with_colors(vec![stroked()], colors);
    let o = apply(
        &mut e,
        r#"{"op":"setDocument","colors":[{"slot":3,"hex":null}]}"#,
    );
    assert!(o.ok, "{o:?}");
    assert!(
        !e.document().document_colors.iter().any(|c| c.slot == 3),
        "slot 3 is empty"
    );
    assert_eq!(
        e.document().document_colors,
        by_dialog.document().document_colors
    );
    assert_eq!(e.document().shapes, by_dialog.document().shapes);
}

/// The document is set by a command › The frame ratio re-fits the frames
#[test]
fn the_frame_ratio_re_fits_the_frames() {
    let mut e = paged_editor(
        vec![shape("F1", "frame", None, (0.0, 0.0, 1280.0, 720.0))],
        vec![page(
            "page-5",
            "Page 2",
            vec![shape("F2", "frame", None, (0.0, 0.0, 1280.0, 720.0))],
        )],
        6,
    );
    let o = apply(&mut e, r#"{"op":"setDocument","frameRatio":"4:3"}"#);
    assert!(o.ok, "{o:?}");
    let sizes: Vec<(f64, f64, f64, f64)> = e
        .document()
        .all_shapes()
        .map(|s| (s.x, s.y, s.w, s.h))
        .collect();
    assert_eq!(sizes, vec![(0.0, 0.0, 1280.0, 960.0); 2]);
}

/// The document is set by a command › The text sizes of the document are set
#[test]
fn the_text_sizes_of_the_document_are_set() {
    let mut e = editor(Vec::new());
    e.handle(board_core::Input::ApplyDocumentStyle {
        colors: None,
        text_sizes: Some(board_model::TextSizes {
            crew_title: Some(20),
            base_title: Some(18),
            ..board_model::TextSizes::default()
        }),
        heights: Vec::new(),
        t: 0.0,
    });
    let o = apply(
        &mut e,
        r#"{"op":"setDocument","textSizes":{"postIt":24,"crewTitle":null}}"#,
    );
    assert!(o.ok, "{o:?}");
    let sizes = e.document().settings.text_sizes;
    assert_eq!(sizes.post_it, Some(24));
    assert_eq!(sizes.crew_title, None);
    assert_eq!(sizes.base_title, Some(18), "the other families keep theirs");
}

/// The document is set by a command › A text size out of the bounds is refused
#[test]
fn a_text_size_out_of_the_bounds_is_refused() {
    let mut e = editor(Vec::new());
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"setDocument","textSizes":{"postIt":300}}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!(error.pointer, "/textSizes/postIt");
    assert_eq!((error.min, error.max), (Some(6.0), Some(200.0)));
    assert_eq!(e.document(), &before);
}

/// The document is set by a command › An invalid document colour is refused
#[test]
fn an_invalid_document_colour_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r##"{"op":"setDocument","title":"Retail","colors":[{"slot":1,"hex":"#12"}]}"##,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/colors/0/hex");
    assert_eq!(e.document().meta.title, None, "the former title");
}

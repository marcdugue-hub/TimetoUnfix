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

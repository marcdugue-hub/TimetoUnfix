//! The workshop vocabulary of the command language (change `agent-commands-board`, spec
//! `agent-commands`): Post-its, free texts, free shapes, areas, frames, groups and stacking.

mod common;

use board_core::commands::ErrorCode;
use board_core::{Editor, Shape};
use common::commands::{apply, id, plain};
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The shape open for editing, read from the delta of an input the core never acts on.
fn editing(e: &mut Editor) -> Option<String> {
    e.handle(board_core::Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .editing
    .map(|id| id.0)
}

// ------------------------------------------------------------ A Post-it is created with its text and its colour

/// A Post-it is created with its text and its colour › A Post-it is created pink with its text
#[test]
fn a_post_it_is_created_pink_with_its_text() {
    let mut e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        shape("P", "postIt", None, (500.0, 0.0, 200.0, 200.0)),
    ]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"postIt","text":"Idea","fill":"pink"}"#,
    );
    assert!(o.ok, "{o:?}");
    let created = id(&o, 0);
    let s = get(&e, &created).clone();
    assert_eq!(s.kind.as_str(), "postIt");
    assert_eq!((s.w, s.h), (200.0, 200.0));
    assert_eq!(plain(&e, &created), "Idea");
    assert_eq!(s.fill.as_deref(), Some("#ffd1dc"));
    assert_eq!(s.parent, None);
    assert_eq!(
        ids(&e).last(),
        Some(&created),
        "the last element of the free stack"
    );
    assert_eq!(editing(&mut e), None, "no text is open for editing");
}

/// A Post-it is created with its text and its colour › A colour name outside the palette is refused
#[test]
fn a_colour_name_outside_the_palette_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"postIt","fill":"purple"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/fill");
    for name in ["yellow", "pink", "green", "blue", "orange", "grey"] {
        assert!(error.message.contains(name), "{name} in {}", error.message);
    }
    assert!(e.document().shapes.is_empty());
}

/// A Post-it is created with its text and its colour › A colour name on a kind that has no palette is refused
#[test]
fn a_colour_name_on_a_kind_that_has_no_palette_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"shapeOval","fill":"pink"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/fill");
    assert!(e.document().shapes.is_empty());
}

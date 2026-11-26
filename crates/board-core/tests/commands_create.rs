//! The `create` command: where it puts what it makes, inside a container or at the top level, the
//! subtrees it builds and the texts it writes (change `agent-commands`, spec `agent-commands`).

mod common;

use board_core::commands::ErrorCode;
use common::commands::{apply, id};
use common::*;

/// The box of a shape: x, y, w, h.
fn bounds(e: &board_core::Editor, id: &str) -> (f64, f64, f64, f64) {
    let s = get(e, id);
    (s.x, s.y, s.w, s.h)
}

// ------------------------------------------------------------ Create places an element where the rules put it

/// Create places an element where the rules put it › A Base is created at the default size of its kind
#[test]
fn a_base_is_created_at_the_default_size_of_its_kind() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    let base = id(&o, 0);
    assert_eq!(bounds(&e, &base), (0.0, 0.0, 416.0, 400.0));
    assert_eq!(get(&e, &base).parent, None);
}

/// Create places an element where the rules put it › A second Base stands to the right of the first
#[test]
fn a_second_base_stands_to_the_right_of_the_first() {
    let mut e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"baseLooselyAligned","label":"Beta"}"#,
    );
    assert!(o.ok, "{o:?}");
    let beta = id(&o, 0);
    let (x, y, w, h) = bounds(&e, &beta);
    assert_eq!(
        (x, y),
        (456.0, 0.0),
        "40 units right of the first, same top"
    );
    assert_eq!((w, h), (416.0, 400.0));
    assert!(x > 416.0, "the two do not overlap");
}

/// Create places an element where the rules put it › A kind outside the vocabulary of this version is refused
#[test]
fn a_kind_outside_the_vocabulary_of_this_version_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"postIt"}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::UnsupportedKind);
    for accepted in [
        "base",
        "crewPlatform",
        "forumMarket",
        "avatar",
        "legend",
        "card",
    ] {
        assert!(
            error.message.contains(accepted),
            "{accepted} in {}",
            error.message
        );
    }
    assert!(e.document().shapes.is_empty());
    assert_eq!(e.document().next_id, 0);
}

// ------------------------------------------------------------ Create accepts coordinates and a size

/// Create accepts coordinates and a size › A Base created with coordinates is where they say
#[test]
fn a_base_created_with_coordinates_is_where_they_say() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","at":{"x":1000,"y":200},"size":{"w":600,"h":580}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(bounds(&e, &id(&o, 0)), (1000.0, 200.0, 600.0, 580.0));
}

/// Create accepts coordinates and a size › A Base created onto another one is placed beside it
#[test]
fn a_base_created_onto_another_one_is_placed_beside_it() {
    let seed = || vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))];
    // A click of the Base tool at the centre the coordinates give: the place the rule finds.
    let mut clicked = editor(seed());
    guides_off(&mut clicked);
    create(&mut clicked, "base", 100.0 + 208.0, 100.0 + 200.0);
    let by_click = clicked
        .document()
        .shapes
        .iter()
        .find(|s| s.id.0 != "A")
        .map(|s| (s.x, s.y, s.w, s.h))
        .expect("the clicked Base");
    let mut e = editor(seed());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","at":{"x":100,"y":100}}"#,
    );
    assert!(o.ok, "{o:?}");
    let placed = bounds(&e, &id(&o, 0));
    assert_eq!(placed, by_click, "the place a click at that centre gives");
    assert_ne!(
        (placed.0, placed.1),
        (100.0, 100.0),
        "moved beside the first"
    );
}

/// Create accepts coordinates and a size › A size under the minimum of the kind is refused
#[test]
fn a_size_under_the_minimum_of_the_kind_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewBar","size":{"w":0,"h":44}}"#,
    );
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!(error.pointer, "/size/w");
    assert_eq!(error.min, Some(40.0));
    assert!(e.document().shapes.is_empty());
}

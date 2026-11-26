//! How a command names an element: by its id, its label or a path of labels (change
//! `agent-commands`, spec `agent-commands`, "An element is referenced by its id or its label").

mod common;

use board_core::Shape;
use board_core::commands::ErrorCode;
use common::commands::{apply, plain};
use common::*;

/// A shape with a plain text.
fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The Bases "Acme" and "Beta", each holding a Crew labelled "Payments".
fn two_payments() -> Vec<Shape> {
    vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(shape("B", "base", None, (500.0, 0.0, 416.0, 400.0)), "Beta"),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        labelled(
            shape("PB", "crewPlatform", Some("B"), (520.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
    ]
}

/// An element is referenced by its id or its label › An element is found by its id
#[test]
fn an_element_is_found_by_its_id() {
    let mut e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        shape(
            "crewBar-3",
            "crewBar",
            Some("A"),
            (20.0, 180.0, 376.0, 44.0),
        ),
    ]);
    let o = apply(&mut e, r#"{"op":"delete","target":"crewBar-3"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(ids(&e), vec!["A".to_owned()]);
    assert_eq!(
        o.deleted.iter().map(|i| i.0.as_str()).collect::<Vec<_>>(),
        ["crewBar-3"]
    );
}

/// An element is referenced by its id or its label › An element is found by its label in any case
#[test]
fn an_element_is_found_by_its_label_in_any_case() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme Corp",
    )]);
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"acme   corp","label":"Acme"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(plain(&e, "A"), "Acme");
}

/// An element is referenced by its id or its label › An ambiguous label lists the candidates
#[test]
fn an_ambiguous_label_lists_the_candidates() {
    let mut e = editor(two_payments());
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"delete","target":"Payments"}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::Ambiguous);
    assert_eq!(error.pointer, "/target");
    let found: Vec<(&str, &str)> = error
        .candidates
        .iter()
        .map(|c| (c.id.as_str(), c.path.as_str()))
        .collect();
    assert_eq!(found, [("PA", "Acme/Payments"), ("PB", "Beta/Payments")]);
    assert_eq!(e.document(), &before, "both Crews remain");
}

/// An element is referenced by its id or its label › A path resolves an ambiguous label
#[test]
fn a_path_resolves_an_ambiguous_label() {
    let mut e = editor(two_payments());
    let o = apply(&mut e, r#"{"op":"delete","target":"Beta/Payments"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(ids(&e), ["A", "B", "PA"]);
}

/// An element is referenced by its id or its label › A label that matches nothing is not found
#[test]
fn a_label_that_matches_nothing_is_not_found() {
    let mut e = editor(two_payments());
    let o = apply(&mut e, r#"{"op":"delete","target":"Nowhere"}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotFound);
    assert_eq!(error.pointer, "/target");
    assert_eq!(ids(&e), ["A", "B", "PA", "PB"]);
}

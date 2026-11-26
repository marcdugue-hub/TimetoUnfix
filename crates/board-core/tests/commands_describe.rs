//! `describe` (change `agent-commands`, spec `agent-commands`, "Describe gives the document as a
//! tree" and "Describe warns about what breaks the unFIX norm").

mod common;

use board_core::{Avatar, Editor, Shape};
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The Base "Acme" holding the Platform Crew "Payments" holding the lead "Ana".
fn sample() -> Vec<Shape> {
    let mut ana = labelled(
        shape("ana", "avatar", Some("PA"), (190.0, 192.0, 20.0, 20.0)),
        "Ana",
    );
    ana.avatar = Some(Avatar {
        face: "robot-01".to_owned(),
        lead: true,
    });
    vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        ana,
    ]
}

// ------------------------------------------------------------ Describe gives the document as a tree

/// Describe gives the document as a tree › The JSON form holds the tree
#[test]
fn the_json_form_holds_the_tree() {
    let e = editor(sample());
    let d = e.describe();
    assert_eq!(d.pages.len(), 1);
    assert!(d.pages[0].current);
    let roots = &d.pages[0].elements;
    assert_eq!(roots.len(), 1, "one root element");
    let base = &roots[0];
    assert_eq!((base.id.as_str(), base.kind.as_str()), ("A", "base"));
    assert_eq!(base.label.as_deref(), Some("Acme"));
    assert_eq!(
        (base.bounds.x, base.bounds.y, base.bounds.w, base.bounds.h),
        (0.0, 0.0, 416.0, 400.0)
    );
    assert_eq!(base.children.len(), 1);
    let crew = &base.children[0];
    assert_eq!(
        (crew.id.as_str(), crew.kind.as_str()),
        ("PA", "crewPlatform")
    );
    assert_eq!(crew.label.as_deref(), Some("Payments"));
    assert_eq!(crew.parent.as_deref(), Some("A"));
    assert_eq!(crew.children.len(), 1);
    let ana = &crew.children[0];
    assert_eq!((ana.id.as_str(), ana.kind.as_str()), ("ana", "avatar"));
    assert_eq!(ana.label.as_deref(), Some("Ana"));
    assert_eq!(ana.lead, Some(true));
    assert_eq!(
        (ana.bounds.x, ana.bounds.y, ana.bounds.w, ana.bounds.h),
        (190.0, 192.0, 20.0, 20.0)
    );
    assert!(d.warnings.is_empty(), "{:?}", d.warnings);
}

/// Describe gives the document as a tree › The text form is indented
#[test]
fn the_text_form_is_indented() {
    let e = editor(sample());
    let expected = "\
Page 1 \"Page 1\" (current)
  A base \"Acme\" 0,0 416x400
    PA crewPlatform \"Payments\" 20,180 376x44
      ana avatar \"Ana\" 190,192 20x20 lead face=robot-01
Warnings: none
";
    assert_eq!(e.describe_text(), expected);
}

/// Describe gives the document as a tree › Describing changes nothing
#[test]
fn describing_changes_nothing() {
    let mut e: Editor = editor(sample());
    guides_off(&mut e);
    drag(&mut e, (208.0, 40.0), (308.0, 40.0));
    assert_eq!(e.undo_count(), 1);
    let (doc, selection) = (e.document().clone(), sel(&e));
    let _ = e.describe();
    let _ = e.describe_text();
    assert_eq!(e.document(), &doc);
    assert_eq!(sel(&e), selection);
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
}

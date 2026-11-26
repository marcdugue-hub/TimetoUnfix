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

// ------------------------------------------------------------ Describe warns about what breaks the unFIX norm

/// The warnings of a code, with their ids.
fn warned(e: &Editor, code: &str) -> Vec<Vec<String>> {
    e.describe()
        .warnings
        .into_iter()
        .filter(|w| w.code == code)
        .map(|w| {
            assert!(!w.message.is_empty() && !w.rule.is_empty(), "{w:?}");
            let mut ids = w.ids;
            ids.sort();
            ids
        })
        .collect()
}

/// Describe warns about what breaks the unFIX norm › An avatar outside its Crew is warned about
///
/// P3 and A2, `unfix/02-lire-le-schema.md`: the avatars and the stars sit in their bar.
#[test]
fn an_avatar_outside_its_crew_is_warned_about() {
    let e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("C", "crewBar", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Checkout",
        ),
        labelled(
            shape("ana", "avatar", Some("C"), (100.0, 165.0, 20.0, 20.0)),
            "Ana",
        ),
    ]);
    assert_eq!(
        warned(&e, "outsideParent"),
        [vec!["C".to_owned(), "ana".to_owned()]]
    );
    assert!(
        e.describe_text().contains("outsideParent"),
        "{}",
        e.describe_text()
    );
}

/// Describe warns about what breaks the unFIX norm › A Crew outside any Base is warned about
///
/// `unfix/03-crews.md` and `unfix/05-base-turf-gouvernance.md`: a Crew lives in a Base.
#[test]
fn a_crew_outside_any_base_is_warned_about() {
    let e = editor(vec![labelled(
        shape("C", "crewBar", None, (0.0, 0.0, 452.0, 44.0)),
        "Checkout",
    )]);
    assert_eq!(warned(&e, "orphan"), [vec!["C".to_owned()]]);
}

/// Describe warns about what breaks the unFIX norm › Two overlapping Bases are warned about
///
/// B1 and B2, `unfix/17-regles-implicites.md` (B3: the overlap may be on purpose).
#[test]
fn two_overlapping_bases_are_warned_about() {
    let e = editor_free(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(shape("B", "base", None, (300.0, 0.0, 416.0, 400.0)), "Beta"),
    ]);
    assert_eq!(
        warned(&e, "basesOverlap"),
        [vec!["A".to_owned(), "B".to_owned()]]
    );
}

/// Describe warns about what breaks the unFIX norm › A Value Stream Crew drawn upright is warned about
///
/// V6, `unfix/02-lire-le-schema.md`: the orientation of a Crew carries its role.
#[test]
fn a_value_stream_crew_drawn_upright_is_warned_about() {
    let e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 600.0, 600.0)), "Acme"),
        labelled(
            shape("C", "crewBar", Some("A"), (278.0, 74.0, 44.0, 452.0)),
            "Checkout",
        ),
    ]);
    assert_eq!(warned(&e, "orientation"), [vec!["C".to_owned()]]);
}

/// Describe warns about what breaks the unFIX norm › A diagram that keeps the norm has no warning
#[test]
fn a_diagram_that_keeps_the_norm_has_no_warning() {
    let mut e = editor(Vec::new());
    let o = common::commands::apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    let o = common::commands::apply(
        &mut e,
        r#"{"op":"create","kind":"crewPlatform","label":"Payments","in":"Acme","members":2}"#,
    );
    assert!(o.ok, "{o:?}");
    assert!(
        e.describe().warnings.is_empty(),
        "{:?}",
        e.describe().warnings
    );
}

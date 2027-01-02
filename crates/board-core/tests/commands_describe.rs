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
Document ratio=16:9 transition=animated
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
/// P3 and A2, `docs/business_needs/unfix/02-lire-le-schema.md`: the avatars and the stars sit in their bar.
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
/// `docs/business_needs/unfix/03-crews.md` and `docs/business_needs/unfix/05-base-turf-gouvernance.md`: a Crew lives in a Base.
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
/// B1 and B2, `docs/business_needs/unfix/17-regles-implicites.md` (B3: the overlap may be on purpose).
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
/// V6, `docs/business_needs/unfix/02-lire-le-schema.md`: the orientation of a Crew carries its role.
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

/// Describe gives the document as a tree › Frames are described with their slide number
#[test]
fn frames_are_described_with_their_slide_number() {
    let frame = |id: &str, name: &str, x: f64| {
        let mut f = shape(id, "frame", None, (x, 0.0, 1280.0, 720.0));
        f.name = Some(name.to_owned());
        f
    };
    let mut e = Editor::new();
    e.seed(board_core::Document {
        shapes: vec![frame("FA", "A", 0.0), frame("FB", "B", 1320.0)],
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page("page-5", "Page 2", vec![frame("FC", "C", 0.0)]),
        ],
        presentation: ["FC", "FA", "FB"]
            .iter()
            .map(|i| board_core::ShapeId::new(i))
            .collect(),
        next_id: 6,
        ..board_core::Document::default()
    });
    let d = e.describe();
    let slide = |page: usize, id: &str| {
        d.pages[page]
            .elements
            .iter()
            .find(|el| el.id == id)
            .and_then(|el| el.slide)
    };
    assert_eq!(
        (slide(0, "FA"), slide(0, "FB"), slide(1, "FC")),
        (Some(2), Some(3), Some(1))
    );
    assert_eq!(d.document.presentation, vec!["FC", "FA", "FB"]);
    let text = e.describe_text();
    let line = text
        .lines()
        .find(|l| l.contains("FA frame"))
        .expect("the line of A");
    assert!(line.contains("\"A\"") && line.contains("slide=2"), "{line}");
}

/// Describe gives the document as a tree › Connectors are described with their ends
#[test]
fn connectors_are_described_with_their_ends() {
    let mut e = editor(Vec::new());
    let o = common::commands::apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout"},{"kind":"crewPlatform","label":"Payments"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    let o = common::commands::apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","fromAnchor":"bottom","to":"Payments","toAnchor":"top","label":"pays"}"#,
    );
    assert!(o.ok, "{o:?}");
    let id = o.created[0].0.clone();
    let find = |kind: &str| {
        e.document()
            .shapes
            .iter()
            .find(|s| s.kind.as_str() == kind)
            .map(|s| s.id.0.clone())
            .expect(kind)
    };
    let (checkout, payments) = (find("crewBar"), find("crewPlatform"));
    let d = e.describe();
    let c = d.pages[0]
        .elements
        .iter()
        .find(|el| el.id == id)
        .expect("the connector");
    assert_eq!(c.label.as_deref(), Some("pays"));
    assert_eq!(c.route.as_deref(), Some("elbow"));
    let from = c.from.as_ref().expect("from");
    let to = c.to.as_ref().expect("to");
    assert_eq!(
        (from.id.as_deref(), from.anchor.as_deref()),
        (Some(checkout.as_str()), Some("bottom"))
    );
    assert_eq!(
        (to.id.as_deref(), to.anchor.as_deref()),
        (Some(payments.as_str()), Some("top"))
    );
    assert!(from.x.is_finite() && to.y.is_finite());
}

/// Describe gives the document as a tree › Pages are described with their background
#[test]
fn pages_are_described_with_their_background() {
    let mut second = page("page-5", "Page 2", Vec::new());
    second.background = Some("#d6edfe".to_owned());
    second.background_ref = Some(2);
    let mut e = paged_editor(Vec::new(), vec![second], 6);
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![board_core::DocumentColor {
            slot: 2,
            hex: "#d6edfe".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    let d = e.describe();
    assert_eq!(d.pages[0].background, None);
    let b = d.pages[1].background.as_ref().expect("a background");
    assert_eq!((b.hex.as_str(), b.slot), ("#d6edfe", Some(2)));
}

/// Describe gives the document as a tree › The document is described with its properties
#[test]
fn the_document_is_described_with_its_properties() {
    let mut e = editor(Vec::new());
    let o = common::commands::apply(
        &mut e,
        r##"{"op":"setDocument","title":"Retail","author":"Ana","language":"fr","frameRatio":"4:3","colors":[{"slot":1,"hex":"#336699","name":"Brand"}],"textSizes":{"postIt":24}}"##,
    );
    assert!(o.ok, "{o:?}");
    let o = common::commands::apply(&mut e, r#"{"op":"setPresentation","transition":"cut"}"#);
    assert!(o.ok, "{o:?}");
    let d = e.describe().document;
    assert_eq!(d.title.as_deref(), Some("Retail"));
    assert_eq!(d.author.as_deref(), Some("Ana"));
    assert_eq!(d.language.as_deref(), Some("fr"));
    assert_eq!(d.frame_ratio, "4:3");
    assert_eq!(d.transition, "cut");
    assert_eq!(d.colors.len(), 1);
    assert_eq!(
        (
            d.colors[0].slot,
            d.colors[0].hex.as_str(),
            d.colors[0].name.as_deref()
        ),
        (1, "#336699", Some("Brand"))
    );
    assert_eq!(
        d.text_sizes
            .iter()
            .map(|(k, v)| (k.as_str(), *v))
            .collect::<Vec<_>>(),
        vec![("postIt", 24)],
        "the sizes of the other families are absent"
    );
}

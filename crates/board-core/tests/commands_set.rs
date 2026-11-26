//! The `set` command (change `agent-commands`, spec `agent-commands`, "Set changes an element").

mod common;

use board_core::commands::ErrorCode;
use board_core::{DocumentColor, Editor, Shape};
use common::commands::{apply, plain};
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

fn avatar(id: &str, parent: &str, x: f64, name: &str, lead: bool) -> Shape {
    let mut s = labelled(
        shape(id, "avatar", Some(parent), (x, 192.0, 20.0, 20.0)),
        name,
    );
    s.avatar = Some(board_core::Avatar {
        face: "grinning-face".to_owned(),
        lead,
    });
    s
}

/// The Base "Acme" holding the Value Stream Crew "Checkout" (two avatars) and the Platform Crew
/// "Payments".
fn diagram() -> Editor {
    editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("C", "crewBar", Some("A"), (20.0, 100.0, 376.0, 44.0)),
            "Checkout",
        ),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        avatar("ana", "C", 150.0, "Ana", true),
        avatar("bo", "C", 180.0, "Bo", false),
    ])
}

fn same_place(a: &Shape, b: &Shape) -> bool {
    (a.x, a.y, a.w, a.h, &a.parent) == (b.x, b.y, b.w, b.h, &b.parent)
}

/// Set changes an element › A Crew is renamed
#[test]
fn a_crew_is_renamed() {
    let mut e = diagram();
    let before = get(&e, "PA").clone();
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Payments","label":"Billing"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(plain(&e, "PA"), "Billing");
    assert!(same_place(get(&e, "PA"), &before));
    assert_eq!(
        o.changed.iter().map(|i| i.0.as_str()).collect::<Vec<_>>(),
        ["PA"]
    );
}

/// Set changes an element › A Crew changes its type and keeps its members
#[test]
fn a_crew_changes_its_type_and_keeps_its_members() {
    let mut e = diagram();
    let before = get(&e, "C").clone();
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Checkout","kind":"crewPlatform"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "C").kind.as_str(), "crewPlatform");
    assert!(same_place(get(&e, "C"), &before));
    for member in ["ana", "bo"] {
        assert_eq!(
            get(&e, member).parent.as_ref().map(|p| p.0.as_str()),
            Some("C")
        );
    }
}

/// Set changes an element › A type of another family is refused
#[test]
fn a_type_of_another_family_is_refused() {
    let mut e = diagram();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Checkout","kind":"forumMarket"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::IncompatibleKind);
    let ids: Vec<&str> = error.candidates.iter().map(|c| c.id.as_str()).collect();
    assert!(
        ids.contains(&"crewPlatform") && ids.contains(&"crewGovernance"),
        "{ids:?}"
    );
    assert!(ids.iter().all(|k| k.starts_with("crew")), "{ids:?}");
    assert_eq!(e.document(), &before);
}

/// An editor on the diagram whose slot 2 of the document colours holds `#0a7f5c`.
fn with_slot_two() -> Editor {
    let mut e = diagram();
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![DocumentColor {
            slot: 2,
            hex: "#0a7f5c".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    e
}

/// Set changes an element › A fill refers to a document colour
#[test]
fn a_fill_refers_to_a_document_colour() {
    let mut e = with_slot_two();
    let o = apply(&mut e, r#"{"op":"set","target":"Acme","fill":{"slot":2}}"#);
    assert!(o.ok, "{o:?}");
    let base = get(&e, "A");
    assert_eq!(base.fill.as_deref(), Some("#0a7f5c"));
    assert_eq!(base.color_refs.and_then(|r| r.fill), Some(2));
}

/// Set changes an element › An empty slot is refused
#[test]
fn an_empty_slot_is_refused() {
    let mut e = with_slot_two();
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"set","target":"Acme","fill":{"slot":5}}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/fill/slot");
    assert_eq!(e.document(), &before);
}

/// Set changes an element › A font size is imposed
#[test]
fn a_font_size_is_imposed() {
    let mut e = diagram();
    let o = apply(&mut e, r#"{"op":"set","target":"Payments","fontSize":20}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "PA").font_size, Some(20));
}

/// Set changes an element › A font size out of the bounds is refused
#[test]
fn a_font_size_out_of_the_bounds_is_refused() {
    let mut e = diagram();
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"set","target":"Payments","fontSize":300}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!((error.min, error.max), (Some(6.0), Some(200.0)));
    assert_eq!(e.document(), &before);
}

/// Set changes an element › An avatar becomes a lead
#[test]
fn an_avatar_becomes_a_lead() {
    let mut e = diagram();
    let o = apply(&mut e, r#"{"op":"set","target":"Bo","lead":true}"#);
    assert!(o.ok, "{o:?}");
    assert!(get(&e, "bo").avatar.as_ref().is_some_and(|a| a.lead));
}

/// Set changes an element › A Post-it takes a colour of its palette by name
#[test]
fn a_post_it_takes_a_colour_of_its_palette_by_name() {
    let mut e = editor(vec![labelled(
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        "Idea",
    )]);
    let o = apply(&mut e, r#"{"op":"set","target":"Idea","fill":"green"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "P").fill.as_deref(), Some("#c7e9b8"));
    let o = apply(&mut e, r#"{"op":"set","target":"Idea","fill":"yellow"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "P").fill, None, "yellow is no fill");
}

/// Set changes an element › A free shape takes a dashed outline
#[test]
fn a_free_shape_takes_a_dashed_outline() {
    let mut e = editor(vec![labelled(
        shape("R", "shapeRect", None, (0.0, 0.0, 160.0, 100.0)),
        "Start",
    )]);
    let o = apply(
        &mut e,
        r##"{"op":"set","target":"Start","stroke":"#d32f2f","dash":"dashed","strokeWidth":5,"noFill":true}"##,
    );
    assert!(o.ok, "{o:?}");
    let s = get(&e, "R");
    assert_eq!(s.stroke.as_deref(), Some("#d32f2f"));
    assert_eq!(s.dash, Some(board_model::Dash::Dashed));
    assert_eq!(s.stroke_width, Some(5.0));
    assert_eq!(s.no_fill, Some(true));
    assert_eq!(o.changed, vec![board_core::ShapeId::new("R")]);
}

/// Set changes an element › A style member on a Crew is refused
#[test]
fn a_style_member_on_a_crew_is_refused() {
    let mut e = diagram();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Payments","dash":"dashed"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/dash");
    assert_eq!(e.document(), &before);
}

/// Set changes an element › A connector takes its style and its label
#[test]
fn a_connector_takes_its_style_and_its_label() {
    let mut e = editor(vec![
        rect("R1", 0.0, 0.0),
        rect("R2", 400.0, 0.0),
        elbow(
            "K",
            on("R1", board_core::Anchor::Right),
            on("R2", board_core::Anchor::Left),
        ),
    ]);
    let ends = {
        let k = connector_of(&e, "K");
        (k.from.clone(), k.to.clone())
    };
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"K","label":"pays","route":"straight","startHead":"circle","endHead":"triangle","dash":"dotted"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(plain(&e, "K"), "pays");
    let k = connector_of(&e, "K");
    assert_eq!(k.route, board_core::Route::Straight);
    assert_eq!(k.start_head, Some(board_model::Head::Circle));
    assert_eq!(k.end_head, Some(board_model::Head::Triangle));
    assert_eq!(get(&e, "K").dash, Some(board_model::Dash::Dotted));
    assert_eq!(
        (k.from.shape, k.from.anchor, k.to.shape, k.to.anchor),
        (ends.0.shape, ends.0.anchor, ends.1.shape, ends.1.anchor),
        "its ends are unchanged"
    );
}

/// Set changes an element › A frame is renamed
#[test]
fn a_frame_is_renamed() {
    let mut f = shape("F", "frame", None, (0.0, 0.0, 1280.0, 720.0));
    f.name = Some("Intro".to_owned());
    let mut e = editor(vec![f]);
    let o = apply(&mut e, r#"{"op":"set","target":"Intro","label":"Welcome"}"#);
    assert!(o.ok, "{o:?}");
    let s = get(&e, "F");
    assert_eq!(s.name.as_deref(), Some("Welcome"));
    assert_eq!((s.x, s.y, s.w, s.h), (0.0, 0.0, 1280.0, 720.0));
}

/// Set changes an element › A free text becomes a text box (the mode of a free text, `fit`)
#[test]
fn a_free_text_becomes_a_text_box() {
    let mut e = editor(vec![labelled(
        shape("T", "text", None, (0.0, 0.0, 200.0, 20.8)),
        "Note",
    )]);
    let o = apply(&mut e, r#"{"op":"set","target":"Note","fit":true}"#);
    assert!(o.ok, "{o:?}");
    assert!(get(&e, "T").text_fit, "in its fit mode");
    let o = apply(&mut e, r#"{"op":"set","target":"Note","fit":false}"#);
    assert!(o.ok, "{o:?}");
    assert!(!get(&e, "T").text_fit, "back in its auto mode");
    let mut crew = diagram();
    let o = apply(&mut crew, r#"{"op":"set","target":"Payments","fit":true}"#);
    assert_eq!(
        o.error.map(|e| (e.code, e.pointer)),
        Some((ErrorCode::InvalidValue, "/fit".to_owned()))
    );
}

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

// ------------------------------------------------------------ A free text is created in its auto mode or as a text box

/// A free text is created in its auto mode or as a text box › A free text is created in its auto mode
#[test]
fn a_free_text_is_created_in_its_auto_mode() {
    let mut e = editor(Vec::new());
    let d = common::commands::delta(&mut e, r#"{"op":"create","kind":"text","text":"Note"}"#);
    let o = d.command.clone().expect("an outcome");
    assert!(o.ok, "{o:?}");
    let created = id(&o, 0);
    assert_eq!(plain(&e, &created), "Note");
    let s = get(&e, &created);
    assert_eq!(s.w, 200.0);
    assert!(!s.text_fit, "not in its fit mode");
    assert_eq!(
        d.fit,
        vec![board_core::ShapeId::new(&created)],
        "measured by the page"
    );
}

/// A free text is created in its auto mode or as a text box › A text box keeps its box
#[test]
fn a_text_box_keeps_its_box() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"text","text":"Agenda","fit":true,"size":{"w":300,"h":120}}"#,
    );
    assert!(o.ok, "{o:?}");
    let s = get(&e, &id(&o, 0));
    assert!(s.text_fit, "in its fit mode");
    assert_eq!((s.w, s.h), (300.0, 120.0));
}

// ------------------------------------------------------------ A free shape is created with its style

/// Sets slot `slot` of the document colours to `hex`, as the Properties dialog does.
fn slot(e: &mut Editor, slot: u8, hex: &str) {
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![board_core::DocumentColor {
            slot,
            hex: hex.to_owned(),
            name: None,
        }],
        t: 0.0,
    });
}

/// A free shape is created with its style › Every free shape can be created
#[test]
fn every_free_shape_can_be_created() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    for kind in [
        "shapeOval",
        "shapeRect",
        "shapeDiamond",
        "shapeTriangle",
        "shapeStart",
        "shapeSubprocess",
    ] {
        let o = apply(&mut e, &format!(r#"{{"op":"create","kind":"{kind}"}}"#));
        assert!(o.ok, "{kind}: {o:?}");
        let created = id(&o, 0);
        let s = get(&e, &created);
        assert_eq!(s.kind.as_str(), kind);
        let def = board_core::Definitions::all()
            .kinds
            .iter()
            .find(|d| d.key == kind)
            .copied()
            .expect(kind);
        assert_eq!(
            (s.w, s.h),
            (def.default_size.w, def.default_size.h),
            "{kind}"
        );
        assert_eq!(s.parent, None, "{kind}");
        assert_eq!(
            ids(&e).last(),
            Some(&created),
            "{kind} on top of the free stack"
        );
    }
}

/// A free shape is created with its style › A rectangle is created with its style
#[test]
fn a_rectangle_is_created_with_its_style() {
    let mut e = editor(Vec::new());
    slot(&mut e, 1, "#fff8e1");
    let o = apply(
        &mut e,
        r##"{"op":"create","kind":"shapeRect","label":"Start","stroke":"#d32f2f","fill":{"slot":1},"dash":"dashed","strokeWidth":5,"radius":12}"##,
    );
    assert!(o.ok, "{o:?}");
    let created = id(&o, 0);
    assert_eq!(plain(&e, &created), "Start");
    let s = get(&e, &created);
    assert_eq!(s.stroke.as_deref(), Some("#d32f2f"));
    assert_eq!(s.fill.as_deref(), Some("#fff8e1"));
    assert_eq!(
        s.color_refs.and_then(|r| r.fill),
        Some(1),
        "refers to slot 1"
    );
    assert_eq!(s.dash, Some(board_model::Dash::Dashed));
    assert_eq!(s.stroke_width, Some(5.0));
    assert_eq!(s.radius, Some(12.0));
}

/// A free shape is created with its style › A radius on an oval is refused
#[test]
fn a_radius_on_an_oval_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"shapeOval","radius":12}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/radius");
    assert!(e.document().shapes.is_empty());
}

/// A free shape is created with its style › A stroke width out of the bounds is refused
#[test]
fn a_stroke_width_out_of_the_bounds_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"shapeRect","strokeWidth":40}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!(error.pointer, "/strokeWidth");
    assert_eq!((error.min, error.max), (Some(0.5), Some(20.0)));
    assert!(e.document().shapes.is_empty());
}

// ------------------------------------------------------------ Create puts an element inside an area

/// A frame named `name` with its box.
fn frame(id: &str, name: &str, b: (f64, f64, f64, f64)) -> Shape {
    let mut s = shape(id, "frame", None, b);
    s.name = Some(name.to_owned());
    s
}

/// True when the box of `inner` lies inside the box of `outer`.
fn inside(inner: &Shape, outer: &Shape) -> bool {
    inner.x >= outer.x
        && inner.y >= outer.y
        && inner.x + inner.w <= outer.x + outer.w
        && inner.y + inner.h <= outer.y + outer.h
}

/// Create puts an element inside an area › A Post-it created in a frame lies inside it
#[test]
fn a_post_it_created_in_a_frame_lies_inside_it() {
    let mut e = editor(vec![frame("F", "Ideas", (0.0, 0.0, 1280.0, 720.0))]);
    let o = apply(&mut e, r#"{"op":"create","kind":"postIt","in":"Ideas"}"#);
    assert!(o.ok, "{o:?}");
    let p = get(&e, &id(&o, 0)).clone();
    assert!(inside(&p, get(&e, "F")), "{p:?}");
    assert_eq!(p.parent, None);
}

/// Create puts an element inside an area › Coordinates in a frame are relative to it
#[test]
fn coordinates_in_a_frame_are_relative_to_it() {
    let mut e = editor(vec![frame("F", "Ideas", (2000.0, 0.0, 1280.0, 720.0))]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"postIt","in":"Ideas","at":{"x":100,"y":50}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(pos(&e, &id(&o, 0)), (2100.0, 50.0));
}

/// Create puts an element inside an area › A Post-it created in a Base lies inside it with no parent
#[test]
fn a_post_it_created_in_a_base_lies_inside_it_with_no_parent() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    let o = apply(&mut e, r#"{"op":"create","kind":"postIt","in":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    let p = get(&e, &id(&o, 0)).clone();
    assert!(inside(&p, get(&e, "A")), "{p:?}");
    assert_eq!(p.parent, None);
}

/// Create puts an element inside an area › An element outside its frame is refused
#[test]
fn an_element_outside_its_frame_is_refused() {
    let mut e = editor(vec![frame("F", "Ideas", (0.0, 0.0, 1280.0, 720.0))]);
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"postIt","in":"Ideas","at":{"x":2000,"y":0}}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotInside);
    assert_eq!(error.pointer, "/at");
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ A frame is created as a slide of the document ratio

/// An empty document of the frame ratio `ratio`.
fn with_ratio(ratio: board_model::FrameRatio) -> Editor {
    let mut e = Editor::new();
    e.seed(board_core::Document {
        settings: board_core::Settings {
            frame_ratio: ratio,
            ..board_core::Settings::default()
        },
        ..board_core::Document::default()
    });
    e
}

/// A frame is created as a slide of the document ratio › A frame is created with its name at the document ratio
#[test]
fn a_frame_is_created_with_its_name_at_the_document_ratio() {
    let mut e = with_ratio(board_model::FrameRatio::Wide);
    let o = apply(&mut e, r#"{"op":"create","kind":"frame","label":"Intro"}"#);
    assert!(o.ok, "{o:?}");
    let f = id(&o, 0);
    let s = get(&e, &f);
    assert_eq!(s.name.as_deref(), Some("Intro"));
    assert_eq!((s.x, s.y, s.w, s.h), (0.0, 0.0, 1280.0, 720.0));
    assert_eq!(
        e.document().presentation.last().map(|s| s.0.clone()),
        Some(f),
        "the last slide"
    );
}

/// A frame is created as a slide of the document ratio › A second frame is placed after the last frame
#[test]
fn a_second_frame_is_placed_after_the_last_frame() {
    let mut e = with_ratio(board_model::FrameRatio::Wide);
    let o = apply(&mut e, r#"{"op":"create","kind":"frame","label":"Intro"}"#);
    assert!(o.ok, "{o:?}");
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"postIt","at":{"x":2000,"y":0}}"#,
    );
    assert!(o.ok, "{o:?}");
    let o = apply(&mut e, r#"{"op":"create","kind":"frame","label":"Goals"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(pos(&e, &id(&o, 0)), (1320.0, 0.0));
}

/// A frame is created as a slide of the document ratio › A frame takes the height of its ratio
#[test]
fn a_frame_takes_the_height_of_its_ratio() {
    let mut e = with_ratio(board_model::FrameRatio::Wide);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"frame","size":{"w":1920,"h":500}}"#,
    );
    assert!(o.ok, "{o:?}");
    let s = get(&e, &id(&o, 0));
    assert_eq!((s.w, s.h), (1920.0, 1080.0));
}

/// A frame is created as a slide of the document ratio › A frame in a 4:3 document
#[test]
fn a_frame_in_a_4_3_document() {
    let mut e = with_ratio(board_model::FrameRatio::Standard);
    let o = apply(&mut e, r#"{"op":"create","kind":"frame"}"#);
    assert!(o.ok, "{o:?}");
    let s = get(&e, &id(&o, 0));
    assert_eq!((s.w, s.h), (960.0, 720.0));
    assert_eq!(
        s.name.as_deref(),
        Some("Frame 1"),
        "named as a frame created by its tile (default_frame_name in English)"
    );
}

/// A frame is created as a slide of the document ratio › A frame inside a container is refused
#[test]
fn a_frame_inside_a_container_is_refused() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"create","kind":"frame","in":"Acme"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/in");
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ Group and ungroup gather elements

/// The Post-its "A" and "B" side by side, in the group `g1` when `grouped`.
fn two_post_its(grouped: bool) -> Editor {
    let group = grouped.then(|| board_model::GroupId("g1".to_owned()));
    let mut a = labelled(shape("PA", "postIt", None, (0.0, 0.0, 200.0, 200.0)), "A");
    let mut b = labelled(shape("PB", "postIt", None, (300.0, 0.0, 200.0, 200.0)), "B");
    a.group.clone_from(&group);
    b.group.clone_from(&group);
    let mut e = Editor::new();
    e.seed(board_core::Document {
        shapes: vec![a, b],
        groups: group
            .map(|id| vec![board_model::Group { id, parent: None }])
            .unwrap_or_default(),
        ..board_core::Document::default()
    });
    e
}

/// Group and ungroup gather elements › Two Post-its are grouped
#[test]
fn two_post_its_are_grouped() {
    let mut e = two_post_its(false);
    let o = apply(&mut e, r#"{"op":"group","targets":["A","B"]}"#);
    assert!(o.ok, "{o:?}");
    let group = o.group.clone().expect("the id of the group");
    assert_eq!(e.document().groups.len(), 1);
    assert_eq!(e.document().groups[0].id.0, group);
    for id in ["PA", "PB"] {
        assert_eq!(
            get(&e, id).group.as_ref().map(|g| g.0.clone()),
            Some(group.clone())
        );
    }
    let mut changed: Vec<String> = o.changed.iter().map(|c| c.0.clone()).collect();
    changed.sort();
    assert_eq!(changed, vec!["PA".to_owned(), "PB".to_owned()]);
}

/// Group and ungroup gather elements › A group is ungrouped
#[test]
fn a_group_is_ungrouped() {
    let mut e = two_post_its(true);
    let o = apply(&mut e, r#"{"op":"ungroup","target":"A"}"#);
    assert!(o.ok, "{o:?}");
    assert!(e.document().groups.is_empty(), "no group");
    assert_eq!(ids(&e), vec!["PA".to_owned(), "PB".to_owned()]);
    assert_eq!(get(&e, "PA").group, None);
}

/// Group and ungroup gather elements › A single element cannot be grouped
#[test]
fn a_single_element_cannot_be_grouped() {
    let mut e = two_post_its(false);
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"group","targets":["A"]}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/targets");
    assert_eq!(e.document(), &before);
}

/// Group and ungroup gather elements › An element in no group cannot be ungrouped
#[test]
fn an_element_in_no_group_cannot_be_ungrouped() {
    let mut e = two_post_its(false);
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"ungroup","target":"A"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/target");
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ Arrange changes the place of a free element in the free stack

/// The overlapping Post-its "A", "B" and "C", in that order in the free stack, above a Crew.
fn stack() -> Editor {
    editor(vec![
        labelled(
            shape("BA", "base", None, (1000.0, 0.0, 416.0, 400.0)),
            "Acme",
        ),
        labelled(
            shape(
                "CR",
                "crewPlatform",
                Some("BA"),
                (1020.0, 100.0, 376.0, 44.0),
            ),
            "Payments",
        ),
        labelled(shape("PA", "postIt", None, (0.0, 0.0, 200.0, 200.0)), "A"),
        labelled(shape("PB", "postIt", None, (50.0, 50.0, 200.0, 200.0)), "B"),
        labelled(
            shape("PC", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
            "C",
        ),
    ])
}

/// The Post-its of the page in paint order.
fn post_its(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "postIt")
        .map(|s| s.id.0.clone())
        .collect()
}

/// Arrange changes the place of a free element in the free stack › A Post-it is brought to the front
#[test]
fn a_post_it_is_brought_to_the_front() {
    let mut e = stack();
    let o = apply(&mut e, r#"{"op":"arrange","target":"A","to":"front"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(post_its(&e), vec!["PB", "PC", "PA"]);
}

/// Arrange changes the place of a free element in the free stack › A Post-it is sent backward
#[test]
fn a_post_it_is_sent_backward() {
    let mut e = stack();
    let o = apply(&mut e, r#"{"op":"arrange","target":"C","to":"backward"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(post_its(&e), vec!["PA", "PC", "PB"]);
}

/// Arrange changes the place of a free element in the free stack › An unFIX element cannot be arranged
#[test]
fn an_unfix_element_cannot_be_arranged() {
    let mut e = stack();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"arrange","target":"Payments","to":"front"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotFree);
    assert_eq!(error.pointer, "/target");
    assert_eq!(e.document(), &before);
}

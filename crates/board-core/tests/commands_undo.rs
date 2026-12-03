//! One command is one undo step (change `agent-commands`, spec `undo-redo`, "A command is one undo
//! step").

mod common;

use board_core::{Delta, Editor, Input, Patch, PatchOp, Shape};
use board_model::PageId;
use common::commands::apply;
use common::*;

/// Every shape of the current page with its box, its parent and its place in the paint order.
fn layout(e: &Editor) -> Vec<Shape> {
    e.document().shapes.clone()
}

const SUBTREE: &str = r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout","members":3},{"kind":"crewPlatform","label":"Payments","members":3}]}"#;

/// A command is one undo step › Undo removes a whole created subtree
#[test]
fn undo_removes_a_whole_created_subtree() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, SUBTREE);
    assert!(o.ok, "{o:?}");
    assert!(!e.document().shapes.is_empty());
    undo(&mut e);
    assert!(e.document().shapes.is_empty(), "{:?}", ids(&e));
    assert!(!e.can_undo(), "the history holds no other step");
}

/// A command is one undo step › Redo gives back the same subtree
#[test]
fn redo_gives_back_the_same_subtree() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout"},{"kind":"crewPlatform","label":"Payments"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    let after = layout(&e);
    undo(&mut e);
    assert!(e.document().shapes.is_empty());
    redo(&mut e);
    assert_eq!(
        layout(&e),
        after,
        "same ids, boxes, parents and paint order"
    );
}

/// A command is one undo step › A failed command adds no step
#[test]
fn a_failed_command_adds_no_step() {
    let mut e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    guides_off(&mut e);
    let original = e.document().clone();
    drag(&mut e, (208.0, 200.0), (308.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    let o = apply(&mut e, r#"{"op":"create","kind":"nothing"}"#);
    assert!(!o.ok);
    assert_eq!(e.undo_count(), 1, "no step for the failed command");
    undo(&mut e);
    assert_eq!(
        e.document(),
        &original,
        "the move is undone, and nothing else"
    );
    assert!(!e.can_undo());
}

/// A command is one undo step › A command marks the document as modified
#[test]
fn a_command_marks_the_document_as_modified() {
    let mut e = editor(Vec::new());
    assert!(!e.modified());
    let o = apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    assert!(e.modified(), "the command marks the document as modified");
    undo(&mut e);
    assert!(!e.modified(), "one undo makes it unmodified again");
}

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The Base "Acme" holding the Value Stream Crew "Payments".
fn acme_with_payments() -> Editor {
    editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("PA", "crewBar", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
    ])
}

/// A command is one undo step › Undo of a set gives back the former kind and label
#[test]
fn undo_of_a_set_gives_back_the_former_kind_and_label() {
    let mut e = acme_with_payments();
    let before = get(&e, "PA").clone();
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Payments","label":"Billing","kind":"crewPlatform"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "PA").kind.as_str(), "crewPlatform");
    assert_eq!(e.undo_count(), 1, "one step");
    undo(&mut e);
    assert_eq!(
        get(&e, "PA"),
        &before,
        "former label and kind, same id and box"
    );
}

/// A command is one undo step › A command that changes nothing adds no step
#[test]
fn a_command_that_changes_nothing_adds_no_step() {
    let mut e = acme_with_payments();
    guides_off(&mut e);
    drag(&mut e, (208.0, 40.0), (308.0, 40.0));
    let moved = e.document().clone();
    undo(&mut e);
    let o = apply(
        &mut e,
        r#"{"op":"set","target":"Payments","label":"Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert!(o.changed.is_empty(), "{o:?}");
    assert_eq!(e.undo_count(), 0, "no new step");
    redo(&mut e);
    assert_eq!(e.document(), &moved, "the move is done again");
}

/// A command is one undo step › Undo of a move gives back the members
#[test]
fn undo_of_a_move_gives_back_the_members() {
    let mut e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("PA", "crewBar", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        labelled(
            shape("ana", "avatar", Some("PA"), (190.0, 192.0, 20.0, 20.0)),
            "Ana",
        ),
    ]);
    let before = layout(&e);
    let o = apply(
        &mut e,
        r#"{"op":"move","target":"Acme","by":{"dx":150,"dy":30}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_ne!(layout(&e), before);
    undo(&mut e);
    assert_eq!(
        layout(&e),
        before,
        "the Base, the Crew and the avatar are back"
    );
}

/// A command is one undo step › Undo of a delete gives back the tree
#[test]
fn undo_of_a_delete_gives_back_the_tree() {
    let mut e = editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("PA", "crewBar", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        labelled(
            shape("ana", "avatar", Some("PA"), (190.0, 192.0, 20.0, 20.0)),
            "Ana",
        ),
        labelled(
            shape("bo", "avatar", Some("PA"), (220.0, 192.0, 20.0, 20.0)),
            "Bo",
        ),
    ]);
    let before = layout(&e);
    let o = apply(&mut e, r#"{"op":"delete","target":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    assert!(e.document().shapes.is_empty());
    undo(&mut e);
    assert_eq!(
        layout(&e),
        before,
        "ids, parents and places in the paint order"
    );
}

// ------------------------------------------------------------ texts that no page measured (design D15)

/// Ten long lines.
fn ten_lines() -> String {
    (1..=10)
        .map(|i| format!("Line {i} of a long note that wraps in the box of a Post-it"))
        .collect::<Vec<_>>()
        .join("\n")
}

/// Applies a command the schema accepts and returns the whole delta.
fn command_delta(e: &mut Editor, json: &str) -> board_core::Delta {
    assert!(common::commands::schema_errors(json).is_empty(), "{json}");
    let command = common::commands::parse(json).expect("a command");
    e.handle(board_core::Input::Command {
        command: Box::new(command),
        t: 0.0,
    })
}

fn fitted(e: &mut Editor, id: &str, height: f64) -> board_core::Delta {
    e.handle(board_core::Input::TextFitted {
        heights: vec![board_core::input::TextHeight {
            id: board_core::ShapeId::new(id),
            min_height: height,
        }],
        t: 0.0,
    })
}

/// A text that no page measured is laid out by the page › A long text set by a command grows the
/// Post-it in the same step (core side: the growth is amended into the step of the command)
#[test]
fn a_text_fitted_after_a_command_is_part_of_its_step() {
    let mut e = editor(vec![labelled(
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        "Short",
    )]);
    let before = get(&e, "P").clone();
    let json = serde_json::json!({"op": "set", "target": "P", "text": ten_lines()}).to_string();
    let delta = command_delta(&mut e, &json);
    assert!(
        delta.command.as_ref().is_some_and(|o| o.ok),
        "{:?}",
        delta.command
    );
    assert_eq!(delta.fit, vec![board_core::ShapeId::new("P")]);
    fitted(&mut e, "P", 420.0);
    assert_eq!(get(&e, "P").h, 420.0);
    assert_eq!(
        e.undo_count(),
        1,
        "the growth is part of the step of the command"
    );
    undo(&mut e);
    assert_eq!(get(&e, "P"), &before, "the former text and height");
}

/// A text that no page measured is laid out by the page › A file written without the page opens
/// with its Post-it grown (core side: no step, not modified)
#[test]
fn a_text_fitted_after_an_open_is_no_step() {
    let mut e = Editor::new();
    let delta = e.open(
        board_core::Document {
            shapes: vec![labelled(
                shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
                &ten_lines(),
            )],
            ..board_core::Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(delta.fit, vec![board_core::ShapeId::new("P")]);
    fitted(&mut e, "P", 420.0);
    assert_eq!(get(&e, "P").h, 420.0);
    assert!(!e.can_undo(), "no step");
    assert!(!e.modified(), "not modified");
}

/// A text that no page measured is laid out by the page › the growth never lowers a height
#[test]
fn a_text_fitted_never_shrinks() {
    let mut e = editor(vec![labelled(
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 300.0)),
        "Short",
    )]);
    let json = serde_json::json!({"op": "set", "target": "P", "text": "Two\nlines"}).to_string();
    let delta = command_delta(&mut e, &json);
    assert_eq!(delta.fit, vec![board_core::ShapeId::new("P")]);
    fitted(&mut e, "P", 50.0);
    assert_eq!(get(&e, "P").h, 300.0);
}

/// A command is one undo step › A layout of many elements is one undo step
#[test]
fn a_layout_of_many_elements_is_one_undo_step() {
    let mut f = shape("F", "frame", None, (0.0, 0.0, 1920.0, 1080.0));
    f.name = Some("Ideas".to_owned());
    let mut e = editor(vec![f]);
    let json = format!(
        r#"{{"op":"createMany","in":"Ideas","layout":{{"type":"grid","columns":4}},"items":[{}]}}"#,
        [r#"{"kind":"postIt"}"#; 12].join(",")
    );
    let o = apply(&mut e, &json);
    assert!(o.ok, "{o:?}");
    let after = layout(&e);
    assert_eq!(after.len(), 13);
    assert_eq!(e.undo_count(), 1, "one step");
    undo(&mut e);
    assert_eq!(ids(&e), vec!["F".to_owned()], "the frame remains");
    assert!(!e.can_undo(), "no other step");
    redo(&mut e);
    assert_eq!(layout(&e), after, "the same ids and places");
}

/// A command is one undo step › Switching the page by a command is no step
#[test]
fn switching_the_page_by_a_command_is_no_step() {
    let mut e = two_pages();
    let o = apply(
        &mut e,
        r#"{"op":"move","target":"A","by":{"dx":10,"dy":0}}"#,
    );
    assert!(o.ok, "{o:?}");
    let o = apply(&mut e, r#"{"op":"switchPage","page":"Page 2"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(current(&e), "page-5");
    assert_eq!(e.undo_count(), 1, "the switch added no step");
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

/// A command is one undo step › Undo of a page created by a command
#[test]
fn undo_of_a_page_created_by_a_command() {
    let mut e = two_pages();
    let o = apply(&mut e, r#"{"op":"createPage","name":"Ideas"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(page_names(&e), vec!["Page 1", "Page 2", "Ideas"]);
    undo(&mut e);
    assert_eq!(page_list(&e), vec!["page-0", "page-5"]);
    assert_eq!(
        current(&e),
        "page-0",
        "the page current before is current again"
    );
}

/// A command is one undo step › A page command is one undo step
#[test]
fn a_page_command_is_one_undo_step() {
    let mut e = two_pages();
    let o = apply(
        &mut e,
        r##"{"op":"setPage","page":"Page 2","name":"Board","index":0,"background":"#fff8e1"}"##,
    );
    assert!(o.ok, "{o:?}");
    let after = e.document().pages.clone();
    undo(&mut e);
    assert_eq!(page_list(&e), vec!["page-0", "page-5"]);
    assert_eq!(page_names(&e), vec!["Page 1", "Page 2"]);
    assert_eq!(e.document().pages[1].background, None);
    redo(&mut e);
    let names: Vec<(String, Option<String>)> = e
        .document()
        .pages
        .iter()
        .map(|p| (p.name.clone(), p.background.clone()))
        .collect();
    let wanted: Vec<(String, Option<String>)> = after
        .iter()
        .map(|p| (p.name.clone(), p.background.clone()))
        .collect();
    assert_eq!(names, wanted, "one redo gives back all three changes");
}

/// A command is one undo step › A presentation command is one undo step
#[test]
fn a_presentation_command_is_one_undo_step() {
    let mut e = editor(Vec::new());
    for name in ["A", "B", "C"] {
        let o = apply(
            &mut e,
            &format!(r#"{{"op":"create","kind":"frame","label":"{name}"}}"#),
        );
        assert!(o.ok, "{o:?}");
    }
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"setPresentation","order":["C","B","A"],"transition":"cut"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_ne!(e.document().presentation, before.presentation);
    undo(&mut e);
    assert_eq!(e.document().presentation, before.presentation);
    assert_eq!(e.document().settings.transition, before.settings.transition);
    assert_eq!(current(&e), "page-0", "the current page is unchanged");
}

/// A command is one undo step › A document command is one undo step
///
/// The scenario names the transition, which `setDocument` does not take (it belongs to
/// `setPresentation`): the frame ratio, another setting, stands for it (design.md).
#[test]
fn a_document_command_is_one_undo_step() {
    let mut r = shape("R", "shapeRect", None, (0.0, 0.0, 160.0, 100.0));
    r.stroke = Some("#336699".to_owned());
    r.color_refs = Some(board_model::ColorRefs {
        stroke: Some(2),
        ..board_model::ColorRefs::default()
    });
    let mut e = editor(vec![r]);
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![board_core::DocumentColor {
            slot: 2,
            hex: "#336699".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r##"{"op":"setDocument","title":"Retail","frameRatio":"4:3","colors":[{"slot":2,"hex":"#aa3300"}]}"##,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#aa3300"));
    undo(&mut e);
    let d = e.document();
    assert_eq!(d.meta.title, before.meta.title);
    assert_eq!(d.settings.frame_ratio, before.settings.frame_ratio);
    assert_eq!(d.document_colors, before.document_colors);
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#336699"));
    assert_eq!(current(&e), "page-0", "the current page is unchanged");
}

// ------------------------------------------------------------------ change `shape-patches`

/// Applies a command the core takes and returns the whole delta, its patch included.
fn command_ok(e: &mut Editor, json: &str) -> Delta {
    let delta = command_delta(e, json);
    assert!(
        delta.command.as_ref().is_some_and(|o| o.ok),
        "{:?}",
        delta.command
    );
    delta
}

/// Four Post-its in a row, in paint order.
fn notes(n: usize) -> Vec<Shape> {
    (0..n)
        .map(|i| {
            let x = 100.0 + 300.0 * i as f64;
            shape(&format!("N{i}"), "postIt", None, (x, 100.0, 200.0, 200.0))
        })
        .collect()
}

/// The step of a command is recorded shape by shape › The patch of a command names only the shapes it changed
#[test]
fn shape_by_shape_the_patch_of_a_command_names_only_the_shapes_it_changed() {
    let mut e = editor(notes(3));
    let delta = command_ok(
        &mut e,
        r#"{"op":"move","target":"N1","by":{"dx":0,"dy":500}}"#,
    );
    let patch = delta.patch.expect("the command gives a patch");
    match patch.ops.as_slice() {
        [PatchOp::Put { page, shape, index }] => {
            assert_eq!(page.0, "page-0");
            assert_eq!(shape, get(&e, "N1"));
            assert_eq!((shape.x, shape.y), (400.0, 600.0));
            assert_eq!(index, &None);
        }
        ops => panic!("expected one put of N1, got {ops:?}"),
    }
}

/// The step of a command is recorded shape by shape › Undo of a command keeps a shape another participant created
#[test]
fn shape_by_shape_undo_of_a_command_keeps_a_shape_another_participant_created() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, SUBTREE);
    assert!(o.ok, "{o:?}");
    assert!(kinds(&e).contains(&"base".to_owned()), "{:?}", kinds(&e));
    let remote = shape("postIt-cd-0", "postIt", None, (2000.0, 100.0, 200.0, 200.0));
    e.handle(Input::RemotePatch {
        patch: Patch {
            v: 1,
            author: Some("cd".to_owned()),
            base: 0,
            ops: vec![PatchOp::Put {
                page: PageId::new("page-0"),
                shape: remote,
                index: None,
            }],
        },
        seq: 1,
        t: 0.0,
    });
    undo(&mut e);
    assert_eq!(ids(&e), ["postIt-cd-0"]);
}

/// The step of a command is recorded shape by shape › Undo and redo of a command give back the paint order
#[test]
fn shape_by_shape_undo_and_redo_of_a_command_give_back_the_paint_order() {
    let mut e = editor(notes(4));
    let first = layout(&e);
    command_ok(&mut e, r#"{"op":"delete","target":"N1"}"#);
    command_ok(&mut e, r#"{"op":"arrange","target":"N0","to":"front"}"#);
    let after = layout(&e);
    assert_eq!(ids(&e), ["N2", "N3", "N0"]);
    undo(&mut e);
    undo(&mut e);
    assert_eq!(layout(&e), first);
    redo(&mut e);
    redo(&mut e);
    assert_eq!(layout(&e), after);
}

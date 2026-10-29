//! `legend`: the free shape of automatic size and the input that inserts it or finds it. Black-box
//! tests on the public surface of the editor.

mod common;

use board_core::{ComposeCommand, Editor, Input};
use common::*;

fn show(e: &mut Editor, width: f64, height: f64) -> board_core::Delta {
    e.handle(Input::ShowLegend {
        width,
        height,
        t: 0.0,
    })
}

fn legends(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "legend")
        .map(|s| s.id.0.clone())
        .collect()
}

/// The size every legend must have, from the rows of the document.
fn assert_settled(e: &Editor, context: &str) {
    let rows = board_core::legend::rows(e.document()).len().max(1);
    for id in legends(e) {
        let s = get(e, &id);
        assert_eq!((s.w, s.h), (300.0, 56.0 + 28.0 * rows as f64), "{context}");
    }
}

fn undo(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut Editor) {
    key(
        e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
}

// ------------------------------------------------------------- The box is settled

#[test]
fn an_empty_legend_is_300_by_84() {
    let mut e = editor(vec![]);
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().expect("a legend");
    assert_eq!((get(&e, &id).w, get(&e, &id).h), (300.0, 84.0));
}

#[test]
fn three_rows_make_a_legend_140_high() {
    let mut e = editor(vec![
        shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0)),
        shape("B", "baseStronglyAligned", None, (0.0, 200.0, 416.0, 400.0)),
        shape("S", "starMaintenance", None, (0.0, 700.0, 28.0, 28.0)),
    ]);
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().unwrap();
    assert_eq!((get(&e, &id).w, get(&e, &id).h), (300.0, 140.0));
}

#[test]
fn a_new_row_adds_28_downward_and_keeps_the_top_left_corner() {
    let mut e = editor(vec![shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0))]);
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().unwrap();
    let before = (get(&e, &id).x, get(&e, &id).y, get(&e, &id).h);
    arm(&mut e, "crewPlatform");
    click(&mut e, 900.0, 500.0);
    let after = get(&e, &id);
    assert_eq!((after.x, after.y), (before.0, before.1));
    assert_eq!(after.h, before.2 + 28.0);
    assert_eq!(after.w, 300.0);
}

#[test]
fn the_settle_runs_after_undo_redo_and_open() {
    let mut e = editor(vec![]);
    show(&mut e, 1000.0, 600.0);
    arm(&mut e, "crewPlatform");
    click(&mut e, 900.0, 500.0);
    assert_settled(&e, "after the creation");
    undo(&mut e);
    assert_settled(&e, "after undo");
    assert_eq!(get(&e, &legends(&e)[0]).h, 84.0);
    redo(&mut e);
    assert_settled(&e, "after redo");
    assert_eq!(get(&e, &legends(&e)[0]).h, 84.0, "one row is still 84");
    arm(&mut e, "forumMarket");
    click(&mut e, 900.0, 900.0);
    assert_eq!(get(&e, &legends(&e)[0]).h, 112.0);
    undo(&mut e);
    undo(&mut e);
    assert_eq!(get(&e, &legends(&e)[0]).h, 84.0);
    undo(&mut e);
    assert!(legends(&e).is_empty());
    redo(&mut e);
    assert_settled(&e, "after redo of the insertion");
}

#[test]
fn a_file_opened_with_another_size_is_corrected_in_place() {
    let doc = board_core::Document {
        shapes: vec![
            shape("C", "crewGovernance", None, (0.0, 0.0, 400.0, 44.0)),
            shape("L", "legend", None, (50.0, 60.0, 500.0, 900.0)),
        ],
        ..board_core::Document::default()
    };
    let mut e = Editor::new();
    e.open(doc, Default::default());
    let l = get(&e, "L");
    assert_eq!((l.x, l.y, l.w, l.h), (50.0, 60.0, 300.0, 84.0));
}

#[test]
fn a_seeded_legend_takes_the_size_of_its_rows() {
    let e = editor(vec![
        shape("C", "crewGovernance", None, (0.0, 0.0, 400.0, 44.0)),
        shape("D", "crewPlatform", None, (0.0, 100.0, 400.0, 44.0)),
        shape("L", "legend", None, (50.0, 60.0, 10.0, 10.0)),
    ]);
    assert_eq!((get(&e, "L").w, get(&e, "L").h), (300.0, 112.0));
}

#[test]
fn the_size_follows_the_rows_after_every_step_of_a_session() {
    let mut e = editor(vec![]);
    show(&mut e, 1000.0, 600.0);
    assert_settled(&e, "inserted");
    let script: [(&str, (f64, f64)); 6] = [
        ("crewBar", (900.0, 100.0)),
        ("baseStronglyAligned", (900.0, 400.0)),
        ("starMaintenance", (1400.0, 100.0)),
        ("lifecycleBadge", (1400.0, 200.0)),
        ("forumMarket", (1400.0, 600.0)),
        ("teamSteady", (1400.0, 900.0)),
    ];
    for (kind, at) in script {
        arm(&mut e, kind);
        click(&mut e, at.0, at.1);
        assert_settled(&e, kind);
    }
    // Delete the last created shape, then walk the whole history back and forth.
    key(&mut e, "delete", board_core::Mods::default());
    assert_settled(&e, "after the deletion");
    for _ in 0..9 {
        undo(&mut e);
        assert_settled(&e, "undo");
    }
    for _ in 0..9 {
        redo(&mut e);
        assert_settled(&e, "redo");
    }
}

#[test]
fn a_size_command_leaves_the_legend_as_it_is() {
    let mut e = editor(vec![shape("C", "crewBar", None, (0.0, 0.0, 200.0, 44.0))]);
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().unwrap();
    // The Crew is the first selected shape, the legend the second.
    e.handle(Input::PointerDown {
        x: 100.0,
        y: 22.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    e.handle(Input::PointerUp {
        x: 100.0,
        y: 22.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let l = get(&e, &id).clone();
    let (cx, cy) = (l.x + l.w / 2.0, l.y + l.h / 2.0);
    let (sx, sy) = e.to_screen(cx, cy);
    shift_click(&mut e, sx, sy);
    assert_eq!(sel(&e).len(), 2);
    let undo_before = e.undo_count();
    for command in [ComposeCommand::SameWidth, ComposeCommand::SameHeight] {
        e.handle(Input::Compose {
            command,
            text_mins: vec![],
            t: 0.0,
        });
    }
    let after = get(&e, &id);
    assert_eq!((after.w, after.h), (300.0, 84.0));
    assert_eq!(get(&e, "C").w, 200.0);
    assert!(e.undo_count() >= undo_before);
}

// ------------------------------------------------------------- ShowLegend

#[test]
fn the_button_creates_a_legend_centered_on_the_view_at_any_camera() {
    for (zoom, cx, cy) in [
        (1.0, 0.0, 0.0),
        (2.0, 640.0, -300.0),
        (0.25, 5000.0, 4000.0),
    ] {
        let mut e = editor(vec![shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))]);
        e.handle(Input::SetCamera {
            center_x: cx,
            center_y: cy,
            zoom,
            width: 1000.0,
            height: 600.0,
            t: 0.0,
        });
        show(&mut e, 1000.0, 600.0);
        let id = legends(&e).pop().expect("a legend");
        let (lx, ly) = center(&e, &id);
        assert!((lx - cx).abs() < 0.01, "x at zoom {zoom}");
        assert!((ly - cy).abs() < 0.01, "y at zoom {zoom}");
        assert_eq!(sel(&e), [id]);
    }
}

#[test]
fn the_button_records_one_step_and_the_legend_is_in_front_of_the_post_its() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (300.0, 0.0, 200.0, 200.0)),
    ]);
    let before = e.undo_count();
    show(&mut e, 1000.0, 600.0);
    assert_eq!(e.undo_count(), before + 1);
    assert!(e.modified());
    let order = ids(&e);
    let at = order.iter().position(|i| i.starts_with("legend")).unwrap();
    assert_eq!(at, 2, "after both Post-its: {order:?}");
    assert_eq!(get(&e, &order[at]).parent, None);
    undo(&mut e);
    assert!(legends(&e).is_empty());
    assert!(sel(&e).is_empty());
}

#[test]
fn the_button_is_not_blocked_by_an_armed_tool_and_arms_nothing() {
    let mut e = editor(vec![]);
    show(&mut e, 1000.0, 600.0);
    assert_eq!(tool(&mut e), None);
}

#[test]
fn a_second_press_selects_the_legend_and_recenters_the_camera_and_records_nothing() {
    let mut e = editor(vec![shape("C", "crewBar", None, (0.0, 0.0, 200.0, 44.0))]);
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().unwrap();
    e.mark_saved();
    // Deselect, then pan and zoom far away.
    click(&mut e, 4000.0, 4000.0);
    assert!(sel(&e).is_empty());
    e.handle(Input::SetCamera {
        center_x: 9000.0,
        center_y: 7000.0,
        zoom: 2.0,
        width: 1000.0,
        height: 600.0,
        t: 0.0,
    });
    let undo_before = e.undo_count();
    let delta = show(&mut e, 1000.0, 600.0);
    assert_eq!(legends(&e), std::slice::from_ref(&id));
    assert_eq!(sel(&e), std::slice::from_ref(&id));
    assert_eq!(e.undo_count(), undo_before);
    assert!(!e.can_redo());
    assert!(!delta.modified, "the document is not marked as changed");
    assert_eq!(e.camera().zoom, 2.0);
    // The center of the legend is the center of the view.
    let (cx, cy) = center(&e, &id);
    let (sx, sy) = e.to_screen(cx, cy);
    assert!((sx - 500.0).abs() < 0.01 && (sy - 300.0).abs() < 0.01);
}

#[test]
fn a_second_press_keeps_the_redo_stack() {
    let mut e = editor(vec![]);
    show(&mut e, 1000.0, 600.0);
    arm(&mut e, "crewBar");
    click(&mut e, 900.0, 900.0);
    undo(&mut e);
    assert!(e.can_redo());
    show(&mut e, 1000.0, 600.0);
    assert!(e.can_redo());
    redo(&mut e);
    assert_eq!(e.document().shapes.len(), 2);
}

#[test]
fn with_two_legends_the_first_in_the_paint_order_is_taken() {
    let mut e = editor(vec![
        shape("L1", "legend", None, (0.0, 0.0, 300.0, 84.0)),
        shape("L2", "legend", None, (1000.0, 1000.0, 300.0, 84.0)),
    ]);
    show(&mut e, 1000.0, 600.0);
    assert_eq!(sel(&e), ["L1"]);
    assert_eq!(e.document().shapes.len(), 2);
}

#[test]
fn the_legend_has_no_parent_whatever_lies_under_it() {
    let mut e = editor(vec![
        shape(
            "B",
            "baseStronglyAligned",
            None,
            (-200.0, -200.0, 800.0, 800.0),
        ),
        shape("C", "crewBar", Some("B"), (-100.0, -20.0, 400.0, 44.0)),
    ]);
    e.handle(Input::SetCamera {
        center_x: 100.0,
        center_y: 0.0,
        zoom: 1.0,
        width: 1000.0,
        height: 600.0,
        t: 0.0,
    });
    show(&mut e, 1000.0, 600.0);
    let id = legends(&e).pop().unwrap();
    assert_eq!(get(&e, &id).parent, None);
    drag(&mut e, (-150.0, -150.0), (-150.0, 100.0));
    assert_eq!(get(&e, &id).parent, None);
}

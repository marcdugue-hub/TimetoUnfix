//! `clipboard`: duplicating the selection, copying, cutting and pasting. Black-box tests on the
//! editor with raw input. A duplicate and a paste are one insertion of copies, so ids, membership,
//! paint order and placement are checked for both.

mod common;

use board_core::geometry::{BoxSpec, Poly, ellipse_polygon, polygon_gap, rect_polygon};
use board_core::{
    Camera, Document, Editor, Fragment, Group, GroupId, Input, Settings, Shape, definition,
};
use common::*;

const PADDING: f64 = 16.0;

fn scene_with(rule: bool) -> Editor {
    let shapes = vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
        shape("T", "turf", None, (400.0, 600.0, 200.0, 100.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
        shape("o1", "crewBar", Some("A"), (60.0, 230.0, 280.0, 30.0)),
        shape("f1", "crewBar", None, (700.0, 500.0, 100.0, 40.0)),
        shape("f2", "crewBar", None, (900.0, 500.0, 100.0, 40.0)),
    ];
    if rule {
        editor(shapes)
    } else {
        editor_free(shapes)
    }
}

/// Selects shapes by clicking them; the first click replaces, the others extend.
fn select(e: &mut Editor, points: &[(f64, f64)]) {
    for (i, &(x, y)) in points.iter().enumerate() {
        if i == 0 {
            click(e, x, y);
        } else {
            shift_click(e, x, y);
        }
    }
}

const ON_A: (f64, f64) = (100.0, 200.0);
const ON_F1: (f64, f64) = (750.0, 520.0);
const ON_F2: (f64, f64) = (950.0, 520.0);
const ON_T: (f64, f64) = (500.0, 650.0);
const ON_M1: (f64, f64) = (200.0, 200.0);

fn duplicate(e: &mut Editor) {
    key(e, "d", accel());
}

fn paste(e: &mut Editor, fragment: &Fragment, x: f64, y: f64) {
    e.handle(Input::Paste {
        fragment: fragment.clone(),
        x,
        y,
        t: 0.0,
    });
}

/// The ids that are in `after` and not in `before`, in paint order.
fn added(before: &[String], after: &[String]) -> Vec<String> {
    after
        .iter()
        .filter(|id| !before.contains(id))
        .cloned()
        .collect()
}

fn poly_of(s: &Shape) -> Poly {
    let b = BoxSpec {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        rotation: board_core::rotation::shape_radians(s),
    };
    if s.kind.as_str() == "base" {
        ellipse_polygon(&b)
    } else {
        rect_polygon(&b)
    }
}

fn group_center(e: &Editor, ids: &[String]) -> (f64, f64) {
    let (mut x0, mut y0, mut x1, mut y1) = (f64::MAX, f64::MAX, f64::MIN, f64::MIN);
    for id in ids {
        let s = get(e, id);
        x0 = x0.min(s.x);
        y0 = y0.min(s.y);
        x1 = x1.max(s.x + s.w);
        y1 = y1.max(s.y + s.h);
    }
    ((x0 + x1) / 2.0, (y0 + y1) / 2.0)
}

// ------------------------------------------------------------------ duplicating

#[test]
fn duplicate_makes_a_copy_24_units_right_and_down_with_the_size_of_the_original() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    let copy = get(&e, &new[0]).clone();
    assert_eq!(copy.kind.as_str(), "crewBar");
    assert_eq!(
        (copy.x, copy.y, copy.w, copy.h),
        (724.0, 524.0, 100.0, 40.0)
    );
}

#[test]
fn the_copy_replaces_the_selection() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    let before = ids(&e);
    duplicate(&mut e);
    assert_eq!(sel(&e), added(&before, &ids(&e)));
}

#[test]
fn duplicating_several_shapes_keeps_their_layout() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1, ON_F2, ON_T]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 3);
    let mut copies: Vec<(f64, f64)> = new.iter().map(|id| pos(&e, id)).collect();
    copies.sort_by(|a, b| a.partial_cmp(b).unwrap());
    assert_eq!(copies, vec![(424.0, 624.0), (724.0, 524.0), (924.0, 524.0)]);
    let mut selected = sel(&e);
    selected.sort();
    let mut expected = new.clone();
    expected.sort();
    assert_eq!(selected, expected);
}

#[test]
fn duplicating_a_base_duplicates_its_members_and_selects_only_the_base() {
    let mut e = scene_with(false);
    select(&mut e, &[ON_A]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 3);
    let base = new
        .iter()
        .find(|id| get(&e, id).kind.as_str() == "base")
        .unwrap()
        .clone();
    let members: Vec<&String> = new.iter().filter(|id| **id != base).collect();
    assert_eq!(members.len(), 2);
    for m in members {
        assert_eq!(get(&e, m).parent.as_ref().map(|p| &p.0), Some(&base));
    }
    assert_eq!(sel(&e), [base]);
}

#[test]
fn with_the_rule_off_the_copy_of_a_base_is_exactly_at_the_offset() {
    let mut e = scene_with(false);
    select(&mut e, &[ON_A]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    let base = new
        .iter()
        .find(|id| get(&e, id).kind.as_str() == "base")
        .unwrap();
    assert_eq!(pos(&e, base), (124.0, 124.0));
    let mut spots: Vec<(f64, f64)> = new.iter().map(|id| pos(&e, id)).collect();
    spots.sort_by(|a, b| a.partial_cmp(b).unwrap());
    assert_eq!(spots, vec![(84.0, 254.0), (124.0, 124.0), (174.0, 204.0)]);
}

#[test]
fn with_the_rule_on_the_copy_of_a_base_is_placed_beside_the_bases_it_would_overlap() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_A]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    let copy: Vec<Shape> = new.iter().map(|id| get(&e, id).clone()).collect();
    let original: Vec<Shape> = ["A", "m1", "o1", "B"]
        .iter()
        .map(|id| get(&e, id).clone())
        .collect();
    let mut closest = f64::INFINITY;
    for c in &copy {
        for o in &original {
            closest = closest.min(polygon_gap(&poly_of(c), &poly_of(o)));
        }
    }
    assert!(closest >= PADDING - 1e-6, "closest {closest}");
    // The copy of A meets A, then B: it stands right of B, on the top line of A, which it met
    // first in paint order. The bar o1 is the leftmost part of the group.
    let base = copy.iter().find(|s| s.kind.as_str() == "base").unwrap();
    let b = get(&e, "B");
    let left = copy.iter().map(|s| s.x).fold(f64::INFINITY, f64::min);
    assert_eq!(left, b.x + b.w + PADDING);
    assert_eq!(base.y, get(&e, "A").y);
    // The group moved as one rigid body: each member keeps its offset from the Base.
    let members: Vec<&Shape> = copy
        .iter()
        .filter(|s| s.kind.as_str() == "crewBar")
        .collect();
    let a = get(&e, "A");
    for (member, orig) in members.iter().zip(["m1", "o1"]) {
        let o = get(&e, orig);
        assert!(((member.x - base.x) - (o.x - a.x)).abs() < 1e-9, "{orig}");
        assert!(((member.y - base.y) - (o.y - a.y)).abs() < 1e-9, "{orig}");
    }
}

#[test]
fn a_group_with_no_base_stays_where_the_offset_puts_it_even_with_the_rule_on() {
    let mut e = scene_with(true);
    // The bar goes over the Base B, which is allowed for a shape that is not a Base.
    select(&mut e, &[ON_M1]);
    duplicate(&mut e);
    let copy = e.document().shapes.last().unwrap().clone();
    assert_eq!((copy.x, copy.y), (174.0, 204.0));
}

#[test]
fn a_copied_member_joins_the_base_that_holds_its_center() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_M1]);
    duplicate(&mut e);
    let copy = sel(&e)[0].clone();
    assert_eq!(
        get(&e, &copy).parent.as_ref().map(|p| p.0.as_str()),
        Some("A")
    );
}

#[test]
fn a_copied_member_that_leaves_its_base_has_no_parent() {
    // An avatar is contained by a Base and contains nothing, so a copy of it never lands on one of
    // its own copies: three copies to the right and down walk out of the Base (nested-containment
    // renames this test's case, not its intention: a copy whose center is outside every container
    // has no parent).
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("V", "avatar", Some("A"), (130.0, 130.0, 20.0, 20.0)),
    ]);
    click(&mut e, 140.0, 140.0);
    let mut parents = Vec::new();
    for _ in 0..8 {
        duplicate(&mut e);
        let id = sel(&e)[0].clone();
        parents.push(get(&e, &id).parent.as_ref().map(|p| p.0.clone()));
    }
    assert_eq!(parents[0].as_deref(), Some("A"));
    assert_eq!(
        parents[7], None,
        "the center of the eighth copy is outside the ellipse"
    );
}

#[test]
fn a_copy_keeps_the_text_the_face_the_role_and_the_angle() {
    let mut note = shape("P", "postIt", None, (1100.0, 100.0, 200.0, 200.0));
    note.text = Some("# Plan\n**gras**".to_owned());
    note.angle = Some(0.5);
    let mut person = shape("V", "avatar", None, (1100.0, 400.0, 40.0, 40.0));
    person.avatar = Some(board_core::Avatar {
        face: "alien".to_owned(),
        lead: true,
    });
    person.text = Some("Alice".to_owned());
    let mut e = editor_free(vec![note.clone(), person.clone()]);
    select(&mut e, &[(1200.0, 200.0), (1120.0, 420.0)]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 2);
    let copy_note = new
        .iter()
        .map(|i| get(&e, i))
        .find(|s| s.kind.as_str() == "postIt")
        .unwrap();
    let copy_person = new
        .iter()
        .map(|i| get(&e, i))
        .find(|s| s.kind.as_str() == "avatar")
        .unwrap();
    assert_eq!(copy_note.text, note.text);
    assert_eq!(copy_note.angle, note.angle);
    assert_eq!(copy_person.avatar, person.avatar);
    assert_eq!(copy_person.text, person.text);
    assert_eq!((copy_note.w, copy_note.h), (200.0, 200.0));
}

#[test]
fn a_copy_has_a_new_id_even_after_a_deletion() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    duplicate(&mut e);
    let first = sel(&e)[0].clone();
    key(&mut e, "Delete", mods());
    // Another point of the bar, so that the two clicks are not a double click.
    select(&mut e, &[(720.0, 510.0)]);
    duplicate(&mut e);
    let second = sel(&e)[0].clone();
    assert_ne!(first, second);
    assert_eq!(ids(&e).iter().filter(|i| **i == second).count(), 1);
    for original in ["A", "B", "T", "m1", "o1", "f1", "f2"] {
        assert_ne!(second, original);
    }
}

#[test]
fn a_copy_goes_in_front_of_its_original_and_the_copies_keep_their_order() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1, ON_F2, ON_T]);
    let before = ids(&e);
    duplicate(&mut e);
    let order = ids(&e);
    let new = added(&before, &order);
    let position = |id: &str| order.iter().position(|i| i == id).unwrap();
    let by_pos = |x: f64| {
        new.iter()
            .find(|id| (get(&e, id).x - x).abs() < 1e-9)
            .unwrap()
            .clone()
    };
    let (c1, c2) = (by_pos(724.0), by_pos(924.0));
    assert!(position(&c1) > position("f1"));
    assert!(position(&c2) > position("f2"));
    assert!(position(&c1) < position(&c2), "f1 was before f2");
    // The layer rank is respected: the Turf copy is behind the Crew bars.
    let layers: Vec<u8> = order
        .iter()
        .map(|i| definition(&get(&e, i).kind).unwrap().layer)
        .collect();
    assert!(layers.windows(2).all(|w| w[0] <= w[1]), "{layers:?}");
}

#[test]
fn duplicate_is_one_undo_step_and_redo_brings_back_the_same_copy() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_A]);
    let before = ids(&e);
    let doc_before = e.document().clone();
    let steps = e.undo_count();
    duplicate(&mut e);
    assert_eq!(e.undo_count(), steps + 1);
    let after = e.document().shapes.clone();
    key(&mut e, "z", accel());
    assert_eq!(ids(&e), before);
    assert_eq!(e.document().shapes, doc_before.shapes);
    key(
        &mut e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
    assert_eq!(
        e.document().shapes,
        after,
        "same ids, same places, same order"
    );
}

#[test]
fn duplicate_with_nothing_selected_does_nothing() {
    let mut e = scene_with(true);
    let doc = e.document().clone();
    duplicate(&mut e);
    assert_eq!(e.document(), &doc);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_duplicate_that_does_nothing_keeps_the_redo_stack() {
    let mut e = scene_with(true);
    drag(&mut e, ON_F1, (ON_F1.0 + 50.0, ON_F1.1));
    key(&mut e, "z", accel());
    assert_eq!(e.redo_count(), 1);
    click(&mut e, 1200.0, 800.0);
    assert!(sel(&e).is_empty());
    duplicate(&mut e);
    assert_eq!(e.redo_count(), 1);
}

#[test]
fn duplicate_during_a_drag_does_nothing_and_the_drag_goes_on() {
    let mut e = scene_with(true);
    down(&mut e, ON_F1.0, ON_F1.1);
    mv(&mut e, ON_F1.0 + 30.0, ON_F1.1);
    let count = e.document().shapes.len();
    duplicate(&mut e);
    assert_eq!(e.document().shapes.len(), count);
    mv(&mut e, ON_F1.0 + 60.0, ON_F1.1);
    up(&mut e, ON_F1.0 + 60.0, ON_F1.1);
    assert_eq!(pos(&e, "f1"), (760.0, 500.0));
}

#[test]
fn duplicate_while_a_text_is_open_does_nothing() {
    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    assert!(
        e.handle(Input::KeyUp {
            key: "x".to_owned(),
            mods: mods(),
            t: 0.0
        })
        .editing
        .is_some()
    );
    duplicate(&mut e);
    assert_eq!(e.document().shapes.len(), 1);
}

// ------------------------------------------------------------------ copying

#[test]
fn the_fragment_holds_the_selection_and_the_members_of_selected_bases_in_paint_order() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F2, ON_A]);
    let fragment = e.copy_fragment().expect("something is selected");
    let kinds: Vec<&str> = fragment.shapes.iter().map(|s| s.kind.as_str()).collect();
    assert_eq!(kinds, ["base", "crewBar", "crewBar", "crewBar"]);
    // A, m1, o1 and f2, in the order of the document.
    let at: Vec<(f64, f64)> = fragment.shapes.iter().map(|s| (s.x, s.y)).collect();
    assert_eq!(
        at,
        [
            (100.0, 100.0),
            (150.0, 180.0),
            (60.0, 230.0),
            (900.0, 500.0)
        ]
    );
    assert_eq!(
        fragment.shapes[1].parent,
        Some(fragment.shapes[0].id.clone())
    );
    assert_eq!(
        fragment.shapes[2].parent,
        Some(fragment.shapes[0].id.clone())
    );
    assert_eq!(fragment.shapes[3].parent, None);
}

#[test]
fn the_fragment_holds_no_id_of_the_document() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_A]);
    let fragment = e.copy_fragment().unwrap();
    let document = ids(&e);
    for s in &fragment.shapes {
        assert!(
            !document.contains(&s.id.0),
            "{} is an id of the document",
            s.id.0
        );
    }
    let local: std::collections::BTreeSet<_> = fragment.shapes.iter().map(|s| &s.id).collect();
    assert_eq!(local.len(), fragment.shapes.len(), "ids are distinct");
}

#[test]
fn a_parent_outside_the_copy_is_dropped_from_the_fragment() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_M1]);
    assert_eq!(e.copy_fragment().unwrap().shapes[0].parent, None);
}

#[test]
fn a_selected_member_alone_is_copied_without_its_base() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_M1]);
    let fragment = e.copy_fragment().unwrap();
    assert_eq!(fragment.shapes.len(), 1);
}

#[test]
fn copy_with_nothing_selected_has_no_fragment() {
    let e = scene_with(true);
    assert_eq!(e.copy_fragment(), None);
}

#[test]
fn copying_changes_nothing_in_the_session() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_A]);
    let (doc, selection, steps, camera) = (
        e.document().clone(),
        sel(&e),
        (e.undo_count(), e.redo_count()),
        e.camera(),
    );
    let _ = e.copy_fragment();
    assert_eq!(e.document(), &doc);
    assert_eq!(sel(&e), selection);
    assert_eq!((e.undo_count(), e.redo_count()), steps);
    assert_eq!(e.camera(), camera);
}

// ------------------------------------------------------------------ pasting

fn one_bar_fragment() -> Fragment {
    Fragment {
        shapes: vec![shape("x", "crewBar", None, (5.0, 5.0, 100.0, 40.0))],
        groups: Vec::new(),
    }
}

#[test]
fn paste_puts_the_center_of_the_group_at_the_pointer() {
    let mut e = scene_with(true);
    paste(&mut e, &one_bar_fragment(), 1300.0, 900.0);
    let copy = e.document().shapes.last().unwrap().clone();
    assert_eq!(copy.kind.as_str(), "crewBar");
    assert!((copy.x + copy.w / 2.0 - 1300.0).abs() < 0.01);
    assert!((copy.y + copy.h / 2.0 - 900.0).abs() < 0.01);
}

#[test]
fn paste_converts_the_pointer_with_the_camera_at_any_zoom() {
    let mut e = scene_with(true);
    e.set_camera(Camera {
        x: 100.0,
        y: 50.0,
        zoom: 2.0,
    });
    // Screen (1200, 700) is the document point (700, 400).
    paste(&mut e, &one_bar_fragment(), 1200.0, 700.0);
    let copy = e.document().shapes.last().unwrap().clone();
    assert!((copy.x + copy.w / 2.0 - 700.0).abs() < 0.01);
    assert!((copy.y + copy.h / 2.0 - 400.0).abs() < 0.01);
}

#[test]
fn the_pasted_layout_is_kept_and_the_box_of_the_group_is_centered() {
    let mut e = scene_with(true);
    let fragment = Fragment {
        shapes: vec![
            shape("x", "crewBar", None, (0.0, 0.0, 100.0, 40.0)),
            shape("y", "crewBar", None, (100.0, 0.0, 100.0, 40.0)),
        ],
        groups: Vec::new(),
    };
    let before = ids(&e);
    paste(&mut e, &fragment, 1300.0, 900.0);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 2);
    let (a, b) = (get(&e, &new[0]), get(&e, &new[1]));
    assert!((b.x - a.x - 100.0).abs() < 1e-9);
    let (cx, cy) = group_center(&e, &new);
    assert!((cx - 1300.0).abs() < 0.01 && (cy - 900.0).abs() < 0.01);
}

#[test]
fn the_pasted_shapes_replace_the_selection_and_a_pasted_base_selects_only_the_base() {
    let mut src = scene_with(true);
    select(&mut src, &[ON_A]);
    let fragment = src.copy_fragment().unwrap();
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    let before = ids(&e);
    paste(&mut e, &fragment, 1500.0, 900.0);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 3);
    let selected = sel(&e);
    assert_eq!(selected.len(), 1);
    assert_eq!(get(&e, &selected[0]).kind.as_str(), "base");
    for m in new.iter().filter(|i| **i != selected[0]) {
        assert_eq!(get(&e, m).parent.as_ref().map(|p| &p.0), Some(&selected[0]));
    }
}

#[test]
fn a_pasted_base_is_placed_beside_the_bases_it_would_overlap() {
    let mut src = scene_with(true);
    select(&mut src, &[ON_A]);
    let fragment = src.copy_fragment().unwrap();
    let mut e = scene_with(true);
    let before = ids(&e);
    // The pointer is over the Base B.
    paste(&mut e, &fragment, 600.0, 200.0);
    let new = added(&before, &ids(&e));
    let mut closest = f64::INFINITY;
    for c in new.iter().map(|i| get(&e, i)) {
        for o in ["A", "B", "m1", "o1"].iter().map(|i| get(&e, i)) {
            closest = closest.min(polygon_gap(&poly_of(c), &poly_of(o)));
        }
    }
    assert!(closest >= PADDING - 1e-6, "closest {closest}");
}

#[test]
fn a_pasted_crew_bar_over_a_base_joins_it() {
    let mut e = scene_with(true);
    // Inside the ellipse of B, away from its outline.
    paste(&mut e, &one_bar_fragment(), 600.0, 200.0);
    let copy = e.document().shapes.last().unwrap().clone();
    assert_eq!(copy.parent.as_ref().map(|p| p.0.as_str()), Some("B"));
}

#[test]
fn the_ids_of_the_copy_are_not_reused_and_a_second_paste_is_a_new_set() {
    let mut e = scene_with(true);
    let fragment = one_bar_fragment();
    paste(&mut e, &fragment, 1300.0, 900.0);
    let first = sel(&e)[0].clone();
    paste(&mut e, &fragment, 1300.0, 900.0);
    let second = sel(&e)[0].clone();
    assert_ne!(first, second);
    assert_ne!(first, "x");
    assert_ne!(second, "x");
}

#[test]
fn an_empty_fragment_or_one_with_an_unknown_kind_does_nothing() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    let doc = e.document().clone();
    let steps = e.undo_count();
    paste(
        &mut e,
        &Fragment {
            shapes: vec![],
            groups: Vec::new(),
        },
        100.0,
        100.0,
    );
    let unknown = Fragment {
        shapes: vec![
            shape("x", "crewBar", None, (0.0, 0.0, 10.0, 10.0)),
            shape("y", "noSuchKind", None, (0.0, 0.0, 10.0, 10.0)),
        ],
        groups: Vec::new(),
    };
    paste(&mut e, &unknown, 100.0, 100.0);
    assert_eq!(e.document(), &doc);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(sel(&e), ["f1"], "the selection is kept");
}

#[test]
fn paste_is_one_undo_step_and_redo_gives_the_same_ids_and_places() {
    let mut src = scene_with(true);
    select(&mut src, &[ON_A]);
    let fragment = src.copy_fragment().unwrap();
    let mut e = scene_with(true);
    let doc = e.document().shapes.clone();
    paste(&mut e, &fragment, 600.0, 200.0);
    assert_eq!(e.undo_count(), 1);
    let after = e.document().shapes.clone();
    key(&mut e, "z", accel());
    assert_eq!(e.document().shapes, doc);
    assert!(sel(&e).is_empty());
    key(
        &mut e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
    assert_eq!(e.document().shapes, after);
}

#[test]
fn paste_during_a_drag_or_while_a_text_is_open_does_nothing() {
    let mut e = scene_with(true);
    down(&mut e, ON_F1.0, ON_F1.1);
    mv(&mut e, ON_F1.0 + 30.0, ON_F1.1);
    let count = e.document().shapes.len();
    paste(&mut e, &one_bar_fragment(), 100.0, 100.0);
    assert_eq!(e.document().shapes.len(), count);
    up(&mut e, ON_F1.0 + 30.0, ON_F1.1);

    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    key(&mut e, "Enter", mods());
    paste(&mut e, &one_bar_fragment(), 100.0, 100.0);
    assert_eq!(e.document().shapes.len(), 1);
}

#[test]
fn cut_is_the_copy_followed_by_the_deletion_and_a_paste_after_it_moves_the_shape() {
    let mut e = scene_with(true);
    select(&mut e, &[ON_F1]);
    let fragment = e.copy_fragment().unwrap();
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert!(e.document().find(&board_core::ShapeId::new("f1")).is_none());
    assert_eq!(e.undo_count(), 1);
    paste(&mut e, &fragment, 300.0, 800.0);
    assert_eq!(e.undo_count(), 2);
    let copy = e.document().shapes.last().unwrap().clone();
    assert!((copy.x + copy.w / 2.0 - 300.0).abs() < 0.01);
}

// ------------------------------------------------------------ the whole subtree (nested-copy-resize)

/// The Base `A` (100, 100, 400, 400) holding the Turf `T` (150, 150, 240, 100), which holds the
/// Crew bar `C` (180, 170, 200, 40), which holds the avatar `V` (220, 180, 20, 20).
fn nested_tree() -> Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 400.0, 400.0)),
        shape("T", "turf", Some("A"), (150.0, 150.0, 240.0, 100.0)),
        shape("C", "crewBar", Some("T"), (180.0, 170.0, 200.0, 40.0)),
        shape("V", "avatar", Some("C"), (220.0, 180.0, 20.0, 20.0)),
    ])
}

/// The left extreme of the Base of `nested_tree`, at mid height of its box.
const ON_TREE_BASE: (f64, f64) = (100.0, 300.0);
/// A point of the Turf `T`, away from the Crew bar it holds.
const ON_TREE_TURF: (f64, f64) = (360.0, 160.0);
/// A point of the Crew bar `C`.
const ON_TREE_BAR: (f64, f64) = (250.0, 190.0);

/// The kinds and the parents of a fragment, by local id, as the clipboard carries them.
fn reach(fragment: &Fragment) -> Vec<(String, Option<String>)> {
    fragment
        .shapes
        .iter()
        .map(|s| {
            (
                s.kind.as_str().to_owned(),
                s.parent.as_ref().map(|p| p.0.clone()),
            )
        })
        .collect()
}

#[test]
fn the_copy_of_a_base_holding_a_turf_holding_a_bar_holds_the_three() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 400.0, 400.0)),
        shape("T", "turf", Some("A"), (150.0, 150.0, 240.0, 100.0)),
        shape("C", "crewBar", Some("T"), (180.0, 170.0, 200.0, 40.0)),
    ]);
    click(&mut e, ON_TREE_BASE.0, ON_TREE_BASE.1);
    let fragment = e.copy_fragment().expect("a copy");
    let local = |i: usize| fragment.shapes[i].id.0.clone();
    assert_eq!(
        reach(&fragment),
        [
            ("base".to_owned(), None),
            ("turf".to_owned(), Some(local(0))),
            ("crewBar".to_owned(), Some(local(1))),
        ]
    );
}

#[test]
fn the_copy_of_a_turf_holding_a_bar_holding_an_avatar_holds_the_three() {
    let mut e = nested_tree();
    click(&mut e, ON_TREE_TURF.0, ON_TREE_TURF.1);
    assert_eq!(sel(&e), ["T"]);
    let fragment = e.copy_fragment().expect("a copy");
    let local = |i: usize| fragment.shapes[i].id.0.clone();
    assert_eq!(
        reach(&fragment),
        [
            ("turf".to_owned(), None),
            ("crewBar".to_owned(), Some(local(0))),
            ("avatar".to_owned(), Some(local(1))),
        ]
    );
}

#[test]
fn a_shape_selected_with_its_container_is_copied_once() {
    let mut e = nested_tree();
    select(&mut e, &[ON_TREE_TURF, ON_TREE_BAR]);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(
        fragment
            .shapes
            .iter()
            .filter(|s| s.kind.as_str() == "turf")
            .count(),
        1,
        "{:?}",
        reach(&fragment)
    );
    assert_eq!(
        fragment
            .shapes
            .iter()
            .filter(|s| s.kind.as_str() == "crewBar")
            .count(),
        1,
        "{:?}",
        reach(&fragment)
    );
    let bar = fragment
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "crewBar")
        .expect("the bar");
    let turf = fragment
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "turf")
        .expect("the turf");
    let avatar = fragment
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "avatar")
        .expect("the avatar the bar holds");
    assert_eq!(bar.parent, Some(turf.id.clone()));
    assert_eq!(avatar.parent, Some(bar.id.clone()));
}

#[test]
fn a_cut_carries_the_same_shapes_as_a_copy_then_deletes_them() {
    let mut e = nested_tree();
    click(&mut e, ON_TREE_BASE.0, ON_TREE_BASE.1);
    let copied = e.copy_fragment().expect("a copy");
    // The cut is the copy's text, then the deletion (`nested-copy-resize`, design D1).
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert!(ids(&e).is_empty(), "the whole subtree is gone");
    assert_eq!(
        reach(&copied),
        [
            ("base".to_owned(), None),
            ("turf".to_owned(), Some("c0".to_owned())),
            ("crewBar".to_owned(), Some("c1".to_owned())),
            ("avatar".to_owned(), Some("c2".to_owned())),
        ]
    );
}

#[test]
fn the_copy_of_a_base_holding_a_turf_holding_a_bar_stays_clear_of_the_bases() {
    // The Base A (100, 100, 200, 200) holds a Turf that holds a Crew bar overhanging it to the
    // upper left: the copy of that bar is the farthest from where the group stops.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (700.0, 100.0, 200.0, 200.0)),
        shape("T", "turf", Some("A"), (110.0, 110.0, 100.0, 50.0)),
        shape("C", "crewBar", Some("T"), (20.0, 40.0, 150.0, 40.0)),
    ]);
    select(&mut e, &[(100.0, 200.0)]);
    let before = ids(&e);
    duplicate(&mut e);
    let new: Vec<Shape> = added(&before, &ids(&e))
        .iter()
        .map(|id| get(&e, id).clone())
        .collect();
    assert_eq!(new.len(), 3);
    // Every copy is at the padding of a created Base from the footprint of the Bases it would
    // overlap, the bar two levels down included.
    let originals: Vec<Shape> = ["A", "B", "T", "C"]
        .iter()
        .map(|id| get(&e, id).clone())
        .collect();
    for c in &new {
        for o in &originals {
            let gap = polygon_gap(&poly_of(c), &poly_of(o));
            assert!(gap >= PADDING - 1e-6, "{} is {gap} from {}", c.id.0, o.id.0);
        }
    }
    // The tree moved as one rigid body: the offsets are those of the originals.
    let by_kind = |kind: &str| new.iter().find(|s| s.kind.as_str() == kind).unwrap();
    let (a, t, c) = (get(&e, "A"), get(&e, "T"), get(&e, "C"));
    let (ca, ct, cc) = (by_kind("base"), by_kind("turf"), by_kind("crewBar"));
    assert_eq!(ca.parent, None, "the copied Base is the root");
    assert!(((ct.x - ca.x) - (t.x - a.x)).abs() < 1e-9);
    assert!(((ct.y - ca.y) - (t.y - a.y)).abs() < 1e-9);
    assert!(((cc.x - ct.x) - (c.x - t.x)).abs() < 1e-9);
    assert!(((cc.y - ct.y) - (c.y - t.y)).abs() < 1e-9);
}

/// A fragment as a hand-made or edited clipboard text can carry it: no group, parents this
/// application would not write.
fn hand_made(shapes: Vec<Shape>) -> Fragment {
    Fragment {
        shapes,
        groups: Vec::new(),
    }
}

/// The copy of a fragment the last paste added, in paint order.
fn pasted(e: &Editor, before: &[String]) -> Vec<Shape> {
    added(before, &ids(e))
        .iter()
        .filter_map(|id| e.document().find(&board_core::ShapeId::new(id)).cloned())
        .collect()
}

#[test]
fn a_pasted_parent_that_is_not_in_the_copy_is_dropped_for_the_place_rule() {
    let mut e = scene_with(true);
    // The pointer is inside the Base B: the place gives the bar a parent the copy never named.
    let bar = shape(
        "c0",
        "crewBar",
        Some("nowhere"),
        (550.0, 180.0, 100.0, 40.0),
    );
    let before = ids(&e);
    paste(&mut e, &hand_made(vec![bar]), 600.0, 200.0);
    let new = pasted(&e, &before);
    assert_eq!(new.len(), 1);
    assert_eq!(new[0].parent.as_ref().map(|p| p.0.as_str()), Some("B"));
}

#[test]
fn a_pasted_parent_that_comes_after_its_child_is_dropped() {
    let mut e = scene_with(true);
    // A Turf (a layer before the Crews) whose parent is a Crew bar: the bar is pasted after it.
    let turf = shape("c0", "turf", Some("c1"), (800.0, 900.0, 200.0, 100.0));
    let bar = shape("c1", "crewBar", None, (800.0, 900.0, 100.0, 40.0));
    let before = ids(&e);
    paste(&mut e, &hand_made(vec![turf, bar]), 800.0, 900.0);
    let new = pasted(&e, &before);
    assert_eq!(new.len(), 2);
    assert_ne!(
        new[0].parent.as_ref().map(|p| p.0.as_str()),
        Some(new[1].id.0.as_str()),
        "the bar is pasted after the turf"
    );
    let shapes = e.document().shapes.clone();
    for (i, s) in shapes.iter().enumerate() {
        if let Some(parent) = &s.parent {
            let at = shapes
                .iter()
                .position(|t| &t.id == parent)
                .expect("the parent is in the document");
            assert!(at < i, "{} has its parent after it", s.id.0);
        }
    }
}

#[test]
fn a_pasted_parent_of_a_kind_that_cannot_contain_is_dropped() {
    let mut e = scene_with(true);
    // An avatar is drawn before a free text and cannot contain it.
    let avatar = shape("c0", "avatar", None, (800.0, 900.0, 20.0, 20.0));
    let text = shape("c1", "text", Some("c0"), (800.0, 900.0, 200.0, 20.8));
    let before = ids(&e);
    paste(&mut e, &hand_made(vec![avatar, text]), 800.0, 900.0);
    let new = pasted(&e, &before);
    assert_eq!(new.len(), 2);
    let free = new
        .iter()
        .find(|s| s.kind.as_str() == "text")
        .expect("the text");
    assert_eq!(free.parent, None);
}

#[test]
fn a_pasted_loop_of_parents_is_broken_by_the_paint_order() {
    let mut e = scene_with(true);
    let bar = shape("c0", "crewBar", Some("c1"), (800.0, 900.0, 100.0, 40.0));
    let turf = shape("c1", "turf", Some("c0"), (800.0, 900.0, 200.0, 100.0));
    let before = ids(&e);
    paste(&mut e, &hand_made(vec![bar, turf]), 800.0, 900.0);
    let new = pasted(&e, &before);
    assert_eq!(new.len(), 2);
    let shapes = e.document().shapes.clone();
    for (i, s) in shapes.iter().enumerate() {
        if let Some(parent) = &s.parent {
            let at = shapes
                .iter()
                .position(|t| &t.id == parent)
                .expect("the parent is in the document");
            assert!(at < i, "{} has its parent after it", s.id.0);
        }
    }
}

// ------------------------------------------------------------ groups (groups, design D9)

/// `g1` and `g2` are the group `g0`; `f` is free.
fn grouped_editor() -> Editor {
    let mut a = shape("g1", "crewBar", None, (300.0, 300.0, 100.0, 40.0));
    let mut b = shape("g2", "crewBar", None, (500.0, 300.0, 100.0, 40.0));
    a.group = Some(GroupId::new("g0"));
    b.group = Some(GroupId::new("g0"));
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            a,
            b,
            shape("f", "crewBar", None, (700.0, 300.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        groups: vec![Group {
            id: GroupId::new("g0"),
            parent: None,
        }],
        next_id: 0,
        ..Document::default()
    });
    e
}

fn groups_of(e: &Editor) -> Vec<(String, Option<String>)> {
    e.document()
        .groups
        .iter()
        .map(|g| (g.id.0.clone(), g.parent.as_ref().map(|p| p.0.clone())))
        .collect()
}

fn group_field(e: &Editor, id: &str) -> Option<String> {
    get(e, id).group.as_ref().map(|g| g.0.clone())
}

#[test]
fn the_copy_of_a_group_holds_its_group() {
    let mut e = grouped_editor();
    select(&mut e, &[(350.0, 320.0)]);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.shapes.len(), 2);
    assert_eq!(
        fragment.groups,
        vec![Group {
            id: GroupId::new("g0"),
            parent: None
        }]
    );
    assert!(
        fragment
            .shapes
            .iter()
            .all(|s| s.group == Some(GroupId::new("g0")))
    );
}

#[test]
fn a_copy_holds_only_the_groups_whose_children_are_all_inside_it() {
    let mut base = shape("A", "base", None, (100.0, 100.0, 200.0, 200.0));
    base.group = None;
    let mut m1 = shape("m1", "crewBar", Some("A"), (120.0, 150.0, 60.0, 40.0));
    m1.group = Some(GroupId::new("g0"));
    let mut f = shape("f", "crewBar", None, (900.0, 600.0, 60.0, 40.0)); // the other child of g0
    f.group = Some(GroupId::new("g0"));
    let m2 = shape("m2", "crewBar", Some("A"), (120.0, 220.0, 60.0, 40.0));
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![base, m1, m2, f],
        settings: Settings::default(),
        groups: vec![Group {
            id: GroupId::new("g0"),
            parent: None,
        }],
        ..Document::default()
    });
    select(&mut e, &[(100.0, 200.0)]);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.shapes.len(), 3, "the Base and its two members");
    assert!(
        fragment.groups.is_empty(),
        "g0 has a child outside the copy"
    );
    assert!(fragment.shapes.iter().all(|s| s.group.is_none()));
}

#[test]
fn a_duplicate_of_a_group_gets_a_new_group_id_and_is_selected_whole() {
    let mut e = grouped_editor();
    select(&mut e, &[(350.0, 320.0)]);
    let before: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    duplicate(&mut e);
    let after: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    let new = added(&before, &after);
    assert_eq!(new.len(), 2);
    let groups = groups_of(&e);
    assert_eq!(groups.len(), 2);
    let new_group = groups
        .iter()
        .find(|(id, _)| id != "g0")
        .map(|(id, _)| id.clone())
        .expect("a new group");
    for id in &new {
        assert_eq!(group_field(&e, id).as_deref(), Some(new_group.as_str()));
    }
    let mut selection = e
        .selection()
        .iter()
        .map(|s| s.0.clone())
        .collect::<Vec<_>>();
    selection.sort();
    let mut expected = new.clone();
    expected.sort();
    assert_eq!(selection, expected);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_pasted_group_gets_a_new_group_id_and_is_selected_whole() {
    let mut e = grouped_editor();
    select(&mut e, &[(350.0, 320.0)]);
    let fragment = e.copy_fragment().expect("a copy");
    let before: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    paste(&mut e, &fragment, 800.0, 500.0);
    let after: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    let new = added(&before, &after);
    assert_eq!(new.len(), 2);
    let groups = groups_of(&e);
    assert_eq!(groups.len(), 2);
    let pasted = groups
        .iter()
        .find(|(id, _)| id != "g0")
        .map(|(id, _)| id.clone())
        .expect("a new group");
    assert!(
        new.iter()
            .all(|id| group_field(&e, id).as_deref() == Some(pasted.as_str()))
    );
    let mut selection = e
        .selection()
        .iter()
        .map(|s| s.0.clone())
        .collect::<Vec<_>>();
    selection.sort();
    let mut expected = new.clone();
    expected.sort();
    assert_eq!(selection, expected);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_pasted_nested_group_keeps_the_nesting() {
    let mut a = shape("a", "crewBar", None, (300.0, 300.0, 100.0, 40.0));
    let mut b = shape("b", "crewBar", None, (300.0, 400.0, 100.0, 40.0));
    let mut t = shape("t", "turf", None, (300.0, 500.0, 200.0, 60.0));
    a.group = Some(GroupId::new("i"));
    b.group = Some(GroupId::new("i"));
    t.group = Some(GroupId::new("o"));
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![a, b, t],
        settings: Settings::default(),
        groups: vec![
            Group {
                id: GroupId::new("o"),
                parent: None,
            },
            Group {
                id: GroupId::new("i"),
                parent: Some(GroupId::new("o")),
            },
        ],
        ..Document::default()
    });
    select(&mut e, &[(350.0, 320.0)]);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.groups.len(), 2);
    let before: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    paste(&mut e, &fragment, 900.0, 500.0);
    let after: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    let new = added(&before, &after);
    assert_eq!(new.len(), 3);
    // The pasted groups keep the nesting, under new ids.
    let groups = groups_of(&e);
    assert_eq!(groups.len(), 4);
    let roots: Vec<&String> = groups
        .iter()
        .filter(|(id, parent)| parent.is_none() && id != "o")
        .map(|(id, _)| id)
        .collect();
    assert_eq!(roots.len(), 1, "{groups:?}");
    let root = roots[0].clone();
    let inner = groups
        .iter()
        .find(|(_, parent)| parent.as_deref() == Some(root.as_str()))
        .map(|(id, _)| id.clone())
        .expect("the pasted inner group");
    let inner_shapes = new
        .iter()
        .filter(|id| group_field(&e, id).as_deref() == Some(inner.as_str()))
        .count();
    assert_eq!(inner_shapes, 2);
    let root_shapes = new
        .iter()
        .filter(|id| group_field(&e, id).as_deref() == Some(root.as_str()))
        .count();
    assert_eq!(
        root_shapes, 1,
        "the Turf is a direct child of the outer group"
    );
}

#[test]
fn a_pasted_shape_of_a_group_the_copy_does_not_hold_belongs_to_no_group() {
    let mut lone = shape("x", "crewBar", None, (0.0, 0.0, 100.0, 40.0));
    lone.group = Some(GroupId::new("gone"));
    let fragment = Fragment {
        shapes: vec![lone],
        groups: Vec::new(),
    };
    let mut e = grouped_editor();
    let before: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    paste(&mut e, &fragment, 800.0, 500.0);
    let after: Vec<String> = e.document().shapes.iter().map(|s| s.id.0.clone()).collect();
    let new = added(&before, &after);
    assert_eq!(new.len(), 1);
    assert_eq!(group_field(&e, &new[0]), None);
    assert_eq!(groups_of(&e).len(), 1, "no group was added");
}

// ---------------------------------------------------------------- One legend per document

fn legend_count(e: &Editor) -> usize {
    kinds(e).iter().filter(|k| *k == "legend").count()
}

/// A Crew bar at the origin, a Platform Crew bar further down and a legend, nothing selected.
fn legend_scene() -> Editor {
    let mut e = editor_free(vec![
        shape("C", "crewBar", None, (0.0, 0.0, 200.0, 44.0)),
        shape("L", "legend", None, (500.0, 500.0, 300.0, 84.0)),
    ]);
    click(&mut e, 4000.0, 4000.0);
    e
}

const ON_C: (f64, f64) = (100.0, 22.0);
// The legend is 300 wide and, with one row, 84 high.
const ON_L: (f64, f64) = (650.0, 540.0);

#[test]
fn a_legend_is_copied_with_its_kind_and_no_row() {
    let mut e = legend_scene();
    click(&mut e, ON_L.0, ON_L.1);
    assert_eq!(sel(&e), ["L"]);
    let fragment = e.copy_fragment().expect("a fragment");
    assert_eq!(fragment.shapes.len(), 1);
    assert_eq!(fragment.shapes[0].kind.as_str(), "legend");
    assert!(fragment.shapes[0].text.is_none());
}

#[test]
fn a_legend_is_not_pasted_beside_the_existing_one() {
    let mut e = legend_scene();
    click(&mut e, ON_L.0, ON_L.1);
    let fragment = e.copy_fragment().unwrap();
    let steps = e.undo_count();
    let ids_before = ids(&e);
    paste(&mut e, &fragment, 300.0, 300.0);
    assert_eq!(legend_count(&e), 1);
    assert_eq!(ids(&e), ids_before);
    assert_eq!(sel(&e), ["L"], "the selection is kept");
    assert_eq!(e.undo_count(), steps, "no step");
}

#[test]
fn a_legend_is_not_duplicated_beside_the_existing_one() {
    let mut e = legend_scene();
    click(&mut e, ON_L.0, ON_L.1);
    let steps = e.undo_count();
    duplicate(&mut e);
    assert_eq!(legend_count(&e), 1);
    assert_eq!(sel(&e), ["L"]);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn an_alt_drag_of_the_legend_moves_it_and_adds_no_copy() {
    let mut e = legend_scene();
    let alt = board_core::Mods {
        alt: true,
        ..board_core::Mods::default()
    };
    e.handle(Input::PointerDown {
        x: ON_L.0,
        y: ON_L.1,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    for i in 1..=10 {
        e.handle(Input::PointerMove {
            x: ON_L.0 + 10.0 * f64::from(i),
            y: ON_L.1,
            mods: alt,
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: ON_L.0 + 100.0,
        y: ON_L.1,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    assert_eq!(legend_count(&e), 1);
    assert_eq!(pos(&e, "L"), (600.0, 500.0));
}

#[test]
fn the_other_shapes_of_a_copy_are_pasted() {
    let mut e = legend_scene();
    select(&mut e, &[ON_C, ON_L]);
    assert_eq!(sel(&e).len(), 2);
    let fragment = e.copy_fragment().unwrap();
    let before = ids(&e);
    paste(&mut e, &fragment, 900.0, 900.0);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(get(&e, &new[0]).kind.as_str(), "crewBar");
    assert_eq!(legend_count(&e), 1);
    assert_eq!(sel(&e), new);
}

#[test]
fn the_other_shapes_of_a_selection_are_duplicated() {
    let mut e = legend_scene();
    select(&mut e, &[ON_C, ON_L]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(pos(&e, &new[0]), (24.0, 24.0));
    assert_eq!(legend_count(&e), 1);
}

#[test]
fn a_paste_after_a_cut_of_the_legend_adds_one_that_lists_the_document() {
    let mut e = legend_scene();
    click(&mut e, ON_L.0, ON_L.1);
    let fragment = e.copy_fragment().unwrap();
    key(&mut e, "delete", mods());
    assert_eq!(legend_count(&e), 0);
    paste(&mut e, &fragment, 700.0, 700.0);
    assert_eq!(legend_count(&e), 1);
    let id = sel(&e).pop().unwrap();
    assert_eq!(get(&e, &id).kind.as_str(), "legend");
    // The size is the size of the rows of this document, one Crew: 84.
    assert_eq!((get(&e, &id).w, get(&e, &id).h), (300.0, 84.0));
    // Undo takes the pasted legend away in one step.
    key(&mut e, "z", accel());
    assert_eq!(legend_count(&e), 0);
}

#[test]
fn a_legend_pasted_into_another_document_lists_that_document() {
    let mut e = legend_scene();
    click(&mut e, ON_L.0, ON_L.1);
    let fragment = e.copy_fragment().unwrap();
    let mut other = editor_free(vec![
        shape("F", "forumMarket", None, (0.0, 0.0, 143.0, 226.0)),
        shape("G", "crewGovernance", None, (500.0, 0.0, 200.0, 44.0)),
        shape("H", "crewPlatform", None, (500.0, 100.0, 200.0, 44.0)),
    ]);
    paste(&mut other, &fragment, 600.0, 600.0);
    let id = sel(&other).pop().unwrap();
    assert_eq!(get(&other, &id).kind.as_str(), "legend");
    let rows = board_core::legend::rows(other.document());
    assert_eq!(rows.len(), 3);
    assert_eq!((get(&other, &id).w, get(&other, &id).h), (300.0, 140.0));
}

// ------------------------------------------------ the vertical alignment (text-vertical-align)

fn aligned_scene() -> Editor {
    use board_model::VerticalAlign::{Bottom, Middle};
    let mut turf = shape("T", "turfTeamOfTeams", None, (100.0, 600.0, 394.0, 112.0));
    turf.text = Some("Field".to_owned());
    turf.vertical_align = Some(Bottom);
    let mut crew = shape(
        "m1",
        "crewGovernance",
        Some("A"),
        (150.0, 180.0, 303.0, 44.0),
    );
    crew.text = Some("Ops".to_owned());
    crew.vertical_align = Some(Middle);
    let mut plain = shape("P", "turfTeamOfTeams", None, (700.0, 600.0, 394.0, 112.0));
    plain.text = Some("Plain".to_owned());
    editor_free(vec![
        shape(
            "A",
            "baseStronglyAligned",
            None,
            (100.0, 100.0, 416.0, 400.0),
        ),
        crew,
        turf,
        plain,
    ])
}

#[test]
fn a_duplicate_keeps_the_vertical_alignment() {
    let mut e = aligned_scene();
    select(&mut e, &[(300.0, 650.0)]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(
        get(&e, &new[0]).vertical_align,
        Some(board_model::VerticalAlign::Bottom)
    );
    assert_eq!(
        get(&e, "T").vertical_align,
        Some(board_model::VerticalAlign::Bottom),
        "the original keeps its alignment"
    );
}

#[test]
fn the_copy_holds_the_vertical_alignment_and_a_paste_gives_it_back() {
    let mut e = aligned_scene();
    select(&mut e, &[(300.0, 650.0)]);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(
        fragment.shapes[0].vertical_align,
        Some(board_model::VerticalAlign::Bottom)
    );
    let before = ids(&e);
    paste(&mut e, &fragment, 900.0, 300.0);
    let new = added(&before, &ids(&e));
    assert_eq!(
        get(&e, &new[0]).vertical_align,
        Some(board_model::VerticalAlign::Bottom)
    );
}

#[test]
fn a_copy_of_a_base_member_keeps_its_alignment() {
    let mut e = aligned_scene();
    select(&mut e, &[(100.0, 300.0)]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    let copied_crew = new
        .iter()
        .map(|i| get(&e, i))
        .find(|s| s.kind.as_str() == "crewGovernance")
        .expect("the member is copied with its Base");
    assert_eq!(
        copied_crew.vertical_align,
        Some(board_model::VerticalAlign::Middle)
    );
}

#[test]
fn a_shape_with_the_default_copies_as_the_default() {
    let mut e = aligned_scene();
    select(&mut e, &[(900.0, 650.0)]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(get(&e, &new[0]).vertical_align, None);
}

// ---------------------------------------------------------------- the text size (change `text-size`)

fn sized_scene() -> Editor {
    let mut note = shape("P", "postIt", None, (1200.0, 100.0, 200.0, 200.0));
    note.text = Some("Plan".to_owned());
    note.font_size = Some(24);
    let mut crew = shape("C", "crewGovernance", None, (1200.0, 500.0, 300.0, 44.0));
    crew.font_size = Some(20);
    let plain = shape("N", "postIt", None, (1600.0, 100.0, 200.0, 200.0));
    editor_free(vec![note, crew, plain])
}

/// The text size travels with its element › Copy and paste keep the size.
#[test]
fn copy_and_paste_keep_the_size() {
    let mut e = sized_scene();
    select(&mut e, &[(1300.0, 200.0)]);
    let fragment = e.copy_fragment().expect("a fragment");
    let before = ids(&e);
    paste(&mut e, &fragment, 1300.0, 900.0);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(get(&e, &new[0]).font_size, Some(24));
}

/// The text size travels with its element › Duplicate keeps the size.
#[test]
fn duplicate_keeps_the_size() {
    let mut e = sized_scene();
    select(&mut e, &[(1350.0, 520.0)]);
    assert_eq!(sel(&e), ["C"]);
    let before = ids(&e);
    duplicate(&mut e);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(get(&e, &new[0]).font_size, Some(20));
}

/// The text size travels with its element › A pasted element with no size holds none.
#[test]
fn a_pasted_element_with_no_size_holds_none() {
    let mut e = sized_scene();
    select(&mut e, &[(1700.0, 200.0)]);
    let fragment = e.copy_fragment().expect("a fragment");
    let before = ids(&e);
    paste(&mut e, &fragment, 1700.0, 900.0);
    let new = added(&before, &ids(&e));
    assert_eq!(new.len(), 1);
    assert_eq!(get(&e, &new[0]).font_size, None);
}

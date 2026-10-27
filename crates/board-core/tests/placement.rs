//! `base-non-overlap` / A created Base is placed beside the Bases it would overlap. Black-box
//! tests on the editor: the click point is kept when it is free; otherwise the new Base stands to
//! the right of the Bases it would overlap, its top edge on the top edge of the footprint of the
//! first one in paint order, with the padding as a gap, and goes further right along that same top
//! line until it is free.

mod common;

use board_core::geometry::{BoxSpec, Poly, ellipse_polygon, polygon_gap, rect_polygon};
use board_core::{Editor, Shape};
use common::*;

const PADDING: f64 = 16.0;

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

/// The Base at the end of the document, created last.
fn created(e: &Editor) -> Shape {
    e.document().shapes.last().unwrap().clone()
}

fn create_base_at(e: &mut Editor, x: f64, y: f64) -> Shape {
    arm(e, "base");
    click(e, x, y);
    e.document()
        .shapes
        .iter()
        .rfind(|s| s.kind.as_str() == "base")
        .unwrap()
        .clone()
}

/// A at (100, 100), default Base size 416 by 400: center (308, 300), right extreme x = 516.
fn one_base() -> Editor {
    editor(vec![shape("A", "base", None, (100.0, 100.0, 416.0, 400.0))])
}

#[test]
fn a_base_created_in_free_space_is_centered_on_the_click() {
    let mut e = one_base();
    let b = create_base_at(&mut e, 1200.0, 300.0);
    assert_eq!(center(&e, &b.id.0), (1200.0, 300.0));
}

#[test]
fn a_base_created_over_another_stands_to_its_right_on_its_top_line() {
    let mut e = one_base();
    let before = get(&e, "A").clone();
    let b = create_base_at(&mut e, 400.0, 300.0);
    // The footprint of A ends at x = 516 and starts at y = 100: the padding, then the same line.
    assert_eq!((b.x, b.y), (516.0 + PADDING, 100.0));
    assert!(polygon_gap(&poly_of(&before), &poly_of(&b)) >= PADDING);
    assert_eq!(get(&e, "A"), &before, "the other Base has not moved");
}

#[test]
fn the_gap_is_the_padding() {
    let mut e = one_base();
    // Level with the center of A and to the right of it.
    let b = create_base_at(&mut e, 400.0, 300.0);
    let gap = polygon_gap(&poly_of(get(&e, "A")), &poly_of(&b));
    assert!((PADDING..PADDING + 0.05).contains(&gap), "gap {gap}");
}

#[test]
fn a_base_created_left_of_the_center_still_goes_right() {
    let mut e = one_base();
    // Up and to the left of the center (308, 300): the old push followed that line.
    let b = create_base_at(&mut e, 250.0, 240.0);
    assert_eq!((b.x, b.y), (516.0 + PADDING, 100.0));
    assert!(b.x > 250.0, "never to the left of the click");
}

#[test]
fn a_click_on_the_center_places_the_base_to_the_right() {
    let mut e = one_base();
    let b = create_base_at(&mut e, 308.0, 300.0);
    assert_eq!((b.x, b.y), (516.0 + PADDING, 100.0));
}

#[test]
fn overhanging_members_count() {
    // A bar of A reaches x = 20 on the left and x = 600 on the right.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("o", "crewBar", Some("A"), (20.0, 280.0, 580.0, 40.0)),
    ]);
    // Outside the outline of A, inside the overhanging bar.
    let b = create_base_at(&mut e, 60.0, 300.0);
    assert_eq!((b.x, b.y), (600.0 + PADDING, 100.0));
    assert!(polygon_gap(&poly_of(get(&e, "o")), &poly_of(&b)) >= PADDING);
    assert!(polygon_gap(&poly_of(get(&e, "A")), &poly_of(&b)) >= PADDING);
}

#[test]
fn the_top_line_counts_an_overhanging_member() {
    // A bar of A rises above the outline: from y = 40 instead of y = 100.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("o", "crewBar", Some("A"), (200.0, 40.0, 300.0, 60.0)),
    ]);
    let b = create_base_at(&mut e, 400.0, 300.0);
    assert_eq!((b.x, b.y), (516.0 + PADDING, 40.0));
    assert!(polygon_gap(&poly_of(get(&e, "A")), &poly_of(&b)) >= PADDING);
}

#[test]
fn two_adjacent_bases_send_the_new_base_to_the_right_of_the_second() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("B", "base", None, (560.0, 100.0, 416.0, 400.0)),
    ]);
    // Over the left Base and close to the edge the two share: both footprints are in the way.
    let b = create_base_at(&mut e, 538.0, 300.0);
    // B ends at x = 976; the top line is the one of A, met first in paint order.
    assert_eq!((b.x, b.y), (976.0 + PADDING, 100.0));
    for other in ["A", "B"] {
        assert!(
            polygon_gap(&poly_of(get(&e, other)), &poly_of(&b)) >= PADDING,
            "too close to {other}"
        );
    }
}

#[test]
fn the_result_does_not_depend_on_anything_but_the_inputs() {
    let run = || {
        let mut e = one_base();
        let b = create_base_at(&mut e, 400.0, 340.0);
        (b.x, b.y)
    };
    assert_eq!(run(), run());
}

#[test]
fn with_the_rule_off_a_base_is_created_where_clicked() {
    let mut e = editor_free(vec![shape("A", "base", None, (100.0, 100.0, 416.0, 400.0))]);
    let b = create_base_at(&mut e, 400.0, 300.0);
    assert_eq!(center(&e, &b.id.0), (400.0, 300.0));
}

#[test]
fn shapes_that_are_not_bases_are_created_where_clicked() {
    let mut e = one_base();
    arm(&mut e, "crewBar");
    click(&mut e, 400.0, 300.0);
    let bar = created(&e);
    assert_eq!(center(&e, &bar.id.0), (400.0, 300.0));
    arm(&mut e, "turf");
    click(&mut e, 300.0, 200.0);
    let turf = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "turf")
        .unwrap()
        .clone();
    assert_eq!(center(&e, &turf.id.0), (300.0, 200.0));
}

#[test]
fn undo_and_redo_restore_the_position_that_was_applied() {
    let mut e = one_base();
    let b = create_base_at(&mut e, 400.0, 300.0);
    assert_ne!(center(&e, &b.id.0), (400.0, 300.0));
    key(&mut e, "z", accel());
    assert_eq!(e.document().shapes.len(), 1);
    key(
        &mut e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
    assert_eq!(created(&e), b);
}

#[test]
fn dragging_still_stops_at_exact_contact_without_the_padding() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
    ]);
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    let gap = polygon_gap(&poly_of(get(&e, "A")), &poly_of(get(&e, "B")));
    assert!(gap < 1e-3, "a drag leaves no padding, gap {gap}");
}

// ------------------------------------------------------------------ a group of copies

mod group {
    use board_core::Pt;
    use board_core::geometry::{
        BoxSpec, Poly, ellipse_polygon, polygon_bounds, polygon_gap, pt, rect_polygon,
    };
    use board_core::placement::{Footprint, PADDING, place};

    fn spec(x: f64, y: f64, w: f64, h: f64) -> BoxSpec {
        BoxSpec {
            x,
            y,
            w,
            h,
            rotation: 0.0,
        }
    }

    fn base_at(c: Pt) -> Poly {
        ellipse_polygon(&spec(c.x - 100.0, c.y - 100.0, 200.0, 200.0))
    }

    /// A Base of 200 by 200 and a member bar 280 wide that overhangs it on both sides, as one
    /// group whose box is centered on `c`.
    fn base_with_wide_member(c: Pt) -> Vec<Poly> {
        vec![
            base_at(c),
            rect_polygon(&spec(c.x - 140.0, c.y - 15.0, 280.0, 30.0)),
        ]
    }

    fn obstacle(x: f64, y: f64, w: f64, h: f64) -> Footprint {
        Footprint {
            parts: vec![ellipse_polygon(&spec(x, y, w, h))],
        }
    }

    fn gaps(group: &[Poly], o: &Footprint) -> Vec<f64> {
        group
            .iter()
            .flat_map(|g| o.parts.iter().map(move |p| polygon_gap(g, p)))
            .collect()
    }

    fn bounds(group: &[Poly]) -> board_core::geometry::Bounds {
        polygon_bounds(&group.iter().flatten().copied().collect::<Vec<Pt>>())
    }

    #[test]
    fn a_group_of_one_base_gets_the_place_of_a_single_base() {
        // An obstacle of 200 by 200 at the origin, a Base of the same size: the padding right of
        // it, its top edge on the top edge of the obstacle (y = 0).
        let obstacles = [obstacle(0.0, 0.0, 200.0, 200.0)];
        let one = |click: Pt| place(click, |c| vec![base_at(c)], &obstacles);
        assert_eq!(one(pt(300.0, 100.0)), pt(316.0, 100.0));
        assert_eq!(one(pt(100.0, 100.0)), pt(316.0, 100.0));
        // A click low and left of the obstacle keeps the top line, not the height of the click.
        assert_eq!(one(pt(50.0, 120.0)), pt(316.0, 100.0));
        assert_eq!(one(pt(900.0, 900.0)), pt(900.0, 900.0));
    }

    #[test]
    fn a_group_in_free_space_stays_where_it_is_put() {
        let obstacles = [obstacle(0.0, 0.0, 200.0, 200.0)];
        let at = place(pt(900.0, 900.0), base_with_wide_member, &obstacles);
        assert_eq!(at, pt(900.0, 900.0));
    }

    #[test]
    fn a_base_and_its_members_are_cleared_as_one_rigid_body() {
        let o = obstacle(0.0, 0.0, 200.0, 200.0);
        let at = place(
            pt(150.0, 100.0),
            base_with_wide_member,
            std::slice::from_ref(&o),
        );
        let group = base_with_wide_member(at);
        // The obstacle ends at x = 200: the left edge of the member, 280 wide, is at 216.
        assert_eq!(at, pt(356.0, 100.0));
        assert_eq!(bounds(&group).min_x, 216.0);
        assert_eq!(
            bounds(&group).min_y,
            polygon_bounds(&o.parts[0]).min_y,
            "the top edges are on the same line"
        );
        let gap = gaps(&group, &o).into_iter().fold(f64::INFINITY, f64::min);
        assert!(
            (PADDING..PADDING + 0.05).contains(&gap),
            "the gap is the padding, got {gap}"
        );
        // The member, not the Base, is what stops the move: the Base alone would have come closer.
        let base_gap = polygon_gap(&group[0], &o.parts[0]);
        assert!(
            base_gap > PADDING + 1.0,
            "the Base alone is {base_gap} away"
        );
    }

    #[test]
    fn a_group_with_two_bases_clears_the_obstacles_for_both() {
        let two = |c: Pt| vec![base_at(pt(c.x - 200.0, c.y)), base_at(pt(c.x + 200.0, c.y))];
        let a = obstacle(0.0, 0.0, 200.0, 200.0);
        let b = obstacle(1000.0, 0.0, 200.0, 200.0);
        let at = place(pt(300.0, 100.0), two, &[a.clone(), b.clone()]);
        // The left Base of the group starts at x = 0 on the click: the obstacle ends at 200, the
        // group moves right by the padding, and its right Base stays 184 away from the second.
        assert_eq!(at, pt(516.0, 100.0));
        let group = two(at);
        for o in [&a, &b] {
            for gap in gaps(&group, o) {
                assert!(gap >= PADDING - 1e-9, "a Base of the group is {gap} away");
            }
        }
        // Both Bases moved together: they are still 400 apart.
        let (left, right) = (polygon_bounds(&group[0]), polygon_bounds(&group[1]));
        assert!(((right.min_x - left.min_x) - 400.0).abs() < 1e-9);
    }

    #[test]
    fn a_group_that_would_meet_another_moves_further_right_on_the_same_top_line() {
        // The first obstacle is cleared by the padding; the group would then land on the second,
        // so it goes further right along the top line, which does not move.
        let first = obstacle(0.0, 0.0, 200.0, 200.0);
        let second = obstacle(300.0, 0.0, 200.0, 200.0);
        let at = place(
            pt(100.0, 100.0),
            base_with_wide_member,
            &[first.clone(), second.clone()],
        );
        // The second obstacle ends at x = 500: the member, 280 wide, starts at 516.
        assert_eq!(at, pt(656.0, 100.0));
        assert_eq!(bounds(&base_with_wide_member(at)).min_y, 0.0);
        for o in [&first, &second] {
            let gap = gaps(&base_with_wide_member(at), o)
                .into_iter()
                .fold(f64::INFINITY, f64::min);
            assert!(gap >= PADDING - 1e-9, "the group is {gap} away");
        }
    }

    #[test]
    fn the_same_inputs_give_the_same_place() {
        let o = obstacle(0.0, 0.0, 200.0, 200.0);
        let run = || {
            place(
                pt(150.0, 120.0),
                base_with_wide_member,
                std::slice::from_ref(&o),
            )
        };
        assert_eq!(run(), run());
    }
}

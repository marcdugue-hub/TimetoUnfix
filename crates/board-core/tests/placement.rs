//! `base-non-overlap` / A created Base is placed beside the Bases it would overlap. Black-box
//! tests on the editor: the click point is kept when it is free, and otherwise the new Base is
//! pushed away from the footprint it would overlap, leaving a gap of at least the padding.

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
        rotation: s.rotation,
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
fn a_base_created_over_another_does_not_overlap_it_and_nothing_moves() {
    let mut e = one_base();
    let before = get(&e, "A").clone();
    let b = create_base_at(&mut e, 400.0, 300.0);
    assert!(polygon_gap(&poly_of(&before), &poly_of(&b)) >= PADDING);
    assert_eq!(get(&e, "A"), &before);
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
fn the_new_base_is_pushed_away_from_the_center_along_the_line_to_the_click() {
    let mut e = one_base();
    // Up and to the left of the center (308, 300).
    let b = create_base_at(&mut e, 250.0, 240.0);
    let (cx, cy) = center(&e, &b.id.0);
    let (dx, dy) = (cx - 308.0, cy - 300.0);
    let (cdx, cdy) = (250.0 - 308.0, 240.0 - 300.0);
    assert!(
        (dx * cdy - dy * cdx).abs() < 1e-6 * (dx.abs() + dy.abs()),
        "off the line"
    );
    assert!(dx * cdx + dy * cdy > 0.0, "the wrong way");
    assert!(cx < 250.0 && cy < 240.0, "moved no further than the click");
}

#[test]
fn a_click_on_the_center_places_the_base_to_the_right() {
    let mut e = one_base();
    let b = create_base_at(&mut e, 308.0, 300.0);
    let (cx, cy) = center(&e, &b.id.0);
    assert_eq!(cy, 300.0);
    assert!(cx > 308.0 + 416.0);
}

#[test]
fn overhanging_members_count() {
    // A bar of A reaches x = 20, left of the outline (x = 100).
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("o", "crewBar", Some("A"), (20.0, 280.0, 580.0, 40.0)),
    ]);
    // Outside the outline of A, inside the overhanging bar.
    let b = create_base_at(&mut e, 60.0, 300.0);
    assert!(polygon_gap(&poly_of(get(&e, "o")), &poly_of(&b)) >= PADDING);
    assert!(polygon_gap(&poly_of(get(&e, "A")), &poly_of(&b)) >= PADDING);
    let (cx, _) = center(&e, &b.id.0);
    assert!(
        cx < 60.0,
        "pushed to the left, away from the footprint center"
    );
}

#[test]
fn several_bases_in_the_way_leave_the_gap_from_all_of_them() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("B", "base", None, (560.0, 100.0, 416.0, 400.0)),
    ]);
    let b = create_base_at(&mut e, 538.0, 300.0);
    for other in ["A", "B"] {
        assert!(
            polygon_gap(&poly_of(get(&e, other)), &poly_of(&b)) >= PADDING,
            "too close to {other}"
        );
    }
}

#[test]
fn when_pushing_cannot_settle_the_base_goes_to_the_right_of_everything() {
    // Between two Bases that are too close for a third: pushing away from one pushes into the
    // other, so after the rounds the fallback puts the Base to the right of the union.
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("B", "base", None, (560.0, 100.0, 416.0, 400.0)),
    ]);
    let b = create_base_at(&mut e, 538.0, 300.0);
    // Union right extreme 976, plus the padding, plus half the width.
    assert_eq!(center(&e, &b.id.0), (976.0 + PADDING + 208.0, 300.0));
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

    #[test]
    fn a_group_of_one_base_gets_exactly_the_place_the_single_base_got() {
        // Values recorded from `place` before it took a group, for a Base 200 by 200 beside an
        // obstacle of the same size at the origin.
        let obstacles = [obstacle(0.0, 0.0, 200.0, 200.0)];
        let one = |click: Pt| place(click, |c| vec![base_at(c)], &obstacles);
        assert_eq!(one(pt(300.0, 100.0)), pt(316.0, 100.0));
        assert_eq!(one(pt(100.0, 100.0)), pt(316.0, 100.0));
        assert_eq!(
            one(pt(50.0, 120.0)),
            pt(-100.5002686131825, 180.200107445273)
        );
        assert_eq!(one(pt(900.0, 900.0)), pt(900.0, 900.0));
    }

    #[test]
    fn a_group_in_free_space_stays_where_it_is_put() {
        let obstacles = [obstacle(0.0, 0.0, 200.0, 200.0)];
        let at = place(pt(900.0, 900.0), base_with_wide_member, &obstacles);
        assert_eq!(at, pt(900.0, 900.0));
    }

    #[test]
    fn a_base_and_its_members_are_pushed_clear_as_one_rigid_body() {
        let o = obstacle(0.0, 0.0, 200.0, 200.0);
        let at = place(
            pt(150.0, 100.0),
            base_with_wide_member,
            std::slice::from_ref(&o),
        );
        let group = base_with_wide_member(at);
        let gap = gaps(&group, &o).into_iter().fold(f64::INFINITY, f64::min);
        assert!(
            (PADDING..PADDING + 0.05).contains(&gap),
            "the gap is the padding, got {gap}"
        );
        // Pushed along the line from the middle of the obstacle to the click: straight right.
        assert_eq!(at.y, 100.0);
        assert!(at.x > 150.0);
        // The member, not the Base, is what stops the push: the Base alone would have come closer.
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
    fn a_group_that_cannot_settle_goes_to_the_right_of_everything() {
        // Two obstacles too close for the group between them, as in the single Base case.
        let a = obstacle(100.0, 100.0, 416.0, 400.0);
        let b = obstacle(560.0, 100.0, 416.0, 400.0);
        let at = place(pt(538.0, 300.0), base_with_wide_member, &[a, b]);
        // The union of the obstacles ends at 976, then the padding, then half the width of the box
        // of the group (the member is 280 wide).
        assert_eq!(at, pt(976.0 + PADDING + 140.0, 300.0));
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

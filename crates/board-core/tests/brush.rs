//! `board-interaction` / Selecting with a rectangle and with a lasso: the region test. A region is
//! a polygon (a rectangle is one of four points); a Base is touched by its outline and any other
//! shape by its surface, so that one function serves both brushes.

use board_core::brush::{MAX_POINTS, Path, Region};
use board_core::geometry::{BoxSpec, ellipse_polygon, pt, rect_polygon};

const BASE: BoxSpec = BoxSpec {
    x: 100.0,
    y: 100.0,
    w: 200.0,
    h: 200.0,
    rotation: 0.0,
};

fn bar(x: f64, y: f64, w: f64, h: f64) -> Vec<board_core::Pt> {
    rect_polygon(&BoxSpec {
        x,
        y,
        w,
        h,
        rotation: 0.0,
    })
}

fn region(points: &[(f64, f64)]) -> Region {
    Region::new(points.iter().map(|&(x, y)| pt(x, y)).collect())
}

// ------------------------------------------------------------------ the winding rule

#[test]
fn a_loop_drawn_twice_still_counts_as_inside() {
    let twice = region(&[
        (0.0, 0.0),
        (100.0, 0.0),
        (100.0, 100.0),
        (0.0, 100.0),
        (0.0, 0.0),
        (100.0, 0.0),
        (100.0, 100.0),
        (0.0, 100.0),
    ]);
    assert!(twice.contains(pt(50.0, 50.0)));
    assert!(!twice.contains(pt(150.0, 50.0)));
}

#[test]
fn a_figure_of_eight_holds_both_of_its_lobes() {
    // A bow tie: the two triangles turn in opposite directions, so their winding numbers are +1
    // and -1. Both are inside under the non-zero rule.
    let eight = region(&[(0.0, 0.0), (100.0, 0.0), (0.0, 100.0), (100.0, 100.0)]);
    assert!(eight.contains(pt(50.0, 10.0)));
    assert!(eight.contains(pt(50.0, 90.0)));
    assert!(!eight.contains(pt(5.0, 50.0)));
    assert!(!eight.contains(pt(95.0, 50.0)));
}

#[test]
fn the_middle_of_a_five_pointed_star_is_inside() {
    // Winding number 2 at the center: an even-odd rule would call it outside.
    let star = region(&[
        (100.0, 0.0),
        (162.0, 190.0),
        (0.0, 73.0),
        (200.0, 73.0),
        (38.0, 190.0),
    ]);
    assert!(star.contains(pt(100.0, 100.0)));
}

#[test]
fn a_rectangle_is_a_region_of_four_points_whatever_the_drag_direction() {
    for (a, b) in [
        (pt(10.0, 10.0), pt(110.0, 70.0)),
        (pt(110.0, 70.0), pt(10.0, 10.0)),
        (pt(110.0, 10.0), pt(10.0, 70.0)),
        (pt(10.0, 70.0), pt(110.0, 10.0)),
    ] {
        let r = Region::rect(a, b);
        assert!(r.contains(pt(60.0, 40.0)), "{a:?} {b:?}");
        assert!(!r.contains(pt(120.0, 40.0)), "{a:?} {b:?}");
        assert!(!r.contains(pt(60.0, 80.0)), "{a:?} {b:?}");
    }
}

// ------------------------------------------------------------------ a Base is touched by its outline

#[test]
fn a_region_that_crosses_the_outline_of_a_base_touches_it() {
    let base = ellipse_polygon(&BASE);
    let crossing = Region::rect(pt(250.0, 150.0), pt(400.0, 250.0));
    assert!(crossing.touches_outline(&base));
}

#[test]
fn a_region_that_contains_a_base_touches_it() {
    let base = ellipse_polygon(&BASE);
    let wrapping = Region::rect(pt(50.0, 50.0), pt(350.0, 350.0));
    assert!(wrapping.touches_outline(&base));
}

#[test]
fn a_region_wholly_inside_a_base_does_not_touch_it() {
    let base = ellipse_polygon(&BASE);
    let inside = Region::rect(pt(150.0, 150.0), pt(250.0, 250.0));
    assert!(!inside.touches_outline(&base));
    // The inside of a Base stays reachable for what it holds.
    let thin = region(&[
        (190.0, 120.0),
        (210.0, 120.0),
        (210.0, 280.0),
        (190.0, 280.0),
    ]);
    assert!(!thin.touches_outline(&base));
}

#[test]
fn a_region_far_from_a_base_does_not_touch_it() {
    let base = ellipse_polygon(&BASE);
    assert!(!Region::rect(pt(500.0, 500.0), pt(600.0, 600.0)).touches_outline(&base));
}

#[test]
fn the_corner_of_the_box_of_a_base_is_not_the_base() {
    // The ellipse leaves the corners of its box empty.
    let base = ellipse_polygon(&BASE);
    assert!(!Region::rect(pt(95.0, 95.0), pt(120.0, 120.0)).touches_outline(&base));
}

// ------------------------------------------------------------------ any other shape: its surface

#[test]
fn a_region_that_overlaps_part_of_a_shape_touches_it() {
    let shape = bar(100.0, 100.0, 100.0, 50.0);
    assert!(Region::rect(pt(150.0, 120.0), pt(300.0, 300.0)).touches_surface(&shape));
}

#[test]
fn a_region_inside_a_shape_touches_it() {
    let shape = bar(100.0, 100.0, 100.0, 50.0);
    assert!(Region::rect(pt(120.0, 110.0), pt(130.0, 120.0)).touches_surface(&shape));
}

#[test]
fn a_region_that_contains_a_shape_touches_it() {
    let shape = bar(100.0, 100.0, 100.0, 50.0);
    assert!(Region::rect(pt(0.0, 0.0), pt(400.0, 400.0)).touches_surface(&shape));
}

#[test]
fn a_thin_region_that_crosses_a_shape_with_no_vertex_inside_either_touches_it() {
    // Neither polygon has a vertex inside the other: only the edges cross.
    let shape = bar(100.0, 100.0, 100.0, 50.0);
    let across = region(&[(140.0, 0.0), (160.0, 0.0), (160.0, 400.0), (140.0, 400.0)]);
    assert!(across.touches_surface(&shape));
}

#[test]
fn a_region_beside_a_shape_does_not_touch_it() {
    let shape = bar(100.0, 100.0, 100.0, 50.0);
    assert!(!Region::rect(pt(210.0, 100.0), pt(300.0, 150.0)).touches_surface(&shape));
    assert!(!Region::rect(pt(100.0, 160.0), pt(200.0, 300.0)).touches_surface(&shape));
}

#[test]
fn a_rotated_shape_is_touched_by_its_own_outline_and_not_by_its_box() {
    // A square turned by 45 degrees about its origin: a diamond whose box has empty corners.
    let diamond = rect_polygon(&BoxSpec {
        x: 200.0,
        y: 100.0,
        w: 100.0,
        h: 100.0,
        rotation: std::f64::consts::FRAC_PI_4,
    });
    // Its corners are at (200, 100), (129.3, 170.7), (200, 241.4) and (270.7, 170.7). A region at
    // the top left corner of its box misses it.
    assert!(!Region::rect(pt(129.0, 100.0), pt(145.0, 115.0)).touches_surface(&diamond));
    assert!(Region::rect(pt(190.0, 160.0), pt(210.0, 180.0)).touches_surface(&diamond));
}

#[test]
fn an_l_shaped_region_that_holds_the_box_of_a_shape_without_touching_it_does_not_touch_it() {
    let l = region(&[
        (0.0, 0.0),
        (100.0, 0.0),
        (100.0, 40.0),
        (40.0, 40.0),
        (40.0, 100.0),
        (0.0, 100.0),
    ]);
    // Inside the box of the region, in the notch of the L.
    let shape = bar(60.0, 60.0, 30.0, 30.0);
    assert!(!l.touches_surface(&shape));
    let base = ellipse_polygon(&BoxSpec {
        x: 55.0,
        y: 55.0,
        w: 40.0,
        h: 40.0,
        rotation: 0.0,
    });
    assert!(!l.touches_outline(&base));
    // The same shape moved onto the arm of the L is touched.
    assert!(l.touches_surface(&bar(10.0, 10.0, 20.0, 20.0)));
}

// ------------------------------------------------------------------ the path of a lasso

#[test]
fn the_path_keeps_a_point_only_after_the_pointer_moved_far_enough() {
    let mut path = Path::start(pt(0.0, 0.0));
    for x in 1..=10 {
        path.push(pt(f64::from(x) * 0.5, 0.0), 2.0);
    }
    // 5 units travelled, a point at least every 2 units: the start and two more.
    let kept = path.points();
    assert_eq!(kept.first(), Some(&pt(0.0, 0.0)));
    assert!(kept.len() <= 4, "{kept:?}");
    for pair in kept.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        assert!(((a.x - b.x).powi(2) + (a.y - b.y).powi(2)).sqrt() >= 2.0 - 1e-9);
    }
}

#[test]
fn the_region_always_ends_at_the_pointer_even_when_its_point_was_thinned() {
    let mut path = Path::start(pt(0.0, 0.0));
    path.push(pt(100.0, 0.0), 2.0);
    path.push(pt(100.0, 100.0), 2.0);
    path.push(pt(100.5, 100.5), 2.0);
    let r = path.region();
    let last = *r.points().last().expect("a point");
    assert_eq!(last, pt(100.5, 100.5));
}

#[test]
fn the_path_is_capped_and_keeps_its_start_and_its_end() {
    let mut path = Path::start(pt(0.0, 0.0));
    for i in 1..=5_000 {
        let a = f64::from(i) * 0.1_f64;
        path.push(pt(a.cos() * 1000.0, a.sin() * 1000.0), 2.0);
    }
    assert!(path.points().len() <= MAX_POINTS, "{}", path.points().len());
    assert_eq!(path.points().first(), Some(&pt(0.0, 0.0)));
    let tip = path.region();
    let a = 5_000.0_f64 * 0.1;
    assert_eq!(
        tip.points().last(),
        Some(&pt(a.cos() * 1000.0, a.sin() * 1000.0))
    );
}

#[test]
fn a_rectangle_region_exposes_its_four_corners() {
    let r = Region::rect(pt(10.0, 20.0), pt(30.0, 60.0));
    assert_eq!(r.points().len(), 4);
}

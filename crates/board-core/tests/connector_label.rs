//! Spec `connectors`, "The label of a connector sits on its line", and `text-box`, "Dragging the
//! label of a connector slides it along its line" (change `connector-label`, design D3 to D6):
//! the point at a fraction of a route, the fraction of the nearest point, the field of a label in
//! the editor, its opening, its emptying and its slide.

mod common;

use board_core::Route;
use board_core::connectors::{fraction_of, point_at};
use board_core::geometry::{Pt, pt};

fn close(a: f64, b: f64, tolerance: f64) -> bool {
    (a - b).abs() <= tolerance
}

fn assert_point(p: Pt, x: f64, y: f64, tolerance: f64) {
    assert!(
        close(p.x, x, tolerance) && close(p.y, y, tolerance),
        "{p:?} is not ({x}, {y})"
    );
}

/// The curve from the right anchor of A at (100, 100) to the left anchor of B at (400, 200), both
/// 160 by 100: from (260, 150) to (400, 250), its control points at the pull, half of the
/// distance between the ends, along the outward directions of the anchors (connector-style D3).
fn the_curve() -> Vec<[f64; 2]> {
    let pull = (140.0_f64.hypot(100.0) / 2.0).clamp(20.0, 200.0);
    vec![
        [260.0, 150.0],
        [260.0 + pull, 150.0],
        [400.0 - pull, 250.0],
        [400.0, 250.0],
    ]
}

// ------------------------------------------------------------------ the geometry (design D3)

/// The label of a connector sits on its line › The label is in the middle of the line by default.
#[test]
fn the_label_is_in_the_middle_of_the_line_by_default() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_point(point_at(Route::Elbow, &route, 0.5), 330.0, 150.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a right angle route during a
/// drag.
#[test]
fn the_label_follows_a_right_angle_route() {
    let route = [
        [260.0, 150.0],
        [330.0, 150.0],
        [330.0, 250.0],
        [400.0, 250.0],
    ];
    assert_point(point_at(Route::Elbow, &route, 0.5), 330.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a straight route.
#[test]
fn the_label_follows_a_straight_route() {
    let route = [[260.0, 150.0], [400.0, 250.0]];
    assert_point(point_at(Route::Straight, &route, 0.5), 330.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a curve route.
#[test]
fn the_label_follows_a_curve_route() {
    assert_point(point_at(Route::Curve, &the_curve(), 0.5), 330.0, 200.0, 0.5);
    // Not the middle of the control polygon: a quarter lies on the curve, away from the chord.
    let quarter = point_at(Route::Curve, &the_curve(), 0.25);
    assert!(quarter.y < 200.0 && quarter.x > 260.0, "{quarter:?}");
}

/// The label of a connector sits on its line › The label keeps its fraction when the path
/// changes.
#[test]
fn the_label_keeps_its_fraction_when_the_path_changes() {
    let route = [[260.0, 150.0], [400.0, 350.0]];
    assert_point(point_at(Route::Straight, &route, 0.25), 295.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label stays horizontal on a slanted line.
#[test]
fn the_label_stays_horizontal_on_a_slanted_line() {
    let route = [[100.0, 100.0], [300.0, 300.0]];
    assert_point(point_at(Route::Straight, &route, 0.5), 200.0, 200.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › The label slides around a
/// corner: the fraction of the nearest point.
#[test]
fn the_label_slides_around_a_corner() {
    let route = [[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]];
    let t = fraction_of(Route::Elbow, &route, pt(500.0, 255.0));
    assert!(close(t, 345.0 / 490.0, 1e-9), "{t}");
    assert_point(point_at(Route::Elbow, &route, t), 500.0, 255.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › The label stops at the end of
/// the line.
#[test]
fn the_label_stops_at_the_end_of_the_line() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_eq!(fraction_of(Route::Elbow, &route, pt(530.0, 150.0)), 1.0);
    assert_eq!(fraction_of(Route::Elbow, &route, pt(100.0, 150.0)), 0.0);
    // A fraction outside [0, 1] is clamped.
    assert_point(point_at(Route::Elbow, &route, 7.0), 400.0, 150.0, 1e-9);
    assert_point(point_at(Route::Elbow, &route, -1.0), 260.0, 150.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › A drag across the line keeps the
/// label on it.
#[test]
fn a_point_across_the_line_gives_its_foot() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_eq!(fraction_of(Route::Elbow, &route, pt(330.0, 70.0)), 0.5);
}

/// Dragging the label of a connector slides it along its line: when two points of the route are
/// as near, the one nearer to the start wins.
#[test]
fn the_start_wins_a_tie() {
    let route = [[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]];
    let t = fraction_of(Route::Elbow, &route, pt(50.0, 50.0));
    assert!(close(t, 50.0 / 300.0, 1e-12), "{t}");
}

/// The label of a connector sits on its line: a route of no length places the field on its point.
#[test]
fn a_route_of_no_length_gives_its_point() {
    let route = [[120.0, 80.0], [120.0, 80.0]];
    assert_point(point_at(Route::Straight, &route, 0.75), 120.0, 80.0, 0.0);
    let t = fraction_of(Route::Straight, &route, pt(300.0, 300.0));
    assert!((0.0..=1.0).contains(&t), "{t}");
    assert_point(point_at(Route::Straight, &route, t), 120.0, 80.0, 0.0);
    assert_point(point_at(Route::Straight, &[[5.0, 6.0]], 0.5), 5.0, 6.0, 0.0);
}

/// The geometry is deterministic (the replay compares bits).
#[test]
fn the_geometry_is_the_same_each_time() {
    let curve = the_curve();
    let a = point_at(Route::Curve, &curve, 0.3);
    let b = point_at(Route::Curve, &curve, 0.3);
    assert_eq!(
        (a.x.to_bits(), a.y.to_bits()),
        (b.x.to_bits(), b.y.to_bits())
    );
    let p = pt(371.25, 180.5);
    assert_eq!(
        fraction_of(Route::Curve, &curve, p).to_bits(),
        fraction_of(Route::Curve, &curve, p).to_bits()
    );
}

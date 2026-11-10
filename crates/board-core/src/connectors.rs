//! The geometry of a connector (spec `connectors`, connectors-model design D4 and D5): the anchors
//! of a shape and their outward directions, and the route of a connector from its two ends. Pure:
//! no document, no clock, no random source; the editor is the only caller.

use board_model::{Anchor, Primitive, Route};

use crate::geometry::{BoxSpec, Poly, Pt, polygon_bounds, pt};

/// The horizontal or vertical direction an end of a route leaves or reaches its anchor along.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Dir {
    Up,
    Right,
    Down,
    Left,
}

/// What the route needs of an end: its point and, for an attached end, the direction along which
/// the route leaves its anchor and the outline of its shape (the turned box).
#[derive(Debug, Clone, PartialEq)]
pub struct EndGeom {
    pub point: Pt,
    pub dir: Option<Dir>,
    pub outline: Option<Poly>,
}

/// The point of an anchor of a shape of `primitive` placed in the box `b` (turned by
/// `b.rotation` about its origin, as every shape is).
pub fn anchor_point(_primitive: Primitive, b: &BoxSpec, _anchor: Anchor) -> Pt {
    let poly = crate::geometry::rect_polygon(b);
    let bounds = polygon_bounds(&poly);
    pt(
        (bounds.min_x + bounds.max_x) / 2.0,
        (bounds.min_y + bounds.max_y) / 2.0,
    )
}

/// The axis direction along which a route leaves an anchor of a shape turned by `rotation`
/// radians.
pub fn anchor_direction(_rotation: f64, _anchor: Anchor) -> Dir {
    Dir::Right
}

/// The route of a connector from `start` to `end`, the points its line passes through.
pub fn route(start: &EndGeom, end: &EndGeom, _kind: Route) -> Vec<Pt> {
    vec![start.point, end.point]
}

#[cfg(test)]
mod tests {
    //! Spec `connectors`, "Each end of a connector is free or attached at an anchor", "The elbow
    //! route is orthogonal and meets in the middle" and "The straight route is one segment".

    use super::*;
    use crate::geometry::{point_in_convex, rect_polygon};
    use crate::rotation::{origin_about, radians};

    const ANCHORS: [Anchor; 4] = [Anchor::Top, Anchor::Right, Anchor::Bottom, Anchor::Left];

    /// A box of `w` by `h` at `(x, y)`, upright.
    fn upright(x: f64, y: f64, w: f64, h: f64) -> BoxSpec {
        BoxSpec {
            x,
            y,
            w,
            h,
            rotation: 0.0,
        }
    }

    /// The box of `w` by `h` that an upright box at `(x, y)` becomes when it is turned by `angle`
    /// degrees about its centre (what the rotation handle does).
    fn turned(x: f64, y: f64, w: f64, h: f64, angle: f64) -> BoxSpec {
        let origin = origin_about(pt(x + w / 2.0, y + h / 2.0), w, h, angle);
        BoxSpec {
            x: origin.x,
            y: origin.y,
            w,
            h,
            rotation: radians(angle),
        }
    }

    /// An end attached to `anchor` of a rectangle in the box `b`.
    fn attached(b: &BoxSpec, anchor: Anchor) -> EndGeom {
        EndGeom {
            point: anchor_point(Primitive::Rect, b, anchor),
            dir: Some(anchor_direction(b.rotation, anchor)),
            outline: Some(rect_polygon(b)),
        }
    }

    fn free(x: f64, y: f64) -> EndGeom {
        EndGeom {
            point: pt(x, y),
            dir: None,
            outline: None,
        }
    }

    fn close(a: Pt, b: Pt) -> bool {
        (a.x - b.x).abs() < 0.01 && (a.y - b.y).abs() < 0.01
    }

    fn assert_points(actual: &[Pt], expected: &[(f64, f64)]) {
        let expected: Vec<Pt> = expected.iter().map(|&(x, y)| pt(x, y)).collect();
        assert!(
            actual.len() == expected.len()
                && actual.iter().zip(&expected).all(|(a, e)| close(*a, *e)),
            "route {actual:?}, expected {expected:?}"
        );
    }

    fn elbow(a: &EndGeom, b: &EndGeom) -> Vec<Pt> {
        route(a, b, Route::Elbow)
    }

    const A: (f64, f64) = (100.0, 100.0);

    fn rect_a() -> BoxSpec {
        upright(A.0, A.1, 160.0, 100.0)
    }

    // ------------------------------------------------------------------ anchors

    #[test]
    fn the_anchors_are_the_middles_of_the_sides_of_the_box() {
        let b = rect_a();
        let points: Vec<Pt> = ANCHORS
            .iter()
            .map(|a| anchor_point(Primitive::Rect, &b, *a))
            .collect();
        assert_points(
            &points,
            &[
                (180.0, 100.0),
                (260.0, 150.0),
                (180.0, 200.0),
                (100.0, 150.0),
            ],
        );
        let dirs: Vec<Dir> = ANCHORS.iter().map(|a| anchor_direction(0.0, *a)).collect();
        assert_eq!(dirs, [Dir::Up, Dir::Right, Dir::Down, Dir::Left]);
    }

    #[test]
    fn the_anchors_turn_with_the_shape() {
        let b = turned(100.0, 100.0, 160.0, 100.0, 90.0);
        assert_points(
            &[
                anchor_point(Primitive::Rect, &b, Anchor::Top),
                anchor_point(Primitive::Rect, &b, Anchor::Right),
            ],
            &[(230.0, 150.0), (180.0, 230.0)],
        );
    }

    #[test]
    fn the_anchors_of_a_diamond_are_its_vertices() {
        let b = upright(100.0, 100.0, 140.0, 100.0);
        let points: Vec<Pt> = ANCHORS
            .iter()
            .map(|a| anchor_point(Primitive::Diamond, &b, *a))
            .collect();
        assert_points(
            &points,
            &[
                (170.0, 100.0),
                (240.0, 150.0),
                (170.0, 200.0),
                (100.0, 150.0),
            ],
        );
    }

    #[test]
    fn the_anchors_of_a_triangle_are_on_its_outline() {
        let b = upright(100.0, 100.0, 120.0, 104.0);
        let points: Vec<Pt> = [Anchor::Top, Anchor::Bottom, Anchor::Left, Anchor::Right]
            .iter()
            .map(|a| anchor_point(Primitive::Triangle, &b, *a))
            .collect();
        assert_points(
            &points,
            &[
                (160.0, 100.0),
                (160.0, 204.0),
                (130.0, 152.0),
                (190.0, 152.0),
            ],
        );
    }

    #[test]
    fn a_turned_anchor_leaves_along_the_nearest_axis() {
        assert_eq!(anchor_direction(radians(30.0), Anchor::Top), Dir::Up);
        // At 45 degrees both axes are as near: the horizontal one wins.
        assert_eq!(anchor_direction(radians(45.0), Anchor::Top), Dir::Right);
        assert_eq!(anchor_direction(radians(90.0), Anchor::Top), Dir::Right);
        assert_eq!(anchor_direction(radians(90.0), Anchor::Left), Dir::Up);
        assert_eq!(anchor_direction(radians(180.0), Anchor::Right), Dir::Left);
        assert_eq!(anchor_direction(radians(300.0), Anchor::Bottom), Dir::Right);
    }

    // ------------------------------------------------------------------ routes

    #[test]
    fn two_aligned_facing_anchors_give_one_segment() {
        let b = upright(400.0, 100.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Left),
        );
        assert_points(&r, &[(260.0, 150.0), (400.0, 150.0)]);
    }

    #[test]
    fn two_facing_anchors_give_a_z_that_turns_in_the_middle() {
        let b = upright(400.0, 300.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Left),
        );
        assert_points(
            &r,
            &[
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 350.0),
                (400.0, 350.0),
            ],
        );
    }

    #[test]
    fn a_bottom_anchor_and_a_top_anchor_give_a_vertical_z() {
        let b = upright(400.0, 300.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Bottom),
            &attached(&b, Anchor::Top),
        );
        assert_points(
            &r,
            &[
                (180.0, 200.0),
                (180.0, 250.0),
                (480.0, 250.0),
                (480.0, 300.0),
            ],
        );
    }

    #[test]
    fn two_perpendicular_anchors_give_an_l() {
        let b = upright(400.0, 300.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Top),
        );
        assert_points(&r, &[(260.0, 150.0), (480.0, 150.0), (480.0, 300.0)]);
    }

    #[test]
    fn two_anchors_on_the_same_side_give_a_u() {
        let b = upright(400.0, 300.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Right),
        );
        assert_points(
            &r,
            &[
                (260.0, 150.0),
                (580.0, 150.0),
                (580.0, 350.0),
                (560.0, 350.0),
            ],
        );
    }

    #[test]
    fn two_anchors_turned_away_from_each_other_give_an_s() {
        let a = upright(400.0, 100.0, 160.0, 100.0);
        let b = upright(100.0, 300.0, 160.0, 100.0);
        let r = elbow(&attached(&a, Anchor::Right), &attached(&b, Anchor::Left));
        assert_points(
            &r,
            &[
                (560.0, 150.0),
                (580.0, 150.0),
                (580.0, 250.0),
                (80.0, 250.0),
                (80.0, 350.0),
                (100.0, 350.0),
            ],
        );
    }

    #[test]
    fn two_free_ends_give_an_l() {
        let r = elbow(&free(300.0, 300.0), &free(500.0, 400.0));
        assert_points(&r, &[(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]);
    }

    #[test]
    fn an_attached_end_and_a_free_end() {
        let r = elbow(&attached(&rect_a(), Anchor::Right), &free(400.0, 350.0));
        assert_points(&r, &[(260.0, 150.0), (400.0, 150.0), (400.0, 350.0)]);
    }

    #[test]
    fn a_straight_connector_is_one_segment() {
        let b = upright(400.0, 300.0, 160.0, 100.0);
        let r = route(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Left),
            Route::Straight,
        );
        assert_points(&r, &[(260.0, 150.0), (400.0, 350.0)]);
    }

    #[test]
    fn the_route_makes_no_detour_around_another_shape() {
        // The Crew bar that lies across the line is no input of the route: there is none to avoid.
        let b = upright(500.0, 100.0, 160.0, 100.0);
        let r = elbow(
            &attached(&rect_a(), Anchor::Right),
            &attached(&b, Anchor::Left),
        );
        assert_points(&r, &[(260.0, 150.0), (500.0, 150.0)]);
    }

    #[test]
    fn overlapping_shapes_still_give_an_orthogonal_route() {
        let b = upright(180.0, 150.0, 160.0, 100.0);
        let start = attached(&rect_a(), Anchor::Right);
        let end = attached(&b, Anchor::Left);
        let r = elbow(&start, &end);
        assert_orthogonal(&r);
        assert_leaves(&r, start.point, Dir::Right);
        assert_reaches(&r, end.point, Dir::Left);
        assert_eq!(r, elbow(&start, &end));
    }

    #[test]
    fn a_turned_shape_is_left_along_the_nearest_axis() {
        let a = turned(100.0, 100.0, 160.0, 100.0, 30.0);
        let start = attached(&a, Anchor::Top);
        let r = elbow(&start, &free(600.0, 100.0));
        assert_orthogonal(&r);
        assert_leaves(&r, start.point, Dir::Up);
    }

    /// Every pair of sides gives a route that keeps the rules: sixteen pairs of anchors, eight
    /// placements of the second rectangle around the first, upright, turned by 30 and by 90.
    #[test]
    fn every_pair_of_sides_gives_a_route_that_keeps_the_rules() {
        let (w, h) = (160.0, 100.0);
        for angle in [0.0, 30.0, 90.0] {
            for (dx, dy) in [
                (0.0, -1.0),
                (0.0, 1.0),
                (-1.0, 0.0),
                (1.0, 0.0),
                (-1.0, -1.0),
                (1.0, -1.0),
                (-1.0, 1.0),
                (1.0, 1.0),
            ] {
                let a = turned(400.0, 400.0, w, h, angle);
                let b = turned(
                    400.0 + dx * (w + 150.0),
                    400.0 + dy * (h + 150.0),
                    w,
                    h,
                    angle,
                );
                for from in ANCHORS {
                    for to in ANCHORS {
                        let start = attached(&a, from);
                        let end = attached(&b, to);
                        let r = elbow(&start, &end);
                        let case = format!("{angle} ({dx}, {dy}) {from:?} -> {to:?}: {r:?}");
                        assert_orthogonal_case(&r, &case);
                        assert!(close(r[0], start.point), "{case}");
                        assert!(close(r[r.len() - 1], end.point), "{case}");
                        assert_eq!(
                            direction(r[0], r[1]),
                            start.dir,
                            "leaves along its direction: {case}"
                        );
                        assert_eq!(
                            direction(r[r.len() - 1], r[r.len() - 2]),
                            end.dir,
                            "reaches along its direction: {case}"
                        );
                        for pair in r.windows(3) {
                            let (d1, d2) =
                                (direction(pair[0], pair[1]), direction(pair[1], pair[2]));
                            assert_ne!(d1, d2, "no collinear middle point: {case}");
                            assert_ne!(d1.map(opposite), d2, "no reversal: {case}");
                        }
                        for pair in r.windows(2) {
                            assert!(!close(pair[0], pair[1]), "no repeated point: {case}");
                            for outline in [&start.outline, &end.outline].into_iter().flatten() {
                                assert!(
                                    !crosses_inside(pair[0], pair[1], outline),
                                    "crosses an outline: {case}"
                                );
                            }
                        }
                        assert_eq!(r, elbow(&start, &end), "the same twice: {case}");
                    }
                }
            }
        }
    }

    // ------------------------------------------------------------------ checks

    fn opposite(d: Dir) -> Dir {
        match d {
            Dir::Up => Dir::Down,
            Dir::Down => Dir::Up,
            Dir::Left => Dir::Right,
            Dir::Right => Dir::Left,
        }
    }

    /// The axis direction from `a` to `b`, `None` when the segment is not horizontal or vertical.
    fn direction(a: Pt, b: Pt) -> Option<Dir> {
        let (dx, dy) = (b.x - a.x, b.y - a.y);
        if dy.abs() < 1e-6 && dx.abs() > 1e-6 {
            Some(if dx > 0.0 { Dir::Right } else { Dir::Left })
        } else if dx.abs() < 1e-6 && dy.abs() > 1e-6 {
            Some(if dy > 0.0 { Dir::Down } else { Dir::Up })
        } else {
            None
        }
    }

    fn assert_orthogonal(r: &[Pt]) {
        assert_orthogonal_case(r, "");
    }

    fn assert_orthogonal_case(r: &[Pt], case: &str) {
        assert!(r.len() >= 2, "{case}");
        for pair in r.windows(2) {
            assert!(
                direction(pair[0], pair[1]).is_some(),
                "a segment that is not horizontal or vertical: {pair:?} {case}"
            );
        }
    }

    fn assert_leaves(r: &[Pt], at: Pt, dir: Dir) {
        assert!(close(r[0], at), "{r:?}");
        assert_eq!(direction(r[0], r[1]), Some(dir), "{r:?}");
    }

    fn assert_reaches(r: &[Pt], at: Pt, outward: Dir) {
        assert!(close(r[r.len() - 1], at), "{r:?}");
        assert_eq!(
            direction(r[r.len() - 1], r[r.len() - 2]),
            Some(outward),
            "{r:?}"
        );
    }

    /// True when the segment passes through the strict inside of the convex outline: a point
    /// sampled along it lies inside and away from the outline.
    fn crosses_inside(a: Pt, b: Pt, outline: &[Pt]) -> bool {
        (1..200).any(|i| {
            let t = f64::from(i) / 200.0;
            let p = pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
            point_in_convex(p, outline) && crate::geometry::distance_to_outline(p, outline) > 0.5
        })
    }
}

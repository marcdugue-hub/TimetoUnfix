//! Pure geometry for the Base non-overlap rule (B1 and B2 in `docs/business_needs/unfix/17-regles-implicites.md`).
//!
//! Shapes are reduced to convex polygons; an ellipse is a polygon fine enough that the error is
//! far below a pixel. Ported from the first spike (commit `f4af3ae`, `src/spike/geometry.ts`).

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Pt {
    pub x: f64,
    pub y: f64,
}

pub const fn pt(x: f64, y: f64) -> Pt {
    Pt { x, y }
}

/// A convex polygon, vertices in order.
pub type Poly = Vec<Pt>;

/// Axis-aligned bounds.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Bounds {
    pub min_x: f64,
    pub min_y: f64,
    pub max_x: f64,
    pub max_y: f64,
}

/// A box placed like a shape: `(x, y)` is the origin and rotation is about it.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct BoxSpec {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub rotation: f64,
}

/// Penetration below this depth counts as touching, not overlapping.
pub const EPSILON: f64 = 1e-6;
/// The clamp stops where penetration is at most this, a quarter of the tolerance.
pub const CLAMP_TOLERANCE: f64 = EPSILON / 4.0;
/// Segments of an ellipse polygon: under 0.1 px of error at 300 px.
pub const ELLIPSE_SEGMENTS: usize = 96;

fn place(local: &[Pt], b: &BoxSpec) -> Poly {
    let cos = libm::cos(b.rotation);
    let sin = libm::sin(b.rotation);
    local
        .iter()
        .map(|p| pt(b.x + p.x * cos - p.y * sin, b.y + p.x * sin + p.y * cos))
        .collect()
}

pub fn rect_polygon(b: &BoxSpec) -> Poly {
    place(&[pt(0.0, 0.0), pt(b.w, 0.0), pt(b.w, b.h), pt(0.0, b.h)], b)
}

pub fn ellipse_polygon(b: &BoxSpec) -> Poly {
    oval_polygon(b, b.w / 2.0, b.h / 2.0)
}

/// A circle centered in the box, with the given fraction of the smaller side as its diameter.
pub fn circle_polygon(b: &BoxSpec, share: f64) -> Poly {
    let radius = b.w.min(b.h) * share / 2.0;
    oval_polygon(b, radius, radius)
}

fn oval_polygon(b: &BoxSpec, rx: f64, ry: f64) -> Poly {
    let local: Vec<Pt> = (0..ELLIPSE_SEGMENTS)
        .map(|i| {
            let a = (i as f64 / ELLIPSE_SEGMENTS as f64) * std::f64::consts::TAU;
            pt(b.w / 2.0 + rx * libm::cos(a), b.h / 2.0 + ry * libm::sin(a))
        })
        .collect();
    place(&local, b)
}

/// The diamond of a box: its four vertices are the middles of the sides (shapes-core, design D2).
pub fn diamond_polygon(b: &BoxSpec) -> Poly {
    let (w, h) = (b.w, b.h);
    place(
        &[
            pt(w / 2.0, 0.0),
            pt(w, h / 2.0),
            pt(w / 2.0, h),
            pt(0.0, h / 2.0),
        ],
        b,
    )
}

/// The isosceles triangle of a box: its apex at the middle of the top side, its base along the
/// bottom side (shapes-core, design D2).
pub fn triangle_polygon(b: &BoxSpec) -> Poly {
    place(&[pt(b.w / 2.0, 0.0), pt(b.w, b.h), pt(0.0, b.h)], b)
}

pub fn polygon_bounds(p: &[Pt]) -> Bounds {
    let mut b = Bounds {
        min_x: f64::INFINITY,
        min_y: f64::INFINITY,
        max_x: f64::NEG_INFINITY,
        max_y: f64::NEG_INFINITY,
    };
    for q in p {
        b.min_x = b.min_x.min(q.x);
        b.min_y = b.min_y.min(q.y);
        b.max_x = b.max_x.max(q.x);
        b.max_y = b.max_y.max(q.y);
    }
    b
}

fn union(a: Bounds, b: Bounds) -> Bounds {
    Bounds {
        min_x: a.min_x.min(b.min_x),
        min_y: a.min_y.min(b.min_y),
        max_x: a.max_x.max(b.max_x),
        max_y: a.max_y.max(b.max_y),
    }
}

fn meet(a: &Bounds, b: &Bounds) -> bool {
    a.min_x < b.max_x && b.min_x < a.max_x && a.min_y < b.max_y && b.min_y < a.max_y
}

pub fn translate(p: &[Pt], dx: f64, dy: f64) -> Poly {
    p.iter().map(|q| pt(q.x + dx, q.y + dy)).collect()
}

fn project(poly: &[Pt], ax: f64, ay: f64) -> (f64, f64) {
    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    for p in poly {
        let d = p.x * ax + p.y * ay;
        min = min.min(d);
        max = max.max(d);
    }
    (min, max)
}

/// Separating axis test for two convex polygons. Touching is not overlapping.
pub fn polygons_overlap(a: &[Pt], b: &[Pt], tolerance: f64) -> bool {
    // Cheap rejection on bounding boxes before the full test.
    let ba = polygon_bounds(a);
    let bb = polygon_bounds(b);
    if ba.max_x.min(bb.max_x) - ba.min_x.max(bb.min_x) <= tolerance
        || ba.max_y.min(bb.max_y) - ba.min_y.max(bb.min_y) <= tolerance
    {
        return false;
    }
    for poly in [a, b] {
        for i in 0..poly.len() {
            let p = poly[i];
            let q = poly[(i + 1) % poly.len()];
            let len = libm::sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y));
            if len == 0.0 {
                continue;
            }
            let ax = (q.y - p.y) / len;
            let ay = -(q.x - p.x) / len;
            let (a_min, a_max) = project(a, ax, ay);
            let (b_min, b_max) = project(b, ax, ay);
            if a_max.min(b_max) - a_min.max(b_min) <= tolerance {
                return false;
            }
        }
    }
    true
}

pub(crate) fn segment_distance(p: Pt, a: Pt, b: Pt) -> f64 {
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    let len2 = dx * dx + dy * dy;
    let t = if len2 == 0.0 {
        0.0
    } else {
        (((p.x - a.x) * dx + (p.y - a.y) * dy) / len2).clamp(0.0, 1.0)
    };
    let (cx, cy) = (a.x + t * dx, a.y + t * dy);
    libm::sqrt((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy))
}

/// Smallest distance from a point to the outline of a polygon.
pub fn distance_to_outline(p: Pt, poly: &[Pt]) -> f64 {
    (0..poly.len())
        .map(|i| segment_distance(p, poly[i], poly[(i + 1) % poly.len()]))
        .fold(f64::INFINITY, f64::min)
}

/// True when the point is inside the polygon or on its outline.
pub fn point_in_convex(p: Pt, poly: &[Pt]) -> bool {
    let mut sign = 0.0_f64;
    for i in 0..poly.len() {
        let a = poly[i];
        let b = poly[(i + 1) % poly.len()];
        let cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
        if cross != 0.0 {
            if sign == 0.0 {
                sign = cross.signum();
            } else if sign != cross.signum() {
                return false;
            }
        }
    }
    true
}

/// The smallest distance between two convex polygons: 0 when they touch or overlap. For
/// separated convex polygons it is attained between a vertex of one and an edge of the other.
pub fn polygon_gap(a: &[Pt], b: &[Pt]) -> f64 {
    if polygons_overlap(a, b, EPSILON) {
        return 0.0;
    }
    let from_a = a.iter().map(|&p| distance_to_outline(p, b));
    let from_b = b.iter().map(|&p| distance_to_outline(p, a));
    from_a.chain(from_b).fold(f64::INFINITY, f64::min)
}

/// One polygon taking part in a translation: the Base it belongs to (`owner`), and whether the
/// gesture moves it.
#[derive(Debug, Clone)]
pub struct Part {
    pub owner: usize,
    pub moving: bool,
    pub poly: Poly,
}

const SAMPLES: usize = 64;
/// Upper bound on bisection steps.
const BISECTIONS: usize = 40;
/// The bisection stops when the offset interval left is shorter than this (document units), well
/// below the contact tolerance: more steps would not change what the user sees.
const BISECT_TOLERANCE: f64 = 1e-7;

/// Clamp of a translation of the moving parts against the fixed ones (rigid body, no sliding).
///
/// Only a moving part against a fixed part of another owner can start to overlap: two moving
/// parts keep their mutual position, and parts of one Base never constrain each other. A pair of
/// owners whose footprints already overlap when the gesture starts never constrains it, so the
/// user can always move overlapping Bases apart.
#[derive(Debug)]
pub struct TranslateClamp {
    parts: Vec<Part>,
    bounds: Vec<Bounds>,
    /// Candidate pairs `(moving index, fixed index)`.
    pairs: Vec<(usize, usize)>,
}

impl TranslateClamp {
    pub fn new(parts: Vec<Part>) -> Self {
        let bounds: Vec<Bounds> = parts.iter().map(|p| polygon_bounds(&p.poly)).collect();
        let mut owners: Vec<usize> = parts.iter().map(|p| p.owner).collect();
        owners.sort_unstable();
        owners.dedup();
        let footprint_overlap = |p: usize, q: usize| -> bool {
            parts
                .iter()
                .enumerate()
                .filter(|(_, a)| a.owner == p)
                .any(|(i, a)| {
                    parts
                        .iter()
                        .enumerate()
                        .filter(|(_, b)| b.owner == q)
                        .any(|(j, b)| {
                            meet(&bounds[i], &bounds[j])
                                && polygons_overlap(&a.poly, &b.poly, EPSILON)
                        })
                })
        };
        // Whether two Bases' footprints overlap at the start is asked once per pair of owners.
        let mut overlapping: BTreeMap<(usize, usize), bool> = BTreeMap::new();
        let mut pairs = Vec::new();
        for (i, a) in parts.iter().enumerate().filter(|(_, a)| a.moving) {
            for (j, b) in parts
                .iter()
                .enumerate()
                .filter(|(_, b)| !b.moving && b.owner != a.owner)
            {
                let key = (a.owner.min(b.owner), a.owner.max(b.owner));
                let overlap = *overlapping
                    .entry(key)
                    .or_insert_with(|| footprint_overlap(key.0, key.1));
                if !overlap {
                    pairs.push((i, j));
                }
            }
        }
        Self {
            parts,
            bounds,
            pairs,
        }
    }

    /// Moves from the accepted offset `from` toward `to`, and returns the farthest offset on
    /// that segment at which no moving part overlaps a fixed part of another owner.
    pub fn clamp(&self, from: Pt, to: Pt) -> Pt {
        self.clamp_with(from, to, true)
    }

    /// Same as `clamp`, optionally without the swept-bounds prefilter (reference for tests).
    pub fn clamp_with(&self, from: Pt, to: Pt, prefilter: bool) -> Pt {
        if from == to {
            return to;
        }
        // A moving part stays inside the union of its bounds at the start and at the end.
        let candidates: Vec<(usize, usize)> = self
            .pairs
            .iter()
            .copied()
            .filter(|&(i, j)| {
                !prefilter || {
                    let bi = &self.bounds[i];
                    let at = |o: Pt| Bounds {
                        min_x: bi.min_x + o.x,
                        min_y: bi.min_y + o.y,
                        max_x: bi.max_x + o.x,
                        max_y: bi.max_y + o.y,
                    };
                    meet(&union(at(from), at(to)), &self.bounds[j])
                }
            })
            .collect();
        if candidates.is_empty() {
            return to;
        }
        let blocked = |o: Pt| -> bool {
            // Moving parts are translated once per fraction, and only when some fixed part's
            // bounds can meet them.
            let mut moved: BTreeMap<usize, Poly> = BTreeMap::new();
            candidates.iter().any(|&(i, j)| {
                let bi = &self.bounds[i];
                let shifted = Bounds {
                    min_x: bi.min_x + o.x,
                    min_y: bi.min_y + o.y,
                    max_x: bi.max_x + o.x,
                    max_y: bi.max_y + o.y,
                };
                if !meet(&shifted, &self.bounds[j]) {
                    return false;
                }
                let poly = moved
                    .entry(i)
                    .or_insert_with(|| translate(&self.parts[i].poly, o.x, o.y));
                polygons_overlap(poly, &self.parts[j].poly, CLAMP_TOLERANCE)
            })
        };
        farthest_free(from, to, blocked)
    }
}

/// The farthest point of the segment `from` to `to` that is not blocked, seen from `from` (which
/// is free). The segment is sampled, then the first blocked interval is bisected: no sliding, the
/// point stays on the segment. `to` itself when nothing on the segment is blocked.
fn farthest_free(from: Pt, to: Pt, blocked: impl Fn(Pt) -> bool) -> Pt {
    let offset = |t: f64| pt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    let mut last_free = 0.0;
    let mut first_blocked = None;
    for s in 1..=SAMPLES {
        let t = s as f64 / SAMPLES as f64;
        if blocked(offset(t)) {
            first_blocked = Some(t);
            break;
        }
        last_free = t;
    }
    let Some(mut hi) = first_blocked else {
        return to;
    };
    let mut lo = last_free;
    let span = libm::sqrt((to.x - from.x) * (to.x - from.x) + (to.y - from.y) * (to.y - from.y));
    for _ in 0..BISECTIONS {
        if (hi - lo) * span <= BISECT_TOLERANCE {
            break;
        }
        let mid = (lo + hi) / 2.0;
        if blocked(offset(mid)) {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    offset(lo)
}

/// The farthest value of the interval `from` to `to` that is not blocked, seen from `from` (which
/// is free): the scalar twin of `farthest_free`. A composition command changes one coordinate or
/// one size at a time, so its motion is one-dimensional by construction; sampling then bisecting
/// the first blocked interval reaches the same exact contact without building fake points.
pub fn farthest_free_scalar(from: f64, to: f64, blocked: impl Fn(f64) -> bool) -> f64 {
    if from == to {
        return to;
    }
    let value = |t: f64| from + (to - from) * t;
    let mut last_free = 0.0;
    let mut first_blocked = None;
    for s in 1..=SAMPLES {
        let t = s as f64 / SAMPLES as f64;
        if blocked(value(t)) {
            first_blocked = Some(t);
            break;
        }
        last_free = t;
    }
    let Some(mut hi) = first_blocked else {
        return to;
    };
    let mut lo = last_free;
    let span = (to - from).abs();
    for _ in 0..BISECTIONS {
        if (hi - lo) * span <= BISECT_TOLERANCE {
            break;
        }
        let mid = (lo + hi) / 2.0;
        if blocked(value(mid)) {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    value(lo)
}

/// Clamp of the resize of a shape against the footprints of the other Bases (B2). A resized member
/// is one part of its own Base's footprint and may not overlap any part of another Base; a resized
/// Base drags its whole footprint, the outline and its members, so the candidate is several
/// polygons there.
///
/// Like `TranslateClamp`, a Base whose footprint already overlaps the gesture's own parts when the
/// gesture starts never constrains it, so that the user can always get out of an overlap.
#[derive(Debug)]
pub struct ResizeClamp {
    /// The parts of the other Bases that count, with their bounds.
    fixed: Vec<(Bounds, Poly)>,
}

impl ResizeClamp {
    /// `own` is every part of the footprint of the shape being resized at the start of the gesture
    /// (the member at its starting size, or the Base and its members). `others` are the parts of
    /// every other Base, tagged with the number of their Base.
    pub fn new(own: &[Poly], others: Vec<(usize, Poly)>) -> Self {
        let own_bounds: Vec<Bounds> = own.iter().map(|p| polygon_bounds(p)).collect();
        // A Base is exempt as soon as one of its parts overlaps the gesture's own footprint.
        let mut exempt: BTreeSet<usize> = BTreeSet::new();
        for (owner, poly) in &others {
            if exempt.contains(owner) {
                continue;
            }
            let bounds = polygon_bounds(poly);
            let hits = own
                .iter()
                .zip(&own_bounds)
                .any(|(p, b)| meet(b, &bounds) && polygons_overlap(p, poly, EPSILON));
            if hits {
                exempt.insert(*owner);
            }
        }
        let fixed = others
            .into_iter()
            .filter(|(owner, _)| !exempt.contains(owner))
            .map(|(_, poly)| (polygon_bounds(&poly), poly))
            .collect();
        Self { fixed }
    }

    /// Moves from the accepted pointer delta `from` toward `to`, and returns the farthest delta on
    /// that segment at which none of the polygons `candidate` gives for a delta overlaps a fixed
    /// part.
    pub fn clamp(&self, from: Pt, to: Pt, candidate: impl Fn(Pt) -> Vec<Poly>) -> Pt {
        if from == to || self.fixed.is_empty() {
            return to;
        }
        let blocked = |d: Pt| -> bool {
            candidate(d).iter().any(|poly| {
                let bounds = polygon_bounds(poly);
                self.fixed.iter().any(|(b, other)| {
                    meet(&bounds, b) && polygons_overlap(poly, other, CLAMP_TOLERANCE)
                })
            })
        };
        farthest_free(from, to, blocked)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ellipse(x: f64, y: f64, w: f64, h: f64) -> Poly {
        ellipse_polygon(&BoxSpec {
            x,
            y,
            w,
            h,
            rotation: 0.0,
        })
    }
    fn rect(x: f64, y: f64, w: f64, h: f64, rotation: f64) -> Poly {
        rect_polygon(&BoxSpec {
            x,
            y,
            w,
            h,
            rotation,
        })
    }
    fn moving(owner: usize, poly: Poly) -> Part {
        Part {
            owner,
            moving: true,
            poly,
        }
    }
    fn fixed(owner: usize, poly: Poly) -> Part {
        Part {
            owner,
            moving: false,
            poly,
        }
    }
    fn overlap_at(parts: &[Part], offset: Pt, tolerance: f64) -> bool {
        parts.iter().filter(|a| a.moving).any(|a| {
            parts
                .iter()
                .filter(|b| !b.moving && b.owner != a.owner)
                .any(|b| {
                    polygons_overlap(&translate(&a.poly, offset.x, offset.y), &b.poly, tolerance)
                })
        })
    }

    fn boxed(x: f64, y: f64, w: f64, h: f64) -> BoxSpec {
        BoxSpec {
            x,
            y,
            w,
            h,
            rotation: 0.0,
        }
    }

    /// Spec `shapes`, "The four free shapes are four kinds of one table › The diamond has its
    /// vertices on the middles of its sides".
    #[test]
    fn the_diamond_has_its_vertices_on_the_middles_of_its_sides() {
        assert_eq!(
            diamond_polygon(&boxed(300.0, 300.0, 140.0, 100.0)),
            vec![
                pt(370.0, 300.0),
                pt(440.0, 350.0),
                pt(370.0, 400.0),
                pt(300.0, 350.0)
            ]
        );
    }

    /// Spec `shapes`, "The four free shapes are four kinds of one table › The triangle points up".
    #[test]
    fn the_triangle_points_up() {
        assert_eq!(
            triangle_polygon(&boxed(300.0, 300.0, 120.0, 104.0)),
            vec![pt(360.0, 300.0), pt(420.0, 404.0), pt(300.0, 404.0)]
        );
    }

    #[test]
    fn footprint_includes_overhanging_members() {
        let base = ellipse(0.0, 0.0, 100.0, 100.0);
        let bar = rect(-50.0, 40.0, 200.0, 20.0, 0.0);
        let all: Poly = [base, bar].concat();
        let b = polygon_bounds(&all);
        assert!((b.min_x + 50.0).abs() < 1e-9 && (b.max_x - 150.0).abs() < 1e-9);
    }

    #[test]
    fn ellipse_and_rectangle_overlap() {
        let e = ellipse(0.0, 0.0, 100.0, 100.0);
        assert!(polygons_overlap(
            &e,
            &rect(40.0, 40.0, 20.0, 20.0, 0.0),
            0.0
        ));
        assert!(!polygons_overlap(
            &e,
            &rect(200.0, 0.0, 20.0, 20.0, 0.0),
            0.0
        ));
    }

    #[test]
    fn touching_is_not_overlapping() {
        let e = ellipse(0.0, 0.0, 100.0, 100.0);
        // The rightmost vertex of the ellipse is at (100, 50): a rectangle starting there touches.
        assert!(!polygons_overlap(
            &e,
            &rect(100.0, 40.0, 20.0, 20.0, 0.0),
            EPSILON
        ));
        assert!(polygons_overlap(
            &e,
            &rect(99.0, 40.0, 20.0, 20.0, 0.0),
            EPSILON
        ));
    }

    #[test]
    fn rotated_rectangle_counts() {
        let e = ellipse(0.0, 0.0, 100.0, 100.0);
        // 100 x 10 bar turned a quarter turn about its origin (150, 0): it spans y 0..100 at x 140..150.
        let upright = rect(150.0, 0.0, 100.0, 10.0, std::f64::consts::FRAC_PI_2);
        assert!(!polygons_overlap(&e, &upright, EPSILON));
        // Same bar turned back to the left of its origin: it enters the ellipse.
        let into = rect(150.0, 50.0, 100.0, 10.0, std::f64::consts::PI);
        assert!(polygons_overlap(&e, &into, EPSILON));
    }

    #[test]
    fn point_tests() {
        let r = rect(0.0, 0.0, 10.0, 10.0, 0.0);
        assert!(point_in_convex(pt(5.0, 5.0), &r));
        assert!(!point_in_convex(pt(11.0, 5.0), &r));
        assert!((distance_to_outline(pt(13.0, 5.0), &r) - 3.0).abs() < 1e-9);
        assert!((distance_to_outline(pt(5.0, 4.0), &r) - 4.0).abs() < 1e-9);
    }

    #[test]
    fn clamp_returns_exact_contact() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, ellipse(300.0, 0.0, 100.0, 100.0)),
        ];
        let c = TranslateClamp::new(parts.clone());
        let got = c.clamp(pt(0.0, 0.0), pt(400.0, 0.0));
        assert!((got.x - 200.0).abs() < 1e-5, "stopped at {}", got.x);
        assert!(got.y.abs() < 1e-12);
        assert!(!overlap_at(&parts, got, EPSILON));
    }

    #[test]
    fn clamp_stops_within_a_micro_unit_of_contact() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, ellipse(300.0, 0.0, 100.0, 100.0)),
        ];
        let c = TranslateClamp::new(parts);
        // From a few units short of contact and from far away, with small and large requests.
        for (from, to) in [(0.0, 400.0), (198.0, 203.0), (150.0, 260.0), (199.9, 200.5)] {
            let got = c.clamp(pt(from, 0.0), pt(to, 0.0));
            assert!(
                (got.x - 200.0).abs() < 1e-6,
                "from {from} to {to}: stopped at {}",
                got.x
            );
            // At most the penetration the clamp tolerates (CLAMP_TOLERANCE), never more.
            assert!(
                got.x <= 200.0 + EPSILON / 3.0,
                "went past contact: {}",
                got.x
            );
        }
    }

    #[test]
    fn clamp_scales_one_result_for_a_whole_set() {
        // Two moving Bases side by side move together; the right one hits the obstacle first.
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            moving(1, ellipse(120.0, 0.0, 100.0, 100.0)),
            fixed(2, ellipse(400.0, 0.0, 100.0, 100.0)),
        ];
        let got = TranslateClamp::new(parts).clamp(pt(0.0, 0.0), pt(500.0, 30.0));
        // One offset for both: the ratio of x to y is the one of the request.
        assert!((got.y / got.x - 30.0 / 500.0).abs() < 1e-9);
        assert!(got.x < 500.0);
    }

    #[test]
    fn unconstrained_move_is_returned_in_full() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, ellipse(300.0, 300.0, 100.0, 100.0)),
        ];
        let to = pt(-200.0, 150.0);
        assert_eq!(TranslateClamp::new(parts).clamp(pt(0.0, 0.0), to), to);
    }

    #[test]
    fn pair_already_overlapping_at_start_does_not_constrain() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, ellipse(50.0, 0.0, 100.0, 100.0)),
        ];
        let c = TranslateClamp::new(parts);
        let to = pt(-300.0, 0.0);
        assert_eq!(c.clamp(pt(0.0, 0.0), to), to);
        // Even moving deeper: the pair is ignored for the whole gesture.
        let deeper = pt(10.0, 0.0);
        assert_eq!(c.clamp(pt(0.0, 0.0), deeper), deeper);
    }

    #[test]
    fn a_large_step_cannot_tunnel_through_a_thin_obstacle() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, rect(300.0, 0.0, 2.0, 100.0, 0.0)),
        ];
        let got = TranslateClamp::new(parts).clamp(pt(0.0, 0.0), pt(2000.0, 0.0));
        assert!((got.x - 200.0).abs() < 1e-5, "stopped at {}", got.x);
    }

    #[test]
    fn clamp_does_not_slide_along_an_edge() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            fixed(1, ellipse(300.0, 0.0, 100.0, 100.0)),
        ];
        let c = TranslateClamp::new(parts);
        let at_contact = c.clamp(pt(0.0, 0.0), pt(200.0, 0.0));
        let next = c.clamp(at_contact, pt(230.0, 10.0));
        assert!((next.x - at_contact.x).abs() < 1e-3 && (next.y - at_contact.y).abs() < 1e-3);
    }

    #[test]
    fn the_prefilter_does_not_change_results() {
        let parts = vec![
            moving(0, ellipse(0.0, 0.0, 100.0, 100.0)),
            moving(0, rect(-40.0, 40.0, 180.0, 20.0, 0.0)),
            fixed(1, ellipse(300.0, -20.0, 120.0, 100.0)),
            fixed(1, rect(280.0, 70.0, 160.0, 20.0, 0.3)),
            fixed(2, ellipse(-300.0, 200.0, 100.0, 100.0)),
            fixed(3, ellipse(0.0, 500.0, 100.0, 100.0)),
        ];
        let c = TranslateClamp::new(parts);
        for (tx, ty) in [
            (400.0, 0.0),
            (400.0, 90.0),
            (-500.0, 300.0),
            (10.0, 700.0),
            (0.0, -80.0),
        ] {
            let a = c.clamp_with(pt(0.0, 0.0), pt(tx, ty), true);
            let b = c.clamp_with(pt(0.0, 0.0), pt(tx, ty), false);
            assert_eq!(a, b, "request ({tx}, {ty})");
        }
    }

    // ------------------------------------------------------------ gap between polygons

    #[test]
    fn the_gap_of_separated_polygons_is_the_smallest_distance() {
        let a = rect(0.0, 0.0, 10.0, 10.0, 0.0);
        let b = rect(25.0, 0.0, 10.0, 10.0, 0.0);
        assert!((polygon_gap(&a, &b) - 15.0).abs() < 1e-9);
        // Diagonal: corner to corner, 3-4-5.
        let c = rect(13.0, 14.0, 10.0, 10.0, 0.0);
        assert!((polygon_gap(&a, &c) - 5.0).abs() < 1e-9);
    }

    #[test]
    fn the_gap_is_symmetric() {
        let a = ellipse(0.0, 0.0, 100.0, 80.0);
        let b = rect(150.0, 30.0, 40.0, 20.0, 0.3);
        assert_eq!(polygon_gap(&a, &b), polygon_gap(&b, &a));
    }

    #[test]
    fn the_gap_of_touching_polygons_is_zero() {
        let a = rect(0.0, 0.0, 10.0, 10.0, 0.0);
        let b = rect(10.0, 0.0, 10.0, 10.0, 0.0);
        assert_eq!(polygon_gap(&a, &b), 0.0);
    }

    #[test]
    fn the_gap_of_overlapping_polygons_is_zero() {
        let a = rect(0.0, 0.0, 10.0, 10.0, 0.0);
        let crossing = rect(-5.0, 4.0, 20.0, 2.0, 0.0);
        assert_eq!(polygon_gap(&a, &crossing), 0.0);
        let inside = rect(2.0, 2.0, 3.0, 3.0, 0.0);
        assert_eq!(polygon_gap(&a, &inside), 0.0);
    }

    // ------------------------------------------------------------ the clamp of a whole footprint

    /// A Base of `w` by `h` at the origin whose member bar overhangs its right side, grown by
    /// `d.x` across (the right handle of the Base). The bar keeps its relative place and scale.
    fn growing_footprint(d: Pt) -> Vec<Poly> {
        let sx = (100.0 + d.x) / 100.0;
        vec![
            ellipse(0.0, 0.0, 100.0 + d.x, 100.0),
            rect(20.0 * sx, 40.0, 100.0 * sx, 20.0, 0.0),
        ]
    }

    #[test]
    fn a_footprint_clamp_stops_on_the_overhanging_part() {
        // The Base is 100 wide and its bar reaches 20 past it; another Base starts at x = 400.
        let own = vec![
            ellipse(0.0, 0.0, 100.0, 100.0),
            rect(20.0, 40.0, 100.0, 20.0, 0.0),
        ];
        let clamp = ResizeClamp::new(&own, vec![(1, ellipse(400.0, 0.0, 100.0, 100.0))]);
        let got = clamp.clamp(pt(0.0, 0.0), pt(400.0, 0.0), growing_footprint);
        // The right edge of the bar is 120 x sx: it touches x = 400 when the Base is 333.33 wide.
        assert!((got.x - 700.0 / 3.0).abs() < 1e-5, "stopped at {}", got.x);
        // The outline alone would have allowed far more: only the bar stops it.
        assert!(100.0 + got.x < 340.0, "the outline is at {}", 100.0 + got.x);
    }

    #[test]
    fn a_footprint_already_overlapping_does_not_constrain() {
        // The other Base crosses the bar only (the outlines do not meet): the pair already
        // overlaps, so it never constrains the gesture.
        let own = vec![
            ellipse(0.0, 0.0, 100.0, 100.0),
            rect(60.0, 45.0, 200.0, 10.0, 0.0),
        ];
        assert!(!polygons_overlap(
            &own[0],
            &ellipse(200.0, 0.0, 100.0, 100.0),
            EPSILON
        ));
        assert!(polygons_overlap(
            &own[1],
            &ellipse(200.0, 0.0, 100.0, 100.0),
            EPSILON
        ));
        let clamp = ResizeClamp::new(&own, vec![(1, ellipse(200.0, 0.0, 100.0, 100.0))]);
        let to = pt(400.0, 0.0);
        assert_eq!(clamp.clamp(pt(0.0, 0.0), to, growing_footprint), to);
    }

    // ------------------------------------------------------------ the sweep of one scalar

    #[test]
    fn a_scalar_sweep_over_a_free_interval_gives_the_target() {
        assert_eq!(farthest_free_scalar(10.0, 20.0, |_| false), 20.0);
        assert_eq!(farthest_free_scalar(20.0, 10.0, |_| false), 10.0);
    }

    #[test]
    fn a_scalar_sweep_from_a_blocked_start_stays_at_the_start() {
        assert_eq!(farthest_free_scalar(10.0, 20.0, |_| true), 10.0);
        assert_eq!(farthest_free_scalar(20.0, 10.0, |_| true), 20.0);
    }

    #[test]
    fn a_scalar_sweep_stops_at_the_contact() {
        // Free up to 42, blocked past it: the stop is at the contact, within the tolerance.
        let up = farthest_free_scalar(10.0, 200.0, |v| v > 42.0);
        assert!((up - 42.0).abs() < 1e-5, "stopped at {up}");
        assert!(up <= 42.0 + EPSILON, "went past the contact: {up}");
        // The same going down: free above 42, blocked below it.
        let down = farthest_free_scalar(200.0, 10.0, |v| v < 42.0);
        assert!((down - 42.0).abs() < 1e-5, "stopped at {down}");
        assert!(down >= 42.0 - EPSILON, "went past the contact: {down}");
    }
}

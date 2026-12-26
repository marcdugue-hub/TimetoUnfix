//! The geometry of a connector (spec `connectors`, connectors-model design D4 and D5): the anchors
//! of a shape and their outward directions, and the route of a connector from its two ends. Pure:
//! no document, no clock, no random source; the editor is the only caller.

use board_model::{Anchor, ManualPath, Primitive, Route, ShapeId};

use crate::geometry::{Bounds, BoxSpec, Poly, Pt, polygon_bounds, pt};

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
    /// The exact outward unit vector of the anchor of an attached end, turned with its shape
    /// (connector-style, design D3): what a curve leaves the anchor along.
    pub normal: Option<Pt>,
}

/// The length of the first and the last segment of an elbow route at an attached end, in document
/// units (design D5): the route leaves its anchor along its direction at least this far.
pub const STUB: f64 = 20.0;

/// Below this, two lengths of routes are the same length (design D5): the ranking then takes the
/// candidate that turns in the middle, which comes first.
const LENGTH_TOLERANCE: f64 = 1e-6;

/// Below this, two coordinates are the same (a zero-length segment, a collinear point).
const SAME: f64 = 1e-9;

impl Dir {
    /// The unit vector of the direction, y pointing down.
    pub fn vector(self) -> Pt {
        match self {
            Dir::Up => pt(0.0, -1.0),
            Dir::Right => pt(1.0, 0.0),
            Dir::Down => pt(0.0, 1.0),
            Dir::Left => pt(-1.0, 0.0),
        }
    }

    fn opposite(self) -> Dir {
        match self {
            Dir::Up => Dir::Down,
            Dir::Right => Dir::Left,
            Dir::Down => Dir::Up,
            Dir::Left => Dir::Right,
        }
    }
}

/// The point of an anchor in the frame of a box of `w` by `h` (design D4): the middles of its
/// sides, except for a figure whose box has corners off its outline, the triangle, whose `left`
/// and `right` anchors are the middles of its slanted sides. Read from the primitive, never from a
/// key.
fn local_anchor(primitive: Primitive, w: f64, h: f64, anchor: Anchor) -> Pt {
    match (primitive, anchor) {
        (_, Anchor::Top) => pt(w / 2.0, 0.0),
        (_, Anchor::Bottom) => pt(w / 2.0, h),
        (Primitive::Triangle, Anchor::Left) => pt(w / 4.0, h / 2.0),
        (Primitive::Triangle, Anchor::Right) => pt(3.0 * w / 4.0, h / 2.0),
        (_, Anchor::Left) => pt(0.0, h / 2.0),
        (_, Anchor::Right) => pt(w, h / 2.0),
    }
}

/// The point of an anchor of a shape of `primitive` placed in the box `b` (turned by
/// `b.rotation` about its origin, as every shape is), so that the anchors turn with the shape
/// (design D4).
pub fn anchor_point(primitive: Primitive, b: &BoxSpec, anchor: Anchor) -> Pt {
    let local = local_anchor(primitive, b.w, b.h, anchor);
    let (sin, cos) = (libm::sin(b.rotation), libm::cos(b.rotation));
    pt(
        b.x + local.x * cos - local.y * sin,
        b.y + local.x * sin + local.y * cos,
    )
}

/// The axis direction along which a route leaves an anchor of a shape turned by `rotation`
/// radians (design D4): the outward direction of the anchor turned with the shape, then the
/// horizontal or vertical direction nearest to it, the horizontal one when both are as near.
pub fn anchor_direction(rotation: f64, anchor: Anchor) -> Dir {
    let outward = match anchor {
        Anchor::Top => Dir::Up,
        Anchor::Right => Dir::Right,
        Anchor::Bottom => Dir::Down,
        Anchor::Left => Dir::Left,
    }
    .vector();
    let (sin, cos) = (libm::sin(rotation), libm::cos(rotation));
    let x = outward.x * cos - outward.y * sin;
    let y = outward.x * sin + outward.y * cos;
    if x.abs() + 1e-9 >= y.abs() {
        if x > 0.0 { Dir::Right } else { Dir::Left }
    } else if y > 0.0 {
        Dir::Down
    } else {
        Dir::Up
    }
}

/// The distance of a connection handle from its anchor, in screen pixels (connectors-draw, design
/// D1): the handles sit just outside the middles of the sides.
pub const CONNECT_HANDLE_DISTANCE: f64 = 14.0;

/// The radius around the centre of a connection handle or an end handle that a press hits, in
/// screen pixels (design D1).
pub const CONNECT_HANDLE_HIT: f64 = 7.0;

/// The distance from the pointer to a connection handle within which a dragged end attaches, in
/// screen pixels whatever the zoom (design D5).
pub const SNAP_DISTANCE: f64 = 16.0;

/// The four anchors in the order a tie is decided: top, right, bottom, left (design D5).
pub const ANCHORS: [Anchor; 4] = [Anchor::Top, Anchor::Right, Anchor::Bottom, Anchor::Left];

/// The exact outward unit vector of an anchor of a shape turned by `rotation` radians (design D1):
/// up, right, down or left turned by the angle, not the nearest axis that `anchor_direction` gives.
pub fn outward(rotation: f64, anchor: Anchor) -> Pt {
    let v = match anchor {
        Anchor::Top => Dir::Up,
        Anchor::Right => Dir::Right,
        Anchor::Bottom => Dir::Down,
        Anchor::Left => Dir::Left,
    }
    .vector();
    let (sin, cos) = (libm::sin(rotation), libm::cos(rotation));
    pt(v.x * cos - v.y * sin, v.x * sin + v.y * cos)
}

/// The centre of the connection handle of an anchor, in document units (design D1): the anchor
/// point moved `CONNECT_HANDLE_DISTANCE` screen pixels along its exact outward direction, so that
/// its distance does not follow the zoom.
pub fn handle_point(primitive: Primitive, b: &BoxSpec, anchor: Anchor, zoom: f64) -> Pt {
    let at = anchor_point(primitive, b, anchor);
    let out = outward(b.rotation, anchor);
    let d = CONNECT_HANDLE_DISTANCE / zoom;
    pt(at.x + out.x * d, at.y + out.y * d)
}

/// The anchor a dragged end attaches to at `pointer` (design D5): the nearest connection handle of
/// the candidates within `SNAP_DISTANCE` screen pixels, the first one on a tie (the candidates come
/// front to back, the anchors top, right, bottom, left), never the anchor `exclude` names.
pub fn snap(
    pointer: Pt,
    zoom: f64,
    candidates: &[(ShapeId, Primitive, BoxSpec)],
    exclude: Option<(&ShapeId, Anchor)>,
) -> Option<(ShapeId, Anchor)> {
    let reach = SNAP_DISTANCE / zoom;
    let mut best: Option<(f64, &ShapeId, Anchor)> = None;
    for (id, primitive, b) in candidates {
        for anchor in ANCHORS {
            if exclude.is_some_and(|(other, a)| other == id && a == anchor) {
                continue;
            }
            let h = handle_point(*primitive, b, anchor, zoom);
            let d = libm::hypot(h.x - pointer.x, h.y - pointer.y);
            if d <= reach && best.is_none_or(|(nearest, _, _)| d < nearest) {
                best = Some((d, id, anchor));
            }
        }
    }
    best.map(|(_, id, anchor)| (id.clone(), anchor))
}

/// The smallest distance from a point to an open line through `points` (design D8): what the hit
/// test of a connector reads. Infinite for a line with no point.
pub fn distance_to_polyline(p: Pt, points: &[[f64; 2]]) -> f64 {
    match points {
        [] => f64::INFINITY,
        [only] => crate::geometry::segment_distance(p, pt(only[0], only[1]), pt(only[0], only[1])),
        _ => points
            .windows(2)
            .map(|s| {
                crate::geometry::segment_distance(p, pt(s[0][0], s[0][1]), pt(s[1][0], s[1][1]))
            })
            .fold(f64::INFINITY, f64::min),
    }
}

/// The route of a connector from `start` to `end`, the points its line passes through (design D5).
/// `Straight` is the one segment between the two points. `Elbow` is the best of a fixed list of
/// orthogonal candidates that leave each attached end along its direction: a Z through the middle
/// on each axis, the two L, and four routes around the box of both shapes. The ranking key is, the
/// smallest first: the segments that cross the inside of the source or the target plus the
/// reversals and the ends left against their direction, then the number of segments, then the
/// length, then the place in the list.
pub fn route(start: &EndGeom, end: &EndGeom, kind: Route) -> Vec<Pt> {
    match kind {
        Route::Straight => vec![start.point, end.point],
        Route::Elbow => elbow(start, end),
        Route::Curve => curve(start, end),
    }
}

/// The route of a connector from `start` to `end` with its manual path (edit-bezier-connectors,
/// design D1 and D2): for a curve holding a path, the chain of cubic segments `start, start +
/// path.start, k1 + in, k1, k1 + out, ..., end + path.end, end`; otherwise `route`. A path held by
/// a route that is not a curve is ignored. For a right angle holding waypoints
/// (edit-orthogonal-connectors, design D2), the route is `start, w1, ..., wn, end`; waypoints held
/// by a route that is not a right angle are ignored.
pub fn route_with_path(
    start: &EndGeom,
    end: &EndGeom,
    kind: Route,
    path: Option<&ManualPath>,
    waypoints: Option<&[[f64; 2]]>,
) -> Vec<Pt> {
    if let (Route::Elbow, Some(w)) = (kind, waypoints) {
        let mut points = vec![start.point];
        points.extend(w.iter().map(|p| pt(p[0], p[1])));
        points.push(end.point);
        return points;
    }
    let Some(path) = path.filter(|_| kind == Route::Curve) else {
        return route(start, end, kind);
    };
    let (s, e) = (start.point, end.point);
    let mut points = vec![s, pt(s.x + path.start[0], s.y + path.start[1])];
    for k in &path.knots {
        points.push(pt(k.x + k.handle_in[0], k.y + k.handle_in[1]));
        points.push(pt(k.x, k.y));
        points.push(pt(k.x + k.handle_out[0], k.y + k.handle_out[1]));
    }
    points.push(pt(e.x + path.end[0], e.y + path.end[1]));
    points.push(e);
    points
}

/// True when `points` is a chain of cubic segments: 3n + 1 points, n at least one.
fn is_chain(points_len: usize) -> bool {
    points_len >= 4 && (points_len - 1).is_multiple_of(3)
}

/// The pull of a curve, the distance of each control point from its end, is half of the distance
/// between the two ends clamped between these two, in document units (connector-style, design D3).
pub const CURVE_PULL_MIN: f64 = 20.0;
pub const CURVE_PULL_MAX: f64 = 200.0;

/// The number of equal steps of the parameter of the flattening of a curve that the hit test reads
/// (design D3): far below the band of a line at every useful size.
pub const CURVE_SEGMENTS: u32 = 64;

/// The unit vector of `v`, or the zero vector when `v` has no length.
fn unit(v: Pt) -> Pt {
    let length = libm::hypot(v.x, v.y);
    if length <= SAME {
        pt(0.0, 0.0)
    } else {
        pt(v.x / length, v.y / length)
    }
}

/// The curve route (connector-style, design D3): its start, its two control points and its end. The
/// control point of an attached end lies at the pull along the exact outward direction of its
/// anchor, the one of a free end along the direction towards the other end; both are the ends when
/// the ends coincide.
fn curve(start: &EndGeom, end: &EndGeom) -> Vec<Pt> {
    let (p0, p3) = (start.point, end.point);
    let distance = libm::hypot(p3.x - p0.x, p3.y - p0.y);
    let pull = (distance / 2.0).clamp(CURVE_PULL_MIN, CURVE_PULL_MAX);
    let d0 = start
        .normal
        .unwrap_or_else(|| unit(pt(p3.x - p0.x, p3.y - p0.y)));
    let d3 = end
        .normal
        .unwrap_or_else(|| unit(pt(p0.x - p3.x, p0.y - p3.y)));
    let (d0, d3) = if distance <= SAME {
        (pt(0.0, 0.0), pt(0.0, 0.0))
    } else {
        (d0, d3)
    };
    vec![
        p0,
        pt(p0.x + pull * d0.x, p0.y + pull * d0.y),
        pt(p3.x + pull * d3.x, p3.y + pull * d3.y),
        p3,
    ]
}

/// The cubic Bezier of the four points of a curve route at the parameter `t` in `[0, 1]` (design
/// D3): what the label of a connector (`connector-label`) will be placed at, at one half.
pub fn curve_point(points: &[[f64; 2]], t: f64) -> Pt {
    let [p0, p1, p2, p3] = match points {
        [a, b, c, d] => [*a, *b, *c, *d],
        _ => {
            let first = points.first().copied().unwrap_or([0.0, 0.0]);
            return pt(first[0], first[1]);
        }
    };
    let u = 1.0 - t;
    let (a, b, c, d) = (u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t);
    pt(
        a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
        a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    )
}

/// The points of the line a route draws (design D3): the points of an elbow or a straight route,
/// and for a curve its flattening at `CURVE_SEGMENTS` equal steps of the parameter. What the hit
/// test reads.
pub fn line_points(kind: Route, points: &[[f64; 2]]) -> Vec<[f64; 2]> {
    if kind != Route::Curve || !is_chain(points.len()) {
        return points.to_vec();
    }
    // Each segment of an edited curve, a group of four overlapping the next by one point, is
    // flattened at the same steps (edit-bezier-connectors, design D2).
    let mut line = vec![points[0]];
    for segment in points.windows(4).step_by(3) {
        line.extend((1..=CURVE_SEGMENTS).map(|i| {
            let p = curve_point(segment, f64::from(i) / f64::from(CURVE_SEGMENTS));
            [p.x, p.y]
        }));
    }
    line
}

/// The lengths of the segments of a polyline.
fn segment_lengths(line: &[[f64; 2]]) -> Vec<f64> {
    line.windows(2)
        .map(|s| libm::hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]))
        .collect()
}

/// The point at the fraction `t` of the length of the line a route draws, from its start
/// (connector-label, design D3): where the centre of the field of a label sits. `t` is clamped to
/// `[0, 1]`; a line of no length gives its first point. A curve is read through its flattening, the
/// line the board draws and hits.
pub fn point_at(kind: Route, points: &[[f64; 2]], t: f64) -> Pt {
    let line = line_points(kind, points);
    let Some(first) = line.first() else {
        return pt(0.0, 0.0);
    };
    let lengths = segment_lengths(&line);
    let total: f64 = lengths.iter().sum();
    if total <= SAME {
        return pt(first[0], first[1]);
    }
    let target = t.clamp(0.0, 1.0) * total;
    let mut walked = 0.0;
    for (s, length) in line.windows(2).zip(&lengths) {
        if *length > SAME && walked + length >= target {
            let u = ((target - walked) / length).clamp(0.0, 1.0);
            return pt(
                s[0][0] + u * (s[1][0] - s[0][0]),
                s[0][1] + u * (s[1][1] - s[0][1]),
            );
        }
        walked += length;
    }
    let last = line[line.len() - 1];
    pt(last[0], last[1])
}

/// The fraction of the length of the line a route draws at its nearest point to `p`
/// (connector-label, design D3): what the slide of a label gives. When two points are as near, the
/// one nearer to the start wins. A line of no length gives 0.5, the default, so that a slide on it
/// changes nothing.
pub fn fraction_of(kind: Route, points: &[[f64; 2]], p: Pt) -> f64 {
    let line = line_points(kind, points);
    let lengths = segment_lengths(&line);
    let total: f64 = lengths.iter().sum();
    if total <= SAME {
        return 0.5;
    }
    let mut walked = 0.0;
    let mut best: Option<(f64, f64)> = None;
    for (s, length) in line.windows(2).zip(&lengths) {
        if *length > SAME {
            let (dx, dy) = (s[1][0] - s[0][0], s[1][1] - s[0][1]);
            let u =
                (((p.x - s[0][0]) * dx + (p.y - s[0][1]) * dy) / (length * length)).clamp(0.0, 1.0);
            let foot = pt(s[0][0] + u * dx, s[0][1] + u * dy);
            let distance = libm::hypot(p.x - foot.x, p.y - foot.y);
            if best.is_none_or(|(d, _)| distance < d) {
                best = Some((distance, walked + u * length));
            }
        }
        walked += length;
    }
    best.map_or(0.5, |(_, along)| (along / total).clamp(0.0, 1.0))
}

/// The box of the line a route draws (design D3): the box of its points, and for a curve the exact
/// box of the curve, from its ends and the extremes of each coordinate inside the curve, not the
/// box of its control points.
pub fn route_bounds(kind: Route, points: &[Pt]) -> Bounds {
    if kind != Route::Curve || !is_chain(points.len()) {
        return polygon_bounds(points);
    }
    // The union of the exact box of each segment (edit-bezier-connectors, design D2).
    let mut extremes = Vec::new();
    for segment in points.windows(4).step_by(3) {
        let [p0, p1, p2, p3] = [segment[0], segment[1], segment[2], segment[3]];
        extremes.extend([p0, p3]);
        let c = [[p0.x, p1.x, p2.x, p3.x], [p0.y, p1.y, p2.y, p3.y]];
        for v in c {
            for t in extreme_parameters(v) {
                let control = [[p0.x, p0.y], [p1.x, p1.y], [p2.x, p2.y], [p3.x, p3.y]];
                extremes.push(curve_point(&control, t));
            }
        }
    }
    polygon_bounds(&extremes)
}

/// The parameters in `(0, 1)` where one coordinate of a cubic Bezier of the values `v` has a zero
/// derivative: the roots of the quadratic `a t^2 + b t + c`.
fn extreme_parameters(v: [f64; 4]) -> Vec<f64> {
    let a = -v[0] + 3.0 * v[1] - 3.0 * v[2] + v[3];
    let b = 2.0 * (v[0] - 2.0 * v[1] + v[2]);
    let c = v[1] - v[0];
    let roots = if a.abs() <= SAME {
        if b.abs() <= SAME {
            Vec::new()
        } else {
            vec![-c / b]
        }
    } else {
        let disc = b * b - 4.0 * a * c;
        if disc < 0.0 {
            Vec::new()
        } else {
            let root = libm::sqrt(disc);
            vec![(-b + root) / (2.0 * a), (-b - root) / (2.0 * a)]
        }
    };
    roots.into_iter().filter(|t| *t > 0.0 && *t < 1.0).collect()
}

/// The end of the stub of an end: for an attached end, `STUB` beyond the side of the axis-aligned
/// box of its outline that its direction faces, along its direction (an upright shape has its
/// anchor on that side, so the stub is `STUB` long; a turned shape has corners beyond its anchor,
/// which the stub clears); the point itself for a free end.
fn stub(end: &EndGeom) -> Pt {
    let Some(d) = end.dir else {
        return end.point;
    };
    let p = end.point;
    let beyond = end.outline.as_ref().map_or(0.0, |outline| {
        let b = polygon_bounds(outline);
        match d {
            Dir::Up => p.y - b.min_y,
            Dir::Down => b.max_y - p.y,
            Dir::Left => p.x - b.min_x,
            Dir::Right => b.max_x - p.x,
        }
        .max(0.0)
    });
    let v = d.vector();
    let length = beyond + STUB;
    pt(p.x + length * v.x, p.y + length * v.y)
}

fn elbow(start: &EndGeom, end: &EndGeom) -> Vec<Pt> {
    let (p1, p2) = (start.point, end.point);
    let (q1, q2) = (stub(start), stub(end));
    // The box of both outlines and both points, for the routes that go around.
    let mut all: Vec<Pt> = vec![p1, p2, q1, q2];
    for outline in [&start.outline, &end.outline].into_iter().flatten() {
        all.extend(outline.iter().copied());
    }
    let u = polygon_bounds(&all);
    let (cx, cy) = ((q1.x + q2.x) / 2.0, (q1.y + q2.y) / 2.0);
    let (left, right) = (u.min_x - STUB, u.max_x + STUB);
    let (top, bottom) = (u.min_y - STUB, u.max_y + STUB);
    let middles: [Vec<Pt>; 8] = [
        vec![pt(cx, q1.y), pt(cx, q2.y)],
        vec![pt(q1.x, cy), pt(q2.x, cy)],
        vec![pt(q2.x, q1.y)],
        vec![pt(q1.x, q2.y)],
        vec![pt(left, q1.y), pt(left, q2.y)],
        vec![pt(right, q1.y), pt(right, q2.y)],
        vec![pt(q1.x, top), pt(q2.x, top)],
        vec![pt(q1.x, bottom), pt(q2.x, bottom)],
    ];
    // The direct segment first, when the two points are aligned: it may reach the other end
    // directly along the direction of each (spec: "unless a straight segment reaches the other
    // end directly").
    let mut candidates: Vec<Vec<Pt>> = vec![vec![p1, p2]];
    for middle in middles {
        let mut c = vec![p1, q1];
        c.extend(middle);
        c.extend([q2, p2]);
        candidates.push(c);
    }
    let mut best: Option<(Key, Vec<Pt>)> = None;
    for (index, candidate) in candidates.into_iter().enumerate() {
        let points = simplified(&candidate);
        let Some(key) = key(&points, start, end, index) else {
            continue;
        };
        if best.as_ref().is_none_or(|(b, _)| key.before(b)) {
            best = Some((key, points));
        }
    }
    best.map_or_else(|| vec![p1, p2], |(_, points)| points)
}

/// The ranking key of a candidate (design D5).
struct Key {
    faults: usize,
    segments: usize,
    length: f64,
    index: usize,
}

impl Key {
    fn before(&self, other: &Key) -> bool {
        (self.faults, self.segments)
            .cmp(&(other.faults, other.segments))
            .then_with(|| {
                if (self.length - other.length).abs() <= LENGTH_TOLERANCE {
                    std::cmp::Ordering::Equal
                } else {
                    self.length.total_cmp(&other.length)
                }
            })
            .then(self.index.cmp(&other.index))
            .is_lt()
    }
}

/// The key of a simplified candidate, or `None` when one of its segments is not horizontal or
/// vertical (the direct segment between two points that are not aligned).
fn key(points: &[Pt], start: &EndGeom, end: &EndGeom, index: usize) -> Option<Key> {
    let dirs: Vec<Option<Dir>> = points.windows(2).map(|s| axis(s[0], s[1])).collect();
    if points.len() >= 2 && dirs.iter().any(Option::is_none) {
        return None;
    }
    let dirs: Vec<Dir> = dirs.into_iter().flatten().collect();
    let mut faults = 0;
    // A reversal: a segment that goes back over the one before it.
    faults += dirs.windows(2).filter(|d| d[1] == d[0].opposite()).count();
    // An attached end left or reached against its direction.
    if let (Some(d), Some(first)) = (start.dir, dirs.first()) {
        faults += usize::from(*first != d);
    }
    if let (Some(d), Some(last)) = (end.dir, dirs.last()) {
        faults += usize::from(*last != d.opposite());
    }
    // A segment through the inside of the source or the target.
    for segment in points.windows(2) {
        for outline in [&start.outline, &end.outline].into_iter().flatten() {
            faults += usize::from(crosses_inside(segment[0], segment[1], outline));
        }
    }
    let length = points
        .windows(2)
        .map(|s| (s[1].x - s[0].x).abs() + (s[1].y - s[0].y).abs())
        .sum();
    Some(Key {
        faults,
        segments: dirs.len(),
        length,
        index,
    })
}

/// The axis direction from `a` to `b`, or `None` when the segment is not horizontal or vertical
/// or has no length.
fn axis(a: Pt, b: Pt) -> Option<Dir> {
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    if dy.abs() <= SAME && dx.abs() > SAME {
        Some(if dx > 0.0 { Dir::Right } else { Dir::Left })
    } else if dx.abs() <= SAME && dy.abs() > SAME {
        Some(if dy > 0.0 { Dir::Down } else { Dir::Up })
    } else {
        None
    }
}

/// The points without the zero-length segments and without the middle points of a straight run
/// in one direction (a run that turns back keeps its point, so that the ranking sees the
/// reversal). Two points at least: a route between two equal points is that point twice.
fn simplified(points: &[Pt]) -> Vec<Pt> {
    let mut out: Vec<Pt> = Vec::with_capacity(points.len());
    for &p in points {
        if out
            .last()
            .is_some_and(|q| (q.x - p.x).abs() <= SAME && (q.y - p.y).abs() <= SAME)
        {
            continue;
        }
        if out.len() >= 2 {
            let (a, b) = (out[out.len() - 2], out[out.len() - 1]);
            let (d1, d2) = (axis(a, b), axis(b, p));
            if d1.is_some() && d1 == d2 {
                out.pop();
            }
        }
        out.push(p);
    }
    if out.len() < 2 {
        let only = points.first().copied().unwrap_or(pt(0.0, 0.0));
        return vec![only, only];
    }
    out
}

/// True when the segments `a0 a1` and `b0 b1` share a point (design D13): they cross, touch or
/// overlap along a line.
pub(crate) fn segments_meet(a0: Pt, a1: Pt, b0: Pt, b1: Pt) -> bool {
    let cross = |o: Pt, p: Pt, q: Pt| (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    let within = |p: Pt, q: Pt, r: Pt| {
        r.x >= p.x.min(q.x) - SAME
            && r.x <= p.x.max(q.x) + SAME
            && r.y >= p.y.min(q.y) - SAME
            && r.y <= p.y.max(q.y) + SAME
    };
    let (d1, d2) = (cross(b0, b1, a0), cross(b0, b1, a1));
    let (d3, d4) = (cross(a0, a1, b0), cross(a0, a1, b1));
    if ((d1 > SAME && d2 < -SAME) || (d1 < -SAME && d2 > SAME))
        && ((d3 > SAME && d4 < -SAME) || (d3 < -SAME && d4 > SAME))
    {
        return true;
    }
    (d1.abs() <= SAME && within(b0, b1, a0))
        || (d2.abs() <= SAME && within(b0, b1, a1))
        || (d3.abs() <= SAME && within(a0, a1, b0))
        || (d4.abs() <= SAME && within(a0, a1, b1))
}

/// True when the segment shares a point with the strict inside of the convex outline (design D5):
/// touching the outline is allowed. The part of the segment inside the closed outline is clipped
/// (Cyrus-Beck); the segment crosses the inside when the middle of that part lies inside, away
/// from the outline.
pub(crate) fn crosses_inside(a: Pt, b: Pt, outline: &[Pt]) -> bool {
    if outline.len() < 3 {
        return false;
    }
    // The orientation of the polygon, so that the inside is on the same side of every edge.
    let area: f64 = (0..outline.len())
        .map(|i| {
            let (p, q) = (outline[i], outline[(i + 1) % outline.len()]);
            p.x * q.y - q.x * p.y
        })
        .sum();
    let sign = if area >= 0.0 { 1.0 } else { -1.0 };
    let (mut t0, mut t1) = (0.0_f64, 1.0_f64);
    let d = pt(b.x - a.x, b.y - a.y);
    for i in 0..outline.len() {
        let (p, q) = (outline[i], outline[(i + 1) % outline.len()]);
        // The inward normal of the edge.
        let n = pt(-(q.y - p.y) * sign, (q.x - p.x) * sign);
        let num = n.x * (a.x - p.x) + n.y * (a.y - p.y);
        let den = n.x * d.x + n.y * d.y;
        if den.abs() <= SAME {
            if num < 0.0 {
                return false;
            }
            continue;
        }
        let t = -num / den;
        if den > 0.0 {
            t0 = t0.max(t);
        } else {
            t1 = t1.min(t);
        }
        if t0 > t1 {
            return false;
        }
    }
    let t = (t0 + t1) / 2.0;
    let m = pt(a.x + d.x * t, a.y + d.y * t);
    crate::geometry::distance_to_outline(m, outline) > 1e-6
}

#[cfg(test)]
mod tests {
    //! Spec `connectors`, "Each end of a connector is free or attached at an anchor", "The elbow
    //! route is orthogonal and meets in the middle" and "The straight route is one segment".

    use super::*;
    use crate::geometry::{point_in_convex, rect_polygon};
    use crate::rotation::{origin_about, radians};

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
            normal: None,
        }
    }

    fn free(x: f64, y: f64) -> EndGeom {
        EndGeom {
            point: pt(x, y),
            dir: None,
            outline: None,
            normal: None,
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

    // ------------------------------------------------------------------ connectors-draw

    /// The four handle points of a rectangle in the box `b` at `zoom`, top, right, bottom, left.
    fn handles(b: &BoxSpec, zoom: f64) -> Vec<Pt> {
        ANCHORS
            .iter()
            .map(|&a| handle_point(Primitive::Rect, b, a, zoom))
            .collect()
    }

    fn assert_near(actual: &[Pt], expected: &[(f64, f64)], tolerance: f64) {
        assert!(
            actual.len() == expected.len()
                && actual.iter().zip(expected).all(|(a, e)| {
                    (a.x - e.0).abs() <= tolerance && (a.y - e.1).abs() <= tolerance
                }),
            "points {actual:?}, expected {expected:?}"
        );
    }

    fn id(s: &str) -> ShapeId {
        ShapeId::new(s)
    }

    /// Rectangles A at (100, 100) and B at (400, 100), 160 by 100, front to back: B, A.
    fn a_and_b() -> Vec<(ShapeId, Primitive, BoxSpec)> {
        vec![
            (
                id("B"),
                Primitive::Rect,
                upright(400.0, 100.0, 160.0, 100.0),
            ),
            (
                id("A"),
                Primitive::Rect,
                upright(100.0, 100.0, 160.0, 100.0),
            ),
        ]
    }

    /// A selected element shows four connection handles › The handles sit just outside the middles
    /// of the sides.
    #[test]
    fn the_handles_sit_just_outside_the_middles_of_the_sides() {
        let b = upright(100.0, 100.0, 160.0, 100.0);
        assert_near(
            &handles(&b, 1.0),
            &[(180.0, 86.0), (274.0, 150.0), (180.0, 214.0), (86.0, 150.0)],
            1e-9,
        );
    }

    /// A selected element shows four connection handles › The handles keep their size and their
    /// distance at every zoom.
    #[test]
    fn the_handles_keep_their_size_and_their_distance_at_every_zoom() {
        let b = upright(100.0, 100.0, 160.0, 100.0);
        assert_near(
            &handles(&b, 2.0),
            &[(180.0, 93.0), (267.0, 150.0), (180.0, 207.0), (93.0, 150.0)],
            1e-9,
        );
    }

    /// The connection handles turn with the element › The connection handles of a turned element
    /// turn with it (spec `rotation`).
    #[test]
    fn the_connection_handles_of_a_turned_element_turn_with_it() {
        let b = turned(100.0, 100.0, 160.0, 100.0, 90.0);
        assert_near(
            &handles(&b, 1.0),
            &[
                (244.0, 150.0),
                (180.0, 244.0),
                (116.0, 150.0),
                (180.0, 56.0),
            ],
            1e-9,
        );
    }

    /// An end snaps to the connection handle of an element › A release within 16 screen pixels
    /// attaches the end.
    #[test]
    fn a_release_within_16_screen_pixels_attaches_the_end() {
        assert_eq!(
            snap(pt(386.0, 162.0), 1.0, &a_and_b(), None),
            Some((id("B"), Anchor::Left))
        );
    }

    /// An end snaps to the connection handle of an element › A release farther than 16 screen
    /// pixels leaves the end free.
    #[test]
    fn a_release_farther_than_16_screen_pixels_leaves_the_end_free() {
        assert_eq!(snap(pt(386.0, 170.0), 1.0, &a_and_b(), None), None);
        // Exactly 16 screen pixels still attaches.
        assert_eq!(
            snap(pt(386.0, 166.0), 1.0, &a_and_b(), None),
            Some((id("B"), Anchor::Left))
        );
    }

    /// An end snaps to the connection handle of an element › The snap distance does not follow the
    /// zoom.
    #[test]
    fn the_snap_distance_does_not_follow_the_zoom() {
        // At 200 % the left handle of B is at (393, 150); 12 screen pixels are 6 document units.
        assert_eq!(
            snap(pt(393.0, 156.0), 2.0, &a_and_b(), None),
            Some((id("B"), Anchor::Left))
        );
        assert_eq!(snap(pt(393.0, 160.0), 2.0, &a_and_b(), None), None);
    }

    /// An end snaps to the connection handle of an element › The nearest handle wins.
    #[test]
    fn the_nearest_handle_wins() {
        let mut candidates = a_and_b();
        candidates.insert(
            0,
            (id("C"), Primitive::Rect, upright(330.0, 180.0, 100.0, 60.0)),
        );
        assert_eq!(
            snap(pt(384.0, 160.0), 1.0, &candidates, None),
            Some((id("C"), Anchor::Top))
        );
        // The order of the candidates does not decide when one handle is nearer.
        candidates.reverse();
        assert_eq!(
            snap(pt(384.0, 160.0), 1.0, &candidates, None),
            Some((id("C"), Anchor::Top))
        );
    }

    /// A tie goes to the element drawn in front (the first candidate), then to the first of top,
    /// right, bottom and left (design D5).
    #[test]
    fn a_tie_goes_to_the_front_element_then_top_right_bottom_left() {
        let tiny = upright(0.0, 0.0, 2.0, 2.0);
        let front_back = vec![
            (id("front"), Primitive::Rect, tiny),
            (id("back"), Primitive::Rect, tiny),
        ];
        // The centre of the tiny box is 14 from its four handles.
        assert_eq!(
            snap(pt(1.0, 1.0), 1.0, &front_back, None),
            Some((id("front"), Anchor::Top))
        );
        assert_eq!(
            snap(
                pt(1.0, 1.0),
                1.0,
                &front_back,
                Some((&id("front"), Anchor::Top))
            ),
            Some((id("front"), Anchor::Right))
        );
    }

    /// Dragging an end of a selected connector detaches and attaches it › An end is not attached to
    /// the anchor of the other end.
    #[test]
    fn an_end_is_not_attached_to_the_anchor_of_the_other_end() {
        let candidates = a_and_b();
        assert_eq!(
            snap(
                pt(274.0, 150.0),
                1.0,
                &candidates,
                Some((&id("A"), Anchor::Right))
            ),
            None
        );
        assert_eq!(
            snap(pt(274.0, 150.0), 1.0, &candidates, None),
            Some((id("A"), Anchor::Right))
        );
    }
}

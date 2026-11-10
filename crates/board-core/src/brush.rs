//! The region test behind the rectangle and the lasso (board-interaction, design D1): one
//! polygon and one question, "does it touch this shape?", so that the two brushes cannot drift.
//!
//! A rectangle is a region of four points. A point is inside a region by the non-zero winding
//! rule, so a loop drawn twice or crossing itself still counts as inside.

use crate::geometry::{Bounds, Pt, point_in_convex, polygon_bounds, pt};

/// The most points a lasso path keeps. When it grows past this, every second point is dropped.
pub const MAX_POINTS: usize = 512;

/// A closed polygon, as drawn by a brush, with its bounds.
#[derive(Debug, Clone, PartialEq)]
pub struct Region {
    points: Vec<Pt>,
    bounds: Bounds,
}

impl Region {
    pub fn new(points: Vec<Pt>) -> Self {
        let bounds = polygon_bounds(&points);
        Self { points, bounds }
    }

    /// The rectangle between two corners given in any order.
    pub fn rect(a: Pt, b: Pt) -> Self {
        let (x0, x1) = (a.x.min(b.x), a.x.max(b.x));
        let (y0, y1) = (a.y.min(b.y), a.y.max(b.y));
        Self::new(vec![pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)])
    }

    pub fn points(&self) -> &[Pt] {
        &self.points
    }

    /// True when the point is inside the region (winding number other than zero).
    pub fn contains(&self, p: Pt) -> bool {
        let n = self.points.len();
        let mut winding = 0_i32;
        for i in 0..n {
            let (a, b) = (self.points[i], self.points[(i + 1) % n]);
            let side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
            if a.y <= p.y {
                if b.y > p.y && side > 0.0 {
                    winding += 1;
                }
            } else if b.y <= p.y && side < 0.0 {
                winding -= 1;
            }
        }
        winding != 0
    }

    /// True when the point is inside the region or on its edge (connectors-model, design D8): the
    /// test of the two ends of a connector, so that a rectangle holds the points of its border.
    pub fn holds(&self, p: Pt) -> bool {
        self.contains(p) || crate::geometry::distance_to_outline(p, &self.points) <= 1e-9
    }

    /// A Base is touched by its outline: the region crosses it or contains it. A region wholly
    /// inside the outline touches neither, so what the Base holds stays reachable.
    pub fn touches_outline(&self, outline: &[Pt]) -> bool {
        self.meets(outline)
            && (outline.iter().any(|&p| self.contains(p)) || self.edges_cross(outline))
    }

    /// Any other shape is touched by its surface: an edge crossing, a vertex of the region inside
    /// the shape, or a vertex of the shape inside the region.
    pub fn touches_surface(&self, shape: &[Pt]) -> bool {
        self.meets(shape)
            && (self.points.iter().any(|&p| point_in_convex(p, shape))
                || shape.iter().any(|&p| self.contains(p))
                || self.edges_cross(shape))
    }

    /// The bounding boxes meet. Checked first, so that most shapes cost four comparisons.
    fn meets(&self, poly: &[Pt]) -> bool {
        let b = polygon_bounds(poly);
        self.bounds.min_x <= b.max_x
            && b.min_x <= self.bounds.max_x
            && self.bounds.min_y <= b.max_y
            && b.min_y <= self.bounds.max_y
    }

    /// An edge of the region meets an edge of the polygon.
    fn edges_cross(&self, poly: &[Pt]) -> bool {
        let (n, m) = (self.points.len(), poly.len());
        (0..n).any(|i| {
            let (a, b) = (self.points[i], self.points[(i + 1) % n]);
            (0..m).any(|j| segments_meet(a, b, poly[j], poly[(j + 1) % m]))
        })
    }
}

fn orientation(a: Pt, b: Pt, c: Pt) -> f64 {
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

/// True when `p` lies on the segment `a`-`b`, given that the three points are aligned.
fn within(a: Pt, b: Pt, p: Pt) -> bool {
    p.x >= a.x.min(b.x) && p.x <= a.x.max(b.x) && p.y >= a.y.min(b.y) && p.y <= a.y.max(b.y)
}

/// Two segments share a point (touching counts).
fn segments_meet(a: Pt, b: Pt, c: Pt, d: Pt) -> bool {
    let (o1, o2) = (orientation(a, b, c), orientation(a, b, d));
    let (o3, o4) = (orientation(c, d, a), orientation(c, d, b));
    if o1 * o2 < 0.0 && o3 * o4 < 0.0 {
        return true;
    }
    (o1 == 0.0 && within(a, b, c))
        || (o2 == 0.0 && within(a, b, d))
        || (o3 == 0.0 && within(c, d, a))
        || (o4 == 0.0 && within(c, d, b))
}

/// The path of a lasso, in document coordinates. A point is kept only once the pointer has moved
/// `min_step` from the last kept one (the caller gives 2 screen pixels, as document units), and
/// the path is capped at `MAX_POINTS`. The pointer itself always closes the region, kept or not.
/// Both numbers are ours to change.
#[derive(Debug, Clone, PartialEq)]
pub struct Path {
    points: Vec<Pt>,
    tip: Pt,
}

impl Path {
    pub fn start(p: Pt) -> Self {
        Self {
            points: vec![p],
            tip: p,
        }
    }

    pub fn push(&mut self, p: Pt, min_step: f64) {
        self.tip = p;
        let last = self.points.last().copied().unwrap_or(p);
        let (dx, dy) = (p.x - last.x, p.y - last.y);
        if dx * dx + dy * dy < min_step * min_step {
            return;
        }
        self.points.push(p);
        if self.points.len() > MAX_POINTS {
            self.thin();
        }
    }

    /// Drops every second point, keeping the first and the last.
    fn thin(&mut self) {
        let last = self.points.last().copied();
        let mut index = 0;
        self.points.retain(|_| {
            index += 1;
            (index - 1) % 2 == 0
        });
        if let Some(last) = last
            && self.points.last() != Some(&last)
        {
            self.points.push(last);
        }
    }

    /// The points kept so far, from the press.
    pub fn points(&self) -> &[Pt] {
        &self.points
    }

    /// The region the path closes: the kept points and the pointer, joined back to the press.
    pub fn region(&self) -> Region {
        let mut points = self.points.clone();
        if points.last() != Some(&self.tip) {
            points.push(self.tip);
        }
        Region::new(points)
    }
}

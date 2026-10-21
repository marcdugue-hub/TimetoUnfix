//! Where a created Base, or a group of copies that holds Bases, goes when the non-overlap rule is
//! on (foundations, design D6; clipboard, design D3).
//!
//! The click is kept when it is free. Otherwise the new group is pushed away from the footprint
//! it would overlap, along the line from the center of that footprint to the click, as little as
//! it takes to leave the padding. The group moves as one rigid body: its polygons are those of its
//! Bases and of the members that come with them, and every one of them keeps the padding. Existing
//! shapes never move. Everything here is a pure function of its inputs, so the same document and
//! click always give the same place.

use crate::geometry::{Bounds, Poly, Pt, polygon_bounds, polygon_gap, pt};

/// The gap left between the footprint of an existing Base and a created Base (document units).
/// Ours to change; it applies to creation only, dragging stops at exact contact.
pub const PADDING: f64 = 16.0;
/// Pushes tried before falling back to the right of everything.
pub const MAX_ROUNDS: usize = 16;
/// The search stops when the interval left is shorter than this (document units).
const PRECISION: f64 = 0.01;
const FIRST_STEP: f64 = 1.0;
/// 2^40 units is far beyond any document; the search cannot run away.
const MAX_DOUBLINGS: usize = 40;

/// The outline polygon of a Base and the polygons of its members.
#[derive(Debug, Clone)]
pub struct Footprint {
    pub parts: Vec<Poly>,
}

impl Footprint {
    fn bounds(&self) -> Bounds {
        let all: Vec<Pt> = self.parts.iter().flatten().copied().collect();
        polygon_bounds(&all)
    }

    /// True when any polygon of the candidate group is closer than the padding to any part (or
    /// overlaps it).
    fn blocks(&self, candidate: &[Poly]) -> bool {
        candidate.iter().any(|poly| {
            let candidate_bounds = polygon_bounds(poly);
            self.parts.iter().any(|part| {
                let b = polygon_bounds(part);
                // Far apart on one axis: the polygons cannot be closer than the padding.
                let dx = (b.min_x - candidate_bounds.max_x).max(candidate_bounds.min_x - b.max_x);
                let dy = (b.min_y - candidate_bounds.max_y).max(candidate_bounds.min_y - b.max_y);
                dx.max(dy) < PADDING && polygon_gap(poly, part) < PADDING
            })
        })
    }
}

fn first_blocking<'a>(obstacles: &'a [Footprint], candidate: &[Poly]) -> Option<&'a Footprint> {
    obstacles.iter().find(|o| o.blocks(candidate))
}

/// The center where a created Base, or a group of copies, goes. `shape_at` gives the polygons of
/// the group centered on a point (the center of the box that holds them all), one for a created
/// Base; `obstacles` are the footprints of the existing Bases in paint order.
pub fn place(click: Pt, shape_at: impl Fn(Pt) -> Vec<Poly>, obstacles: &[Footprint]) -> Pt {
    let mut center = click;
    for _ in 0..MAX_ROUNDS {
        let Some(blocker) = first_blocking(obstacles, &shape_at(center)) else {
            return center;
        };
        center = push_clear(center, blocker, &shape_at);
    }
    if first_blocking(obstacles, &shape_at(center)).is_none() {
        return center;
    }
    fallback(click, &shape_at, obstacles)
}

/// Moves the center along the ray from the middle of `blocker` until the footprint is cleared:
/// doubles the step until a free position is found, then bisects back to the first free one.
fn push_clear(center: Pt, blocker: &Footprint, shape_at: &impl Fn(Pt) -> Vec<Poly>) -> Pt {
    let b = blocker.bounds();
    let from = pt((b.min_x + b.max_x) / 2.0, (b.min_y + b.max_y) / 2.0);
    let (vx, vy) = (center.x - from.x, center.y - from.y);
    let len = libm::sqrt(vx * vx + vy * vy);
    // A click exactly on the center has no direction: push to the right.
    let (ux, uy) = if len == 0.0 {
        (1.0, 0.0)
    } else {
        (vx / len, vy / len)
    };
    let at = |t: f64| pt(center.x + ux * t, center.y + uy * t);
    let free = |t: f64| !blocker.blocks(&shape_at(at(t)));
    let mut blocked = 0.0;
    let mut step = FIRST_STEP;
    for _ in 0..MAX_DOUBLINGS {
        if free(step) {
            let (mut lo, mut hi) = (blocked, step);
            while hi - lo > PRECISION {
                let mid = (lo + hi) / 2.0;
                if free(mid) {
                    hi = mid;
                } else {
                    lo = mid;
                }
            }
            return at(hi);
        }
        blocked = step;
        step *= 2.0;
    }
    at(step)
}

/// To the right of the union of all footprints, at the height of the click.
fn fallback(click: Pt, shape_at: &impl Fn(Pt) -> Vec<Poly>, obstacles: &[Footprint]) -> Pt {
    let right = obstacles
        .iter()
        .map(|o| o.bounds().max_x)
        .fold(f64::NEG_INFINITY, f64::max);
    // Half the width of the new group, read from its polygons centered on the click.
    let all: Vec<Pt> = shape_at(click).into_iter().flatten().collect();
    let own = polygon_bounds(&all);
    let half = (own.max_x - own.min_x) / 2.0;
    pt(right + PADDING + half, click.y)
}

//! Where a created Base, or a group of copies that holds Bases, goes when the non-overlap rule is
//! on (foundations, design D6; clipboard, design D3; base-placement, design D1).
//!
//! The click is kept when it is free. Otherwise the new group stands to the right of the Bases it
//! would overlap, its top edge on the top edge of the footprint of the first one in paint order,
//! with the padding as a gap; if that place meets another Base it goes further right along the
//! same top line, to the first free place. The group moves as one rigid body: its polygons are
//! those of its Bases and of the members that come with them, and every one of them keeps the
//! padding. Existing shapes never move. Everything here is a pure function of its inputs, so the
//! same document and click always give the same place.

use crate::geometry::{Bounds, Poly, Pt, polygon_bounds, polygon_gap};

/// The gap left between the footprint of an existing Base and a created Base (document units).
/// Ours to change; it applies to creation only, dragging stops at exact contact.
pub const PADDING: f64 = 16.0;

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

/// The center where a created Base, or a group of copies, goes. `shape_at` gives the polygons of
/// the group centered on a point (the center of the box that holds them all), one for a created
/// Base; `obstacles` are the footprints of the existing Bases in paint order.
pub fn place(click: Pt, shape_at: impl Fn(Pt) -> Vec<Poly>, obstacles: &[Footprint]) -> Pt {
    let own = shape_at(click);
    let mut blockers: Vec<&Footprint> = obstacles.iter().filter(|o| o.blocks(&own)).collect();
    if blockers.is_empty() {
        return click;
    }
    let own_bounds = polygon_bounds(&own.iter().flatten().copied().collect::<Vec<Pt>>());
    // The first Base in paint order gives the line the new group stands on, aligned on the top of
    // its footprint, which an overhanging member may raise.
    let top = blockers[0].bounds().min_y;
    let dy = top - own_bounds.min_y;
    let mut left = right_of(&blockers) + PADDING;
    let at = |left: f64| Pt {
        x: click.x + (left - own_bounds.min_x),
        y: click.y + dy,
    };
    let mut candidate = at(left);
    // Each round clears at least the Base that gave the left edge, so one round per obstacle is
    // the most the search can need; the cap only guards the loop.
    for _ in 0..=obstacles.len() {
        blockers = obstacles
            .iter()
            .filter(|o| o.blocks(&shape_at(candidate)))
            .collect();
        if blockers.is_empty() {
            return candidate;
        }
        left = right_of(&blockers) + PADDING;
        candidate = at(left);
    }
    candidate
}

/// The right edge of the rightmost of these footprints.
fn right_of(blockers: &[&Footprint]) -> f64 {
    blockers
        .iter()
        .map(|o| o.bounds().max_x)
        .fold(f64::NEG_INFINITY, f64::max)
}

/// How the shapes of one placement are laid out around the anchor (image-import, design D4;
/// unfix-cards, design D4). The button and the drop use the cascade, a card at a time the stack,
/// a deck of cards the grid.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Layout {
    /// Shape `i` is centered `i * step` to the right of and below the anchor.
    Cascade { step: f64 },
    /// A cascade whose anchor is first shifted by `step` for as long as a shape of the same kind
    /// has its center on it: the next card of a series of clicks, a moved card leaving its place
    /// free.
    Stack { step: f64 },
    /// The shapes fill rows of `columns` cells, a cell being the largest shape, with `gap`
    /// between the cells. The grid is centered on the anchor, and each shape on its cell.
    Grid { columns: usize, gap: f64 },
}

/// The size an image of a picture of `w` by `h` takes: reduced when its longer side is over `max`
/// so that the longer side is `max` and the ratio is kept, never enlarged, and never under 1 on a
/// side (image-import, design D4).
pub fn fit_longer_side(w: f64, h: f64, max: f64) -> (f64, f64) {
    let longer = w.max(h);
    if longer <= max {
        return (w, h);
    }
    let scale = max / longer;
    ((w * scale).max(1.0), (h * scale).max(1.0))
}

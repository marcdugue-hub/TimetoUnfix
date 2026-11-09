//! The arithmetic of a resize: which handle, how a pointer movement and the modifiers change a
//! box (rich-post-it, spec `shape-resize`, design D8). Rotation 0 only; linear arithmetic in
//! `f64`, so the result is the same on every platform.

use crate::geometry::{Pt, pt};

/// One of the eight handles of a box.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Handle {
    Tl,
    T,
    Tr,
    R,
    Br,
    B,
    Bl,
    L,
}

impl Handle {
    /// The corners first, then the edges: a corner wins over an edge when both are hit.
    pub const CORNERS: [Handle; 4] = [Handle::Tl, Handle::Tr, Handle::Br, Handle::Bl];
    pub const EDGES: [Handle; 4] = [Handle::T, Handle::R, Handle::B, Handle::L];

    /// The sides the handle moves, on each axis: -1 for left or top, 1 for right or bottom, 0 for
    /// an axis the handle does not change.
    pub(crate) fn sides(self) -> (f64, f64) {
        match self {
            Handle::Tl => (-1.0, -1.0),
            Handle::T => (0.0, -1.0),
            Handle::Tr => (1.0, -1.0),
            Handle::R => (1.0, 0.0),
            Handle::Br => (1.0, 1.0),
            Handle::B => (0.0, 1.0),
            Handle::Bl => (-1.0, 1.0),
            Handle::L => (-1.0, 0.0),
        }
    }

    pub fn is_corner(self) -> bool {
        let (sx, sy) = self.sides();
        sx != 0.0 && sy != 0.0
    }

    /// True when the handle moves the top or the bottom edge: a corner, or the top or the
    /// bottom middle. The left and right middle handles change the width only (free-text,
    /// design D3).
    pub fn changes_height(self) -> bool {
        self.sides().1 != 0.0
    }
}

/// An axis-aligned box in document units.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

impl Rect {
    /// The point of the box a handle sits on.
    pub fn handle_point(&self, handle: Handle) -> Pt {
        let (sx, sy) = handle.sides();
        pt(
            self.x + self.w * (sx + 1.0) / 2.0,
            self.y + self.h * (sy + 1.0) / 2.0,
        )
    }
}

/// The limits of a resize: the smallest width and height the box may have, and the ratio, width
/// over height, that the box keeps (1 for a star, investment-stars design D3; 2 for a team stamp,
/// teaming-options design D3), or `None` for a free box.
#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub min_w: f64,
    pub min_h: f64,
    pub ratio: Option<f64>,
    /// The ratio, width over height, that Shift forces on a corner (a free shape, shapes-core
    /// design D6), or `None` for a kind where Shift keeps the ratio the box has.
    pub shift_ratio: Option<f64>,
}

/// The box after dragging `handle` of `start` by `delta` (document units), with the modifiers.
///
/// - The opposite corner or edge stays where it is; with `alt` the center does.
/// - With `shift` on a corner the ratio of `start` is kept and the dragged corner follows the
///   pointer projected on the diagonal. Shift does nothing on an edge.
/// - With `limits.ratio` the box keeps that ratio, with or without Shift: a corner follows the
///   diagonal, an edge gives the size on its axis and the other axis grows equally on both sides
///   of its centre.
/// - The size never goes below the limits and the box never flips: the dragged side stops.
pub fn resized(
    start: Rect,
    handle: Handle,
    delta: Pt,
    shift: bool,
    alt: bool,
    limits: Limits,
) -> Rect {
    let (sx, sy) = handle.sides();
    let factor = if alt { 2.0 } else { 1.0 };
    let (w, h) = if let Some(ratio) = limits.ratio {
        let w = ratio_width(start, handle, delta, alt, limits, ratio);
        (w, w / ratio)
    } else if let Some(ratio) = limits.shift_ratio.filter(|_| shift && handle.is_corner()) {
        // Shift forces the proportion of the kind (a free shape, shapes-core design D6): the
        // larger of the width and the height the pointer gives, read in the proportion.
        let asked_w = start.w + sx * delta.x * factor;
        let asked_h = start.h + sy * delta.y * factor;
        let w = asked_w
            .max(asked_h * ratio)
            .max(limits.min_w)
            .max(limits.min_h * ratio);
        (w, w / ratio)
    } else if shift && handle.is_corner() && start.w > 0.0 && start.h > 0.0 {
        // The diagonal from the anchor (the opposite corner, or the center) to the dragged corner.
        let half = if alt { 0.5 } else { 1.0 };
        let (dx, dy) = (sx * start.w * half, sy * start.h * half);
        let (ux, uy) = (dx + delta.x, dy + delta.y);
        let along = (ux * dx + uy * dy) / (dx * dx + dy * dy);
        let smallest = (limits.min_w / start.w).max(limits.min_h / start.h);
        let scale = along.max(smallest);
        (start.w * scale, start.h * scale)
    } else {
        (
            (start.w + sx * delta.x * factor).max(limits.min_w),
            (start.h + sy * delta.y * factor).max(limits.min_h),
        )
    };
    let place = |origin: f64, size_before: f64, size: f64, side: f64| {
        if alt || (limits.ratio.is_some() && side == 0.0) {
            // About the centre: Alt, or the axis an edge handle does not drag on a kept ratio.
            origin + size_before / 2.0 - size / 2.0
        } else if side < 0.0 {
            origin + size_before - size
        } else {
            origin
        }
    };
    Rect {
        x: place(start.x, start.w, w, sx),
        y: place(start.y, start.h, h, sy),
        w,
        h,
    }
}

/// The width a box of the ratio takes: along the diagonal for a corner, on the axis of the handle
/// for an edge (with Alt the movement counts twice, about the centre), never under the larger
/// minimum once both are read in the ratio. The height is the width over the ratio.
fn ratio_width(
    start: Rect,
    handle: Handle,
    delta: Pt,
    alt: bool,
    limits: Limits,
    ratio: f64,
) -> f64 {
    let (sx, sy) = handle.sides();
    let floor_w = limits.min_w.max(limits.min_h * ratio);
    if handle.is_corner() {
        // A box that is not at the ratio (a file written by hand) starts from the mean of its
        // sides read in the ratio.
        let base_h = (start.w / ratio + start.h) / 2.0;
        let base_w = base_h * ratio;
        if base_h <= 0.0 {
            return floor_w;
        }
        let half = if alt { 0.5 } else { 1.0 };
        let (dx, dy) = (sx * base_w * half, sy * base_h * half);
        let (ux, uy) = (dx + delta.x, dy + delta.y);
        let along = (ux * dx + uy * dy) / (dx * dx + dy * dy);
        (base_w * along).max(floor_w)
    } else {
        let factor = if alt { 2.0 } else { 1.0 };
        let asked = if sx != 0.0 {
            start.w + sx * delta.x * factor
        } else {
            (start.h + sy * delta.y * factor) * ratio
        };
        asked.max(floor_w)
    }
}

// ---------------------------------------------------------------- the members of a resized Base

/// The factors a Base resize applies to its members: the new size over the old one, on each axis.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Scale {
    pub sx: f64,
    pub sy: f64,
}

impl Scale {
    /// The factors from the box of the Base before the gesture to the one it has now. A Base of no
    /// size (a data error) has no factor: its members keep their size.
    pub fn between(start: Rect, next: Rect) -> Self {
        Self {
            sx: if start.w > 0.0 { next.w / start.w } else { 1.0 },
            sy: if start.h > 0.0 { next.h / start.h } else { 1.0 },
        }
    }
}

/// A member's box scaled with the Base: its place relative to the origin of the Base and its size
/// both take the factors.
pub fn scale_box(before: Rect, start: Rect, next: Rect, scale: Scale) -> Rect {
    Rect {
        x: next.x + (before.x - start.x) * scale.sx,
        y: next.y + (before.y - start.y) * scale.sy,
        w: before.w * scale.sx,
        h: before.h * scale.sy,
    }
}

/// A member that cannot be resized (the avatar): its center follows the scale, its size stays.
pub fn scale_fixed_center(before: Rect, start: Rect, next: Rect, scale: Scale) -> Rect {
    let center = scale_box(before, start, next, scale);
    Rect {
        x: center.x + center.w / 2.0 - before.w / 2.0,
        y: center.y + center.h / 2.0 - before.h / 2.0,
        w: before.w,
        h: before.h,
    }
}

/// A resizable member: `scale_box` with the size floored at the minimum of its kind. A member that
/// reaches its minimum stops shrinking but keeps following the Base by its center.
pub fn scale_member(
    before: Rect,
    start: Rect,
    next: Rect,
    scale: Scale,
    min_w: f64,
    min_h: f64,
) -> Rect {
    let scaled = scale_box(before, start, next, scale);
    let w = scaled.w.max(min_w);
    let h = scaled.h.max(min_h);
    Rect {
        x: scaled.x + scaled.w / 2.0 - w / 2.0,
        y: scaled.y + scaled.h / 2.0 - h / 2.0,
        w,
        h,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const START: Rect = Rect {
        x: 100.0,
        y: 100.0,
        w: 200.0,
        h: 100.0,
    };
    const FREE: Limits = Limits {
        min_w: 60.0,
        min_h: 60.0,
        ratio: None,
        shift_ratio: None,
    };
    /// The limits of a star: a square that stops at 16 by 16 (investment-stars, design D3).
    const SQUARE: Limits = Limits {
        min_w: 16.0,
        min_h: 16.0,
        ratio: Some(1.0),
        shift_ratio: None,
    };
    /// The limits of a team stamp: two to one, stopping at 32 by 16 (teaming-options, design D3).
    const TWO_TO_ONE: Limits = Limits {
        min_w: 32.0,
        min_h: 16.0,
        ratio: Some(2.0),
        shift_ratio: None,
    };
    const TEAM: Rect = Rect {
        x: 100.0,
        y: 100.0,
        w: 56.0,
        h: 28.0,
    };
    const STAR: Rect = Rect {
        x: 100.0,
        y: 100.0,
        w: 28.0,
        h: 28.0,
    };

    // Spec `shapes`, "Shift forces the canonical proportion on a corner while resizing"
    // (shapes-core, design D6).

    /// A free shape of 160 by 100 at (100, 100).
    const OVAL: Rect = Rect {
        x: 100.0,
        y: 100.0,
        w: 160.0,
        h: 100.0,
    };
    /// The limits of a free shape whose Shift forces a square box.
    const FORCED: Limits = Limits {
        min_w: 20.0,
        min_h: 20.0,
        ratio: None,
        shift_ratio: Some(1.0),
    };

    #[test]
    fn shift_on_a_corner_forces_the_ratio() {
        let r = resized(OVAL, Handle::Br, pt(40.0, 10.0), true, false, FORCED);
        assert_eq!(
            r,
            Rect {
                x: 100.0,
                y: 100.0,
                w: 200.0,
                h: 200.0
            }
        );
        // The top-left corner pulls the other way and the bottom-right corner (260, 200) stays.
        let r = resized(OVAL, Handle::Tl, pt(-20.0, 0.0), true, false, FORCED);
        assert_eq!(
            r,
            Rect {
                x: 80.0,
                y: 20.0,
                w: 180.0,
                h: 180.0
            }
        );
    }

    #[test]
    fn shift_and_alt_force_the_ratio_about_the_centre() {
        let r = resized(OVAL, Handle::Br, pt(40.0, 10.0), true, true, FORCED);
        assert_eq!(
            r,
            Rect {
                x: 60.0,
                y: 30.0,
                w: 240.0,
                h: 240.0
            }
        );
    }

    #[test]
    fn shift_on_an_edge_ignores_the_forced_ratio() {
        let r = resized(OVAL, Handle::R, pt(40.0, 0.0), true, false, FORCED);
        assert_eq!(
            r,
            Rect {
                x: 100.0,
                y: 100.0,
                w: 200.0,
                h: 100.0
            }
        );
    }

    #[test]
    fn a_box_with_the_ratio_keeps_it() {
        let square = Rect {
            x: 100.0,
            y: 100.0,
            w: 100.0,
            h: 100.0,
        };
        let r = resized(square, Handle::Br, pt(20.0, 5.0), true, false, FORCED);
        assert_eq!((r.w, r.h), (120.0, 120.0));
        let r = resized(square, Handle::Br, pt(0.0, 0.0), true, false, FORCED);
        assert_eq!(r, square);
    }

    #[test]
    fn a_handle_sits_on_a_corner_or_the_middle_of_an_edge() {
        assert_eq!(START.handle_point(Handle::Tl), pt(100.0, 100.0));
        assert_eq!(START.handle_point(Handle::T), pt(200.0, 100.0));
        assert_eq!(START.handle_point(Handle::Br), pt(300.0, 200.0));
        assert_eq!(START.handle_point(Handle::L), pt(100.0, 150.0));
    }

    #[test]
    fn the_opposite_side_stays() {
        let r = resized(START, Handle::Tl, pt(-20.0, -10.0), false, false, FREE);
        assert_eq!(
            r,
            Rect {
                x: 80.0,
                y: 90.0,
                w: 220.0,
                h: 110.0
            }
        );
    }

    #[test]
    fn alt_keeps_the_center() {
        let r = resized(START, Handle::R, pt(40.0, 99.0), false, true, FREE);
        assert_eq!(
            r,
            Rect {
                x: 60.0,
                y: 100.0,
                w: 280.0,
                h: 100.0
            }
        );
    }

    #[test]
    fn the_limits_stop_the_dragged_side() {
        let r = resized(START, Handle::L, pt(900.0, 0.0), false, false, FREE);
        assert_eq!(
            r,
            Rect {
                x: 240.0,
                y: 100.0,
                w: 60.0,
                h: 100.0
            }
        );
    }

    #[test]
    fn shift_projects_on_the_diagonal() {
        let r = resized(START, Handle::Br, pt(100.0, 10.0), true, false, FREE);
        assert!((r.w / r.h - 2.0).abs() < 1e-12);
        assert_eq!((r.x, r.y), (100.0, 100.0));
    }

    #[test]
    fn shift_does_not_go_below_the_limits() {
        let r = resized(START, Handle::Br, pt(-900.0, -900.0), true, false, FREE);
        assert!((r.w / r.h - 2.0).abs() < 1e-12);
        assert!(r.w >= 60.0 && r.h >= 60.0);
        assert_eq!((r.x, r.y), (100.0, 100.0));
    }

    // ------------------------------------------------------------ the square (investment-stars)

    #[test]
    fn a_square_corner_follows_the_diagonal() {
        // 40 right and 10 down: the projection on the diagonal of a square is (40 + 10) / 2 = 25.
        let r = resized(STAR, Handle::Br, pt(40.0, 10.0), false, false, SQUARE);
        assert!((r.w - 53.0).abs() < 1e-9, "{r:?}");
        assert!((r.w - r.h).abs() < 1e-12, "{r:?}");
        assert_eq!((r.x, r.y), (100.0, 100.0), "the opposite corner stays");
        // A top left corner keeps the bottom right corner in place.
        let r = resized(STAR, Handle::Tl, pt(-20.0, -4.0), false, false, SQUARE);
        assert!((r.w - r.h).abs() < 1e-12, "{r:?}");
        assert!((r.x + r.w - 128.0).abs() < 1e-9 && (r.y + r.h - 128.0).abs() < 1e-9);
        // With Alt the centre stays.
        let r = resized(STAR, Handle::Br, pt(10.0, 10.0), false, true, SQUARE);
        assert!(
            (r.w - r.h).abs() < 1e-12 && (r.x + r.w / 2.0 - 114.0).abs() < 1e-9,
            "{r:?}"
        );
    }

    #[test]
    fn a_square_edge_grows_the_other_axis_on_both_sides() {
        // The right edge 20 to the right: 48 by 48, the left edge and the vertical centre stay.
        let r = resized(STAR, Handle::R, pt(20.0, 7.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (48.0, 48.0));
        assert_eq!(r.x, 100.0);
        assert!((r.y + r.h / 2.0 - 114.0).abs() < 1e-12, "{r:?}");
        // The bottom edge: the top edge and the horizontal centre stay.
        let r = resized(STAR, Handle::B, pt(5.0, 12.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (40.0, 40.0));
        assert_eq!(r.y, 100.0);
        assert!((r.x + r.w / 2.0 - 114.0).abs() < 1e-12, "{r:?}");
        // The left edge keeps the right edge; the top edge keeps the bottom one.
        let r = resized(STAR, Handle::L, pt(-12.0, 0.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (40.0, 40.0));
        assert!((r.x + r.w - 128.0).abs() < 1e-12);
        let r = resized(STAR, Handle::T, pt(0.0, -12.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (40.0, 40.0));
        assert!((r.y + r.h - 128.0).abs() < 1e-12);
    }

    #[test]
    fn a_square_stops_at_its_minimum() {
        let r = resized(STAR, Handle::Br, pt(-900.0, -900.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (16.0, 16.0));
        assert_eq!((r.x, r.y), (100.0, 100.0), "the top left corner stays");
        let r = resized(STAR, Handle::R, pt(-900.0, 0.0), false, false, SQUARE);
        assert_eq!((r.w, r.h), (16.0, 16.0));
        assert_eq!(r.x, 100.0);
        assert!((r.y + r.h / 2.0 - 114.0).abs() < 1e-12, "{r:?}");
    }

    #[test]
    fn a_square_ignores_shift() {
        for handle in [Handle::Br, Handle::Tl, Handle::R, Handle::T] {
            let delta = pt(33.0, -17.0);
            assert_eq!(
                resized(STAR, handle, delta, true, false, SQUARE),
                resized(STAR, handle, delta, false, false, SQUARE),
                "{handle:?}"
            );
        }
    }

    // ------------------------------------------------------ two to one (teaming-options)

    #[test]
    fn a_two_to_one_corner_follows_the_diagonal() {
        // 40 right and 10 down: the projection on the diagonal (56, 28) is 6440 / 3920 = 1.643.
        let r = resized(TEAM, Handle::Br, pt(40.0, 10.0), false, false, TWO_TO_ONE);
        assert!((r.w - 56.0 * 6440.0 / 3920.0).abs() < 1e-9, "{r:?}");
        assert!((r.w / r.h - 2.0).abs() < 1e-12, "{r:?}");
        assert_eq!((r.x, r.y), (100.0, 100.0), "the opposite corner stays");
        // A top left corner keeps the bottom right corner in place.
        let r = resized(TEAM, Handle::Tl, pt(-20.0, -4.0), false, false, TWO_TO_ONE);
        assert!((r.w / r.h - 2.0).abs() < 1e-12, "{r:?}");
        assert!((r.x + r.w - 156.0).abs() < 1e-9 && (r.y + r.h - 128.0).abs() < 1e-9);
        // With Alt the centre stays.
        let r = resized(TEAM, Handle::Br, pt(10.0, 5.0), false, true, TWO_TO_ONE);
        assert!((r.w / r.h - 2.0).abs() < 1e-12, "{r:?}");
        assert!((r.x + r.w / 2.0 - 128.0).abs() < 1e-9, "{r:?}");
        assert!((r.y + r.h / 2.0 - 114.0).abs() < 1e-9, "{r:?}");
    }

    #[test]
    fn a_two_to_one_side_grows_the_other_axis_on_both_sides() {
        // The right edge 20 to the right: 76 by 38, the left edge and the vertical centre stay.
        let r = resized(TEAM, Handle::R, pt(20.0, 7.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (76.0, 38.0));
        assert_eq!(r.x, 100.0);
        assert!((r.y + r.h / 2.0 - 114.0).abs() < 1e-12, "{r:?}");
        // The bottom edge 10 down: 76 by 38, the top edge and the horizontal centre stay.
        let r = resized(TEAM, Handle::B, pt(5.0, 10.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (76.0, 38.0));
        assert_eq!(r.y, 100.0);
        assert!((r.x + r.w / 2.0 - 128.0).abs() < 1e-12, "{r:?}");
        // The left edge keeps the right edge; the top edge keeps the bottom one.
        let r = resized(TEAM, Handle::L, pt(-20.0, 0.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (76.0, 38.0));
        assert!((r.x + r.w - 156.0).abs() < 1e-12);
        let r = resized(TEAM, Handle::T, pt(0.0, -10.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (76.0, 38.0));
        assert!((r.y + r.h - 128.0).abs() < 1e-12);
    }

    #[test]
    fn a_two_to_one_stops_at_its_minimum() {
        let r = resized(
            TEAM,
            Handle::Br,
            pt(-900.0, -900.0),
            false,
            false,
            TWO_TO_ONE,
        );
        assert_eq!((r.w, r.h), (32.0, 16.0));
        assert_eq!((r.x, r.y), (100.0, 100.0), "the top left corner stays");
        let r = resized(TEAM, Handle::R, pt(-900.0, 0.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (32.0, 16.0));
        assert_eq!(r.x, 100.0);
        let r = resized(TEAM, Handle::B, pt(0.0, -900.0), false, false, TWO_TO_ONE);
        assert_eq!((r.w, r.h), (32.0, 16.0));
        assert_eq!(r.y, 100.0);
        assert!((r.x + r.w / 2.0 - 128.0).abs() < 1e-12, "{r:?}");
    }

    #[test]
    fn a_two_to_one_ignores_shift() {
        for handle in [Handle::Br, Handle::Tl, Handle::R, Handle::T] {
            let delta = pt(33.0, -17.0);
            assert_eq!(
                resized(TEAM, handle, delta, true, false, TWO_TO_ONE),
                resized(TEAM, handle, delta, false, false, TWO_TO_ONE),
                "{handle:?}"
            );
        }
    }

    // ------------------------------------------------------------ the members of a Base

    fn box4(x: f64, y: f64, w: f64, h: f64) -> Rect {
        Rect { x, y, w, h }
    }

    #[test]
    fn scale_box_takes_the_factors_of_the_base() {
        let next = box4(100.0, 100.0, 400.0, 200.0);
        let scale = Scale::between(START, next);
        assert_eq!(scale, Scale { sx: 2.0, sy: 2.0 });
        let member = box4(150.0, 130.0, 40.0, 20.0);
        assert_eq!(
            scale_box(member, START, next, scale),
            box4(200.0, 160.0, 80.0, 40.0)
        );
    }

    #[test]
    fn a_member_keeps_its_relative_place() {
        // The Base grows by 2.5 across and by 3 down: the factors differ.
        let next = box4(100.0, 100.0, 500.0, 300.0);
        let scale = Scale::between(START, next);
        assert_eq!(scale, Scale { sx: 2.5, sy: 3.0 });
        let member = box4(140.0, 120.0, 40.0, 20.0);
        let scaled = scale_box(member, START, next, scale);
        assert_eq!(scaled, box4(200.0, 160.0, 100.0, 60.0));
        let relative = |f: f64, origin: f64, size: f64| (f - origin) / size;
        assert!(
            (relative(scaled.x, next.x, next.w) - relative(member.x, START.x, START.w)).abs()
                < 1e-12
        );
        assert!(
            (relative(scaled.y, next.y, next.h) - relative(member.y, START.y, START.h)).abs()
                < 1e-12
        );
    }

    #[test]
    fn an_avatar_keeps_its_size_and_scales_its_center() {
        let next = box4(100.0, 100.0, 400.0, 200.0);
        let scale = Scale::between(START, next);
        // 20 by 20 at (200, 140): its center is 110 and 50 from the origin of the Base.
        let avatar = box4(200.0, 140.0, 20.0, 20.0);
        let moved = scale_fixed_center(avatar, START, next, scale);
        assert_eq!((moved.w, moved.h), (20.0, 20.0));
        assert!((moved.x + moved.w / 2.0 - 320.0).abs() < 1e-9, "{moved:?}");
        assert!((moved.y + moved.h / 2.0 - 200.0).abs() < 1e-9, "{moved:?}");
    }

    #[test]
    fn a_member_stops_at_its_minimum() {
        // The Base shrinks ten times across and not down: the bar would be 4 by 20.
        let next = box4(100.0, 100.0, 20.0, 100.0);
        let scale = Scale::between(START, next);
        let member = box4(120.0, 130.0, 40.0, 20.0);
        let floored = scale_member(member, START, next, scale, 40.0, 10.0);
        assert_eq!((floored.w, floored.h), (40.0, 20.0));
        // Its center is the scaled one: the width may not go below the minimum, the place does.
        let center_x = 100.0 + (140.0 - 100.0) * 0.1;
        assert!(
            (floored.x + floored.w / 2.0 - center_x).abs() < 1e-9,
            "{floored:?}"
        );
        assert!((floored.y - 130.0).abs() < 1e-9, "{floored:?}");
        // Both axes at their minimum.
        let both = scale_member(member, START, next, scale, 40.0, 40.0);
        assert_eq!((both.w, both.h), (40.0, 40.0));
    }

    #[test]
    fn a_zero_size_base_does_not_divide() {
        let empty = box4(10.0, 20.0, 0.0, 0.0);
        let next = box4(0.0, 0.0, 10.0, 10.0);
        let scale = Scale::between(empty, next);
        assert_eq!(scale, Scale { sx: 1.0, sy: 1.0 });
        let member = box4(1.0, 1.0, 2.0, 2.0);
        for b in [
            scale_box(member, empty, next, scale),
            scale_fixed_center(member, empty, next, scale),
            scale_member(member, empty, next, scale, 40.0, 40.0),
        ] {
            assert!(
                b.x.is_finite() && b.y.is_finite() && b.w.is_finite() && b.h.is_finite(),
                "{b:?}"
            );
        }
    }
}

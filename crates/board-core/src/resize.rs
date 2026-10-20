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
    fn sides(self) -> (f64, f64) {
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

/// The limits of a resize: the smallest width and height the box may have.
#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub min_w: f64,
    pub min_h: f64,
}

/// The box after dragging `handle` of `start` by `delta` (document units), with the modifiers.
///
/// - The opposite corner or edge stays where it is; with `alt` the center does.
/// - With `shift` on a corner the ratio of `start` is kept and the dragged corner follows the
///   pointer projected on the diagonal. Shift does nothing on an edge.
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
    let (w, h) = if shift && handle.is_corner() && start.w > 0.0 && start.h > 0.0 {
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
        if alt {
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
    };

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
}

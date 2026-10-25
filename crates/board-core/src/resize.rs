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

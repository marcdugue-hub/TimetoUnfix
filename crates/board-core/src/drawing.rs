//! The box of a free shape drawn by a drag of its tool (spec `shapes`, "A drag with a shape tool
//! draws the shape"; shapes-core, design D5 and D6): a pure function of the press, the pointer,
//! Shift, the proportion Shift forces, the minimum size and the magnet.

use crate::geometry::Pt;
use crate::grid;

/// A box in document units: its top-left corner and its size.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct DrawnBox {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// The box drawn from `press` to `pointer`: the two corners normalised to a positive box, on the
/// grid with the magnet, with the proportion `ratio` (width over height) when Shift is held, and
/// never smaller than `min`, grown from the press corner towards the pointer.
pub fn drawn_box(
    press: Pt,
    pointer: Pt,
    shift: bool,
    ratio: f64,
    min: (f64, f64),
    snap: bool,
) -> DrawnBox {
    // With the magnet the press corner is on the grid, and so is the pointer corner unless Shift
    // gives the box its proportion.
    let a = if snap { on_grid(press) } else { press };
    let b = if snap && !shift {
        on_grid(pointer)
    } else {
        pointer
    };
    // The box extends from the press corner towards the pointer, on each axis, and is grown to
    // the minimum in that direction. Shift takes the larger of the two sides read in the
    // proportion.
    let (dw, dh) = ((b.x - a.x).abs(), (b.y - a.y).abs());
    let (w, h) = if shift {
        let w = dw.max(dh * ratio).max(min.0).max(min.1 * ratio);
        (w, w / ratio)
    } else {
        (dw.max(min.0), dh.max(min.1))
    };
    let x = if b.x >= a.x { a.x } else { a.x - w };
    let y = if b.y >= a.y { a.y } else { a.y - h };
    DrawnBox { x, y, w, h }
}

/// A point on the nearest dot of the grid.
fn on_grid(p: Pt) -> Pt {
    Pt {
        x: grid::snap(p.x),
        y: grid::snap(p.y),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geometry::pt;

    const MIN: (f64, f64) = (20.0, 20.0);

    fn boxed(x: f64, y: f64, w: f64, h: f64) -> DrawnBox {
        DrawnBox { x, y, w, h }
    }

    /// A drag with a shape tool draws the shape › A drag draws the box between the press and the
    /// pointer.
    #[test]
    fn a_drag_draws_the_box_between_the_press_and_the_pointer() {
        let b = drawn_box(pt(300.0, 300.0), pt(460.0, 400.0), false, 1.0, MIN, false);
        assert_eq!(b, boxed(300.0, 300.0, 160.0, 100.0));
    }

    /// A drag with a shape tool draws the shape › A drag up and to the left draws the same kind of
    /// box.
    #[test]
    fn a_drag_up_and_to_the_left_is_not_mirrored() {
        let b = drawn_box(pt(500.0, 400.0), pt(380.0, 300.0), false, 1.0, MIN, false);
        assert_eq!(b, boxed(380.0, 300.0, 120.0, 100.0));
    }

    /// A drag with a shape tool draws the shape › A tiny drag gives the minimum size.
    #[test]
    fn a_tiny_drag_gives_the_minimum_size() {
        let b = drawn_box(pt(300.0, 300.0), pt(306.0, 305.0), false, 1.0, MIN, false);
        assert_eq!(b, boxed(300.0, 300.0, 20.0, 20.0));
        // Grown from the press corner towards the pointer.
        let b = drawn_box(pt(300.0, 300.0), pt(296.0, 297.0), false, 1.0, MIN, false);
        assert_eq!(b, boxed(280.0, 280.0, 20.0, 20.0));
    }

    /// A drag with a shape tool draws the shape › The magnet puts both corners on the grid.
    #[test]
    fn the_magnet_puts_both_corners_on_the_grid() {
        let b = drawn_box(pt(303.0, 297.0), pt(471.0, 389.0), false, 1.0, MIN, true);
        assert_eq!(b, boxed(300.0, 300.0, 180.0, 80.0));
    }

    // Spec `shapes`, "Shift forces the canonical proportion while drawing".

    const TRIANGLE: f64 = 1.154_700_538_379_251_5;

    #[test]
    fn shift_draws_a_circle() {
        let b = drawn_box(pt(300.0, 300.0), pt(380.0, 420.0), true, 1.0, MIN, false);
        assert_eq!(b, boxed(300.0, 300.0, 120.0, 120.0));
    }

    #[test]
    fn shift_draws_a_square() {
        let b = drawn_box(pt(300.0, 300.0), pt(400.0, 360.0), true, 1.0, MIN, false);
        assert_eq!(b, boxed(300.0, 300.0, 100.0, 100.0));
    }

    #[test]
    fn shift_draws_a_square_diamond() {
        let b = drawn_box(pt(300.0, 300.0), pt(400.0, 340.0), true, 1.0, MIN, false);
        assert_eq!(b, boxed(300.0, 300.0, 100.0, 100.0));
    }

    #[test]
    fn shift_draws_an_equilateral_triangle() {
        let b = drawn_box(
            pt(300.0, 300.0),
            pt(420.0, 360.0),
            true,
            TRIANGLE,
            MIN,
            false,
        );
        assert_eq!((b.x, b.y, b.w), (300.0, 300.0, 120.0));
        assert!((b.h - 103.92).abs() < 0.01, "{b:?}");
    }

    #[test]
    fn shift_towards_the_top_left_keeps_the_press_corner() {
        let b = drawn_box(pt(500.0, 500.0), pt(440.0, 380.0), true, 1.0, MIN, false);
        assert_eq!(b, boxed(380.0, 380.0, 120.0, 120.0));
    }

    #[test]
    fn shift_with_the_magnet_snaps_the_press_corner_only() {
        let b = drawn_box(pt(303.0, 297.0), pt(387.0, 371.0), true, 1.0, MIN, true);
        assert_eq!(b, boxed(300.0, 300.0, 87.0, 87.0));
    }
}

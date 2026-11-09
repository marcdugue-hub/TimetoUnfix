//! The box of a free shape drawn by a drag of its tool (spec `shapes`, "A drag with a shape tool
//! draws the shape"; shapes-core, design D5 and D6): a pure function of the press, the pointer,
//! Shift, the proportion Shift forces, the minimum size and the magnet.

use crate::geometry::Pt;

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
    _press: Pt,
    _pointer: Pt,
    _shift: bool,
    _ratio: f64,
    _min: (f64, f64),
    _snap: bool,
) -> DrawnBox {
    todo!()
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
}

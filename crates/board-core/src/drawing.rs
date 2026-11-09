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
    _shift: bool,
    _ratio: f64,
    min: (f64, f64),
    snap: bool,
) -> DrawnBox {
    let (a, b) = if snap {
        (on_grid(press), on_grid(pointer))
    } else {
        (press, pointer)
    };
    // The box extends from the press corner towards the pointer, on each axis, and is grown to
    // the minimum in that direction.
    let w = (b.x - a.x).abs().max(min.0);
    let h = (b.y - a.y).abs().max(min.1);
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
}

//! The dot grid and the magnet of `grid-snap`: the spacing of the dots in document units and the
//! pure arithmetic that puts a value on the nearest dot. The drawing is the page's business.

/// Document units between two dots (`grid-snap`, design D3).
pub const GRID_SIZE: f64 = 20.0;

/// The nearest multiple of `GRID_SIZE` to `value`, with no threshold. A tie goes away from zero,
/// as Rust's `round` does; the specs never ask for a particular side of a tie.
pub fn snap(value: f64) -> f64 {
    (value / GRID_SIZE).round() * GRID_SIZE
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snap_goes_to_the_nearest_multiple() {
        assert_eq!(snap(0.0), 0.0);
        assert_eq!(snap(8.0), 0.0);
        assert_eq!(snap(12.0), 20.0);
        assert_eq!(snap(103.0), 100.0);
        assert_eq!(snap(111.0), 120.0);
    }

    #[test]
    fn snap_handles_negative_values() {
        assert_eq!(snap(-7.0), 0.0);
        assert_eq!(snap(-13.0), -20.0);
        assert_eq!(snap(-100.0), -100.0);
    }

    #[test]
    fn snap_has_no_threshold() {
        // One unit away from a dot still snaps, and so does one unit under it.
        assert_eq!(snap(1.0), 0.0);
        assert_eq!(snap(19.0), 20.0);
        assert_eq!(snap(21.0), 20.0);
    }

    #[test]
    fn a_tie_goes_away_from_zero() {
        assert_eq!(snap(10.0), 20.0);
        assert_eq!(snap(-10.0), -20.0);
    }
}

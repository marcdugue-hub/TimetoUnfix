//! The alignment guides of `alignment-guides`: the pure arithmetic of the six lines of a box, the
//! per-axis snap onto the lines of the other shapes, the coincidences a guide is drawn for, the
//! correction of a dragged edge and the size match of a resize. No clock, no random source and no
//! page: the gestures decide which lines feed it, the page only draws what it returns.

use crate::delta::{Guide, GuideAxis, GuideBox, SizeGuide};
use crate::geometry::{Bounds, Pt, pt};

/// Screen pixels within which a line or a dragged edge snaps to a reference line.
pub const GUIDE_THRESHOLD: f64 = 6.0;
/// Screen pixels of margin at each end of a guide.
pub const GUIDE_MARGIN: f64 = 8.0;
/// Document units within which two lines count as coincident.
pub const GUIDE_TOLERANCE: f64 = 0.01;

/// The axis-aligned box of a box placed at `(x, y)`, its rotation ignored.
pub fn bounds(x: f64, y: f64, w: f64, h: f64) -> Bounds {
    Bounds {
        min_x: x,
        min_y: y,
        max_x: x + w,
        max_y: y + h,
    }
}

/// The box moved by `(dx, dy)`.
pub fn translated(b: &Bounds, dx: f64, dy: f64) -> Bounds {
    Bounds {
        min_x: b.min_x + dx,
        min_y: b.min_y + dy,
        max_x: b.max_x + dx,
        max_y: b.max_y + dy,
    }
}

/// The smallest box holding both.
pub fn union(a: Bounds, b: Bounds) -> Bounds {
    Bounds {
        min_x: a.min_x.min(b.min_x),
        min_y: a.min_y.min(b.min_y),
        max_x: a.max_x.max(b.max_x),
        max_y: a.max_y.max(b.max_y),
    }
}

/// The three vertical (left, center, right) and the three horizontal (top, middle, bottom) lines of
/// an axis-aligned box.
pub fn lines(b: &Bounds) -> ([f64; 3], [f64; 3]) {
    let x = (b.min_x + b.max_x) / 2.0;
    let y = (b.min_y + b.max_y) / 2.0;
    ([b.min_x, x, b.max_x], [b.min_y, y, b.max_y])
}

/// The shift each axis takes, `Some` exactly when a reference line was within the threshold. A
/// distance of zero is a candidate of its own, so the caller can tell it from no candidate.
pub fn shift_axes(moved: &Bounds, refs: &[Bounds], threshold: f64) -> (Option<f64>, Option<f64>) {
    let (v, h) = lines(moved);
    let refs_v: Vec<[f64; 3]> = refs.iter().map(|r| lines(r).0).collect();
    let refs_h: Vec<[f64; 3]> = refs.iter().map(|r| lines(r).1).collect();
    let shift_x = axis_shift_on(&v, &refs_v, threshold);
    let shift_y = axis_shift_on(&h, &refs_h, threshold);
    (shift_x, shift_y)
}

/// The shift of a line set, as a distance to add to the moved box.
fn axis_shift_on(lines: &[f64; 3], refs: &[[f64; 3]], threshold: f64) -> Option<f64> {
    let mut best: Option<(f64, f64, f64)> = None; // distance, target, line
    for line in lines {
        for r in refs {
            for target in r {
                let distance = (target - line).abs();
                if distance > threshold {
                    continue;
                }
                best = Some(match best {
                    None => (distance, *target, *line),
                    Some((d, t, l)) => {
                        if distance < d - f64::EPSILON
                            || ((distance - d).abs() <= f64::EPSILON && *target < t)
                        {
                            (distance, *target, *line)
                        } else {
                            (d, t, l)
                        }
                    }
                });
            }
        }
    }
    best.map(|(_, target, line)| target - line)
}

/// The offset that puts a line of `moved` on the nearest reference line on each axis, when the
/// distance is at most `threshold`; zero on an axis with no candidate.
pub fn shift(moved: &Bounds, refs: &[Bounds], threshold: f64) -> Pt {
    let (x, y) = shift_axes(moved, refs, threshold);
    pt(x.unwrap_or(0.0), y.unwrap_or(0.0))
}

/// True when the two boxes touch along a vertical line: one's left side is the other's right side
/// and their heights overlap. Such a coincidence is the contact of two shapes, owned by the
/// non-overlap rule, never a guide.
fn touches_vertically(a: &Bounds, b: &Bounds) -> bool {
    ((a.min_x - b.max_x).abs() <= GUIDE_TOLERANCE || (a.max_x - b.min_x).abs() <= GUIDE_TOLERANCE)
        && a.min_y < b.max_y - GUIDE_TOLERANCE
        && b.min_y < a.max_y - GUIDE_TOLERANCE
}

/// True when the two boxes touch along a horizontal line.
fn touches_horizontally(a: &Bounds, b: &Bounds) -> bool {
    ((a.min_y - b.max_y).abs() <= GUIDE_TOLERANCE || (a.max_y - b.min_y).abs() <= GUIDE_TOLERANCE)
        && a.min_x < b.max_x - GUIDE_TOLERANCE
        && b.min_x < a.max_x - GUIDE_TOLERANCE
}

/// The span of a guide that joins `boxes` on the cross axis, the margin included.
fn span(axis: GuideAxis, at: f64, boxes: Bounds, margin: f64) -> Guide {
    match axis {
        GuideAxis::Vertical => Guide {
            axis,
            at,
            from: boxes.min_y - margin,
            to: boxes.max_y + margin,
        },
        GuideAxis::Horizontal => Guide {
            axis,
            at,
            from: boxes.min_x - margin,
            to: boxes.max_x + margin,
        },
    }
}

/// Every coincidence between a line of `moved` and a line of a reference, one guide per axis and
/// coordinate, the span being the union of the boxes involved ± `margin`. A coincidence that is the
/// contact of the two boxes is not a guide: the non-overlap rule owns that line.
pub fn alignments(moved: &Bounds, refs: &[Bounds], margin: f64) -> Vec<Guide> {
    let (mv, mh) = lines(moved);
    let mut out = Vec::new();
    for (axis, moved_lines, vertical) in [
        (GuideAxis::Vertical, mv, true),
        (GuideAxis::Horizontal, mh, false),
    ] {
        for line in moved_lines {
            let mut involved: Option<Bounds> = None;
            for r in refs {
                let (v, h) = lines(r);
                let ref_lines = if vertical { v } else { h };
                let coincides = ref_lines
                    .iter()
                    .any(|l| (l - line).abs() <= GUIDE_TOLERANCE);
                let touches = if vertical {
                    touches_vertically(moved, r)
                } else {
                    touches_horizontally(moved, r)
                };
                if coincides && !touches {
                    involved = Some(involved.map_or(*r, |u| union(u, *r)));
                }
            }
            if let Some(boxes) = involved {
                out.push(span(axis, line, union(*moved, boxes), margin));
            }
        }
    }
    out
}

/// The correction a dragged edge takes on one axis: the nearest of the three reference lines of its
/// orientation, when it is at most `threshold`.
pub fn edge_shift(edge: f64, refs: [f64; 3], threshold: f64) -> Option<f64> {
    refs.iter()
        .map(|r| (*r - edge, *r))
        .filter(|(c, _)| c.abs() <= threshold)
        .min_by(|a, b| a.0.abs().total_cmp(&b.0.abs()).then(a.1.total_cmp(&b.1)))
        .map(|(correction, _)| correction)
}

/// The correction that gives a dragged size the size of a reference, with the distance it costs and
/// the index of that reference.
pub fn size_shift(size: f64, refs: &[f64], threshold: f64) -> Option<(f64, f64, usize)> {
    refs.iter()
        .enumerate()
        .map(|(index, r)| ((r - size).abs(), *r, index))
        .filter(|(distance, _, _)| *distance <= threshold)
        .min_by(|a, b| a.0.total_cmp(&b.0).then(a.1.total_cmp(&b.1)))
        .map(|(distance, reference, index)| (reference - size, distance, index))
}

/// The guides of the dragged edge of a resize, from the final box: one per reference box whose
/// line coincides with the edge, the span being the union of the final box and that reference box
/// ± `margin`. A contact coincidence is not a guide.
pub fn edge_guides(
    edge: f64,
    refs: &[Bounds],
    moved: &Bounds,
    margin: f64,
    vertical: bool,
) -> Vec<Guide> {
    let axis = if vertical {
        GuideAxis::Vertical
    } else {
        GuideAxis::Horizontal
    };
    let mut involved: Option<Bounds> = None;
    for r in refs {
        let (v, h) = lines(r);
        let ref_lines = if vertical { v } else { h };
        if !ref_lines
            .iter()
            .any(|l| (l - edge).abs() <= GUIDE_TOLERANCE)
        {
            continue;
        }
        let touches = if vertical {
            touches_vertically(moved, r)
        } else {
            touches_horizontally(moved, r)
        };
        if touches {
            continue;
        }
        involved = Some(involved.map_or(*r, |u| union(u, *r)));
    }
    involved
        .map(|boxes| vec![span(axis, edge, union(*moved, boxes), margin)])
        .unwrap_or_default()
}

/// The size markers of a match, for the resized box and the reference box.
pub fn size_guide(axis: GuideAxis, value: f64, a: &Bounds, b: &Bounds) -> SizeGuide {
    let guide_box = |g: &Bounds| GuideBox {
        x: g.min_x,
        y: g.min_y,
        w: g.max_x - g.min_x,
        h: g.max_y - g.min_y,
    };
    SizeGuide {
        axis,
        value,
        boxes: [guide_box(a), guide_box(b)],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geometry::{Bounds, pt};

    fn b(x: f64, y: f64, w: f64, h: f64) -> Bounds {
        Bounds {
            min_x: x,
            min_y: y,
            max_x: x + w,
            max_y: y + h,
        }
    }

    fn moved_shifted(moved: &Bounds, dx: f64, dy: f64) -> Bounds {
        Bounds {
            min_x: moved.min_x + dx,
            min_y: moved.min_y + dy,
            max_x: moved.max_x + dx,
            max_y: moved.max_y + dy,
        }
    }

    #[test]
    fn the_three_lines_of_a_box() {
        let (v, h) = lines(&b(100.0, 100.0, 300.0, 200.0));
        assert_eq!(v, [100.0, 250.0, 400.0]);
        assert_eq!(h, [100.0, 200.0, 300.0]);
    }

    #[test]
    fn the_shift_takes_the_smallest_distance_on_each_axis() {
        let moved = b(100.0, 100.0, 100.0, 100.0);
        // Its left edge is 4 to the left of the reference and its top edge 3 above it.
        let refs = [b(104.0, 103.0, 60.0, 60.0)];
        assert_eq!(shift(&moved, &refs, GUIDE_THRESHOLD), pt(4.0, 3.0));
        assert_eq!(
            shift_axes(&moved, &refs, GUIDE_THRESHOLD),
            (Some(4.0), Some(3.0))
        );
    }

    #[test]
    fn a_tie_keeps_both_alignments() {
        // The left edge is 4 from one reference's left and the centre 4 from another's: both
        // targets are at the same distance, and after the shift both lines coincide.
        let moved = b(100.0, 100.0, 100.0, 100.0);
        let refs = [b(104.0, 500.0, 10.0, 10.0), b(154.0, 500.0, 10.0, 10.0)];
        assert_eq!(shift(&moved, &refs, GUIDE_THRESHOLD), pt(4.0, 0.0));
        let guides = alignments(&moved_shifted(&moved, 4.0, 0.0), &refs, GUIDE_MARGIN);
        let at: Vec<f64> = guides.iter().map(|g| g.at).collect();
        assert_eq!(at, [104.0, 154.0]);
    }

    #[test]
    fn the_threshold_includes_its_bound() {
        let moved = b(100.0, 0.0, 100.0, 10.0);
        assert_eq!(
            shift(&moved, &[b(106.0, 0.0, 10.0, 10.0)], GUIDE_THRESHOLD),
            pt(6.0, 0.0)
        );
        assert_eq!(
            shift(&moved, &[b(106.01, 0.0, 10.0, 10.0)], GUIDE_THRESHOLD),
            pt(0.0, 0.0)
        );
    }

    #[test]
    fn negative_coordinates_align() {
        let moved = b(-100.0, -100.0, 100.0, 100.0);
        let refs = [b(-104.0, -97.0, 60.0, 60.0)];
        assert_eq!(shift(&moved, &refs, GUIDE_THRESHOLD), pt(-4.0, 3.0));
    }

    #[test]
    fn no_reference_means_no_shift() {
        let moved = b(100.0, 100.0, 100.0, 100.0);
        assert_eq!(shift(&moved, &[], GUIDE_THRESHOLD), pt(0.0, 0.0));
        assert_eq!(shift_axes(&moved, &[], GUIDE_THRESHOLD), (None, None));
    }

    #[test]
    fn a_vertical_guide_spans_both_boxes_plus_the_margin() {
        let moved = b(100.0, 100.0, 100.0, 40.0);
        let refs = [b(100.0, 200.0, 60.0, 40.0)];
        let guides = alignments(&moved, &refs, GUIDE_MARGIN);
        assert_eq!(guides.len(), 1);
        let g = &guides[0];
        assert_eq!(g.axis, GuideAxis::Vertical);
        assert_eq!(g.at, 100.0);
        assert_eq!((g.from, g.to), (92.0, 248.0));
    }

    #[test]
    fn a_horizontal_guide_spans_both_boxes_plus_the_margin() {
        let moved = b(100.0, 100.0, 40.0, 100.0);
        let refs = [b(200.0, 100.0, 40.0, 40.0)];
        let guides = alignments(&moved, &refs, GUIDE_MARGIN);
        assert_eq!(guides.len(), 1);
        let g = &guides[0];
        assert_eq!(g.axis, GuideAxis::Horizontal);
        assert_eq!(g.at, 100.0);
        assert_eq!((g.from, g.to), (92.0, 248.0));
    }

    #[test]
    fn an_edge_shift_returns_the_distance() {
        assert_eq!(edge_shift(304.0, [300.0, 350.0, 400.0], 6.0), Some(-4.0));
        assert_eq!(edge_shift(306.0, [300.0, 350.0, 400.0], 6.0), Some(-6.0));
        assert_eq!(edge_shift(306.01, [300.0, 350.0, 400.0], 6.0), None);
        // The nearest line wins, whichever side it is on.
        assert_eq!(edge_shift(348.0, [300.0, 350.0, 400.0], 6.0), Some(2.0));
    }

    #[test]
    fn a_size_shift_matches_a_larger_and_a_smaller_size() {
        assert_eq!(size_shift(196.0, &[220.0, 200.0], 6.0), Some((4.0, 4.0, 1)));
        assert_eq!(size_shift(204.0, &[200.0], 6.0), Some((-4.0, 4.0, 0)));
        assert_eq!(size_shift(207.0, &[200.0], 6.0), None);
    }

    #[test]
    fn a_size_guide_carries_both_boxes() {
        let a = b(100.0, 100.0, 200.0, 40.0);
        let r = b(400.0, 300.0, 200.0, 80.0);
        let g = size_guide(GuideAxis::Vertical, 200.0, &a, &r);
        assert_eq!(g.axis, GuideAxis::Vertical);
        assert_eq!(g.value, 200.0);
        assert_eq!(
            g.boxes,
            [
                GuideBox {
                    x: 100.0,
                    y: 100.0,
                    w: 200.0,
                    h: 40.0
                },
                GuideBox {
                    x: 400.0,
                    y: 300.0,
                    w: 200.0,
                    h: 80.0
                }
            ]
        );
    }
}

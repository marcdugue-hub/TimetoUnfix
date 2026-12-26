//! Editing the route of a right-angle connector (spec `connectors`, change
//! `edit-orthogonal-connectors`, design D3): pure functions on a route of points, start and end
//! included, that keep every segment horizontal or vertical. The gestures of
//! `editor_connector_path.rs` recompute from the route at the press at each move.

use crate::connectors::{Dir, STUB};
use crate::geometry::{Pt, pt};

/// Below this, two coordinates are the same.
const SAME: f64 = 1e-6;

fn same(a: Pt, b: Pt) -> bool {
    (a.x - b.x).abs() <= SAME && (a.y - b.y).abs() <= SAME
}

/// True when the segment from `a` to `b` is horizontal (a segment with no length is horizontal).
pub(super) fn is_horizontal(a: Pt, b: Pt) -> bool {
    (b.y - a.y).abs() <= (b.x - a.x).abs()
}

/// True when `b` lies on one horizontal or vertical line with `a` and `c`.
fn collinear(a: Pt, b: Pt, c: Pt) -> bool {
    ((a.x - b.x).abs() <= SAME && (b.x - c.x).abs() <= SAME)
        || ((a.y - b.y).abs() <= SAME && (b.y - c.y).abs() <= SAME)
}

/// True when `b` lies in the middle of a straight run from `a` to `c`, in one direction.
fn in_run(a: Pt, b: Pt, c: Pt) -> bool {
    collinear(a, b, c)
        && !same(a, b)
        && !same(b, c)
        && (b.x - a.x) * (c.x - b.x) >= 0.0
        && (b.y - a.y) * (c.y - b.y) >= 0.0
}

fn along(p: Pt, d: Dir, length: f64) -> Pt {
    let v = d.vector();
    pt(p.x + length * v.x, p.y + length * v.y)
}

/// The route with the segment `i` (from point `i` to point `i + 1`) moved by `d` across its axis,
/// and the number of points added before the moved segment. Each end of the segment that is an
/// elbow slides with it; an attached end of the connector (`start` or `end`, the direction its
/// anchor is left along) keeps a stub of `STUB` and gets a corner; a free end of the connector and
/// a point inserted on a straight run get a corner where they are.
pub(super) fn shift_segment(
    route: &[Pt],
    i: usize,
    d: f64,
    start: Option<Dir>,
    end: Option<Dir>,
) -> (Vec<Pt>, usize) {
    let last = route.len() - 1;
    let (a, b) = (route[i], route[i + 1]);
    let horizontal = is_horizontal(a, b);
    let moved = |p: Pt| {
        if horizontal {
            pt(p.x, p.y + d)
        } else {
            pt(p.x + d, p.y)
        }
    };
    // An interior point slides when its other segment is perpendicular to the moved one.
    let slides = |other: Pt, p: Pt| is_horizontal(other, p) != horizontal;
    let mut out: Vec<Pt> = route[..i].to_vec();
    let before = if i == 0 {
        match start {
            Some(dir) => {
                let s = along(a, dir, STUB);
                out.extend([a, s, moved(s)]);
                2
            }
            None => {
                out.extend([a, moved(a)]);
                1
            }
        }
    } else if slides(route[i - 1], a) {
        out.push(moved(a));
        0
    } else {
        out.extend([a, moved(a)]);
        1
    };
    if i + 1 == last {
        match end {
            Some(dir) => {
                let s = along(b, dir, STUB);
                out.extend([moved(s), s, b]);
            }
            None => out.extend([moved(b), b]),
        }
    } else if slides(route[i + 2], b) {
        out.push(moved(b));
    } else {
        out.extend([moved(b), b]);
    }
    out.extend_from_slice(&route[i + 2..]);
    (out, before)
}

/// The route with the elbow `i` moved to `p`: its two segments, each moved across its axis.
pub(super) fn move_elbow(
    route: &[Pt],
    i: usize,
    p: Pt,
    start: Option<Dir>,
    end: Option<Dir>,
) -> Vec<Pt> {
    let across = |a: Pt, b: Pt, at: Pt| {
        if is_horizontal(a, b) {
            p.y - at.y
        } else {
            p.x - at.x
        }
    };
    let d = across(route[i - 1], route[i], route[i]);
    let (first, added) = shift_segment(route, i - 1, d, start, end);
    let j = i + added;
    let d = across(first[j], first[j + 1], first[j]);
    shift_segment(&first, j, d, start, end).0
}

/// The route with the point `i`, inserted on a straight run from the point before it to the point
/// after it, moved to `p` by an orthogonal detour: along the run up to the level of `p`, to `p`,
/// parallel to the run up to the level of the next point, and back to it.
pub(super) fn detour(route: &[Pt], i: usize, p: Pt) -> Vec<Pt> {
    let (q, n) = (route[i - 1], route[i + 1]);
    let (level, parallel) = if is_horizontal(q, route[i]) {
        (pt(p.x, q.y), pt(n.x, p.y))
    } else {
        (pt(q.x, p.y), pt(p.x, n.y))
    };
    let mut out = route[..i].to_vec();
    out.extend([level, p, parallel]);
    out.extend_from_slice(&route[i + 1..]);
    out
}

/// True when the interior point `i` lies in the middle of a straight run (a point the user
/// inserted), false for an elbow.
pub(super) fn is_inserted(route: &[Pt], i: usize) -> bool {
    in_run(route[i - 1], route[i], route[i + 1])
}

/// The route without the interior point `i`: its neighbours joined by one segment when they are
/// aligned, else by the opposite corner of the rectangle they span.
pub(super) fn remove_point(route: &[Pt], i: usize) -> Vec<Pt> {
    let (a, removed, b) = (route[i - 1], route[i], route[i + 1]);
    let mut out = route[..i].to_vec();
    if (a.x - b.x).abs() > SAME && (a.y - b.y).abs() > SAME {
        let (c1, c2) = (pt(a.x, b.y), pt(b.x, a.y));
        out.push(if same(removed, c1) { c2 } else { c1 });
    }
    out.extend_from_slice(&route[i + 1..]);
    out
}

/// The route that still leaves each attached end along its direction: when the first (last)
/// segment runs across the direction, a stub of `STUB` is added and the next (previous) point
/// moves to its level.
pub(super) fn ends_kept(route: &[Pt], start: Option<Dir>, end: Option<Dir>) -> Vec<Pt> {
    let mut out = route.to_vec();
    if let Some(d) = start
        && out.len() >= 3
        && is_horizontal(out[0], out[1]) != matches!(d, Dir::Left | Dir::Right)
    {
        let s = along(out[0], d, STUB);
        if matches!(d, Dir::Left | Dir::Right) {
            out[1].x = s.x;
        } else {
            out[1].y = s.y;
        }
        out.insert(1, s);
    }
    let n = out.len();
    if let Some(d) = end
        && n >= 3
        && is_horizontal(out[n - 2], out[n - 1]) != matches!(d, Dir::Left | Dir::Right)
    {
        let s = along(out[n - 1], d, STUB);
        if matches!(d, Dir::Left | Dir::Right) {
            out[n - 2].x = s.x;
        } else {
            out[n - 2].y = s.y;
        }
        out.insert(n - 1, s);
    }
    out
}

/// The follow rule (design D5): `route` as it was last drawn, its ends moved to `start` and `end`.
/// The point next to each end takes the end's coordinate across the axis of the segment that
/// joined them, with the points that lay on one straight line with it along that axis (a point
/// inserted on the first or last segment and the elbow after it), the other points stay, and an
/// attached end whose direction no longer lies along
/// that axis gets a stub (`ends_kept`). When the stored end was not in line with its point (a
/// file that holds stale ends), a point already in line with the new end stays, and otherwise the
/// axis is the one across the next segment, else the direction of the end.
pub(super) fn followed(
    route: &[Pt],
    start: Pt,
    end: Pt,
    start_dir: Option<Dir>,
    end_dir: Option<Dir>,
) -> Vec<Pt> {
    let mut out = route.to_vec();
    let last = out.len() - 1;
    let slide = |old: Pt, new: Pt, p: &mut Pt, next: Option<Pt>, dir: Option<Dir>| {
        let horizontal = if (old.y - p.y).abs() <= SAME {
            true
        } else if (old.x - p.x).abs() <= SAME {
            false
        } else if (new.x - p.x).abs() <= SAME || (new.y - p.y).abs() <= SAME {
            return None;
        } else if let Some(n) = next.filter(|n| !same(*n, *p)) {
            !is_horizontal(*p, n)
        } else if let Some(d) = dir {
            matches!(d, Dir::Left | Dir::Right)
        } else {
            is_horizontal(new, *p)
        };
        if horizontal {
            p.y = new.y;
        } else {
            p.x = new.x;
        }
        Some(horizontal)
    };
    // The points after `i` (in the order of `chain`) that lay on its line along the slide move
    // with it, so that no segment of the run turns diagonal.
    let carry =
        |out: &mut [Pt], i: usize, horizontal: bool, chain: &mut dyn Iterator<Item = usize>| {
            for k in chain {
                if horizontal && (route[k].y - route[i].y).abs() <= SAME {
                    out[k].y = out[i].y;
                } else if !horizontal && (route[k].x - route[i].x).abs() <= SAME {
                    out[k].x = out[i].x;
                } else {
                    break;
                }
            }
        };
    let next = (last > 2).then(|| route[2]);
    if let Some(h) = slide(route[0], start, &mut out[1], next, start_dir) {
        carry(&mut out, 1, h, &mut (2..last));
    }
    let previous = (last > 2).then(|| out[last - 2]);
    if let Some(h) = slide(route[last], end, &mut out[last - 1], previous, end_dir) {
        carry(&mut out, last - 1, h, &mut (1..last - 1).rev());
    }
    out[0] = start;
    out[last] = end;
    ends_kept(&out, start_dir, end_dir)
}

/// The route `after` without the points left on their neighbour, in the middle of a straight run
/// or where the route turns back on itself, except the two ends, `keep` (the dragged point) and
/// the points that lay in the middle of a straight run in `before` (points the user inserted).
pub(super) fn simplified(before: &[Pt], after: &[Pt], keep: Option<Pt>) -> Vec<Pt> {
    let inserted: Vec<Pt> = (1..before.len().saturating_sub(1))
        .filter(|&j| is_inserted(before, j))
        .map(|j| before[j])
        .collect();
    let kept = |p: Pt| keep.is_some_and(|k| same(k, p)) || inserted.iter().any(|q| same(*q, p));
    let mut out = after.to_vec();
    loop {
        let drop = (1..out.len().saturating_sub(1)).find(|&k| {
            let (a, b, c) = (out[k - 1], out[k], out[k + 1]);
            !kept(b) && (same(a, b) || same(b, c) || collinear(a, b, c))
        });
        match drop {
            Some(k) => {
                out.remove(k);
            }
            None => return out,
        }
    }
}

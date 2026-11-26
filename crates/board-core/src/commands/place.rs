//! Where an element made or moved inside a container goes (change `agent-commands`, design D4):
//! the first place free of the elements of its family there, nearest to the centre in a Crew or a
//! Forum, row by row from the top in a Base or a Turf, else the centre of the container. The rules
//! read the role, the family and the hit area of the definitions, never a key.

use board_model::{Document, Family, HitArea, Shape, ShapeId, definition};

use crate::geometry::{Pt, pt};
use crate::membership::{effective_role, parent_for};

/// The step of the grid of candidate centres, and the space kept around the elements of the same
/// family, in document units.
const STEP: f64 = 4.0;
const SPACE: f64 = 4.0;

/// An axis-aligned box: x, y, w, h.
type Rect = (f64, f64, f64, f64);

/// The box inside a container where its members are placed: the rectangle inscribed in the ellipse
/// of a container hit by its outline (a Base), otherwise its box inset by the space.
fn inner_box(c: &Shape) -> Rect {
    if effective_role(c).hit == HitArea::Outline {
        let (w, h) = (c.w / 2f64.sqrt(), c.h / 2f64.sqrt());
        (c.x + (c.w - w) / 2.0, c.y + (c.h - h) / 2.0, w, h)
    } else {
        (
            c.x + SPACE,
            c.y + SPACE,
            c.w - 2.0 * SPACE,
            c.h - 2.0 * SPACE,
        )
    }
}

/// The candidate values of the centre of a box of `size` on one axis of `inner` (its start and its
/// length), and the centre of the container on that axis when the box does not fit.
fn axis(start: f64, length: f64, size: f64, centre: f64) -> Vec<f64> {
    if size > length {
        return vec![centre];
    }
    let (first, last) = (start + size / 2.0, start + length - size / 2.0);
    let count = ((last - first) / STEP).floor() as usize;
    (0..=count).map(|i| first + i as f64 * STEP).collect()
}

fn overlaps(a: Rect, b: Rect) -> bool {
    a.0 < b.0 + b.2 && b.0 < a.0 + a.2 && a.1 < b.1 + b.3 && b.1 < a.1 + a.3
}

/// The centre a shape of `family` and `size` takes inside the container `container`, when it is
/// inserted at `index` of the paint order (design D4). `skip` is a shape that does not count as an
/// obstacle (the moved shape itself).
pub fn free_centre(
    doc: &Document,
    container: &Shape,
    family: Option<Family>,
    size: (f64, f64),
    index: usize,
    skip: &[ShapeId],
) -> Pt {
    let (w, h) = size;
    let centre = pt(
        container.x + container.w / 2.0,
        container.y + container.h / 2.0,
    );
    let inner = inner_box(container);
    let xs = axis(inner.0, inner.2, w, centre.x);
    let ys = axis(inner.1, inner.3, h, centre.y);
    let mut candidates: Vec<Pt> = Vec::with_capacity(xs.len() * ys.len());
    for &y in &ys {
        for &x in &xs {
            candidates.push(pt(x, y));
        }
    }
    let peer = effective_role(container).peer;
    // Right before left and top before bottom on a tie: the larger coordinate first on x, the
    // smaller first on y.
    let side = |p: &Pt| (-(p.x - centre.x).signum(), p.y);
    if peer {
        candidates.sort_by(|a, b| {
            let da = (a.x - centre.x).powi(2) + (a.y - centre.y).powi(2);
            let db = (b.x - centre.x).powi(2) + (b.y - centre.y).powi(2);
            da.total_cmp(&db)
                .then(side(a).0.total_cmp(&side(b).0))
                .then(a.y.total_cmp(&b.y))
        });
    } else {
        candidates.sort_by(|a, b| {
            a.y.total_cmp(&b.y)
                .then((a.x - centre.x).abs().total_cmp(&(b.x - centre.x).abs()))
                .then(side(a).0.total_cmp(&side(b).0))
        });
    }
    let obstacles: Vec<Rect> = doc
        .shapes
        .iter()
        .filter(|s| {
            s.parent.as_ref() == Some(&container.id)
                && !skip.contains(&s.id)
                && definition(&s.kind).map(|d| d.family) == family
        })
        .map(|s| (s.x, s.y, s.w, s.h))
        .collect();
    candidates
        .into_iter()
        .find(|c| {
            let grown = (
                c.x - w / 2.0 - SPACE,
                c.y - h / 2.0 - SPACE,
                w + 2.0 * SPACE,
                h + 2.0 * SPACE,
            );
            !obstacles.iter().any(|o| overlaps(grown, *o))
                && parent_for(doc, index, *c).as_ref() == Some(&container.id)
        })
        .unwrap_or(centre)
}

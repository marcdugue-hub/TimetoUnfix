//! The connectors in the editor (spec `connectors`, connectors-model design D6, D7 and D11): the
//! route of a connector is derived data, settled after every input from its ends and the boxes
//! of the shapes they are attached to, never a history operation; a moved connector moves its
//! free ends; an opened document turns its dangling attachments into free ends.

use std::collections::BTreeSet;

use board_model::{
    Connector, Document, End, HitArea, Knot, ManualPath, Route, Shape, ShapeId, definition,
};

use super::Editor;
use super::connector_elbow::followed;
use crate::connectors::{
    EndGeom, anchor_direction, anchor_point, outward, route_bounds, route_with_path,
};
use crate::geometry::{BoxSpec, Pt, pt, rect_polygon};
use crate::rotation;

/// True when the kind of the shape is hit on its line: a connector (design D2). Read from the role,
/// never from the key.
pub(crate) fn is_line(s: &Shape) -> bool {
    definition(&s.kind).is_some_and(|d| d.role.hit == HitArea::Line)
}

/// True when a connector may be attached to the shape (design D2).
fn connectable(s: &Shape) -> bool {
    definition(&s.kind).is_some_and(|d| d.connectable)
}

/// The geometry of an end on the shapes of a page: on its anchor when it is attached to a shape
/// of the page, at its point otherwise.
pub(crate) fn end_geom(shapes: &[Shape], end: &End) -> EndGeom {
    let target = end
        .attachment()
        .and_then(|(id, anchor)| Some((shapes.iter().find(|s| &s.id == id)?, anchor)));
    match target {
        Some((s, anchor)) => {
            let b = BoxSpec {
                x: s.x,
                y: s.y,
                w: s.w,
                h: s.h,
                rotation: rotation::shape_radians(s),
            };
            let primitive =
                definition(&s.kind).map_or(board_model::Primitive::Rect, |d| d.primitive);
            EndGeom {
                point: anchor_point(primitive, &b, anchor),
                dir: Some(anchor_direction(b.rotation, anchor)),
                outline: Some(rect_polygon(&b)),
                normal: Some(outward(b.rotation, anchor)),
            }
        }
        None => EndGeom {
            point: pt(end.x, end.y),
            dir: None,
            outline: None,
            normal: None,
        },
    }
}

/// The connector shape `s` settled on the shapes of its page: each attached end on its anchor, the
/// route computed again and the box of the route as the box of the shape.
pub(crate) fn settled(shapes: &[Shape], s: &Shape) -> Option<Shape> {
    let c = s.connector.as_ref()?;
    let start = end_geom(shapes, &c.from);
    let end = end_geom(shapes, &c.to);
    let waypoints = followed_waypoints(c, &start, &end);
    let points = route_with_path(&start, &end, c.route, c.path.as_ref(), waypoints.as_deref());
    let b = route_bounds(c.route, &points);
    let at = |e: &End, g: &EndGeom| End {
        x: g.point.x,
        y: g.point.y,
        ..e.clone()
    };
    Some(Shape {
        x: b.min_x,
        y: b.min_y,
        w: b.max_x - b.min_x,
        h: b.max_y - b.min_y,
        connector: Some(Connector {
            from: at(&c.from, &start),
            to: at(&c.to, &end),
            points: points.iter().map(|p| [p.x, p.y]).collect(),
            waypoints,
            ..c.clone()
        }),
        ..s.clone()
    })
}

/// The waypoints of the right-angle connector `c` kept in line with its ends at `start` and `end`
/// by the follow rule (edit-orthogonal-connectors, design D5), from the route as it was last
/// drawn (its ends as stored when it holds none).
fn followed_waypoints(c: &Connector, start: &EndGeom, end: &EndGeom) -> Option<Vec<[f64; 2]>> {
    let w = c.waypoints.as_ref().filter(|_| c.route == Route::Elbow)?;
    let at = |p: &[f64; 2]| pt(p[0], p[1]);
    let mut route = vec![c.points.first().map_or(pt(c.from.x, c.from.y), at)];
    route.extend(w.iter().map(at));
    route.push(c.points.last().map_or(pt(c.to.x, c.to.y), at));
    let route = followed(&route, start.point, end.point, start.dir, end.dir);
    Some(
        route[1..route.len() - 1]
            .iter()
            .map(|p| [p.x, p.y])
            .collect(),
    )
}

/// Settles the connectors of the current page that `affected` names (design D6) and returns the
/// ids of those that changed.
fn settle_page(doc: &mut Document, affected: impl Fn(&Shape) -> bool) -> Vec<ShapeId> {
    let mut changed = Vec::new();
    for index in 0..doc.shapes.len() {
        let s = &doc.shapes[index];
        if s.connector.is_none() || !affected(s) {
            continue;
        }
        if let Some(next) = settled(&doc.shapes, s)
            && next != *s
        {
            changed.push(next.id.clone());
            doc.shapes[index] = next;
        }
    }
    changed
}

/// Settles every connector of every page, the current page left current: what an open and a seed
/// do, so that the routes of a document are right on every page (design D6 and D11).
pub(crate) fn settle_document(doc: &mut Document) {
    let current = doc.current_page;
    for index in 0..doc.pages.len() {
        doc.switch_to(index);
        settle_page(doc, |_| true);
    }
    doc.switch_to(current);
}

/// The normalisation of the ends of an opened page (design D11): an attached end whose shape is
/// not on the page or is not connectable, or whose anchor is missing, becomes a free end at its
/// point; a shape of a line kind that holds no readable connector gets two free ends at the
/// corners of its box, top left to bottom right; a manual path on a route that is not a curve and
/// waypoints on a route that is not a right angle are dropped. In memory only, never a step.
pub(crate) fn normalise_ends(doc: &mut Document) {
    let held: BTreeSet<ShapeId> = doc
        .shapes
        .iter()
        .filter(|s| connectable(s))
        .map(|s| s.id.clone())
        .collect();
    for s in doc.shapes.iter_mut().filter(|s| is_line(s)) {
        let c = s.connector.get_or_insert_with(|| Connector {
            from: free_end(s.x, s.y),
            to: free_end(s.x + s.w, s.y + s.h),
            route: Route::Elbow,
            points: Vec::new(),
            start_head: None,
            end_head: None,
            label_at: None,
            path: None,
            waypoints: None,
        });
        // A manual path belongs to a curve only (edit-bezier-connectors, design D1).
        if c.route != Route::Curve {
            c.path = None;
        }
        // Waypoints belong to a right-angle route only (edit-orthogonal-connectors, design D1).
        if c.route != Route::Elbow {
            c.waypoints = None;
        }
        for end in [&mut c.from, &mut c.to] {
            let kept = end.attachment().is_some_and(|(id, _)| held.contains(id));
            if !kept {
                end.shape = None;
                end.anchor = None;
            }
        }
    }
}

fn free_end(x: f64, y: f64) -> End {
    End {
        x,
        y,
        shape: None,
        anchor: None,
    }
}

/// The connectors of the current page with an end attached to one of `removed` (design D9): a
/// deletion takes them with the shapes, in the same step.
pub(crate) fn attached_to(doc: &Document, removed: &BTreeSet<ShapeId>) -> Vec<ShapeId> {
    doc.shapes
        .iter()
        .filter(|s| {
            s.connector.as_ref().is_some_and(|c| {
                c.ends()
                    .into_iter()
                    .filter_map(End::attachment)
                    .any(|(id, _)| removed.contains(id))
            })
        })
        .map(|s| s.id.clone())
        .collect()
}

/// The ends of a copied connector given to the copies (design D10): an end attached to a shape that
/// `map` gives a copy of is attached to that copy, at the same anchor; any other end becomes free
/// at its point.
pub(crate) fn remap_ends(c: &mut Connector, map: impl Fn(&ShapeId) -> Option<ShapeId>) {
    for end in [&mut c.from, &mut c.to] {
        match end.shape.as_ref().and_then(&map) {
            Some(copy) if end.anchor.is_some() => end.shape = Some(copy),
            _ => {
                end.shape = None;
                end.anchor = None;
            }
        }
    }
}

/// The connector of a moved shape, its ends and its route moved by the offset (design D7). The
/// attached ends are put back on their anchors by the next settle, so that only the free ends
/// move.
pub(crate) fn moved(c: &Connector, offset: Pt) -> Connector {
    let shift = |e: &End| End {
        x: e.x + offset.x,
        y: e.y + offset.y,
        ..e.clone()
    };
    Connector {
        from: shift(&c.from),
        to: shift(&c.to),
        points: c
            .points
            .iter()
            .map(|p| [p[0] + offset.x, p[1] + offset.y])
            .collect(),
        // The knots of a manual path move with it; their handles are relative (edit-bezier-
        // connectors, design D6).
        path: c.path.as_ref().map(|path| ManualPath {
            knots: path
                .knots
                .iter()
                .map(|k| Knot {
                    x: k.x + offset.x,
                    y: k.y + offset.y,
                    ..k.clone()
                })
                .collect(),
            ..path.clone()
        }),
        // The points of a manual right-angle route move with it (edit-orthogonal-connectors,
        // design D5).
        waypoints: c.waypoints.as_ref().map(|w| {
            w.iter()
                .map(|p| [p[0] + offset.x, p[1] + offset.y])
                .collect()
        }),
        ..c.clone()
    }
}

impl Editor {
    /// Settles the connectors of the current page after an input (design D6): every connector
    /// that changed itself or has an end attached to a shape that changed, or every one after a
    /// reset. Derived data like the legend: never a history operation, and the document is not
    /// marked modified. A changed connector is reported in the delta.
    pub(super) fn settle_connectors(&mut self) {
        if !self.reset && self.dirty.is_empty() {
            return;
        }
        let reset = self.reset;
        let dirty = &self.dirty;
        let changed = settle_page(&mut self.doc, |s| {
            reset
                || dirty.contains(&s.id)
                || s.connector.as_ref().is_some_and(|c| {
                    c.ends()
                        .into_iter()
                        .filter_map(End::attachment)
                        .any(|(id, _)| dirty.contains(id))
                })
        });
        self.dirty.extend(changed);
    }
}

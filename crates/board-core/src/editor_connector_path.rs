//! Editing the path of a curve connector (spec `connectors`, change `edit-bezier-connectors`):
//! the path handles of the only selected curve and the drag of a knot or a control handle
//! (design D4).

use board_model::{Knot, ManualPath, Route, Shape, ShapeId};

use super::{Editor, Gesture};
use crate::connectors::CONNECT_HANDLE_HIT;
use crate::delta::{PathControl, PathHandles, PathKnot};
use crate::geometry::Pt;
use crate::history::Entry;

/// What a press on a path handle drags: the knot or the control handle of that index in the route.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum PathTarget {
    Knot(usize),
    Control(usize),
}

/// The drag of a knot or a control handle of a curve (design D4). Nothing changes until the
/// pointer has travelled the drag distance; Escape gives `before` back.
#[derive(Debug)]
pub(super) struct PathDrag {
    id: ShapeId,
    target: PathTarget,
    press_screen: Pt,
    press_doc: Pt,
    started: bool,
    /// The connector at the press, which Escape gives back and the step starts from.
    before: Shape,
    /// The manual path at the press, or the one of its automatic curve.
    path: ManualPath,
}

/// The manual path of a route of 3n + 1 points (design D1): the offsets of its end control
/// handles from its ends and its interior knots with the offsets of their handles.
fn path_of_route(p: &[[f64; 2]]) -> ManualPath {
    let last = p.len() - 1;
    let offset = |a: [f64; 2], b: [f64; 2]| [a[0] - b[0], a[1] - b[1]];
    ManualPath {
        start: offset(p[1], p[0]),
        end: offset(p[last - 1], p[last]),
        knots: (3..last)
            .step_by(3)
            .map(|i| Knot {
                x: p[i][0],
                y: p[i][1],
                handle_in: offset(p[i - 1], p[i]),
                handle_out: offset(p[i + 1], p[i]),
            })
            .collect(),
    }
}

/// The handle opposite to `moved` around its knot, at its own length `length` (a smooth join,
/// design D4); `fallback` when `moved` has no length.
fn opposite(moved: [f64; 2], length: f64, fallback: [f64; 2]) -> [f64; 2] {
    let l = libm::hypot(moved[0], moved[1]);
    if l <= 1e-9 {
        return fallback;
    }
    [-moved[0] / l * length, -moved[1] / l * length]
}

/// True when the points are a chain of cubic segments of a curve.
fn is_chain(len: usize) -> bool {
    len >= 4 && (len - 1) % 3 == 0
}

impl Editor {
    /// The path handles of the only selected curve connector (design D4): when no other gesture
    /// runs, no tool is armed, no text is open, and the connector is a curve, unlocked and held by
    /// no other participant. Its interior knots are the points of index 3, 6, ...; the control
    /// handle of index `i` belongs to the knot or the end next to it.
    pub(super) fn path_handles(&self) -> Option<PathHandles> {
        if !matches!(self.gesture, Gesture::Idle | Gesture::PathDrag(_))
            || self.tool.is_some()
            || self.editing.is_some()
        {
            return None;
        }
        let [id] = self.selection.as_slice() else {
            return None;
        };
        let s = self
            .doc
            .find(id)
            .filter(|s| !s.locked && !self.is_held(id))?;
        let c = s.connector.as_ref().filter(|c| c.route == Route::Curve)?;
        let p = &c.points;
        if !is_chain(p.len()) {
            return None;
        }
        let last = p.len() - 1;
        let knots = (3..last)
            .step_by(3)
            .map(|index| PathKnot {
                index,
                x: p[index][0],
                y: p[index][1],
            })
            .collect();
        let controls = (1..last)
            .filter(|i| i % 3 != 0)
            .map(|index| {
                let knot = if index % 3 == 1 { index - 1 } else { index + 1 };
                PathControl {
                    index,
                    x: p[index][0],
                    y: p[index][1],
                    knot_x: p[knot][0],
                    knot_y: p[knot][1],
                }
            })
            .collect();
        Some(PathHandles {
            id: s.id.clone(),
            knots,
            controls,
        })
    }

    /// The path handle under a screen point (design D4): a knot within `CONNECT_HANDLE_HIT` screen
    /// pixels, the nearest winning, then a control handle the same way; no state changes.
    pub(super) fn path_handle_at(&self, screen: Pt) -> Option<(ShapeId, PathTarget)> {
        if !matches!(self.gesture, Gesture::Idle) {
            return None;
        }
        let handles = self.path_handles()?;
        let press = self.screen_to_doc(screen);
        let zoom = self.camera.zoom;
        let distance = |x: f64, y: f64| libm::hypot(x - press.x, y - press.y) * zoom;
        let nearest = |list: Vec<(f64, PathTarget)>| {
            list.into_iter()
                .filter(|(d, _)| *d <= CONNECT_HANDLE_HIT)
                .min_by(|a, b| a.0.total_cmp(&b.0))
                .map(|(_, t)| t)
        };
        let knot = nearest(
            handles
                .knots
                .iter()
                .map(|k| (distance(k.x, k.y), PathTarget::Knot(k.index)))
                .collect(),
        );
        let target = knot.or_else(|| {
            nearest(
                handles
                    .controls
                    .iter()
                    .map(|h| (distance(h.x, h.y), PathTarget::Control(h.index)))
                    .collect(),
            )
        })?;
        Some((handles.id, target))
    }

    /// Starts the drag of a knot or a control handle when a press hits one (design D4).
    pub(super) fn press_on_path_handle(&mut self, screen: Pt) -> bool {
        let Some((id, target)) = self.path_handle_at(screen) else {
            return false;
        };
        let Some(before) = self.doc.find(&id).cloned() else {
            return false;
        };
        let Some(c) = before.connector.as_ref() else {
            return false;
        };
        // The first drag of a control handle of an automatic curve creates its path from its four
        // points (design D4).
        let path = c.path.clone().unwrap_or_else(|| path_of_route(&c.points));
        self.gesture = Gesture::PathDrag(PathDrag {
            id,
            target,
            press_screen: screen,
            press_doc: self.screen_to_doc(screen),
            started: false,
            before,
            path,
        });
        true
    }

    /// A move of a path drag: past the threshold the knot or the handle follows the pointer, with
    /// no magnet and no guide; the route is settled after the input.
    pub(super) fn path_drag_move(&mut self, g: &mut PathDrag, screen: Pt) {
        if !g.started {
            if !Self::past_threshold(g.press_screen, screen) {
                return;
            }
            g.started = true;
        }
        let at = self.screen_to_doc(screen);
        let (dx, dy) = (at.x - g.press_doc.x, at.y - g.press_doc.y);
        let shift = |v: [f64; 2]| [v[0] + dx, v[1] + dy];
        let mut path = g.path.clone();
        let count = 3 * (path.knots.len() + 1) + 1;
        match g.target {
            PathTarget::Knot(i) => {
                if let Some(k) = path.knots.get_mut(i / 3 - 1) {
                    k.x += dx;
                    k.y += dy;
                }
            }
            PathTarget::Control(1) => path.start = shift(path.start),
            PathTarget::Control(i) if i == count - 2 => path.end = shift(path.end),
            PathTarget::Control(i) => {
                // The handle before a knot (index 3k - 1) or after it (3k + 1): the other one
                // turns to the opposite direction at its own length (a smooth join).
                let before_knot = i % 3 == 2;
                let knot = if before_knot {
                    (i + 1) / 3
                } else {
                    (i - 1) / 3
                };
                if let Some(k) = path.knots.get_mut(knot - 1) {
                    let length = |v: [f64; 2]| libm::hypot(v[0], v[1]);
                    if before_knot {
                        k.handle_in = shift(k.handle_in);
                        k.handle_out = opposite(k.handle_in, length(k.handle_out), k.handle_out);
                    } else {
                        k.handle_out = shift(k.handle_out);
                        k.handle_in = opposite(k.handle_out, length(k.handle_in), k.handle_in);
                    }
                }
            }
        }
        if let Some(c) = self.doc.find_mut(&g.id).and_then(|s| s.connector.as_mut()) {
            c.path = Some(path);
        }
        self.dirty.insert(g.id.clone());
    }

    /// The release of a path drag: one step from the press, none for a press without a move.
    pub(super) fn finish_path_drag(&mut self, g: PathDrag) {
        if !g.started {
            return;
        }
        self.settle_connectors();
        let entry = Entry::between(std::slice::from_ref(&g.before), &self.doc);
        self.record_step(entry);
    }

    /// Escape during a path drag: the connector of the press comes back, with no step.
    pub(super) fn cancel_path_drag(&mut self, g: PathDrag) {
        if let Some(s) = self.doc.find_mut(&g.id) {
            *s = g.before;
        }
        self.dirty.insert(g.id);
    }
}

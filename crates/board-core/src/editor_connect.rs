//! Drawing connectors (spec `connectors`, change `connectors-draw`): the connection handles of the
//! only selected connectable shape (design D2 and D6), and the gesture `Connecting` that draws a
//! connector from one of them (design D3 and D4).

use board_model::{
    Anchor, Connector, End, KindId, Primitive, Route, Shape, ShapeId, ToolFamily, definition,
};

use super::{DRAG_DISTANCE, Editor, Gesture};
use crate::connectors::{ANCHORS, CONNECT_HANDLE_HIT, SNAP_DISTANCE, handle_point, snap};
use crate::delta::ConnectionHandle;
use crate::geometry::{BoxSpec, Pt, distance_to_outline, point_in_convex};
use crate::history::{Entry, Op};
use crate::ids::issue_id_in;
use crate::membership::is_marker;
use crate::rotation;

/// What a connector gesture does (design D4).
#[derive(Debug, Clone)]
pub(super) enum ConnectMode {
    /// Draws a new connector from the anchor of the source shape.
    Draw { source: ShapeId, anchor: Anchor },
    /// Moves one end of a selected connector: its start when `start` is true, its end otherwise.
    MoveEnd { start: bool },
}

/// A press on a connection handle (design D4). Nothing changes until the pointer has travelled
/// `DRAG_DISTANCE` screen pixels.
#[derive(Debug)]
pub(super) struct Connecting {
    mode: ConnectMode,
    press_screen: Pt,
    started: bool,
    /// The connector being drawn, once the threshold is passed.
    connector: Option<ShapeId>,
    /// The id counter of the document at the press, which Escape gives back.
    counter: u64,
    /// The selection at the press, which Escape gives back.
    before: Vec<ShapeId>,
    /// The moved connector at the press (`MoveEnd`), which Escape gives back.
    snapshot: Option<Shape>,
    /// The elements whose handles are lit, front to back (design D5 and D6).
    targets: Vec<ShapeId>,
}

/// Screen pixels around the outline of a shape that still count as a hit, as for a click.
const TARGET_MARGIN: f64 = 3.0;

/// The box of a shape, turned by its angle, as the anchors read it.
pub(super) fn box_of(s: &Shape) -> BoxSpec {
    BoxSpec {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        rotation: rotation::shape_radians(s),
    }
}

/// The primitive the anchors of a shape are read from.
pub(super) fn primitive_of(s: &Shape) -> Primitive {
    definition(&s.kind).map_or(Primitive::Rect, |d| d.primitive)
}

/// True when a connector may be attached to the shape now: its definition says so and it is not a
/// Base drawn as a marker (design D2).
pub(super) fn attachable(s: &Shape) -> bool {
    definition(&s.kind).is_some_and(|d| d.connectable) && !is_marker(s)
}

impl Editor {
    /// A connector is drawn or one of its ends is dragged past the threshold (change
    /// `drag-edge-scroll`, design D1).
    pub(super) fn connecting_started(&self) -> bool {
        matches!(&self.gesture, Gesture::Connecting(c) if c.started)
    }

    /// The shape whose connection handles are shown (design D2): the only selected shape, when it
    /// is attachable, no gesture runs, no creation tool is armed and no text is open.
    pub(super) fn connection_source(&self) -> Option<&Shape> {
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() || self.editing.is_some() {
            return None;
        }
        // No connector is drawn without the Diagram family (change `page-tool-sets`, design D3).
        if !self.offers(ToolFamily::Diagram) {
            return None;
        }
        let [id] = self.selection.as_slice() else {
            return None;
        };
        self.doc.find(id).filter(|s| attachable(s))
    }

    /// The four handles of a shape at the current zoom, top, right, bottom, left.
    pub(super) fn handles_of(&self, s: &Shape) -> Vec<ConnectionHandle> {
        let b = box_of(s);
        let primitive = primitive_of(s);
        ANCHORS
            .iter()
            .map(|&anchor| {
                let p = handle_point(primitive, &b, anchor, self.camera.zoom);
                ConnectionHandle {
                    id: s.id.clone(),
                    anchor,
                    x: p.x,
                    y: p.y,
                }
            })
            .collect()
    }

    /// Starts the drag of an end of a selected connector when a press hits its end handle (design
    /// D3).
    pub(super) fn press_on_end_handle(&mut self, screen: Pt) -> bool {
        let Some((s, start)) = self.end_handle_at(screen) else {
            return false;
        };
        let snapshot = s.clone();
        self.gesture = Gesture::Connecting(Connecting {
            mode: ConnectMode::MoveEnd { start },
            press_screen: screen,
            started: false,
            connector: Some(snapshot.id.clone()),
            counter: self.doc.next_id,
            before: self.selection.clone(),
            snapshot: Some(snapshot),
            targets: Vec::new(),
        });
        true
    }

    /// The selected connector whose end handle lies under a screen point, and whether it is its
    /// start; no state changes (shared with `touches_background`, change `mobile-touch`).
    pub(super) fn end_handle_at(&self, screen: Pt) -> Option<(&Shape, bool)> {
        let press = self.screen_to_doc(screen);
        let zoom = self.camera.zoom;
        let mut best: Option<(f64, &Shape, bool)> = None;
        for s in self.selection.iter().filter_map(|id| self.doc.find(id)) {
            let Some(c) = s.connector.as_ref() else {
                continue;
            };
            let ends = [(c.points.first(), true), (c.points.last(), false)];
            for (point, start) in ends {
                let Some(p) = point else { continue };
                let d = libm::hypot(p[0] - press.x, p[1] - press.y) * zoom;
                if d <= CONNECT_HANDLE_HIT && best.is_none_or(|(b, _, _)| d < b) {
                    best = Some((d, s, start));
                }
            }
        }
        best.map(|(_, s, start)| (s, start))
    }

    /// Starts drawing a connector when a press lands within `CONNECT_HANDLE_HIT` screen pixels of
    /// a connection handle of the source shape, the nearest one winning (design D3). Modifiers
    /// change nothing to it.
    pub(super) fn press_on_connection_handle(&mut self, screen: Pt) -> bool {
        let Some(h) = self.connection_handle_at(screen) else {
            return false;
        };
        self.gesture = Gesture::Connecting(Connecting {
            mode: ConnectMode::Draw {
                source: h.id,
                anchor: h.anchor,
            },
            press_screen: screen,
            started: false,
            connector: None,
            counter: self.doc.next_id,
            before: self.selection.clone(),
            snapshot: None,
            targets: Vec::new(),
        });
        true
    }

    /// The connection handle under a screen point, the nearest one winning; no state changes
    /// (shared with `touches_background`, change `mobile-touch`, design D4).
    pub(super) fn connection_handle_at(&self, screen: Pt) -> Option<ConnectionHandle> {
        let source = self.connection_source()?;
        let zoom = self.camera.zoom;
        let press = self.screen_to_doc(screen);
        let nearest = self
            .handles_of(source)
            .into_iter()
            .map(|h| (libm::hypot(h.x - press.x, h.y - press.y) * zoom, h))
            .filter(|(d, _)| *d <= CONNECT_HANDLE_HIT)
            .fold(None::<(f64, ConnectionHandle)>, |best, (d, h)| match best {
                Some((b, _)) if b <= d => best,
                _ => Some((d, h)),
            });
        nearest.map(|(_, h)| h)
    }

    /// A move of a connector gesture (design D4): past the threshold the connector is created,
    /// then its dragged end follows the pointer; the route is settled after the input.
    pub(super) fn connect_move(&mut self, c: &mut Connecting, screen: Pt) {
        if !c.started {
            let (dx, dy) = (screen.x - c.press_screen.x, screen.y - c.press_screen.y);
            if dx * dx + dy * dy < DRAG_DISTANCE * DRAG_DISTANCE {
                return;
            }
            c.started = true;
            if let ConnectMode::Draw { source, anchor } = c.mode.clone() {
                c.connector = Some(self.create_connector(source, anchor));
            }
        }
        let pointer = self.screen_to_doc(screen);
        let Some(id) = c.connector.clone() else {
            return;
        };
        let start = matches!(c.mode, ConnectMode::MoveEnd { start: true });
        // The anchor the other end holds is never a target (design D5).
        let other = self
            .doc
            .find(&id)
            .and_then(|s| s.connector.as_ref())
            .and_then(|k| {
                let end = if start { &k.to } else { &k.from };
                end.attachment().map(|(t, a)| (t.clone(), a))
            });
        let candidates = self.connect_targets(pointer, &id);
        let target = snap(
            pointer,
            self.camera.zoom,
            &candidates,
            other.as_ref().map(|(t, a)| (t, *a)),
        );
        c.targets = candidates.into_iter().map(|(t, _, _)| t).collect();
        let (shape, anchor) = target.map_or((None, None), |(t, a)| (Some(t), Some(a)));
        // A manual right-angle route follows the end from the route at the press, never from the
        // last move (edit-orthogonal-connectors, design D5).
        let pressed = c.snapshot.as_ref().and_then(|s| s.connector.clone());
        if let Some(conn) = self.doc.find_mut(&id).and_then(|s| s.connector.as_mut()) {
            if let Some(p) = pressed.filter(|p| p.waypoints.is_some()) {
                conn.waypoints = p.waypoints;
                conn.points = p.points;
            }
            let end = End {
                x: pointer.x,
                y: pointer.y,
                shape,
                anchor,
            };
            if start {
                conn.from = end;
            } else {
                conn.to = end;
            }
            self.dirty.insert(id);
        }
    }

    /// The target elements at `pointer` (design D5): the attachable shapes of the page, front to
    /// back, but the dragged connector, that a click there would hit or that have a handle within
    /// `SNAP_DISTANCE` screen pixels of it.
    fn connect_targets(
        &self,
        pointer: Pt,
        dragged: &ShapeId,
    ) -> Vec<(ShapeId, Primitive, BoxSpec)> {
        let zoom = self.camera.zoom;
        let reach = SNAP_DISTANCE / zoom;
        self.doc
            .shapes
            .iter()
            .rev()
            .filter(|s| &s.id != dragged && attachable(s))
            .filter_map(|s| {
                let b = box_of(s);
                let primitive = primitive_of(s);
                let poly = super::shape_polygon(s);
                let hit = point_in_convex(pointer, &poly)
                    || distance_to_outline(pointer, &poly) <= TARGET_MARGIN / zoom;
                let near = || {
                    ANCHORS.iter().any(|&a| {
                        let h = handle_point(primitive, &b, a, zoom);
                        libm::hypot(h.x - pointer.x, h.y - pointer.y) <= reach
                    })
                };
                (hit || near()).then(|| (s.id.clone(), primitive, b))
            })
            .collect()
    }

    /// The new connector of a drawing, on top of the free stack, its start on the anchor of the
    /// source and its end free at the anchor until the first move places it.
    fn create_connector(&mut self, source: ShapeId, anchor: Anchor) -> ShapeId {
        self.insert_connector(
            End {
                x: 0.0,
                y: 0.0,
                shape: Some(source),
                anchor: Some(anchor),
            },
            End {
                x: 0.0,
                y: 0.0,
                shape: None,
                anchor: None,
            },
        )
    }

    /// A new elbow connector between two ends, on top of the free stack, with no entry: the
    /// construction shared by the gesture and the command language (change
    /// `agent-commands-board`, design D6). Its route is computed when the connectors settle.
    pub(super) fn insert_connector(&mut self, from: End, to: End) -> ShapeId {
        let kind = KindId::new("connector");
        let def = definition(&kind).expect("the table holds the connector");
        let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), &kind);
        let mut shape = self.new_shape(&kind, def, id.clone(), 0.0, 0.0);
        shape.w = 0.0;
        shape.h = 0.0;
        shape.connector = Some(Connector {
            from,
            to,
            route: Route::Elbow,
            points: Vec::new(),
            start_head: None,
            end_head: None,
            label_at: None,
            path: None,
            waypoints: None,
        });
        let index = self.paint_index(def.layer);
        self.doc.shapes.insert(index, shape);
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        id
    }

    /// The release of a connector gesture: a drawn connector becomes the only selected shape.
    /// One history entry for the gesture, compared after settling: the creation of the drawn
    /// connector, or the change of the moved one (none when it ends where it was).
    pub(super) fn finish_connecting(&mut self, c: Connecting) {
        let Some(id) = c.connector else {
            return;
        };
        self.settle_connectors();
        match (&c.mode, c.snapshot) {
            (ConnectMode::MoveEnd { .. }, Some(snapshot)) => {
                let entry = Entry::between(std::slice::from_ref(&snapshot), &self.doc);
                self.record_step(entry);
            }
            _ => {
                if let Some(index) = self.doc.shapes.iter().position(|s| s.id == id) {
                    let shape = self.doc.shapes[index].clone();
                    self.record_step(Entry {
                        ops: vec![Op::Create { shape, index }],
                    });
                }
                self.selection = vec![id];
            }
        }
    }

    /// Escape: a drawn connector leaves the document, the id counter and the selection are those
    /// of the press. No step.
    pub(super) fn cancel_connecting(&mut self, c: Connecting) {
        if let Some(snapshot) = c.snapshot {
            if let Some(s) = self.doc.find_mut(&snapshot.id) {
                *s = snapshot.clone();
            }
            self.dirty.insert(snapshot.id);
            return;
        }
        if let Some(id) = c.connector {
            self.doc.shapes.retain(|s| s.id != id);
            self.dirty.insert(id);
            self.order_dirty = true;
            self.doc.next_id = c.counter;
        }
        self.selection = c.before;
    }

    /// The connection handles of the delta (design D6): those of the lit elements while a
    /// connector end is dragged, those of the source shape otherwise.
    pub(super) fn connection_handles(&self) -> Vec<ConnectionHandle> {
        if let Gesture::Connecting(c) = &self.gesture {
            return c
                .targets
                .iter()
                .filter_map(|id| self.doc.find(id))
                .flat_map(|s| self.handles_of(s))
                .collect();
        }
        self.connection_source()
            .map(|s| self.handles_of(s))
            .unwrap_or_default()
    }
}

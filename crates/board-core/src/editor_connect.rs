//! Drawing connectors (spec `connectors`, change `connectors-draw`): the connection handles of the
//! only selected connectable shape (design D2 and D6), and the gesture `Connecting` that draws a
//! connector from one of them (design D3 and D4).

use board_model::{Anchor, Connector, End, KindId, Primitive, Route, Shape, ShapeId, definition};

use super::{DRAG_DISTANCE, Editor, Gesture};
use crate::connectors::{ANCHORS, CONNECT_HANDLE_HIT, handle_point};
use crate::delta::ConnectionHandle;
use crate::geometry::{BoxSpec, Pt};
use crate::ids::issue_id;
use crate::membership::is_marker;
use crate::rotation;

/// What a connector gesture does (design D4).
#[derive(Debug, Clone)]
pub(super) enum ConnectMode {
    /// Draws a new connector from the anchor of the source shape.
    Draw { source: ShapeId, anchor: Anchor },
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
}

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
    /// The shape whose connection handles are shown (design D2): the only selected shape, when it
    /// is attachable, no gesture runs, no creation tool is armed and no text is open.
    pub(super) fn connection_source(&self) -> Option<&Shape> {
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() || self.editing.is_some() {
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

    /// Starts drawing a connector when a press lands within `CONNECT_HANDLE_HIT` screen pixels of
    /// a connection handle of the source shape, the nearest one winning (design D3). Modifiers
    /// change nothing to it.
    pub(super) fn press_on_connection_handle(&mut self, screen: Pt) -> bool {
        let Some(source) = self.connection_source() else {
            return false;
        };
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
        let Some((_, h)) = nearest else {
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
        });
        true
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
            let ConnectMode::Draw { source, anchor } = c.mode.clone();
            c.connector = Some(self.create_connector(source, anchor));
        }
        let pointer = self.screen_to_doc(screen);
        let Some(id) = c.connector.clone() else {
            return;
        };
        if let Some(conn) = self.doc.find_mut(&id).and_then(|s| s.connector.as_mut()) {
            conn.to = End {
                x: pointer.x,
                y: pointer.y,
                shape: None,
                anchor: None,
            };
            self.dirty.insert(id);
        }
    }

    /// The new connector of a drawing, on top of the free stack, its start on the anchor of the
    /// source and its end free at the anchor until the first move places it.
    fn create_connector(&mut self, source: ShapeId, anchor: Anchor) -> ShapeId {
        let kind = KindId::new("connector");
        let def = definition(&kind).expect("the table holds the connector");
        let id = issue_id(&mut self.doc, &kind);
        let mut shape = self.new_shape(&kind, def, id.clone(), 0.0, 0.0);
        shape.w = 0.0;
        shape.h = 0.0;
        shape.connector = Some(Connector {
            from: End {
                x: 0.0,
                y: 0.0,
                shape: Some(source),
                anchor: Some(anchor),
            },
            to: End {
                x: 0.0,
                y: 0.0,
                shape: None,
                anchor: None,
            },
            route: Route::Elbow,
            points: Vec::new(),
        });
        let index = self.paint_index(def.layer);
        self.doc.shapes.insert(index, shape);
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        id
    }

    /// The release of a connector gesture: a drawn connector becomes the only selected shape.
    pub(super) fn finish_connecting(&mut self, c: Connecting) {
        if let Some(id) = c.connector {
            self.selection = vec![id];
        }
    }

    /// Escape: a drawn connector leaves the document, the id counter and the selection are those
    /// of the press. No step.
    pub(super) fn cancel_connecting(&mut self, c: Connecting) {
        if let Some(id) = c.connector {
            self.doc.shapes.retain(|s| s.id != id);
            self.dirty.insert(id);
            self.order_dirty = true;
            self.doc.next_id = c.counter;
        }
        self.selection = c.before;
    }

    /// The connection handles of the delta (design D6).
    pub(super) fn connection_handles(&self) -> Vec<ConnectionHandle> {
        self.connection_source()
            .map(|s| self.handles_of(s))
            .unwrap_or_default()
    }
}

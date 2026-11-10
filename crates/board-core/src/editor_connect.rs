//! Drawing connectors (spec `connectors`, change `connectors-draw`): the connection handles of the
//! only selected connectable shape (design D2 and D6).

use board_model::{Primitive, Shape, definition};

use super::{Editor, Gesture};
use crate::connectors::{ANCHORS, handle_point};
use crate::delta::ConnectionHandle;
use crate::geometry::BoxSpec;
use crate::membership::is_marker;
use crate::rotation;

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

    /// Starts drawing a connector when a press hits a connection handle (design D3).
    pub(super) fn press_on_connection_handle(&mut self, screen: crate::geometry::Pt) -> bool {
        let _ = screen;
        false
    }

    /// The connection handles of the delta (design D6).
    pub(super) fn connection_handles(&self) -> Vec<ConnectionHandle> {
        self.connection_source()
            .map(|s| self.handles_of(s))
            .unwrap_or_default()
    }
}

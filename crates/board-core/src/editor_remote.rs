//! The shapes another participant of an online board changed (collab-spike, design D5): applied as
//! the sender wrote them, with no rule and no history entry.

use board_model::{Shape, ShapeId};

use super::Editor;

impl Editor {
    /// Replaces or inserts each record of `put` on the current page (a new id on top of the paint
    /// order) and removes each id of `delete`, from the page and from the selection. Records nothing:
    /// Undo only touches the gestures of this session's user.
    pub(super) fn remote_shapes(&mut self, put: Vec<Shape>, delete: &[ShapeId]) {
        for shape in put {
            self.dirty.insert(shape.id.clone());
            match self.doc.shapes.iter_mut().find(|s| s.id == shape.id) {
                Some(known) => *known = shape,
                None => {
                    self.doc.shapes.push(shape);
                    self.order_dirty = true;
                }
            }
        }
        for id in delete {
            let before = self.doc.shapes.len();
            self.doc.shapes.retain(|s| &s.id != id);
            if self.doc.shapes.len() != before {
                self.dirty.insert(id.clone());
                self.order_dirty = true;
            }
            self.selection.retain(|s| s != id);
        }
    }
}

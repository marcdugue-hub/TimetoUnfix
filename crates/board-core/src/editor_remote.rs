//! The shapes another participant of an online board changed (collab-spike, design D5): applied as
//! the sender wrote them, with no rule and no history entry.

use board_model::{PATCH_VERSION, Patch, PatchOp, Shape, ShapeId};

use super::Editor;

impl Editor {
    /// Applies a remote patch numbered `seq` (change `shape-patches`, design D6): a patch of another
    /// version is ignored whole; otherwise the session takes `seq` as its base version and each
    /// operation applies as written, with no rule and no history entry. The current page's shapes
    /// it touched are redrawn, and a deleted shape leaves the selection.
    pub(super) fn remote_patch(&mut self, patch: &Patch, seq: u64) {
        if patch.v != PATCH_VERSION {
            return;
        }
        self.base = seq;
        for op in &patch.ops {
            self.remote_op(op);
        }
        let doc = &self.doc;
        self.selection.retain(|id| doc.find(id).is_some());
    }

    /// One operation of a remote patch.
    fn remote_op(&mut self, op: &PatchOp) {
        // A deletion of the current page leaves it for the page a deletion from the list would
        // show (design D6); the only page is never deleted.
        if let PatchOp::PageDelete { id } = op
            && let Some(index) = self.page_index(&id.0)
            && index == self.doc.current_page
        {
            if self.doc.pages.len() > 1 {
                self.remove_page(index);
            }
            return;
        }
        let effect = crate::patch::apply_op(&mut self.doc, op);
        self.dirty.extend(effect.touched);
        self.order_dirty |= effect.order;
    }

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

//! The shapes another participant of an online board changed (collab-spike, design D5): applied as
//! the sender wrote them, with no rule and no history entry.

use board_model::{Document, PATCH_VERSION, Patch, PatchOp, Shape, ShapeId};

use super::{Editor, Gesture};
use crate::history::{Key, Touched};

/// The keys a remote operation changes in `doc`, read before it applies (change `author-undo`,
/// design D1): a document-level part only when its value changes.
fn keys_of(op: &PatchOp, doc: &Document) -> Touched {
    let keys = match op {
        PatchOp::Put { page, shape, .. } => {
            vec![Key::Shape(shape.id.clone()), Key::PageContent(page.clone())]
        }
        PatchOp::Delete { page, id } | PatchOp::Order { page, id, .. } => {
            vec![Key::Shape(id.clone()), Key::PageContent(page.clone())]
        }
        PatchOp::Group { page, group } => {
            vec![Key::Group(group.id.clone()), Key::PageContent(page.clone())]
        }
        PatchOp::Ungroup { page, id } => {
            vec![Key::Group(id.clone()), Key::PageContent(page.clone())]
        }
        PatchOp::PageDelete { id } => vec![Key::PageGone(id.clone())],
        PatchOp::PageRename { id, .. } => vec![Key::PageName(id.clone())],
        PatchOp::PageMove { id, .. } => vec![Key::PagePlace(id.clone())],
        PatchOp::PageBackground { id, .. } => vec![Key::PageBackground(id.clone())],
        PatchOp::PageTools { id, .. } => vec![Key::PageTools(id.clone())],
        PatchOp::Slides { ids } if *ids != doc.presentation => vec![Key::Slides],
        PatchOp::DocumentColors { colors } if *colors != doc.document_colors => {
            vec![Key::DocumentColors]
        }
        PatchOp::Settings { settings } => {
            let mut keys = Vec::new();
            if settings.text_sizes != doc.settings.text_sizes {
                keys.push(Key::TextSizes);
            }
            let rest = board_model::Settings {
                text_sizes: doc.settings.text_sizes,
                ..settings.clone()
            };
            if rest != doc.settings {
                keys.push(Key::Settings);
            }
            keys
        }
        PatchOp::Properties { properties } => {
            let changed = properties.title != doc.meta.title
                || properties.author != doc.meta.author
                || properties.description != doc.description
                || properties.language != doc.language;
            if changed {
                vec![Key::Properties]
            } else {
                Vec::new()
            }
        }
        _ => Vec::new(),
    };
    keys.into_iter().collect()
}

/// The shape a remote operation names, for the deferral of design D7.
fn shape_of(op: &PatchOp) -> Option<&ShapeId> {
    match op {
        PatchOp::Put { shape, .. } => Some(&shape.id),
        PatchOp::Delete { id, .. } | PatchOp::Order { id, .. } => Some(id),
        _ => None,
    }
}

impl Editor {
    /// True while a gesture runs or a text is open: what holds shapes (design D7). A canceled
    /// gesture holds nothing: its shapes are back where they were.
    pub(super) fn busy(&self) -> bool {
        !matches!(self.gesture, Gesture::Idle | Gesture::Canceled) || self.editing.is_some()
    }

    /// After each input (design D7): while busy, the shapes the input changed join the held ones
    /// (a remote patch adds none); once the gesture has ended, each operation kept aside is dropped
    /// when the step the gesture recorded touched its shape, and applied otherwise.
    pub(super) fn follow_gesture(&mut self, remote: bool) {
        if self.busy() {
            if !remote {
                self.held.extend(self.dirty.iter().cloned());
            }
            return;
        }
        self.held.clear();
        if self.deferred.is_empty() {
            return;
        }
        let written = self.history.pending_shapes();
        for op in std::mem::take(&mut self.deferred) {
            if shape_of(&op).is_some_and(|id| written.contains(id)) {
                continue;
            }
            self.remote_op(&op);
        }
        let doc = &self.doc;
        self.selection.retain(|id| doc.find(id).is_some());
    }

    /// True when a remote operation must wait for the end of the gesture (design D7): it names a
    /// shape the gesture holds, or deletes the current page.
    fn waits(&self, op: &PatchOp) -> bool {
        if !self.busy() {
            return false;
        }
        if let PatchOp::PageDelete { id } = op {
            return self.page_index(&id.0) == Some(self.doc.current_page);
        }
        shape_of(op).is_some_and(|id| {
            self.held.contains(id)
                || self.selection.contains(id)
                || self.editing.as_ref() == Some(id)
                || self.dirty.contains(id)
        })
    }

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
            if self.waits(op) {
                self.deferred.push(op.clone());
            } else {
                self.remote_op(op);
            }
        }
        let doc = &self.doc;
        self.selection.retain(|id| doc.find(id).is_some());
        // The order of the slides the patch left is the committed one (change `author-undo`,
        // design D5): the next own step records it as its `before`.
        self.reconcile_slides();
        self.slides_committed = self.doc.presentation.clone();
    }

    /// One operation of a remote patch. The own steps it overtook are marked (design D1).
    fn remote_op(&mut self, op: &PatchOp) {
        self.history.overtake(&keys_of(op, &self.doc));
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

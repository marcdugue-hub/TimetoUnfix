//! The elements another participant of an online board holds by its selection (change `presence`,
//! design D5): neither selectable nor changeable on this page. Session state, never a record.

use std::collections::BTreeSet;

use board_model::{Document, ShapeId};

use super::Editor;
use crate::history::{Entry, Op};

/// True when an operation of `entry` creates, deletes, changes or reorders a held element.
pub(super) fn touches(entry: &Entry, held: &BTreeSet<ShapeId>) -> bool {
    !held.is_empty()
        && entry.ops.iter().any(|op| match op {
            Op::Create { shape, .. } | Op::Delete { shape, .. } => held.contains(&shape.id),
            Op::Modify { before, .. } | Op::PageShape { before, .. } => held.contains(&before.id),
            Op::Reorder { id, .. } => held.contains(id),
            _ => false,
        })
}

impl Editor {
    /// Sets the held elements and drops them from the selection.
    pub(super) fn set_held(&mut self, ids: Vec<ShapeId>) {
        self.held_by_others = ids.into_iter().collect();
        self.drop_held();
    }

    /// Leaves the held elements out of the selection: a marquee, Select all or a unit never
    /// keeps them.
    pub(super) fn drop_held(&mut self) {
        if self.held_by_others.is_empty() {
            return;
        }
        let held = &self.held_by_others;
        self.selection.retain(|id| !held.contains(id));
    }

    /// Records a step that skips the guard of the lock (an Apply of the Properties dialog), through
    /// the guard of the holds alone: a step that touches a held element is taken back whole and
    /// records nothing.
    pub(super) fn record_unless_held(&mut self, entry: Entry) {
        if touches(&entry, &self.held_by_others) {
            for id in entry.revert(&mut self.doc) {
                self.dirty.insert(id);
            }
            self.order_dirty = true;
            return;
        }
        self.history.record(entry);
    }

    pub(super) fn is_held(&self, id: &ShapeId) -> bool {
        self.held_by_others.contains(id)
    }

    /// True when every held element of `before` is still the same in the document.
    pub(super) fn held_unchanged(&self, before: &Document) -> bool {
        self.held_by_others
            .iter()
            .all(|id| self.doc.find(id) == before.find(id))
    }
}

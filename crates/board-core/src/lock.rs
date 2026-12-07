//! The lock of an element (change `shape-lock`): the lock command on the selection (design D3).

use std::collections::BTreeSet;

use board_model::{Document, Shape, ShapeId};
#[cfg(feature = "ts")]
use tsify::Tsify;

use super::{Editor, Gesture};
use crate::history::{Entry, Op};

/// What the selection holds, as the page reads it to name the lock command and to hide the style
/// toolbars (design D3): nothing, at least one unlocked element, or only locked elements.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, serde::Serialize, serde::Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum LockState {
    #[default]
    None,
    Unlocked,
    Locked,
}

/// The ids of `ids` whose element is not locked (design D2, layer 1): what a gesture or a command
/// of the user may change. An id with no element is dropped.
pub(crate) fn editable(
    doc: &Document,
    ids: impl IntoIterator<Item = ShapeId>,
) -> BTreeSet<ShapeId> {
    ids.into_iter()
        .filter(|id| doc.find(id).is_some_and(|s| !s.locked))
        .collect()
}

/// True when an operation changes an element that was locked before it and is still locked after
/// it (design D2): a change of the lock itself passes.
fn changes_locked(op: &Op) -> bool {
    match op {
        Op::Modify { before, after } | Op::PageShape { before, after, .. } => {
            before.locked && after.locked && before != after
        }
        _ => false,
    }
}

impl Editor {
    /// Records a step of the user through the guard of the lock (design D2, layer 2).
    pub(super) fn record_step(&mut self, entry: Entry) {
        let entry = self.guard(entry);
        self.history.record(entry);
    }

    /// The guard of the lock (design D2, layer 2): an operation that changes a locked element is
    /// taken back in the document and dropped from the entry. A step that deletes or reorders a
    /// locked element, or regroups while a locked element changed, is taken back whole. What is
    /// left is the step to record, empty when nothing is.
    fn guard(&mut self, entry: Entry) -> Entry {
        let structural = entry.ops.iter().any(|op| match op {
            Op::Delete { shape, .. } => shape.locked,
            Op::Reorder { id, .. } => self.doc.find(id).is_some_and(|s| s.locked),
            _ => false,
        });
        // A step that touches an element another participant holds is taken back whole (change
        // `presence`, design D5).
        let structural = structural || super::held::touches(&entry, &self.held_by_others);
        let regrouped = entry.ops.iter().any(|op| matches!(op, Op::Groups { .. }));
        let touched = entry.ops.iter().any(changes_locked);
        if structural || (touched && regrouped) {
            for id in entry.revert(&mut self.doc) {
                self.dirty.insert(id);
            }
            self.order_dirty = true;
            return Entry::default();
        }
        if !touched {
            return entry;
        }
        let mut kept = Vec::new();
        for op in entry.ops {
            if changes_locked(&op) {
                Entry { ops: vec![op] }
                    .revert(&mut self.doc)
                    .into_iter()
                    .for_each(|id| {
                        self.dirty.insert(id);
                    });
            } else {
                kept.push(op);
            }
        }
        Entry { ops: kept }
    }

    /// The selected elements that are not locked: a gesture or a command changes them only, as
    /// if the locked ones were not selected (design D2). The selection itself keeps them.
    pub(super) fn editable_selection(&self) -> BTreeSet<ShapeId> {
        editable(&self.doc, self.selection.iter().cloned())
    }

    /// The lock state of the current selection (design D3).
    pub(super) fn lock_state(&self) -> LockState {
        let mut shapes = self
            .selection
            .iter()
            .filter_map(|id| self.doc.find(id))
            .peekable();
        if shapes.peek().is_none() {
            return LockState::None;
        }
        if shapes.all(|s| s.locked) {
            LockState::Locked
        } else {
            LockState::Unlocked
        }
    }

    /// The lock command (design D3): `None` locks the selection when it holds an unlocked element
    /// and unlocks it otherwise, `Some` sets the lock. One `Modify` per changed element in one
    /// step; no change, no step. Ignored while a gesture runs or a text is open.
    pub(super) fn set_locked(&mut self, locked: Option<bool>) {
        if !matches!(self.gesture, Gesture::Idle) || self.editing.is_some() {
            return;
        }
        let target = match (locked, self.lock_state()) {
            (_, LockState::None) => return,
            (Some(value), _) => value,
            (None, state) => state == LockState::Unlocked,
        };
        let mut ops = Vec::new();
        for id in self.selection.clone() {
            let Some(shape) = self.doc.find_mut(&id) else {
                continue;
            };
            if shape.locked == target {
                continue;
            }
            let before: Shape = shape.clone();
            shape.locked = target;
            ops.push(Op::Modify {
                before,
                after: shape.clone(),
            });
            self.dirty.insert(id);
        }
        self.record_step(Entry { ops });
    }
}

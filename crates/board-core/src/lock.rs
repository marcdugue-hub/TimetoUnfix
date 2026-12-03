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

impl Editor {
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
        self.history.record(Entry { ops });
    }
}

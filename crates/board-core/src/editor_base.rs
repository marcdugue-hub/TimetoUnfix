//! The Base toolbar, core side (base-toolbar): the kind and the fill of the only selected Base, as
//! one history entry each. No rule reads the fill and no rule names the key: a shape is a Base
//! because its definition has `Role::Container`, so the four Base types are covered by
//! construction (design D2).

use board_model::{KindId, Role, Shape, definition};

use super::{Editor, Gesture};
use crate::history::{Entry, Op};

impl Editor {
    /// Changes the kind of the only selected Base, in place, when the kind is a Base too. A key
    /// that the table does not define, or whose role is not `Role::Container`, is refused: a Base
    /// can never become a Crew, whose members would be parented to a non-container.
    pub(super) fn set_base_kind(&mut self, kind: String) {
        let wanted = KindId::new(&kind);
        if !definition(&wanted).is_some_and(|d| d.role == Role::Container) {
            return;
        }
        self.change_base(|shape| shape.kind = wanted);
    }

    /// Gives the only selected Base a fill, or takes it away with `None`. An empty color is read as
    /// no fill. The value is kept as written: the core holds a string and no color rule.
    pub(super) fn set_base_fill(&mut self, fill: Option<String>) {
        let fill = fill.filter(|f| !f.is_empty());
        self.change_base(|shape| shape.fill = fill);
    }

    /// One history entry for a change of the only selected Base, or none when the selection is not
    /// one Base, when a gesture runs, or when the change leaves the shape as it was. The remaining
    /// case is what makes a press on the current type or fill add no step, with no special case.
    fn change_base(&mut self, change: impl FnOnce(&mut Shape)) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let selection = self.selection.clone();
        let [id] = selection.as_slice() else {
            return;
        };
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        if !definition(&before.kind).is_some_and(|d| d.role == Role::Container) {
            return;
        }
        let mut after = before.clone();
        change(&mut after);
        if after == before {
            return;
        }
        if let Some(slot) = self.doc.find_mut(id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id.clone());
    }
}

//! The Base and the Turf toolbars, core side (base-toolbar, spec `shape-toolbar`): the kind and the
//! fill of the only selected Base, the type of the only selected Turf, the colour of the only
//! selected Post-it, as one history entry each. No rule reads the fill and no rule names the key: a
//! shape is a Base or a Turf because its definition is of that family, and it takes a fill from its
//! shape because its definition says so, so every type is covered by construction (design D2;
//! palette-reorg, design D5; nested-containment, design D1; postit-colors, design D1 and D2).

use board_model::{Family, FillSource, KindId, Shape, ShapeDef, definition};

use super::{Editor, Gesture};
use crate::history::{Entry, Op};

impl Editor {
    /// Changes the kind of the only selected Base, in place, when the kind is a Base too. A key
    /// that the table does not define, or that is not of the Base family, is refused: a Base can
    /// never become a Crew, whose children would keep a parent that carries no footprint.
    pub(super) fn set_base_kind(&mut self, kind: String) {
        self.change_kind(Family::Base, false, KindId::new(&kind));
    }

    /// Changes the kind of the only selected Turf, in place, when the kind is one of the four Turf
    /// types. A legacy kind (the old `turf`) is never a target: no type button offers it, and the
    /// old shape is converted by choosing a type (palette-reorg, design D5 and D10).
    pub(super) fn set_turf_kind(&mut self, kind: String) {
        self.change_kind(Family::Turf, true, KindId::new(&kind));
    }

    /// Gives the only selected shape that takes a fill from the shape a fill, or takes it away with
    /// `None`. An empty color is read as no fill. The value is kept as written: the core holds a
    /// string and no color rule. The kinds that keep their own fill (a Crew, a Forum, a Turf, an
    /// avatar, a free text) are refused, so the one command serves the fill of a Base and the
    /// colour of a Post-it (postit-colors, design D1 and D2).
    pub(super) fn set_fill(&mut self, fill: Option<String>) {
        let fill = fill.filter(|f| !f.is_empty());
        self.change_shape(
            |def| def.style.fill_source != FillSource::Kind,
            |shape| shape.fill = fill,
        );
    }

    /// Changes the kind of the only selected shape of `family` when the wanted kind is a definition
    /// of that family, and not a legacy one when `legacy_forbidden` says so. The difference between
    /// the Base toolbar and the Turf toolbar is those two parameters and nothing else.
    fn change_kind(&mut self, family: Family, legacy_forbidden: bool, wanted: KindId) {
        let Some(target) = definition(&wanted) else {
            return;
        };
        if target.family != family || (legacy_forbidden && target.legacy) {
            return;
        }
        self.change_shape(|def| def.family == family, |shape| shape.kind = wanted);
    }

    /// One history entry for a change of the only selected shape whose definition `accepts`, or
    /// none when the selection is not one such shape, when a gesture runs, or when the change
    /// leaves the shape as it was. The remaining case is what makes a press on the current type,
    /// fill or colour add no step, with no special case.
    fn change_shape(
        &mut self,
        accepts: impl Fn(&ShapeDef) -> bool,
        change: impl FnOnce(&mut Shape),
    ) {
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
        if !definition(&before.kind).is_some_and(accepts) {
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

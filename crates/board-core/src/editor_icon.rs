//! The disc behind the pictogram, core side (icon-discs): the colour of the disc as one history
//! entry. No rule names a key: a shape takes a disc because its definition has a pictogram, so the
//! four Bases, the ten Forums, the Turf and the seven Crews are covered by construction and a
//! Post-it, a free text or an avatar is refused (design D2). The core holds a string and no colour
//! rule: it does not know which colours the palette offers.

use board_model::definition;

use super::{Editor, Gesture};
use crate::document_colors::{ColorField, chosen_hex};
use crate::history::{Entry, Op};

/// The white the disc defaults to: a pick of white clears the field, as an empty colour does.
const WHITE: &str = "#ffffff";

impl Editor {
    /// Gives the only selected shape whose kind has a pictogram a disc colour, or takes it away
    /// with white, none or an empty string. One history entry; nothing when the selection is not
    /// one such shape, when a gesture runs, or when the change leaves the shape as it was. That
    /// last case is what makes a press on the current colour add no step, with no special case.
    ///
    /// With a `slot` of the document colours (change `document-colors`, design D2) the colour is
    /// the hex of that slot, kept even when it is white, with a reference to the slot; an empty
    /// slot changes nothing. Without one, the reference of the disc is removed.
    pub(super) fn set_icon_fill(&mut self, fill: Option<String>, slot: Option<u8>) {
        let fill = match slot {
            Some(n) => match chosen_hex(&self.doc, n) {
                Some(hex) => Some(hex),
                None => return,
            },
            None => fill.filter(|colour| !colour.is_empty() && colour != WHITE),
        };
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
        if !definition(&before.kind).is_some_and(|d| d.icon.is_some()) {
            return;
        }
        let mut after = before.clone();
        after.icon_fill = fill;
        ColorField::IconFill.set_reference(&mut after, slot);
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

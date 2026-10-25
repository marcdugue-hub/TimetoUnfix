//! The font and the text colour of a shape, core side (spec `text-style`, design D2): one history
//! entry each, no rule naming a key or a colour. The core holds strings: the page draws them and
//! knows the catalogue. The choice is accepted while a text is open, so that a press in the text
//! toolbar shows at once; the session's own entry is recorded later by `commit_text`.

use board_model::definition;

use super::text_edit::{exact_text, one_line, text_grows};
use super::{Editor, Gesture};
use crate::history::{Entry, Op};

impl Editor {
    /// Gives the only selected shape whose kind carries text a font (`None` is the system font).
    /// One history entry; nothing for another selection, for a gesture in progress, or when the
    /// shape already has that font. `min_height` is the height the page measured for the new font,
    /// applied by the rule of `commit_text` for a kind whose text grows its shape.
    pub(super) fn set_font(&mut self, font: Option<String>, min_height: f64) {
        self.change_text_style(|after, before| {
            after.font = font.filter(|key| !key.is_empty());
            if min_height.is_finite() && min_height > 0.0 && text_grows(&before.kind) {
                after.h = if exact_text(&before.kind, before.text_fit) {
                    min_height.max(one_line(&before.kind))
                } else {
                    before.h.max(min_height)
                };
            }
        });
    }

    /// Gives the only selected shape whose kind carries text a text colour (`None` is Automatic,
    /// the colour of the kind). One history entry; nothing for another selection, for a gesture in
    /// progress, or when the shape already has that colour. A colour never changes a height.
    pub(super) fn set_text_color(&mut self, color: Option<String>) {
        self.change_text_style(|after, _| {
            after.text_color = color.filter(|colour| !colour.is_empty());
        });
    }

    /// The shared rule of the two commands: idle, exactly one selected shape whose definition has a
    /// text part, one `Op::Modify`, and no entry when nothing changed. That last case is what makes
    /// a press on the current value add no step, with no special case.
    fn change_text_style(
        &mut self,
        change: impl FnOnce(&mut board_model::Shape, &board_model::Shape),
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
        if !definition(&before.kind).is_some_and(|d| d.text.is_some()) {
            return;
        }
        let mut after = before.clone();
        change(&mut after, &before);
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

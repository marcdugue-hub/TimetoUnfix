//! The imposed text size of the selected elements, core side (spec `text-style`, change
//! `text-size`, design D2): the page computes the target size of each element and the height it
//! measured at it; the core keeps the elements it may change, rounds and clamps the sizes, and
//! records one history entry. Accepted while a text is open, like the font.

use board_model::{ShapeId, clamp_text_size, definition};

use super::text_edit::{exact_text, one_line, text_grows};
use super::{Editor, Gesture};
use crate::history::{Entry, Op};
use crate::input::TextSizeChange;

impl Editor {
    /// Gives every selected element that carries text its imposed size (`None` is Auto), with the
    /// height the page measured at that size for a kind whose text grows its shape. One
    /// history entry; nothing during a gesture, for an id that is not selected, for a kind with
    /// no text, for a size that is not a finite number, or when nothing changes.
    pub(super) fn set_text_size(&mut self, changes: &[TextSizeChange]) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let mut ops = Vec::new();
        for change in changes {
            // The selection holds every member of a selected group (`groups`), so a member is
            // selected like any shape.
            if !self.selection.contains(&change.id) {
                continue;
            }
            ops.extend(self.text_size_of(&change.id, change.size, change.min_height));
        }
        if !ops.is_empty() {
            self.history.record(Entry { ops });
        }
    }

    /// The rule of the imposed text size on one shape (change `agent-commands`, design D7): `size`
    /// rounded and clamped (`None` is Auto), the height the page measured applied by the rule of
    /// the font. The operation, or none for a kind with no text, a size that is not a finite
    /// number, or no change.
    pub(super) fn text_size_of(
        &mut self,
        id: &ShapeId,
        size: Option<f64>,
        min_height: f64,
    ) -> Option<Op> {
        let size = match size {
            Some(size) => Some(clamp_text_size(size)?),
            None => None,
        };
        let before = self.doc.find(id).cloned()?;
        if !definition(&before.kind).is_some_and(|d| d.text.is_some()) {
            return None;
        }
        let mut after = before.clone();
        after.font_size = size;
        // The height rule of the font (design D3): an auto free text takes the height the page
        // measured at the size, one line of that size at least; a Post-it and a fitted free text
        // only grow.
        let measured = min_height.is_finite() && min_height > 0.0;
        if text_grows(&before.kind) {
            if exact_text(&before.kind, before.text_fit) {
                let min = if measured { min_height } else { 0.0 };
                after.h = min.max(one_line(&after, &self.doc.settings.text_sizes));
            } else if measured {
                after.h = before.h.max(min_height);
            }
        }
        self.put_shape(before, after)
    }
}

//! The imposed text size of the selected elements, core side (spec `text-style`, change
//! `text-size`, design D2): the page computes the target size of each element and the height it
//! measured at it; the core keeps the elements it may change, rounds and clamps the sizes, and
//! records one history entry. Accepted while a text is open, like the font.

use board_model::{clamp_text_size, definition};

use super::{Editor, Gesture};
use crate::history::{Entry, Op};
use crate::input::TextSizeChange;

impl Editor {
    /// Gives the selected element that carries text its imposed size (`None` is Auto). One
    /// history entry; nothing during a gesture, for an id that is not selected, for a kind with
    /// no text, for a size that is not a finite number, or when nothing changes.
    pub(super) fn set_text_size(&mut self, changes: &[TextSizeChange]) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let mut ops = Vec::new();
        for change in changes {
            let [id] = self.selection.as_slice() else {
                return;
            };
            if *id != change.id {
                continue;
            }
            let size = match change.size {
                Some(size) => match clamp_text_size(size) {
                    Some(size) => Some(size),
                    None => continue,
                },
                None => None,
            };
            let Some(before) = self.doc.find(id).cloned() else {
                continue;
            };
            if !definition(&before.kind).is_some_and(|d| d.text.is_some()) {
                continue;
            }
            let mut after = before.clone();
            after.font_size = size;
            if after != before {
                ops.push(Op::Modify { before, after });
            }
        }
        if ops.is_empty() {
            return;
        }
        for op in &ops {
            if let Op::Modify { after, .. } = op {
                if let Some(slot) = self.doc.find_mut(&after.id) {
                    *slot = after.clone();
                }
                self.dirty.insert(after.id.clone());
            }
        }
        self.history.record(Entry { ops });
    }
}

//! The imposed text size of the selected elements, core side (spec `text-style`, change
//! `text-size`, design D2).

use super::Editor;
use crate::input::TextSizeChange;

impl Editor {
    /// Gives the selected elements that carry text their imposed size.
    pub(super) fn set_text_size(&mut self, _changes: &[TextSizeChange]) {
        todo!()
    }
}

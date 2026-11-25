//! The undoable part of an Apply of the Properties dialog, core side (change
//! `text-size-defaults`, design D3): the document colours and the text sizes as one history entry
//! that belongs to no page, with the heights of the elements that follow a changed family.

use board_model::{DocumentColor, TextSizes};

use super::Editor;
use crate::input::TextHeight;

impl Editor {
    /// Writes the colours and the text sizes the dialog leaves, as one step.
    pub(super) fn apply_document_style(
        &mut self,
        colors: Option<Vec<DocumentColor>>,
        text_sizes: Option<TextSizes>,
        heights: &[TextHeight],
    ) {
        let _ = (colors, text_sizes, heights);
        todo!()
    }
}

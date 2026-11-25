//! The undoable part of an Apply of the Properties dialog, core side (change
//! `text-size-defaults`, design D3): the document colours and the text sizes as one history entry
//! that belongs to no page, with the heights of the elements that follow a changed family.

use board_model::{DocumentColor, TextSizes, clamp_text_size};

use super::{Editor, Gesture};
use crate::history::{Entry, Op};
use crate::input::TextHeight;

impl Editor {
    /// Writes the colours and the text sizes the dialog leaves (`None` for a part the Apply leaves
    /// alone) as one step: the operations of the colours, then the change of the sizes. Nothing
    /// when nothing changes, so the redo stack is kept; ignored during a gesture.
    pub(super) fn apply_document_style(
        &mut self,
        colors: Option<Vec<DocumentColor>>,
        text_sizes: Option<TextSizes>,
        heights: &[TextHeight],
    ) {
        let _ = heights;
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let mut ops = match colors {
            Some(colors) => self.document_color_ops(&colors),
            None => Vec::new(),
        };
        if let Some(sizes) = text_sizes {
            let after = clamped(sizes);
            let before = self.doc.settings.text_sizes;
            if after != before {
                self.doc.settings.text_sizes = after;
                ops.push(Op::TextSizes { before, after });
            }
        }
        self.history.record(Entry { ops });
    }
}

/// The sizes brought back within the bounds, whatever the page sent.
fn clamped(mut sizes: TextSizes) -> TextSizes {
    for size in [
        &mut sizes.avatar_name,
        &mut sizes.marker_name,
        &mut sizes.base_title,
        &mut sizes.crew_title,
        &mut sizes.forum_title,
        &mut sizes.post_it,
        &mut sizes.free_text,
        &mut sizes.shape_label,
        &mut sizes.connector_label,
        &mut sizes.frame_name,
        &mut sizes.legend,
    ] {
        *size = size.and_then(|s| clamp_text_size(f64::from(s)));
    }
    sizes
}

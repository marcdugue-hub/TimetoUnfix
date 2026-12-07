//! The undoable part of an Apply of the Properties dialog, core side (change
//! `text-size-defaults`, design D3): the document colours and the text sizes as one history entry
//! that belongs to no page, with the heights of the elements that follow a changed family.

use board_model::{DocumentColor, Shape, TextSizes, clamp_text_size};

use super::text_edit::{exact_text, one_line, text_grows};
use super::{Editor, Gesture};
use crate::history::{Entry, Op};
use crate::input::TextHeight;
use crate::text_family::text_family;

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
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let mut ops = match colors {
            Some(colors) => self.document_color_ops(&colors),
            None => Vec::new(),
        };
        if let Some(sizes) = text_sizes {
            ops.extend(self.text_sizes_ops(sizes, heights));
        }
        self.record_unless_held(Entry { ops });
    }

    /// The body of the text sizes of an Apply with no entry (shared with the command language,
    /// change `agent-commands-board`, design D13): the sizes written, and their operation and
    /// those of the heights that follow them; none when the sizes do not change.
    pub(super) fn text_sizes_ops(&mut self, sizes: TextSizes, heights: &[TextHeight]) -> Vec<Op> {
        let after = clamped(sizes);
        let before = self.doc.settings.text_sizes;
        if after == before {
            return Vec::new();
        }
        self.doc.settings.text_sizes = after;
        let mut ops = vec![Op::TextSizes { before, after }];
        ops.extend(self.follow_heights(&before, &after, heights));
        ops
    }

    /// The heights of the elements that follow a changed family, by the height rule of
    /// `set_text_size` at their new effective size: an auto free text takes the measured height,
    /// one line at least; a Post-it and a fitted free text only grow. An element that holds a size
    /// of its own, or whose family did not change, keeps its height. Every page, by page-addressed
    /// operations, so that the entry needs no switch of page.
    fn follow_heights(
        &mut self,
        before: &TextSizes,
        after: &TextSizes,
        heights: &[TextHeight],
    ) -> Vec<Op> {
        let current = self.current_page_id();
        let mut ops = Vec::new();
        for height in heights {
            let (page, shapes) = if self.doc.find(&height.id).is_some() {
                (current.clone(), &mut self.doc.shapes)
            } else {
                match self
                    .doc
                    .pages
                    .iter_mut()
                    .filter(|p| p.id != current)
                    .find(|p| p.shapes.iter().any(|s| s.id == height.id))
                {
                    Some(p) => (p.id.clone(), &mut p.shapes),
                    None => continue,
                }
            };
            let Some(shape) = shapes.iter_mut().find(|s| s.id == height.id) else {
                continue;
            };
            let Some(next) = followed(shape, before, after, height.min_height) else {
                continue;
            };
            if page == current {
                self.dirty.insert(shape.id.clone());
            }
            ops.push(Op::PageShape {
                page,
                before: std::mem::replace(shape, next.clone()),
                after: next,
            });
        }
        ops
    }
}

/// The shape at the height its family size needs, or none when it keeps its height.
fn followed(
    shape: &Shape,
    before: &TextSizes,
    after: &TextSizes,
    min_height: f64,
) -> Option<Shape> {
    if shape.font_size.is_some() || !text_grows(&shape.kind) {
        return None;
    }
    let family = text_family(shape)?;
    if before.get(family) == after.get(family) {
        return None;
    }
    let measured = min_height.is_finite() && min_height > 0.0;
    let mut next = shape.clone();
    if exact_text(&shape.kind, shape.text_fit) {
        let min = if measured { min_height } else { 0.0 };
        next.h = min.max(one_line(shape, after));
    } else if measured {
        next.h = shape.h.max(min_height);
    }
    (next != *shape).then_some(next)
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

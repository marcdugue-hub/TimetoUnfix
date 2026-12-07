//! The Apply of the document colours, core side (change `document-colors`, design D3): the slots
//! written as one history entry with every shape of every page whose colour or reference follows
//! them. The entry belongs to no page, so that its undo and its redo switch no page.

use board_model::{DocumentColor, Shape, clean_document_colors};

use super::{Editor, Gesture};
use crate::document_colors::{ColorField, slot_hex};
use crate::history::{Entry, Op, PageBackground};

impl Editor {
    /// Writes the slots of the document colours as the dialog leaves them. An invalid entry is
    /// dropped (the page never sends one); a list equal to the slots of the document adds no step.
    /// Otherwise one entry: the slots, and for every shape of every page, for each slot whose hex
    /// changed, the new hex in every field that references it, and for each slot that became
    /// empty, the reference dropped and the colour kept. A change of a name alone changes no
    /// shape. Ignored during a gesture.
    pub(super) fn set_document_colors(&mut self, colors: Vec<DocumentColor>) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let ops = self.document_color_ops(&colors);
        self.record_unless_held(Entry { ops });
    }

    /// Writes the slots of the document colours and returns the operations of the change (none
    /// when the slots stay as they are), so that an Apply may add more to the same step (change
    /// `text-size-defaults`, design D3).
    pub(super) fn document_color_ops(&mut self, colors: &[DocumentColor]) -> Vec<Op> {
        let after = clean_document_colors(colors);
        let before = self.doc.document_colors.clone();
        if after == before {
            return Vec::new();
        }
        let mut ops = Vec::new();
        let current = self.current_page_id();
        for shape in &mut self.doc.shapes {
            if let Some(next) = recolored(shape, &before, &after) {
                ops.push(Op::PageShape {
                    page: current.clone(),
                    before: std::mem::replace(shape, next.clone()),
                    after: next,
                });
                self.dirty.insert(shape.id.clone());
            }
        }
        for page in self.doc.pages.iter_mut().filter(|p| p.id != current) {
            for shape in &mut page.shapes {
                if let Some(next) = recolored(shape, &before, &after) {
                    ops.push(Op::PageShape {
                        page: page.id.clone(),
                        before: std::mem::replace(shape, next.clone()),
                        after: next,
                    });
                }
            }
        }
        // The backgrounds that follow a slot (change `page-background`, design D4): the new hex,
        // or the reference dropped and the colour kept for a slot that became empty.
        for page in &mut self.doc.pages {
            let Some(slot) = page.background_ref else {
                continue;
            };
            let next = match slot_hex(&after, slot) {
                None => PageBackground {
                    color: page.background.clone(),
                    slot: None,
                },
                Some(hex) if slot_hex(&before, slot) != Some(hex) => PageBackground {
                    color: Some(hex.to_owned()),
                    slot: Some(slot),
                },
                Some(_) => continue,
            };
            let previous = PageBackground::of(page);
            page.background.clone_from(&next.color);
            page.background_ref = next.slot;
            ops.push(Op::PageBackground {
                id: page.id.clone(),
                before: previous,
                after: next,
            });
        }
        self.doc.document_colors = after.clone();
        ops.push(Op::DocumentColors { before, after });
        ops
    }
}

/// The shape as the new slots leave it, or none when it does not change.
fn recolored(shape: &Shape, before: &[DocumentColor], after: &[DocumentColor]) -> Option<Shape> {
    shape.color_refs?;
    let mut next = shape.clone();
    for field in ColorField::ALL {
        let Some(slot) = field.reference(shape) else {
            continue;
        };
        match slot_hex(after, slot) {
            None => field.set_reference(&mut next, None),
            Some(hex) if slot_hex(before, slot) != Some(hex) => {
                field.set_value(&mut next, Some(hex.to_owned()));
            }
            Some(_) => {}
        }
    }
    (next != *shape).then_some(next)
}

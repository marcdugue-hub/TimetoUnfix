//! Placing images (image-import, design D4): the one input that adds the images of an import or a
//! drop, and the function it is built on. The bytes of an asset are never here: the session holds
//! them, the binding puts them there before the input arrives.

use board_model::{KindId, Shape, ShapeId, definition};

use super::Editor;
use crate::geometry::{Pt, pt};
use crate::history::Entry;
use crate::ids::issue_id;
use crate::input::ImageItem;
use crate::membership::parent_for;
use crate::placement::{Layout, fit_longer_side};

/// The numbers of the image kind, from its definition: the longer side and the cascade step.
fn image_numbers() -> Option<(f64, f64)> {
    let spec = definition(&KindId::new("image"))?.image?;
    Some((spec.max_side, spec.cascade))
}

impl Editor {
    /// The Import image input: `images` are placed with the cascade of the definition, the first
    /// centered on the screen point `at` or, with none, on the center of the `width` by `height`
    /// viewport. Nothing happens while a gesture runs.
    pub(super) fn place_images_at_view(
        &mut self,
        width: f64,
        height: f64,
        at: Option<Pt>,
        images: &[ImageItem],
    ) {
        let Some((_, step)) = image_numbers() else {
            return;
        };
        let screen = at.unwrap_or_else(|| pt(width / 2.0, height / 2.0));
        let anchor = self.screen_to_doc(screen);
        self.place_images(images, anchor, Layout::Cascade { step });
    }

    /// Places an image for each item whose asset the session holds and whose size is a positive
    /// number, in the order given, as **one** undo step, and selects them. The size of an image is
    /// the size of its picture reduced to the longer side of the definition. `anchor` is the
    /// document point that the first image is centered on, or, for a grid, the center of the grid.
    /// Gives back the ids of the images placed, in paint order; nothing placed records nothing and
    /// leaves the selection, the history and the redo stack as they are.
    ///
    /// The images take their place in the paint order by the rank of the definition and their
    /// parent from their own center, like any created shape (`nested-containment`).
    pub fn place_images(
        &mut self,
        items: &[ImageItem],
        anchor: Pt,
        layout: Layout,
    ) -> Vec<ShapeId> {
        let kind = KindId::new("image");
        let (Some(def), Some((max_side, _))) = (definition(&kind), image_numbers()) else {
            return Vec::new();
        };
        // The sizes of the images that can be placed.
        let sized: Vec<(&ImageItem, f64, f64)> = items
            .iter()
            .filter(|i| self.assets.contains_key(&i.asset))
            .filter(|i| i.w.is_finite() && i.h.is_finite() && i.w > 0.0 && i.h > 0.0)
            .map(|i| {
                let (w, h) = fit_longer_side(i.w, i.h, max_side);
                (i, w, h)
            })
            .collect();
        if sized.is_empty() {
            return Vec::new();
        }
        let centers = centers(&sized, anchor, layout);
        let groups = self.doc.groups.clone();
        let mut placed = Vec::with_capacity(sized.len());
        for ((item, w, h), center) in sized.iter().zip(centers) {
            let id = issue_id(&mut self.doc, &kind);
            let mut shape = Shape {
                id: id.clone(),
                kind: kind.clone(),
                parent: None,
                x: center.x - w / 2.0,
                y: center.y - h / 2.0,
                w: *w,
                h: *h,
                angle: None,
                text: None,
                avatar: None,
                fill: None,
                icon_fill: None,
                font: None,
                text_color: None,
                text_box: None,
                text_fit: false,
                group: None,
                number: None,
                asset: Some(item.asset.clone()),
            };
            let index = self.paint_index(def.layer);
            shape.parent = if def.role.contained {
                parent_for(&self.doc, index, center)
            } else {
                None
            };
            self.doc.shapes.insert(index, shape);
            self.dirty.insert(id.clone());
            placed.push(id);
        }
        let entry: Entry = self.creation_entry(&placed, groups);
        self.history.record(entry);
        self.text_box = None;
        self.selection = placed.clone();
        self.order_dirty = true;
        placed
    }
}

/// The center of each image: on the anchor and then on the cascade, or in the cells of the grid.
fn centers(sized: &[(&ImageItem, f64, f64)], anchor: Pt, layout: Layout) -> Vec<Pt> {
    match layout {
        Layout::Cascade { step } => (0..sized.len())
            .map(|i| pt(anchor.x + step * i as f64, anchor.y + step * i as f64))
            .collect(),
        Layout::Grid { columns, gap } => {
            let columns = columns.clamp(1, sized.len());
            let rows = sized.len().div_ceil(columns);
            let cell_w = sized.iter().map(|s| s.1).fold(0.0, f64::max);
            let cell_h = sized.iter().map(|s| s.2).fold(0.0, f64::max);
            let total_w = cell_w * columns as f64 + gap * (columns - 1) as f64;
            let total_h = cell_h * rows as f64 + gap * (rows - 1) as f64;
            (0..sized.len())
                .map(|i| {
                    let (row, column) = (i / columns, i % columns);
                    pt(
                        anchor.x - total_w / 2.0 + cell_w / 2.0 + column as f64 * (cell_w + gap),
                        anchor.y - total_h / 2.0 + cell_h / 2.0 + row as f64 * (cell_h + gap),
                    )
                })
                .collect()
        }
    }
}

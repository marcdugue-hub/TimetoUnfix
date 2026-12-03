//! Placing images (image-import, design D4): the one input that adds the images of an import or a
//! drop, and the function it is built on. The bytes of an asset are never here: the session holds
//! them, the binding puts them there before the input arrives.

use board_model::{ImageSpec, KindId, Shape, ShapeId, definition};

use super::Editor;
use crate::geometry::{Pt, pt};
use crate::history::Entry;
use crate::ids::issue_id_in;
use crate::input::{ImageItem, PlaceLayout};
use crate::membership::parent_for;
use crate::placement::{Layout, fit_longer_side};

/// The distance within which two centers are the same place, in document units.
const SAME_PLACE: f64 = 0.01;

/// The numbers of a kind that shows a picture, from its definition (none for any other kind).
fn image_spec(kind: &KindId) -> Option<ImageSpec> {
    definition(kind)?.image
}

/// The layout a call asks for, within what the kind allows: a kind that does not stack or has no
/// grid keeps the cascade of the images.
fn layout_for(spec: &ImageSpec, asked: Option<PlaceLayout>) -> Layout {
    let step = spec.cascade;
    match (asked, spec.grid) {
        (Some(PlaceLayout::Stack), _) if spec.stack => Layout::Stack { step },
        (Some(PlaceLayout::Grid), Some(grid)) => Layout::Grid {
            columns: grid.columns,
            gap: grid.gap,
        },
        _ => Layout::Cascade { step },
    }
}

impl Editor {
    /// The Import image and Cards inputs: `images` are placed as shapes of `kind` with the layout
    /// asked within what the definition allows (the cascade of the images by default), the first
    /// centered on the screen point `at` or, with none, on the center of the `width` by `height`
    /// viewport. Nothing happens while a gesture runs.
    pub(super) fn place_images_at_view(
        &mut self,
        width: f64,
        height: f64,
        at: Option<Pt>,
        images: &[ImageItem],
        kind: &KindId,
        layout: Option<PlaceLayout>,
    ) {
        let Some(spec) = image_spec(kind) else {
            return;
        };
        let screen = at.unwrap_or_else(|| pt(width / 2.0, height / 2.0));
        let anchor = self.screen_to_doc(screen);
        self.place_images(kind, images, anchor, layout_for(&spec, layout));
    }

    /// Places a shape of `kind` (a kind whose definition shows a picture: the image, the card) for
    /// each item whose asset the session holds and whose size is a positive number, in the order
    /// given, as **one** undo step, and selects them. The size of the picture is the size of the
    /// item reduced to the longer side of the definition; a kind with a banner strip gets a box
    /// taller than its picture by the strip. `anchor` is the document point that the first shape is
    /// centered on, or, for a grid, the center of the grid.
    /// Gives back the ids of the images placed, in paint order; nothing placed records nothing and
    /// leaves the selection, the history and the redo stack as they are.
    ///
    /// The images take their place in the paint order by the rank of the definition and their
    /// parent from their own center, like any created shape (`nested-containment`).
    pub fn place_images(
        &mut self,
        kind: &KindId,
        items: &[ImageItem],
        anchor: Pt,
        layout: Layout,
    ) -> Vec<ShapeId> {
        let (Some(def), Some(spec)) = (definition(kind), image_spec(kind)) else {
            return Vec::new();
        };
        let max_side = spec.max_side;
        // The sizes of the images that can be placed.
        let sized: Vec<(&ImageItem, f64, f64)> = items
            .iter()
            .filter(|i| self.assets.contains_key(&i.asset))
            .filter(|i| i.w.is_finite() && i.h.is_finite() && i.w > 0.0 && i.h > 0.0)
            .map(|i| {
                let (w, h) = fit_longer_side(i.w, i.h, max_side);
                (i, w, h * (1.0 + spec.strip))
            })
            .collect();
        if sized.is_empty() {
            return Vec::new();
        }
        let anchor = match layout {
            Layout::Stack { step } => self.free_place(kind, anchor, step),
            _ => anchor,
        };
        let centers = centers(&sized, anchor, layout);
        let groups = self.doc.groups.clone();
        let mut placed = Vec::with_capacity(sized.len());
        for ((item, w, h), center) in sized.iter().zip(centers) {
            let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), kind);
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
                vertical_align: None,
                text_box: None,
                stroke: None,
                stroke_width: None,
                dash: None,
                radius: None,
                no_fill: None,
                connector: None,
                text_fit: false,
                color_refs: None,
                font_size: None,
                locked: false,
                name: None,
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

    /// The first place of the series `anchor`, `anchor + step`, `anchor + 2 * step`... (right and
    /// down) where no shape of `kind` has its center: the place of the next card of a series of
    /// clicks. It reads the document, so it is the same after an undo, a redo and a replay.
    fn free_place(&self, kind: &KindId, anchor: Pt, step: f64) -> Pt {
        let taken = |p: Pt| {
            self.doc.shapes.iter().any(|s| {
                s.kind == *kind
                    && (s.x + s.w / 2.0 - p.x).abs() < SAME_PLACE
                    && (s.y + s.h / 2.0 - p.y).abs() < SAME_PLACE
            })
        };
        let mut place = anchor;
        // One shape cannot hold more than one place, so the series ends within the shape count.
        for _ in 0..=self.doc.shapes.len() {
            if !taken(place) {
                break;
            }
            place = pt(place.x + step, place.y + step);
        }
        place
    }
}

/// The center of each image: on the anchor and then on the cascade, or in the cells of the grid.
fn centers(sized: &[(&ImageItem, f64, f64)], anchor: Pt, layout: Layout) -> Vec<Pt> {
    match layout {
        Layout::Cascade { step } | Layout::Stack { step } => (0..sized.len())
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

//! The legend in the editor: its automatic size, and the one input that inserts it or finds it
//! (spec `legend`, design D4 and D5). The rows are a pure function in `legend.rs`.

use board_model::{KindId, Shape, definition};

use super::Editor;
use crate::geometry::pt;
use crate::history::{Entry, Op};
use crate::ids::issue_id_in;
use crate::legend;

impl Editor {
    /// Writes the automatic size of every shape whose definition has a layout (the legend): its
    /// width, and the height its rows give, with the top left corner kept. The settle is derived
    /// data and records nothing: undo and redo replay recorded operations, and the call that ran
    /// them settles the legend in the same call (design D4). A shape whose size is already right
    /// is not touched, so a settle that has nothing to do reports no change.
    pub(super) fn settle_legend(&mut self) {
        let mut rows: Option<usize> = None;
        let mut resized = Vec::new();
        for (index, shape) in self.doc.shapes.iter().enumerate() {
            let Some(layout) = definition(&shape.kind).and_then(|d| d.layout) else {
                continue;
            };
            let count = *rows.get_or_insert_with(|| legend::rows(&self.doc).len());
            let h = layout.height(count);
            if (shape.w - layout.width).abs() > f64::EPSILON || (shape.h - h).abs() > f64::EPSILON {
                resized.push((index, layout.width, h));
            }
        }
        for (index, w, h) in resized {
            let shape = &mut self.doc.shapes[index];
            shape.w = w;
            shape.h = h;
            self.dirty.insert(shape.id.clone());
        }
    }

    /// The Legend button (spec `legend`, "The Legend button inserts the legend or finds it"):
    /// with no legend in the document it creates one centered on the center of a `width` by
    /// `height` viewport, selects it and records one undo step; with one it selects it and places
    /// the camera so that its center is the center of the viewport, at the same zoom, and records
    /// nothing. A hand-written file may hold several: the first in the paint order is taken.
    pub(super) fn show_legend(&mut self, width: f64, height: f64) {
        let existing = self
            .doc
            .shapes
            .iter()
            .find(|s| definition(&s.kind).is_some_and(|d| d.layout.is_some()))
            .cloned();
        if let Some(legend) = existing {
            self.text_box = None;
            self.selection = vec![legend.id.clone()];
            let center = pt(legend.x + legend.w / 2.0, legend.y + legend.h / 2.0);
            self.place_camera_about(center, self.camera.zoom, width, height);
            return;
        }
        let kind = KindId::new("legend");
        let Some(def) = definition(&kind) else { return };
        let Some(layout) = def.layout else { return };
        let view_center = self.screen_to_doc(pt(width / 2.0, height / 2.0));
        let h = layout.height(legend::rows(&self.doc).len());
        let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), &kind);
        let shape = Shape {
            id: id.clone(),
            kind,
            parent: None,
            x: view_center.x - layout.width / 2.0,
            y: view_center.y - h / 2.0,
            w: layout.width,
            h,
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
            asset: None,
        };
        let index = self.paint_index(def.layer);
        self.doc.shapes.insert(index, shape.clone());
        self.history.record(Entry {
            ops: vec![Op::Create { shape, index }],
        });
        self.text_box = None;
        self.selection = vec![id.clone()];
        self.dirty.insert(id);
        self.order_dirty = true;
    }

    /// The rows of the legend, as the page draws them.
    pub fn legend_rows(&self) -> Vec<legend::LegendRow> {
        legend::rows(&self.doc)
    }
}

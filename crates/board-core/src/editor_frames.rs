//! The frame (spec `frames`, change `frames`): its size from the frame ratio of the document and its
//! default name in the language of the document (design D3, D5 and D6).

use board_model::{FrameRatio, Shape, ShapeDef, ShapeId, definition, frame_word};

use super::Editor;
use crate::geometry::{Poly, Pt, distance_to_outline, point_in_convex, pt};
use crate::history::{Entry, Op};

/// The longest name of a frame, in characters (as the name of a page).
const MAX_FRAME_NAME: usize = 80;

/// The gap between the top edge of a frame and the bottom of its drawn name, in screen pixels.
const NAME_GAP: f64 = 4.0;

/// The default name of a new frame on a page: `"<word> N"`, N the smallest whole number from 1
/// that no frame of the page carries with that word (design D6). A pure function of the shapes of
/// the page.
pub fn default_frame_name(shapes: &[Shape], language: Option<&str>) -> String {
    let word = frame_word(language);
    let taken = |n: u32| {
        let name = format!("{word} {n}");
        shapes.iter().any(|s| {
            board_model::definition(&s.kind).is_some_and(|d| d.frame.is_some())
                && s.name.as_deref() == Some(name.as_str())
        })
    };
    let n = (1..).find(|n| !taken(*n)).unwrap_or(1);
    format!("{word} {n}")
}

/// A name typed for a frame: trimmed and cut at 80 characters (design D7); empty keeps the former.
pub(super) fn frame_name(raw: &str) -> String {
    raw.trim().chars().take(MAX_FRAME_NAME).collect()
}

impl Editor {
    /// The width over height of every frame: the frame ratio of the document.
    pub(super) fn frame_ratio(&self) -> f64 {
        self.doc.settings.frame_ratio.value()
    }

    /// The default size of a shape of `def`: for a frame, the default height and the width the
    /// ratio of the document gives it; for every other kind, the size of the table.
    pub(super) fn default_size_of(&self, def: &ShapeDef) -> (f64, f64) {
        match def.frame {
            Some(f) => (f.default_height * self.frame_ratio(), f.default_height),
            None => (def.default_size.w, def.default_size.h),
        }
    }

    /// Gives a new frame its default name, in the language of the document (design D6).
    pub(super) fn name_new_frame(&self, def: &ShapeDef, shape: &mut Shape) {
        if def.frame.is_some() {
            shape.name = Some(default_frame_name(
                &self.doc.shapes,
                self.doc.language.as_deref(),
            ));
        }
    }

    /// Keeps the size of the drawn name of a frame the page measured, in screen pixels. Ignored for
    /// a shape that is not a frame, for a name that is not its current one and for a size that is
    /// not a size.
    pub(super) fn name_extent(&mut self, id: &str, name: &str, w: f64, h: f64) {
        if !(w.is_finite() && h.is_finite() && w > 0.0 && h > 0.0) {
            return;
        }
        let id = ShapeId::new(id);
        let Some(shape) = self.doc.find(&id) else {
            return;
        };
        let is_frame = definition(&shape.kind).is_some_and(|d| d.frame.is_some());
        if !is_frame || shape.name.as_deref() != Some(name) {
            return;
        }
        self.name_extents.insert(id, (name.to_owned(), w, h));
    }

    /// The box of the drawn name of a frame in document units, as a polygon: on its left edge, its
    /// bottom `NAME_GAP` screen pixels above its top edge, of the measured size. None before a
    /// measure of its current name arrives.
    pub(super) fn frame_name_box(&self, s: &Shape) -> Option<Poly> {
        let (name, w, h) = self.name_extents.get(&s.id)?;
        if s.name.as_deref() != Some(name.as_str()) {
            return None;
        }
        let zoom = self.camera.zoom;
        let bottom = s.y - NAME_GAP / zoom;
        let (w, h) = (w / zoom, h / zoom);
        Some(vec![
            pt(s.x, bottom - h),
            pt(s.x + w, bottom - h),
            pt(s.x + w, bottom),
            pt(s.x, bottom),
        ])
    }

    /// A frame is hit within `band` screen pixels of its line, on either side, and on its name.
    pub(super) fn frame_hit(&self, s: &Shape, poly: &Poly, p: Pt) -> bool {
        let band = definition(&s.kind)
            .and_then(|d| d.frame)
            .map_or(0.0, |f| f.band);
        distance_to_outline(p, poly) <= band / self.camera.zoom
            || self
                .frame_name_box(s)
                .is_some_and(|b| point_in_convex(p, &b))
    }

    /// The minimum size of a resize: a frame stops at its minimum width and the height the ratio
    /// of the document gives it (frames, design D8); every other kind at its own minimum.
    pub(super) fn resize_minimum(&self, s: &Shape) -> (f64, f64) {
        match definition(&s.kind).and_then(|d| d.frame) {
            Some(f) => (f.min_width, f.min_width / self.frame_ratio()),
            None => crate::membership::minimum_size(&self.doc, s),
        }
    }

    /// The frame ratio of the document (design D11): a setting, never an undo step. A value that
    /// is not a ratio of the two is ignored.
    pub(super) fn set_frame_ratio(&mut self, ratio: &str) {
        self.doc.settings.frame_ratio = match ratio {
            "16:9" => FrameRatio::Wide,
            "4:3" => FrameRatio::Standard,
            _ => return,
        };
    }

    /// Gives every frame of every page the height its width and the frame ratio of the document
    /// give it, its top left corner kept (design D3). Derived data, never a history operation: a
    /// frame already right is not touched.
    pub(super) fn settle_frames(&mut self) {
        let ratio = self.frame_ratio();
        let fit = |s: &mut Shape| -> bool {
            if !definition(&s.kind).is_some_and(|d| d.frame.is_some()) {
                return false;
            }
            let h = s.w / ratio;
            if (s.h - h).abs() <= 1e-9 {
                return false;
            }
            s.h = h;
            true
        };
        for s in &mut self.doc.shapes {
            if fit(s) {
                self.dirty.insert(s.id.clone());
            }
        }
        for page in &mut self.doc.pages {
            for s in &mut page.shapes {
                fit(s);
            }
        }
    }

    /// Renames a frame (design D7): the name trimmed and cut at 80 characters, an empty result
    /// keeping the former name; one `Op::Modify` when it changes, nothing otherwise. The field of the
    /// name closes, the frame stays selected.
    pub(super) fn rename_frame(&mut self, id: &str, raw: &str) {
        let id = ShapeId::new(id);
        if self.editing.as_ref() == Some(&id) {
            self.editing = None;
        }
        let Some(before) = self.doc.find(&id).cloned() else {
            return;
        };
        if !definition(&before.kind).is_some_and(|d| d.frame.is_some()) {
            return;
        }
        let name = frame_name(raw);
        if name.is_empty() || before.name.as_deref() == Some(name.as_str()) {
            return;
        }
        let mut after = before.clone();
        after.name = Some(name);
        if let Some(slot) = self.doc.find_mut(&id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id);
    }
}

//! The frame (spec `frames`, change `frames`): its size from the frame ratio of the document and its
//! default name in the language of the document (design D3, D5 and D6).

use board_model::{Shape, ShapeDef, frame_word};

use super::Editor;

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
}

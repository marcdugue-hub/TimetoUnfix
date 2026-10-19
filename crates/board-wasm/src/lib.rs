//! WebAssembly binding of `board-core`. It exposes the core and nothing else: the page forwards
//! raw input and draws the deltas it gets back.

use board_core::{Camera, Definitions, Delta, Document, Editor, HistoryCounts, Input, Pt};
use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

/// One board: a document, its history and the session state.
#[wasm_bindgen]
pub struct Board {
    editor: Editor,
}

impl Default for Board {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl Board {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Board {
        Board {
            editor: Editor::new(),
        }
    }

    /// The table of definitions of the kinds of shape. The page loads it once at start and draws
    /// every shape from it.
    pub fn definitions(&self) -> Result<Ts<Definitions>, JsError> {
        Ok(Definitions::all().into_ts()?)
    }

    /// Replaces the document (fixtures, first paint) and returns the full delta.
    pub fn seed(&mut self, doc: Ts<Document>) -> Result<Ts<Delta>, JsError> {
        self.editor.seed(doc.to_rust()?);
        Ok(self.editor.full_delta().into_ts()?)
    }

    /// Handles one raw input event and returns what to redraw.
    pub fn handle(&mut self, input: Ts<Input>) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.handle(input.to_rust()?).into_ts()?)
    }

    /// Everything, as after a seed.
    pub fn full_delta(&mut self) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.full_delta().into_ts()?)
    }

    pub fn document(&self) -> Result<Ts<Document>, JsError> {
        Ok(self.editor.document().clone().into_ts()?)
    }

    pub fn history(&self) -> Result<Ts<HistoryCounts>, JsError> {
        Ok(HistoryCounts {
            undo: self.editor.undo_count(),
            redo: self.editor.redo_count(),
        }
        .into_ts()?)
    }

    pub fn selection(&self) -> Vec<String> {
        self.editor
            .selection()
            .iter()
            .map(|s| s.0.clone())
            .collect()
    }

    /// Fixture: places the camera and returns the delta to draw.
    pub fn set_camera(&mut self, camera: Ts<Camera>) -> Result<Ts<Delta>, JsError> {
        Ok(self.editor.set_camera(camera.to_rust()?).into_ts()?)
    }

    pub fn camera(&self) -> Result<Ts<Camera>, JsError> {
        Ok(self.editor.camera().into_ts()?)
    }

    pub fn to_screen(&self, x: f64, y: f64) -> Result<Ts<Pt>, JsError> {
        let (x, y) = self.editor.to_screen(x, y);
        Ok(Pt { x, y }.into_ts()?)
    }
}

//! Targeting (change `agent-commands`, design D5): an element of the current page named by its id,
//! its label, or a path of labels.

use board_model::{Document, ShapeId};

use crate::commands::CommandError;

/// The element of the current page that `reference` names, or the error that says why none or
/// several do. `pointer` is the JSON Pointer of the reference in the command.
pub fn resolve(doc: &Document, reference: &str, pointer: &str) -> Result<ShapeId, CommandError> {
    let _ = (doc, reference, pointer);
    todo!()
}

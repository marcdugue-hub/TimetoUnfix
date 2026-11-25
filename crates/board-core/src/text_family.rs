//! The text size family of a shape (change `text-size-defaults`, design D1 and D4): read from the
//! definition of its kind and its mode, never from its key.

use board_model::{Shape, TextFamily};

/// The text size family of the text of `shape`: the one of the marker part for a Base drawn as a
/// marker, otherwise the one of its kind; `None` for a kind with no text.
pub fn text_family(shape: &Shape) -> Option<TextFamily> {
    let _ = shape;
    todo!()
}

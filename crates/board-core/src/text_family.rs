//! The text size family of a shape (change `text-size-defaults`, design D1 and D4): read from the
//! definition of its kind and its mode, never from its key.

use board_model::{Shape, TextFamily, TextSizes, definition};

use crate::membership::is_marker;

/// The text size family of the text of `shape`: the one of the marker part for a Base drawn as a
/// marker, otherwise the one of its kind; `None` for a kind with no text.
pub fn text_family(shape: &Shape) -> Option<TextFamily> {
    let d = definition(&shape.kind)?;
    match d.marker {
        Some(marker) if is_marker(shape) => Some(marker.text_family),
        _ => d.text_family,
    }
}

/// The size the document gives to the family of `shape`, if any.
pub fn family_size(shape: &Shape, sizes: &TextSizes) -> Option<u16> {
    text_family(shape).and_then(|f| sizes.get(f))
}

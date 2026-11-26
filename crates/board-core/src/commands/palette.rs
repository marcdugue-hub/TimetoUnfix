//! The palette of the Post-it by name (change `agent-commands-board`, design D3): the names and
//! hexes of `POST_IT_COLORS` (`src/app/colors.ts`), guarded by a Vitest test.

use board_model::{FillSource, ShapeDef};

/// The colours of the palette of the Post-it, in the order of the interface: a name and its hex,
/// none for the colour of the kind.
pub const POST_IT_PALETTE: [(&str, Option<&str>); 6] = [
    ("yellow", None),
    ("pink", Some("#ffd1dc")),
    ("green", Some("#c7e9b8")),
    ("blue", Some("#bfdcf5")),
    ("orange", Some("#ffd8a8")),
    ("grey", Some("#dcdcdc")),
];

/// The palette of a kind: the Post-it palette for a kind whose fill is its own or its kind's
/// colour and that is not drawn by a drag (the Post-it; the free shapes are drawn), none for the
/// others. The rule reads the parts of the definition, never the key.
pub fn palette_of(def: &ShapeDef) -> &'static [(&'static str, Option<&'static str>)] {
    if def.style.fill_source == FillSource::ShapeOrKind && def.draw.is_none() {
        &POST_IT_PALETTE
    } else {
        &[]
    }
}

/// The names of the palette, joined for a message.
pub fn names() -> String {
    POST_IT_PALETTE
        .iter()
        .map(|(name, _)| *name)
        .collect::<Vec<_>>()
        .join(", ")
}

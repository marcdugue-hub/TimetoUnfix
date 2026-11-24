//! The document colours, core side (change `document-colors`, design D2, D3, D8 and D9): the slot a
//! colour field of a shape refers to, read and written by field, and the rules that match a
//! reference with the slots of a document. No rule names a key or a colour of the palette: the
//! colour fields hold strings, and a reference is a slot number beside one of them.

use board_model::{Document, DocumentColor, Shape};

/// A colour field of a shape that a reference can belong to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ColorField {
    TextColor,
    IconFill,
    Stroke,
    Fill,
}

impl ColorField {
    pub const ALL: [ColorField; 4] = [
        ColorField::TextColor,
        ColorField::IconFill,
        ColorField::Stroke,
        ColorField::Fill,
    ];

    /// The colour the field of `shape` holds.
    pub fn value(self, shape: &Shape) -> Option<&str> {
        match self {
            ColorField::TextColor => shape.text_color.as_deref(),
            ColorField::IconFill => shape.icon_fill.as_deref(),
            ColorField::Stroke => shape.stroke.as_deref(),
            ColorField::Fill => shape.fill.as_deref(),
        }
    }

    /// Sets the colour of the field of `shape`.
    pub fn set_value(self, shape: &mut Shape, value: Option<String>) {
        match self {
            ColorField::TextColor => shape.text_color = value,
            ColorField::IconFill => shape.icon_fill = value,
            ColorField::Stroke => shape.stroke = value,
            ColorField::Fill => shape.fill = value,
        }
    }

    /// The slot the field of `shape` refers to.
    pub fn reference(self, shape: &Shape) -> Option<u8> {
        let refs = shape.color_refs?;
        match self {
            ColorField::TextColor => refs.text_color,
            ColorField::IconFill => refs.icon_fill,
            ColorField::Stroke => refs.stroke,
            ColorField::Fill => refs.fill,
        }
    }

    /// Sets or removes the reference of the field of `shape`; a shape left with no reference holds
    /// none at all, so that it is written as before.
    pub fn set_reference(self, shape: &mut Shape, slot: Option<u8>) {
        let mut refs = shape.color_refs.unwrap_or_default();
        match self {
            ColorField::TextColor => refs.text_color = slot,
            ColorField::IconFill => refs.icon_fill = slot,
            ColorField::Stroke => refs.stroke = slot,
            ColorField::Fill => refs.fill = slot,
        }
        shape.color_refs = (!refs.is_empty()).then_some(refs);
    }
}

/// The hex of the filled slot `slot` of the document, or none for an empty slot.
pub fn slot_hex(colors: &[DocumentColor], slot: u8) -> Option<&str> {
    colors
        .iter()
        .find(|c| c.slot == slot)
        .map(|c| c.hex.as_str())
}

/// The hex a setter writes for a choice made with `slot`: the hex of that slot of the document,
/// or none for an empty slot (design D2).
pub fn chosen_hex(doc: &Document, slot: u8) -> Option<String> {
    slot_hex(&doc.document_colors, slot).map(str::to_owned)
}

/// Keeps every reference of `shape` that its slot of `colors` still matches: the slot is filled,
/// the field holds a colour, and that colour is the hex of the slot, without regard to case
/// (design D8 and D9). The colours are kept as they are.
pub fn keep_matching_refs(shape: &mut Shape, colors: &[DocumentColor]) {
    if shape.color_refs.is_none() {
        return;
    }
    for field in ColorField::ALL {
        let Some(slot) = field.reference(shape) else {
            continue;
        };
        let matches = match (slot_hex(colors, slot), field.value(shape)) {
            (Some(hex), Some(value)) => hex.eq_ignore_ascii_case(value),
            _ => false,
        };
        if !matches {
            field.set_reference(shape, None);
        }
    }
}

/// The white the disc defaults to, which the reader of a shape reads as no colour.
const WHITE: &str = "#ffffff";

/// The references of a shape read from a file or a clipboard, settled against the slots of the
/// document (design D9): a disc that references a white slot gets its white back, since the reader
/// of the field reads a stored white as the default; then every reference its slot does not match
/// is dropped, the colours kept.
pub fn settle_refs(shape: &mut Shape, colors: &[DocumentColor]) {
    if let Some(slot) = ColorField::IconFill.reference(shape)
        && shape.icon_fill.is_none()
        && slot_hex(colors, slot) == Some(WHITE)
    {
        shape.icon_fill = Some(WHITE.to_owned());
    }
    keep_matching_refs(shape, colors);
}

/// Settles the background of a page once at open (change `page-background`, design D4): the
/// colour in lower case; a reference kept only when its slot is filled and holds the colour of the
/// page, without regard to case; and the board grey with no reference read as the default.
pub fn settle_background(page: &mut board_model::Page, colors: &[DocumentColor]) {
    page.background = page
        .background
        .as_deref()
        .and_then(board_model::normalized_hex);
    let matches = match (page.background_ref, page.background.as_deref()) {
        (Some(slot), Some(color)) => {
            slot_hex(colors, slot).is_some_and(|hex| hex.eq_ignore_ascii_case(color))
        }
        _ => false,
    };
    if !matches {
        page.background_ref = None;
    }
    if page.background_ref.is_none()
        && page.background.as_deref() == Some(board_model::DEFAULT_PAGE_BACKGROUND)
    {
        page.background = None;
    }
}

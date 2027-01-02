//! Data model of TimeToUnfix: shapes in paint order and the document settings.
//!
//! This crate is data and nothing else (foundations, design D1): `serde` for reading and
//! writing, no behavior that interprets a role, no math library. Rules live in `board-core`,
//! the file format in `board-file`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

pub mod definitions;
pub mod patch;
pub mod stages;

pub use definitions::{
    AvatarSpec, Definitions, DrawSpec, Family, FillSource, GridSpec, HitArea, IconAnchor, IconSpec,
    ImageSpec, Insets, LegendHeading, LegendLayout, MarkerSpec, Primitive, ResizeSpec, Role,
    ShapeDef, Size, Style, TextAlign, TextFamily, TextPlacement, TextSpec, ToolFamily,
    VerticalAlign, definition,
};
pub use patch::{DocumentState, PATCH_VERSION, Patch, PatchOp};
pub use stages::{NEUTRAL, STAGES, Stage, stage};

/// Stable identifier of a shape. Ids come from the seeded document, never from a random source.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct ShapeId(pub String);

impl ShapeId {
    pub fn new(id: &str) -> Self {
        Self(id.to_owned())
    }
}

/// Stable identifier of a group. Ids come from the same seeded counter as shape ids, so that a
/// replay is deterministic and a group id can never be taken twice (design D1).
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(transparent)]
pub struct GroupId(pub String);

impl GroupId {
    pub fn new(id: &str) -> Self {
        Self(id.to_owned())
    }
}

/// A group: an id and the group it belongs to, when it is nested. Data only: whether a group is
/// valid, what a unit is and how grouping works are rules of `board-core` (design D1).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Group {
    pub id: GroupId,
    /// The group this one is a child of, written only when it is nested.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub parent: Option<GroupId>,
}

/// Key of a kind of shape: a plain string in the document, looked up in the table of
/// definitions (`definitions`). The core reads the role and the primitive of the definition,
/// never the key.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(transparent)]
pub struct KindId(pub String);

impl KindId {
    pub fn new(key: &str) -> Self {
        Self(key.to_owned())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// What makes a shape a person: the face drawn on its disc and its role. The model holds the name
/// of the face (a file stem of `assets/avatars/smyley/flat/`) and no image: the page owns the
/// images, as it owns the pictograms. A Member writes no role.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Avatar {
    pub face: String,
    /// The Lead look (a grey disc with a double ring, P2). Written only when true.
    #[serde(default, skip_serializing_if = "is_false")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub lead: bool,
}

fn is_false(value: &bool) -> bool {
    !*value
}

/// Reads a flag that is true only when the file writes `true`: any other value (`false`, a string,
/// a number, null) reads as false, so that a hand-written file never fails for it (change
/// `shape-lock`, design D1).
fn lenient_bool<'de, D>(deserializer: D) -> Result<bool, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Flag(bool),
        Other(serde::de::IgnoredAny),
    }
    Ok(matches!(
        Option::<Lenient>::deserialize(deserializer)?,
        Some(Lenient::Flag(true))
    ))
}

fn not_true(value: &Option<bool>) -> bool {
    *value != Some(true)
}

/// The white that the disc colour defaults to. The application writes lowercase six-digit
/// hexadecimal colours, so the comparison is exact (icon-discs, design D1).
const WHITE: &str = "#ffffff";

/// Reads the optional disc colour, with a stored white read as none: white is the default, so a
/// hand-written white opens as the default and is written back with no field.
fn icon_fill<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    Ok(Option::<String>::deserialize(deserializer)?.filter(|colour| colour != WHITE))
}

/// Reads the optional number of a shape: an integer of 1 or more is kept, anything else (zero, a
/// negative number, a fraction, a string, a number too large) is ignored so that a hand-written
/// file never fails for it (lifecycle-badges, design D9).
fn number<'de, D>(deserializer: D) -> Result<Option<u32>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(u32),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Number(n)) if n >= 1 => Some(n),
        _ => None,
    })
}

/// Reads the vertical alignment of a shape leniently (spec `document-file`, design D2): the set is
/// closed, so a word that is not one of the three (a file written by hand or by a newer version)
/// is ignored, the default of the kind applies, and the file is not refused.
fn vertical_align<'de, D>(deserializer: D) -> Result<Option<VerticalAlign>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(VerticalAlign),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(value),
        _ => None,
    })
}

/// Brings a text size back to a whole number within `TEXT_SIZE_MIN..=TEXT_SIZE_MAX`, or `None`
/// when it is not a finite number (spec `text-style`, change `text-size`, design D1).
pub fn clamp_text_size(size: f64) -> Option<u16> {
    size.is_finite().then(|| {
        size.round()
            .clamp(f64::from(TEXT_SIZE_MIN), f64::from(TEXT_SIZE_MAX)) as u16
    })
}

/// Reads the imposed text size of a shape leniently (change `text-size`, design D1): a number is
/// rounded and brought back within the bounds, anything else reads as none, and the file is never
/// refused.
fn font_size<'de, D>(deserializer: D) -> Result<Option<u16>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(f64),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Number(n)) => clamp_text_size(n),
        _ => None,
    })
}

/// A number of 0 or more, or `None` for anything else, so that a wrong value in a file opens
/// without error and is not written back (spec `document-file`, shapes-core design D4).
fn non_negative<'de, D>(deserializer: D) -> Result<Option<f64>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(f64),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Number(n)) if n.is_finite() && n >= 0.0 => Some(n),
        _ => None,
    })
}

/// No fill, kept only when it is `true`: `false` and anything that is not a boolean read as absent
/// (shape-style, design D4).
fn no_fill<'de, D>(deserializer: D) -> Result<Option<bool>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Flag(bool),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Flag(true)) => Some(true),
        _ => None,
    })
}

/// A dash style, or `None` for a word that is not one (shapes-core, design D4).
fn dash<'de, D>(deserializer: D) -> Result<Option<Dash>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Dash),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(value),
        _ => None,
    })
}

/// The text box of a shape (spec `text-box`, design D1): four numbers whose unit the placement of
/// the text of the kind gives. For a label they are fractions of the box of the shape, from its
/// top-left corner, so that the box follows the shape when it is resized. For the name of an
/// avatar they are document units from the top-left corner of its disc.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextBox {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// A shape. Positions are absolute document coordinates; `parent` only records membership.
/// The box is placed at `(x, y)` and turned about that point by `angle`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Shape {
    pub id: ShapeId,
    pub kind: KindId,
    #[serde(default)]
    pub parent: Option<ShapeId>,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    /// The angle of the shape in degrees, clockwise on the screen, in `[0, 360)`: absent means 0.
    /// Only a kind whose definition says that it rotates carries one (`rotation`, design D1); the
    /// core normalizes it at every write and writes no field at 0. An angle read for any other
    /// kind is kept as written and never drawn.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub angle: Option<f64>,
    /// The text of the shape, in the format of `board-core/src/richtext.rs`. The model holds
    /// the string and nothing else about it. A shape without text writes no field, so that
    /// documents written before text existed read and write back unchanged.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text: Option<String>,
    /// The face and the role of an avatar. A shape that is not an avatar writes no field, so that a
    /// document with no avatar is written exactly as before.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub avatar: Option<Avatar>,
    /// The fill of the shape: a color as a string, written only when it is set, so that a document
    /// with no fill is written exactly as before (base-toolbar, design D1). The model holds the
    /// string and no color rule: no rule of the core reads it, the page draws it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub fill: Option<String>,
    /// The colour of the disc behind the pictogram (icon-discs, design D1), written only when it is
    /// not the default white, so that a document with no disc colour is written exactly as before.
    /// The model holds the string and no colour rule: no rule of the core reads it, the page draws
    /// it. White is the default, so a stored white reads back as none.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "icon_fill"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub icon_fill: Option<String>,
    /// The free text is in its fit mode (free-text, design D1): its box is frozen and its font is
    /// fitted to it, instead of the auto mode where the font is fixed and the height follows the
    /// text. Written only when true, so an auto free text is written exactly as a shape with no
    /// such field and the format version stays 1; a document without the field reads as auto.
    #[serde(default, skip_serializing_if = "is_false")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_fit: bool,
    /// The group the shape is a direct child of, written only when it is in one, so that a
    /// document with no group is written exactly as before (design D1). Data only: the rules of
    /// the unit, the level and the normalization live in `board-core`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub group: Option<GroupId>,
    /// The font of the text of the shape (spec `text-style`, design D1): a key of the catalogue the
    /// page holds (`inter`, `lora`, `caveat`, `jetbrains-mono`), written only when it is set, so that
    /// a shape in the system font is written exactly as before. The model keeps the string and
    /// knows no key: a key the page does not know is drawn in the system font and written back as
    /// it is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub font: Option<String>,
    /// The colour of the text of the shape (spec `text-style`, design D1), written only when it is
    /// set: absent is Automatic, the colour of the kind, which lives in the definition. Kept as
    /// written, with no normalization.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_color: Option<String>,
    /// The vertical alignment of the label of the shape (spec `text-style`, design D1 and D2),
    /// written as `verticalAlign` only when the shape holds a choice that differs from the default
    /// of its kind, so that a document with no choice is written exactly as before and the format
    /// version stays 1. A word that is not `top`, `middle` or `bottom` is ignored on reading
    /// (`vertical_align`). The model keeps the value and no rule: the definition of the kind says
    /// whether it has any effect.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "vertical_align"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub vertical_align: Option<VerticalAlign>,
    /// The box of the text of the shape (spec `text-box`, design D1), written only when the user
    /// gave the shape one. Absent is the default text area of its kind. The unit is given by the
    /// placement of the text of the kind: fractions for a label, document units for an avatar.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_box: Option<TextBox>,
    /// The number of a shape of a `numbered` kind, the lifecycle badge (lifecycle-badges, design
    /// D1): an integer of 1 or more, written only when set, so that a document with no badge is
    /// written exactly as before. Absent reads as 1 for a badge; a value that is not an integer of 1
    /// or more is ignored on reading (`number`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "number"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub number: Option<u32>,
    /// The asset an image shows (image-import, design D1): the lowercase SHA-256 of the stored
    /// bytes, written only when set, so that a document without an image is written exactly as
    /// before and the format version stays 1. The model holds the string and no rule: the codec
    /// writes the asset and the page draws it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub asset: Option<String>,
    /// The colour of the outline of a free shape (spec `shapes`, shapes-core design D4), written
    /// only when set, so that a document with no style is written exactly as before and the
    /// format version stays 1. Absent is the stroke of the kind. Kept as written.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stroke: Option<String>,
    /// The width of the outline of a free shape, written as `strokeWidth` only when set. A value
    /// that is not a number of 0 or more is ignored on reading (`non_negative`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "non_negative"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stroke_width: Option<f64>,
    /// The dash style of the outline of a free shape, written only when set. A word that is not
    /// `solid`, `dashed` or `dotted` is ignored on reading (`dash`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "dash"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub dash: Option<Dash>,
    /// The corner radius of a free rectangle, written only when set; the other kinds keep it and
    /// do not draw it. A value that is not a number of 0 or more is ignored on reading.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "non_negative"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub radius: Option<f64>,
    /// A free shape with no fill (shape-style, design D4): transparent, hit by its outline only.
    /// Written as `noFill` only when true, so that a document with no such shape is written
    /// exactly as before; the `fill` it holds is kept for when the fill is turned back on. Anything
    /// but `true` reads as absent (`no_fill`).
    #[serde(
        default,
        skip_serializing_if = "not_true",
        deserialize_with = "no_fill"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub no_fill: Option<bool>,
    /// The ends and the route of a connector (connectors-model, design D3), written only on a
    /// connector, so that a document with no connector is written exactly as before and the
    /// format version stays 1. A field that cannot be read is ignored (`connector`): the core
    /// gives such a connector two free ends at the corners of its box.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "connector"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub connector: Option<Connector>,
    /// The name of a frame (frames, design D2), written only when present, so that a document with
    /// no frame is written exactly as before. A value that is not a string reads as none.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_name"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub name: Option<String>,
    /// The references of the colour fields of the shape to the slots of the document colours
    /// (spec `document-file`, change `document-colors`, design D1), written as `colorRefs` only
    /// when one field holds a reference, so that a shape with none is written exactly as before
    /// and the format version does not change. The colour fields keep the hex: they stay what a
    /// reader draws. Read leniently (`lenient_refs`): a value that is not an object, a member of
    /// another name and a number that is not 1 to 6 are ignored. Data only: the rules that match a
    /// reference with its slot live in `board-core`.
    #[serde(
        default,
        skip_serializing_if = "no_refs",
        deserialize_with = "lenient_refs"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub color_refs: Option<ColorRefs>,
    /// The imposed text size of the shape (spec `text-style`, change `text-size`, design D1): a
    /// whole number of document units from `TEXT_SIZE_MIN` to `TEXT_SIZE_MAX`, written as
    /// `fontSize` only when set, so that a shape with no size is written exactly as before and the
    /// format version stays 1. Read leniently (`font_size`): a number is rounded and brought back
    /// within the bounds, anything else reads as none.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub font_size: Option<u16>,
    /// The lock of the element (change `shape-lock`, design D1): a locked element is selected but
    /// not changed by the gestures and the commands of the user. Written only when true, so that a
    /// document with no locked element is written exactly as before and the format version does
    /// not change. Only `true` reads as locked: anything else reads as unlocked without refusing
    /// the file (`lenient_bool`). Data only: the rules of the lock live in `board-core`.
    #[serde(
        default,
        skip_serializing_if = "is_false",
        deserialize_with = "lenient_bool"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub locked: bool,
}

/// The smallest imposed text size (spec `text-style`, change `text-size`).
pub const TEXT_SIZE_MIN: u16 = 6;
/// The largest imposed text size (spec `text-style`, change `text-size`).
pub const TEXT_SIZE_MAX: u16 = 200;

/// The number of slots of the document colours (spec `document-properties`).
pub const DOCUMENT_COLOR_SLOTS: u8 = 6;

/// A colour as the document colours hold it: `#` and six hexadecimal digits, in lower case, from
/// a value with or without its upper case letters and its surrounding spaces; `None` for anything
/// else (spec `document-file`, `document-properties`).
pub fn normalized_hex(value: &str) -> Option<String> {
    let value = value.trim();
    let digits = value.strip_prefix('#')?;
    (digits.len() == 6 && digits.chars().all(|c| c.is_ascii_hexdigit()))
        .then(|| value.to_ascii_lowercase())
}

fn no_refs(refs: &Option<ColorRefs>) -> bool {
    refs.is_none_or(|r| r.is_empty())
}

/// A reference to a slot: a whole number from 1 to 6, anything else read as none.
fn slot_ref<'de, D>(deserializer: D) -> Result<Option<u8>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(u8),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Number(n)) if (1..=DOCUMENT_COLOR_SLOTS).contains(&n) => Some(n),
        _ => None,
    })
}

/// The references of a shape, or none for a value that is not an object or that holds none.
fn lenient_refs<'de, D>(deserializer: D) -> Result<Option<ColorRefs>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Refs(ColorRefs),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Refs(refs)) if !refs.is_empty() => Some(refs),
        _ => None,
    })
}

/// The slot each colour field of a shape refers to, by number from 1 to 6 (change
/// `document-colors`, design D1). The members are named after the fields of the shape they belong
/// to, so that a reader sees which field a number is for; each is written only when set.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ColorRefs {
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "slot_ref"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_color: Option<u8>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "slot_ref"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub icon_fill: Option<u8>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "slot_ref"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stroke: Option<u8>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "slot_ref"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub fill: Option<u8>,
}

impl ColorRefs {
    /// True when no field holds a reference.
    pub fn is_empty(&self) -> bool {
        *self == ColorRefs::default()
    }
}

/// One filled slot of the document colours (spec `document-properties`, design D1): its number
/// from 1 to 6, its colour `#rrggbb` in lower case, and its optional name, which is content.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct DocumentColor {
    pub slot: u8,
    pub hex: String,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_name"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub name: Option<String>,
}

/// The document colours in slot order, one per slot, each valid, the first entry of a slot kept
/// (spec `document-file`): the one rule that reading and writing share.
pub fn clean_document_colors(colors: &[DocumentColor]) -> Vec<DocumentColor> {
    let mut clean: Vec<DocumentColor> = Vec::new();
    for color in colors {
        if !(1..=DOCUMENT_COLOR_SLOTS).contains(&color.slot)
            || clean.iter().any(|c| c.slot == color.slot)
        {
            continue;
        }
        if let Some(hex) = normalized_hex(&color.hex) {
            clean.push(DocumentColor {
                slot: color.slot,
                hex,
                name: color.name.clone(),
            });
        }
    }
    clean.sort_by_key(|c| c.slot);
    clean
}

/// Writes the filled slots in slot order, whatever order the list holds.
fn sorted_colors<S: serde::Serializer>(
    colors: &[DocumentColor],
    serializer: S,
) -> Result<S::Ok, S::Error> {
    let mut sorted = colors.to_vec();
    sorted.sort_by_key(|c| c.slot);
    sorted.serialize(serializer)
}

/// Reads the document colours leniently (spec `document-file`): a value that is not a list reads
/// as no colour, an entry that cannot be read is dropped, and the rest is cleaned.
fn lenient_colors<'de, D>(deserializer: D) -> Result<Vec<DocumentColor>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Item {
        Color(DocumentColor),
        Other(serde::de::IgnoredAny),
    }
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum List {
        Items(Vec<Item>),
        Other(serde::de::IgnoredAny),
    }
    let read: Vec<DocumentColor> = match Option::<List>::deserialize(deserializer)? {
        Some(List::Items(items)) => items
            .into_iter()
            .filter_map(|item| match item {
                Item::Color(color) => Some(color),
                Item::Other(_) => None,
            })
            .collect(),
        _ => Vec::new(),
    };
    Ok(clean_document_colors(&read))
}

/// An anchor of a connectable shape: the middle of a side of its box, turned with the shape
/// (connectors-model, design D3 and D4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Anchor {
    Top,
    Right,
    Bottom,
    Left,
}

/// The route of a connector (connectors-model, design D3 and D5; connector-style, design D3):
/// orthogonal segments, the default, one straight segment, or one cubic curve whose points are its
/// start, its two control points and its end.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Route {
    #[default]
    Elbow,
    Straight,
    Curve,
}

/// The arrowhead of an end of a connector (connector-style, design D2): none, an open arrow of two
/// strokes, or a filled triangle, circle or diamond. The page draws them; the model holds the word.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Head {
    None,
    Arrow,
    Triangle,
    Circle,
    Diamond,
}

/// An end of a connector (connectors-model, design D3): the point where it lies, always written,
/// and for an attached end the shape and the anchor it is attached to. An end is attached when it
/// holds both; anything else is a free end at its point. The core keeps the point of an attached
/// end on its anchor, so that it is the last position of the end when the attachment is lost.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct End {
    pub x: f64,
    pub y: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub shape: Option<ShapeId>,
    /// A word that is not one of the four anchors reads as none (`anchor`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "anchor"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub anchor: Option<Anchor>,
}

impl End {
    /// The shape and the anchor of an attached end, or `None` for a free end.
    pub fn attachment(&self) -> Option<(&ShapeId, Anchor)> {
        Some((self.shape.as_ref()?, self.anchor?))
    }
}

/// The data of a connector (connectors-model, design D3): its two ends, its route kind and the
/// points of its route as last computed, written in the file and never trusted on reading.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Connector {
    pub from: End,
    pub to: End,
    /// Always written; missing or not one of the three words reads as `elbow` (`route`).
    #[serde(default, deserialize_with = "route")]
    pub route: Route,
    #[serde(default)]
    pub points: Vec<[f64; 2]>,
    /// The arrowhead of the start (connector-style, design D2), written as `startHead` only when
    /// it differs from the default of the start, none; a word that is not one of the five reads
    /// as absent (`head`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "head"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub start_head: Option<Head>,
    /// The arrowhead of the end, written as `endHead` only when it differs from the default of the
    /// end, the open arrow (`Some(Head::None)` is the explicit bare end).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "head"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub end_head: Option<Head>,
    /// The place of the label along the route (connector-label, design D2): the fraction of the
    /// length of the route from its start, written as `labelAt` only when the connector carries a
    /// label and it is not 0.5, its default. A value that is not a number reads as absent, and a
    /// number is clamped to `[0, 1]` (`fraction`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "fraction"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub label_at: Option<f64>,
    /// The manual path of an edited curve (edit-bezier-connectors, design D1), written only when
    /// the connector holds one; a path that cannot be read drops whole (`manual_path`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "manual_path"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub path: Option<ManualPath>,
    /// The manual route of an edited right-angle connector (edit-orthogonal-connectors, design
    /// D1): its interior points in document coordinates, start and end excluded, written only when
    /// the connector holds one; a list that cannot be read, is empty or is not orthogonal drops
    /// whole (`waypoints`).
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "waypoints"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub waypoints: Option<Vec<[f64; 2]>>,
}

/// How far apart two coordinates may be and still lie on one horizontal or vertical line, for the
/// waypoints of a right-angle route (edit-orthogonal-connectors, design D1).
pub const WAYPOINT_ALIGNED: f64 = 1e-6;

/// Whether each pair of consecutive points lies on one horizontal or one vertical line.
pub fn orthogonal(points: &[[f64; 2]]) -> bool {
    points.windows(2).all(|w| {
        (w[0][0] - w[1][0]).abs() <= WAYPOINT_ALIGNED
            || (w[0][1] - w[1][1]).abs() <= WAYPOINT_ALIGNED
    })
}

/// The waypoints of a right-angle route, or `None` when they cannot be read, are empty or are not
/// orthogonal (edit-orthogonal-connectors, design D1): the connector opens as its automatic route
/// and the file is not refused for it.
fn waypoints<'de, D>(deserializer: D) -> Result<Option<Vec<[f64; 2]>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Vec<[f64; 2]>),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(points)) if !points.is_empty() && orthogonal(&points) => Some(points),
        _ => None,
    })
}

/// The manual path of an edited curve (edit-bezier-connectors, design D1): the offsets of the two
/// end control handles from their ends and the interior knots, in document axes. The route is then
/// `start, start + start offset, k1 + in, k1, k1 + out, ..., end + end offset, end`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ManualPath {
    pub start: [f64; 2],
    pub end: [f64; 2],
    #[serde(default)]
    pub knots: Vec<Knot>,
}

/// An interior knot of a manual path: its point and the offsets of its two control handles.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Knot {
    pub x: f64,
    pub y: f64,
    #[serde(rename = "in")]
    pub handle_in: [f64; 2],
    #[serde(rename = "out")]
    pub handle_out: [f64; 2],
}

/// A manual path, or `None` when any part of it cannot be read (edit-bezier-connectors, design
/// D1): the connector opens as its automatic curve and the file is not refused for it.
fn manual_path<'de, D>(deserializer: D) -> Result<Option<ManualPath>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(ManualPath),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(value),
        _ => None,
    })
}

impl Connector {
    /// The two ends, start first.
    pub fn ends(&self) -> [&End; 2] {
        [&self.from, &self.to]
    }

    /// The arrowhead of the start: the one it holds, or none, the default of the start.
    pub fn start_head(&self) -> Head {
        self.start_head.unwrap_or(Head::None)
    }

    /// The arrowhead of the end: the one it holds, or the open arrow, the default of the end.
    pub fn end_head(&self) -> Head {
        self.end_head.unwrap_or(Head::Arrow)
    }

    /// The fraction of the length of the route where the label sits: the one it holds, or 0.5.
    pub fn label_at(&self) -> f64 {
        self.label_at.unwrap_or(0.5)
    }
}

/// An arrowhead, or `None` for a value that is not one of the five words (connector-style, design
/// D2): the file is not refused for it.
fn head<'de, D>(deserializer: D) -> Result<Option<Head>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Head),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(value),
        _ => None,
    })
}

/// A fraction between 0 and 1, clamped, or `None` for a value that is not a number
/// (connector-label, design D2): the file is not refused for it.
fn fraction<'de, D>(deserializer: D) -> Result<Option<f64>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(f64),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Number(value)) if value.is_finite() => Some(value.clamp(0.0, 1.0)),
        _ => None,
    })
}

/// A route kind, or `Elbow` for a value that is not one (connectors-model, design D3).
fn route<'de, D>(deserializer: D) -> Result<Route, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Route),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Lenient::deserialize(deserializer)? {
        Lenient::Known(value) => value,
        Lenient::Other(_) => Route::default(),
    })
}

/// An anchor, or `None` for a value that is not one (connectors-model, design D3).
fn anchor<'de, D>(deserializer: D) -> Result<Option<Anchor>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Anchor),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(value),
        _ => None,
    })
}

/// The connector field of a shape, or `None` when it cannot be read (connectors-model, design D3
/// and D11): the file is not refused for it.
fn connector<'de, D>(deserializer: D) -> Result<Option<Connector>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Known(Box<Connector>),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Known(value)) => Some(*value),
        _ => None,
    })
}

/// The dash style of the outline of a free shape (spec `shapes`, shapes-core design D4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Dash {
    Solid,
    Dashed,
    Dotted,
}

impl Shape {
    /// The number of a shape of a `numbered` kind: the one it stores, or 1 when it stores none
    /// (lifecycle-badges, design D2 and D9).
    pub fn number_or_first(&self) -> u32 {
        self.number.unwrap_or(1)
    }
}

/// The shapes of a copy, in paint order. Ids and parents only mean something inside the fragment:
/// a paste gives every shape a new id. Data only, like the document; the clipboard text that
/// carries it is written and read by `board-file`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Fragment {
    pub shapes: Vec<Shape>,
    /// The groups whose every shape is inside the copy, under ids local to the copy. Written only
    /// when the copy carries one, so a copy of a plain shape is the same text as before.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub groups: Vec<Group>,
}

/// The document settings. Every one of them is written in `document.json` with the shapes and
/// read back with a default when an older file does not hold it (spec `document-file`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// The Base non-overlap rule (B1 in `docs/business_needs/unfix/17-regles-implicites.md`), on by default.
    pub non_overlap: bool,
    /// The member resize rule: a resized Crew or Forum stops at contact with another Base (B2).
    /// On by default, and independent of `non_overlap`.
    #[serde(default = "enabled")]
    pub member_non_overlap: bool,
    /// The member scaling rule: resizing a Base scales its members with it (spec `shape-resize`).
    /// On by default, and independent of the two rules above.
    #[serde(default = "enabled")]
    pub scale_members: bool,
    /// The soft shadow of every filled shape (spec `shape-shadows`). A document setting, written
    /// with the shapes and not an undo step; on by default, so an older file reads with it on.
    #[serde(default = "enabled")]
    pub shadows: bool,
    /// The dot grid behind the shapes (spec `grid-snap`). A document setting, written with the
    /// shapes and not an undo step; off by default, so an older file reads with it off.
    #[serde(default)]
    pub grid: bool,
    /// The magnet that snaps gestures to the grid (spec `grid-snap`). Off by default, independent
    /// of `grid`, and written with the shapes like every other setting.
    #[serde(default)]
    pub snap: bool,
    /// The alignment guides of a move or a resize (spec `alignment-guides`). A document setting,
    /// written with the shapes and not an undo step; on by default, so an older file reads with
    /// the guides on.
    #[serde(default = "enabled")]
    pub guides: bool,
    /// The width over height of every frame of the document (spec `frames`): 16:9 by default.
    #[serde(
        default,
        skip_serializing_if = "FrameRatio::is_wide",
        deserialize_with = "frame_ratio"
    )]
    pub frame_ratio: FrameRatio,
    /// The transition of the presentation (spec `presentation`, design D1): animated by default.
    #[serde(
        default,
        skip_serializing_if = "Transition::is_animated",
        deserialize_with = "transition"
    )]
    pub transition: Transition,
    /// The text size the document gives to each family of elements (spec `text-style`, change
    /// `text-size-defaults`, design D2). Written only when a family has a size, so that a document
    /// with none is written exactly as before and the format version stays 1; a value that is not
    /// an object reads as no size.
    #[serde(
        default,
        skip_serializing_if = "TextSizes::is_empty",
        deserialize_with = "text_sizes"
    )]
    pub text_sizes: TextSizes,
}

/// The text sizes of the document, one optional size per text size family (change
/// `text-size-defaults`, design D2).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextSizes {
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub avatar_name: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub marker_name: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub base_title: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub crew_title: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub forum_title: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub post_it: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub free_text: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub shape_label: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub connector_label: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub frame_name: Option<u16>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "font_size"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub legend: Option<u16>,
}

impl TextSizes {
    /// True when no family has a size: written as no member.
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }

    /// The size the document gives to `family`, if any.
    pub fn get(&self, family: TextFamily) -> Option<u16> {
        let mut copy = *self;
        *copy.slot(family)
    }

    /// Gives `family` the size `size` (none for `None`).
    pub fn set(&mut self, family: TextFamily, size: Option<u16>) {
        *self.slot(family) = size;
    }

    /// The member of `family`: the one place that maps a family to its member.
    fn slot(&mut self, family: TextFamily) -> &mut Option<u16> {
        match family {
            TextFamily::AvatarName => &mut self.avatar_name,
            TextFamily::MarkerName => &mut self.marker_name,
            TextFamily::BaseTitle => &mut self.base_title,
            TextFamily::CrewTitle => &mut self.crew_title,
            TextFamily::ForumTitle => &mut self.forum_title,
            TextFamily::PostIt => &mut self.post_it,
            TextFamily::FreeText => &mut self.free_text,
            TextFamily::ShapeLabel => &mut self.shape_label,
            TextFamily::ConnectorLabel => &mut self.connector_label,
            TextFamily::FrameName => &mut self.frame_name,
            TextFamily::Legend => &mut self.legend,
        }
    }
}

/// Reads the text sizes of the settings leniently (design D2): each member as `fontSize` is read,
/// an unknown member ignored, and a value that is not an object as no size.
fn text_sizes<'de, D>(deserializer: D) -> Result<TextSizes, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        // Before `Sizes`: serde would read a list as the members in their order.
        List(#[allow(dead_code)] Vec<serde::de::IgnoredAny>),
        Sizes(TextSizes),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Sizes(sizes)) => sizes,
        _ => TextSizes::default(),
    })
}

/// The transition between two slides of the presentation (presentation-sequence, design D1).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "lowercase")]
pub enum Transition {
    /// The default.
    #[default]
    Animated,
    /// A cut, with no animation.
    Cut,
}

impl Transition {
    /// The default, written as no field.
    pub fn is_animated(&self) -> bool {
        *self == Transition::Animated
    }
}

/// Every value but the string `"cut"` reads as animated, with no error (design D1).
fn transition<'de, D>(deserializer: D) -> Result<Transition, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Text(String),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Lenient::deserialize(deserializer)? {
        Lenient::Text(t) if t == "cut" => Transition::Cut,
        _ => Transition::Animated,
    })
}

/// A presentation that is not a list of strings reads as empty, with no error (design D1): the
/// core then builds the default order.
fn lenient_presentation<'de, D>(deserializer: D) -> Result<Vec<ShapeId>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Ids(Vec<String>),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Ids(ids)) => ids.into_iter().map(ShapeId).collect(),
        _ => Vec::new(),
    })
}

/// The frame ratio of a document (frames, design D2).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub enum FrameRatio {
    /// 16:9, the default.
    #[default]
    #[serde(rename = "16:9")]
    Wide,
    /// 4:3.
    #[serde(rename = "4:3")]
    Standard,
}

impl FrameRatio {
    /// The default, written as no field.
    pub fn is_wide(&self) -> bool {
        *self == FrameRatio::Wide
    }

    /// The ratio as a number, width over height.
    pub fn value(self) -> f64 {
        match self {
            FrameRatio::Wide => 16.0 / 9.0,
            FrameRatio::Standard => 4.0 / 3.0,
        }
    }
}

/// Every value but the string `"4:3"` reads as 16:9, with no error (frames, design D2).
fn frame_ratio<'de, D>(deserializer: D) -> Result<FrameRatio, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Text(String),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Lenient::deserialize(deserializer)? {
        Lenient::Text(t) if t == "4:3" => FrameRatio::Standard,
        _ => FrameRatio::Wide,
    })
}

/// A name that is not a string reads as none (frames, design D2).
fn lenient_name<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Text(String),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Text(t)) => Some(t),
        _ => None,
    })
}

/// The word of the default name of a frame in the language of the document (frames, design D6).
/// The word is document data keyed by the language code, beside `default_page_name`; the
/// dictionaries of the page hold the same words (guarded by a test of the gateway).
pub fn frame_word(language: Option<&str>) -> &'static str {
    match language {
        Some("fr") => "Cadre",
        _ => "Frame",
    }
}

fn enabled() -> bool {
    true
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            non_overlap: true,
            member_non_overlap: true,
            scale_members: true,
            shadows: true,
            grid: false,
            snap: false,
            guides: true,
            frame_ratio: FrameRatio::Wide,
            transition: Transition::Animated,
            text_sizes: TextSizes::default(),
        }
    }
}

/// A binary file the document carries (an image or an SVG), declared by its identity: the
/// lowercase hexadecimal SHA-256 of its bytes. The bytes themselves are not part of the document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct AssetRef {
    pub id: String,
    /// Media type, for example `image/png`.
    pub mime: String,
    /// Size in bytes.
    pub size: u64,
}

/// What the file records about itself. It lives in the manifest of the file and not in the
/// document JSON, so that no information has two homes. All optional, never invented.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Meta {
    /// ISO 8601 UTC time of the first save, kept by every later save.
    pub created_at: Option<String>,
    pub author: Option<String>,
    pub title: Option<String>,
}

/// Stable identifier of a page.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(transparent)]
pub struct PageId(pub String);

impl PageId {
    pub fn new(id: &str) -> Self {
        Self(id.to_owned())
    }
}

/// A page of a document (spec `pages`, design D1): an id, a name, and its own shapes in paint
/// order and groups. Data only: the rules of the names and of the operations live in `board-core`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub id: PageId,
    pub name: String,
    #[serde(default)]
    pub shapes: Vec<Shape>,
    /// Written only when the page holds a group, as the groups of a document were.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub groups: Vec<Group>,
    /// The background color of the page as `#rrggbb` in lower case; none is the default
    /// `DEFAULT_PAGE_BACKGROUND` (change `page-background`, design D1). Written only when set;
    /// anything but a hex reads as none.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_hex"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub background: Option<String>,
    /// The slot of the document colors that the background follows, from 1 to 6.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "slot_ref"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub background_ref: Option<u8>,
    /// The tool set of the page (change `page-tool-sets`, design D1): the families it hides, per
    /// column. Written only when a column hides a family; read leniently.
    #[serde(default, skip_serializing_if = "HiddenTools::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub hidden_tools: HiddenTools,
}

/// The families a page hides from the palette, per column (change `page-tool-sets`, design D1):
/// each list in the order of `ToolFamily`, each family at most once (see `HiddenTools::new`). A
/// column is written only when it hides a family. Reading is lenient: anything but an object, and
/// a column that is not a list, read as hiding nothing; a name that is not one of the four, or not
/// a string, is skipped; a name given twice counts once.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct HiddenTools {
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub owner: Vec<ToolFamily>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub participants: Vec<ToolFamily>,
}

/// A column of the tool set of a page (change `page-tool-sets`, design D2): Owner for a local
/// document and an online owner, Participants for a guest.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum ToolColumn {
    Owner,
    Participants,
}

impl HiddenTools {
    /// The tool set hiding `owner` and `participants`, each sorted in the order of the families
    /// with no duplicate.
    pub fn new(
        owner: impl IntoIterator<Item = ToolFamily>,
        participants: impl IntoIterator<Item = ToolFamily>,
    ) -> HiddenTools {
        fn normal(families: impl IntoIterator<Item = ToolFamily>) -> Vec<ToolFamily> {
            let mut list: Vec<ToolFamily> = families.into_iter().collect();
            list.sort();
            list.dedup();
            list
        }
        HiddenTools {
            owner: normal(owner),
            participants: normal(participants),
        }
    }

    /// True when the tool set hides nothing in either column.
    pub fn is_empty(&self) -> bool {
        self.owner.is_empty() && self.participants.is_empty()
    }
}

impl<'de> Deserialize<'de> for HiddenTools {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Name {
            Text(String),
            Other(serde::de::IgnoredAny),
        }
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Column {
            List(Vec<Name>),
            Other(serde::de::IgnoredAny),
        }
        #[derive(Deserialize)]
        struct Columns {
            #[serde(default)]
            owner: Option<Column>,
            #[serde(default)]
            participants: Option<Column>,
        }
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Lenient {
            Object(Columns),
            Other(serde::de::IgnoredAny),
        }
        fn families(column: Option<Column>) -> Vec<ToolFamily> {
            match column {
                Some(Column::List(names)) => names
                    .into_iter()
                    .filter_map(|name| match name {
                        Name::Text(text) => ToolFamily::from_name(&text),
                        Name::Other(_) => None,
                    })
                    .collect(),
                _ => Vec::new(),
            }
        }
        Ok(match Lenient::deserialize(deserializer)? {
            Lenient::Object(columns) => {
                HiddenTools::new(families(columns.owner), families(columns.participants))
            }
            Lenient::Other(_) => HiddenTools::default(),
        })
    }
}

/// The background of a page that holds none: the board grey (V1, `docs/business_needs/unfix/02-lire-le-schema.md`).
pub const DEFAULT_PAGE_BACKGROUND: &str = "#f2f2f2";

/// A colour read leniently: a string `#rrggbb` in any case reads in lower case, anything else
/// reads as none.
fn lenient_hex<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Text(String),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Lenient>::deserialize(deserializer)? {
        Some(Lenient::Text(text)) => normalized_hex(&text),
        _ => None,
    })
}

/// The id of the page of a document that never used a page, and of the page a version 1 file is
/// migrated to (design D2): fixed, so that the migration takes nothing from the counter.
pub const DEFAULT_PAGE_ID: &str = "page-0";

/// The value of the `stack` field that every save writes (`stacking-order`, design D9).
pub const STACK_FORMAT: u32 = 1;

/// The default name of a page at `position` (1 for the first): "Page N", spelled the same in
/// French and in English (spec `pages`, design D6).
pub fn default_page_name(position: usize) -> String {
    format!("Page {position}")
}

/// The pages of a document that never used a page: one empty entry, "Page 1", current.
pub fn default_pages() -> Vec<Page> {
    vec![Page {
        id: PageId::new(DEFAULT_PAGE_ID),
        name: default_page_name(1),
        shapes: Vec::new(),
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }]
}

fn is_default_pages(pages: &[Page]) -> bool {
    pages == default_pages().as_slice()
}

fn is_zero(value: &usize) -> bool {
    *value == 0
}

/// The document: shapes in paint order (first is drawn first, so it is at the back).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub shapes: Vec<Shape>,
    #[serde(default)]
    pub settings: Settings,
    /// Counter that issues the ids of new shapes. It only goes up.
    #[serde(default)]
    pub next_id: u64,
    /// Declared assets, sorted by id.
    #[serde(default)]
    pub assets: Vec<AssetRef>,
    /// The groups of the document, in creation order. Written only when the document holds one, so
    /// that a document with no group is written exactly as before (design D1).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub groups: Vec<Group>,
    /// The free description of the document (spec `document-properties`, design D1). Written only
    /// when the user gave one, so that a document without a description is written exactly as
    /// before and the format version stays 1. The model keeps the string of the format of
    /// `board-core/src/richtext.rs` and nothing else about it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub description: Option<String>,
    /// The language of the interface of the document (spec `i18n` and `document-file`). One of the
    /// two codes `fr` and `en`; absent means that the window follows the locale of the host, so a
    /// document that never chose one is written exactly as before (format version 1).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub language: Option<String>,
    /// The choices of the Export dialog (spec `export` and `document-file`, design D9). Written
    /// only once the user confirmed the dialog with a value that differs from the one it started
    /// with, so that a document that never recorded a choice is written exactly as before and the
    /// format version stays 1. Anything that is not four members of the right kind and value reads
    /// as no choice, with no error: the file is not refused.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_export"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub export: Option<ExportSettings>,
    /// The pages of the document, in order (spec `pages`, design D1). The entry of the current
    /// page holds its id and its name only: its content is `shapes` and `groups` above. The other
    /// entries hold their own content ("parked"). Written only when it is not the one default page,
    /// so that a document that never used a page reads and writes exactly as before (design D2):
    /// this is also the migration of a version 1 file.
    #[serde(default = "default_pages", skip_serializing_if = "is_default_pages")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub pages: Vec<Page>,
    /// The index in `pages` of the current page. Session state carried by the wire form only: the
    /// file never writes it (spec `document-file`).
    #[serde(default, skip_serializing_if = "is_zero")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub current_page: usize,
    /// The marker of a file whose order is the order of a free stack (`stacking-order`, design
    /// D9): written `STACK_FORMAT` by every save. Absent, the file was written before the free stack
    /// and its free elements are sorted once by their former ranks at open.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_stack"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stack: Option<u32>,
    /// The sequence of the slides of the presentation: the ids of the frames of every page, in
    /// order (spec `presentation`, design D1). Written only when the document holds a frame (the
    /// core keeps it full then), so a document without a frame is written exactly as before.
    #[serde(
        default,
        skip_serializing_if = "Vec::is_empty",
        deserialize_with = "lenient_presentation"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub presentation: Vec<ShapeId>,
    /// The filled slots of the document colours (spec `document-file`, change `document-colors`,
    /// design D1), written as `documentColors` in slot order and only when a slot is filled, so
    /// that a document with none is written exactly as before and the format version does not
    /// change. Read leniently (`lenient_colors`).
    #[serde(
        default,
        skip_serializing_if = "Vec::is_empty",
        serialize_with = "sorted_colors",
        deserialize_with = "lenient_colors"
    )]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub document_colors: Vec<DocumentColor>,
    /// Written to and read from the manifest of the file, never the document JSON.
    #[serde(skip)]
    pub meta: Meta,
}

/// The file format of an export (spec `export`): an SVG file or a PNG file.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Svg,
    Png,
}

/// The four choices of the Export dialog, as the document records them (spec `export` and
/// `document-file`, design D9). All four are always written, whatever the format: the scale of an
/// SVG is kept. The scale is one of 1, 2 and 4; any other number is not a choice. The model holds
/// data and no label.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ExportSettings {
    pub format: ExportFormat,
    #[serde(deserialize_with = "export_scale")]
    pub scale: u8,
    pub background: bool,
    pub grid: bool,
}

impl ExportSettings {
    /// The scales a PNG can be made at.
    pub const SCALES: [u8; 3] = [1, 2, 4];
}

fn export_scale<'de, D: serde::Deserializer<'de>>(d: D) -> Result<u8, D::Error> {
    let scale = u8::deserialize(d)?;
    if ExportSettings::SCALES.contains(&scale) {
        Ok(scale)
    } else {
        Err(serde::de::Error::custom("a scale is 1, 2 or 4"))
    }
}

/// Reads the `export` field leniently (spec `document-file`): a value that is not four members of
/// the right kind and value is no choice, and the file is not refused.
fn lenient_export<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<Option<ExportSettings>, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Read {
        Choice(ExportSettings),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Read>::deserialize(d)? {
        Some(Read::Choice(choice)) => Some(choice),
        _ => None,
    })
}

/// Reads the `stack` field leniently (design D9): absent or `null` is no marker, a number is
/// itself, and any other value is a marker of an unknown value, `Some(0)`, so that the field never
/// refuses a file and the order of the file is kept.
fn lenient_stack<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Option<u32>, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Read {
        Number(u32),
        Other(serde::de::IgnoredAny),
    }
    Ok(match Option::<Read>::deserialize(d)? {
        None => None,
        Some(Read::Number(n)) => Some(n),
        Some(Read::Other(_)) => Some(0),
    })
}

/// The properties of a document as the page shows them (spec `document-properties`, design D1):
/// its title and its author, which live in the manifest of the file, and its description, which
/// lives in the document JSON. Every one is absent when the user gave none: nothing is invented.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DocumentProperties {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub author: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub description: Option<String>,
}

impl Default for Document {
    fn default() -> Self {
        Self {
            shapes: Vec::new(),
            settings: Settings::default(),
            next_id: 0,
            assets: Vec::new(),
            groups: Vec::new(),
            description: None,
            language: None,
            export: None,
            pages: default_pages(),
            current_page: 0,
            stack: None,
            presentation: Vec::new(),
            document_colors: Vec::new(),
            meta: Meta::default(),
        }
    }
}

impl Document {
    pub fn find(&self, id: &ShapeId) -> Option<&Shape> {
        self.shapes.iter().find(|s| &s.id == id)
    }

    pub fn find_mut(&mut self, id: &ShapeId) -> Option<&mut Shape> {
        self.shapes.iter_mut().find(|s| &s.id == id)
    }

    /// Makes the page at `index` current (design D1): the content of the current page is parked
    /// in its entry and the content of the page at `index` becomes the flat `shapes` and `groups`.
    /// Two swaps, whatever the size of the pages. An index out of range or the current page
    /// changes nothing.
    pub fn switch_to(&mut self, index: usize) {
        if index == self.current_page || index >= self.pages.len() {
            return;
        }
        let current = self.current_page;
        std::mem::swap(&mut self.shapes, &mut self.pages[current].shapes);
        std::mem::swap(&mut self.groups, &mut self.pages[current].groups);
        std::mem::swap(&mut self.shapes, &mut self.pages[index].shapes);
        std::mem::swap(&mut self.groups, &mut self.pages[index].groups);
        self.current_page = index;
    }

    /// True when a shape, a group or a page of any page holds the id (design D1): the ids issued
    /// by the counter are unique across the whole document.
    pub fn holds_id(&self, id: &str) -> bool {
        self.all_shapes().any(|s| s.id.0 == id)
            || self.all_groups().any(|g| g.id.0 == id)
            || self.pages.iter().any(|p| p.id.0 == id)
    }

    /// Every page with its content, the current one filled from the flat fields: the form the
    /// file writes (design D1, D3).
    pub fn pages_view(&self) -> Vec<Page> {
        let mut pages = self.pages.clone();
        if let Some(current) = pages.get_mut(self.current_page) {
            current.shapes = self.shapes.clone();
            current.groups = self.groups.clone();
        }
        pages
    }

    /// The shapes of every page: the current page, then the parked ones in their order.
    pub fn all_shapes(&self) -> impl Iterator<Item = &Shape> {
        self.shapes
            .iter()
            .chain(self.pages.iter().flat_map(|p| p.shapes.iter()))
    }

    /// The groups of every page: the current page, then the parked ones in their order.
    pub fn all_groups(&self) -> impl Iterator<Item = &Group> {
        self.groups
            .iter()
            .chain(self.pages.iter().flat_map(|p| p.groups.iter()))
    }

    /// The three invariants of design D1: at least one page and a current page in range; the entry
    /// of the current page holds no content; no id held twice by shapes, groups or pages.
    pub fn page_invariants(&self) -> Result<(), String> {
        if self.pages.is_empty() {
            return Err("the document holds no page".to_owned());
        }
        let Some(current) = self.pages.get(self.current_page) else {
            return Err(format!("current page {} out of range", self.current_page));
        };
        if !current.shapes.is_empty() || !current.groups.is_empty() {
            return Err("the entry of the current page holds content".to_owned());
        }
        // An attached end names a connectable shape of the page that holds its connector
        // (connectors-model, design D3 and D11).
        let current = self.shapes.as_slice();
        let parked = self.pages.iter().map(|p| p.shapes.as_slice());
        for shapes in std::iter::once(current).chain(parked) {
            for c in shapes.iter().filter_map(|s| s.connector.as_ref()) {
                for (id, _) in c.ends().into_iter().filter_map(End::attachment) {
                    let target = shapes.iter().find(|s| &s.id == id);
                    if !target.is_some_and(|t| definition(&t.kind).is_some_and(|d| d.connectable)) {
                        return Err(format!(
                            "a connector end names {}, no connectable shape of its page",
                            id.0
                        ));
                    }
                }
            }
        }
        let mut seen = std::collections::BTreeSet::new();
        let ids = self
            .all_shapes()
            .map(|s| s.id.0.as_str())
            .chain(self.all_groups().map(|g| g.id.0.as_str()))
            .chain(self.pages.iter().map(|p| p.id.0.as_str()));
        for id in ids {
            if !seen.insert(id) {
                return Err(format!("the id {id} is held twice"));
            }
        }
        Ok(())
    }

    /// The three properties of the dialog, read from their two homes (design D1).
    pub fn properties(&self) -> DocumentProperties {
        DocumentProperties {
            title: self.meta.title.clone(),
            author: self.meta.author.clone(),
            description: self.description.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shape(id: &str, kind: &str, parent: Option<&str>) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: parent.map(ShapeId::new),
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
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
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
        }
    }

    // Spec `document-file`, "The style of a free shape travels in the file" (shapes-core, D4).

    fn free_rect() -> Shape {
        shape("R", "shapeRect", None)
    }

    #[test]
    fn a_shape_with_no_style_writes_no_style_field() {
        let value = serde_json::to_value(free_rect()).unwrap();
        for key in ["stroke", "strokeWidth", "dash", "radius", "fill"] {
            assert!(value.get(key).is_none(), "{key}: {value}");
        }
    }

    #[test]
    fn an_unknown_dash_word_is_ignored() {
        let read: Result<Shape, _> = serde_json::from_str(
            r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":10,"h":10,"dash":"wavy"}"#,
        );
        let read = read.expect("the shape reads");
        assert_eq!(read.dash, None);
        let read: Shape = serde_json::from_str(
            r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":10,"h":10,"dash":"dotted"}"#,
        )
        .unwrap();
        assert_eq!(read.dash, Some(Dash::Dotted));
    }

    #[test]
    fn a_negative_stroke_width_is_ignored() {
        let read: Result<Shape, _> = serde_json::from_str(
            r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":10,"h":10,"strokeWidth":-3,"radius":"big"}"#,
        );
        let read = read.expect("the shape reads");
        assert_eq!(read.stroke_width, None);
        assert_eq!(read.radius, None);
    }

    #[test]
    fn the_style_fields_read_back_as_written() {
        let mut shape = free_rect();
        shape.stroke = Some("#bf3a39".to_owned());
        shape.fill = Some("#d6edfe".to_owned());
        shape.stroke_width = Some(4.0);
        shape.dash = Some(Dash::Dashed);
        shape.radius = Some(12.0);
        let text = serde_json::to_string(&shape).unwrap();
        for field in [
            r##""stroke":"#bf3a39""##,
            r#""strokeWidth":4.0"#,
            r#""dash":"dashed""#,
            r#""radius":12.0"#,
        ] {
            assert!(text.contains(field), "{field}: {text}");
        }
        assert_eq!(serde_json::from_str::<Shape>(&text).unwrap(), shape);
    }

    // Spec `document-file`, "A connector travels in the file" (connectors-model, design D3).

    fn a_connector() -> Shape {
        let mut s = shape("connector-3", "connector", None);
        s.connector = Some(Connector {
            from: End {
                x: 260.0,
                y: 150.0,
                shape: Some(ShapeId::new("shape-1")),
                anchor: Some(Anchor::Right),
            },
            to: End {
                x: 500.0,
                y: 400.0,
                shape: None,
                anchor: None,
            },
            route: Route::Elbow,
            points: vec![[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]],
            start_head: None,
            end_head: None,
            label_at: None,
            path: None,
            waypoints: None,
        });
        s
    }

    #[test]
    fn a_shape_that_is_not_a_connector_writes_no_connector_field() {
        let value = serde_json::to_value(free_rect()).unwrap();
        assert!(value.get("connector").is_none(), "{value}");
    }

    #[test]
    fn a_connector_reads_back_as_written() {
        let shape = a_connector();
        let text = serde_json::to_string(&shape).unwrap();
        for field in [
            r#""route":"elbow""#,
            r#""anchor":"right""#,
            r#""shape":"shape-1""#,
            r#""points":[[260.0,150.0],[500.0,150.0],[500.0,400.0]]"#,
        ] {
            assert!(text.contains(field), "{field}: {text}");
        }
        assert_eq!(serde_json::from_str::<Shape>(&text).unwrap(), shape);
    }

    #[test]
    fn an_unknown_route_reads_as_elbow() {
        for route in [r#","route":"curved""#, r#","route":7"#, ""] {
            let json = format!(
                r#"{{"id":"c","kind":"connector","x":0,"y":0,"w":10,"h":10,"connector":{{"from":{{"x":0,"y":0}},"to":{{"x":10,"y":10}}{route}}}}}"#
            );
            let read: Result<Shape, _> = serde_json::from_str(&json);
            let read = read.unwrap_or_else(|e| panic!("{route}: the connector reads: {e}"));
            let connector = read.connector.expect("a connector field");
            assert_eq!(connector.route, Route::Elbow, "{route}");
            assert!(connector.points.is_empty());
        }
        let read: Shape = serde_json::from_str(
            r#"{"id":"c","kind":"connector","x":0,"y":0,"w":10,"h":10,"connector":{"from":{"x":0,"y":0},"to":{"x":10,"y":10},"route":"straight","points":[]}}"#,
        )
        .unwrap();
        assert_eq!(read.connector.unwrap().route, Route::Straight);
    }

    #[test]
    fn an_unknown_anchor_reads_as_none() {
        let read: Result<Shape, _> = serde_json::from_str(
            r#"{"id":"c","kind":"connector","x":0,"y":0,"w":10,"h":10,"connector":{"from":{"x":3,"y":4,"shape":"r","anchor":"middle"},"to":{"x":10,"y":10,"shape":"r","anchor":"bottom"},"route":"elbow","points":[]}}"#,
        );
        let connector = read.expect("the connector reads").connector.unwrap();
        assert_eq!(connector.from.anchor, None);
        assert_eq!(connector.from.shape, Some(ShapeId::new("r")));
        assert_eq!((connector.from.x, connector.from.y), (3.0, 4.0));
        assert_eq!(connector.to.anchor, Some(Anchor::Bottom));
    }

    #[test]
    fn a_free_end_writes_no_shape_and_no_anchor() {
        let value = serde_json::to_value(a_connector()).unwrap();
        let to = &value["connector"]["to"];
        assert!(to.get("shape").is_none(), "{to}");
        assert!(to.get("anchor").is_none(), "{to}");
        assert_eq!(
            (to["x"].as_f64(), to["y"].as_f64()),
            (Some(500.0), Some(400.0))
        );
    }

    #[test]
    fn records_keep_paint_order() {
        let doc = Document {
            shapes: vec![
                shape("b", "base", None),
                shape("a", "base", None),
                shape("m", "crewBar", Some("a")),
            ],
            ..Document::default()
        };
        let ids: Vec<&str> = doc.shapes.iter().map(|s| s.id.0.as_str()).collect();
        assert_eq!(ids, ["b", "a", "m"]);
    }

    #[test]
    fn non_overlap_is_on_by_default_and_missing_fields_take_defaults() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[{"id":"a","kind":"base","x":0,"y":0,"w":10,"h":10}]}"#,
        )
        .unwrap();
        assert!(doc.settings.non_overlap);
        assert_eq!(doc.shapes[0].angle, None);
        assert_eq!(doc.shapes[0].parent, None);
    }

    #[test]
    fn member_non_overlap_is_on_by_default_and_independent_of_the_base_rule() {
        assert!(Settings::default().member_non_overlap);
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.settings.member_non_overlap);
        // A document saved before the setting existed has the Base rule only.
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":false}}"#).unwrap();
        assert!(!doc.settings.non_overlap);
        assert!(doc.settings.member_non_overlap);
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":false}}"#,
        )
        .unwrap();
        assert!(doc.settings.non_overlap);
        assert!(!doc.settings.member_non_overlap);
        let json = serde_json::to_string(&doc.settings).unwrap();
        assert!(json.contains(r#""memberNonOverlap":false"#), "{json}");
    }

    #[test]
    fn scale_members_is_on_by_default_and_missing_fields_take_defaults() {
        assert!(Settings::default().scale_members);
        // A document written before the setting existed reads with it on.
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.settings.scale_members);
        // A document that holds it false reads false, and the two other settings keep their own
        // defaults.
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"scaleMembers":false}}"#,
        )
        .unwrap();
        assert!(!doc.settings.scale_members);
        assert!(doc.settings.non_overlap && doc.settings.member_non_overlap);
        let json = serde_json::to_string(&doc.settings).unwrap();
        assert!(json.contains(r#""scaleMembers":false"#), "{json}");
    }

    #[test]
    fn shadows_default_to_true() {
        assert!(Settings::default().shadows);
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.settings.shadows);
    }

    #[test]
    fn shadows_are_written() {
        let settings = Settings {
            shadows: false,
            ..Settings::default()
        };
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains(r#""shadows":false"#), "{json}");
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(json.contains(r#""shadows":true"#), "{json}");
    }

    #[test]
    fn grid_and_snap_default_to_false() {
        assert!(!Settings::default().grid);
        assert!(!Settings::default().snap);
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(!doc.settings.grid);
        assert!(!doc.settings.snap);
    }

    #[test]
    fn grid_and_snap_are_written() {
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(json.contains(r#""grid":false"#), "{json}");
        assert!(json.contains(r#""snap":false"#), "{json}");
        let settings = Settings {
            grid: true,
            snap: true,
            ..Settings::default()
        };
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains(r#""grid":true"#), "{json}");
        assert!(json.contains(r#""snap":true"#), "{json}");
    }

    #[test]
    fn guides_defaults_to_true() {
        assert!(Settings::default().guides);
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.settings.guides);
    }

    #[test]
    fn guides_is_written() {
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(json.contains(r#""guides":true"#), "{json}");
        let settings = Settings {
            guides: false,
            ..Settings::default()
        };
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains(r#""guides":false"#), "{json}");
    }

    #[test]
    fn a_document_without_guides_reads_true() {
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":true}}"#).unwrap();
        assert!(doc.settings.guides);
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":true,"guides":false}}"#)
                .unwrap();
        assert!(!doc.settings.guides);
    }

    #[test]
    fn a_document_without_grid_and_snap_reads_false() {
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":true}}"#).unwrap();
        assert!(!doc.settings.grid);
        assert!(!doc.settings.snap);
        // The settings written before this change keep their own defaults.
        assert!(doc.settings.non_overlap);
        assert!(doc.settings.member_non_overlap);
        assert!(doc.settings.scale_members);
        assert!(doc.settings.shadows);
    }

    #[test]
    fn a_document_without_shadows_reads_true() {
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":true}}"#).unwrap();
        assert!(doc.settings.shadows);
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"shadows":false,"nonOverlap":true}}"#)
                .unwrap();
        assert!(!doc.settings.shadows);
        // The other settings keep their own defaults.
        assert!(doc.settings.non_overlap);
        assert!(doc.settings.member_non_overlap);
        assert!(doc.settings.scale_members);
    }

    #[test]
    fn a_document_without_counter_assets_or_meta_reads_with_defaults() {
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.next_id, 0);
        assert!(doc.assets.is_empty());
        assert_eq!(doc.meta, Meta::default());
    }

    #[test]
    fn the_counter_and_the_assets_are_written_and_the_meta_is_not() {
        let doc = Document {
            next_id: 3,
            assets: vec![AssetRef {
                id: "ab".to_owned(),
                mime: "image/png".to_owned(),
                size: 4,
            }],
            meta: Meta {
                created_at: Some("2026-01-01T00:00:00Z".to_owned()),
                author: Some("Ada".to_owned()),
                title: Some("Plan".to_owned()),
            },
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""nextId":3"#), "{json}");
        assert!(
            json.contains(r#""assets":[{"id":"ab","mime":"image/png","size":4}]"#),
            "{json}"
        );
        for absent in ["meta", "author", "title", "createdAt", "Ada"] {
            assert!(!json.contains(absent), "{json} holds {absent}");
        }
    }

    #[test]
    fn a_language_is_written_only_when_the_document_holds_one() {
        // A document that never chose a language writes no field and reads back unchanged.
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.language, None);
        let json = serde_json::to_string(&doc).unwrap();
        assert!(!json.contains("language"), "{json}");

        // A document that holds one writes it and reads it back exactly.
        let doc = Document {
            language: Some("fr".to_owned()),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""language":"fr""#), "{json}");
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back.language.as_deref(), Some("fr"));
    }

    #[test]
    fn the_language_of_a_document_reads_after_the_description() {
        let doc = Document {
            description: Some("La revue".to_owned()),
            language: Some("en".to_owned()),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        let description = json.find(r#""description""#).unwrap();
        let language = json.find(r#""language""#).unwrap();
        assert!(description < language, "{json}");
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back, doc);
    }

    #[test]
    fn a_code_the_model_does_not_interpret_is_kept_as_written() {
        // Which codes are languages is a rule of `board-core`; the model holds the string.
        let doc: Document = serde_json::from_str(r#"{"shapes":[],"language":"de"}"#).unwrap();
        assert_eq!(doc.language.as_deref(), Some("de"));
    }

    // ---------------------------------------------------- the export choices (export, document-file)

    fn choice() -> ExportSettings {
        ExportSettings {
            format: ExportFormat::Png,
            scale: 4,
            background: false,
            grid: true,
        }
    }

    #[test]
    fn a_document_records_no_export_choice_by_default_and_writes_no_field() {
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.export, None);
        assert_eq!(Document::default().export, None);
        let json = serde_json::to_string(&doc).unwrap();
        assert!(!json.contains("export"), "{json}");
    }

    #[test]
    fn an_export_choice_writes_four_members_and_reads_back_equal() {
        let doc = Document {
            export: Some(choice()),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(
            json.contains(r#""export":{"format":"png","scale":4,"background":false,"grid":true}"#),
            "{json}"
        );
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back, doc);
        // The scale of an SVG is kept as well.
        let svg = ExportSettings {
            format: ExportFormat::Svg,
            scale: 2,
            background: true,
            grid: false,
        };
        let doc = Document {
            export: Some(svg),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""format":"svg","scale":2"#), "{json}");
    }

    #[test]
    fn the_export_choice_reads_after_the_language() {
        let doc = Document {
            language: Some("en".to_owned()),
            export: Some(choice()),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(
            json.find("\"language\"") < json.find("\"export\""),
            "{json}"
        );
    }

    #[test]
    fn an_export_choice_the_application_does_not_know_reads_as_none() {
        for field in [
            r#"{"format":"pdf","scale":2,"background":true,"grid":false}"#,
            r#"{"format":"png","scale":3,"background":true,"grid":false}"#,
            r#"{"format":"png","scale":2.5,"background":true,"grid":false}"#,
            r#"{"format":"png","scale":2,"background":true}"#,
            r#"{"scale":2,"background":true,"grid":false}"#,
            r#"{"format":"png","scale":"2","background":true,"grid":false}"#,
            r#"{"format":"png","scale":2,"background":"yes","grid":false}"#,
            r#"{"format":"png","scale":2,"background":true,"grid":0}"#,
            r#"{"format":7,"scale":2,"background":true,"grid":false}"#,
            r#"5"#,
            r#""png""#,
            r#"[1,2]"#,
            r#"null"#,
            r#"true"#,
            r#"{}"#,
        ] {
            let text = format!(r#"{{"shapes":[],"export":{field}}}"#);
            let doc: Document = serde_json::from_str(&text)
                .unwrap_or_else(|e| panic!("{field} must not be refused: {e}"));
            assert_eq!(doc.export, None, "{field}");
            let json = serde_json::to_string(&doc).unwrap();
            assert!(!json.contains("export"), "{field}: {json}");
        }
    }

    #[test]
    fn an_older_document_reads_unchanged_with_the_export_field_added() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true},"nextId":3,"assets":[]}"#,
        )
        .unwrap();
        assert_eq!(doc.export, None);
        assert_eq!(doc.next_id, 3);
    }

    #[test]
    fn a_shape_has_no_text_by_default_and_an_old_document_reads() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[{"id":"a","kind":"base","x":0,"y":0,"w":10,"h":10}]}"#,
        )
        .unwrap();
        assert_eq!(doc.shapes[0].text, None);
    }

    #[test]
    fn a_shape_without_text_writes_no_text_field() {
        let json = serde_json::to_string(&shape("a", "postIt", None)).unwrap();
        assert!(!json.contains("text"), "{json}");
    }

    #[test]
    fn a_text_round_trips_exactly_with_its_numbers() {
        let mut s = shape("a", "postIt", None);
        s.x = 0.1 + 0.2;
        s.h = 233.33333333333334;
        s.text = Some("# Titre\n::center:: **gras** \u{1F600} \\ \"q\"".to_owned());
        let json = serde_json::to_string(&s).unwrap();
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert_eq!(back, s);
        assert_eq!(back.x.to_bits(), s.x.to_bits());
        assert_eq!(back.h.to_bits(), s.h.to_bits());
    }

    fn avatar_shape(face: &str, lead: bool) -> Shape {
        Shape {
            avatar: Some(Avatar {
                face: face.to_owned(),
                lead,
            }),
            ..shape("a", "avatar", None)
        }
    }

    #[test]
    fn a_member_avatar_writes_its_face_and_no_role() {
        let json = serde_json::to_string(&avatar_shape("alien", false)).unwrap();
        assert!(json.contains(r#""avatar":{"face":"alien"}"#), "{json}");
        assert!(!json.contains("lead"), "{json}");
    }

    #[test]
    fn a_lead_avatar_writes_lead_true() {
        let json = serde_json::to_string(&avatar_shape("alien", true)).unwrap();
        assert!(
            json.contains(r#""avatar":{"face":"alien","lead":true}"#),
            "{json}"
        );
    }

    #[test]
    fn an_avatar_reads_back_the_same() {
        for lead in [false, true] {
            let s = avatar_shape("grinning-face", lead);
            let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
            assert_eq!(back, s);
        }
        let back: Shape = serde_json::from_str(
            r#"{"id":"a","kind":"avatar","x":0,"y":0,"w":40,"h":40,"avatar":{"face":"x"}}"#,
        )
        .unwrap();
        assert_eq!(
            back.avatar,
            Some(Avatar {
                face: "x".to_owned(),
                lead: false
            })
        );
    }

    #[test]
    fn a_shape_that_is_not_an_avatar_writes_no_avatar_key() {
        for kind in ["base", "crewBar", "postIt"] {
            let json = serde_json::to_string(&shape("a", kind, None)).unwrap();
            assert!(!json.contains("avatar"), "{json}");
        }
    }

    #[test]
    fn a_document_with_no_avatar_reads_and_writes_unchanged() {
        let text = r#"{"shapes":[{"id":"a","kind":"base","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].avatar, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    #[test]
    fn an_unknown_face_is_kept_as_it_is() {
        let s = avatar_shape("no-such-face", false);
        let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.avatar.unwrap().face, "no-such-face");
    }

    #[test]
    fn a_fill_is_written_only_when_set() {
        let mut filled = shape("a", "base", None);
        filled.fill = Some("#bfbfbf".to_owned());
        let json = serde_json::to_string(&filled).unwrap();
        assert!(json.contains(r##""fill":"#bfbfbf""##), "{json}");
        let json = serde_json::to_string(&shape("b", "base", None)).unwrap();
        assert!(!json.contains("fill"), "{json}");
    }

    #[test]
    fn a_fill_reads_back_exactly() {
        let mut s = shape("a", "base", None);
        s.fill = Some("#123456".to_owned());
        let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.fill.as_deref(), Some("#123456"));
        let back: Shape = serde_json::from_str(
            r##"{"id":"a","kind":"base","x":0,"y":0,"w":10,"h":10,"fill":"#abcdef"}"##,
        )
        .unwrap();
        assert_eq!(back.fill.as_deref(), Some("#abcdef"));
    }

    #[test]
    fn a_document_without_fill_reads_and_writes_unchanged() {
        let text = r#"{"shapes":[{"id":"a","kind":"base","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].fill, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    #[test]
    fn a_fit_free_text_is_written_as_text_fit() {
        let mut s = shape("a", "text", None);
        s.text_fit = true;
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains(r#""textFit":true"#), "{json}");
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert!(back.text_fit);
        assert_eq!(back, s);
    }

    #[test]
    fn an_auto_free_text_writes_no_text_fit() {
        let json = serde_json::to_string(&shape("a", "text", None)).unwrap();
        assert!(!json.contains("textFit"), "{json}");
    }

    #[test]
    fn a_document_without_text_fit_reads_auto() {
        let text = r#"{"shapes":[{"id":"a","kind":"text","parent":null,"x":0.0,"y":0.0,"w":200.0,"h":20.8}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert!(!doc.shapes[0].text_fit);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    // ------------------------------------------------------------ groups

    fn grouped_shape(id: &str, group: &str) -> Shape {
        Shape {
            group: Some(GroupId::new(group)),
            ..shape(id, "crewBar", None)
        }
    }

    #[test]
    fn a_shape_and_a_document_with_no_group_write_no_group_field() {
        let json = serde_json::to_string(&shape("a", "crewBar", None)).unwrap();
        assert!(!json.contains("group"), "{json}");
        let doc = Document {
            shapes: vec![shape("a", "crewBar", None)],
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(!json.contains("groups"), "{json}");
    }

    #[test]
    fn a_group_and_the_shape_that_points_to_it_round_trip_exactly() {
        let doc = Document {
            shapes: vec![grouped_shape("a", "group-0"), grouped_shape("b", "group-0")],
            groups: vec![Group {
                id: GroupId::new("group-0"),
                parent: None,
            }],
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""groups":[{"id":"group-0"}]"#), "{json}");
        assert!(json.contains(r#""group":"group-0""#), "{json}");
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back, doc);
    }

    #[test]
    fn a_nested_group_keeps_its_parent() {
        let doc = Document {
            shapes: vec![grouped_shape("a", "group-1")],
            groups: vec![
                Group {
                    id: GroupId::new("group-0"),
                    parent: None,
                },
                Group {
                    id: GroupId::new("group-1"),
                    parent: Some(GroupId::new("group-0")),
                },
            ],
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""parent":"group-0""#), "{json}");
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back.groups, doc.groups);
    }

    #[test]
    fn an_absent_groups_field_reads_as_no_group() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[{"id":"a","kind":"crewBar","x":0,"y":0,"w":10,"h":10}]}"#,
        )
        .unwrap();
        assert!(doc.groups.is_empty());
        assert_eq!(doc.shapes[0].group, None);
    }

    #[test]
    fn a_fragment_with_no_group_writes_no_groups_field() {
        let fragment = Fragment {
            shapes: vec![shape("c0", "crewBar", None)],
            groups: Vec::new(),
        };
        let json = serde_json::to_string(&fragment).unwrap();
        assert!(!json.contains("groups"), "{json}");
        assert!(!json.contains(r#""group""#), "{json}");
    }

    // ----------------------------------------------------------- the disc colour

    #[test]
    fn an_icon_fill_is_written_only_when_set() {
        let mut marked = shape("a", "crewBar", None);
        marked.icon_fill = Some("#7a487c".to_owned());
        let json = serde_json::to_string(&marked).unwrap();
        assert!(json.contains(r##""iconFill":"#7a487c""##), "{json}");
        let json = serde_json::to_string(&shape("b", "crewBar", None)).unwrap();
        assert!(!json.contains("iconFill"), "{json}");
    }

    #[test]
    fn an_icon_fill_reads_back_exactly() {
        let back: Shape = serde_json::from_str(
            r##"{"id":"a","kind":"turf","x":0,"y":0,"w":10,"h":10,"iconFill":"#123456"}"##,
        )
        .unwrap();
        assert_eq!(back.icon_fill.as_deref(), Some("#123456"));
        let mut s = shape("a", "turf", None);
        s.icon_fill = Some("#123456".to_owned());
        let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back, s);
    }

    #[test]
    fn a_white_icon_fill_reads_as_the_default() {
        let back: Shape = serde_json::from_str(
            r##"{"id":"a","kind":"turf","x":0,"y":0,"w":10,"h":10,"iconFill":"#ffffff"}"##,
        )
        .unwrap();
        assert_eq!(back.icon_fill, None);
        assert!(!serde_json::to_string(&back).unwrap().contains("iconFill"));
    }

    #[test]
    fn a_document_without_icon_fill_reads_and_writes_unchanged() {
        let text = r#"{"shapes":[{"id":"a","kind":"turf","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].icon_fill, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    // ------------------------------------------------- the font and the text colour

    #[test]
    fn a_font_is_written_only_when_set() {
        let mut written = shape("a", "postIt", None);
        written.font = Some("lora".to_owned());
        let json = serde_json::to_string(&written).unwrap();
        assert!(json.contains(r#""font":"lora""#), "{json}");
        let json = serde_json::to_string(&shape("b", "postIt", None)).unwrap();
        assert!(!json.contains("font"), "{json}");
    }

    #[test]
    fn a_text_color_is_written_only_when_set() {
        let mut written = shape("a", "turf", None);
        written.text_color = Some("#7a487c".to_owned());
        let json = serde_json::to_string(&written).unwrap();
        assert!(json.contains(r##""textColor":"#7a487c""##), "{json}");
        let json = serde_json::to_string(&shape("b", "turf", None)).unwrap();
        assert!(!json.contains("textColor"), "{json}");
    }

    #[test]
    fn a_font_and_a_text_color_read_back_exactly() {
        // A key and a colour the page does not know travel as they were written: no
        // normalization, unlike the white of the disc.
        let back: Shape = serde_json::from_str(
            r##"{"id":"a","kind":"postIt","x":0,"y":0,"w":10,"h":10,"font":"no-such-font","textColor":"#123456"}"##,
        )
        .unwrap();
        assert_eq!(back.font.as_deref(), Some("no-such-font"));
        assert_eq!(back.text_color.as_deref(), Some("#123456"));
        let mut s = shape("a", "postIt", None);
        s.font = Some("caveat".to_owned());
        s.text_color = Some("#236e44".to_owned());
        let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back, s);
    }

    #[test]
    fn a_document_without_style_reads_and_writes_unchanged() {
        let text = r#"{"shapes":[{"id":"a","kind":"postIt","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].font, None);
        assert_eq!(doc.shapes[0].text_color, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    // ------------------------------------------------------- the text box of a shape

    fn stored_text_box(x: f64, y: f64, w: f64, h: f64) -> TextBox {
        TextBox { x, y, w, h }
    }

    #[test]
    fn a_text_box_is_written_only_when_set() {
        let mut written = shape("a", "crewBar", None);
        written.text_box = Some(stored_text_box(0.25, 0.5, 0.5, 0.25));
        let json = serde_json::to_string(&written).unwrap();
        assert!(
            json.contains(r#""textBox":{"x":0.25,"y":0.5,"w":0.5,"h":0.25}"#),
            "{json}"
        );
        let json = serde_json::to_string(&shape("b", "crewBar", None)).unwrap();
        assert!(!json.contains("textBox"), "{json}");
    }

    #[test]
    fn a_text_box_reads_back_number_for_number() {
        // A fraction above 1 is kept as written: the model normalizes nothing, the next gesture of
        // the box brings it back inside its shape.
        let back: Shape = serde_json::from_str(
            r#"{"id":"a","kind":"crewBar","x":0,"y":0,"w":10,"h":10,"textBox":{"x":0.1,"y":0.2,"w":0.3,"h":1.5}}"#,
        )
        .unwrap();
        assert_eq!(back.text_box, Some(stored_text_box(0.1, 0.2, 0.3, 1.5)));
        let mut s = shape("b", "avatar", None);
        s.text_box = Some(stored_text_box(-38.0, 24.0, 96.0, 10.4));
        let back: Shape = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.text_box, s.text_box);
    }

    #[test]
    fn a_shape_without_a_text_box_writes_no_field() {
        let text = r#"{"shapes":[{"id":"a","kind":"crewBar","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].text_box, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }

    // ---------------------------------------------------- the number of a lifecycle badge

    fn one_shape(extra: &str) -> Shape {
        let text = format!(
            r#"{{"id":"a","kind":"lifecycleBadge","parent":null,"x":0.0,"y":0.0,"w":28.0,"h":28.0{extra}}}"#
        );
        serde_json::from_str(&text).unwrap()
    }

    #[test]
    fn a_number_is_written_only_when_set_and_reads_back() {
        let mut s = shape("a", "lifecycleBadge", None);
        assert!(!serde_json::to_string(&s).unwrap().contains("number"));
        s.number = Some(7);
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains(r#""number":7"#), "{json}");
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert_eq!(back.number, Some(7));
    }

    #[test]
    fn an_asset_is_written_only_when_set_and_an_older_shape_reads_unchanged() {
        let mut s = shape("a", "image", None);
        assert!(!serde_json::to_string(&s).unwrap().contains("asset"));
        s.asset = Some("ab12".to_owned());
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains(r#""asset":"ab12""#), "{json}");
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert_eq!(back.asset.as_deref(), Some("ab12"));
        let older: Shape =
            serde_json::from_str(r#"{"id":"a","kind":"crewBar","x":0,"y":0,"w":10,"h":10}"#)
                .unwrap();
        assert_eq!(older.asset, None);
    }

    #[test]
    fn a_number_that_is_not_an_integer_of_one_or_more_is_ignored() {
        assert_eq!(one_shape("").number, None);
        assert_eq!(one_shape(r#","number":5"#).number, Some(5));
        assert_eq!(one_shape(r#","number":12345"#).number, Some(12345));
        for bad in [
            "0",
            "-3",
            "2.5",
            "5.0",
            "\"4\"",
            "null",
            "true",
            "[1]",
            "99999999999",
        ] {
            assert_eq!(
                one_shape(&format!(r#","number":{bad}"#)).number,
                None,
                "{bad}"
            );
        }
    }

    // ---------------------------------------------------- the description and the properties

    #[test]
    fn a_description_is_written_only_when_the_document_holds_one() {
        let doc = Document {
            description: Some("La revue de **mars**".to_owned()),
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(
            json.contains(r#""description":"La revue de **mars**""#),
            "{json}"
        );
        let back: Document = serde_json::from_str(&json).unwrap();
        assert_eq!(back.description.as_deref(), Some("La revue de **mars**"));
    }

    #[test]
    fn a_document_without_a_description_writes_no_field_and_reads_without_one() {
        let json = serde_json::to_string(&Document::default()).unwrap();
        assert!(!json.contains("description"), "{json}");
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.description, None);
    }

    #[test]
    fn the_properties_of_a_document_give_its_title_its_author_and_its_description() {
        let doc = Document {
            description: Some("Bonjour".to_owned()),
            meta: Meta {
                created_at: Some("2026-01-01T00:00:00Z".to_owned()),
                author: Some("Alice".to_owned()),
                title: Some("Plan 2027".to_owned()),
            },
            ..Document::default()
        };
        assert_eq!(
            doc.properties(),
            DocumentProperties {
                title: Some("Plan 2027".to_owned()),
                author: Some("Alice".to_owned()),
                description: Some("Bonjour".to_owned()),
            }
        );
        // Nothing is invented: a document that names nothing gives three absent properties.
        assert_eq!(
            DocumentProperties::default(),
            Document::default().properties()
        );
    }

    // ---------------------------------------------------------------- the angle

    #[test]
    fn an_angle_is_written_only_when_set() {
        let mut turned = shape("a", "postIt", None);
        turned.angle = Some(30.0);
        let json = serde_json::to_string(&turned).unwrap();
        assert!(json.contains(r#""angle":30.0"#), "{json}");
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert_eq!(back.angle, Some(30.0));
        // Upright is no field at all: a document with no turned shape writes none.
        let json = serde_json::to_string(&shape("b", "postIt", None)).unwrap();
        assert!(!json.contains("angle"), "{json}");
        // The model keeps the number as written; the core brings it into [0, 360) once.
        let back: Shape = serde_json::from_str(
            r#"{"id":"a","kind":"postIt","x":0,"y":0,"w":10,"h":10,"angle":-30.0}"#,
        )
        .unwrap();
        assert_eq!(back.angle, Some(-30.0));
    }

    #[test]
    fn a_shape_reads_a_legacy_rotation_key_as_upright_and_writes_none() {
        // Every file written before the `angle` field held `"rotation": 0` in every shape. No
        // version of the editor ever set it to anything else, so it opens upright and is dropped
        // at the next save (`document-file`, design D10).
        let text = r#"{"shapes":[{"id":"a","kind":"postIt","parent":null,"x":0.0,"y":0.0,"w":200.0,"h":200.0,"rotation":0.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].angle, None);
        let json = serde_json::to_string(&doc).unwrap();
        assert!(!json.contains("rotation"), "{json}");
        assert!(!json.contains("angle"), "{json}");
        // Two saves of the opened document are byte for byte identical.
        assert_eq!(serde_json::to_string(&doc).unwrap(), json);
    }

    // Spec `document-file` changed by `frames`: "The frames and the frame ratio travel in the file".

    #[test]
    fn a_frame_ratio_of_4_3_is_written_and_read() {
        let settings = Settings {
            frame_ratio: FrameRatio::Standard,
            ..Settings::default()
        };
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains(r#""frameRatio":"4:3""#), "{json}");
        let back: Settings = serde_json::from_str(&json).unwrap();
        assert_eq!(back.frame_ratio, FrameRatio::Standard);
        assert_eq!(FrameRatio::Standard.value(), 4.0 / 3.0);
        assert_eq!(FrameRatio::Wide.value(), 16.0 / 9.0);
    }

    #[test]
    fn a_16_9_document_writes_no_frame_ratio() {
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(!json.contains("frameRatio"), "{json}");
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.settings.frame_ratio, FrameRatio::Wide);
    }

    #[test]
    fn an_unknown_frame_ratio_reads_as_16_9() {
        for value in [r#""3:2""#, "12", "null", r#"{"a":1}"#, r#""16:9""#] {
            let json =
                format!(r#"{{"shapes":[],"settings":{{"nonOverlap":true,"frameRatio":{value}}}}}"#);
            let doc: Document = serde_json::from_str(&json).unwrap();
            assert_eq!(doc.settings.frame_ratio, FrameRatio::Wide, "{value}");
        }
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"frameRatio":"4:3"}}"#,
        )
        .unwrap();
        assert_eq!(doc.settings.frame_ratio, FrameRatio::Standard);
    }

    #[test]
    fn a_shape_name_is_written_only_when_present() {
        let mut frame = shape("F", "frame", None);
        let value = serde_json::to_value(&frame).unwrap();
        assert!(value.get("name").is_none(), "{value}");
        frame.name = Some("Intro".into());
        let value = serde_json::to_value(&frame).unwrap();
        assert_eq!(value["name"], "Intro");
        let back: Shape = serde_json::from_value(value).unwrap();
        assert_eq!(back.name.as_deref(), Some("Intro"));
    }

    #[test]
    fn a_name_that_is_not_a_string_reads_as_none() {
        for name in ["12", "true", "{}", "[]", "null"] {
            let json =
                format!(r#"{{"id":"F","kind":"frame","x":0,"y":0,"w":160,"h":90,"name":{name}}}"#);
            let shape: Shape =
                serde_json::from_str(&json).unwrap_or_else(|e| panic!("{name}: {e}"));
            assert_eq!(shape.name, None, "{name}");
        }
    }

    #[test]
    fn frame_word_is_cadre_in_french_and_frame_otherwise() {
        assert_eq!(frame_word(Some("fr")), "Cadre");
        assert_eq!(frame_word(Some("en")), "Frame");
        assert_eq!(frame_word(None), "Frame");
        assert_eq!(frame_word(Some("de")), "Frame");
    }

    // Spec `document-file` changed by `presentation-sequence`: "The order of the slides and the
    // transition travel in the file".

    #[test]
    fn a_presentation_is_written_as_a_list_of_ids_at_the_top_level() {
        let doc = Document {
            shapes: vec![shape("C", "frame", None), shape("A", "frame", None)],
            presentation: vec![ShapeId::new("C"), ShapeId::new("A")],
            ..Document::default()
        };
        let value = serde_json::to_value(&doc).unwrap();
        assert_eq!(
            value["presentation"],
            serde_json::json!(["C", "A"]),
            "{value}"
        );
        let back: Document = serde_json::from_value(value).unwrap();
        assert_eq!(back.presentation, [ShapeId::new("C"), ShapeId::new("A")]);
    }

    #[test]
    fn a_document_without_slides_writes_no_presentation() {
        let value = serde_json::to_value(Document::default()).unwrap();
        assert!(value.get("presentation").is_none(), "{value}");
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.presentation.is_empty());
    }

    #[test]
    fn a_presentation_that_is_not_a_list_reads_as_empty() {
        for value in [
            "12",
            "true",
            r#""A""#,
            r#"{"a":1}"#,
            "null",
            "[1,2]",
            r#"["A",3]"#,
        ] {
            let json = format!(r#"{{"shapes":[],"presentation":{value}}}"#);
            let doc: Document =
                serde_json::from_str(&json).unwrap_or_else(|e| panic!("{value}: {e}"));
            assert!(doc.presentation.is_empty(), "{value}");
        }
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"presentation":["B","A","B"]}"#).unwrap();
        assert_eq!(
            doc.presentation,
            [ShapeId::new("B"), ShapeId::new("A"), ShapeId::new("B")],
            "the model keeps the list as written; the core cleans it"
        );
    }

    #[test]
    fn a_cut_transition_is_written_and_read() {
        let settings = Settings {
            transition: Transition::Cut,
            ..Settings::default()
        };
        let json = serde_json::to_string(&settings).unwrap();
        assert!(json.contains(r#""transition":"cut""#), "{json}");
        let back: Settings = serde_json::from_str(&json).unwrap();
        assert_eq!(back.transition, Transition::Cut);
    }

    #[test]
    fn an_animated_document_writes_no_transition() {
        let json = serde_json::to_string(&Settings::default()).unwrap();
        assert!(!json.contains("transition"), "{json}");
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.settings.transition, Transition::Animated);
    }

    #[test]
    fn an_unknown_transition_reads_as_animated() {
        for value in [
            r#""fade""#,
            r#""animated""#,
            r#""Cut""#,
            "12",
            "null",
            r#"{"a":1}"#,
        ] {
            let json =
                format!(r#"{{"shapes":[],"settings":{{"nonOverlap":true,"transition":{value}}}}}"#);
            let doc: Document = serde_json::from_str(&json).unwrap();
            assert_eq!(doc.settings.transition, Transition::Animated, "{value}");
        }
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"transition":"cut"}}"#,
        )
        .unwrap();
        assert_eq!(doc.settings.transition, Transition::Cut);
    }
}

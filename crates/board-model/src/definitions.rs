//! The table of definitions: what each kind of shape is, as data (foundations, design D2).
//!
//! The behavior reads the `role` and the `primitive` of a definition, never its key, so that a
//! new kind is a new row and no change to the rules of interaction. The visual values come from
//! the norm in `docs/business_needs/unfix/02-lire-le-schema.md`; those it does not give (icon sizes, label font range,
//! dash patterns, the rim of the six Forums the kit does not draw) are placeholders of the editor,
//! one line each (unfix-shapes-icon-toolbar, design D1).

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::KindId;
use crate::stages::{STAGES, Stage};

/// How a shape is hit: inside its closed outline (a Base) or on its whole surface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum HitArea {
    Outline,
    Surface,
    /// On the line of its route: the connector (connectors-model, design D2).
    Line,
    /// On a band of a few screen pixels on either side of its outline, and on its name: the frame
    /// (frames, design D1 and D4).
    Band,
}

/// What a kind does in the rules (nested-containment, design D1). The three parts are
/// independent: a Crew both contains the shapes drawn on it and is contained by the Base under it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Role {
    /// The shapes drawn inside it, in front of it, are contained by it.
    pub contains: bool,
    /// A parent may be given to it (every kind but the Post-it).
    pub contained: bool,
    pub hit: HitArea,
    /// A Crew or a Forum: a kind that neither carries a Crew or a Forum nor is carried by one
    /// when it is moved (crews-stay-on-move, design D1). Data of the table, never written in a
    /// document.
    pub peer: bool,
    /// The shape adds its box to the footprint of the Base it belongs to (B2, `docs/business_needs/unfix/17-regles-
    /// implicites.md`). True on every kind but the Investment Horizon stars (investment-stars,
    /// design D4); a marker, which is a mode and not a kind, leaves it out by `effective_role`.
    pub footprint: bool,
}

/// The role of a container that is itself contained: the Turf.
const CONTAINER: Role = Role {
    contains: true,
    contained: true,
    hit: HitArea::Surface,
    peer: false,
    footprint: true,
};

/// The role of a Crew or a Forum: a container like the Turf, and a peer for the carrying rule
/// ("a Crew or a Forum does not carry Crews or Forums", crews-stay-on-move).
const PEER: Role = Role {
    contains: true,
    contained: true,
    hit: HitArea::Surface,
    peer: true,
    footprint: true,
};

/// The role of a contained shape that contains nothing: the avatar and the free text.
const CONTAINED: Role = Role {
    contains: false,
    contained: true,
    hit: HitArea::Surface,
    peer: false,
    footprint: true,
};

/// The role of a Base: a container hit by its closed outline (V8, `docs/business_needs/unfix/02-lire-le-schema.md`).
const BASE: Role = Role {
    contains: true,
    contained: true,
    hit: HitArea::Outline,
    peer: false,
    footprint: true,
};

/// The role of an annotation drawn on the diagram, the Investment Horizon star: contained, contains
/// nothing, hit on its box, and left out of the footprint of its Base (investment-stars, D4).
const ANNOTATION: Role = Role {
    contains: false,
    contained: true,
    hit: HitArea::Surface,
    peer: false,
    footprint: false,
};

/// The role of the connector (connectors-model, design D1 and D2): neither contains nor is
/// contained, hit on the line of its route, no part in the footprint of a Base.
const LINE: Role = Role {
    contains: false,
    contained: false,
    hit: HitArea::Line,
    peer: false,
    footprint: false,
};

/// The role of the frame (frames, design D1): neither contains nor is contained, hit on a band of
/// its line and on its name, no part in the footprint of a Base.
const FRAME: Role = Role {
    contains: false,
    contained: false,
    hit: HitArea::Band,
    peer: false,
    footprint: false,
};

/// The role of the Post-it: the only kind that neither contains nor is contained.
const FREE: Role = Role {
    contains: false,
    contained: false,
    hit: HitArea::Surface,
    peer: false,
    footprint: true,
};

/// The group of the palette a kind belongs to. Pure data: no rule reads it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Family {
    Base,
    Forum,
    Turf,
    Crew,
    /// The people: the avatar.
    Person,
    Note,
    /// The annotations of the diagram: the Investment Horizon stars (investment-stars, design D1).
    Annotation,
    /// The Teaming Options, the four stamps of a team (teaming-options, design D1). A family of
    /// their own so that the star and badge code, which filter on `Annotation`, never sees them.
    Teaming,
    /// The four free shapes of the Shapes group (shapes-core, design D1).
    Shape,
    /// The connector (connectors-model, design D1): named by no palette group.
    Connector,
    /// The frame, a marker of a slide (frames, design D1).
    Frame,
}

/// A tool family of the tool set of a page (change `page-tool-sets`, design D1): the families a
/// page may hide from the palette, in this order.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum ToolFamily {
    Unfix,
    Common,
    Diagram,
    Presentation,
}

impl ToolFamily {
    /// The four families, in their order.
    pub const ALL: [ToolFamily; 4] = [
        ToolFamily::Unfix,
        ToolFamily::Common,
        ToolFamily::Diagram,
        ToolFamily::Presentation,
    ];

    /// The tool family of the definition family `family` (design D1): the unFIX symbols, avatars
    /// and annotations in unFIX, the Post-it and the Text in Common, the free shapes and the
    /// connector (drawn from the connection handles) in Diagram, the Frame in Presentation.
    pub fn of(family: Family) -> ToolFamily {
        match family {
            Family::Base
            | Family::Turf
            | Family::Crew
            | Family::Forum
            | Family::Person
            | Family::Annotation
            | Family::Teaming => ToolFamily::Unfix,
            Family::Note => ToolFamily::Common,
            Family::Shape | Family::Connector => ToolFamily::Diagram,
            Family::Frame => ToolFamily::Presentation,
        }
    }

    /// The family of the written name `name`, or none for a name that is not one of the four.
    pub fn from_name(name: &str) -> Option<ToolFamily> {
        match name {
            "unfix" => Some(ToolFamily::Unfix),
            "common" => Some(ToolFamily::Common),
            "diagram" => Some(ToolFamily::Diagram),
            "presentation" => Some(ToolFamily::Presentation),
            _ => None,
        }
    }
}

/// The text size family of a text (spec `text-style`, "The document gives a text size to each
/// family of elements"; change `text-size-defaults`, design D1): the document may give each family
/// one size. Data of the kind, read through the definition and the mode, never through the key.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum TextFamily {
    AvatarName,
    MarkerName,
    BaseTitle,
    CrewTitle,
    ForumTitle,
    PostIt,
    FreeText,
    ShapeLabel,
    ConnectorLabel,
    FrameName,
    Legend,
}

/// The geometric figure inscribed in the box of a shape.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Primitive {
    Ellipse,
    RoundedRect {
        radius: f64,
    },
    Rect,
    /// An 8-point star inscribed in the box (A1, `docs/business_needs/unfix/02-lire-le-schema.md`). The page draws the
    /// polygon; the core hits it on its whole box (investment-stars, design D2).
    Star8,
    /// A disc with a number and, for the first ten stages, a small round icon (A3,
    /// `docs/business_needs/unfix/02-lire-le-schema.md`). The page draws it from the number and the stage table; the
    /// core hits it on its whole box (lifecycle-badges, design D4).
    Badge,
    /// A Teaming Option: a circle, plain or dashed, with dots inside and an arrow on each side,
    /// long or short (cards 111 to 114, `docs/business_needs/unfix/07-annotations-du-schema.md`). The page draws it
    /// from the two axes; the core hits it on its whole box (teaming-options, design D1 and D2).
    Team {
        /// The circle outline is dashed: the members change frequently.
        dashed: bool,
        /// The arrows are long: the team is long-lived.
        #[serde(rename = "longArrows")]
        long_arrows: bool,
    },
    /// A diamond whose four vertices are the middles of the sides of its box (shapes-core, D2).
    Diamond,
    /// An isosceles triangle, its apex at the middle of the top side of its box and its base along
    /// the bottom side (shapes-core, D2).
    Triangle,
    /// A circular outline and a concentric fillable disc, with a transparent gap.
    RingWithDisc {
        #[serde(rename = "innerRatio")]
        inner_ratio: f64,
    },
    /// A rectangle with a line inset from each vertical edge, in document units.
    InsetRect {
        inset: f64,
    },
    /// An open line through the points of a route (connectors-model, design D1).
    Connector,
}

/// A width and a height, in document units.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Size {
    pub w: f64,
    pub h: f64,
}

/// How the fill of a kind and the fill of its shape combine when it is drawn (spec
/// `shape-definitions`, postit-colors design D2). The drawing and the fill command read it, so no
/// rule names the kind that takes a fill from its shape.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum FillSource {
    /// The colour of the kind; a fill held by the shape is kept but never drawn (a Crew, a Forum,
    /// a Turf, an avatar, a free text).
    Kind,
    /// The fill of the shape alone, and no fill when it holds none (the four Bases).
    Shape,
    /// The fill of the shape, or the colour of the kind while the shape holds none (the Post-it).
    ShapeOrKind,
}

/// How a kind is drawn. Colors are CSS colors; `fill` is `None` for an outline.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Style {
    pub fill: Option<&'static str>,
    /// How the fill of the kind and the fill of its shape combine. `outline()` derives it from
    /// `fill`: the kinds that give no fill of their own take the one of the shape, the others keep
    /// their own. The avatar, the free text and the Post-it set it explicitly.
    pub fill_source: FillSource,
    pub stroke: &'static str,
    pub stroke_width: f64,
    /// SVG dash pattern of the outline, or `None` for a solid line.
    pub dash: Option<&'static str>,
    /// SVG line cap of the outline (`round` for the dots of a Fully Segregated Base), or `None`.
    pub linecap: Option<&'static str>,
    /// The outer line of the double outline of a Forum (V7), or `None` for a single outline.
    pub rim: Option<&'static str>,
    /// The kind casts the one soft shadow of `shape-shadows` under the body it draws, with no
    /// condition on a fill: every row of the table sets it since `image-shadow-rotation`. A kind
    /// that draws no body (a later connector, a presentation frame) sets it false.
    pub shadow: bool,
}

/// Distances from the edges of the box, in document units.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Insets {
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
    pub left: f64,
}

/// The alignment the paragraphs typed in a label take by default.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum TextAlign {
    Left,
    Center,
}

/// Where the block of lines of a label sits in its text frame (spec `text-style`, design D1).
/// The values only: the placement rule lives with the text box in `board-core`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum VerticalAlign {
    Top,
    Middle,
    Bottom,
}

/// Where the text area of a kind lies relative to its box.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum TextPlacement {
    /// The box less the insets of the kind (every kind but the avatar).
    Inside,
    /// Outside the box, under it: a rectangle `width` wide, centered on the box, starting `gap`
    /// under it, one line high (the name of an avatar, avatar-smileys, design D4).
    Below { gap: f64, width: f64 },
    /// On the line of a connector: a field centred on a point of its route, as wide as its widest
    /// line and at most `max_width` (connector-label, design D2).
    #[serde(rename_all = "camelCase")]
    OnLine { max_width: f64 },
}

/// How the text of a kind is fitted to its box and where it sits (rich-post-it, design D1; labels:
/// unfix-shapes-icon-toolbar, design D1 and D6). A kind with this part opens for editing and draws
/// text. The font size is derived from it and never stored.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextSpec {
    /// Smallest and largest font size, in document units. The fit picks a whole size in between.
    pub min_font: f64,
    pub max_font: f64,
    /// Space between the text area and the text, on each side.
    pub padding: f64,
    /// Line height as a multiple of the font size.
    pub line_height: f64,
    /// The text area: the box less these insets. It leaves out the pictogram.
    pub area: Insets,
    /// The alignment given to the paragraphs typed in the label. It is not a drawing default: it
    /// is written in the text like any other alignment.
    pub align: TextAlign,
    /// CSS color of the text.
    pub color: &'static str,
    /// The text may grow the height of the shape and raises its minimum size (the Post-it). A
    /// label never changes the size of its shape.
    pub grow: bool,
    /// The edit mode opens at the end of the creation of the shape.
    pub opens_on_create: bool,
    /// Where the text area lies: inside the box (`area` gives its insets) or under it.
    pub placement: TextPlacement,
    /// The text has no formatting and one line: the editor holds no mark and no block, and a line
    /// feed becomes a space (the name of an avatar).
    pub plain: bool,
    /// The font size of the second layout of the kind, in document units, or `None` for a kind
    /// whose text is always fitted (free-text, design D1). A shape of a kind that has it lays its
    /// text out at this fixed size and takes the height of the wrapped text while the shape is
    /// not in its fit mode; once fitted, the range above applies.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub auto_font: Option<f64>,
    /// Whether the text of the kind offers a vertical alignment, and its default: absent means the
    /// kind offers no choice (spec `shape-definitions`, design D1).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub vertical_align: Option<VerticalAlign>,
    /// The default text area given as shares of the box: fractions of the width (left, right) and
    /// of the height (top, bottom) removed before the fixed insets of `area` (shapes-core, D7).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub area_share: Option<Insets>,
    /// The formatting toolbar of the text is the short toolbar of a label (connector-label,
    /// design D2 and D9): the page reads this field, never the key of the kind.
    #[serde(default, skip_serializing_if = "is_false")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub short_toolbar: bool,
}

#[allow(clippy::trivially_copy_pass_by_ref)]
const fn is_false(b: &bool) -> bool {
    !*b
}

/// Where the pictogram of a shape sits. The anchor is given by the kind, not by the proportions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum IconAnchor {
    /// Inside the right end, vertically centered (V4: a horizontal bar).
    RightCenter,
    /// Inside the bottom, horizontally centered.
    BottomCenter,
    /// Horizontally centered, astride the bottom edge (the house of a Base).
    BottomCenterOnEdge,
}

/// The pictogram of a kind. The model holds a key and no image: the page owns the images.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct IconSpec {
    /// File stem of the pictogram in `assets/pictos/`.
    pub key: &'static str,
    /// Side of the square, in document units. It does not change when the shape is resized (V5).
    pub size: f64,
    /// Space between the pictogram and the edge of the shape it is anchored to, in document
    /// units. The label area leaves room for the pictogram and this space.
    pub gap: f64,
    pub anchor: IconAnchor,
    /// CSS color of the pictogram.
    pub color: &'static str,
}

/// A kind with this part shows eight handles when selected alone (rich-post-it, design D1).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ResizeSpec {
    pub min_w: f64,
    pub min_h: f64,
    /// The box keeps this ratio, width over height, whatever handle is dragged (1 for a square,
    /// 2 for a team stamp), and the shape keeps its size when the Base that holds it is scaled, as
    /// an avatar does (investment-stars, design D3 and D4; teaming-options, design D3).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub keep_ratio: Option<f64>,
    /// The box keeps the ratio it has when a resize begins, whatever it is: the ratio of the
    /// picture of an image, which the table cannot know (image-import, design D1 and D9). Like
    /// `keep_ratio`, it also makes the shape keep its size when its Base is scaled.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub keep_own_ratio: bool,
    /// The edge handles are neither drawn nor hit: the four corners only (frames, design D1).
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub corners_only: bool,
}

/// A kind with this part is a frame (frames, design D1): its width over height is the frame ratio
/// of the document, it is drawn by a drag with that ratio, its name is hit, and no export draws it.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct FrameSpec {
    /// The height of a frame created by a click, in document units; its width follows the ratio.
    pub default_height: f64,
    /// The smallest width of a frame, in document units; its height follows the ratio.
    pub min_width: f64,
    /// Half the width of the band of its line that a press hits, in screen pixels.
    pub band: f64,
}

/// A kind with this part is drawn by a drag of its tool, takes the style fields of a free shape and
/// has a proportion that Shift forces (shapes-core, design D3).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DrawSpec {
    /// Width over height that Shift forces while the shape is drawn and on a corner of a resize.
    pub ratio: f64,
    /// The shape may carry a corner radius (the rectangle).
    pub corner_radius: bool,
    /// The default corner radius of a kind that takes one (shape-style, design D6).
    pub radius: f64,
}

/// A kind with this part is an avatar: a smiley on a disc whose look carries the role. The model
/// holds colors and shares and no image: the page owns the faces (avatar-smileys, design D1).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct AvatarSpec {
    /// Face given at creation: a file stem of `assets/avatars/smyley/flat/`.
    pub default_face: &'static str,
    /// Role given at creation: a Lead (`true`) or a Member (palette-reorg, design D7).
    pub default_lead: bool,
    /// Fill of the disc of a Member (P1) and of a Lead (P2).
    pub member_fill: &'static str,
    pub lead_fill: &'static str,
    /// The double ring of a Lead: its color, its width and how far the inner circle sits inside the
    /// edge, in document units.
    pub ring_color: &'static str,
    pub ring_width: f64,
    pub ring_inset: f64,
    /// The share of the diameter of the disc that the face takes.
    pub face_share: f64,
}

/// A kind with this part is drawn and behaves as a **marker** while its box is under the threshold
/// (spec `base-marker`, design D1): a Base that belongs to another Base (`docs/business_needs/unfix/17-regles-
/// implicites.md`, B4). The mode is read from the box and never stored; the threshold is data of
/// the kind, so a future kind that shrinks into a token is a new row and no rule change.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct MarkerSpec {
    /// A box under this on either side draws the marker, in document units (96).
    pub threshold: f64,
    /// The side the toolbar gives a reduced Base, square (64).
    pub size: f64,
    /// The share of the smaller side of the box that the house takes inside the ring (0.5).
    pub icon_share: f64,
    /// The name below the ring: one plain line, the field and the fit of an avatar name.
    pub text: TextSpec,
    /// The text size family of the name below the ring (change `text-size-defaults`, design D1).
    pub text_family: TextFamily,
}

/// A kind with this part shows a picture stored as an asset of the document (image-import, design
/// D1). The numbers are data of the kind, not constants of the rules.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ImageSpec {
    /// A picture whose longer side is over this is reduced to it at import, in document units.
    pub max_side: f64,
    /// Offset right and down between two images imported together, in document units.
    pub cascade: f64,
    /// The height of a banner strip drawn under the picture, as a fraction of the height of the
    /// picture (0 for none): the box of the shape is the picture plus the strip (unfix-cards,
    /// design D3).
    pub strip: f64,
    /// A placement of one shape at a time shifts the whole call by `cascade` for as long as a
    /// shape of the same kind has its center on the place (unfix-cards, design D4).
    pub stack: bool,
    /// The columns and the gap of a placement of several shapes in a grid, or none.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub grid: Option<GridSpec>,
}

/// A grid placement of the shapes of one call: rows of `columns` cells, `gap` document units
/// apart (unfix-cards, design D4).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct GridSpec {
    pub columns: usize,
    pub gap: f64,
}

/// The headings of the legend, in the order in which the legend lists them: Base types, Turf
/// types, Crew types, Forum types, Investment Horizon stars, lifecycle stages and Teaming Options.
/// The Lead avatar marker and the Base marker come after them and are roles, not kinds (legend,
/// design D2 and D3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum LegendHeading {
    Base,
    Turf,
    Crew,
    Forum,
    Star,
    Stage,
    Team,
}

/// The numbers of a legend, in document units: its width, the space around it, the height of its
/// header and of one row, and the side of the cell of a miniature (legend, design D2 and D12).
/// Its presence on a definition means that the size of the shape is derived from its rows.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct LegendLayout {
    pub width: f64,
    pub padding: f64,
    pub header: f64,
    pub row: f64,
    pub cell: f64,
}

impl LegendLayout {
    /// The height of a legend of `rows` rows: the header, the rows, or one line for the empty
    /// legend, and the padding under them. 56 plus 28 a row with the numbers of the table.
    pub fn height(&self, rows: usize) -> f64 {
        self.padding * 2.0 + self.header + self.row * rows.max(1) as f64
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ShapeDef {
    pub key: &'static str,
    /// Key of the name in the interface dictionaries: the model holds no interface text.
    pub name_key: &'static str,
    pub family: Family,
    /// The text size family of the text of the kind, or `None` for a kind that carries no text
    /// (change `text-size-defaults`, design D1). The marker part names its own.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_family: Option<TextFamily>,
    /// The palette draws a tile for this kind (palette-reorg, design D1). A kind reached from the
    /// toolbar of its shape is not in the palette.
    pub in_palette: bool,
    /// The kind exists only so that a file written before it still opens: no tile, no button.
    pub legacy: bool,
    pub role: Role,
    pub primitive: Primitive,
    /// Rank in the layering of `docs/business_needs/unfix/02-lire-le-schema.md` (L): the higher, the closer to the front.
    pub layer: u8,
    /// The rank the kind had before the free stack of `stacking-order`, read only to normalise a
    /// document written before it (design D2).
    pub legacy_layer: u8,
    pub default_size: Size,
    pub style: Style,
    /// Present when the kind shows a pictogram.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub icon: Option<IconSpec>,
    /// Present when the kind carries text.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text: Option<TextSpec>,
    /// Present when the kind can be resized.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub resize: Option<ResizeSpec>,
    /// Present when the kind is an avatar.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub avatar: Option<AvatarSpec>,
    /// Present when the kind is drawn as a marker under a threshold (spec `base-marker`).
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub marker: Option<MarkerSpec>,
    /// Whether the kind can be turned (`rotation`, design D1): only the Post-it and the free text.
    /// Orientation carries the role in the norm of `docs/business_needs/unfix/02-lire-le-schema.md` (V6), so a Base, a
    /// Turf, a Crew, a Forum and an avatar never rotate.
    pub rotatable: bool,
    /// The letter drawn on the kind, white and centred: M, I, E or D on a star. Data of the kind,
    /// fixed whatever the language (investment-stars, design D1).
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub letter: Option<&'static str>,
    /// The shapes of the kind carry a number that the shape stores (`number`): the lifecycle badge
    /// (lifecycle-badges, design D1). The core reads the flag and never the key.
    pub numbered: bool,
    /// The heading of the legend under which the shapes of the kind are listed, or `None` for a
    /// kind that stands for no symbol of the diagram (legend, design D2). The headings come in the
    /// order of `LegendHeading`.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub legend_heading: Option<LegendHeading>,
    /// Present when the size of the shapes of the kind is automatic: derived by the editor from
    /// the document and never set by hand (the legend, design D2). The numbers are data of the
    /// kind; the presence of the part is what says the size is automatic.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub layout: Option<LegendLayout>,
    /// A document holds at most one shape of the kind: a paste, a duplicate and an Alt drag add no
    /// second one (legend, design D2 and D9).
    pub unique: bool,
    /// Present when the shapes of the kind show a picture stored as an asset of the document: the
    /// image (image-import, design D1). The core reads the part and never the key.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub image: Option<ImageSpec>,
    /// Present when the kind is drawn by a drag of its tool (the four free shapes, shapes-core,
    /// design D3).
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub draw: Option<DrawSpec>,
    /// The pictogram of `assets/pictos/` that the tile of the kind shows instead of its figure
    /// (shapes-core, design D8). Data of the view.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub tile_icon: Option<&'static str>,
    /// A connector may be attached to the shapes of the kind (connectors-model, design D2).
    pub connectable: bool,
    /// Present when the kind is a frame (frames, design D1). The rules read the part, never the key.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub frame: Option<FrameSpec>,
}

// ---------------------------------------------------------------------- rows

const AVATAR_NAME_PLACEMENT: TextPlacement = TextPlacement::Below {
    gap: 4.0,
    width: 96.0,
};

const BLACK: &str = "#000";
const WHITE: &str = "#fff";
/// Space between a pictogram and the edge of the shape, and between a pictogram and the label.
const GAP: f64 = 8.0;
/// The radius that the disc behind a pictogram adds around it, in document units (icon-discs,
/// design D3). Every label area leaves it free on the side of the pictogram, so that the label
/// never runs under the disc.
const DISC_PADDING: f64 = 4.0;
/// Corner radius of the Crew bars, and of the Capability block (V3: larger).
const BAR_RADIUS: f64 = 6.0;
const BLOCK_RADIUS: f64 = 14.0;
const MIN_SIZE: ResizeSpec = ResizeSpec {
    min_w: 40.0,
    min_h: 40.0,
    keep_ratio: None,
    keep_own_ratio: false,
    corners_only: false,
};

const fn insets(top: f64, right: f64, bottom: f64, left: f64) -> Insets {
    Insets {
        top,
        right,
        bottom,
        left,
    }
}

/// The label of a unFIX shape: a name, much smaller than a post-it text, which never changes the
/// size of the shape.
const fn label(area: Insets, align: TextAlign, color: &'static str, padding: f64) -> TextSpec {
    TextSpec {
        min_font: 8.0,
        max_font: 14.0,
        padding,
        line_height: 1.3,
        area,
        align,
        color,
        grow: false,
        opens_on_create: false,
        placement: TextPlacement::Inside,
        plain: false,
        auto_font: None,
        vertical_align: Some(VerticalAlign::Top),
        area_share: None,
        short_toolbar: false,
    }
}

const fn outline(
    fill: Option<&'static str>,
    stroke: &'static str,
    dash: Option<&'static str>,
) -> Style {
    Style {
        fill,
        // A kind that builds its style with this helper and gives no fill of its own is one of the
        // four Bases, which draw the fill of their shape (postit-colors, design D2).
        fill_source: if fill.is_none() {
            FillSource::Shape
        } else {
            FillSource::Kind
        },
        stroke,
        stroke_width: 2.0,
        dash,
        linecap: None,
        rim: None,
        shadow: true,
    }
}

/// A Base: an ellipse outline whose pattern is its type (V8). The label is a band at the top,
/// inside the outline; the house sits astride the bottom of the outline. It is resizable like the
/// other kinds: the pictogram keeps its size and its anchor (V5, `docs/business_needs/unfix/02-lire-le-schema.md`),
/// and the ellipse is inscribed in whatever box it takes, so there is no circle lock.
const fn base(
    key: &'static str,
    name_key: &'static str,
    dash: Option<&'static str>,
    linecap: Option<&'static str>,
    in_palette: bool,
) -> ShapeDef {
    let mut style = outline(None, BLACK, dash);
    style.linecap = linecap;
    ShapeDef {
        key,
        name_key,
        family: Family::Base,
        text_family: Some(TextFamily::BaseTitle),
        in_palette,
        legacy: false,
        role: BASE,
        primitive: Primitive::Ellipse,
        layer: 20,
        legacy_layer: 20,
        default_size: Size { w: 416.0, h: 400.0 },
        style,
        icon: Some(IconSpec {
            key: "base",
            size: 56.0,
            gap: GAP,
            anchor: IconAnchor::BottomCenterOnEdge,
            color: BLACK,
        }),
        text: Some(label(
            insets(50.0, 100.0, 280.0, 100.0),
            TextAlign::Center,
            BLACK,
            4.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: Some(MarkerSpec {
            threshold: 96.0,
            size: 64.0,
            icon_share: 0.5,
            // The name below the ring is the name of an avatar: one plain line, 96 wide, at font 8.
            text: TextSpec {
                min_font: 8.0,
                max_font: 8.0,
                padding: 0.0,
                line_height: 1.3,
                area: insets(0.0, 0.0, 0.0, 0.0),
                align: TextAlign::Center,
                color: BLACK,
                grow: false,
                opens_on_create: false,
                placement: TextPlacement::Below {
                    gap: 4.0,
                    width: 96.0,
                },
                plain: true,
                auto_font: None,
                vertical_align: None,
                area_share: None,
                short_toolbar: false,
            },
            text_family: TextFamily::MarkerName,
        }),
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Base),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    }
}

/// A Forum: a white card with a double outline, black inside and the pastel of its type outside
/// (V7). The pictogram is a darker tone of the rim, so that it stays legible on white.
const fn forum(
    key: &'static str,
    name_key: &'static str,
    icon: &'static str,
    rim: &'static str,
    icon_color: &'static str,
) -> ShapeDef {
    let mut style = outline(Some(WHITE), BLACK, None);
    style.rim = Some(rim);
    ShapeDef {
        key,
        name_key,
        family: Family::Forum,
        text_family: Some(TextFamily::ForumTitle),
        in_palette: true,
        legacy: false,
        role: PEER,
        primitive: Primitive::RoundedRect { radius: BAR_RADIUS },
        layer: 30,
        legacy_layer: 30,
        default_size: Size { w: 143.0, h: 226.0 },
        style,
        icon: Some(IconSpec {
            key: icon,
            size: 40.0,
            gap: GAP,
            anchor: IconAnchor::BottomCenter,
            color: icon_color,
        }),
        text: Some(label(
            insets(4.0, 4.0, 40.0 + 2.0 * GAP + DISC_PADDING, 4.0),
            TextAlign::Center,
            BLACK,
            4.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Forum),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    }
}

/// A horizontal Crew bar (Value Stream, Governance, Platform): label at the top left, pictogram at
/// the right end.
const fn bar(
    key: &'static str,
    name_key: &'static str,
    icon: &'static str,
    layer: u8,
    fill: &'static str,
) -> ShapeDef {
    const ICON: f64 = 28.0;
    ShapeDef {
        key,
        name_key,
        family: Family::Crew,
        text_family: Some(TextFamily::CrewTitle),
        in_palette: true,
        legacy: false,
        role: PEER,
        primitive: Primitive::RoundedRect { radius: BAR_RADIUS },
        layer,
        legacy_layer: layer,
        default_size: Size { w: 452.0, h: 44.0 },
        style: outline(Some(fill), BLACK, None),
        icon: Some(IconSpec {
            key: icon,
            size: ICON,
            gap: GAP,
            anchor: IconAnchor::RightCenter,
            color: BLACK,
        }),
        text: Some(label(
            insets(2.0, ICON + 2.0 * GAP + DISC_PADDING, 2.0, 4.0),
            TextAlign::Left,
            BLACK,
            4.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Crew),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    }
}

/// A vertical Crew bar (Facilitation, Experience, Partnership): label at the top, pictogram at the
/// bottom center. The bar is 56 wide, so the label has almost all of it.
const fn vertical(
    key: &'static str,
    name_key: &'static str,
    icon: &'static str,
    fill: &'static str,
    label_color: &'static str,
) -> ShapeDef {
    const ICON: f64 = 32.0;
    ShapeDef {
        key,
        name_key,
        family: Family::Crew,
        text_family: Some(TextFamily::CrewTitle),
        in_palette: true,
        legacy: false,
        role: PEER,
        primitive: Primitive::RoundedRect { radius: BAR_RADIUS },
        layer: 70,
        legacy_layer: 70,
        default_size: Size { w: 56.0, h: 266.0 },
        style: outline(Some(fill), BLACK, None),
        icon: Some(IconSpec {
            key: icon,
            size: ICON,
            gap: GAP,
            anchor: IconAnchor::BottomCenter,
            color: BLACK,
        }),
        text: Some(label(
            insets(4.0, 0.0, ICON + 2.0 * GAP + DISC_PADDING, 0.0),
            TextAlign::Center,
            label_color,
            2.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Crew),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    }
}

/// A Turf: a grey band with square corners, the label at the top and the pictogram at the bottom
/// center (V5, L8 in `docs/business_needs/unfix/02-lire-le-schema.md`). The four types of
/// `docs/business_needs/unfix/05-base-turf-gouvernance.md` differ only by their pictogram (palette-reorg, design D4);
/// the old `turf` kind keeps its fence so that a file written before them still opens.
const fn turf(
    key: &'static str,
    name_key: &'static str,
    icon: &'static str,
    in_palette: bool,
    legacy: bool,
    icon_color: &'static str,
) -> ShapeDef {
    ShapeDef {
        key,
        name_key,
        family: Family::Turf,
        text_family: Some(TextFamily::BaseTitle),
        in_palette,
        legacy,
        role: CONTAINER,
        primitive: Primitive::Rect,
        layer: 40,
        legacy_layer: 40,
        default_size: Size { w: 393.0, h: 112.0 },
        style: outline(Some("#d9d9d9"), "#bfbfbf", None),
        icon: Some(IconSpec {
            key: icon,
            size: 36.0,
            gap: GAP,
            anchor: IconAnchor::BottomCenter,
            color: icon_color,
        }),
        text: Some(label(
            insets(4.0, 4.0, 36.0 + 2.0 * GAP + DISC_PADDING, 4.0),
            TextAlign::Center,
            BLACK,
            4.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Turf),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    }
}

/// A person: a smiley on a disc, a member of a Base like a Crew, in front of the Crews. The size
/// and the ring are editor choices (`docs/business_needs/unfix/` only says "double contour", P2); there is no
/// `resize` part, so the size is for good. 20 by 20, the name at font 8 (smaller-avatars, issue
/// #32); the name is plain text on one line under the disc (avatar-smileys, design D1 and D4).
/// The four kinds differ only by the face and the role they start from (palette-reorg, design D7).
/// The stars and badges share its rank (L8).
const fn avatar(
    key: &'static str,
    name_key: &'static str,
    default_face: &'static str,
    default_lead: bool,
) -> ShapeDef {
    ShapeDef {
        key,
        name_key,
        family: Family::Person,
        text_family: Some(TextFamily::AvatarName),
        in_palette: true,
        legacy: false,
        role: CONTAINED,
        primitive: Primitive::Ellipse,
        layer: 80,
        legacy_layer: 80,
        default_size: Size { w: 20.0, h: 20.0 },
        // The disc has no outline of its own; the stroke width is the one of the selection outline.
        // It draws no surface of its own, so a fill given by hand stays kept and undrawn
        // (postit-colors, design D2).
        style: Style {
            fill: Some(WHITE),
            fill_source: FillSource::Kind,
            stroke: "none",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: Some(TextSpec {
            min_font: 8.0,
            max_font: 8.0,
            padding: 0.0,
            line_height: 1.3,
            area: insets(0.0, 0.0, 0.0, 0.0),
            align: TextAlign::Center,
            color: BLACK,
            grow: false,
            opens_on_create: false,
            placement: AVATAR_NAME_PLACEMENT,
            plain: true,
            auto_font: None,
            vertical_align: None,
            area_share: None,
            short_toolbar: false,
        }),
        resize: None,
        avatar: Some(AvatarSpec {
            default_face,
            default_lead,
            member_fill: "#ffffff",
            lead_fill: "#d8d8d8",
            ring_color: BLACK,
            ring_width: 1.0,
            ring_inset: 2.0,
            face_share: 0.7,
        }),
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: false,
        frame: None,
        image: None,
    }
}

/// An avatar kind kept for the files written before it was replaced in the palette: the same row
/// as a live avatar, with no tile (`robot-avatars`, design D3).
const fn legacy_avatar(
    key: &'static str,
    name_key: &'static str,
    default_face: &'static str,
) -> ShapeDef {
    let live = avatar(key, name_key, default_face, false);
    ShapeDef {
        in_palette: false,
        legacy: true,
        ..live
    }
}

/// An Investment Horizon star: an 8-point star filled with the colour of its horizon, outlined in
/// black, with its letter in white (A1, `docs/business_needs/unfix/02-lire-le-schema.md`). The size, the minimum and
/// the rank are editor choices where the norm is silent (investment-stars, design D1 and D8). The
/// four kinds differ by the name, the letter and the fill alone; only the first has a tile.
const fn star(
    key: &'static str,
    name_key: &'static str,
    letter: &'static str,
    fill: &'static str,
    in_palette: bool,
) -> ShapeDef {
    ShapeDef {
        key,
        name_key,
        family: Family::Annotation,
        text_family: None,
        in_palette,
        legacy: false,
        role: ANNOTATION,
        primitive: Primitive::Star8,
        layer: 80,
        legacy_layer: 80,
        default_size: Size { w: 28.0, h: 28.0 },
        // It draws its own fill and outline, and casts the shadow of every element.
        style: Style {
            fill: Some(fill),
            fill_source: FillSource::Kind,
            stroke: BLACK,
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: None,
        resize: Some(ResizeSpec {
            min_w: 16.0,
            min_h: 16.0,
            keep_ratio: Some(1.0),
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: Some(letter),
        numbered: false,
        legend_heading: Some(LegendHeading::Star),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: false,
        frame: None,
        image: None,
    }
}

/// A Teaming Option stamp: a white circle with black dots and an arrow on each side, drawn from the
/// two axes of the cards 111 to 114 (teaming-options, design D1 and D2). It has the role of a star:
/// contained, contains nothing, hit on its box, left out of the footprint, with no text and no
/// rotation; it casts the shadow of every element. The box keeps two to one and stops at 32 by 16 (design D3). Only the Steady
/// Team has a tile.
const fn team(
    key: &'static str,
    name_key: &'static str,
    dashed: bool,
    long_arrows: bool,
    in_palette: bool,
) -> ShapeDef {
    ShapeDef {
        key,
        name_key,
        family: Family::Teaming,
        text_family: None,
        in_palette,
        legacy: false,
        role: ANNOTATION,
        primitive: Primitive::Team {
            dashed,
            long_arrows,
        },
        layer: 80,
        legacy_layer: 80,
        default_size: Size { w: 56.0, h: 28.0 },
        // The circle is white so that the dots stay readable on any Crew (design D2); the dash of
        // a dashed circle is drawn by the page from the box, so the row has none.
        style: Style {
            fill: Some(WHITE),
            fill_source: FillSource::Kind,
            stroke: BLACK,
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: None,
        resize: Some(ResizeSpec {
            min_w: 32.0,
            min_h: 16.0,
            keep_ratio: Some(2.0),
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Team),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: false,
        frame: None,
        image: None,
    }
}

/// The lifecycle badge: a dark disc with a number and, for the first ten stages, a small round
/// icon (A3 to A5, `docs/business_needs/unfix/02-lire-le-schema.md`). Contained, contains nothing, hit on its box, left
/// out of the footprint, square like a star, with no text and no rotation (it casts the shadow). The colour
/// and the icon come from the stage table and the number of the shape, so the row has no fill.
/// The size and the minimum are the star's (lifecycle-badges, design D1 and D9).
const LIFECYCLE_BADGE: ShapeDef = ShapeDef {
    key: "lifecycleBadge",
    name_key: "kind.lifecycleBadge",
    family: Family::Annotation,
    text_family: None,
    in_palette: true,
    legacy: false,
    role: ANNOTATION,
    primitive: Primitive::Badge,
    layer: 80,
    legacy_layer: 80,
    default_size: Size { w: 28.0, h: 28.0 },
    style: Style {
        fill: None,
        fill_source: FillSource::Kind,
        stroke: BLACK,
        stroke_width: 0.0,
        dash: None,
        linecap: None,
        rim: None,
        shadow: true,
    },
    icon: None,
    text: None,
    resize: Some(ResizeSpec {
        min_w: 16.0,
        min_h: 16.0,
        keep_ratio: Some(1.0),
        keep_own_ratio: false,
        corners_only: false,
    }),
    avatar: None,
    marker: None,
    rotatable: false,
    letter: None,
    numbered: true,
    legend_heading: Some(LegendHeading::Stage),
    layout: None,
    unique: false,
    draw: None,
    tile_icon: None,
    connectable: false,
    frame: None,
    image: None,
};

/// The layer rank shared by every free kind (`stacking-order`, design D1): above every unFIX rank.
pub const FREE_LAYER: u8 = 100;

/// A free shape of the Shapes group (shapes-core, design D1 to D4 and D7). Not an unFIX symbol:
/// `docs/business_needs/unfix/` defines none of them, so the look, the sizes and the minimum are editor choices. Black
/// outline 3 wide (document units) on white, solid, the shadow of every element, turned like a Post-it, contained
/// like an image (`ANNOTATION`: contained, contains nothing, no footprint), in the free stack.
/// The label is centred and black, 8 to 16, middle by default, in the rectangle inscribed in the
/// figure given as shares of the box.
const fn free_shape(
    key: &'static str,
    name_key: &'static str,
    primitive: Primitive,
    default_size: Size,
    draw: DrawSpec,
    area_share: Option<Insets>,
    tile_icon: &'static str,
) -> ShapeDef {
    ShapeDef {
        key,
        name_key,
        family: Family::Shape,
        text_family: Some(TextFamily::ShapeLabel),
        in_palette: true,
        legacy: false,
        role: ANNOTATION,
        primitive,
        layer: FREE_LAYER,
        // No document written before the free stack holds a free shape.
        legacy_layer: 100,
        default_size,
        style: Style {
            fill: Some("#ffffff"),
            fill_source: FillSource::ShapeOrKind,
            stroke: "#000000",
            // The medium thickness, in document units (shape-style, design D6).
            stroke_width: 3.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: Some(TextSpec {
            min_font: 8.0,
            max_font: 16.0,
            padding: 4.0,
            line_height: 1.3,
            area: insets(0.0, 0.0, 0.0, 0.0),
            align: TextAlign::Center,
            color: "#000000",
            grow: false,
            opens_on_create: false,
            placement: TextPlacement::Inside,
            plain: false,
            auto_font: None,
            vertical_align: Some(VerticalAlign::Middle),
            area_share,
            short_toolbar: false,
        }),
        resize: Some(ResizeSpec {
            min_w: 20.0,
            min_h: 20.0,
            keep_ratio: None,
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: true,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: Some(draw),
        tile_icon: Some(tile_icon),
        connectable: true,
        frame: None,
        image: None,
    }
}

/// The share of each side of the box of an oval that lies outside the rectangle inscribed in the
/// ellipse with its proportion, `(1 - 1/sqrt 2) / 2`, rounded (shapes-core, design D7).
const OVAL_SHARE: f64 = 0.1464;

/// Every kind the board knows, in layer order, back to front. The palette follows this order.
pub const DEFINITIONS: &[ShapeDef] = &[
    // The frame (frames, design D1): a marker of a slide, not an element of the diagram and
    // outside the unFIX norm (a presentation aid). Behind every other kind (rank 10), never
    // contained and containing nothing, no footprint, no shadow, no turn, not connectable, no
    // legend heading. Hit on a band of its line and on its name; its ratio is the frame ratio of
    // the document; resized by its four corners only; drawn in no export. The size is the one of
    // a 16:9 slide; the height follows the ratio of the document.
    ShapeDef {
        key: "frame",
        name_key: "kind.frame",
        family: Family::Frame,
        text_family: Some(TextFamily::FrameName),
        in_palette: true,
        legacy: false,
        role: FRAME,
        primitive: Primitive::Rect,
        layer: 10,
        // No document written before the free stack holds a frame.
        legacy_layer: 10,
        default_size: Size {
            w: 1280.0,
            h: 720.0,
        },
        style: Style {
            fill: None,
            fill_source: FillSource::Kind,
            stroke: "#2f80ed",
            stroke_width: 1.0,
            dash: Some("6 4"),
            linecap: None,
            rim: None,
            shadow: false,
        },
        icon: None,
        text: None,
        resize: Some(ResizeSpec {
            min_w: 160.0,
            min_h: 90.0,
            keep_ratio: None,
            keep_own_ratio: false,
            corners_only: true,
        }),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        image: None,
        connectable: false,
        frame: Some(FrameSpec {
            default_height: 720.0,
            min_width: 160.0,
            band: 6.0,
        }),
    },
    // The four Bases differ only by the pattern of their outline. `base` is the Fully Integrated
    // Base; the dash patterns are placeholders to look at on screen, only their order matters.
    // One tile only, the Strongly Aligned type: the three others are reached from the Base toolbar
    // (palette-reorg, design D3).
    base("base", "kind.base", None, None, false),
    base(
        "baseStronglyAligned",
        "kind.baseStronglyAligned",
        Some("14 8"),
        None,
        true,
    ),
    base(
        "baseLooselyAligned",
        "kind.baseLooselyAligned",
        Some("6 5"),
        None,
        false,
    ),
    base(
        "baseFullySegregated",
        "kind.baseFullySegregated",
        Some("0.1 5"),
        Some("round"),
        false,
    ),
    // The four rims of the kit, then the six that the kit does not draw (a pastel of the color of
    // the card frame, evidence level I: to confirm by the owner).
    forum(
        "forumBusinessModel",
        "kind.forumBusinessModel",
        "forum-business-model",
        "#bbfdf6",
        "#2a9a8e",
    ),
    forum(
        "forumChannel",
        "kind.forumChannel",
        "forum-channel",
        "#fdbbbb",
        "#a64a4a",
    ),
    forum(
        "forumCustomerJourney",
        "kind.forumCustomerJourney",
        "forum-customer-journey",
        "#d5c8fd",
        "#6a56b0",
    ),
    forum(
        "forumFunctional",
        "kind.forumFunctional",
        "forum-functional",
        "#fdedbb",
        "#9a7b1f",
    ),
    forum(
        "forumMarket",
        "kind.forumMarket",
        "forum-market",
        "#bbe4fd",
        "#2f7aa6",
    ),
    forum(
        "forumOrganizational",
        "kind.forumOrganizational",
        "forum-organizational",
        "#e8bbfd",
        "#8b45a8",
    ),
    forum(
        "forumProduct",
        "kind.forumProduct",
        "forum-product",
        "#fdd5bb",
        "#a8642d",
    ),
    forum(
        "forumRegional",
        "kind.forumRegional",
        "forum-regional",
        "#c3fdbb",
        "#3f8f33",
    ),
    forum(
        "forumSeasonal",
        "kind.forumSeasonal",
        "forum-seasonal",
        "#e7fdbb",
        "#7a9a2a",
    ),
    forum(
        "forumTechnological",
        "kind.forumTechnological",
        "forum-technological",
        "#fdbbec",
        "#a63f86",
    ),
    // The old Turf kind: the grey band with the fence, kept as a row so that a file written before
    // the four types still opens. It is legacy: no tile and no type button, and choosing a type
    // converts it (palette-reorg, design D4 and D10).
    turf("turf", "kind.turf", "turf", false, true, "#595959"),
    // The four Turf types of `docs/business_needs/unfix/05-base-turf-gouvernance.md` ("Les 4 types de Turf", cards 209
    // to 212), in the order of the Turf toolbar. Only the first, the Team of Teams, has a tile.
    turf(
        "turfTeamOfTeams",
        "kind.turfTeamOfTeams",
        "turf-team-of-teams",
        true,
        false,
        BLACK,
    ),
    turf(
        "turfHouse",
        "kind.turfHouse",
        "turf-house",
        false,
        false,
        BLACK,
    ),
    turf(
        "turfProductArea",
        "kind.turfProductArea",
        "turf-product-area",
        false,
        false,
        BLACK,
    ),
    turf(
        "turfBusinessUnit",
        "kind.turfBusinessUnit",
        "turf-business-unit",
        false,
        false,
        BLACK,
    ),
    // `crewBar` is the Value Stream Crew: the key is kept to avoid churn (design D2).
    bar(
        "crewBar",
        "kind.crewBar",
        "crew-value-stream",
        50,
        "#fad45a",
    ),
    bar(
        "crewGovernance",
        "kind.crewGovernance",
        "crew-governance",
        60,
        "#5abdfa",
    ),
    bar(
        "crewPlatform",
        "kind.crewPlatform",
        "crew-platform",
        60,
        "#5afa84",
    ),
    vertical(
        "crewFacilitation",
        "kind.crewFacilitation",
        "crew-facilitation",
        "#715afa",
        WHITE,
    ),
    vertical(
        "crewExperience",
        "kind.crewExperience",
        "crew-experience",
        "#fa5ad0",
        BLACK,
    ),
    vertical(
        "crewPartnership",
        "kind.crewPartnership",
        "crew-partnership",
        "#e7fa5a",
        BLACK,
    ),
    ShapeDef {
        key: "crewCapability",
        name_key: "kind.crewCapability",
        family: Family::Crew,
        text_family: Some(TextFamily::CrewTitle),
        in_palette: true,
        legacy: false,
        role: PEER,
        primitive: Primitive::RoundedRect {
            radius: BLOCK_RADIUS,
        },
        layer: 70,
        legacy_layer: 70,
        default_size: Size { w: 136.0, h: 128.0 },
        style: outline(Some("#fa5a5a"), BLACK, None),
        icon: Some(IconSpec {
            key: "crew-capability",
            size: 40.0,
            gap: GAP,
            anchor: IconAnchor::BottomCenter,
            color: BLACK,
        }),
        text: Some(label(
            insets(4.0, 4.0, 40.0 + 2.0 * GAP + DISC_PADDING, 4.0),
            TextAlign::Center,
            WHITE,
            4.0,
        )),
        resize: Some(MIN_SIZE),
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: Some(LegendHeading::Crew),
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    },
    // A person: a face on a disc, a member of a Base like a Crew, in front of the Crews. The four
    // kinds of `palette-reorg` (design D7) differ only by the face and the role they start from;
    // the first keeps the key `avatar`, so an old file opens as the first Member. The third is the
    // Robot avatar (`robot-avatars`, design D3).
    avatar("avatar", "kind.avatar", "grinning-face", false),
    avatar(
        "avatarSlightlySmiling",
        "kind.avatarSlightlySmiling",
        "slightly-smiling-face",
        false,
    ),
    avatar("avatarRobot", "kind.avatarRobot", "robot-01", false),
    avatar(
        "avatarLead",
        "kind.avatarLead",
        "smiling-face-with-smiling-eyes",
        true,
    ),
    // The old third avatar tile, the Smiling avatar: kept as a row so that a file written before
    // the Robot avatar still opens, as the old `turf` row is. It is legacy: no tile
    // (`robot-avatars`, design D3).
    legacy_avatar("avatarSmiling", "kind.avatarSmiling", "smiling-face"),
    // The four Investment Horizon stars, from horizon 0 to horizon 3 (A1): the letters are those of
    // the current cards, fixed whatever the language. They share the rank of the avatars (L8).
    star(
        "starMaintenance",
        "kind.starMaintenance",
        "M",
        "#c20606",
        true,
    ),
    star(
        "starImprovement",
        "kind.starImprovement",
        "I",
        "#c29506",
        false,
    ),
    star("starExtension", "kind.starExtension", "E", "#1cc206", false),
    star(
        "starDisruption",
        "kind.starDisruption",
        "D",
        "#0633c2",
        false,
    ),
    // The lifecycle badge, after the stars in the Annotations group (A3 to A5).
    LIFECYCLE_BADGE,
    // The four Teaming Options (cards 111 to 114), after the badge: Steady (plain, long), Dynamic
    // (dashed, long), Mission (plain, short), Liquid (dashed, short).
    team("teamSteady", "kind.teamSteady", false, true, true),
    team("teamDynamic", "kind.teamDynamic", true, true, false),
    team("teamMission", "kind.teamMission", false, false, false),
    team("teamLiquid", "kind.teamLiquid", true, false, false),
    // The image (image-import, design D1): a picture of the user stored as an asset. Not an unFIX
    // symbol, so its numbers are editor choices. Contained, contains nothing, hit on its box, left
    // out of the footprint of a Base, with no text and no pictogram; it casts the shadow of every
    // element, the shadow of its picture, and it turns like a Post-it about its centre
    // (image-shadow-rotation, design D4). It is a free element: the rank of the free stack puts it above every unFIX element, and its place
    // among the free elements is the user's (stacking-order, design D1; it was 90 before). Hidden
    // from the palette: the Import image button and a drop create it. Its box keeps the ratio of
    // its picture and stops at 24 on the shorter side.
    ShapeDef {
        key: "image",
        name_key: "kind.image",
        family: Family::Note,
        text_family: None,
        in_palette: false,
        legacy: false,
        role: ANNOTATION,
        primitive: Primitive::Rect,
        layer: FREE_LAYER,
        legacy_layer: 90,
        default_size: Size { w: 200.0, h: 200.0 },
        style: Style {
            fill: None,
            fill_source: FillSource::Kind,
            stroke: "none",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: None,
        resize: Some(ResizeSpec {
            min_w: 24.0,
            min_h: 24.0,
            keep_ratio: None,
            keep_own_ratio: true,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: true,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: Some(ImageSpec {
            max_side: 400.0,
            cascade: 24.0,
            strip: 0.0,
            stack: false,
            grid: None,
        }),
    },
    // The card (unfix-cards, design D2): a copy of the image row that shows one of the official
    // cards. Its picture is 200 by 200 and a banner strip of 7 % of the picture is drawn under it
    // by the application, so its box is 200 by 214 and keeps that ratio (a fixed ratio, which the
    // cards, all square, allow). Placed one at a time with a stack that skips the places taken and
    // a deck at a time in a grid of four columns. Same layer, role, text, shadow and rotation as
    // the image; hidden from the palette (the Cards button opens the dialog that creates it).
    ShapeDef {
        key: "card",
        name_key: "kind.card",
        family: Family::Note,
        text_family: None,
        in_palette: false,
        legacy: false,
        role: ANNOTATION,
        primitive: Primitive::Rect,
        layer: FREE_LAYER,
        legacy_layer: 90,
        default_size: Size { w: 200.0, h: 214.0 },
        style: Style {
            fill: None,
            fill_source: FillSource::Kind,
            stroke: "none",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: None,
        resize: Some(ResizeSpec {
            min_w: 24.0,
            min_h: 25.68,
            keep_ratio: Some(200.0 / 214.0),
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: true,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: Some(ImageSpec {
            max_side: 200.0,
            cascade: 24.0,
            strip: 0.07,
            stack: true,
            grid: Some(GridSpec {
                columns: 4,
                gap: 24.0,
            }),
        }),
    },
    // Not an unFIX symbol: `docs/business_needs/unfix/` defines no post-it, so the colors are a placeholder of the
    // editor (rich-post-it, design D1). It is a free element, in front of every unFIX shape, and
    // the rank 90 stays free for a layer that the norm would put in front of the avatars (L8).
    ShapeDef {
        key: "postIt",
        name_key: "kind.postIt",
        family: Family::Note,
        text_family: Some(TextFamily::PostIt),
        in_palette: true,
        legacy: false,
        role: FREE,
        primitive: Primitive::Rect,
        layer: FREE_LAYER,
        legacy_layer: 100,
        default_size: Size { w: 200.0, h: 200.0 },
        // The kind gives the default colour and the border of that colour; a fill held by the
        // shape replaces both, so that two Post-its may carry different colours (postit-colors,
        // design D2).
        style: Style {
            fill: Some("#fff3a0"),
            fill_source: FillSource::ShapeOrKind,
            stroke: "#d9c24a",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: Some(TextSpec {
            min_font: 8.0,
            max_font: 72.0,
            padding: 12.0,
            line_height: 1.3,
            area: insets(0.0, 0.0, 0.0, 0.0),
            align: TextAlign::Left,
            color: "#1f1f1f",
            grow: true,
            opens_on_create: true,
            placement: TextPlacement::Inside,
            plain: false,
            auto_font: None,
            vertical_align: None,
            area_share: None,
            short_toolbar: false,
        }),
        resize: Some(ResizeSpec {
            min_w: 60.0,
            min_h: 60.0,
            keep_ratio: None,
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: true,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    },
    // The legend (legend, design D1): a free shape of automatic size that lists the symbols of the
    // document. Not an unFIX symbol: the norm gives no legend, so its look and its numbers are
    // editor choices (design D12). A free element like the Post-it, in the Note family, hidden from the
    // palette (a button of the Notes group inserts it), with no text, no pictogram, no resize and no
    // rotation; it casts the shadow of every element under its card.
    ShapeDef {
        key: "legend",
        name_key: "kind.legend",
        family: Family::Note,
        text_family: Some(TextFamily::Legend),
        in_palette: false,
        legacy: false,
        role: FREE,
        primitive: Primitive::Rect,
        layer: FREE_LAYER,
        legacy_layer: 100,
        default_size: Size { w: 300.0, h: 84.0 },
        style: Style {
            fill: Some(WHITE),
            fill_source: FillSource::Kind,
            stroke: "#bfbfbf",
            stroke_width: 1.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: None,
        resize: None,
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: Some(LegendLayout {
            width: 300.0,
            padding: 12.0,
            header: 32.0,
            row: 28.0,
            cell: 24.0,
        }),
        unique: true,
        draw: None,
        tile_icon: None,
        connectable: false,
        frame: None,
        image: None,
    },
    // The free text (free-text, design D1): text alone, with no fill and no outline, a free
    // element like the Post-it (stacking-order, design D1; its rank was 110 before). It is not an
    // unFIX symbol either, so its colors are a placeholder of the editor. Its `auto_font` is the
    // second layout: at 16 the height follows the wrapped text (one line is 20.8); once the user
    // drags its height it is fitted like a Post-it, and the flag on the shape records it.
    ShapeDef {
        key: "text",
        name_key: "kind.text",
        family: Family::Note,
        text_family: Some(TextFamily::FreeText),
        in_palette: true,
        legacy: false,
        role: CONTAINED,
        primitive: Primitive::Rect,
        layer: FREE_LAYER,
        legacy_layer: 110,
        default_size: Size { w: 200.0, h: 20.8 },
        // No surface: the stroke width is the one of the selection outline. Its glyphs cast the
        // shadow of every element: the text is its letters alone. A fill given by hand is kept and never
        // drawn (postit-colors, design D2).
        style: Style {
            fill: None,
            fill_source: FillSource::Kind,
            stroke: "none",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: true,
        },
        icon: None,
        text: Some(TextSpec {
            min_font: 8.0,
            max_font: 72.0,
            padding: 0.0,
            line_height: 1.3,
            area: insets(0.0, 0.0, 0.0, 0.0),
            align: TextAlign::Left,
            color: "#1f1f1f",
            grow: true,
            opens_on_create: true,
            placement: TextPlacement::Inside,
            plain: false,
            auto_font: Some(16.0),
            vertical_align: None,
            area_share: None,
            short_toolbar: false,
        }),
        resize: Some(ResizeSpec {
            min_w: 40.0,
            min_h: 20.8,
            keep_ratio: None,
            keep_own_ratio: false,
            corners_only: false,
        }),
        avatar: None,
        marker: None,
        rotatable: true,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        connectable: true,
        frame: None,
        image: None,
    },
    // The four free shapes (shapes-core, design D1): editor choices, not unFIX symbols. Shift
    // forces a square box on the oval, the rectangle and the diamond, and an equilateral triangle.
    free_shape(
        "shapeOval",
        "kind.shapeOval",
        Primitive::Ellipse,
        Size { w: 160.0, h: 100.0 },
        DrawSpec {
            ratio: 1.0,
            corner_radius: false,
            radius: 0.0,
        },
        Some(insets(OVAL_SHARE, OVAL_SHARE, OVAL_SHARE, OVAL_SHARE)),
        "shape-oval",
    ),
    free_shape(
        "shapeRect",
        "kind.shapeRect",
        Primitive::Rect,
        Size { w: 160.0, h: 100.0 },
        DrawSpec {
            ratio: 1.0,
            corner_radius: true,
            radius: 4.0,
        },
        None,
        "shape-rect",
    ),
    free_shape(
        "shapeDiamond",
        "kind.shapeDiamond",
        Primitive::Diamond,
        Size { w: 140.0, h: 100.0 },
        DrawSpec {
            ratio: 1.0,
            corner_radius: false,
            radius: 0.0,
        },
        Some(insets(0.25, 0.25, 0.25, 0.25)),
        "shape-diamond",
    ),
    // 104 high: an equilateral triangle of side 120 is 103.92 high, a whole number reads better.
    free_shape(
        "shapeTriangle",
        "kind.shapeTriangle",
        Primitive::Triangle,
        Size { w: 120.0, h: 104.0 },
        DrawSpec {
            // Width over height of an equilateral triangle, 2 / sqrt 3 (no const sqrt in Rust).
            ratio: 1.154_700_538_379_251_5,
            corner_radius: false,
            radius: 0.0,
        },
        Some(insets(0.5, 0.25, 0.0, 0.25)),
        "shape-triangle",
    ),
    // The flowchart symbols reuse the free stack and its editing capabilities.
    {
        let mut start = free_shape(
            "shapeStart",
            "kind.shapeStart",
            Primitive::RingWithDisc {
                inner_ratio: 5.0 / 8.0,
            },
            Size { w: 64.0, h: 64.0 },
            DrawSpec {
                ratio: 1.0,
                corner_radius: false,
                radius: 0.0,
            },
            None,
            "shape-start",
        );
        start.style.fill = Some("#000000");
        if let Some(text) = &mut start.text {
            text.placement = AVATAR_NAME_PLACEMENT;
            // The one-line field below the circle is exactly one line of the largest size high: a
            // padding would make the fit shrink an ordinary label to 9 instead of the size of the
            // other free shapes.
            text.padding = 0.0;
            text.vertical_align = None;
        }
        if let Some(resize) = &mut start.resize {
            resize.keep_ratio = Some(1.0);
        }
        start
    },
    free_shape(
        "shapeSubprocess",
        "kind.shapeSubprocess",
        Primitive::InsetRect { inset: 5.0 },
        Size { w: 160.0, h: 100.0 },
        DrawSpec {
            ratio: 1.0,
            corner_radius: true,
            radius: 4.0,
        },
        None,
        "shape-subprocess",
    ),
    // The connector (connectors-model, design D1): a line between two ends, each free or attached
    // at an anchor of a connectable shape. Not an unFIX symbol: the norm draws no arrows and no
    // connectors, relations being read from position and overlap (V9,
    // `docs/business_needs/unfix/02-lire-le-schema.md`); connectors are a free annotation layer outside the norm,
    // chosen by the owner (issue #143), with no warning. A free element of the free stack, never
    // contained, hit on its line, with no shadow, no turn, no resize and no legend heading;
    // hidden from the palette (a later change adds the gesture that draws one). Its box is the box
    // of its route, so the row holds no size. Black, 2 document units wide, solid. It carries one
    // text, its label (connector-label, design D2): a fixed font of 14 with the line height 1.3,
    // centred, black, on its line with the maximum width 200, the short toolbar of a label, no
    // vertical alignment.
    ShapeDef {
        key: "connector",
        name_key: "kind.connector",
        family: Family::Connector,
        text_family: Some(TextFamily::ConnectorLabel),
        in_palette: false,
        legacy: false,
        role: LINE,
        primitive: Primitive::Connector,
        layer: FREE_LAYER,
        // No document written before the free stack holds a connector.
        legacy_layer: 100,
        default_size: Size { w: 0.0, h: 0.0 },
        style: Style {
            fill: None,
            fill_source: FillSource::Kind,
            stroke: "#000000",
            stroke_width: 2.0,
            dash: None,
            linecap: None,
            rim: None,
            shadow: false,
        },
        icon: None,
        text: Some(TextSpec {
            min_font: 14.0,
            max_font: 14.0,
            padding: 0.0,
            line_height: 1.3,
            area: insets(0.0, 0.0, 0.0, 0.0),
            align: TextAlign::Center,
            color: "#000000",
            grow: false,
            opens_on_create: false,
            placement: TextPlacement::OnLine { max_width: 200.0 },
            plain: false,
            auto_font: None,
            vertical_align: None,
            area_share: None,
            short_toolbar: true,
        }),
        resize: None,
        avatar: None,
        marker: None,
        rotatable: false,
        letter: None,
        numbered: false,
        legend_heading: None,
        layout: None,
        unique: false,
        draw: None,
        tile_icon: None,
        image: None,
        connectable: false,
        frame: None,
    },
];

/// The whole table as one value, for the page to load once at start.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Definitions {
    pub kinds: Vec<ShapeDef>,
    /// The ten lifecycle stages of the badges (colour and icon by number).
    pub stages: Vec<Stage>,
}

impl Definitions {
    pub fn all() -> Self {
        Self {
            kinds: DEFINITIONS.to_vec(),
            stages: STAGES.to_vec(),
        }
    }
}

/// The definition of a kind, or `None` for a key that is not defined (a data error).
pub fn definition(kind: &KindId) -> Option<&'static ShapeDef> {
    DEFINITIONS.iter().find(|d| d.key == kind.as_str())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn get(key: &str) -> &'static ShapeDef {
        definition(&KindId::new(key)).expect(key)
    }

    /// The palette groups of the page, in their order, as the kinds the tests name them by.
    const KEYS: [&str; 53] = [
        "frame",
        "base",
        "baseStronglyAligned",
        "baseLooselyAligned",
        "baseFullySegregated",
        "forumBusinessModel",
        "forumChannel",
        "forumCustomerJourney",
        "forumFunctional",
        "forumMarket",
        "forumOrganizational",
        "forumProduct",
        "forumRegional",
        "forumSeasonal",
        "forumTechnological",
        "turf",
        "turfTeamOfTeams",
        "turfHouse",
        "turfProductArea",
        "turfBusinessUnit",
        "crewBar",
        "crewGovernance",
        "crewPlatform",
        "crewFacilitation",
        "crewExperience",
        "crewPartnership",
        "crewCapability",
        "avatar",
        "avatarSlightlySmiling",
        "avatarRobot",
        "avatarLead",
        "avatarSmiling",
        "starMaintenance",
        "starImprovement",
        "starExtension",
        "starDisruption",
        "lifecycleBadge",
        "teamSteady",
        "teamDynamic",
        "teamMission",
        "teamLiquid",
        "image",
        "card",
        "postIt",
        "legend",
        "text",
        "shapeOval",
        "shapeRect",
        "shapeDiamond",
        "shapeTriangle",
        "shapeStart",
        "shapeSubprocess",
        "connector",
    ];

    /// The six free shapes of the Shapes group, in the order of the palette (spec `shapes`).
    const SHAPES: [&str; 6] = [
        "shapeOval",
        "shapeRect",
        "shapeDiamond",
        "shapeTriangle",
        "shapeStart",
        "shapeSubprocess",
    ];

    /// The four Turf types, in the order of the Turf toolbar (`docs/business_needs/unfix/05-base-turf-gouvernance.md`).
    const TURF_TYPES: [&str; 4] = [
        "turfTeamOfTeams",
        "turfHouse",
        "turfProductArea",
        "turfBusinessUnit",
    ];

    /// The four Investment Horizon stars, from horizon 0 to horizon 3.
    const STARS: [&str; 4] = [
        "starMaintenance",
        "starImprovement",
        "starExtension",
        "starDisruption",
    ];

    /// The four Teaming Options, in the order of the cards 111 to 114.
    const TEAMS: [&str; 4] = ["teamSteady", "teamDynamic", "teamMission", "teamLiquid"];

    /// The four avatar kinds, in the order of the Avatar group.
    const AVATARS: [&str; 4] = [
        "avatar",
        "avatarSlightlySmiling",
        "avatarRobot",
        "avatarLead",
    ];

    #[test]
    fn the_table_holds_53_kinds_and_35_in_the_palette() {
        // Spec `shape-definitions` changed by `flowchart-symbols`: 53 kinds, 35 shown, 18 hidden.
        assert_eq!(DEFINITIONS.len(), 53);
        for (i, a) in DEFINITIONS.iter().enumerate() {
            for b in &DEFINITIONS[i + 1..] {
                assert_ne!(a.key, b.key);
                assert_ne!(a.name_key, b.name_key);
            }
        }
        let visible: Vec<&str> = DEFINITIONS
            .iter()
            .filter(|d| d.in_palette)
            .map(|d| d.key)
            .collect();
        assert_eq!(visible.len(), 35);
        for key in [
            "frame",
            "shapeOval",
            "shapeRect",
            "shapeDiamond",
            "shapeTriangle",
            "shapeStart",
            "shapeSubprocess",
            "baseStronglyAligned",
            "turfTeamOfTeams",
            "avatar",
            "avatarSlightlySmiling",
            "avatarRobot",
            "avatarLead",
            "starMaintenance",
            "lifecycleBadge",
            "teamSteady",
            "postIt",
            "text",
        ] {
            assert!(visible.contains(&key), "{key} is in the palette");
        }
        for key in [
            "avatarSmiling",
            "base",
            "baseLooselyAligned",
            "baseFullySegregated",
            "turf",
            "turfHouse",
            "turfProductArea",
            "turfBusinessUnit",
            "starImprovement",
            "starExtension",
            "starDisruption",
            "teamDynamic",
            "teamMission",
            "teamLiquid",
            "connector",
        ] {
            assert!(!visible.contains(&key), "{key} is hidden");
        }
    }

    #[test]
    fn only_the_maintenance_star_is_in_the_palette() {
        for key in STARS {
            assert_eq!(get(key).in_palette, key == "starMaintenance", "{key}");
        }
    }

    #[test]
    fn the_four_stars_are_rows_of_one_family() {
        // Fill, letter and rank of the four horizons (A1, `docs/business_needs/unfix/02-lire-le-schema.md`).
        for (key, letter, fill) in [
            ("starMaintenance", "M", "#c20606"),
            ("starImprovement", "I", "#c29506"),
            ("starExtension", "E", "#1cc206"),
            ("starDisruption", "D", "#0633c2"),
        ] {
            let d = get(key);
            assert_eq!(d.name_key, format!("kind.{key}"), "{key}");
            assert_eq!(d.family, Family::Annotation, "{key}");
            assert_eq!(d.letter, Some(letter), "{key}");
            assert_eq!(d.style.fill, Some(fill), "{key}");
            assert_eq!(d.style.fill_source, FillSource::Kind, "{key}");
            assert_eq!(d.style.stroke, "#000", "{key}");
            assert!(d.style.shadow, "{key} casts the shadow of every element");
            assert_eq!(d.primitive, Primitive::Star8, "{key}");
            assert_eq!(d.layer, 80, "{key}");
            assert_eq!(d.default_size, Size { w: 28.0, h: 28.0 }, "{key}");
            assert_eq!(
                d.role,
                Role {
                    contains: false,
                    contained: true,
                    hit: HitArea::Surface,
                    peer: false,
                    footprint: false,
                },
                "{key}"
            );
            assert_eq!(
                d.resize,
                Some(ResizeSpec {
                    min_w: 16.0,
                    min_h: 16.0,
                    keep_ratio: Some(1.0),
                    keep_own_ratio: false,
                    corners_only: false
                }),
                "{key}"
            );
            assert_eq!(d.text, None, "{key} carries no text");
            assert_eq!(d.icon, None, "{key}");
            assert_eq!(d.avatar, None, "{key}");
            assert_eq!(d.marker, None, "{key}");
            assert!(!d.rotatable, "{key}");
            assert!(!d.legacy, "{key}");
        }
        // One behaviour: the four rows differ by the name, the letter and the fill alone.
        let first = get("starMaintenance");
        for key in STARS.iter().skip(1) {
            let d = get(key);
            assert_eq!(d.role, first.role, "{key}");
            assert_eq!(d.resize, first.resize, "{key}");
            assert_eq!(d.layer, first.layer, "{key}");
            assert_eq!(d.default_size, first.default_size, "{key}");
        }
        // The letters are four different ones, whatever the language.
        let mut letters: Vec<&str> = STARS.iter().filter_map(|k| get(k).letter).collect();
        letters.sort_unstable();
        letters.dedup();
        assert_eq!(letters.len(), 4);
    }

    #[test]
    fn the_annotations_keep_a_ratio_and_leave_the_footprint() {
        // The four stars and the lifecycle badge keep a square box, the four teaming options a
        // two to one box (investment-stars, lifecycle-badges, teaming-options): no part in the
        // footprint of a Base for any of them.
        for d in DEFINITIONS {
            let annotation = matches!(d.family, Family::Annotation | Family::Teaming);
            let ratio = if d.family == Family::Teaming {
                Some(2.0)
            } else if annotation || d.key == "shapeStart" {
                Some(1.0)
            } else {
                None
            };
            // The card keeps the fixed ratio of its picture and its strip (unfix-cards, design D3).
            let ratio = if d.key == "card" {
                Some(1.0 / 1.07)
            } else {
                ratio
            };
            assert_eq!(d.resize.and_then(|r| r.keep_ratio), ratio, "{}", d.key);
            // The image and the card are left out of the footprint too (image-import, design D1),
            // and so are the free shapes, contained like an image (shapes-core, design D1).
            // The connector takes no part in the footprint either (connectors-model, design D1).
            assert_eq!(
                d.role.footprint,
                !(annotation
                    || d.key == "image"
                    || d.key == "card"
                    || d.family == Family::Shape
                    || d.family == Family::Connector
                    || d.family == Family::Frame),
                "{}",
                d.key
            );
            assert_eq!(
                d.letter.is_some(),
                d.key.starts_with("star"),
                "{} (the letter is the star's)",
                d.key
            );
            assert_eq!(
                d.primitive == Primitive::Star8,
                d.key.starts_with("star"),
                "{}",
                d.key
            );
            assert_eq!(
                d.primitive == Primitive::Badge,
                d.key == "lifecycleBadge",
                "{}",
                d.key
            );
            assert_eq!(
                matches!(d.primitive, Primitive::Team { .. }),
                d.key.starts_with("team"),
                "{}",
                d.key
            );
        }
    }

    #[test]
    fn only_the_steady_team_is_in_the_palette() {
        for key in TEAMS {
            assert_eq!(get(key).in_palette, key == "teamSteady", "{key}");
        }
    }

    #[test]
    fn the_four_teams_are_rows_of_one_family() {
        // The two axes of the cards 111 to 114: the boundary and the length of the arrows.
        for (key, dashed, long_arrows) in [
            ("teamSteady", false, true),
            ("teamDynamic", true, true),
            ("teamMission", false, false),
            ("teamLiquid", true, false),
        ] {
            let d = get(key);
            assert_eq!(d.name_key, format!("kind.{key}"), "{key}");
            assert_eq!(d.family, Family::Teaming, "{key}");
            assert_eq!(
                d.primitive,
                Primitive::Team {
                    dashed,
                    long_arrows
                },
                "{key}"
            );
            assert_eq!(d.layer, 80, "{key}");
            assert_eq!(d.default_size, Size { w: 56.0, h: 28.0 }, "{key}");
            assert_eq!(
                d.role,
                Role {
                    contains: false,
                    contained: true,
                    hit: HitArea::Surface,
                    peer: false,
                    footprint: false,
                },
                "{key}"
            );
            assert_eq!(
                d.resize,
                Some(ResizeSpec {
                    min_w: 32.0,
                    min_h: 16.0,
                    keep_ratio: Some(2.0),
                    keep_own_ratio: false,
                    corners_only: false
                }),
                "{key}"
            );
            assert_eq!(d.style.fill, Some("#fff"), "{key}");
            assert_eq!(d.style.stroke, "#000", "{key}");
            assert!(d.style.shadow, "{key} casts the shadow of every element");
            assert_eq!(d.text, None, "{key} carries no text");
            assert_eq!(d.icon, None, "{key}");
            assert_eq!(d.avatar, None, "{key}");
            assert_eq!(d.marker, None, "{key}");
            assert_eq!(d.letter, None, "{key}");
            assert!(!d.numbered, "{key}");
            assert!(!d.rotatable, "{key}");
            assert!(!d.legacy, "{key}");
        }
        // One behaviour: the four rows differ by the name and the two axes alone.
        let first = get("teamSteady");
        for key in TEAMS.iter().skip(1) {
            let d = get(key);
            assert_eq!(d.role, first.role, "{key}");
            assert_eq!(d.resize, first.resize, "{key}");
            assert_eq!(d.layer, first.layer, "{key}");
            assert_eq!(d.default_size, first.default_size, "{key}");
            assert_eq!(d.style, first.style, "{key}");
        }
        // The four combinations of the two axes are four different primitives.
        let mut axes: Vec<String> = TEAMS
            .iter()
            .map(|k| format!("{:?}", get(k).primitive))
            .collect();
        axes.sort();
        axes.dedup();
        assert_eq!(axes.len(), 4);
    }

    #[test]
    fn the_lifecycle_badge_is_a_row_of_the_annotation_family() {
        let d = get("lifecycleBadge");
        assert_eq!(d.name_key, "kind.lifecycleBadge");
        assert_eq!(d.family, Family::Annotation);
        assert!(d.in_palette);
        assert!(!d.legacy);
        assert_eq!(d.layer, 80);
        assert_eq!(d.default_size, Size { w: 28.0, h: 28.0 });
        assert_eq!(d.primitive, Primitive::Badge);
        assert_eq!(
            d.role,
            Role {
                contains: false,
                contained: true,
                hit: HitArea::Surface,
                peer: false,
                footprint: false,
            }
        );
        assert_eq!(
            d.resize,
            Some(ResizeSpec {
                min_w: 16.0,
                min_h: 16.0,
                keep_ratio: Some(1.0),
                keep_own_ratio: false,
                corners_only: false
            })
        );
        assert_eq!(d.text, None, "a badge carries no text");
        assert_eq!(d.icon, None);
        assert_eq!(d.avatar, None);
        assert_eq!(d.marker, None);
        assert_eq!(d.letter, None);
        assert!(d.style.shadow, "a badge casts the shadow of every element");
        assert!(!d.rotatable);
        assert!(d.numbered);
    }

    #[test]
    fn only_the_badge_is_numbered() {
        for d in DEFINITIONS {
            assert_eq!(d.numbered, d.key == "lifecycleBadge", "{}", d.key);
        }
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › Only the Post-it,
    /// the free text, the image, the card and the free shapes rotate" (the requirement of
    /// `rotation` was "Only a Post-it and a free text rotate"; since `image-shadow-rotation` the
    /// image and the card rotate too).
    #[test]
    fn only_the_post_it_the_free_text_the_image_the_card_and_the_free_shapes_rotate() {
        // The norm carries meaning in orientation (V6, `docs/business_needs/unfix/02-lire-le-schema.md`): a Base, a
        // Turf, a Crew, a Forum and an avatar never turn. The two note kinds of the editor, the
        // image and the card do.
        for d in DEFINITIONS {
            assert_eq!(
                d.rotatable,
                matches!(
                    d.key,
                    "postIt"
                        | "text"
                        | "image"
                        | "card"
                        | "shapeOval"
                        | "shapeRect"
                        | "shapeDiamond"
                        | "shapeTriangle"
                        | "shapeStart"
                        | "shapeSubprocess"
                ),
                "{} rotates or not",
                d.key
            );
        }
        // Since `shapes-core` free shapes turn too, including Start and Subprocess.
        assert_eq!(DEFINITIONS.iter().filter(|d| d.rotatable).count(), 10);
        for key in ["postIt", "text", "image", "card"] {
            assert!(get(key).rotatable, "{key}");
        }
        // The four other Note and Person rows keep it false too.
        for key in [
            "turf",
            "turfTeamOfTeams",
            "crewBar",
            "crewCapability",
            "forumBusinessModel",
            "avatar",
            "avatarSlightlySmiling",
            "avatarSmiling",
            "avatarLead",
        ] {
            assert!(!get(key).rotatable, "{key}");
        }
    }

    #[test]
    fn only_the_old_turf_and_the_old_smiling_avatar_are_legacy_kinds() {
        for d in DEFINITIONS {
            assert_eq!(
                d.legacy,
                d.key == "turf" || d.key == "avatarSmiling",
                "{}",
                d.key
            );
        }
        // A legacy kind is never offered by a control, so it is never in the palette either.
        for d in DEFINITIONS.iter().filter(|d| d.legacy) {
            assert!(!d.in_palette, "{}", d.key);
        }
    }

    #[test]
    fn the_four_turf_types_follow_the_old_turf_in_the_order_of_the_toolbar() {
        let keys: Vec<&str> = DEFINITIONS.iter().map(|d| d.key).collect();
        let old = keys
            .iter()
            .position(|k| *k == "turf")
            .expect("the old turf");
        assert_eq!(
            &keys[old + 1..old + 5],
            TURF_TYPES.as_slice(),
            "Team of Teams, House, Product Area, Business Unit"
        );
        for (index, key) in TURF_TYPES.iter().enumerate() {
            let d = get(key);
            assert_eq!(d.family, Family::Turf, "{key}");
            assert!(!d.legacy, "{key}");
            // Only the first type of the list has a tile.
            assert_eq!(d.in_palette, index == 0, "{key}");
        }
        assert!(!get("turf").in_palette);
        assert!(get("turf").legacy);
    }

    #[test]
    fn the_smiling_avatar_is_kept_as_a_legacy_kind() {
        // The old third avatar of the palette: no tile, but a file written before still opens.
        let d = get("avatarSmiling");
        assert_eq!(d.family, Family::Person);
        assert!(d.legacy);
        assert!(!d.in_palette);
        let spec = d.avatar.expect("an avatar part");
        assert_eq!(spec.default_face, "smiling-face");
        assert!(!spec.default_lead);
        assert_eq!(d.default_size, get("avatar").default_size);
        assert_eq!(d.style, get("avatar").style);
    }

    #[test]
    fn the_four_avatar_kinds_have_their_own_face_and_role() {
        for (key, face, lead) in [
            ("avatar", "grinning-face", false),
            ("avatarSlightlySmiling", "slightly-smiling-face", false),
            ("avatarRobot", "robot-01", false),
            ("avatarLead", "smiling-face-with-smiling-eyes", true),
        ] {
            let d = get(key);
            assert_eq!(d.family, Family::Person, "{key}");
            assert!(d.in_palette, "{key}");
            let spec = d
                .avatar
                .unwrap_or_else(|| panic!("{key} has no avatar part"));
            assert_eq!(spec.default_face, face, "{key}");
            assert_eq!(spec.default_lead, lead, "{key}");
        }
        // The four kinds share every other value: one behaviour, four starting points.
        let first = get("avatar").avatar.expect("avatar");
        for key in AVATARS.iter().skip(1) {
            let spec = get(key).avatar.expect(key);
            assert_eq!(spec.member_fill, first.member_fill, "{key}");
            assert_eq!(spec.lead_fill, first.lead_fill, "{key}");
            assert_eq!(spec.ring_width, first.ring_width, "{key}");
            assert_eq!(spec.ring_inset, first.ring_inset, "{key}");
            assert_eq!(spec.face_share, first.face_share, "{key}");
            assert_eq!(get(key).style, get("avatar").style, "{key}");
            assert_eq!(get(key).default_size, get("avatar").default_size, "{key}");
            assert_eq!(get(key).layer, 80, "{key}");
        }
    }

    #[test]
    fn every_name_key_is_the_key_under_kind() {
        for d in DEFINITIONS {
            assert_eq!(d.name_key, format!("kind.{}", d.key));
        }
    }

    #[test]
    fn the_table_lists_the_kinds_in_the_order_of_the_palette() {
        let keys: Vec<&str> = DEFINITIONS.iter().map(|d| d.key).collect();
        assert_eq!(keys, KEYS);
    }

    #[test]
    fn layer_ranks_follow_the_layering_in_steps_of_ten() {
        let layers: Vec<u8> = DEFINITIONS.iter().map(|d| d.layer).collect();
        assert_eq!(
            layers,
            [
                10, 20, 20, 20, 20, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 40, 40, 40, 40, 40, 50,
                60, 60, 70, 70, 70, 70, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80,
                100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100
            ]
        );
        assert!(layers.windows(2).all(|w| w[0] <= w[1]));
        // 80 is the rank of the avatars and of the stars, the highest unFIX rank; the five free
        // kinds share the rank of the free stack, 100, and nothing uses 90 or 110 (stacking-order,
        // design D1).
        assert_eq!(layers.iter().filter(|l| **l == 90).count(), 0);
        assert_eq!(layers.iter().filter(|l| **l == 110).count(), 0);
        for key in ["image", "card", "postIt", "legend", "text", "connector"]
            .iter()
            .chain(SHAPES.iter())
        {
            assert_eq!(get(key).layer, 100, "{key}");
        }
        for d in DEFINITIONS.iter().filter(|d| d.layer != 100) {
            assert!(d.layer <= 80, "{}", d.key);
        }
        for key in AVATARS.iter().chain(STARS.iter()) {
            assert_eq!(get(key).layer, 80, "{key}");
        }
        assert_eq!(get("lifecycleBadge").layer, 80);
        for key in TEAMS {
            assert_eq!(get(key).layer, 80, "{key}");
        }
        for key in TURF_TYPES {
            assert_eq!(get(key).layer, 40, "{key}");
        }
    }

    #[test]
    fn the_definitions_hold_the_rank_of_the_free_stack_and_the_former_ranks() {
        assert_eq!(FREE_LAYER, 100);
        let free = [
            ("postIt", 100),
            ("text", 110),
            ("image", 90),
            ("card", 90),
            ("legend", 100),
            ("shapeOval", 100),
            ("shapeRect", 100),
            ("shapeDiamond", 100),
            ("shapeTriangle", 100),
            ("shapeStart", 100),
            ("shapeSubprocess", 100),
            // The connector is new: no document written before the free stack holds one.
            ("connector", 100),
        ];
        for (key, former) in free {
            assert_eq!(get(key).layer, FREE_LAYER, "{key}");
            assert_eq!(get(key).legacy_layer, former, "{key}");
        }
        for d in DEFINITIONS
            .iter()
            .filter(|d| !free.iter().any(|(key, _)| *key == d.key))
        {
            assert!(d.layer <= 80, "{}", d.key);
            assert_eq!(d.legacy_layer, d.layer, "{}", d.key);
        }
    }

    #[test]
    fn default_sizes_are_the_ones_of_the_kit() {
        let size = |key: &str| (get(key).default_size.w, get(key).default_size.h);
        for key in KEYS.iter().filter(|k| k.starts_with("base")) {
            assert_eq!(size(key), (416.0, 400.0), "{key}");
        }
        for key in KEYS.iter().filter(|k| k.starts_with("forum")) {
            assert_eq!(size(key), (143.0, 226.0), "{key}");
        }
        for key in [
            "turf",
            "turfTeamOfTeams",
            "turfHouse",
            "turfProductArea",
            "turfBusinessUnit",
        ] {
            assert_eq!(size(key), (393.0, 112.0), "{key}");
        }
        for key in ["crewBar", "crewGovernance", "crewPlatform"] {
            assert_eq!(size(key), (452.0, 44.0), "{key}");
        }
        for key in ["crewFacilitation", "crewExperience", "crewPartnership"] {
            assert_eq!(size(key), (56.0, 266.0), "{key}");
        }
        assert_eq!(size("crewCapability"), (136.0, 128.0));
        for key in AVATARS {
            assert_eq!(size(key), (20.0, 20.0), "{key}");
        }
        for key in TEAMS {
            assert_eq!(size(key), (56.0, 28.0), "{key}");
        }
        assert_eq!(size("postIt"), (200.0, 200.0));
        assert_eq!(size("text"), (200.0, 20.8));
    }

    #[test]
    fn every_kind_has_the_family_of_its_group() {
        for d in DEFINITIONS {
            let expected = match d.key {
                k if k.starts_with("base") => Family::Base,
                k if k.starts_with("forum") => Family::Forum,
                k if k.starts_with("turf") => Family::Turf,
                k if k.starts_with("crew") => Family::Crew,
                k if k.starts_with("avatar") => Family::Person,
                k if k.starts_with("star") || k == "lifecycleBadge" => Family::Annotation,
                k if k.starts_with("team") => Family::Teaming,
                k if k.starts_with("shape") => Family::Shape,
                "connector" => Family::Connector,
                "frame" => Family::Frame,
                _ => Family::Note,
            };
            assert_eq!(d.family, expected, "{}", d.key);
        }
    }

    #[test]
    fn every_kind_states_what_it_contains_what_contains_it_and_how_it_is_hit() {
        // The three properties are independent, so a kind may contain, be contained, both or
        // neither (nested-containment, design D1).
        for d in DEFINITIONS {
            let role = d.role;
            // The Post-it, the legend, the connector and the frame are the only kinds that are
            // neither, so every other kind states one part (connectors-model adds the connector,
            // frames the frame).
            assert_eq!(
                role.contains || role.contained,
                !["postIt", "legend", "connector", "frame"].contains(&d.key),
                "{}",
                d.key
            );
            assert!(
                matches!(
                    role.hit,
                    HitArea::Outline | HitArea::Surface | HitArea::Line | HitArea::Band
                ),
                "{}",
                d.key
            );
        }
    }

    #[test]
    fn the_containers_are_the_four_bases_the_turf_the_crews_and_the_forums() {
        for d in DEFINITIONS {
            let expected = matches!(
                d.family,
                Family::Base | Family::Forum | Family::Turf | Family::Crew
            );
            assert_eq!(d.role.contains, expected, "{}", d.key);
        }
        assert!(get("turf").role.contains);
        assert!(!get("avatar").role.contains);
        assert!(!get("text").role.contains);
        assert!(!get("postIt").role.contains);
    }

    #[test]
    fn only_crews_and_forums_are_peers() {
        // The seven Crews and the ten Forums say it (crews-stay-on-move, design D1); the four
        // Bases, the five Turfs, the four avatars, the Post-it and the free text do not.
        let peers: Vec<&str> = DEFINITIONS
            .iter()
            .filter(|d| d.role.peer)
            .map(|d| d.key)
            .collect();
        assert_eq!(peers.len(), 17);
        for d in DEFINITIONS {
            let expected = matches!(d.family, Family::Forum | Family::Crew);
            assert_eq!(d.role.peer, expected, "{}", d.key);
        }
        // Start and Subprocess are also non-peers.
        assert_eq!(DEFINITIONS.iter().filter(|d| !d.role.peer).count(), 36);
    }

    #[test]
    fn every_kind_but_the_post_it_and_the_legend_can_be_contained() {
        // Since `connectors-model` the connector is never contained either: it follows the shapes
        // its ends are attached to and no container. Since `frames` the frame is not either.
        for d in DEFINITIONS {
            assert_eq!(
                d.role.contained,
                !["postIt", "legend", "connector", "frame"].contains(&d.key),
                "{}",
                d.key
            );
        }
    }

    #[test]
    fn only_a_base_is_hit_by_its_outline() {
        for d in DEFINITIONS {
            // The connector is hit on its line (connectors-model, design D2).
            let expected = if d.family == Family::Base {
                HitArea::Outline
            } else if d.family == Family::Connector {
                HitArea::Line
            } else if d.family == Family::Frame {
                // The frame is hit on the band of its line and on its name (frames, design D1).
                HitArea::Band
            } else {
                HitArea::Surface
            };
            assert_eq!(d.role.hit, expected, "{}", d.key);
        }
    }

    #[test]
    fn roles_and_primitives() {
        for d in DEFINITIONS {
            let ellipse = match d.family {
                Family::Base => true,
                Family::Forum | Family::Crew => false,
                Family::Person => true,
                Family::Turf | Family::Note | Family::Annotation | Family::Teaming => false,
                // The oval is an ellipse; the rectangle, the diamond and the triangle are not.
                Family::Shape => d.key == "shapeOval",
                Family::Connector | Family::Frame => false,
            };
            assert_eq!(d.primitive == Primitive::Ellipse, ellipse, "{}", d.key);
        }
        assert_eq!(get("turf").primitive, Primitive::Rect);
        assert_eq!(get("postIt").primitive, Primitive::Rect);
    }

    #[test]
    fn the_seven_crews_have_the_fills_of_the_norm() {
        let fills = [
            ("crewBar", "#fad45a"),
            ("crewGovernance", "#5abdfa"),
            ("crewPlatform", "#5afa84"),
            ("crewFacilitation", "#715afa"),
            ("crewExperience", "#fa5ad0"),
            ("crewPartnership", "#e7fa5a"),
            ("crewCapability", "#fa5a5a"),
        ];
        for (key, fill) in fills {
            let d = get(key);
            assert_eq!(d.style.fill, Some(fill), "{key}");
            assert_eq!(d.style.stroke, "#000", "{key}");
            assert!(
                matches!(d.primitive, Primitive::RoundedRect { .. }),
                "{key}"
            );
        }
    }

    #[test]
    fn the_capability_block_has_a_larger_radius_than_the_bars() {
        let radius = |key: &str| match get(key).primitive {
            Primitive::RoundedRect { radius } => radius,
            other => panic!("{key} is {other:?}"),
        };
        assert!(radius("crewCapability") > radius("crewBar"));
    }

    #[test]
    fn the_ten_forums_are_white_cards_with_ten_different_rims() {
        let forums: Vec<&ShapeDef> = DEFINITIONS
            .iter()
            .filter(|d| d.family == Family::Forum)
            .collect();
        assert_eq!(forums.len(), 10);
        let mut rims: Vec<&str> = Vec::new();
        for f in &forums {
            assert_eq!(f.style.fill, Some("#fff"), "{}", f.key);
            assert_eq!(f.style.stroke, "#000", "{}", f.key);
            rims.push(f.style.rim.expect(f.key));
        }
        rims.sort_unstable();
        rims.dedup();
        assert_eq!(rims.len(), 10);
        let expected = [
            ("forumRegional", "#c3fdbb"),
            ("forumFunctional", "#fdedbb"),
            ("forumMarket", "#bbe4fd"),
            ("forumTechnological", "#fdbbec"),
            ("forumBusinessModel", "#bbfdf6"),
            ("forumChannel", "#fdbbbb"),
            ("forumCustomerJourney", "#d5c8fd"),
            ("forumOrganizational", "#e8bbfd"),
            ("forumProduct", "#fdd5bb"),
            ("forumSeasonal", "#e7fdbb"),
        ];
        for (key, rim) in expected {
            assert_eq!(get(key).style.rim, Some(rim), "{key}");
        }
        for d in DEFINITIONS.iter().filter(|d| d.family != Family::Forum) {
            assert_eq!(d.style.rim, None, "{}", d.key);
        }
    }

    #[test]
    fn the_four_base_outlines_are_solid_then_long_short_and_dotted() {
        let first = |key: &str| -> f64 {
            get(key)
                .style
                .dash
                .expect(key)
                .split_whitespace()
                .next()
                .and_then(|n| n.parse().ok())
                .expect(key)
        };
        assert_eq!(get("base").style.dash, None);
        assert!(first("baseStronglyAligned") > first("baseLooselyAligned"));
        assert!(first("baseLooselyAligned") > first("baseFullySegregated"));
        assert_eq!(get("baseFullySegregated").style.linecap, Some("round"));
        for key in KEYS.iter().filter(|k| k.starts_with("base")) {
            assert_eq!(get(key).style.fill, None, "{key}");
            assert_eq!(get(key).style.stroke, "#000", "{key}");
        }
    }

    #[test]
    fn the_post_it_keeps_its_colors_and_no_surface_kind_has_a_pictogram() {
        let post_it = get("postIt");
        assert_eq!(post_it.style.fill, Some("#fff3a0"));
        assert_eq!(post_it.style.stroke, "#d9c24a");
        // The avatars draw a smiley and no pictogram; the free text draws its text alone.
        for d in DEFINITIONS {
            let without = ["postIt", "text", "legend", "image", "card"].contains(&d.key)
                || matches!(
                    d.family,
                    Family::Person
                        | Family::Annotation
                        | Family::Teaming
                        | Family::Shape
                        | Family::Connector
                        | Family::Frame
                );
            assert_eq!(d.icon.is_none(), without, "{}", d.key);
        }
    }

    #[test]
    fn every_kind_states_how_its_fill_and_the_fill_of_its_shape_combine() {
        // The drawing and the fill command read the mode, never the name of a kind: exactly the
        // four Bases take the fill of the shape alone, the Post-it takes it over its default and
        // every other kind keeps its own colour (postit-colors, design D2).
        for d in DEFINITIONS {
            let expected = if d.family == Family::Base {
                FillSource::Shape
            } else if d.key == "postIt" || d.family == Family::Shape {
                // The free shapes take the fill of the shape over their white (shapes-core, D4).
                FillSource::ShapeOrKind
            } else {
                FillSource::Kind
            };
            assert_eq!(d.style.fill_source, expected, "{}", d.key);
        }
    }

    #[test]
    fn the_outline_helper_derives_the_fill_source_from_its_fill() {
        // A kind with no fill of its own draws the fill of its shape; a kind with one keeps it.
        assert_eq!(outline(None, BLACK, None).fill_source, FillSource::Shape);
        assert_eq!(
            outline(Some("#d9d9d9"), "#bfbfbf", None).fill_source,
            FillSource::Kind
        );
    }

    #[test]
    fn the_post_it_row_keeps_its_default_colors_and_takes_the_fill_of_its_shape() {
        let post_it = get("postIt");
        assert_eq!(post_it.style.fill, Some("#fff3a0"));
        assert_eq!(post_it.style.stroke, "#d9c24a");
        assert_eq!(post_it.style.fill_source, FillSource::ShapeOrKind);
    }

    #[test]
    fn the_pictogram_has_a_size_an_anchor_and_a_color_from_the_kind() {
        for key in ["crewBar", "crewGovernance", "crewPlatform"] {
            assert_eq!(
                get(key).icon.unwrap().anchor,
                IconAnchor::RightCenter,
                "{key}"
            );
        }
        for key in [
            "crewFacilitation",
            "crewExperience",
            "crewPartnership",
            "crewCapability",
            "turf",
            "turfTeamOfTeams",
            "turfHouse",
            "turfProductArea",
            "turfBusinessUnit",
        ] {
            assert_eq!(
                get(key).icon.unwrap().anchor,
                IconAnchor::BottomCenter,
                "{key}"
            );
        }
        for d in DEFINITIONS.iter().filter(|d| d.family == Family::Forum) {
            let icon = d.icon.unwrap();
            assert_eq!(icon.anchor, IconAnchor::BottomCenter, "{}", d.key);
            assert!(icon.color != "#000" && icon.color != "#fff", "{}", d.key);
        }
        for d in DEFINITIONS.iter().filter(|d| d.family == Family::Base) {
            let icon = d.icon.unwrap();
            assert_eq!(icon.key, "base");
            assert_eq!(icon.anchor, IconAnchor::BottomCenterOnEdge, "{}", d.key);
        }
        for d in DEFINITIONS.iter().filter(|d| d.family == Family::Crew) {
            assert_eq!(d.icon.unwrap().color, "#000", "{}", d.key);
        }
        for d in DEFINITIONS.iter().filter_map(|d| d.icon.map(|i| (d, i))) {
            assert!(d.1.size > 0.0 && d.1.gap > 0.0, "{}", d.0.key);
        }
    }

    #[test]
    fn the_crew_and_forum_pictograms_are_all_different() {
        let mut keys: Vec<&str> = DEFINITIONS
            .iter()
            .filter(|d| matches!(d.family, Family::Crew | Family::Forum))
            .map(|d| d.icon.unwrap().key)
            .collect();
        let n = keys.len();
        keys.sort_unstable();
        keys.dedup();
        assert_eq!(keys.len(), n);
    }

    #[test]
    fn the_four_turf_types_have_four_pictograms_of_their_own() {
        let mut keys: Vec<&str> = TURF_TYPES
            .iter()
            .map(|key| get(key).icon.unwrap_or_else(|| panic!("{key}")).key)
            .chain(std::iter::once(get("turf").icon.unwrap().key))
            .collect();
        // The four types differ from one another, and from the fence of the old kind.
        let fence = keys.pop().expect("the old turf");
        assert_eq!(fence, "turf");
        assert_eq!(keys.len(), 4);
        let mut unique = keys.clone();
        unique.sort_unstable();
        unique.dedup();
        assert_eq!(unique.len(), 4);
        assert!(!unique.contains(&fence));
        // A Turf type is drawn in black like the other unFIX pictograms; only the old kind is grey.
        for key in TURF_TYPES {
            let icon = get(key).icon.expect(key);
            assert_eq!(icon.color, "#000", "{key}");
            assert_eq!(icon.size, get("turf").icon.unwrap().size, "{key}");
        }
        assert_eq!(get("turf").icon.unwrap().color, "#595959");
    }

    #[test]
    fn every_kind_carries_text_but_only_the_post_it_and_the_free_text_grow_and_open_on_create() {
        // The four stars are the one family that carries no text (investment-stars, design D1).
        for d in DEFINITIONS.iter().filter(|d| {
            d.layout.is_none()
                && d.image.is_none()
                && !matches!(
                    d.family,
                    Family::Person
                        | Family::Annotation
                        | Family::Teaming
                        | Family::Connector
                        | Family::Frame
                )
        }) {
            let text = d.text.expect(d.key);
            let grows = ["postIt", "text"].contains(&d.key);
            assert_eq!(text.grow, grows, "{}", d.key);
            assert_eq!(text.opens_on_create, grows, "{}", d.key);
            assert_eq!(text.min_font, 8.0, "{}", d.key);
            assert!(text.max_font > text.min_font, "{}", d.key);
            if d.key != "postIt" && d.key != "text" {
                assert!(
                    text.max_font < get("postIt").text.unwrap().max_font,
                    "{}",
                    d.key
                );
            }
        }
    }

    #[test]
    fn the_label_area_leaves_room_for_the_pictogram() {
        for key in ["crewBar", "crewGovernance", "crewPlatform"] {
            let d = get(key);
            let (area, icon) = (d.text.unwrap().area, d.icon.unwrap());
            assert!(area.right >= icon.size, "{key}");
            assert!(area.bottom < d.default_size.h, "{key}");
        }
        for d in DEFINITIONS.iter().filter(|d| {
            matches!(d.family, Family::Forum | Family::Turf)
                || [
                    "crewFacilitation",
                    "crewExperience",
                    "crewPartnership",
                    "crewCapability",
                ]
                .contains(&d.key)
        }) {
            let (area, icon) = (d.text.unwrap().area, d.icon.unwrap());
            assert!(area.bottom >= icon.size, "{}", d.key);
            assert!(area.top + area.bottom < d.default_size.h, "{}", d.key);
        }
        // The label of a connector lies on its line, not in a box (connector-label, design D2):
        // its row has no default size and its area is not read.
        for d in DEFINITIONS.iter().filter(|d| {
            d.text
                .is_some_and(|t| !matches!(t.placement, TextPlacement::OnLine { .. }))
        }) {
            let area = d.text.unwrap().area;
            assert!(area.left + area.right < d.default_size.w, "{}", d.key);
            assert!(area.top + area.bottom < d.default_size.h, "{}", d.key);
        }
    }

    #[test]
    fn labels_are_left_on_the_horizontal_bars_and_the_free_text_and_centered_elsewhere() {
        for d in DEFINITIONS.iter().filter(|d| {
            d.key != "postIt"
                && d.key != "text"
                && d.layout.is_none()
                && d.image.is_none()
                && !matches!(
                    d.family,
                    Family::Annotation | Family::Teaming | Family::Connector | Family::Frame
                )
        }) {
            let expected = if ["crewBar", "crewGovernance", "crewPlatform"].contains(&d.key) {
                TextAlign::Left
            } else {
                TextAlign::Center
            };
            assert_eq!(d.text.unwrap().align, expected, "{}", d.key);
        }
        assert_eq!(get("postIt").text.unwrap().align, TextAlign::Left);
        assert_eq!(get("text").text.unwrap().align, TextAlign::Left);
    }

    #[test]
    fn two_labels_are_white_the_post_its_are_black_and_the_free_text_is_dark_grey() {
        for d in DEFINITIONS.iter().filter(|d| {
            d.key != "postIt"
                && d.key != "text"
                && d.layout.is_none()
                && d.image.is_none()
                && !matches!(
                    d.family,
                    Family::Annotation | Family::Teaming | Family::Connector | Family::Frame
                )
        }) {
            let white = ["crewFacilitation", "crewCapability"].contains(&d.key);
            // The label of a free shape is black, written `#000000` as the brief gives it.
            let expected = if white {
                "#fff"
            } else if d.family == Family::Shape {
                "#000000"
            } else {
                "#000"
            };
            assert_eq!(d.text.unwrap().color, expected, "{}", d.key);
        }
        assert_eq!(get("postIt").text.unwrap().color, "#1f1f1f");
        assert_eq!(get("text").text.unwrap().color, "#1f1f1f");
    }

    #[test]
    fn the_free_text_is_contained_and_in_the_free_stack() {
        let d = get("text");
        assert_eq!(d.name_key, "kind.text");
        assert_eq!(d.family, Family::Note);
        assert_eq!(
            d.role,
            Role {
                contains: false,
                contained: true,
                hit: HitArea::Surface,
                peer: false,
                footprint: true
            }
        );
        assert_eq!(d.primitive, Primitive::Rect);
        assert_eq!(d.layer, FREE_LAYER);
        assert_eq!(
            d.layer,
            get("postIt").layer,
            "in the free stack with the Post-it"
        );
        assert_eq!(d.style.fill, None);
        assert_eq!(d.style.stroke, "none");
        assert_eq!(d.style.rim, None);
        assert_eq!(d.icon, None);
        assert_eq!(d.avatar, None);
        assert_eq!(d.default_size, Size { w: 200.0, h: 20.8 });
        assert_eq!(
            d.resize,
            Some(ResizeSpec {
                min_w: 40.0,
                min_h: 20.8,
                keep_ratio: None,
                keep_own_ratio: false,
                corners_only: false
            })
        );
    }

    #[test]
    fn the_free_text_has_an_auto_font_and_a_fitted_range() {
        let text = get("text").text.unwrap();
        assert_eq!(text.auto_font, Some(16.0));
        assert_eq!((text.min_font, text.max_font), (8.0, 72.0));
        assert_eq!(text.padding, 0.0);
        assert_eq!(text.line_height, 1.3);
        assert!(text.grow && text.opens_on_create);
        assert_eq!(text.color, "#1f1f1f");
        assert_eq!(text.align, TextAlign::Left);
        assert_eq!(text.placement, TextPlacement::Inside);
        assert!(!text.plain);
        // One line at the auto font is the height the kind is created with.
        assert_eq!(get("text").default_size.h, 16.0 * text.line_height);
        // No other kind has a second layout.
        for d in DEFINITIONS
            .iter()
            .filter(|d| d.key != "text" && d.text.is_some())
        {
            assert_eq!(d.text.unwrap().auto_font, None, "{}", d.key);
        }
    }

    #[test]
    fn the_post_it_keeps_its_text_fit_and_its_size_limits() {
        let post_it = get("postIt");
        let text = post_it.text.unwrap();
        assert_eq!((text.min_font, text.max_font), (8.0, 72.0));
        assert_eq!((text.padding, text.line_height), (12.0, 1.3));
        assert_eq!(
            text.area,
            Insets {
                top: 0.0,
                right: 0.0,
                bottom: 0.0,
                left: 0.0
            }
        );
        assert_eq!(
            post_it.resize,
            Some(ResizeSpec {
                min_w: 60.0,
                min_h: 60.0,
                keep_ratio: None,
                keep_own_ratio: false,
                corners_only: false
            })
        );
    }

    #[test]
    fn only_the_four_bases_state_a_marker() {
        // A kind with a `marker` part is drawn as a marker under the threshold of that part (spec
        // `base-marker`): exactly the four Base rows, and no other row.
        for d in DEFINITIONS {
            assert_eq!(
                d.marker.is_some(),
                d.family == Family::Base,
                "{} states a marker",
                d.key
            );
        }
        for key in KEYS.iter().filter(|k| k.starts_with("base")) {
            let m = get(key)
                .marker
                .unwrap_or_else(|| panic!("{key} has no marker part"));
            assert_eq!(m.threshold, 96.0, "{key}");
            assert_eq!(m.size, 64.0, "{key}");
            assert_eq!(m.icon_share, 0.5, "{key}");
            assert!(m.threshold > m.size, "{key}");
            assert!(m.icon_share > 0.0 && m.icon_share < 1.0, "{key}");
            // The name is one plain line below the ring, in the field of an avatar name.
            assert_eq!(
                m.text.placement,
                TextPlacement::Below {
                    gap: 4.0,
                    width: 96.0
                },
                "{key}"
            );
            assert!(m.text.plain, "{key}");
            assert!(!m.text.grow && !m.text.opens_on_create, "{key}");
            assert_eq!((m.text.min_font, m.text.max_font), (8.0, 8.0), "{key}");
            assert_eq!(m.text.align, TextAlign::Center, "{key}");
        }
        // The four types share the part: one mode, four outlines.
        let first = get("base").marker.expect("base");
        for key in KEYS.iter().filter(|k| k.starts_with("base")) {
            assert_eq!(get(key).marker, Some(first), "{key}");
        }
    }

    #[test]
    fn the_base_is_resizable_with_a_minimum_of_40() {
        for d in DEFINITIONS.iter().filter(|d| d.family == Family::Base) {
            assert_eq!(
                d.resize,
                Some(ResizeSpec {
                    min_w: 40.0,
                    min_h: 40.0,
                    keep_ratio: None,
                    keep_own_ratio: false,
                    corners_only: false
                }),
                "{}",
                d.key
            );
            // No circle lock: the primitive is the ellipse of an independent width and height.
            assert_eq!(d.primitive, Primitive::Ellipse, "{}", d.key);
        }
    }

    #[test]
    fn every_kind_but_the_avatar_resizes_down_to_its_minimum() {
        for d in DEFINITIONS {
            match d.family {
                Family::Person => assert_eq!(d.resize, None, "{}", d.key),
                // The box of a connector is the box of its route: no resize part
                // (connectors-model, design D1).
                Family::Connector => assert_eq!(d.resize, None, "{}", d.key),
                // A frame stops at 160 wide, by its four corners only (frames, design D1).
                Family::Frame => assert_eq!(
                    d.resize,
                    Some(ResizeSpec {
                        min_w: 160.0,
                        min_h: 90.0,
                        keep_ratio: None,
                        keep_own_ratio: false,
                        corners_only: true
                    }),
                    "{}",
                    d.key
                ),
                Family::Note => {}
                // The free shapes stop at 20 by 20. Start always keeps a square box.
                Family::Shape => assert_eq!(
                    d.resize,
                    Some(ResizeSpec {
                        min_w: 20.0,
                        min_h: 20.0,
                        keep_ratio: (d.key == "shapeStart").then_some(1.0),
                        keep_own_ratio: false,
                        corners_only: false
                    }),
                    "{}",
                    d.key
                ),
                // A star keeps a square and stops at 16 by 16 (investment-stars, design D3).
                Family::Annotation => assert_eq!(
                    d.resize,
                    Some(ResizeSpec {
                        min_w: 16.0,
                        min_h: 16.0,
                        keep_ratio: Some(1.0),
                        keep_own_ratio: false,
                        corners_only: false
                    }),
                    "{}",
                    d.key
                ),
                // A team stamp keeps two to one and stops at 32 by 16 (teaming-options, design D3).
                Family::Teaming => assert_eq!(
                    d.resize,
                    Some(ResizeSpec {
                        min_w: 32.0,
                        min_h: 16.0,
                        keep_ratio: Some(2.0),
                        keep_own_ratio: false,
                        corners_only: false
                    }),
                    "{}",
                    d.key
                ),
                _ => assert_eq!(
                    d.resize,
                    Some(ResizeSpec {
                        min_w: 40.0,
                        min_h: 40.0,
                        keep_ratio: None,
                        keep_own_ratio: false,
                        corners_only: false
                    }),
                    "{}",
                    d.key
                ),
            }
        }
        // Every Turf type resizes like the old Turf (spec `unfix-shapes`).
        for key in [
            "turf",
            "turfTeamOfTeams",
            "turfHouse",
            "turfProductArea",
            "turfBusinessUnit",
        ] {
            assert_eq!(
                get(key).resize,
                Some(ResizeSpec {
                    min_w: 40.0,
                    min_h: 40.0,
                    keep_ratio: None,
                    keep_own_ratio: false,
                    corners_only: false
                }),
                "{key}"
            );
        }
    }

    #[test]
    fn every_default_size_is_positive_and_holds_the_minimum() {
        for d in DEFINITIONS {
            // The connector is never created by a tool: its box is the box of its route, so its
            // row holds no size (connectors-model, design D1).
            if d.family == Family::Connector {
                assert_eq!(d.default_size, Size { w: 0.0, h: 0.0 }, "{}", d.key);
                continue;
            }
            assert!(
                d.default_size.w > 0.0 && d.default_size.h > 0.0,
                "{}",
                d.key
            );
            if let Some(r) = d.resize {
                assert!(d.default_size.w >= r.min_w && d.default_size.h >= r.min_h);
            }
        }
    }

    #[test]
    fn the_avatar_is_a_contained_disc_of_20_in_front_of_the_crews() {
        for key in AVATARS {
            let d = get(key);
            assert_eq!(d.name_key, format!("kind.{key}"), "{key}");
            assert_eq!(d.family, Family::Person, "{key}");
            assert_eq!(
                d.role,
                Role {
                    contains: false,
                    contained: true,
                    hit: HitArea::Surface,
                    peer: false,
                    footprint: true
                },
                "{key}"
            );
            assert_eq!(d.primitive, Primitive::Ellipse, "{key}");
            assert_eq!(d.layer, 80, "{key}");
            assert_eq!(d.default_size, Size { w: 20.0, h: 20.0 }, "{key}");
            assert_eq!(d.icon, None, "{key}");
            // No `resize` part: no handle is drawn and no resize gesture exists (the size is for good).
            assert_eq!(d.resize, None, "{key}");
        }
    }

    #[test]
    fn the_four_avatar_kinds_are_the_only_kinds_with_an_avatar_part() {
        for d in DEFINITIONS {
            assert_eq!(d.avatar.is_some(), d.family == Family::Person, "{}", d.key);
        }
        let spec = get("avatar").avatar.unwrap();
        assert_eq!(spec.default_face, "grinning-face");
        assert!(!spec.default_lead);
        assert_eq!(spec.member_fill, "#ffffff");
        assert_eq!(spec.lead_fill, "#d8d8d8");
        assert!(spec.face_share > 0.0 && spec.face_share < 1.0);
        assert_eq!(spec.face_share, 0.7);
        assert_eq!(spec.ring_width, 1.0);
        assert_eq!(spec.ring_inset, 2.0);
        assert!(spec.ring_inset > 0.0 && spec.ring_width > 0.0);
        assert!(spec.ring_inset < get("avatar").default_size.w / 2.0);
    }

    #[test]
    fn the_avatar_name_is_plain_one_line_below_the_disc_and_never_grows() {
        for key in AVATARS {
            let text = get(key).text.unwrap_or_else(|| panic!("{key}"));
            assert_eq!(
                text.placement,
                TextPlacement::Below {
                    gap: 4.0,
                    width: 96.0
                },
                "{key}"
            );
            assert!(text.plain, "{key}");
            assert!(!text.grow, "{key}");
            assert!(!text.opens_on_create, "{key}");
            assert_eq!((text.min_font, text.max_font), (8.0, 8.0), "{key}");
            assert_eq!(text.color, "#000", "{key}");
            assert_eq!(text.align, TextAlign::Center, "{key}");
        }
    }

    #[test]
    fn only_start_among_the_rich_labels_sits_below_its_figure() {
        for d in DEFINITIONS.iter().filter(|d| {
            d.layout.is_none()
                && d.image.is_none()
                && !matches!(
                    d.family,
                    Family::Person
                        | Family::Annotation
                        | Family::Teaming
                        | Family::Connector
                        | Family::Frame
                )
        }) {
            let text = d.text.unwrap();
            let placement = if d.key == "shapeStart" {
                TextPlacement::Below {
                    gap: 4.0,
                    width: 96.0,
                }
            } else {
                TextPlacement::Inside
            };
            assert_eq!(text.placement, placement, "{}", d.key);
            assert!(!text.plain, "{}", d.key);
        }
    }

    #[test]
    fn the_shadow_is_a_part_of_the_drawn_kinds() {
        // Every kind casts the one soft shadow of `shape-shadows` since `image-shadow-rotation`
        // (owner decision of 2026-11-04, issue #140): the Bases whatever their fill, the free
        // text by its glyphs, the stars, the badge, the team stamps, the legend, the image and
        // the card included.
        for key in [
            "crewGovernance",
            "forumMarket",
            "turf",
            "postIt",
            "avatar",
            "base",
            "text",
            "starMaintenance",
            "lifecycleBadge",
            "teamSteady",
            "legend",
            "image",
            "card",
        ] {
            assert!(get(key).style.shadow, "{key}");
        }
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › Every definition but
    /// the connector and the frame casts the shadow": every such row says that its kind casts the
    /// shadow, with no condition on a fill (the scene reads the flag alone).
    #[test]
    fn every_definition_but_the_connector_and_the_frame_casts_the_shadow_with_no_fill_condition() {
        // Spec `shape-definitions` changed by `connectors-model`: every row but the connector,
        // and by `frames`: every row but the connector and the frame.
        for d in DEFINITIONS {
            assert_eq!(
                d.style.shadow,
                !["connector", "frame"].contains(&d.key),
                "{} casts the shadow",
                d.key
            );
        }
    }

    #[test]
    fn every_label_area_leaves_room_for_the_disc() {
        // The disc behind a pictogram adds DISC_PADDING around it (icon-discs, design D3): the
        // label area of every kind must stop before that circle, at the default size and at the
        // smallest one a resize allows, so that a label never runs under the disc.
        for d in DEFINITIONS {
            let (Some(icon), Some(text)) = (d.icon, d.text) else {
                continue;
            };
            if !matches!(text.placement, TextPlacement::Inside) {
                continue;
            }
            for size in [
                d.default_size,
                d.resize.map_or(d.default_size, |r| Size {
                    w: r.min_w,
                    h: r.min_h,
                }),
            ] {
                let placed = icon_position(&icon, size);
                let disc_left = placed.0 - DISC_PADDING;
                let disc_top = placed.1 - DISC_PADDING;
                let area_right = size.w - text.area.right;
                let area_bottom = size.h - text.area.bottom;
                match icon.anchor {
                    IconAnchor::RightCenter => {
                        assert!(area_right <= disc_left, "{} at {:?}", d.key, size)
                    }
                    IconAnchor::BottomCenter | IconAnchor::BottomCenterOnEdge => {
                        assert!(area_bottom <= disc_top, "{} at {:?}", d.key, size)
                    }
                }
            }
        }
    }

    /// The position of a pictogram in a box, from its anchor and its size.
    fn icon_position(icon: &IconSpec, size: Size) -> (f64, f64) {
        match icon.anchor {
            IconAnchor::RightCenter => (size.w - icon.size - icon.gap, (size.h - icon.size) / 2.0),
            IconAnchor::BottomCenter => ((size.w - icon.size) / 2.0, size.h - icon.size - icon.gap),
            IconAnchor::BottomCenterOnEdge => {
                ((size.w - icon.size) / 2.0, size.h - icon.size / 2.0)
            }
        }
    }

    #[test]
    fn the_legend_has_the_role_of_the_post_it_and_an_automatic_size() {
        let legend = get("legend");
        let post_it = get("postIt");
        assert_eq!(legend.role, post_it.role);
        assert!(!legend.role.contained && !legend.role.contains);
        assert_eq!(legend.role.hit, HitArea::Surface);
        assert!(!legend.role.peer);
        assert_eq!(legend.layer, FREE_LAYER);
        assert_eq!(legend.family, Family::Note);
        assert!(!legend.in_palette && !legend.legacy);
        assert!(legend.text.is_none() && legend.resize.is_none() && legend.icon.is_none());
        assert!(!legend.rotatable);
        assert!(legend.style.shadow);
        assert_eq!(legend.default_size, Size { w: 300.0, h: 84.0 });
    }

    #[test]
    fn only_the_legend_has_a_layout_and_is_unique() {
        for d in DEFINITIONS {
            assert_eq!(d.layout.is_some(), d.key == "legend", "{}", d.key);
            assert_eq!(d.unique, d.key == "legend", "{}", d.key);
        }
        let layout = get("legend").layout.unwrap();
        assert_eq!(
            (
                layout.width,
                layout.padding,
                layout.header,
                layout.row,
                layout.cell
            ),
            (300.0, 12.0, 32.0, 28.0, 24.0)
        );
        // 56 plus 28 a row, and one line for the empty legend.
        assert_eq!(layout.height(0), 84.0);
        assert_eq!(layout.height(1), 84.0);
        assert_eq!(layout.height(3), 140.0);
        assert_eq!(get("legend").default_size.h, layout.height(0));
    }

    #[test]
    fn the_kinds_that_stand_for_a_symbol_state_a_heading_of_the_legend() {
        let heading = |key: &str| get(key).legend_heading;
        for d in DEFINITIONS {
            let expected = match d.family {
                Family::Base => Some(LegendHeading::Base),
                Family::Turf => Some(LegendHeading::Turf),
                Family::Crew => Some(LegendHeading::Crew),
                Family::Forum => Some(LegendHeading::Forum),
                Family::Teaming => Some(LegendHeading::Team),
                Family::Annotation if d.key == "lifecycleBadge" => Some(LegendHeading::Stage),
                Family::Annotation => Some(LegendHeading::Star),
                Family::Person
                | Family::Note
                | Family::Shape
                | Family::Connector
                | Family::Frame => None,
            };
            assert_eq!(d.legend_heading, expected, "{}", d.key);
        }
        assert_eq!(heading("turf"), Some(LegendHeading::Turf));
        assert_eq!(heading("avatarLead"), None);
        assert_eq!(heading("postIt"), None);
        assert_eq!(heading("text"), None);
        assert_eq!(heading("legend"), None);
        // The order of the headings is the order of the legend.
        assert!(LegendHeading::Base < LegendHeading::Turf);
        assert!(LegendHeading::Turf < LegendHeading::Crew);
        assert!(LegendHeading::Crew < LegendHeading::Forum);
        assert!(LegendHeading::Forum < LegendHeading::Star);
        assert!(LegendHeading::Star < LegendHeading::Stage);
        assert!(LegendHeading::Stage < LegendHeading::Team);
    }

    #[test]
    fn eighteen_kinds_are_hidden_from_the_palette() {
        // 18 since `connectors-model` adds the connector, hidden from the palette.
        assert_eq!(DEFINITIONS.iter().filter(|d| !d.in_palette).count(), 18);
        assert!(!get("connector").in_palette);
        assert!(!get("legend").in_palette);
        assert!(!get("image").in_palette);
        assert!(!get("card").in_palette);
    }

    #[test]
    fn the_image_and_the_card_are_the_only_kinds_that_show_an_asset() {
        // image-import, design D1: the numbers of the brief are data of the row.
        for d in DEFINITIONS {
            assert_eq!(
                d.image.is_some(),
                d.key == "image" || d.key == "card",
                "{}",
                d.key
            );
            assert_eq!(
                d.resize.is_some_and(|r| r.keep_own_ratio),
                d.key == "image",
                "{}",
                d.key
            );
        }
        let image = get("image");
        let spec = image.image.unwrap();
        assert_eq!((spec.max_side, spec.cascade), (400.0, 24.0));
        // The image has no banner, no stack and no grid (unfix-cards, design D2).
        assert_eq!(spec.strip, 0.0);
        assert!(!spec.stack && spec.grid.is_none());
        let resize = image.resize.unwrap();
        assert_eq!((resize.min_w, resize.min_h), (24.0, 24.0));
        assert_eq!(resize.keep_ratio, None);
    }

    #[test]
    fn the_card_is_a_row_built_on_the_image() {
        let card = get("card");
        let spec = card.image.unwrap();
        assert_eq!((spec.max_side, spec.cascade), (200.0, 24.0));
        assert_eq!(spec.strip, 0.07);
        assert!(spec.stack);
        let grid = spec.grid.unwrap();
        assert_eq!((grid.columns, grid.gap), (4, 24.0));
        let resize = card.resize.unwrap();
        assert!(!resize.keep_own_ratio);
        let ratio = resize.keep_ratio.unwrap();
        assert!((ratio - 200.0 / 214.0).abs() < 1e-12);
        assert!((resize.min_w - 24.0).abs() < 1e-12);
        assert!((resize.min_h - 24.0 * 1.07).abs() < 1e-9);
        assert_eq!(card.layer, FREE_LAYER);
        assert!(card.role.contained && !card.role.contains);
        assert_eq!(card.role.hit, HitArea::Surface);
        assert!(!card.role.footprint && !card.role.peer);
        assert!(card.text.is_none() && card.icon.is_none() && card.avatar.is_none());
        assert!(card.style.shadow && card.rotatable);
        assert!(!card.in_palette && !card.legacy);
        assert!(card.legend_heading.is_none() && card.layout.is_none() && !card.unique);
        assert_eq!(card.family, Family::Note);
        assert_eq!(card.name_key, "kind.card");
        assert_eq!(card.default_size.w, 200.0);
        assert!((card.default_size.h - 214.0).abs() < 1e-12);
    }

    #[test]
    fn the_image_is_a_contained_shape_that_contains_nothing() {
        let image = get("image");
        assert_eq!(image.layer, FREE_LAYER);
        assert!(image.role.contained && !image.role.contains);
        assert_eq!(image.role.hit, HitArea::Surface);
        assert!(!image.role.footprint && !image.role.peer);
        assert!(image.text.is_none() && image.icon.is_none() && image.avatar.is_none());
        assert!(image.style.shadow && image.rotatable);
        assert!(!image.in_palette && !image.legacy);
        assert!(image.legend_heading.is_none() && image.layout.is_none() && !image.unique);
        assert_eq!(image.family, Family::Note);
        assert_eq!(image.name_key, "kind.image");
    }

    #[test]
    fn the_image_shares_the_free_rank_with_the_post_it() {
        assert!(get("avatar").layer < get("image").layer);
        assert_eq!(get("image").layer, get("postIt").layer);
        let at = |key: &str| DEFINITIONS.iter().position(|d| d.key == key).unwrap();
        assert!(at("teamLiquid") < at("image") && at("image") < at("postIt"));
        assert!(at("image") < at("card") && at("card") < at("postIt"));
        assert_eq!(get("card").layer, get("image").layer);
    }

    /// Spec `shapes`, "The four free shapes are four kinds of one table › The table holds the
    /// four free shapes".
    #[test]
    fn the_table_holds_the_four_free_shapes() {
        for key in SHAPES {
            let d = get(key);
            assert_eq!(d.family, Family::Shape, "{key}");
            assert_eq!(d.name_key, format!("kind.{key}"), "{key}");
            assert!(d.in_palette && !d.legacy, "{key}");
            assert!(d.rotatable, "{key}");
            assert_eq!(d.layer, FREE_LAYER, "{key}");
            let resize = d.resize.expect(key);
            assert_eq!((resize.min_w, resize.min_h), (20.0, 20.0), "{key}");
        }
        assert_eq!(get("shapeOval").primitive, Primitive::Ellipse);
        assert_eq!(get("shapeRect").primitive, Primitive::Rect);
        assert_eq!(get("shapeDiamond").primitive, Primitive::Diamond);
        assert_eq!(get("shapeTriangle").primitive, Primitive::Triangle);
        let start = get("shapeStart");
        assert_eq!(
            serde_json::to_value(start.primitive).unwrap(),
            serde_json::json!({"type": "ringWithDisc", "innerRatio": 0.625})
        );
        assert_eq!(start.resize.unwrap().keep_ratio, Some(1.0));
        assert_eq!(
            serde_json::to_value(get("shapeSubprocess").primitive).unwrap(),
            serde_json::json!({"type": "insetRect", "inset": 5.0})
        );
        // The free-shape rows follow the free text in palette order.
        let at = |key: &str| DEFINITIONS.iter().position(|d| d.key == key).unwrap();
        assert_eq!(at("shapeOval"), at("text") + 1);
        assert!(at("shapeOval") < at("shapeRect"));
        assert!(at("shapeRect") < at("shapeDiamond"));
        assert!(at("shapeDiamond") < at("shapeTriangle"));
        assert!(at("shapeTriangle") < at("shapeStart"));
        assert!(at("shapeStart") < at("shapeSubprocess"));
        assert_eq!(get("shapeOval").tile_icon, Some("shape-oval"));
        assert_eq!(get("shapeRect").tile_icon, Some("shape-rect"));
        assert_eq!(get("shapeDiamond").tile_icon, Some("shape-diamond"));
        assert_eq!(get("shapeTriangle").tile_icon, Some("shape-triangle"));
        assert_eq!(get("shapeStart").tile_icon, Some("shape-start"));
        assert_eq!(get("shapeSubprocess").tile_icon, Some("shape-subprocess"));
        for d in DEFINITIONS.iter().filter(|d| d.family != Family::Shape) {
            assert_eq!(d.tile_icon, None, "{}", d.key);
        }
    }

    /// Spec `shapes`, "The four free shapes are four kinds of one table › Each free shape is
    /// created at its default size" (the sizes of the row; the creation is an e2e test).
    #[test]
    fn each_free_shape_has_its_default_size() {
        let size = |key: &str| (get(key).default_size.w, get(key).default_size.h);
        assert_eq!(size("shapeOval"), (160.0, 100.0));
        assert_eq!(size("shapeRect"), (160.0, 100.0));
        assert_eq!(size("shapeDiamond"), (140.0, 100.0));
        assert_eq!(size("shapeTriangle"), (120.0, 104.0));
        assert_eq!(size("shapeStart"), (64.0, 64.0));
        assert_eq!(size("shapeSubprocess"), (160.0, 100.0));
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › The four free shapes
    /// are drawn by a drag with their proportion".
    #[test]
    fn the_four_free_shapes_are_drawn_by_a_drag_with_their_proportion() {
        let draw = |key: &str| get(key).draw.expect(key);
        assert_eq!(draw("shapeOval").ratio, 1.0);
        assert_eq!(draw("shapeRect").ratio, 1.0);
        assert_eq!(draw("shapeDiamond").ratio, 1.0);
        assert!((draw("shapeTriangle").ratio - 2.0 / 3f64.sqrt()).abs() < 1e-12);
        for key in SHAPES {
            assert_eq!(
                draw(key).corner_radius,
                matches!(key, "shapeRect" | "shapeSubprocess"),
                "{key}"
            );
            assert!(
                get(key).text.expect(key).area_share.is_some()
                    || matches!(key, "shapeRect" | "shapeStart" | "shapeSubprocess")
            );
        }
        for d in DEFINITIONS.iter().filter(|d| d.family != Family::Shape) {
            assert!(d.draw.is_none(), "{}", d.key);
            assert!(d.text.is_none_or(|t| t.area_share.is_none()), "{}", d.key);
        }
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › A free shape is a
    /// contained free element that contains nothing".
    #[test]
    fn a_free_shape_is_a_contained_free_element_that_contains_nothing() {
        for key in SHAPES {
            let d = get(key);
            assert!(d.role.contained && !d.role.contains, "{key}");
            assert_eq!(d.role.hit, HitArea::Surface, "{key}");
            assert!(!d.role.footprint && !d.role.peer, "{key}");
            assert_eq!(d.legend_heading, None, "{key}");
            assert_eq!(d.layer, FREE_LAYER, "{key}");
            assert_eq!(d.legacy_layer, 100, "{key}");
            assert!(d.style.shadow, "{key}");
            assert!(
                d.avatar.is_none() && d.marker.is_none() && d.image.is_none(),
                "{key}"
            );
            assert!(d.icon.is_none() && d.layout.is_none() && !d.unique, "{key}");
            assert!(!d.numbered && d.letter.is_none(), "{key}");
        }
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › A free shape keeps
    /// its default style in its definition".
    #[test]
    fn a_free_shape_keeps_its_default_style_in_its_definition() {
        for key in SHAPES {
            let style = get(key).style;
            assert_eq!(style.stroke, "#000000", "{key}");
            assert_eq!(
                style.fill,
                Some(if key == "shapeStart" {
                    "#000000"
                } else {
                    "#ffffff"
                }),
                "{key}"
            );
            assert_eq!(style.stroke_width, 3.0, "{key}");
            assert_eq!(style.dash, None, "{key}");
            assert_eq!(style.fill_source, FillSource::ShapeOrKind, "{key}");
        }
    }

    /// Spec `shapes`, "A free shape carries a label edited like a Crew label": a label of 8 to 16,
    /// centred, black, inside, that never grows its shape, with its area in shares (design D7).
    #[test]
    fn a_free_shape_carries_a_label_with_its_area_in_shares() {
        for key in SHAPES {
            let text = get(key).text.expect(key);
            assert_eq!((text.min_font, text.max_font), (8.0, 16.0), "{key}");
            assert_eq!(text.line_height, 1.3, "{key}");
            assert_eq!(text.align, TextAlign::Center, "{key}");
            assert_eq!(text.color, "#000000", "{key}");
            assert!(!text.grow && !text.opens_on_create && !text.plain, "{key}");
            let placement = if key == "shapeStart" {
                get("avatar").text.unwrap().placement
            } else {
                TextPlacement::Inside
            };
            assert_eq!(text.placement, placement, "{key}");
        }
        let share = |key: &str| get(key).text.unwrap().area_share;
        assert_eq!(share("shapeRect"), None);
        assert_eq!(
            share("shapeOval"),
            Some(insets(0.1464, 0.1464, 0.1464, 0.1464))
        );
        assert_eq!(share("shapeDiamond"), Some(insets(0.25, 0.25, 0.25, 0.25)));
        assert_eq!(share("shapeTriangle"), Some(insets(0.5, 0.25, 0.0, 0.25)));
    }

    /// The kinds a connector may be attached to (spec `connectors`, `shape-definitions`): the
    /// elements of the diagram and the free elements, not the small markers.
    const CONNECTABLE: [&str; 31] = [
        "base",
        "baseStronglyAligned",
        "baseLooselyAligned",
        "baseFullySegregated",
        "forumBusinessModel",
        "forumChannel",
        "forumCustomerJourney",
        "forumFunctional",
        "forumMarket",
        "forumOrganizational",
        "forumProduct",
        "forumRegional",
        "forumSeasonal",
        "forumTechnological",
        "turf",
        "turfTeamOfTeams",
        "turfHouse",
        "turfProductArea",
        "turfBusinessUnit",
        "crewBar",
        "crewGovernance",
        "crewPlatform",
        "crewFacilitation",
        "crewExperience",
        "crewPartnership",
        "crewCapability",
        "image",
        "card",
        "postIt",
        "text",
        "shapeOval",
    ];

    /// Spec `connectors`, "The connector is a free element of the table › The table holds the
    /// connector".
    #[test]
    fn the_table_holds_the_connector() {
        let d = definition(&KindId::new("connector")).expect("the connector is defined");
        assert_eq!(d.name_key, "kind.connector");
        assert_eq!(d.family, Family::Connector);
        assert!(!d.in_palette && !d.legacy);
        assert_eq!(d.layer, FREE_LAYER);
        assert!(!d.role.contained && !d.role.contains);
        assert_eq!(d.role.hit, HitArea::Line);
        assert!(!d.style.shadow);
        assert!(!d.rotatable);
        assert_eq!(d.resize, None);
        // Spec `connectors` changed by `connector-label` (design D1, D2): the connector carries a
        // text, its label, placed on its line.
        assert_connector_label(d);
        assert_eq!(d.legend_heading, None);
        assert_eq!(d.primitive, Primitive::Connector);
        // The default look: black, 2 document units wide, solid, no fill (design D1).
        assert_eq!(d.style.stroke, "#000000");
        assert_eq!(d.style.stroke_width, 2.0);
        assert_eq!(d.style.dash, None);
        assert_eq!(d.style.fill, None);
    }

    /// Spec `connectors`, "The connector is a free element of the table › The connectable kinds
    /// are marked in the table".
    #[test]
    fn the_connectable_kinds_are_marked_in_the_table() {
        for key in CONNECTABLE.iter().chain(
            [
                "shapeRect",
                "shapeDiamond",
                "shapeTriangle",
                "shapeStart",
                "shapeSubprocess",
            ]
            .iter(),
        ) {
            assert!(get(key).connectable, "{key} is connectable");
        }
        for key in AVATARS
            .iter()
            .chain(STARS.iter())
            .chain(TEAMS.iter())
            .chain(["lifecycleBadge", "legend", "connector", "avatarSmiling"].iter())
        {
            assert!(!get(key).connectable, "{key} is not connectable");
        }
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › The connector is a
    /// free element hit on its line that is never contained".
    #[test]
    fn the_connector_is_a_free_element_hit_on_its_line_that_is_never_contained() {
        let d = get("connector");
        assert_eq!(
            d.role,
            Role {
                contains: false,
                contained: false,
                hit: HitArea::Line,
                peer: false,
                footprint: false,
            }
        );
        assert_eq!(d.legend_heading, None);
        assert!(!d.style.shadow && !d.rotatable && !d.in_palette && !d.connectable);
        // Spec `shape-definitions` changed by `connector-label` (design D1): a text placed on its
        // line, with a fixed font, the short toolbar and no vertical alignment.
        assert_connector_label(d);
        assert!(d.resize.is_none());
        assert_eq!((d.layer, d.legacy_layer), (FREE_LAYER, 100));
        assert!(d.icon.is_none() && d.avatar.is_none() && d.marker.is_none());
        assert!(d.image.is_none() && d.layout.is_none() && d.draw.is_none());
        assert!(!d.unique && !d.numbered && d.letter.is_none() && d.tile_icon.is_none());
    }

    /// The text part of the connector row (connector-label, design D2): the fixed font 14, the
    /// line height 1.3, centred, black, on the line with the maximum width 200, the short toolbar,
    /// no vertical alignment, never growing its shape, rich, not opened at creation.
    fn assert_connector_label(d: &ShapeDef) {
        let text = d.text.expect("the connector carries a text part");
        assert_eq!((text.min_font, text.max_font), (14.0, 14.0));
        assert_eq!(text.line_height, 1.3);
        assert_eq!(text.align, TextAlign::Center);
        assert_eq!(text.color, "#000000");
        assert_eq!(text.placement, TextPlacement::OnLine { max_width: 200.0 });
        assert!(text.short_toolbar);
        assert_eq!(text.vertical_align, None);
        assert!(!text.grow && !text.plain && !text.opens_on_create);
        assert_eq!(text.auto_font, None);
    }

    /// Spec `rich-text`, "The label of a connector has a short formatting toolbar": which toolbar
    /// a text gets is read from the row; only the connector row says short.
    #[test]
    fn only_the_connector_has_the_short_toolbar() {
        for d in DEFINITIONS {
            if let Some(text) = d.text {
                assert_eq!(text.short_toolbar, d.key == "connector", "{}", d.key);
            }
        }
        assert!(get("connector").text.is_some_and(|t| t.short_toolbar));
    }

    /// Spec `shape-definitions`, "Every kind has one definition in the table › The connectable
    /// kinds are the elements and not the markers": the rows of the brief and no other.
    #[test]
    fn the_connectable_kinds_are_the_elements_and_not_the_markers() {
        let connectable: Vec<&str> = DEFINITIONS
            .iter()
            .filter(|d| d.connectable)
            .map(|d| d.key)
            .collect();
        let mut expected: Vec<&str> = CONNECTABLE.to_vec();
        expected.extend([
            "shapeRect",
            "shapeDiamond",
            "shapeTriangle",
            "shapeStart",
            "shapeSubprocess",
        ]);
        let mut sorted = connectable.clone();
        sorted.sort_unstable();
        expected.sort_unstable();
        assert_eq!(sorted, expected);
        for d in DEFINITIONS {
            if matches!(
                d.family,
                Family::Person | Family::Annotation | Family::Teaming | Family::Connector
            ) || d.key == "legend"
            {
                assert!(!d.connectable, "{} is not connectable", d.key);
            }
        }
    }

    #[test]
    fn a_key_with_no_definition_is_not_found() {
        assert!(definition(&KindId::new("nope")).is_none());
    }

    // Spec `shape-definitions` changed by `flowchart-symbols`: "Every kind has one definition in the table".

    #[test]
    fn the_table_holds_53_kinds_35_shown() {
        assert_eq!(DEFINITIONS.len(), 53);
        assert_eq!(DEFINITIONS.iter().filter(|d| d.in_palette).count(), 35);
        assert_eq!(DEFINITIONS.iter().filter(|d| !d.in_palette).count(), 18);
        assert!(get("frame").in_palette);
    }

    /// "The frame is a marker hit on its line that is never contained".
    #[test]
    fn the_frame_is_a_marker_hit_on_its_line_that_is_never_contained() {
        let d = get("frame");
        assert_eq!(d.name_key, "kind.frame");
        assert_eq!(d.family, Family::Frame);
        assert!(!d.role.contains);
        assert!(!d.role.contained);
        assert_eq!(d.role.hit, HitArea::Band);
        assert!(!d.role.peer);
        assert!(!d.role.footprint);
        assert_eq!((d.layer, d.legacy_layer), (10, 10));
        assert!(!d.style.shadow);
        assert!(!d.rotatable);
        assert!(!d.connectable);
        assert_eq!(d.legend_heading, None);
        assert!(d.in_palette);
        assert!(!d.legacy);
        assert_eq!(d.text, None);
        assert_eq!(d.draw, None);
        assert_eq!(d.primitive, Primitive::Rect);
        assert_eq!(
            d.default_size,
            Size {
                w: 1280.0,
                h: 720.0
            }
        );
        let resize = d.resize.expect("the frame is resizable");
        assert_eq!(resize.min_w, 160.0);
        assert!(resize.corners_only);
        assert_eq!(resize.keep_ratio, None);
        assert!(!resize.keep_own_ratio);
        assert_eq!(
            d.frame,
            Some(FrameSpec {
                default_height: 720.0,
                min_width: 160.0,
                band: 6.0,
            })
        );
    }

    /// "Every definition but the connector and the frame casts the shadow".
    #[test]
    fn every_definition_but_the_connector_and_the_frame_casts_the_shadow() {
        assert!(!get("frame").style.shadow);
        for d in DEFINITIONS {
            assert_eq!(
                d.style.shadow,
                !["connector", "frame"].contains(&d.key),
                "{}",
                d.key
            );
        }
    }

    #[test]
    fn only_the_frame_shows_its_corners_only() {
        assert!(get("frame").resize.is_some_and(|r| r.corners_only));
        for d in DEFINITIONS {
            assert_eq!(
                d.resize.is_some_and(|r| r.corners_only),
                d.key == "frame",
                "{}",
                d.key
            );
            assert_eq!(d.frame.is_some(), d.key == "frame", "{}", d.key);
        }
    }

    #[test]
    fn the_frame_is_the_first_row_of_the_table() {
        assert_eq!(DEFINITIONS[0].key, "frame");
        assert!(DEFINITIONS[1..].iter().all(|d| d.layer > 10));
    }

    /// A definition names the text size family of its kind › Every kind with text has a family
    #[test]
    fn every_kind_with_text_has_a_family() {
        let mut named = 0;
        for d in DEFINITIONS {
            let carries = d.text.is_some() || d.frame.is_some() || d.layout.is_some();
            assert_eq!(d.text_family.is_some(), carries, "{}", d.key);
            if d.text_family.is_some() {
                named += 1;
            }
            if let Some(m) = d.marker {
                assert_eq!(m.text_family, TextFamily::MarkerName, "{}", d.key);
            }
        }
        assert_eq!(named, 42);
        assert_eq!(DEFINITIONS.len(), 53);
    }

    /// A definition names the text size family of its kind › The Capability Crew is a Crew title
    #[test]
    fn the_capability_crew_is_a_crew_title() {
        let family = |key: &str| get(key).text_family;
        assert_eq!(family("crewCapability"), Some(TextFamily::CrewTitle));
        assert_eq!(family("crewGovernance"), Some(TextFamily::CrewTitle));
        assert_eq!(family("forumRegional"), Some(TextFamily::ForumTitle));
        assert_eq!(family("baseStronglyAligned"), Some(TextFamily::BaseTitle));
        assert_eq!(family("turfTeamOfTeams"), Some(TextFamily::BaseTitle));
        assert_eq!(family("turf"), Some(TextFamily::BaseTitle));
        assert_eq!(family("avatar"), Some(TextFamily::AvatarName));
        assert_eq!(family("avatarSmiling"), Some(TextFamily::AvatarName));
        assert_eq!(family("postIt"), Some(TextFamily::PostIt));
        assert_eq!(family("text"), Some(TextFamily::FreeText));
        assert_eq!(family("shapeRect"), Some(TextFamily::ShapeLabel));
        assert_eq!(family("connector"), Some(TextFamily::ConnectorLabel));
        assert_eq!(family("frame"), Some(TextFamily::FrameName));
        assert_eq!(family("legend"), Some(TextFamily::Legend));
        assert_eq!(family("image"), None);
        assert_eq!(family("card"), None);
        assert_eq!(family("starMaintenance"), None);
        assert_eq!(family("lifecycleBadge"), None);
        assert_eq!(family("teamSteady"), None);
        assert_eq!(
            get("base").marker.map(|m| m.text_family),
            Some(TextFamily::MarkerName)
        );
    }
}

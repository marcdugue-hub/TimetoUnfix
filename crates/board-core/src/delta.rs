//! What the core returns after each input: only what the page must redraw (design D2).

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use board_model::{Anchor, GroupId, KindId, Shape, ShapeId, TextSizes};

use crate::geometry::Pt;

/// The camera: `screen = (document - (x, y)) * zoom`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Camera {
    pub x: f64,
    pub y: f64,
    pub zoom: f64,
}

impl Default for Camera {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            zoom: 1.0,
        }
    }
}

/// Outline of a selected shape, in document coordinates.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Outline {
    pub id: ShapeId,
    pub kind: KindId,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    /// The angle of the shape in degrees, clockwise, 0 for a kind that does not rotate.
    pub angle: f64,
}

/// The menu a right click asks the page to open (change `board-context-menu`, design D1): the
/// menu of the selection on a shape, the board menu on an empty place.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum MenuTarget {
    Selection,
    Board,
}

/// The command the marker button of the Base toolbar offers for the only selected shape (spec
/// `base-marker`, design D6): the core counts the descendants, the page only renders the slot.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum BaseMarkerCommand {
    /// The Base holds no shape and is not a marker: the button reduces it to 64 by 64.
    Reduce,
    /// The shape is a marker: the button gives it the default size of its kind again.
    Enlarge,
}

/// The rotation handle of the only selected shape, when its kind rotates (`rotation`, design D3):
/// the centre of the handle in document coordinates. Session view data: never a record.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct RotateHandle {
    pub id: ShapeId,
    pub x: f64,
    pub y: f64,
}

/// A connection handle the page draws (connectors-draw, design D6): the shape and the anchor it
/// belongs to, and its centre in document units. Session view data: never in the document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ConnectionHandle {
    pub id: ShapeId,
    pub anchor: Anchor,
    pub x: f64,
    pub y: f64,
}

/// The path handles of the only selected curve connector (edit-bezier-connectors, design D4): its
/// interior knots and the control handles of its curve, each with its index in the route and its
/// point in document units. Session view data: never in the document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PathHandles {
    pub id: ShapeId,
    pub knots: Vec<PathKnot>,
    pub controls: Vec<PathControl>,
    /// The segment handles of a right-angle connector (edit-orthogonal-connectors, design D4),
    /// empty for a curve.
    pub segments: Vec<PathSegment>,
}

/// A segment handle of a right-angle connector: the index of the segment in the route (from the
/// point of that index to the next), the point where its handle is drawn, and its axis.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PathSegment {
    pub index: usize,
    pub x: f64,
    pub y: f64,
    pub horizontal: bool,
}

/// An interior knot of a curve: its index in the route and its point.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PathKnot {
    pub index: usize,
    pub x: f64,
    pub y: f64,
}

/// A control handle of a curve: its index in the route, its point, and the point of the knot or
/// the end it belongs to, where its arm ends.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PathControl {
    pub index: usize,
    pub x: f64,
    pub y: f64,
    pub knot_x: f64,
    pub knot_y: f64,
}

/// The box of a selected group, in document coordinates: the union of the boxes of its shapes,
/// drawn as one dashed outline above the per-shape outlines (design D7).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct GroupOutline {
    pub id: GroupId,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// What the composition palette must know of the selection, so that it decides no rule (design
/// D6): `units` is the number of selected units, `groups` the number of selected groups.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Composition {
    pub units: usize,
    pub groups: usize,
}

/// The selection rectangle or lasso the page draws while the pointer moves, in document
/// coordinates. It is a view of the gesture and never a record.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Brush {
    Rect {
        x: f64,
        y: f64,
        w: f64,
        h: f64,
        /// Shift was held at the press: the shapes the region touches are added to the selection
        /// of before the press, and the page draws its "+" next to the pointer (design D5).
        additive: bool,
        /// The pointer, in document coordinates: where the page draws the marker of an additive
        /// region.
        tip: Pt,
    },
    /// The path of the pointer from the press; the page closes it with a line back to the first
    /// point.
    Lasso {
        points: Vec<Pt>,
        /// Shift was held at the press: the shapes the loop touches are added (design D5).
        additive: bool,
        /// The pointer, in document coordinates (design D5).
        tip: Pt,
    },
}

/// The orientation of a guide (spec `alignment-guides`): a vertical line runs along y, a horizontal
/// line along x.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "lowercase")]
pub enum GuideAxis {
    Vertical,
    Horizontal,
}

/// A guide the page draws as one line, in document coordinates. `at` is the line (x for a vertical
/// guide, y for a horizontal one); `from` and `to` are the ends of the span on the cross axis, the
/// margin of 8 screen pixels already included by the core.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Guide {
    pub axis: GuideAxis,
    pub at: f64,
    pub from: f64,
    pub to: f64,
}

/// The ghost of a palette tile dragged over the board (change `palette-drag-drop`, design D3): the
/// kind and the box the drop would give, in document units. Session view data, never stored.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DropGhost {
    pub kind: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// The box of a shape a size marker is drawn on, in document coordinates.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct GuideBox {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// A size match of a resize (spec `alignment-guides`): `axis` says which size is matched (a vertical
/// axis lives on x and marks a width), `value` is the common size, `boxes` the two shapes it is
/// drawn on.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct SizeGuide {
    pub axis: GuideAxis,
    pub value: f64,
    pub boxes: [GuideBox; 2],
}

/// The box of the selected text box (`text-box`, design D5), in document units from the origin of
/// the shape: the four numbers the page draws the outline and the eight handles with, the stored
/// box or the tight box of an auto label.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextBoxView {
    pub id: ShapeId,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// A page as the page lists it (spec `board-core`, "The page draws the current page only"): its
/// id and its name, nothing of its content.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PageInfo {
    pub id: String,
    pub name: String,
    /// The background color of the page, none for the default (change `page-background`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub background: Option<String>,
    /// The slot of the document colors the background follows.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub background_slot: Option<u8>,
    /// The tool set of the page: the families it hides, per column (change `page-tool-sets`,
    /// design D5). Written only when it hides something.
    #[serde(default, skip_serializing_if = "board_model::HiddenTools::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub hidden_tools: board_model::HiddenTools,
}

/// A slide of the presentation as the panel lists it (spec `presentation`, design D6): the id and
/// the name of its frame (empty when none), the id and the name of the page that holds it, and the
/// box of the frame in document units.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct SlideInfo {
    pub id: String,
    pub name: String,
    pub page: String,
    pub page_name: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Delta {
    /// The page forgets every drawn shape before applying `changed` (a document was seeded).
    pub reset: bool,
    /// The document has changed since its last Save or Open (spec `undo-redo`, design D1): the
    /// shell shows it with a dot in the title of the window.
    pub modified: bool,
    /// Shapes added or modified since the previous delta.
    pub changed: Vec<Shape>,
    /// Ids drawn before that no longer exist.
    pub removed: Vec<ShapeId>,
    /// Paint order, back to front, present only when it changed.
    pub order: Option<Vec<ShapeId>>,
    pub selection: Vec<Outline>,
    pub camera: Camera,
    pub can_undo: bool,
    pub can_redo: bool,
    pub non_overlap: bool,
    /// The member resize rule, independent of `non_overlap`.
    pub member_non_overlap: bool,
    /// The member scaling rule: a resized Base scales its members, independent of the two others.
    pub scale_members: bool,
    /// The soft shadow of every filled shape (spec `shape-shadows`), independent of the rules.
    pub shadows: bool,
    /// The dot grid behind the shapes (spec `grid-snap`), off by default and independent of `snap`.
    pub grid: bool,
    /// The magnet that snaps gestures to the grid, independent of `grid`.
    pub snap: bool,
    /// The kind of the armed creation tool, if any, so that the page marks the pressed button.
    pub tool: Option<String>,
    /// The tool families the current page offers to the session, in order (change
    /// `page-tool-sets`, design D3): on every delta, an empty list offering none.
    pub tools: Vec<board_model::ToolFamily>,
    /// The page draws the eight resize handles around the selected shape: it is the only selected
    /// shape, its kind can be resized, and nothing is being dragged.
    pub handles: bool,
    /// The shape open for editing, so that the page mounts the text editor over it.
    pub editing: Option<ShapeId>,
    /// The page draws the outline and the eight handles of the text box of the only selected
    /// shape: its text is not empty, its kind carries a box, and no text is open.
    pub text_box: Option<TextBoxView>,
    /// The shape under a resize that has started, so that the page can measure its text at the
    /// new width and hand the measure back (`Input::TextMeasured`).
    pub resizing: Option<ShapeId>,
    /// A drag of the selection, or a rectangle or lasso that changes it, is running, so that the
    /// page hides what it shows next to the selected shape (the toolbar of an avatar) until it ends.
    pub dragging: bool,
    /// A connector is being drawn from a connection handle or one of its ends is dragged
    /// (connector-style, design D7), so that the page hides the connector style bar until the
    /// gesture ends.
    pub connecting: bool,
    /// The running gesture may scroll the board near the edge of the board area (change
    /// `drag-edge-scroll`, design D1). Session view data, like `dragging`.
    pub edge_scroll: bool,
    /// The rectangle or lasso being drawn, while a selection by region runs.
    pub brush: Option<Brush>,
    /// The shapes whose drawn text the page must measure and report (`Input::TextExtent`): a kind
    /// that draws its text outside its box, whose text is new. Each shape is listed once per
    /// change of its text.
    pub measure: Vec<ShapeId>,
    /// The units and the selected groups of the selection, so that the page picks the buttons of
    /// the composition palette without knowing the rules (design D6).
    pub composition: Composition,
    /// The one box per selected group, outermost or descended inner, for the dashed outline (design
    /// D7). Recomputed at every delta from the selection, so undo and redo need no rule of their
    /// own.
    pub group_outlines: Vec<GroupOutline>,
    /// The guides to draw while a move or a resize runs (spec `alignment-guides`). Session view
    /// data: never in the document, in the history or in a record, and empty outside a gesture.
    pub guides: Vec<Guide>,
    /// The size markers of a resize that matched the width or the height of another shape.
    pub size_guides: Vec<SizeGuide>,
    /// The alignment guides setting, relayed like the other switches (spec `alignment-guides`).
    pub guides_enabled: bool,
    /// The rotation handle of the only selected shape when its kind rotates, nothing otherwise
    /// (spec `rotation`, design D3). Session view data: never in the document.
    pub rotate: Option<RotateHandle>,
    /// The command of the marker button of the Base toolbar for the only selected shape (spec
    /// `base-marker`, design D6), nothing when the selection is not one Base or when a Base that
    /// holds a shape offers none.
    pub base_marker: Option<BaseMarkerCommand>,
    /// The pages of the document, in order (change `pages-model`, design D9), on every delta.
    pub pages: Vec<PageInfo>,
    /// The id of the current page, the one `changed` and `order` describe.
    pub page: String,
    /// A right click asks for a menu (`stacking-order`, design D5; `board-context-menu`, design
    /// D1): the menu of the selection on a shape, the board menu on an empty place. Transient
    /// session view, only in the delta of that input.
    #[cfg_attr(feature = "ts", tsify(optional))]
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub context_menu: Option<MenuTarget>,
    /// The connection handles to draw (connectors-draw, design D6): the four of the only selected
    /// connectable shape when idle, those of the lit elements while a connector end is dragged.
    pub connection_handles: Vec<ConnectionHandle>,
    /// The slides of the presentation in their order (presentation, design D6), sent when they
    /// differ from the ones sent last (as `order`) and on every reset.
    pub slides: Option<Vec<SlideInfo>>,
    /// The transition of the presentation, `"animated"` or `"cut"`, on every delta, like the
    /// switches.
    pub transition: String,
    /// Some page of the document holds a shape other than frames, the current page or a parked
    /// one (`export-empty-page`, design D1): the page enables the Export button, its key and the
    /// menu entry with it. On every delta, like `pages`.
    pub exportable: bool,
    /// The text sizes of the document (change `text-size-defaults`, design D5), on every delta,
    /// like the switches.
    pub text_sizes: TextSizes,
    /// The outcome of the command this delta answers (change `agent-commands`, design D2), absent
    /// for every other input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub command: Option<crate::commands::CommandOutcome>,
    /// The Post-its and free texts whose text a command or an open set with no page to measure it
    /// (change `agent-commands`, design D15): the page measures each one and answers
    /// `Input::TextFitted`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub fit: Vec<ShapeId>,
    /// The patch of the step this input recorded, undo and redo included, and of the
    /// document-level state it changed (change `shape-patches`, design D2, D3): absent when none.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub patch: Option<board_model::Patch>,
    /// What the selection holds for the lock command (change `shape-lock`, design D3): the page
    /// names the command and hides the style toolbars of a locked selection.
    pub lock_state: crate::editor::lock::LockState,
    /// The path handles to draw (edit-bezier-connectors, design D4): those of the only selected,
    /// unlocked curve connector, absent otherwise and while the label is open or a gesture runs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub path_handles: Option<PathHandles>,
    /// The ghost of a palette tile dragged over the board (change `palette-drag-drop`, design D3),
    /// absent otherwise.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub drop_ghost: Option<DropGhost>,
}

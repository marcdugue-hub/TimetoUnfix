//! Raw input as the page forwards it, unchanged (design D2). The core decides everything.
//!
//! Timestamps are data: the core never reads a clock, so a recorded log replays identically.

use board_model::{
    Dash, DocumentColor, ExportSettings, Fragment, Head, Route, ShapeId, TextSizes, VerticalAlign,
};

use crate::geometry::Pt;
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// Modifier keys at the time of the event. `accel` is Cmd on macOS and Ctrl elsewhere, decided
/// by the host from its platform.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase", default)]
pub struct Mods {
    pub shift: bool,
    pub alt: bool,
    pub ctrl: bool,
    pub meta: bool,
    pub accel: bool,
}

/// One composition command of the palette (`selection-composition`, design D2). The core owns the
/// rules of the reference and of the eight commands; the page sends the key, so that the log holds
/// one variant and not eight.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum ComposeCommand {
    SameWidth,
    SameHeight,
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignTop,
    AlignMiddle,
    AlignBottom,
}

/// One command of the free stack (`stacking-order`, design D4): the page sends the key, so that
/// the log holds one variant and not four.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum StackCommand {
    BringToFront,
    BringForward,
    SendBackward,
    SendToBack,
}

/// One choice of the shape style bar (shape-style, design D2), applied to every selected free shape.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "field", content = "value", rename_all = "camelCase")]
pub enum StyleChange {
    Stroke(Option<String>),
    Fill(Option<String>),
    NoFill(bool),
    Width(f64),
    Dash(Dash),
    Radius(f64),
}

/// One choice of the connector style bar (connector-style, design D4), applied to every selected
/// connector.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "field", content = "value", rename_all = "camelCase")]
pub enum ConnectorStyleChange {
    Stroke(Option<String>),
    Dash(Dash),
    StartHead(Head),
    EndHead(Head),
    Route(Route),
}

/// The height the text of a shape needs at a width, measured by the page (design D4). The core has
/// no layout, so "same height" may only shrink a Post-it or a free text down to a number the page
/// hands over, for the width the command leaves untouched.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextMin {
    pub id: String,
    pub width: f64,
    pub min_height: f64,
}

/// The text size one element takes (change `text-size`, design D2): the target size the page
/// computed (`None` is Auto) and the height it measured for the text at that size.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextSizeChange {
    pub id: ShapeId,
    #[serde(default)]
    pub size: Option<f64>,
    #[serde(default)]
    pub min_height: f64,
}

/// The height one element needs at the new size of its family (change `text-size-defaults`,
/// design D3): measured by the page for the Apply of the text sizes of the document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextHeight {
    pub id: ShapeId,
    pub min_height: f64,
}

/// One picture to place (image-import, design D4): the asset it shows, already in the session, and
/// the natural size of the picture in document units. The core reduces it to the longer side the
/// definition of the image says.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ImageItem {
    pub asset: String,
    pub w: f64,
    pub h: f64,
}

/// How the shapes of one `PlaceImages` call are laid out (unfix-cards, design D4). Absent, the
/// layout is the cascade of the images.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum PlaceLayout {
    /// Each shape 24 units right of and below the one before (the images of an import).
    Cascade,
    /// The whole call shifted by the cascade step for as long as a shape of the same kind has its
    /// center on the place of the call (a card at a time).
    Stack,
    /// Rows and columns centered on the place of the call (a deck of cards).
    Grid,
}

/// One input event. Pointer coordinates are in screen pixels relative to the board.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Input {
    #[serde(rename_all = "camelCase")]
    PointerDown {
        x: f64,
        y: f64,
        button: u8,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    PointerMove { x: f64, y: f64, mods: Mods, t: f64 },
    #[serde(rename_all = "camelCase")]
    PointerUp {
        x: f64,
        y: f64,
        button: u8,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    Wheel {
        x: f64,
        y: f64,
        dx: f64,
        dy: f64,
        mods: Mods,
        t: f64,
    },
    #[serde(rename_all = "camelCase")]
    KeyDown { key: String, mods: Mods, t: f64 },
    #[serde(rename_all = "camelCase")]
    KeyUp { key: String, mods: Mods, t: f64 },
    /// The Legend button (spec `legend`, design D5): inserts the legend at the center of the
    /// `width` by `height` viewport (screen pixels, as `SetCamera` carries it, since the core knows
    /// the camera and not the viewport) as one undo step, or, when the document holds one, selects
    /// it and centers the camera on it at the same zoom, recording nothing. It travels in the log
    /// so that a replay reproduces it.
    #[serde(rename_all = "camelCase")]
    ShowLegend { width: f64, height: f64, t: f64 },
    /// The Import image button and the drop of files (image-import, design D4): places one image
    /// for each item whose asset the session holds, as one undo step, and selects them. The first
    /// is centered on the screen point `at` (a drop) or, with none, on the center of the `width` by
    /// `height` viewport; the others follow 24 units right and down. The assets enter the session
    /// before, through the binding, and no input carries their bytes; an item whose asset the
    /// session lacks is ignored, so a replay of a log that does not hold the bytes places nothing.
    /// `kind` names the kind to create (default `image`; a kind whose definition has no picture
    /// places nothing) and `layout` how the call is laid out (default the cascade), for the cards
    /// of `unfix-cards`; an old log names neither and replays as before.
    #[serde(rename_all = "camelCase")]
    PlaceImages {
        width: f64,
        height: f64,
        #[serde(default)]
        #[cfg_attr(feature = "ts", tsify(optional))]
        at: Option<Pt>,
        images: Vec<ImageItem>,
        #[serde(default)]
        #[cfg_attr(feature = "ts", tsify(optional))]
        kind: Option<String>,
        #[serde(default)]
        #[cfg_attr(feature = "ts", tsify(optional))]
        layout: Option<PlaceLayout>,
        t: f64,
    },
    /// The in-page switch of the Base non-overlap rule. It travels in the log so that replay
    /// reproduces it; it is a document setting, never an undo step.
    #[serde(rename_all = "camelCase")]
    SetNonOverlap { enabled: bool, t: f64 },
    /// The in-page switch of the member resize rule (a resized Crew or Forum stops at another
    /// Base). Independent of `SetNonOverlap`; like it, a document setting and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetMemberNonOverlap { enabled: bool, t: f64 },
    /// The in-page switch of the member scaling rule (a resized Base scales its members). A third
    /// document setting, independent of the two others and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetScaleMembers { enabled: bool, t: f64 },
    /// The in-page switch of the shadows of the shapes (spec `shape-shadows`). A fourth document
    /// setting, independent of the three rules and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetShadows { enabled: bool, t: f64 },
    /// The in-page switch of the dot grid (spec `grid-snap`). A document setting, independent of
    /// the others, and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetGrid { enabled: bool, t: f64 },
    /// The in-page switch of the magnet that snaps gestures to the grid (spec `grid-snap`). Off by
    /// default, independent of `SetGrid`, and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetSnap { enabled: bool, t: f64 },
    /// The in-page switch of the alignment guides (spec `alignment-guides`). A document setting, on
    /// by default, independent of the others, and never an undo step.
    #[serde(rename_all = "camelCase")]
    SetGuides { enabled: bool, t: f64 },
    /// The three properties of the document (spec `document-properties`, design D2): its title and
    /// its author, written into the manifest of the file, and its free description, written into
    /// the document JSON. An absent value is a field the user left empty; the page trims and sends
    /// nothing for it. One input for one Apply, a setting like the switches: it records no history
    /// entry and leaves the undo and redo stacks as they are.
    #[serde(rename_all = "camelCase")]
    SetDocumentProperties {
        #[serde(default)]
        title: Option<String>,
        #[serde(default)]
        author: Option<String>,
        #[serde(default)]
        description: Option<String>,
        t: f64,
    },
    /// The language of the interface of the document (spec `i18n`, `document-file` and
    /// `undo-redo`): one of the two codes `fr` and `en`, sent by the language control of the
    /// toolbar. A setting of the document like the switches: it records no history entry, clears no
    /// redo stack and leaves every shape and the session as they are. A code the core does not know
    /// is ignored, so a page that sent a wrong value could not corrupt a document.
    #[serde(rename_all = "camelCase")]
    SetDocumentLanguage { language: String, t: f64 },
    /// The choices of the Export dialog (spec `export` and `document-file`, design D9): the four
    /// values the document records, or `None` to record none. A setting of the document like the
    /// language: it records no history entry, clears no redo stack, changes no shape, selection or
    /// camera, and does not mark the document as modified by itself.
    #[serde(rename_all = "camelCase")]
    SetExport {
        #[serde(default)]
        settings: Option<ExportSettings>,
        t: f64,
    },
    /// Arms the creation tool for a kind, or disarms it with `None`. Session state like the
    /// selection: it travels in the log so that replay reproduces it, and is never an undo step.
    #[serde(rename_all = "camelCase")]
    SetTool { kind: Option<String>, t: f64 },
    /// Zooms to `level` (a fraction: `1.0` is 100 %) about the screen point `(x, y)`: the
    /// document point under it stays there. The level is kept within 5 % .. 800 %. Camera state,
    /// like the wheel: never an undo step. The page records it, so a replay reproduces the camera.
    #[serde(rename_all = "camelCase")]
    ZoomTo { level: f64, x: f64, y: f64, t: f64 },
    /// Places the document point `(center_x, center_y)` at the centre of a `width` by `height`
    /// viewport at `zoom`, kept within the same bounds. Camera state like `ZoomTo`; the next
    /// change frames its starter document with it.
    #[serde(rename_all = "camelCase")]
    SetCamera {
        center_x: f64,
        center_y: f64,
        zoom: f64,
        width: f64,
        height: f64,
        t: f64,
    },
    /// The page measured the text of a shape: at `width` it needs `min_height` at the smallest
    /// font size. The layout is the one thing the core cannot compute (it depends on the fonts of
    /// the machine), so it arrives as data, and a recorded session replays with no layout engine
    /// (rich-post-it, design D4).
    #[serde(rename_all = "camelCase")]
    TextMeasured {
        id: String,
        width: f64,
        min_height: f64,
        t: f64,
    },
    /// The edit session of the page ends: this is the text of the shape open for editing, as the
    /// page's editor wrote it, and `min_height` the height it needs at the smallest font size at
    /// the width of the shape. The core stores the canonical text, grows the height if needed and
    /// records one history entry (rich-post-it, design D3).
    #[serde(rename_all = "camelCase")]
    CommitText {
        text: String,
        min_height: f64,
        t: f64,
    },
    /// The face of the only selected avatar (a file stem of the set of faces). One history entry;
    /// nothing for another kind, for a selection of two, or for the face it already has
    /// (avatar-smileys, design D2).
    #[serde(rename_all = "camelCase")]
    SetAvatarFace { face: String, t: f64 },
    /// The role of the only selected avatar: Lead (`true`) or Member. Same rules as the face.
    #[serde(rename_all = "camelCase")]
    SetAvatarLead { lead: bool, t: f64 },
    /// The kind of the only selected Base (base-toolbar, design D2): a key of the table whose
    /// definition has the container role. One history entry; nothing for another kind, for two
    /// shapes, for a gesture in progress, or for the kind the Base already has.
    #[serde(rename_all = "camelCase")]
    SetBaseKind { kind: String, t: f64 },
    /// The type of the only selected Turf (spec `shape-toolbar`, palette-reorg design D5): a key of
    /// the four Turf types. It changes the kind in place, as one history entry; nothing for another
    /// kind, for the legacy `turf` kind as a target, for two shapes, for a gesture in progress, or
    /// for the type the Turf already has. The old `turf` kind is converted by it.
    #[serde(rename_all = "camelCase")]
    SetTurfKind { kind: String, t: f64 },
    /// The type of the only selected Investment Horizon star (spec `investment-stars`, design D5):
    /// a key of the four star kinds. It changes the kind in place, as one history entry; nothing
    /// for another kind, for two shapes, for a gesture in progress, or for the type the star
    /// already has.
    #[serde(rename_all = "camelCase")]
    SetStarKind { kind: String, t: f64 },
    /// The type of the only selected Teaming Option stamp (spec `teaming-options`, design D5): a key
    /// of the four team kinds. It changes the kind in place, as one history entry; nothing for
    /// another kind, for two shapes, for a gesture in progress, or for the type the stamp already
    /// has.
    #[serde(rename_all = "camelCase")]
    SetTeamKind { kind: String, t: f64 },
    /// The number of a lifecycle badge (spec `lifecycle-badges`, design D3): the shape keeps its id,
    /// its place, its size and its parent, and only its number changes, as one history entry.
    /// Nothing for a shape that is not a badge, for 0, for a gesture in progress, or for the number
    /// the badge already has.
    #[serde(rename_all = "camelCase")]
    SetBadgeNumber { id: ShapeId, number: u32, t: f64 },
    /// The fill of the only selected shape whose kind takes it from the shape (spec `post-it`,
    /// base-toolbar design D1, postit-colors design D1): the fill of a Base, and the colour of a
    /// Post-it. Its value is a color, or no fill when absent or empty; the fill source of the
    /// definition decides which kinds accept it (postit-colors, design D2). One history entry;
    /// nothing for another kind, for two shapes, for a gesture in progress, during an open text,
    /// or for the fill the shape already holds.
    #[serde(rename_all = "camelCase")]
    SetFill {
        #[serde(default)]
        fill: Option<String>,
        t: f64,
    },
    /// The colour of the disc behind the pictogram of the only selected shape (spec `shape-toolbar`,
    /// design D2): a colour, or the default white when absent, empty or white. One history entry;
    /// nothing for a kind without a pictogram, for two shapes, for a gesture in progress, or for
    /// the colour the shape already has.
    #[serde(rename_all = "camelCase")]
    SetIconFill {
        #[serde(default)]
        fill: Option<String>,
        /// A slot of the document colours (change `document-colors`, design D2), ignored for now.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        slot: Option<u8>,
        t: f64,
    },
    /// The font of the only selected shape whose kind carries text (spec `text-style`, design D2):
    /// a key the page knows, or none for the system font. `min_height` is the height the page
    /// measured for the new font, applied by the rule of `CommitText` for a Post-it or a free text;
    /// it is ignored when missing, not finite or not positive. One history entry; nothing for two
    /// shapes, for a gesture in progress, for a kind with no text, or for the current font. Unlike
    /// `SetIconFill` it is accepted while a text is open, so that the choice shows at once.
    #[serde(rename_all = "camelCase")]
    SetFont {
        #[serde(default)]
        font: Option<String>,
        #[serde(default)]
        min_height: f64,
        t: f64,
    },
    /// The colour of the text of the only selected shape whose kind carries text: a colour, or
    /// Automatic when absent or empty. Same rules as `SetFont`, and a colour never changes a
    /// height.
    #[serde(rename_all = "camelCase")]
    SetTextColor {
        #[serde(default)]
        color: Option<String>,
        /// A slot of the document colours (change `document-colors`, design D2), ignored for now.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        slot: Option<u8>,
        t: f64,
    },
    /// The vertical alignment of the label of the only selected shape whose kind offers one (spec
    /// `text-style`, design D5). One history entry; nothing for a kind that offers none, a marker,
    /// two shapes, a gesture in progress, or the alignment the shape already has. Accepted while a
    /// text is open, like `SetFont`.
    #[serde(rename_all = "camelCase")]
    SetVerticalAlign { value: VerticalAlign, t: f64 },
    /// The imposed text size of the selected elements that carry text (spec `text-style`, change
    /// `text-size`, design D2): one change per element. One history entry.
    #[serde(rename_all = "camelCase")]
    SetTextSize {
        changes: Vec<TextSizeChange>,
        t: f64,
    },
    /// The marker button of the Base toolbar, first state (spec `base-marker`, design D6): sets the
    /// size of the only selected Base to 64 by 64 around its centre, where it is a marker. One
    /// history entry, with the place in the paint order and the parent it takes then; nothing for a
    /// Base that holds a shape, for a marker, for two shapes or for a gesture in progress.
    #[serde(rename_all = "camelCase")]
    ReduceToMarker { t: f64 },
    /// The marker button of the Base toolbar, second state (design D6): gives a marker the default
    /// size of its kind around its centre, where it is a Base again, subject to the stop at the
    /// threshold when the rule is on. One history entry; nothing for a Base that is not a marker.
    #[serde(rename_all = "camelCase")]
    EnlargeBase { t: f64 },
    /// What Enter does: opens the text of the only selected shape. The Name button of a toolbar
    /// sends it, so that the log does not say a key was pressed that was not.
    #[serde(rename_all = "camelCase")]
    EditSelection { t: f64 },
    /// What the Delete key does: deletes the selection. The Delete button of a toolbar sends it.
    #[serde(rename_all = "camelCase")]
    DeleteSelection { t: f64 },
    /// A second finger landed during a press (spec `touch-input`, design D4): cancels the press in
    /// progress as Escape cancels a gesture, and does nothing when no press is open.
    #[serde(rename_all = "camelCase")]
    CancelPress { t: f64 },
    /// The Undo button of the touch toolbar: what Cmd/Ctrl+Z does.
    #[serde(rename_all = "camelCase")]
    Undo { t: f64 },
    /// The Redo button of the touch toolbar: what Cmd/Ctrl+Shift+Z does.
    #[serde(rename_all = "camelCase")]
    Redo { t: f64 },
    /// The reset button of the text box (spec `text-box`, design D7): removes the `textBox` field
    /// of the only selected shape, one history entry; nothing without a box or for two shapes.
    #[serde(rename_all = "camelCase")]
    ResetTextBox { t: f64 },
    /// One choice of the shape style bar (shape-style, design D2 and D3).
    #[serde(rename_all = "camelCase")]
    SetShapeStyle {
        change: StyleChange,
        #[serde(default)]
        preview: bool,
        /// A slot of the document colours (change `document-colors`, design D2), ignored for now.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        slot: Option<u8>,
        t: f64,
    },
    /// The six slots of the document colours as the Properties dialog leaves them, written on Apply
    /// (change `document-colors`, design D3).
    #[serde(rename_all = "camelCase")]
    SetDocumentColors { colors: Vec<DocumentColor>, t: f64 },
    /// The undoable part of an Apply of the Properties dialog (change `text-size-defaults`,
    /// design D3): the document colours and the text sizes as the dialog leaves them (`None` for
    /// a part the Apply leaves alone), with the heights the page measured for the elements of a
    /// changed family. One history entry that belongs to no page.
    #[serde(rename_all = "camelCase")]
    ApplyDocumentStyle {
        #[serde(default)]
        #[cfg_attr(feature = "ts", tsify(optional))]
        colors: Option<Vec<DocumentColor>>,
        #[serde(default)]
        #[cfg_attr(feature = "ts", tsify(optional))]
        text_sizes: Option<TextSizes>,
        #[serde(default)]
        heights: Vec<TextHeight>,
        t: f64,
    },
    /// Reset path of the connector style bar (edit-bezier-connectors, design D7): every selected
    /// connector drops its manual path, one step.
    ResetPath { t: f64 },
    /// One choice of the connector style bar (connector-style, design D4).
    #[serde(rename_all = "camelCase")]
    SetConnectorStyle {
        change: ConnectorStyleChange,
        /// A slot of the document colours (change `document-colors`, design D2), ignored for now.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        slot: Option<u8>,
        t: f64,
    },
    /// One composition command of the palette (`selection-composition`, design D2): align or give
    /// the same size to the two or more selected shapes, from the first selected one. One history
    /// entry; nothing while a gesture runs or a text is open. `text_mins` carries the height the
    /// page measured for each selected Post-it or free text, as data (design D4).
    #[serde(rename_all = "camelCase")]
    Compose {
        command: ComposeCommand,
        #[serde(default)]
        text_mins: Vec<TextMin>,
        t: f64,
    },
    /// What the paste command does: puts the copies of `fragment` where the screen point `(x, y)`
    /// is. The page read the fragment from the clipboard; it travels in the log as data, like
    /// `TextMeasured`, so that a recorded session replays with no clipboard and no codec. Ignored
    /// while a text is open or a gesture runs.
    #[serde(rename_all = "camelCase")]
    Paste {
        fragment: Fragment,
        x: f64,
        y: f64,
        t: f64,
    },
    /// What the paste command does with a text that this application did not copy
    /// (`clipboard`, "Pasting what this application did not copy"): a free text of this `text`,
    /// which the page got in its canonical form from the core, centered on the screen point
    /// `(x, y)`, as high as `min_height`, the height the page measured for it at the width of the
    /// kind. It goes through the code path of `Paste`, so the place, the parent, the selection, the
    /// one undo step and the cascade are those of a paste of shapes. The text travels in the log as
    /// data, so that a recorded session replays with no clipboard. Ignored while a text is open or
    /// a gesture runs.
    #[serde(rename_all = "camelCase")]
    PasteText {
        text: String,
        min_height: f64,
        x: f64,
        y: f64,
        t: f64,
    },
    /// A right click at the screen point `(x, y)` (`stacking-order`, design D5): the selection
    /// becomes what a click there would select unless it already holds the pressed shape, and the
    /// delta asks the page for the context menu when the press hit a shape. Never a history entry.
    /// Ignored while a gesture runs or a text is open.
    #[serde(rename_all = "camelCase")]
    ContextPress { x: f64, y: f64, t: f64 },
    /// One command of the free stack on the free elements of the selection (`stacking-order`,
    /// design D4): one history entry when the order changes, nothing otherwise. Ignored while a
    /// gesture runs or a text is open.
    #[serde(rename_all = "camelCase")]
    Arrange { command: StackCommand, t: f64 },
    /// Group the selected units into one new group (`groups`, design D3): Cmd+G on macOS, Ctrl+G
    /// elsewhere, and the Group button of the composition palette. One history entry; nothing with
    /// fewer than two units, during a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    GroupUnits { t: f64 },
    /// Remove one level of every selected group (`groups`, design D3): Cmd+Shift+G on macOS,
    /// Ctrl+Shift+G elsewhere, and the Ungroup button of the palette. One history entry; nothing
    /// with no selected group, during a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    UngroupUnits { t: f64 },
    /// The lock command on the selection (change `shape-lock`, design D3): `None` toggles (locks
    /// when the selection holds an unlocked element, unlocks otherwise), `Some` sets. One history
    /// entry when an element changes, nothing otherwise.
    #[serde(rename_all = "camelCase")]
    SetLocked { locked: Option<bool>, t: f64 },
    /// The page measured the drawn `text` of shape `id`: its letters take `width` by `height`
    /// document units (the width cut at the text area). Like `TextMeasured` it is data in the log,
    /// because the core has no layout. The core keeps it as transient state to hit-test the text
    /// that a kind draws outside its box. It is not in the document and not an undo step
    /// (avatar-smileys, design D10).
    #[serde(rename_all = "camelCase")]
    TextExtent {
        id: String,
        text: String,
        width: f64,
        height: f64,
        t: f64,
    },
    /// The new name of a frame (spec `frames`, design D7): trimmed, cut at 80 characters, an empty
    /// result keeping the former name; one undo step when it changes. It also closes the field.
    #[serde(rename_all = "camelCase")]
    RenameFrame { id: String, name: String, t: f64 },
    /// The frame ratio of the document, `"16:9"` or `"4:3"` (spec `frames`, design D11): a setting
    /// like the switches, never an undo step; any other value is ignored.
    #[serde(rename_all = "camelCase")]
    SetFrameRatio { ratio: String, t: f64 },
    /// Moves the slide `id` to the position `index` of the sequence of the presentation, 0 for the
    /// first, clamped to the last (spec `presentation`, design D3). One undo step that belongs to no
    /// page; nothing for an id that names no slide or a move that leaves the slide in place.
    /// Ignored during a gesture.
    #[serde(rename_all = "camelCase")]
    ReorderSlide { id: String, index: usize, t: f64 },
    /// The transition of the presentation, `"animated"` or `"cut"` (spec `presentation`, design
    /// D5): a setting like the frame ratio, never an undo step; any other value is
    /// ignored.
    #[serde(rename_all = "camelCase")]
    SetTransition { transition: String, t: f64 },
    /// The page measured the drawn name of a frame: `width` by `height` screen pixels (spec
    /// `frames`, design D4). Data of the log, like `TextExtent`. Stub (frames, task 6.1): ignored.
    #[serde(rename_all = "camelCase")]
    NameExtent {
        id: String,
        name: String,
        width: f64,
        height: f64,
        t: f64,
    },
    /// Makes the page `id` current (spec `pages`, "Switching the current page", design D4). Not an
    /// undo step and not a change of the document: session state like the camera. Ignored during a
    /// gesture, with a text open, for an unknown page and for the current page.
    #[serde(rename_all = "camelCase")]
    SwitchPage { id: String, t: f64 },
    /// Adds an empty page at the end of the list and makes it current (spec `pages`, "Creating a
    /// page", design D6): named `name`, cleaned by the rule of the names, or "Page N" by its
    /// position. One undo step. Ignored during a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    CreatePage {
        #[serde(default)]
        name: Option<String>,
        t: f64,
    },
    /// Gives the page `id` a new name, cleaned by the rule of the names (spec `pages`, "Renaming a
    /// page", design D6). One undo step; nothing for an unknown page or the same name. Ignored
    /// during a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    RenamePage { id: String, name: String, t: f64 },
    /// Moves the page `id` to the position `index` of the list, 0 for the first, clamped to the
    /// last (spec `pages`, "Reordering the pages", design D6). One undo step; nothing for an
    /// unknown page or a move that leaves the page where it is. Ignored during a gesture or with a
    /// text open.
    #[serde(rename_all = "camelCase")]
    ReorderPage { id: String, index: usize, t: f64 },
    /// Removes the page `id` with its shapes and groups (spec `pages`, "Deleting a page", design
    /// D6). The last page is refused. One undo step. Ignored during a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    DeletePage { id: String, t: f64 },
    /// Inserts a copy of the page `id` right after it, its shapes and groups under new ids, and
    /// makes it current (spec `pages`, "Duplicating a page", design D6). Named `name`, which the
    /// page sends translated, or "<name> copy". One undo step. Ignored during a gesture or with a
    /// text open.
    #[serde(rename_all = "camelCase")]
    DuplicatePage {
        id: String,
        #[serde(default)]
        name: Option<String>,
        t: f64,
    },
    /// Appends the pending template page (`Editor::take_template_page`) at the end of the list,
    /// under new ids, and makes it current (spec `pages`, "Inserting a template page", change
    /// `insert-page-template`, design D2). One undo step. Ignored during a gesture, with a text
    /// open, or without a pending template.
    #[serde(rename_all = "camelCase")]
    InsertTemplatePage { t: f64 },
    /// Sets the background color of the page `page` (spec `pages`, "Setting the background color
    /// of a page from its menu", change `page-background`, design D2): the hex of the document
    /// color `slot`, with a reference to it, when a slot is given; otherwise `color`, a hex, or
    /// the default when none. One undo step that belongs to that page; nothing for an unknown
    /// page, an invalid hex, an empty slot or the background the page already has. Ignored during
    /// a gesture or with a text open.
    #[serde(rename_all = "camelCase")]
    SetPageBackground {
        page: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        color: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        slot: Option<u8>,
        t: f64,
    },
    /// Shows or hides the family `family` in the column `column` of the tool set of the page
    /// `page` (change `page-tool-sets`, design D2).
    #[serde(rename_all = "camelCase")]
    SetPageTools {
        page: String,
        column: board_model::ToolColumn,
        family: board_model::ToolFamily,
        shown: bool,
        t: f64,
    },
    /// The column of the tool set this session follows (change `page-tool-sets`, design D3):
    /// `owner`, `participants`, or none for a session offered no family. Session state.
    #[serde(rename_all = "camelCase")]
    SetToolColumn {
        column: Option<board_model::ToolColumn>,
        t: f64,
    },
    /// A command of the command language (change `agent-commands`, design D2): applied as one undo
    /// step, or refused with no change. It travels in the log so that a replay reproduces it.
    #[serde(rename_all = "camelCase")]
    Command {
        command: Box<crate::commands::Command>,
        t: f64,
    },
    /// The heights the page measured for the texts a delta listed in `fit` (change
    /// `agent-commands`, design D15): each listed shape grows to at least its height, in the step
    /// of the command that set its text, or with no step after an open.
    #[serde(rename_all = "camelCase")]
    TextFitted { heights: Vec<TextHeight>, t: f64 },
    /// The shapes another participant of an online board changed (collab-spike, design D5): each
    /// record of `put` replaces or joins the current page (a new id on top of the paint order),
    /// each id of `delete` leaves it and the selection. No rule is applied and no history entry is
    /// recorded: the sender's editor applied the rules, and Undo only touches own gestures.
    #[serde(rename_all = "camelCase")]
    RemoteShapes {
        put: Vec<board_model::Shape>,
        delete: Vec<ShapeId>,
        t: f64,
    },
    /// The author seed of the session (change `author-scoped-ids`, design D1): while set, the
    /// ids this session issues take the form `"{kind}-{seed}-{n}"`, so that two sessions never
    /// issue the same id. A seed is 1 to 16 characters of `[a-z0-9]` starting with `[a-z]`; any
    /// other seed is ignored; `None` clears it. Session state, never a record.
    #[serde(rename_all = "camelCase")]
    SetAuthorSeed { seed: Option<String>, t: f64 },
    /// A patch another participant made, with the sequence number the server gave it (change
    /// `shape-patches`, design D6): applied as written, with no rule, no history entry and no patch
    /// of its own.
    #[serde(rename_all = "camelCase")]
    RemotePatch {
        patch: board_model::Patch,
        seq: u64,
        t: f64,
    },
    /// The board turns read-only while an online page has lost its connection (change
    /// `online-client`, design D4). Session state, never a record.
    #[serde(rename_all = "camelCase")]
    SetReadOnly { on: bool, t: f64 },
    /// The elements another participant of an online board holds by its selection (change
    /// `presence`, design D5): they are neither selectable nor changeable here. Session state,
    /// never a record; an empty list releases them all.
    #[serde(rename_all = "camelCase")]
    SetHeld { ids: Vec<ShapeId>, t: f64 },
    /// The pointer of a palette tile dragged over the board (change `palette-drag-drop`, design
    /// D3), in board screen pixels: the ghost of `kind` follows it. Session state, never a record.
    #[serde(rename_all = "camelCase")]
    PaletteDrag {
        kind: String,
        x: f64,
        y: f64,
        mods: Mods,
        t: f64,
    },
    /// The release of a palette tile over the board (change `palette-drag-drop`, design D3): one
    /// element of `kind` is created there as a click placement creates it, plus the guides.
    #[serde(rename_all = "camelCase")]
    PaletteDrop {
        kind: String,
        x: f64,
        y: f64,
        mods: Mods,
        t: f64,
    },
    /// A palette drag left the board, was cancelled or released elsewhere (change
    /// `palette-drag-drop`, design D3): the ghost goes, nothing is recorded.
    #[serde(rename_all = "camelCase")]
    PaletteDragEnd { t: f64 },
    /// Drops the selection, with no step (change `presence`, design D10): the page of an online
    /// board whose hold the server ended. Session state, never a record.
    #[serde(rename_all = "camelCase")]
    ClearSelection { t: f64 },
}

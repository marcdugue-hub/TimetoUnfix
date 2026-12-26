//! The editor: owns the document, the history and the session state (selection, camera,
//! gesture in progress), and turns raw input into document changes.
//!
//! Constants below implement the requirements named next to them. The values come from the
//! interaction catalog in `docs/research/tldraw-ergonomics.md` and are ours to change.

use std::collections::{BTreeMap, BTreeSet};

use self::avatars::Extent;
use self::resizing::Resizing;
use self::text_edit::Click;
use crate::brush::Path;
use crate::delta::{Camera, Composition, Delta, DropGhost, GroupOutline, Guide, Outline};
use crate::geometry::{
    Bounds, BoxSpec, Part, Poly, Pt, TranslateClamp, circle_polygon, diamond_polygon,
    distance_to_outline, ellipse_polygon, point_in_convex, polygon_bounds, pt, rect_polygon,
    triangle_polygon,
};
use crate::grid;
use crate::groups;
use crate::guides;
use crate::history::{Entry, History, Op};
use crate::input::{Input, Mods};
use crate::membership::{
    base_owner, carried_by, closure, contained, effective_role, in_footprint, is_marker,
    left_behind, parent_for as parent_at,
};
use crate::resize::Handle;
use crate::rotation;
use board_model::{
    AssetRef, Document, DocumentProperties, ExportSettings, Group, HitArea, KindId, Primitive,
    Settings, Shape, ShapeId, ToolColumn, ToolFamily, definition,
};

/// Screen pixels the pointer must travel before a press becomes a drag
/// (`board-interaction`, Pointing before dragging). The page reads it for a palette drag through
/// the binding (change `palette-drag-drop`, design D4).
pub const DRAG_DISTANCE: f64 = 4.0;
/// Screen pixels around a Base outline, or a member, that still count as a hit
/// (`board-interaction`, Selecting shapes).
const HIT_MARGIN: f64 = 3.0;
/// Screen pixels on each side of the outline of a free shape with no fill that hit it (shape-style,
/// design D5): a band of about 8 pixels.
const TRANSPARENT_BAND: f64 = 4.0;
/// Screen pixels on each side of the line of a connector that hit it (connectors-model, design D8):
/// a band of about 8 pixels.
const LINE_BAND: f64 = 4.0;
/// Zoom bounds (`board-interaction`, Camera).
const ZOOM_MIN: f64 = 0.05;
const ZOOM_MAX: f64 = 8.0;
/// Zoom per wheel delta unit, with the delta limited to one notch.
const ZOOM_SPEED: f64 = 0.005;
/// A press of an arrow key that the non-overlap clamp leaves this close to its start moves
/// nothing (`board-interaction`, "The arrow keys move the selection"): the clamp stops at contact
/// by bisection, and what it leaves of a one-unit step is a fraction of a document unit.
const NUDGE_EPSILON: f64 = 1e-4;
const WHEEL_NOTCH: f64 = 100.0;

#[derive(Debug)]
struct Pointing {
    /// The shape under the press, or `None` for the canvas.
    target: Option<ShapeId>,
    press_screen: Pt,
    press_doc: Pt,
    /// Time of the press, for the double click.
    press_t: f64,
    /// Shift was held at the press: it is a selection command and never part of a double click.
    shift: bool,
    /// Shift-press on a shape: the unit to toggle when the press is released as a click, and
    /// whether its shapes leave the selection (design D2). A drag starts the additive rectangle
    /// instead and drops the toggle.
    toggle: Option<Toggle>,
    /// Alt-press on a shape: the set to duplicate, read at the press — the selection when the
    /// pressed shape belongs to it, the pressed shape alone otherwise (design D3). A drag past
    /// the threshold inserts the copies and moves them; a release before it is a plain click.
    duplicate: Option<Vec<ShapeId>>,
    /// Press on an already selected shape: a click without a drag goes down one level, from the
    /// selection itself (`groups::click_selection`), so that a drag still moves the whole unit.
    descend: bool,
    /// The region the press starts whatever it hits: Shift starts a rectangle anywhere, Control a
    /// lasso (design D1). Read at the press only, like the other modifiers.
    forced: Option<BrushKind>,
    /// The selection before the press, which Escape gives back during a brush and Shift keeps.
    before: Vec<ShapeId>,
    /// The press landed inside the selected text box: a drag moves the box, not the shape.
    inside_text_box: bool,
    /// A release under the drag distance selects the text box of the pressed shape.
    selects_text_box: bool,
    /// An Alt press (without Shift) on the line of the curve that shows its path handles: a
    /// release under the drag distance inserts a knot there (edit-bezier-connectors, design D3).
    insert_knot: bool,
}

/// The unit a Shift press toggles when it is released as a click (`groups`, design D2).
#[derive(Debug)]
struct Toggle {
    /// Every shape of the outermost group of the pressed shape.
    shapes: Vec<ShapeId>,
    /// True when all of them are selected already: the release removes them.
    remove: bool,
}

/// A duplicate drag (`board-interaction`, design D3): the copies inserted at the first move, the
/// existing drag of the selection on them, and what Escape gives back.
#[derive(Debug)]
struct Duplicating {
    translating: Translating,
    /// The ids of the copies.
    ids: Vec<ShapeId>,
    /// The document and the selection as they were before the insertion: Escape restores them,
    /// ids included.
    document: Document,
    selection: Vec<ShapeId>,
    /// The groups before the insertion, for the one step recorded at the drop.
    groups: Vec<Group>,
}

/// A drag inside the selected text box (`editor_text_box.rs`): the box of the shape at the press,
/// the box it had then, and the press point.
#[derive(Debug)]
struct MovingTextBox {
    snapshot: Shape,
    start: board_model::TextBox,
    press_doc: Pt,
}

/// A drag of one handle of the selected text box (`editor_text_box.rs`).
#[derive(Debug)]
struct ResizingTextBox {
    snapshot: Shape,
    start: board_model::TextBox,
    handle: Handle,
    press_screen: Pt,
    started: bool,
}

/// The region a press starts when a modifier forces one: a rectangle with Alt, a lasso with
/// Control (design D2). Control wins when both are held.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum BrushKind {
    Rect,
    Lasso,
}

/// A rectangle or a lasso being drawn from a press on the background (`editor_brush.rs`).
#[derive(Debug)]
struct Brushing {
    before: Vec<ShapeId>,
    /// Shift was held at the press: the shapes of the region are added to `before`.
    shift: bool,
    /// The press point and the pointer, in document coordinates.
    origin: Pt,
    tip: Pt,
    /// The path of a lasso. `None` for a rectangle.
    path: Option<Path>,
}

#[derive(Debug)]
struct Translating {
    press_doc: Pt,
    /// The moved shapes as they were when the drag started.
    snapshot: Vec<Shape>,
    moving: BTreeSet<ShapeId>,
    /// The Crews and Forums a moved Crew or Forum leaves in place, as they were at the press: they
    /// do not move, but their parent is recomputed when the move ends and the change belongs to
    /// its undo step (crews-stay-on-move, design D3).
    stay: Vec<Shape>,
    /// The edited curves outside the moved set whose two ends are attached to moved shapes, as
    /// they were at the press: their knots move by the same offset (edit-bezier-connectors, design
    /// D6), and they belong to the step of the move.
    carried: Vec<Shape>,
    /// Built on the first move that needs the non-overlap rule.
    clamp: Option<TranslateClamp>,
    /// Offset currently applied to the moving shapes.
    accepted: Pt,
    /// The guides of the accepted position (spec `alignment-guides`). Session view data: never a
    /// record, and cleared when the gesture ends.
    guides: Vec<Guide>,
}

/// A press made with a creation tool armed: it creates a shape on release unless it becomes a drag.
#[derive(Debug)]
struct Creating {
    kind: KindId,
    press_screen: Pt,
    press_doc: Pt,
}

/// A free shape being drawn by a drag of its tool (`editor_lifecycle.rs`, shapes-core design D5):
/// the shape is in the document from the first move, with no history entry until the release.
#[derive(Debug)]
struct Drawing {
    kind: KindId,
    press_doc: Pt,
    /// The id of the drawn shape and its place in the paint order.
    id: ShapeId,
    index: usize,
    /// The id counter of the document at the press, which Escape gives back.
    counter: u64,
}

/// A palette tile dragged over the board (change `palette-drag-drop`, design D3): the ghost of the
/// drop and the guides it snaps to, session view data that is never recorded.
#[derive(Debug)]
struct Dropping {
    ghost: DropGhost,
    guides: Vec<Guide>,
}

/// The gesture in progress. A box around a variant would add an allocation on the first move of
/// every drag for no gain: the enum lives in the editor and is moved as a whole.
#[allow(clippy::large_enum_variant)]
#[derive(Debug, Default)]
enum Gesture {
    #[default]
    Idle,
    Creating(Creating),
    /// A free shape drawn by a drag of its tool.
    Drawing(Drawing),
    Pointing(Pointing),
    Translating(Translating),
    /// A duplicate drag: the copies inserted and moved (`board-interaction`, design D3).
    Duplicating(Duplicating),
    Brushing(Brushing),
    /// A press on a handle of the selected shape (see `editor_resize.rs`).
    Resizing(Resizing),
    /// A drag inside the selected text box (see `editor_text_box.rs`).
    MovingTextBox(MovingTextBox),
    /// A drag of a handle of the selected text box.
    ResizingTextBox(ResizingTextBox),
    /// A press on the rotation handle of the selected note (see `editor_rotate.rs`).
    Rotating(rotating::Rotating),
    /// A press on a connection handle (see `editor_connect.rs`).
    Connecting(connect::Connecting),
    /// A press on the label of a connector, which slides it along its line past the threshold
    /// (see `editor_connector_label.rs`).
    SlideLabel(connector_label::SlideLabel),
    /// A press on a knot or a control handle of the selected curve (see
    /// `editor_connector_path.rs`).
    PathDrag(connector_path::PathDrag),
    /// A palette tile dragged over the board (change `palette-drag-drop`, design D3).
    Dropping(Dropping),
    /// Escape was pressed: ignore everything until the pointer is released.
    Canceled,
}

/// The parts of the document that the history does not hold, as they were at the last Save or
/// Open (spec `undo-redo`, design D1): the seven settings, the three properties and the language.
/// Comparing them is what makes a switch turned off and on again leave no marker.
#[derive(Debug, Clone, PartialEq, Default)]
struct Saved {
    settings: Settings,
    properties: DocumentProperties,
    language: Option<String>,
}

/// The column of the tool set a session follows (change `page-tool-sets`, design D3): the Owner
/// column until the host says otherwise, none for a session offered no family.
#[derive(Debug, Clone, Copy)]
struct SessionColumn(Option<ToolColumn>);

impl Default for SessionColumn {
    fn default() -> Self {
        SessionColumn(Some(ToolColumn::Owner))
    }
}

/// Session state lives here, outside the document records, so it can never become an undo step.
#[derive(Debug, Default)]
pub struct Editor {
    doc: Document,
    /// The author seed of the ids this session issues, given by the host (change
    /// `author-scoped-ids`, design D1). Session state: never a record, never an undo step.
    author_seed: Option<String>,
    /// The sequence number of the last remote patch the session applied, 0 when none: the base
    /// version of the patches it makes (change `shape-patches`, design D2). Session state.
    base: u64,
    /// While a gesture runs or a text is open, the shapes it holds so far, and the remote
    /// operations on held shapes kept aside until it ends (change `shape-patches`, design D7).
    /// Session state.
    held: BTreeSet<ShapeId>,
    deferred: Vec<board_model::PatchOp>,
    history: History,
    selection: Vec<ShapeId>,
    camera: Camera,
    /// The kind of the armed creation tool.
    tool: Option<KindId>,
    /// The bytes of the assets the document declares, by identity. Outside the document so that
    /// it stays small across the WASM boundary and in fixtures.
    assets: BTreeMap<String, Vec<u8>>,
    gesture: Gesture,
    /// The shape open for editing. Session state like the selection: never a record.
    editing: Option<ShapeId>,
    /// The shape whose text box is selected (`text-box`, design D4). Session state like the
    /// selection: never a record, and never an undo step.
    text_box: Option<ShapeId>,
    /// The last click on a shape, to recognize a double click.
    last_click: Option<Click>,
    /// The last click on the rotation handle, to recognize the double click that resets the angle.
    last_handle_click: Option<rotating::HandleClick>,
    dirty: BTreeSet<ShapeId>,
    order_dirty: bool,
    reset: bool,
    /// What the page reported about the drawn text of the shapes that ask for it (`TextExtent`),
    /// by shape. Session state, never a record: not saved, not in the history.
    extents: BTreeMap<ShapeId, Extent>,
    /// The drawn size of the name of each frame, in screen pixels, as the page measured it
    /// (`NameExtent`, frames design D4), with the name it was measured for. Session state.
    name_extents: BTreeMap<ShapeId, (String, f64, f64)>,
    /// The text each shape was last listed for in `Delta::measure`, so that it is listed once per
    /// change of its text.
    asked: BTreeMap<ShapeId, String>,
    /// The last paste, for the cascade of a content pasted again at the same centre (`clipboard`,
    /// "Pasting the same copy again cascades"). Session state: never a record.
    paste_repeat: Option<copying::PasteRepeat>,
    /// True in the template editor (change `personal-page-templates`, design D9): a paste leaves
    /// out the frames of the clipboard. Session state, never a record.
    frames_refused: bool,
    /// The template page taken in and not yet inserted (change `insert-page-template`, design
    /// D1): session state, never a record.
    pending_template: Option<board_model::Page>,
    /// The document as the last Save or Open left it, for the parts the history does not hold
    /// (spec `undo-redo`, design D1). Session state, never written and never an undo step.
    saved: Saved,
    /// The camera and the selection each page had when it was left, by page (spec `pages`, design
    /// D4). Session state: never in the document, never saved, dropped at a seed and an open.
    views: BTreeMap<board_model::PageId, pages_edit::PageView>,
    /// The menu a right click asked for since the last delta (`stacking-order`, design D5;
    /// `board-context-menu`, design D1). Session view, never a record.
    context_menu: Option<crate::delta::MenuTarget>,
    /// The free shapes as they were before the first preview of the corner radius slider, while a
    /// drag of it runs (shape-style, design D3). Session state: the commit records one entry from
    /// them, and any other input finalises them first.
    style_preview: Option<Vec<Shape>>,
    /// The sequence of the slides as the history last left it, and the counts of the history
    /// (recorded entries, undos and redos) when it was taken (presentation, design D2): a change of
    /// the sequence made by an input that recorded a step is added to that step. Session state.
    slides_committed: Vec<ShapeId>,
    slides_seen: (u64, u64),
    /// The slides the last delta sent (design D6 of `presentation-sequence`). Session view.
    slides_sent: Vec<crate::delta::SlideInfo>,
    /// The outcome of the command the current input applied, which its delta carries (change
    /// `agent-commands`, design D2). Session state: taken by the next delta.
    command_outcome: Option<crate::commands::CommandOutcome>,
    /// The texts no page measured yet, by shape (change `agent-commands`, design D15): where they
    /// come from, the text they were listed for, and whether a delta listed them already. Session
    /// state, never a record.
    pending_fit: BTreeMap<ShapeId, commands_apply::PendingFit>,
    /// The board is read-only while an online page has lost its connection (change
    /// `online-client`, design D4). Session state, never a record.
    read_only: bool,
    /// The column of the tool set this session follows (change `page-tool-sets`, design D3).
    /// Session state, never a record.
    tool_column: SessionColumn,
    /// The elements another participant of an online board holds (change `presence`, design
    /// D5). Session state, never a record.
    held_by_others: BTreeSet<ShapeId>,
}

fn shape_box(s: &Shape) -> BoxSpec {
    BoxSpec {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        rotation: rotation::shape_radians(s),
    }
}

pub(crate) fn shape_polygon(s: &Shape) -> Poly {
    kind_polygon(&s.kind, &shape_box(s))
}

/// The inner disc is the only filled surface of a ring, and No fill hides it.
fn painted_disc(s: &Shape, inner_ratio: f64) -> Option<Poly> {
    (s.no_fill != Some(true)).then(|| circle_polygon(&shape_box(s), inner_ratio))
}

/// The axis-aligned box of the turned outline of a shape: what a guide, a magnet, a group box and
/// a toolbar read for it (spec `rotation`, design D7). It is the box of the shape when its kind
/// does not rotate.
pub(crate) fn turned_bounds(s: &Shape) -> Bounds {
    polygon_bounds(&shape_polygon(s))
}

/// The unit vector of the four arrow keys, or `None` for another key (`board-interaction`, "The
/// arrow keys move the selection").
fn arrow_offset(key: &str) -> Option<Pt> {
    match key {
        "arrowleft" => Some(pt(-1.0, 0.0)),
        "arrowright" => Some(pt(1.0, 0.0)),
        "arrowup" => Some(pt(0.0, -1.0)),
        "arrowdown" => Some(pt(0.0, 1.0)),
        _ => None,
    }
}

/// The two codes a document may record as the language of its interface (spec `i18n`,
/// `document-file`). They are read exactly as written, with no trimming and no case folding: the
/// application writes them itself, and a file edited by hand is read as written. Any other value is
/// not a language (design D1).
fn known_language(value: &str) -> Option<String> {
    matches!(value, "en" | "fr").then(|| value.to_owned())
}

/// Keeps the language of a document read from a file or a fixture only when it is one of the two
/// codes, so that the invariant "the document records `fr`, `en` or nothing" holds wherever the
/// core is read (design D1).
fn normalize_language(doc: &mut Document) {
    doc.language = doc.language.as_deref().and_then(known_language);
}

/// Makes a document hold at least one page and start on the first one (change `pages-model`,
/// design D1 and D8): a document handed over with no page reads as the one default page, and a
/// current page out of range as the first.
fn settle_pages(doc: &mut Document) {
    if doc.pages.is_empty() {
        doc.pages = board_model::default_pages();
        doc.current_page = 0;
    }
    if doc.current_page >= doc.pages.len() {
        doc.current_page = 0;
    }
    doc.switch_to(0);
}

/// The normalizations of an open, on the current page (design D8 of `pages-model`; each rule
/// keeps its own design note).
fn normalize_page(doc: &mut Document, legacy: bool) {
    // A file whose group data is inconsistent opens with the faulty groups dissolved, without an
    // error: the rule lives here, not in the codec (`groups`, design D10).
    groups::normalize(doc);
    // An angle read outside [0, 360) is brought into that range once, in memory, for a kind that
    // rotates; the value of another kind is kept as written and never drawn (`rotation`, design
    // D1).
    for shape in &mut doc.shapes {
        if definition(&shape.kind).is_some_and(|d| d.rotatable) {
            shape.angle = rotation::normalized(shape.angle.unwrap_or(0.0));
        }
    }
    // Every marker is a circle of the size of its definition, around the center it had, in memory
    // only (spec `document-file`, marker-round design D4).
    crate::membership::normalize_markers(doc);
    // Every marker takes the place its effective layer gives it first, in memory only, so that a
    // file written by hand or by another version draws it in front of the Bases like the others
    // (spec `base-marker`, design D3.3).
    crate::membership::normalize_marker_places(doc);
    // The free elements come after the unFIX elements, and a file written before the free stack
    // has them sorted by the ranks of before, so that it is drawn as it was (spec
    // `stacking-order`, design D9).
    crate::stacking::normalise(doc, legacy);
    // The parents are recomputed once, in memory, from bottom to top; the file is written again
    // only at the next save, with the format unchanged (design D3.4).
    crate::membership::recompute_parents(doc);
    // An attachment the page cannot hold opens as a free end at its point, in memory only
    // (connectors-model, design D11).
    connectors_edit::normalise_ends(doc);
}

/// The polygon of a kind placed in a box: the figure its definition names. Used by the hit test
/// and by the non-overlap clamps, which need a candidate box that no shape holds yet.
pub(super) fn kind_polygon(kind: &KindId, b: &BoxSpec) -> Poly {
    match definition(kind).map(|d| d.primitive) {
        Some(Primitive::Ellipse) => ellipse_polygon(b),
        Some(Primitive::RingWithDisc { .. }) => circle_polygon(b, 1.0),
        // The two polygons of the free shapes (shapes-core, design D2): convex, as the hit test
        // and the brush need.
        Some(Primitive::Diamond) => diamond_polygon(b),
        Some(Primitive::Triangle) => triangle_polygon(b),
        // A star, a lifecycle badge and a team stamp are hit on their whole box and not on their
        // points, their disc or their circle (investment-stars, design D8; lifecycle-badges,
        // design D9; teaming-options, design D4).
        Some(
            Primitive::RoundedRect { .. }
            | Primitive::Rect
            | Primitive::InsetRect { .. }
            | Primitive::Star8
            | Primitive::Badge
            | Primitive::Team { .. }
            | Primitive::Connector,
        )
        | None => rect_polygon(b),
    }
}

impl Editor {
    pub fn new() -> Self {
        Self::default()
    }

    /// Replaces the document. Fixture import: it bypasses every rule and resets the history, the
    /// selection, the tool and the store of assets. The camera is left where it is.
    pub fn seed(&mut self, doc: Document) {
        let mut doc = doc;
        // A language the core does not know is dropped at the boundary, exactly as at open
        // (design D1): the document records `fr`, `en` or nothing wherever it is read.
        normalize_language(&mut doc);
        settle_pages(&mut doc);
        self.replace_session(doc, BTreeMap::new());
    }

    /// Replaces the document with an opened one and starts a fresh session: empty history,
    /// nothing selected, no tool armed, camera at its default position. Returns the full delta.
    /// Reading and checking the file is the codec's work: this is called only on success, so a
    /// refused file never touches the session.
    pub fn open(&mut self, mut doc: Document, assets: BTreeMap<String, Vec<u8>>) -> Delta {
        // A language the core does not know reads as no language (`i18n`, `document-file`): the
        // file is not refused, the window follows the locale of the host, and the next save writes
        // no field.
        normalize_language(&mut doc);
        // The normalizations of a page run once for each page, each seeing its own page only
        // (change `pages-model`, design D8); the names are cleaned by the rule of the names.
        settle_pages(&mut doc);
        // A file with no marker was written before the free stack (spec `stacking-order`).
        let legacy = doc.stack.is_none();
        for index in 0..doc.pages.len() {
            doc.switch_to(index);
            normalize_page(&mut doc, legacy);
            let name = &doc.pages[index].name;
            doc.pages[index].name = crate::pages::clean_page_name(name, index + 1);
        }
        doc.switch_to(0);
        // Every reference is settled once against the slots, in memory, with no step (change
        // `document-colors`, design D9).
        let colors = doc.document_colors.clone();
        for shape in doc
            .shapes
            .iter_mut()
            .chain(doc.pages.iter_mut().flat_map(|p| p.shapes.iter_mut()))
        {
            crate::document_colors::settle_refs(shape, &colors);
        }
        for page in &mut doc.pages {
            crate::document_colors::settle_background(page, &colors);
        }
        doc.stack = Some(board_model::STACK_FORMAT);
        self.replace_session(doc, assets);
        self.camera = Camera::default();
        // The texts of a file no page measured are laid out by the page once (design D15).
        self.fit_after_open();
        self.take_delta()
    }

    fn replace_session(&mut self, doc: Document, assets: BTreeMap<String, Vec<u8>>) {
        self.doc = doc;
        // The routes of the connectors are derived data, computed on every page whatever points
        // the file or the fixture wrote (connectors-model, design D6 and D11).
        connectors_edit::settle_document(&mut self.doc);
        // The size of a legend is the size of its rows, whatever size the file or the fixture wrote
        // (spec `legend`, design D4 and D10), on every page (change `pages-model`, design D8).
        for index in (0..self.doc.pages.len()).rev() {
            self.doc.switch_to(index);
            self.settle_legend();
        }
        // The height of every frame follows the ratio of the document, whatever the file wrote
        // (frames, design D3): derived data, so the open marks nothing modified.
        self.settle_frames();
        // The sequence of the slides is built or cleaned once, with no step (presentation, D2).
        self.reconcile_slides();
        self.slides_committed = self.doc.presentation.clone();
        self.assets = assets;
        self.history.clear();
        self.held.clear();
        self.deferred.clear();
        self.slides_seen = (self.history.recorded(), self.history.travels());
        self.style_preview = None;
        self.saved = self.snapshot_saved();
        self.selection.clear();
        self.tool = None;
        self.gesture = Gesture::Idle;
        self.editing = None;
        self.text_box = None;
        self.last_click = None;
        self.last_handle_click = None;
        self.extents.clear();
        self.asked.clear();
        self.paste_repeat = None;
        self.views.clear();
        self.pending_fit.clear();
        self.history.set_page(self.current_page_id());
        self.dirty = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        self.order_dirty = true;
        self.reset = true;
    }

    /// Stores the bytes of an asset under its identity, once, and declares it in the document
    /// (sorted by id). Not an undo step and not an input: no shape uses assets yet. The identity
    /// is the SHA-256 of the bytes, computed by the caller (the codec crate owns that rule).
    pub fn add_asset(&mut self, id: &str, mime: &str, bytes: Vec<u8>) {
        let size = bytes.len() as u64;
        self.assets.entry(id.to_owned()).or_insert(bytes);
        if let Err(at) = self.doc.assets.binary_search_by(|a| a.id.as_str().cmp(id)) {
            self.doc.assets.insert(
                at,
                AssetRef {
                    id: id.to_owned(),
                    mime: mime.to_owned(),
                    size,
                },
            );
        }
    }

    /// Forgets an asset that no shape of the document uses: the page calls it for an asset it just
    /// added and could not decode, so that a refused file leaves no asset behind (image-import,
    /// design D5). An asset a shape names is kept. Not an undo step.
    pub fn discard_asset(&mut self, id: &str) {
        if self
            .doc
            .shapes
            .iter()
            .any(|s| s.asset.as_deref() == Some(id))
        {
            return;
        }
        self.assets.remove(id);
        self.doc.assets.retain(|a| a.id != id);
    }

    pub fn asset(&self, id: &str) -> Option<&[u8]> {
        self.assets.get(id).map(Vec::as_slice)
    }

    pub fn assets(&self) -> &BTreeMap<String, Vec<u8>> {
        &self.assets
    }

    /// Records the time of the first save in the metadata of the document, unless it is known.
    /// The metadata lives in the manifest of the file, not in the document, and is not a step.
    pub fn record_created_at(&mut self, now: &str) {
        self.doc
            .meta
            .created_at
            .get_or_insert_with(|| now.to_owned());
    }

    /// Allows or refuses frames in this session (change `personal-page-templates`, design D9):
    /// refused, a paste leaves out the frames of the clipboard. Session state, kept across opens.
    pub fn set_frames_allowed(&mut self, on: bool) {
        self.frames_refused = !on;
    }

    /// The kind of the armed creation tool, if any.
    pub fn tool(&self) -> Option<&str> {
        self.tool.as_ref().map(KindId::as_str)
    }

    /// Handles one raw input event and returns what the page must redraw.
    pub fn handle(&mut self, input: Input) -> Delta {
        if let Input::SetReadOnly { on, .. } = input {
            self.read_only = on;
            return self.take_delta();
        }
        if let Input::SetToolColumn { column, .. } = input {
            self.tool_column = SessionColumn(column);
            return self.take_delta();
        }
        if let Input::SetHeld { ids, .. } = input {
            self.set_held(ids);
            return self.take_delta();
        }
        // While read-only (change `online-client`, design D4), every input but a remote change
        // and a page switch runs on a copy kept aside: when it changed the document, the document
        // and the history are given back, the restored shapes are redrawn and no patch is given.
        let exempt = matches!(
            input,
            Input::RemotePatch { .. } | Input::RemoteShapes { .. } | Input::SwitchPage { .. }
        );
        if self.read_only && !exempt {
            return self.handle_on_copy(input, true);
        }
        // An undo or a redo that would change a held element runs on a copy the same way (change
        // `presence`, design D5): its step stays on its stack for after the hold.
        if !self.held_by_others.is_empty()
            && matches!(
                input,
                Input::KeyDown { .. }
                    | Input::Command { .. }
                    | Input::Undo { .. }
                    | Input::Redo { .. }
            )
        {
            return self.handle_on_copy(input, false);
        }
        self.handle_input(input)
    }

    /// Runs an input on a copy kept aside: when it changed the document (read-only) or a held
    /// element, the document and the history are given back, the restored shapes are redrawn and
    /// no patch is given.
    fn handle_on_copy(&mut self, input: Input, read_only: bool) -> Delta {
        let doc = self.doc.clone();
        let history = self.history.clone();
        let slides = (self.slides_committed.clone(), self.slides_seen);
        let mut delta = self.handle_input(input);
        if read_only {
            delta.patch = None;
            if self.doc == doc {
                self.history = history;
                return delta;
            }
        } else if self.held_unchanged(&doc) {
            return delta;
        }
        let touched: Vec<ShapeId> = delta
            .changed
            .iter()
            .map(|s| s.id.clone())
            .chain(delta.removed.iter().cloned())
            .collect();
        self.doc = doc;
        self.history = history;
        (self.slides_committed, self.slides_seen) = slides;
        let held = |id: &ShapeId, doc: &Document| doc.find(id).is_some();
        self.selection.retain(|id| held(id, &self.doc));
        self.drop_held();
        if self.editing.as_ref().is_some_and(|id| !held(id, &self.doc)) {
            self.editing = None;
        }
        if self
            .text_box
            .as_ref()
            .is_some_and(|id| !held(id, &self.doc))
        {
            self.text_box = None;
        }
        self.dirty.extend(touched);
        self.order_dirty = true;
        let mut restored = self.take_delta();
        restored.patch = None;
        restored
    }

    fn handle_input(&mut self, input: Input) -> Delta {
        // A pending preview of the slider is one step before anything else happens (design D3).
        if !matches!(input, Input::SetShapeStyle { .. }) {
            self.finalise_style_preview();
        }
        // While a shape is open the keyboard and the pointer belong to its text. The wheel stays
        // with the board, so that the camera still moves.
        if self.editing.is_some()
            && matches!(
                input,
                Input::PointerDown { .. }
                    | Input::PointerMove { .. }
                    | Input::PointerUp { .. }
                    | Input::KeyDown { .. }
                    | Input::KeyUp { .. }
                    | Input::SetAvatarFace { .. }
                    | Input::SetAvatarLead { .. }
                    | Input::SetBaseKind { .. }
                    | Input::SetTurfKind { .. }
                    | Input::SetStarKind { .. }
                    | Input::SetTeamKind { .. }
                    | Input::SetBadgeNumber { .. }
                    | Input::SetFill { .. }
                    | Input::SetIconFill { .. }
                    | Input::ReduceToMarker { .. }
                    | Input::EnlargeBase { .. }
                    | Input::EditSelection { .. }
                    | Input::DeleteSelection { .. }
                    | Input::Undo { .. }
                    | Input::Redo { .. }
                    | Input::Compose { .. }
                    | Input::Paste { .. }
                    | Input::PasteText { .. }
                    | Input::ShowLegend { .. }
                    | Input::PlaceImages { .. }
                    | Input::GroupUnits { .. }
                    | Input::UngroupUnits { .. }
                    | Input::SetLocked { .. }
                    | Input::Arrange { .. }
                    | Input::ContextPress { .. }
                    | Input::SwitchPage { .. }
                    | Input::CreatePage { .. }
                    | Input::RenamePage { .. }
                    | Input::ReorderPage { .. }
                    | Input::DeletePage { .. }
                    | Input::DuplicatePage { .. }
                    | Input::InsertTemplatePage { .. }
                    | Input::SetPageBackground { .. }
                    | Input::SetPageTools { .. }
            )
        {
            return self.take_delta();
        }
        // The document-level state before the input, compared after it (change `shape-patches`,
        // design D4). A pointer move and the wheel cannot change it.
        let remote = matches!(input, Input::RemotePatch { .. });
        // A remote patch gives no patch of its own (design D6).
        let level = (!matches!(
            input,
            Input::PointerMove { .. } | Input::Wheel { .. } | Input::RemotePatch { .. }
        ))
        .then(|| crate::patch::level(&self.doc));
        // The memory of the last paste survives a paste and the two measurements the page answers
        // with; another input that changed the document drops it (design D4).
        let keeps_repeat = matches!(
            &input,
            Input::Paste { .. }
                | Input::PasteText { .. }
                | Input::TextMeasured { .. }
                | Input::TextExtent { .. }
                | Input::NameExtent { .. }
        );
        match input {
            Input::PointerDown {
                x,
                y,
                button: 0,
                mods,
                t,
            } => self.pointer_down(pt(x, y), mods, t),
            Input::PointerMove { x, y, mods, .. } => self.pointer_move(pt(x, y), mods),
            Input::PointerUp { button: 0, .. } => self.pointer_up(),
            Input::Wheel {
                x, y, dx, dy, mods, ..
            } => self.wheel(pt(x, y), dx, dy, mods),
            Input::ZoomTo { level, x, y, .. } => self.zoom_about(pt(x, y), level),
            Input::SetCamera {
                center_x,
                center_y,
                zoom,
                width,
                height,
                ..
            } => self.place_camera_about(pt(center_x, center_y), zoom, width, height),
            Input::KeyDown { key, mods, .. } => self.key_down(&key, mods),
            Input::SetNonOverlap { enabled, .. } => self.doc.settings.non_overlap = enabled,
            Input::SetMemberNonOverlap { enabled, .. } => {
                self.doc.settings.member_non_overlap = enabled;
            }
            Input::SetScaleMembers { enabled, .. } => self.doc.settings.scale_members = enabled,
            Input::SetShadows { enabled, .. } => self.doc.settings.shadows = enabled,
            Input::SetGrid { enabled, .. } => self.doc.settings.grid = enabled,
            Input::SetSnap { enabled, .. } => self.doc.settings.snap = enabled,
            Input::SetGuides { enabled, .. } => self.doc.settings.guides = enabled,
            Input::SetFrameRatio { ratio, .. } => self.set_frame_ratio(&ratio),
            Input::RenameFrame { id, name, .. } => self.rename_frame(&id, &name),
            Input::ReorderSlide { id, index, .. } => self.reorder_slide(&id, index),
            Input::SetTransition { transition, .. } => self.set_transition(&transition),
            Input::SetDocumentProperties {
                title,
                author,
                description,
                ..
            } => {
                self.doc.meta.title = title;
                self.doc.meta.author = author;
                self.doc.description = description;
            }
            Input::SetDocumentColors { colors, .. } => self.set_document_colors(colors),
            Input::ApplyDocumentStyle {
                colors,
                text_sizes,
                heights,
                ..
            } => self.apply_document_style(colors, text_sizes, &heights),
            Input::SetDocumentLanguage { language, .. } => {
                // A setting of the document and never a step of its history (spec `undo-redo`):
                // the arm only writes the field, so the stacks, the shapes and the session stay as
                // they are. A code the core does not know changes nothing.
                if let Some(code) = known_language(&language) {
                    self.doc.language = Some(code);
                }
            }
            Input::SetExport { settings, .. } => {
                // A setting of the document and never a step (spec `export`, design D9): the arm
                // only writes the field. A scale other than 1, 2 and 4 is not a choice.
                self.doc.export = settings.filter(|s| ExportSettings::SCALES.contains(&s.scale));
            }
            Input::SetTool { kind, .. } => self.set_tool(kind),
            Input::ShowLegend { width, height, .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.show_legend(width, height);
                }
            }
            Input::PlaceImages {
                width,
                height,
                at,
                images,
                kind,
                layout,
                ..
            } => {
                if matches!(self.gesture, Gesture::Idle) {
                    let kind = KindId::new(kind.as_deref().unwrap_or("image"));
                    self.place_images_at_view(width, height, at, &images, &kind, layout);
                }
            }
            Input::TextMeasured {
                id,
                width,
                min_height,
                ..
            } => self.text_measured(&id, width, min_height),
            Input::SetAvatarFace { face, .. } => self.set_avatar_face(face),
            Input::SetAvatarLead { lead, .. } => self.set_avatar_lead(lead),
            Input::SetBaseKind { kind, .. } => self.set_base_kind(kind),
            Input::SetTurfKind { kind, .. } => self.set_turf_kind(kind),
            Input::SetStarKind { kind, .. } => self.set_star_kind(kind),
            Input::SetTeamKind { kind, .. } => self.set_team_kind(kind),
            Input::SetBadgeNumber { id, number, .. } => self.set_badge_number(&id, number),
            Input::SetFill { fill, .. } => self.set_fill(fill),
            Input::SetIconFill { fill, slot, .. } => self.set_icon_fill(fill, slot),
            Input::SetFont {
                font, min_height, ..
            } => self.set_font(font, min_height),
            Input::SetTextColor { color, slot, .. } => self.set_text_color(color, slot),
            Input::SetVerticalAlign { value, .. } => self.set_vertical_align(value),
            Input::SetTextSize { changes, .. } => self.set_text_size(&changes),
            Input::EditSelection { .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.open_selected();
                }
            }
            Input::DeleteSelection { .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.delete_selection();
                }
            }
            Input::ReduceToMarker { .. } => self.reduce_to_marker(),
            Input::EnlargeBase { .. } => self.enlarge_base(),
            Input::ResetTextBox { .. } => self.reset_text_box(),
            Input::CancelPress { .. } => {
                if !self.cancel_gesture()
                    && matches!(self.gesture, Gesture::Pointing(_))
                    && let Gesture::Pointing(p) = std::mem::take(&mut self.gesture)
                {
                    // A press under the threshold gives back the selection of before it.
                    self.selection = p.before;
                    self.gesture = Gesture::Canceled;
                }
            }
            Input::Undo { .. } | Input::Redo { .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.undo_redo(matches!(input, Input::Undo { .. }));
                }
            }
            Input::SetShapeStyle {
                change,
                preview,
                slot,
                ..
            } => self.set_shape_style(change, preview, slot),
            Input::SetConnectorStyle { change, slot, .. } => {
                self.set_connector_style(change, slot);
            }
            Input::ResetPath { .. } => self.reset_path(),
            Input::Paste { fragment, x, y, .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.paste_fragment(&fragment, pt(x, y));
                }
            }
            Input::PasteText {
                text,
                min_height,
                x,
                y,
                ..
            } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.paste_text(&text, min_height, pt(x, y));
                }
            }
            Input::TextExtent {
                id,
                text,
                width,
                height,
                ..
            } => self.text_extent(&id, &text, width, height),
            Input::NameExtent {
                id,
                name,
                width,
                height,
                ..
            } => self.name_extent(&id, &name, width, height),
            Input::Compose {
                command, text_mins, ..
            } => self.compose(command, &text_mins),
            Input::GroupUnits { .. } => self.group_units(),
            Input::UngroupUnits { .. } => self.ungroup_units(),
            Input::SetLocked { locked, .. } => self.set_locked(locked),
            Input::CommitText {
                text, min_height, ..
            } => self.commit_text(&text, min_height),
            Input::SwitchPage { id, .. } => self.switch_page(&id),
            Input::CreatePage { name, .. } => self.create_page(name.as_deref()),
            Input::RenamePage { id, name, .. } => self.rename_page(&id, &name),
            Input::ReorderPage { id, index, .. } => self.reorder_page(&id, index),
            Input::DeletePage { id, .. } => self.delete_page(&id),
            Input::DuplicatePage { id, name, .. } => self.duplicate_page(&id, name.as_deref()),
            Input::InsertTemplatePage { .. } => self.insert_template_page(),
            Input::SetPageBackground {
                page, color, slot, ..
            } => self.set_page_background(&page, color.as_deref(), slot),
            Input::SetPageTools {
                page,
                column,
                family,
                shown,
                ..
            } => self.set_page_tools(&page, column, family, shown),
            Input::Arrange { command, .. } => self.arrange(command),
            Input::ContextPress { x, y, .. } => self.context_press(pt(x, y)),
            Input::Command { command, .. } => self.run_command(*command),
            Input::TextFitted { heights, .. } => self.text_fitted(&heights),
            Input::RemoteShapes { put, delete, .. } => self.remote_shapes(put, &delete),
            Input::SetAuthorSeed { seed, .. } => self.set_author_seed(seed),
            Input::RemotePatch { patch, seq, .. } => self.remote_patch(&patch, seq),
            Input::SetReadOnly { .. } => {}
            Input::SetToolColumn { .. } => {}
            Input::SetHeld { .. } => {}
            Input::ClearSelection { .. } => self.selection.clear(),
            Input::PaletteDrag { kind, x, y, .. } => self.palette_drag(&kind, pt(x, y)),
            Input::PaletteDrop { kind, x, y, .. } => self.palette_drop(&kind, pt(x, y)),
            Input::PaletteDragEnd { .. } => {
                if matches!(self.gesture, Gesture::Dropping(_)) {
                    self.gesture = Gesture::Idle;
                }
            }
            Input::PointerDown { .. } | Input::PointerUp { .. } | Input::KeyUp { .. } => {}
        }
        self.drop_held();
        self.follow_gesture(remote);
        let mut delta = self.take_delta();
        if let Some(level) = level {
            self.add_level_ops(&mut delta, &level);
        }
        if !keeps_repeat
            && (!delta.changed.is_empty() || !delta.removed.is_empty() || delta.order.is_some())
        {
            self.paste_repeat = None;
        }
        delta
    }

    /// Adds to the patch of a delta the document-level state the input changed (design D4).
    fn add_level_ops(&self, delta: &mut Delta, before: &crate::patch::Level) {
        let ops = crate::patch::level_ops(before, &self.doc);
        if ops.is_empty() {
            return;
        }
        delta
            .patch
            .get_or_insert_with(|| board_model::Patch {
                v: board_model::PATCH_VERSION,
                author: self.author_seed.clone(),
                base: self.base,
                ops: Vec::new(),
            })
            .ops
            .extend(ops);
    }

    /// Takes the author seed given by the host, or clears it with `None`; a seed that breaks the
    /// rule of `ids::valid_seed` is ignored and the session keeps its seed (design D1).
    fn set_author_seed(&mut self, seed: Option<String>) {
        match seed {
            None => self.author_seed = None,
            Some(seed) if crate::ids::valid_seed(&seed) => self.author_seed = Some(seed),
            Some(_) => {}
        }
    }

    /// Places the camera. Fixture setup: it is session state, never an undo step. The zoom is
    /// kept within its bounds.
    pub fn set_camera(&mut self, camera: Camera) -> Delta {
        self.camera = Camera {
            zoom: camera.zoom.clamp(ZOOM_MIN, ZOOM_MAX),
            ..camera
        };
        self.take_delta()
    }

    pub fn document(&self) -> &Document {
        &self.doc
    }

    /// The choices of the Export dialog the document records, or none (spec `export`).
    pub fn export_settings(&self) -> Option<ExportSettings> {
        self.doc.export
    }

    pub fn selection(&self) -> &[ShapeId] {
        &self.selection
    }

    pub fn camera(&self) -> Camera {
        self.camera
    }

    pub fn can_undo(&self) -> bool {
        self.history.can_undo()
    }

    pub fn can_redo(&self) -> bool {
        self.history.can_redo()
    }

    /// The parts of the document that the history does not hold, as they are now.
    fn snapshot_saved(&self) -> Saved {
        Saved {
            settings: self.doc.settings.clone(),
            properties: self.doc.properties(),
            language: self.doc.language.clone(),
        }
    }

    /// Marks the current revision as the one a Save or an Open left (spec `undo-redo`, design D1).
    /// The page calls it once the host confirmed the write: a canceled or failed write leaves the
    /// document modified. It is not an input and not an undo step.
    pub fn mark_saved(&mut self) {
        self.history.mark_saved();
        self.saved = self.snapshot_saved();
    }

    /// True when the document changed since its last Save or Open: a recorded step, a setting, a
    /// property or the language, and an undo or a redo brought the history back to the saved
    /// revision (spec `undo-redo`).
    pub fn modified(&self) -> bool {
        self.history.undo_count() != self.history.saved_depth()
            || self.doc.settings != self.saved.settings
            || self.doc.properties() != self.saved.properties
            || self.doc.language != self.saved.language
    }

    pub fn undo_count(&self) -> usize {
        self.history.undo_count()
    }

    pub fn redo_count(&self) -> usize {
        self.history.redo_count()
    }

    /// Document point under a screen point.
    pub fn to_doc(&self, x: f64, y: f64) -> (f64, f64) {
        let p = self.screen_to_doc(pt(x, y));
        (p.x, p.y)
    }

    /// Screen point of a document point.
    pub fn to_screen(&self, x: f64, y: f64) -> (f64, f64) {
        let c = self.camera;
        ((x - c.x) * c.zoom, (y - c.y) * c.zoom)
    }

    /// The delta of everything pending, as after a seed. Used for the first paint.
    pub fn full_delta(&mut self) -> Delta {
        self.dirty = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        self.order_dirty = true;
        self.reset = true;
        self.take_delta()
    }

    fn screen_to_doc(&self, p: Pt) -> Pt {
        let c = self.camera;
        pt(p.x / c.zoom + c.x, p.y / c.zoom + c.y)
    }

    /// Arms the tool for a defined kind, or disarms it. An unknown key leaves the tool disarmed.
    fn set_tool(&mut self, kind: Option<String>) {
        // A kind whose tool family the current page does not offer is refused (change
        // `page-tool-sets`, design D3).
        let wanted = kind
            .map(KindId)
            .filter(|k| definition(k).is_some_and(|d| self.offers(ToolFamily::of(d.family))));
        // Choosing the kind that is already armed disarms the tool, exactly as Escape does
        // (spec `shape-lifecycle`, palette-reorg design D8).
        self.tool = match (wanted, &self.tool) {
            (Some(wanted), Some(armed)) if wanted == *armed => None,
            (wanted, _) => wanted,
        };
    }

    /// The release of a palette tile over the board at the screen point `screen` (change
    /// `palette-drag-drop`, design D3): a kind the current page does not offer is refused, as
    /// `set_tool` refuses it.
    fn palette_drop(&mut self, kind: &str, screen: Pt) {
        if !matches!(self.gesture, Gesture::Idle | Gesture::Dropping(_)) {
            return;
        }
        self.gesture = Gesture::Idle;
        let kind = KindId::new(kind);
        if definition(&kind).is_some_and(|d| self.offers(ToolFamily::of(d.family))) {
            let center = self.screen_to_doc(screen);
            self.drop_shape(&kind, center);
        }
    }

    /// The pointer of a palette tile over the board at the screen point `screen` (change
    /// `palette-drag-drop`, design D3): the ghost takes the place the drop would give, with its
    /// guides. Ignored while another gesture runs; a kind the page does not offer has no ghost.
    fn palette_drag(&mut self, kind: &str, screen: Pt) {
        if !matches!(self.gesture, Gesture::Idle | Gesture::Dropping(_)) {
            return;
        }
        let kind = KindId::new(kind);
        let center = self.screen_to_doc(screen);
        self.gesture = match self.drop_preview(&kind, center) {
            Some((ghost, guides)) => Gesture::Dropping(Dropping { ghost, guides }),
            None => Gesture::Idle,
        };
    }

    /// The tool families the current page offers to the session (change `page-tool-sets`, design
    /// D3): those its tool set does not hide in the column of the session, in their order; none
    /// for a session that follows no column.
    pub(crate) fn offered(&self) -> Vec<ToolFamily> {
        let Some(column) = self.tool_column.0 else {
            return Vec::new();
        };
        let hidden = &self.doc.pages[self.doc.current_page].hidden_tools;
        let hidden = match column {
            ToolColumn::Owner => &hidden.owner,
            ToolColumn::Participants => &hidden.participants,
        };
        ToolFamily::ALL
            .into_iter()
            .filter(|f| !hidden.contains(f))
            .collect()
    }

    /// True when the current page offers the tool family `family` to the session.
    pub(crate) fn offers(&self, family: ToolFamily) -> bool {
        self.offered().contains(&family)
    }

    fn take_delta(&mut self) -> Delta {
        // The armed tool of a family the current page no longer offers is disarmed, whatever
        // changed the offer: a switch, an undo, a remote patch, a switch of page or of column
        // (change `page-tool-sets`, design D3). A running gesture keeps its own kind.
        if self
            .tool
            .as_ref()
            .and_then(definition)
            .is_some_and(|d| !self.offers(ToolFamily::of(d.family)))
        {
            self.tool = None;
        }
        // The connectors are settled after every call that may have changed the shapes, before the
        // legend, which does not list them (connectors-model, design D6).
        self.settle_connectors();
        // The legend is settled after every call that may have changed the shapes: a gesture, an
        // undo, a redo, an open, a seed (design D4). Derived data, never a history operation.
        self.settle_legend();
        // The height of every frame follows the frame ratio of the document (frames, design D3).
        self.settle_frames();
        // The sequence of the slides follows the frames of every page (presentation, design D2).
        self.reconcile_slides();
        self.commit_slides();
        let reset = std::mem::take(&mut self.reset);
        let dirty = std::mem::take(&mut self.dirty);
        // Computed here, not at the deletion, so that a shape deleted and restored within one
        // delta is not reported removed.
        let removed: Vec<ShapeId> = dirty
            .iter()
            .filter(|id| self.doc.find(id).is_none())
            .cloned()
            .collect();
        let changed: Vec<Shape> = self
            .doc
            .shapes
            .iter()
            .filter(|s| reset || dirty.contains(&s.id))
            .cloned()
            .collect();
        let measure = self.settle_extents(&changed, &removed);
        let order = std::mem::take(&mut self.order_dirty)
            .then(|| self.doc.shapes.iter().map(|s| s.id.clone()).collect());
        let selected_groups = groups::selected_groups(&self.doc, &self.selection);
        let composition = Composition {
            units: groups::units(&self.doc, &self.selection).len(),
            groups: selected_groups.len(),
        };
        // One dashed box per selected group, outermost or descended inner: the union of the boxes
        // of its shapes, which the page draws in screen pixels (design D7).
        let group_outlines: Vec<GroupOutline> = selected_groups
            .into_iter()
            .filter_map(|id| {
                let unit = crate::groups::Unit::Group(id.clone());
                groups::unit_bounds(&self.doc, &unit).map(|(x, y, w, h)| GroupOutline {
                    id,
                    x,
                    y,
                    w,
                    h,
                })
            })
            .collect();
        let selection = self
            .selection
            .iter()
            .filter_map(|id| self.doc.find(id))
            .map(|s| Outline {
                id: s.id.clone(),
                kind: s.kind.clone(),
                x: s.x,
                y: s.y,
                w: s.w,
                h: s.h,
                angle: rotation::shape_angle(s),
            })
            .collect();
        // The guides are view data of the running gesture: never stored, so undo and redo never
        // restore or clear them (`alignment-guides`, design D2 and D7).
        // The slides, sent when they differ from the ones sent last and on every reset (design D6).
        let slides = self.slides_to_send(reset);
        let (guides, size_guides) = match &self.gesture {
            Gesture::Translating(t) => (t.guides.clone(), Vec::new()),
            Gesture::Dropping(d) => (d.guides.clone(), Vec::new()),
            Gesture::Resizing(r) => (r.guides.clone(), r.size_guides.clone()),
            _ => (Vec::new(), Vec::new()),
        };
        // The patch of what the history applied during this input (change `shape-patches`,
        // design D3), read from the document as it is now.
        let applied = self.history.drain_outbox();
        let ops = crate::patch::build(&self.doc, &applied);
        let patch = (!ops.is_empty()).then(|| board_model::Patch {
            v: board_model::PATCH_VERSION,
            author: self.author_seed.clone(),
            base: self.base,
            ops,
        });
        Delta {
            reset,
            modified: self.modified(),
            changed,
            removed,
            order,
            selection,
            camera: self.camera,
            can_undo: self.history.can_undo(),
            can_redo: self.history.can_redo(),
            non_overlap: self.doc.settings.non_overlap,
            member_non_overlap: self.doc.settings.member_non_overlap,
            scale_members: self.doc.settings.scale_members,
            shadows: self.doc.settings.shadows,
            grid: self.doc.settings.grid,
            snap: self.doc.settings.snap,
            tool: self.tool.as_ref().map(|k| k.0.clone()),
            tools: self.offered(),
            handles: self.handles_visible(),
            editing: self.editing.clone(),
            text_box: self.text_box_view(),
            resizing: self.resizing_shape(),
            dragging: matches!(
                self.gesture,
                Gesture::Translating(_)
                    | Gesture::Duplicating(_)
                    | Gesture::Brushing(_)
                    | Gesture::MovingTextBox(_)
                    | Gesture::ResizingTextBox(_)
                    | Gesture::Rotating(_)
            ) || self.sliding_label(),
            connecting: matches!(self.gesture, Gesture::Connecting(_)),
            // The gestures the owner listed, past their threshold (change `drag-edge-scroll`,
            // design D1).
            edge_scroll: matches!(
                self.gesture,
                Gesture::Translating(_) | Gesture::Duplicating(_) | Gesture::Brushing(_)
            ) || self.resizing_shape().is_some()
                || self.connecting_started(),
            brush: self.brush_view(),
            measure,
            composition,
            group_outlines,
            guides,
            size_guides,
            guides_enabled: self.doc.settings.guides,
            rotate: self.rotate_handle(),
            base_marker: self.base_marker_command(),
            pages: self.page_infos(),
            page: self.current_page_id().0,
            context_menu: std::mem::take(&mut self.context_menu),
            connection_handles: self.connection_handles(),
            slides,
            transition: match self.doc.settings.transition {
                board_model::Transition::Animated => "animated",
                board_model::Transition::Cut => "cut",
            }
            .to_owned(),
            exportable: self.exportable(),
            text_sizes: self.doc.settings.text_sizes,
            command: self.command_outcome.take(),
            fit: self.take_fit(),
            patch,
            lock_state: self.lock_state(),
            path_handles: self.path_handles(),
            drop_ghost: match &self.gesture {
                Gesture::Dropping(d) => Some(d.ghost.clone()),
                _ => None,
            },
        }
    }

    // ------------------------------------------------------------------ hit testing

    /// The topmost shape under a document point: a Base anywhere inside its outline or within the
    /// hit margin around it, a member anywhere on its surface within the margin. The role is the
    /// effective one, and a marker is also hit on the box of the name drawn below its ring, as an
    /// avatar is (spec `base-marker`, design D2 and D5).
    fn hit(&self, p: Pt) -> Option<ShapeId> {
        let margin = HIT_MARGIN / self.camera.zoom;
        self.doc.shapes.iter().rev().find_map(|s| {
            let poly = shape_polygon(s);
            if let Some(def) = definition(&s.kind)
                && let Primitive::RingWithDisc { inner_ratio } = def.primitive
            {
                let width = s.stroke_width.unwrap_or(def.style.stroke_width);
                let band = (TRANSPARENT_BAND / self.camera.zoom).max(width / 2.0);
                let hit = distance_to_outline(p, &poly) <= band
                    || painted_disc(s, inner_ratio).is_some_and(|disc| point_in_convex(p, &disc))
                    || self.name_hit(s, p, margin);
                return hit.then(|| s.id.clone());
            }
            // A free shape with no fill is hit by its outline only, in a band of 4 screen pixels
            // or half of its drawn stroke (shape-style, design D5): a click inside goes on to the
            // shapes behind it.
            if let Some(width) = shape_style::transparent_width(s) {
                let band = (TRANSPARENT_BAND / self.camera.zoom).max(width / 2.0);
                return (distance_to_outline(p, &poly) <= band).then(|| s.id.clone());
            }
            let hit = match effective_role(s).hit {
                HitArea::Outline => {
                    point_in_convex(p, &poly)
                        || distance_to_outline(p, &poly) <= margin
                        || (is_marker(s) && self.name_hit(s, p, margin))
                }
                // A connector is hit on its line, in a band of 4 screen pixels or half of its drawn
                // stroke on each side, never on its box (connectors-model, design D8), and on the
                // field of its label (connector-label, design D4).
                HitArea::Line => {
                    let width = s.stroke_width.unwrap_or_else(|| {
                        definition(&s.kind).map_or(0.0, |d| d.style.stroke_width)
                    });
                    let band = (LINE_BAND / self.camera.zoom).max(width / 2.0);
                    s.connector.as_ref().is_some_and(|c| {
                        let line = crate::connectors::line_points(c.route, &c.points);
                        crate::connectors::distance_to_polyline(p, &line) <= band
                    }) || self.label_hit(s, p)
                }
                // A frame is hit on a band of its line, of a fixed screen size, and on its drawn
                // name (frames, design D4): a press inside it goes on to what lies under it.
                HitArea::Band => self.frame_hit(s, &poly, p),
                HitArea::Surface => {
                    point_in_convex(p, &poly)
                        || distance_to_outline(p, &poly) <= margin
                        || self.name_hit(s, p, margin)
                }
            };
            hit.then(|| s.id.clone())
        })
    }

    /// Whether a touch press at this screen point would start a rectangle on the background
    /// (spec `touch-input`, design D4).
    /// The same tests as `pointer_down`, in its order, without changing any state: an armed tool,
    /// the text box, the handles of the selection, then the shapes, held and locked ones included.
    pub fn touches_background(&self, x: f64, y: f64) -> bool {
        let screen = pt(x, y);
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() {
            return false;
        }
        let press_doc = self.screen_to_doc(screen);
        self.text_box_handle_at(screen).is_none()
            && !self.press_inside_selected_text_box(press_doc)
            && self.rotate_handle_at(screen).is_none()
            && self.resize_handle_at(screen).is_none()
            && self.end_handle_at(screen).is_none()
            && self.path_handle_at(screen).is_none()
            && self.connection_handle_at(screen).is_none()
            && self.hit(press_doc).is_none()
    }

    // ------------------------------------------------------------------ pointer

    fn pointer_down(&mut self, screen: Pt, mods: Mods, t: f64) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let press_doc = self.screen_to_doc(screen);
        if let Some(kind) = self.tool.clone() {
            // With a tool armed a press neither selects nor moves anything.
            self.text_box = None;
            self.gesture = Gesture::Creating(Creating {
                kind,
                press_screen: screen,
                press_doc,
            });
            return;
        }
        // The handles of the selected text box win the press over the handles of the shape.
        if self.press_on_text_box_handle(screen) {
            return;
        }
        // A press inside the selected text box starts its drag; a click without Shift or Alt keeps
        // it. Alt reaches the shape, as for any other press on it.
        if !mods.shift && !mods.alt && self.press_inside_selected_text_box(press_doc) {
            let id = self.text_box.clone().expect("the box has a shape");
            self.gesture = Gesture::Pointing(Pointing {
                target: Some(id),
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: false,
                toggle: None,
                duplicate: None,
                descend: false,
                forced: None,
                before: self.selection.clone(),
                inside_text_box: true,
                selects_text_box: true,
                insert_knot: false,
            });
            return;
        }
        // Any other press on the board clears the box selection.
        self.text_box = None;
        // The rotation handle wins over the eight resize handles where the two overlap.
        if self.press_on_rotate_handle(screen, mods, t) {
            return;
        }
        if self.press_on_handle(screen, mods) {
            return;
        }
        // An end handle of a selected connector, then a connection handle, win over the shape
        // under them, whatever modifier is held (connectors-draw, design D3).
        if self.press_on_end_handle(screen) {
            return;
        }
        // A knot, then a control handle of the selected curve, win over its line, its label and
        // the shapes under them (edit-bezier-connectors, design D4).
        if self.press_on_path_handle(screen, mods, t) {
            return;
        }
        if self.press_on_connection_handle(screen) {
            return;
        }
        // The modifiers are read once, here, in this order (design D1): Control, then Alt on a
        // shape, then Shift, then the target of a plain press.
        let target = self.hit(press_doc);
        // A press on an element another participant holds selects nothing and starts nothing
        // (change `presence`, design D5).
        if target.as_ref().is_some_and(|id| self.is_held(id)) {
            self.selection.clear();
            return;
        }
        let before = self.selection.clone();
        if mods.ctrl {
            // Control wins over Alt and Shift: a lasso wherever the press lands, whose shapes are
            // added to the selection when Shift is also held.
            self.gesture = Gesture::Pointing(Pointing {
                target: None,
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: mods.shift,
                toggle: None,
                duplicate: None,
                descend: false,
                forced: Some(BrushKind::Lasso),
                before,
                inside_text_box: false,
                selects_text_box: false,
                insert_knot: false,
            });
            return;
        }
        // A press on the label of a connector slides it past the threshold, whatever Shift and
        // Alt (connector-label, design D5); under it, it is a click on the connector.
        if let Some(id) = target.clone()
            && self.press_on_label(&id, screen, press_doc, mods, t)
        {
            return;
        }
        // Alt on a connector never duplicates it (edit-bezier-connectors, design D5): the press is
        // the press without a modifier, and an Alt click on the line of the curve that shows its
        // path handles inserts a knot at the release.
        let on_connector = target
            .as_ref()
            .and_then(|id| self.doc.find(id))
            .is_some_and(connectors_edit::is_line);
        let alt_on_connector = mods.alt && on_connector;
        if let (true, false, Some(id)) = (mods.alt, on_connector, &target) {
            // Alt on a shape duplicates: the selection when the pressed shape belongs to it, the
            // pressed shape alone otherwise. Shift changes nothing to it, and nothing is selected
            // before the release.
            let set = if self.selection.contains(id) {
                self.selection.clone()
            } else {
                vec![id.clone()]
            };
            self.gesture = Gesture::Pointing(Pointing {
                target,
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: false,
                toggle: None,
                duplicate: Some(set),
                descend: false,
                forced: None,
                before,
                inside_text_box: false,
                selects_text_box: false,
                insert_knot: false,
            });
            return;
        }
        if mods.shift && !alt_on_connector {
            // Shift starts an additive rectangle wherever the press lands. A release under the
            // threshold toggles the unit of the pressed shape instead, so nothing changes yet.
            let toggle = target.as_ref().map(|id| {
                let shapes = groups::ids_of(&self.doc, &groups::unit_of_outermost(&self.doc, id));
                let remove = shapes.iter().all(|s| self.selection.contains(s));
                Toggle { shapes, remove }
            });
            self.gesture = Gesture::Pointing(Pointing {
                target,
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: true,
                toggle,
                duplicate: None,
                descend: false,
                forced: Some(BrushKind::Rect),
                before,
                inside_text_box: false,
                selects_text_box: false,
                insert_knot: false,
            });
            return;
        }
        // A plain press (Alt on the background included) keeps today's behaviour: a click selects,
        // a drag on a shape moves, a drag on the background draws a replacing rectangle.
        let insert_knot = alt_on_connector
            && !mods.shift
            && self
                .path_handles()
                .is_some_and(|h| Some(&h.id) == target.as_ref());
        let selects_text_box = target
            .as_ref()
            .is_some_and(|id| self.text_box_click(id, press_doc));
        let descend = target
            .as_ref()
            .is_some_and(|id| self.selection.contains(id));
        match &target {
            Some(id) if !descend => self.selection = self.unit_selection(id),
            Some(_) => {}
            None => self.selection.clear(),
        }
        self.gesture = Gesture::Pointing(Pointing {
            target,
            press_screen: screen,
            press_doc,
            press_t: t,
            shift: false,
            toggle: None,
            duplicate: None,
            descend,
            forced: None,
            before,
            inside_text_box: false,
            selects_text_box,
            insert_knot,
        });
    }

    fn pointer_move(&mut self, screen: Pt, mods: Mods) {
        match std::mem::take(&mut self.gesture) {
            Gesture::Pointing(p) => {
                if !Self::past_threshold(p.press_screen, screen) {
                    self.gesture = Gesture::Pointing(p);
                } else if p.inside_text_box {
                    let mut m = self.start_moving_text_box(&p);
                    self.move_text_box(&mut m, screen);
                    self.gesture = Gesture::MovingTextBox(m);
                } else if p.duplicate.is_some() {
                    // The copies are inserted at the first move and follow the pointer from the
                    // press point (design D3).
                    match self.start_duplicating(&p) {
                        Some(mut d) => {
                            self.translate(&mut d.translating, screen);
                            self.gesture = Gesture::Duplicating(d);
                        }
                        None => match p.target.clone() {
                            // A set that holds nothing the document may copy (the legend while
                            // it holds one) is dragged as a plain drag moves it (spec `clipboard`,
                            // "Duplicating the legend with Alt held adds nothing").
                            Some(target) if self.holds_only_unique(p.duplicate.as_deref()) => {
                                self.selection = self.unit_selection(&target);
                                let mut t = self.start_translating(p.press_doc);
                                self.translate(&mut t, screen);
                                self.gesture = Gesture::Translating(t);
                            }
                            _ => self.gesture = Gesture::Canceled,
                        },
                    }
                } else if p.target.is_none() || p.forced.is_some() {
                    let mut b = self.start_brushing(&p);
                    self.brush_move(&mut b, screen);
                    self.gesture = Gesture::Brushing(b);
                } else {
                    let mut t = self.start_translating(p.press_doc);
                    self.translate(&mut t, screen);
                    self.gesture = Gesture::Translating(t);
                }
            }
            Gesture::Brushing(mut b) => {
                self.brush_move(&mut b, screen);
                self.gesture = Gesture::Brushing(b);
            }
            Gesture::Translating(mut t) => {
                self.translate(&mut t, screen);
                self.gesture = Gesture::Translating(t);
            }
            Gesture::Duplicating(mut d) => {
                self.translate(&mut d.translating, screen);
                self.gesture = Gesture::Duplicating(d);
            }
            Gesture::Resizing(mut r) => {
                self.resize_move(&mut r, screen, mods);
                self.gesture = Gesture::Resizing(r);
            }
            Gesture::MovingTextBox(mut m) => {
                self.move_text_box(&mut m, screen);
                self.gesture = Gesture::MovingTextBox(m);
            }
            Gesture::ResizingTextBox(mut r) => {
                self.resize_text_box(&mut r, screen);
                self.gesture = Gesture::ResizingTextBox(r);
            }
            Gesture::Rotating(mut r) => {
                self.rotate_move(&mut r, screen);
                self.gesture = Gesture::Rotating(r);
            }
            Gesture::Connecting(mut c) => {
                self.connect_move(&mut c, screen);
                self.gesture = Gesture::Connecting(c);
            }
            Gesture::SlideLabel(mut g) => {
                self.slide_move(&mut g, screen);
                self.gesture = Gesture::SlideLabel(g);
            }
            Gesture::PathDrag(mut g) => {
                self.path_drag_move(&mut g, screen);
                self.gesture = Gesture::PathDrag(g);
            }
            Gesture::Creating(c) => {
                let (dx, dy) = (screen.x - c.press_screen.x, screen.y - c.press_screen.y);
                // A press that becomes a drag draws a kind drawn by a drag; for any other kind it
                // creates nothing and leaves the tool armed.
                self.gesture = if dx * dx + dy * dy >= DRAG_DISTANCE * DRAG_DISTANCE {
                    match self.start_drawing(&c.kind, c.press_doc) {
                        Some(mut d) => {
                            self.draw_to(&mut d, screen, mods);
                            Gesture::Drawing(d)
                        }
                        None => Gesture::Canceled,
                    }
                } else {
                    Gesture::Creating(c)
                };
            }
            Gesture::Drawing(mut d) => {
                self.draw_to(&mut d, screen, mods);
                self.gesture = Gesture::Drawing(d);
            }
            other => self.gesture = other,
        }
    }

    fn pointer_up(&mut self) {
        match std::mem::take(&mut self.gesture) {
            Gesture::Creating(c) => self.create_shape(&c.kind, c.press_doc),
            Gesture::Drawing(d) => self.finish_drawing(d),
            Gesture::Translating(t) => {
                // The parents are recomputed before the entry is built, so the change of parent
                // belongs to the undo step of the move (nested-containment, design D3.2).
                self.reparent_after_move(&t);
                let entry = self.move_entry(&t);
                self.record_step(entry);
            }
            // The drop of a duplicate drag is one step with its insertion (design D3).
            Gesture::Duplicating(d) => self.finish_duplicating(d),
            Gesture::Resizing(r) => self.finish_resize(&r),
            Gesture::MovingTextBox(m) => {
                let entry = Entry::between(&[m.snapshot], &self.doc);
                self.record_step(entry);
            }
            Gesture::ResizingTextBox(r) => self.finish_text_box_resize(&r),
            Gesture::Rotating(r) => self.finish_rotating(r),
            Gesture::Connecting(c) => self.finish_connecting(c),
            Gesture::SlideLabel(g) => self.finish_slide(g),
            Gesture::PathDrag(g) => self.finish_path_drag(g),
            Gesture::Pointing(p) => self.finish_pointing(p),
            Gesture::Brushing(_) | Gesture::Canceled | Gesture::Idle | Gesture::Dropping(_) => {}
        }
    }

    /// A press released under the drag distance: the click it is, and only that.
    fn finish_pointing(&mut self, p: Pointing) {
        let Some(id) = p.target else {
            // A press on the background released on the spot is a click on the background: it
            // clears the selection unless Shift was held at the press.
            if !p.shift {
                self.selection.clear();
            }
            return;
        };
        if p.insert_knot {
            // An Alt click on the line of the curve showing its path handles (design D3).
            self.insert_knot(&id, p.press_doc);
            return;
        }
        if p.duplicate.is_some() {
            // An Alt press released on the spot is a click without a copy: it selects the pressed
            // shape as a click does, going down one level when it is part of the selection.
            if self.selection.contains(&id) {
                let selection = self.selection.clone();
                self.selection = groups::click_selection(&self.doc, &selection, &id);
            } else {
                self.selection = self.unit_selection(&id);
            }
            self.register_click(id, p.press_screen, p.press_t);
            return;
        }
        if p.selects_text_box {
            // The box belongs to one shape, not to its group: the click selects it and leaves the
            // selection as it is, without descending (`text-box`, design D11). A double click
            // still opens the text.
            self.text_box = Some(id.clone());
            self.register_click(id, p.press_screen, p.press_t);
            return;
        }
        if let Some(toggle) = p.toggle {
            // A Shift click toggles the whole unit of the pressed shape, in place (design D2).
            if toggle.remove {
                self.selection.retain(|s| !toggle.shapes.contains(s));
            } else {
                for shape in toggle.shapes {
                    if !self.selection.contains(&shape) {
                        self.selection.push(shape);
                    }
                }
            }
            return;
        }
        if p.descend {
            let selection = self.selection.clone();
            self.selection = groups::click_selection(&self.doc, &selection, &id);
        }
        self.register_click(id, p.press_screen, p.press_t);
    }

    /// The first move past the threshold of an Alt press: the copies are inserted where the
    /// originals are, selected, and the existing drag of the selection takes them from the press
    /// point (`board-interaction`, design D3).
    fn start_duplicating(&mut self, p: &Pointing) -> Option<Duplicating> {
        let copied = p.duplicate.clone()?;
        let inserted = self.insert_copies_of(&copied, &copying::Anchor::Offset(0.0, 0.0))?;
        Some(Duplicating {
            translating: self.start_translating_copies(p.press_doc),
            ids: inserted.ids,
            document: inserted.document,
            selection: p.before.clone(),
            groups: inserted.groups,
        })
    }

    /// The release of a duplicate drag: one step from the insertion to the drop — one `Create`
    /// per copy at its final place, plus the groups when the insertion changed them (design D3).
    fn finish_duplicating(&mut self, d: Duplicating) {
        self.reparent_after_move(&d.translating);
        let entry = self.creation_entry(&d.ids, d.groups);
        self.record_step(entry);
    }

    /// Escape during a duplicate drag: the copies are reported removed and the document and the
    /// selection come back exactly as they were, ids included (design D3).
    fn cancel_duplicating(&mut self, d: Duplicating) {
        for id in &d.ids {
            self.dirty.insert(id.clone());
        }
        self.doc = d.document;
        self.selection = d.selection;
        self.order_dirty = true;
    }

    /// The shapes a plain click on `id` selects: every shape of its outermost group, or the shape
    /// itself when it is in none (`groups`, design D2).
    fn unit_selection(&self, id: &ShapeId) -> Vec<ShapeId> {
        groups::ids_of(&self.doc, &groups::unit_of_outermost(&self.doc, id))
    }

    /// The selected shapes, closed under descent: every shape they contain, at every depth, in
    /// paint order (nested-containment, design D4). A container moved with them carries them all
    /// by the same offset, and a deletion takes the whole subtree.
    fn doomed_set(&self) -> BTreeSet<ShapeId> {
        // Delete leaves the locked elements, selected or held by a deleted one (change
        // `shape-lock`, design D2).
        let selected = self.editable_selection();
        lock::editable(&self.doc, closure(&self.doc, &selected))
    }

    /// The shapes a move of the selection moves: the selected shapes, always, and what each
    /// carries. A Crew or a Forum leaves the Crews and Forums it holds in place (crews-stay-on-move,
    /// design D2); a Turf and a Base carry their whole subtree.
    fn moving_set(&self) -> BTreeSet<ShapeId> {
        // A locked element neither moves nor carries its members, and a locked member stays when
        // what holds it moves (change `shape-lock`, design D2).
        let selected = self.editable_selection();
        lock::editable(&self.doc, carried_by(&self.doc, &selected))
    }

    fn start_translating(&self, press_doc: Pt) -> Translating {
        self.translating_of(press_doc, false)
    }

    /// The drag of a duplicate: a copy carries its whole subtree, whatever the kind of the shape
    /// (crews-stay-on-move: duplicate, copy and paste are not concerned by the rule).
    fn start_translating_copies(&self, press_doc: Pt) -> Translating {
        self.translating_of(press_doc, true)
    }

    fn translating_of(&self, press_doc: Pt, whole: bool) -> Translating {
        let (moving, left) = if whole {
            let selected: BTreeSet<ShapeId> = self.selection.iter().cloned().collect();
            (closure(&self.doc, &selected), BTreeSet::new())
        } else {
            let selected = self.editable_selection();
            (self.moving_set(), left_behind(&self.doc, &selected))
        };
        let snapshot = self
            .doc
            .shapes
            .iter()
            .filter(|s| moving.contains(&s.id))
            .cloned()
            .collect();
        let stay = self
            .doc
            .shapes
            .iter()
            .filter(|s| left.contains(&s.id))
            .cloned()
            .collect();
        let carried = self
            .doc
            .shapes
            .iter()
            .filter(|s| !moving.contains(&s.id) && knots_carried(s, &moving))
            .cloned()
            .collect();
        Translating {
            press_doc,
            snapshot,
            moving,
            stay,
            carried,
            clamp: None,
            accepted: pt(0.0, 0.0),
            guides: Vec::new(),
        }
    }

    /// Selects every shape of the document, in paint order, as one change of the selection: no
    /// document change and no history entry (`board-interaction`, "Selecting every shape with the
    /// keyboard"). The text box belongs to a single shape, so it no longer applies.
    fn select_all(&mut self) {
        self.text_box = None;
        self.selection = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
    }

    /// Moves the selection by `offset` document units, as one press of an arrow key does
    /// (`board-interaction`, "The arrow keys move the selection"): the closure of a drag, the
    /// non-overlap clamp of a drag and the parent rule of a drop, without the guides and without
    /// the magnet. One entry per press; a press that moves nothing records nothing and keeps the
    /// redo stack.
    fn nudge(&mut self, offset: Pt) {
        if self.moving_set().is_empty() {
            return;
        }
        let mut t = self.start_translating(pt(0.0, 0.0));
        let next = if self.doc.settings.non_overlap {
            TranslateClamp::new(self.clamp_parts(&t.moving)).clamp(pt(0.0, 0.0), offset)
        } else {
            offset
        };
        if next.x.abs() <= NUDGE_EPSILON && next.y.abs() <= NUDGE_EPSILON {
            return;
        }
        t.accepted = next;
        self.apply_offset(&t);
        // The moved connectors are put back on their anchors before the step is built, so that a
        // press that changes nothing records nothing (connectors-model, design D7).
        self.settle_connectors();
        self.reparent_after_move(&t);
        let entry = self.move_entry(&t);
        self.record_step(entry);
    }

    /// The parts of every footprint, for the non-overlap clamp. A shape with no Base has no
    /// footprint and never constrains anything, and a marker or a star adds nothing to the
    /// footprint of the Base it belongs to (spec `base-non-overlap`, `base-marker`).
    fn clamp_parts(&self, moving: &BTreeSet<ShapeId>) -> Vec<Part> {
        let mut owners: BTreeMap<ShapeId, usize> = BTreeMap::new();
        let mut parts = Vec::new();
        for s in &self.doc.shapes {
            if !in_footprint(s) {
                continue;
            }
            let Some(owner) = base_owner(&self.doc, s) else {
                continue;
            };
            let next = owners.len();
            let owner = *owners.entry(owner).or_insert(next);
            parts.push(Part {
                owner,
                moving: moving.contains(&s.id),
                poly: shape_polygon(s),
            });
        }
        parts
    }

    fn translate(&mut self, t: &mut Translating, screen: Pt) {
        let cur = self.screen_to_doc(screen);
        let target = pt(cur.x - t.press_doc.x, cur.y - t.press_doc.y);
        // The guides snap the whole moved set onto the lines of the other shapes, on each axis
        // independently; the magnet then puts the axes a guide left free on a dot, from the
        // unsnapped pointer (`alignment-guides`, `grid-snap`, design D3 and D5). The clamp runs on
        // that offset and its result wins.
        let threshold = guides::GUIDE_THRESHOLD / self.camera.zoom;
        let margin = guides::GUIDE_MARGIN / self.camera.zoom;
        let refs = self.reference_boxes(&t.moving);
        let on = self.doc.settings.guides;
        let start = self.snapshot_bounds(t);
        let (shift_x, shift_y) = if on {
            guides::shift_axes(
                &guides::translated(&start, target.x, target.y),
                &refs,
                threshold,
            )
        } else {
            (None, None)
        };
        let target = pt(
            target.x + shift_x.unwrap_or(0.0),
            target.y + shift_y.unwrap_or(0.0),
        );
        let target = self.magnet_on_free_axes(t, target, (shift_x.is_some(), shift_y.is_some()));
        let next = if self.doc.settings.non_overlap {
            if t.clamp.is_none() {
                t.clamp = Some(TranslateClamp::new(self.clamp_parts(&t.moving)));
            }
            t.clamp
                .as_ref()
                .map_or(target, |c| c.clamp(t.accepted, target))
        } else {
            target
        };
        if next == t.accepted && !t.snapshot.is_empty() && self.applied(t) {
            return;
        }
        // A contact the clamp had to correct takes the gesture: no guide is drawn for the
        // alignment the non-overlap rule took away (`base-non-overlap`, design D5).
        let clamped = next != target;
        t.accepted = next;
        self.apply_offset(t);
        // The guides are those of the final position, never of the candidate the clamp took away.
        t.guides = if on && !clamped {
            guides::alignments(&guides::translated(&start, next.x, next.y), &refs, margin)
        } else {
            Vec::new()
        };
    }

    /// The axis-aligned box of the moved set at the press: a group counts for its box and a Base
    /// carries its members, which are part of the snapshot (design D3).
    fn snapshot_bounds(&self, t: &Translating) -> Bounds {
        t.snapshot
            .iter()
            .map(turned_bounds)
            .reduce(guides::union)
            .unwrap_or(guides::bounds(0.0, 0.0, 0.0, 0.0))
    }

    /// The boxes a move aligns on: every shape outside the moved set, taken alone. A member of the
    /// moved Base is in the set and never a reference; the parent Base of a moved member is not in
    /// the set and is one (design D3).
    fn reference_boxes(&self, moving: &BTreeSet<ShapeId>) -> Vec<Bounds> {
        // A connector is no target: its box follows its route (connectors-model, design D7).
        self.doc
            .shapes
            .iter()
            .filter(|s| !moving.contains(&s.id) && !connectors_edit::is_line(s))
            .map(turned_bounds)
            .collect()
    }

    /// The offset that puts the top-left corner of the bounding box of the moving set on the
    /// nearest dots, or `target` unchanged while the magnet is off. A guide wins on the axis it
    /// applies to, so the magnet only moves the axes `free` names (design D3).
    fn magnet_on_free_axes(
        &self,
        t: &Translating,
        target: Pt,
        (guide_x, guide_y): (bool, bool),
    ) -> Pt {
        if !self.doc.settings.snap || t.snapshot.is_empty() {
            return target;
        }
        let all: Vec<Pt> = t.snapshot.iter().flat_map(shape_polygon).collect();
        let b = polygon_bounds(&all);
        pt(
            if guide_x {
                target.x
            } else {
                grid::snap(b.min_x + target.x) - b.min_x
            },
            if guide_y {
                target.y
            } else {
                grid::snap(b.min_y + target.y) - b.min_y
            },
        )
    }

    /// True when the document already holds the snapshot moved by the accepted offset.
    fn applied(&self, t: &Translating) -> bool {
        t.snapshot.iter().all(|s| {
            self.doc
                .find(&s.id)
                .is_some_and(|d| d.x == s.x + t.accepted.x && d.y == s.y + t.accepted.y)
        })
    }

    /// After the move, every moved shape whose parent did not move with it takes the parent its
    /// place gives; a shape whose parent moved with it keeps that parent (nested-containment,
    /// design D3.2). A kind that cannot be contained (the Post-it) never gets a parent. The Crews
    /// and Forums the move left in place lose the parent that moved away the same way, unless
    /// the move changed nothing (crews-stay-on-move, design D3).
    fn reparent_after_move(&mut self, t: &Translating) {
        for snapshot in &t.snapshot {
            if snapshot
                .parent
                .as_ref()
                .is_some_and(|p| t.moving.contains(p))
            {
                continue;
            }
            self.reparent(&snapshot.id);
        }
        if t.accepted != pt(0.0, 0.0) {
            for stay in &t.stay {
                self.reparent(&stay.id);
            }
        }
    }

    /// Gives a shape the parent its place gives, by the rule of "Membership of a created shape".
    pub(super) fn reparent(&mut self, id: &ShapeId) {
        let Some(shape) = self.doc.find(id).cloned() else {
            return;
        };
        if !contained(&shape) {
            return;
        }
        let Some(index) = self.doc.shapes.iter().position(|s| s.id == shape.id) else {
            return;
        };
        let center = pt(shape.x + shape.w / 2.0, shape.y + shape.h / 2.0);
        let parent = parent_at(&self.doc, index, center);
        if parent != shape.parent
            && let Some(slot) = self.doc.find_mut(&shape.id)
        {
            slot.parent = parent;
            self.dirty.insert(shape.id.clone());
        }
    }

    /// The history entry of a move: the moved shapes and the ones it left in place, so that the
    /// new parents are part of the same step.
    fn move_entry(&self, t: &Translating) -> Entry {
        let before: Vec<Shape> = t
            .snapshot
            .iter()
            .chain(&t.stay)
            .chain(&t.carried)
            .cloned()
            .collect();
        Entry::between(&before, &self.doc)
    }

    fn apply_offset(&mut self, t: &Translating) {
        for s in &t.snapshot {
            if let Some(d) = self.doc.find_mut(&s.id) {
                d.x = s.x + t.accepted.x;
                d.y = s.y + t.accepted.y;
                // A connector moves its ends and its route; the settle puts its attached ends back
                // on their anchors (connectors-model, design D7).
                if let Some(c) = &s.connector {
                    d.connector = Some(connectors_edit::moved(c, t.accepted));
                }
                self.dirty.insert(s.id.clone());
            }
        }
        // An edited curve whose two ends move by the same offset carries its knots (design D6).
        for s in &t.carried {
            if let (Some(d), Some(c)) = (self.doc.find_mut(&s.id), &s.connector) {
                d.connector = Some(connectors_edit::moved(c, t.accepted));
                self.dirty.insert(s.id.clone());
            }
        }
    }

    // ------------------------------------------------------------------ wheel and keys

    fn wheel(&mut self, at: Pt, dx: f64, dy: f64, mods: Mods) {
        if mods.ctrl {
            let step = (-dy).clamp(-WHEEL_NOTCH, WHEEL_NOTCH) * ZOOM_SPEED;
            self.zoom_about(at, self.camera.zoom * libm::exp(step));
        } else {
            self.camera.x += dx / self.camera.zoom;
            self.camera.y += dy / self.camera.zoom;
        }
    }

    /// Places the camera so that the document point under `at` stays under it at `zoom`, kept
    /// within its bounds. Camera state: no document change and no history entry.
    fn zoom_about(&mut self, at: Pt, zoom: f64) {
        let before = self.screen_to_doc(at);
        let zoom = zoom.clamp(ZOOM_MIN, ZOOM_MAX);
        self.camera = Camera {
            x: before.x - at.x / zoom,
            y: before.y - at.y / zoom,
            zoom,
        };
    }

    /// Places the document point `at` at the centre of a `width` by `height` viewport at `zoom`,
    /// kept within its bounds. Camera state: no document change and no history entry.
    fn place_camera_about(&mut self, at: Pt, zoom: f64, width: f64, height: f64) {
        let zoom = zoom.clamp(ZOOM_MIN, ZOOM_MAX);
        self.camera = Camera {
            x: at.x - width / (2.0 * zoom),
            y: at.y - height / (2.0 * zoom),
            zoom,
        };
    }

    /// Cancels the gesture in progress, as Escape does during a gesture and as `CancelPress` does
    /// (change `mobile-touch`, design D4): false, with the gesture left as it was, when there is
    /// none to cancel.
    fn cancel_gesture(&mut self) -> bool {
        match std::mem::take(&mut self.gesture) {
            Gesture::Translating(t) => {
                for s in t.snapshot.iter().chain(&t.carried) {
                    if let Some(d) = self.doc.find_mut(&s.id) {
                        *d = s.clone();
                        self.dirty.insert(s.id.clone());
                    }
                }
                self.gesture = Gesture::Canceled;
            }
            Gesture::Resizing(r) => {
                self.cancel_resize(&r);
                self.gesture = Gesture::Canceled;
            }
            Gesture::MovingTextBox(m) => {
                self.cancel_text_box(&m.snapshot);
                self.gesture = Gesture::Canceled;
            }
            Gesture::ResizingTextBox(r) => {
                self.cancel_text_box(&r.snapshot);
                self.gesture = Gesture::Canceled;
            }
            Gesture::Rotating(r) => {
                self.cancel_rotating(&r);
                self.gesture = Gesture::Canceled;
            }
            Gesture::Connecting(c) => {
                self.cancel_connecting(c);
                self.gesture = Gesture::Canceled;
            }
            Gesture::SlideLabel(g) => {
                self.cancel_slide(&g);
                self.gesture = Gesture::Canceled;
            }
            Gesture::PathDrag(g) => {
                self.cancel_path_drag(g);
                self.gesture = Gesture::Canceled;
            }
            Gesture::Brushing(b) => self.cancel_brushing(b),
            Gesture::Duplicating(d) => {
                self.cancel_duplicating(d);
                self.gesture = Gesture::Canceled;
            }
            // A drawing is removed with no step, and the tool is disarmed (shapes-core, D12).
            Gesture::Drawing(d) => {
                self.cancel_drawing(d);
                self.gesture = Gesture::Canceled;
            }
            // A palette drag ends with nothing recorded, the tool and the selection kept (change
            // `palette-drag-drop`, design D3): the release of the tile is not a release of the
            // board, so nothing waits for it.
            Gesture::Dropping(_) => self.gesture = Gesture::Idle,
            // The press already started is canceled, so its release creates nothing.
            Gesture::Creating(_) => {
                self.tool = None;
                self.gesture = Gesture::Canceled;
            }
            other => {
                self.gesture = other;
                return false;
            }
        }
        true
    }

    fn key_down(&mut self, key: &str, mods: Mods) {
        let key = key.to_lowercase();
        if key == "escape" {
            // Idle: an armed tool is disarmed, else a selected text box is cleared, else the
            // selection is cleared like a click on the empty board, with no history entry
            // (`board-interaction`, "Escape clears the selection").
            if !self.cancel_gesture() {
                self.gesture = Gesture::Idle;
                if self.tool.is_some() {
                    self.tool = None;
                } else if self.text_box.is_some() {
                    self.text_box = None;
                } else {
                    self.selection.clear();
                }
            }
            return;
        }
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        if key == "enter" {
            self.open_selected();
            return;
        }
        if key == "delete" || key == "backspace" {
            self.delete_selection();
            return;
        }
        // Cmd/Ctrl+A selects every shape of the document, in paint order. Shift and Alt keep the
        // key free (design D1).
        if key == "a" && mods.accel && !mods.shift && !mods.alt {
            self.select_all();
            return;
        }
        // An arrow press moves the selection by one step: one document unit, ten with Shift, or
        // the step of the magnet when it is on (design D2).
        if let Some(arrow) = arrow_offset(&key) {
            let step = if self.doc.settings.snap {
                grid::GRID_SIZE
            } else {
                1.0
            };
            let step = if mods.shift { step * 10.0 } else { step };
            self.nudge(pt(arrow.x * step, arrow.y * step));
            return;
        }
        if key == "d" && mods.accel && !mods.shift && !mods.alt {
            self.duplicate_selection();
            return;
        }
        // Cmd+G / Ctrl+G groups, with Shift it ungroups (`groups`, design D11).
        if key == "g" && mods.accel && !mods.alt {
            if mods.shift {
                self.ungroup_units();
            } else {
                self.group_units();
            }
            return;
        }
        let redo = (key == "z" && mods.accel && mods.shift) || (key == "y" && mods.ctrl);
        let undo = key == "z" && mods.accel && !mods.shift;
        if undo || redo {
            self.undo_redo(undo);
        }
    }

    /// Undoes (or redoes) one step: what Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z do, and what the `Undo`
    /// and `Redo` inputs of the touch toolbar do (change `mobile-touch`, design D4).
    fn undo_redo(&mut self, undo: bool) {
        let redo = !undo;
        // The steps another participant overtook are dropped first, so that a skipped step of
        // another page switches no page (change `author-undo`, design D2).
        self.history.drop_overtaken(undo);
        // A step of another page is undone or redone on that page: it becomes current first, with
        // the view it remembered (`pages-model`, design D5).
        let page = if undo {
            self.history.next_undo_page()
        } else {
            self.history.next_redo_page()
        }
        .cloned();
        if let Some(index) = page
            .filter(|p| *p != self.current_page_id())
            .and_then(|p| self.page_index(&p.0))
        {
            self.enter_page(index);
        }
        let order_before: Vec<ShapeId> = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        let entry = if undo {
            self.history.next_undo()
        } else {
            self.history.next_redo()
        }
        .cloned();
        let ids = if undo {
            self.history.undo(&mut self.doc)
        } else {
            self.history.redo(&mut self.doc)
        };
        // The operations on the pages are applied by the editor, which keeps the current page and
        // the views (`pages-model`, design D5).
        if let Some(entry) = entry.filter(|e| e.ops.iter().any(Op::is_page_op)) {
            self.apply_page_ops(&entry, redo);
        }
        self.dirty.extend(ids.unwrap_or_default());
        // A creation or a deletion changed the paint order; undo and redo never select anything,
        // and a shape that is gone leaves the selection.
        let order_after = self.doc.shapes.iter().map(|s| &s.id);
        if order_before.iter().ne(order_after) {
            self.order_dirty = true;
        }
        let doc = &self.doc;
        self.selection.retain(|id| doc.find(id).is_some());
    }
}

#[path = "editor_lifecycle.rs"]
mod lifecycle;

#[path = "editor_remote.rs"]
mod remote;

#[path = "commands/apply.rs"]
mod commands_apply;

#[path = "editor_legend.rs"]
mod legend_edit;

#[path = "editor_image.rs"]
mod image_edit;

#[path = "editor_brush.rs"]
mod brushing;

#[path = "editor_copy.rs"]
mod copying;

#[path = "editor_resize.rs"]
mod resizing;

#[path = "editor_edit.rs"]
mod text_edit;

#[path = "editor_avatar.rs"]
mod avatars;

#[path = "editor_base.rs"]
mod base;

#[path = "editor_icon.rs"]
mod icon;

#[path = "editor_text_style.rs"]
mod text_style;

#[path = "editor_text_size.rs"]
mod text_size;

#[path = "editor_text_box.rs"]
mod text_box_edit;

#[path = "editor_compose.rs"]
mod composing;

#[path = "editor_groups.rs"]
mod grouping;

#[path = "editor_rotate.rs"]
mod rotating;

#[path = "editor_pages.rs"]
mod pages_edit;

#[path = "editor_stacking.rs"]
mod stacking_edit;

#[path = "lock.rs"]
pub mod lock;

#[path = "editor_held.rs"]
mod held;

#[path = "editor_shape_style.rs"]
mod shape_style;

#[path = "editor_connect.rs"]
mod connect;

#[path = "editor_connector_style.rs"]
mod connector_style;

#[path = "editor_connector_label.rs"]
mod connector_label;

#[path = "editor_connector_path.rs"]
mod connector_path;

#[path = "editor_connector_elbow.rs"]
mod connector_elbow;

#[path = "editor_connectors.rs"]
pub(crate) mod connectors_edit;

#[path = "editor_frames.rs"]
pub(crate) mod frames_edit;

#[path = "editor_slides.rs"]
mod slides_edit;

#[path = "editor_document_colors.rs"]
mod document_colors_edit;

#[path = "editor_document_style.rs"]
mod document_style_edit;

#[cfg(test)]
#[path = "editor_tests.rs"]
mod tests;

/// True when `s` is an edited curve whose two ends are attached to shapes of `moving`
/// (edit-bezier-connectors, design D6): a move carries its knots.
fn knots_carried(s: &Shape, moving: &BTreeSet<ShapeId>) -> bool {
    s.connector.as_ref().is_some_and(|c| {
        (c.path.is_some() || c.waypoints.is_some())
            && c.ends()
                .into_iter()
                .all(|e| e.attachment().is_some_and(|(id, _)| moving.contains(id)))
    })
}

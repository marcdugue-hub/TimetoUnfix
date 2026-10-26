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
use crate::delta::{Camera, Composition, Delta, GroupOutline, Guide, Outline};
use crate::geometry::{
    Bounds, BoxSpec, Part, Poly, Pt, TranslateClamp, distance_to_outline, ellipse_polygon,
    point_in_convex, polygon_bounds, pt, rect_polygon,
};
use crate::grid;
use crate::groups;
use crate::guides;
use crate::history::{Entry, History};
use crate::input::{Input, Mods};
use crate::membership::{base_owner, closure, contained, parent_for as parent_at};
use crate::resize::Handle;
use board_model::{AssetRef, Document, HitArea, KindId, Primitive, Shape, ShapeId, definition};

/// Screen pixels the pointer must travel before a press becomes a drag
/// (`board-interaction`, Pointing before dragging).
const DRAG_DISTANCE: f64 = 4.0;
/// Screen pixels around a Base outline, or a member, that still count as a hit
/// (`board-interaction`, Selecting shapes).
const HIT_MARGIN: f64 = 3.0;
/// Zoom bounds (`board-interaction`, Camera).
const ZOOM_MIN: f64 = 0.05;
const ZOOM_MAX: f64 = 8.0;
/// Zoom per wheel delta unit, with the delta limited to one notch.
const ZOOM_SPEED: f64 = 0.005;
const WHEEL_NOTCH: f64 = 100.0;

#[derive(Debug)]
struct Pointing {
    /// The shape under the press, or `None` for the canvas.
    target: Option<ShapeId>,
    press_screen: Pt,
    press_doc: Pt,
    /// Time of the press, for the double click.
    press_t: f64,
    /// The press had Shift held: it is a selection command and never part of a double click.
    shift: bool,
    /// Shift-press on a selection whose whole unit is already selected: those shapes leave the
    /// selection on release, unless the press becomes a drag.
    deselect: Vec<ShapeId>,
    /// Press on an already selected shape: a click without a drag goes down one level, from the
    /// selection itself (`groups::click_selection`), so that a drag still moves the whole unit.
    descend: bool,
    /// The region the press starts whatever it hits, when Alt or Control forced one (design D2).
    /// Read at the press only, like Shift.
    forced: Option<BrushKind>,
    /// The selection before the press, which Escape gives back during a brush and Shift keeps.
    before: Vec<ShapeId>,
    /// The press landed inside the selected text box: a drag moves the box, not the shape.
    inside_text_box: bool,
    /// A release under the drag distance selects the text box of the pressed shape.
    selects_text_box: bool,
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

/// The gesture in progress. A box around a variant would add an allocation on the first move of
/// every drag for no gain: the enum lives in the editor and is moved as a whole.
#[allow(clippy::large_enum_variant)]
#[derive(Debug, Default)]
enum Gesture {
    #[default]
    Idle,
    Creating(Creating),
    Pointing(Pointing),
    Translating(Translating),
    Brushing(Brushing),
    /// A press on a handle of the selected shape (see `editor_resize.rs`).
    Resizing(Resizing),
    /// A drag inside the selected text box (see `editor_text_box.rs`).
    MovingTextBox(MovingTextBox),
    /// A drag of a handle of the selected text box.
    ResizingTextBox(ResizingTextBox),
    /// Escape was pressed: ignore everything until the pointer is released.
    Canceled,
}

/// Session state lives here, outside the document records, so it can never become an undo step.
#[derive(Debug, Default)]
pub struct Editor {
    doc: Document,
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
    dirty: BTreeSet<ShapeId>,
    order_dirty: bool,
    reset: bool,
    /// What the page reported about the drawn text of the shapes that ask for it (`TextExtent`),
    /// by shape. Session state, never a record: not saved, not in the history.
    extents: BTreeMap<ShapeId, Extent>,
    /// The text each shape was last listed for in `Delta::measure`, so that it is listed once per
    /// change of its text.
    asked: BTreeMap<ShapeId, String>,
}

pub(crate) fn shape_polygon(s: &Shape) -> Poly {
    kind_polygon(
        &s.kind,
        &BoxSpec {
            x: s.x,
            y: s.y,
            w: s.w,
            h: s.h,
            rotation: s.rotation,
        },
    )
}

/// The polygon of a kind placed in a box: the figure its definition names. Used by the hit test
/// and by the non-overlap clamps, which need a candidate box that no shape holds yet.
pub(super) fn kind_polygon(kind: &KindId, b: &BoxSpec) -> Poly {
    match definition(kind).map(|d| d.primitive) {
        Some(Primitive::Ellipse) => ellipse_polygon(b),
        Some(Primitive::RoundedRect { .. } | Primitive::Rect) | None => rect_polygon(b),
    }
}

impl Editor {
    pub fn new() -> Self {
        Self::default()
    }

    /// Replaces the document. Fixture import: it bypasses every rule and resets the history, the
    /// selection, the tool and the store of assets. The camera is left where it is.
    pub fn seed(&mut self, doc: Document) {
        self.replace_session(doc, BTreeMap::new());
    }

    /// Replaces the document with an opened one and starts a fresh session: empty history,
    /// nothing selected, no tool armed, camera at its default position. Returns the full delta.
    /// Reading and checking the file is the codec's work: this is called only on success, so a
    /// refused file never touches the session.
    pub fn open(&mut self, mut doc: Document, assets: BTreeMap<String, Vec<u8>>) -> Delta {
        // A file whose group data is inconsistent opens with the faulty groups dissolved, without
        // an error: the rule lives here, not in the codec (`groups`, design D10).
        groups::normalize(&mut doc);
        // The parents are recomputed once, in memory, from bottom to top; the file is written
        // again only at the next save, with the format unchanged (design D3.4).
        crate::membership::recompute_parents(&mut doc);
        self.replace_session(doc, assets);
        self.camera = Camera::default();
        self.take_delta()
    }

    fn replace_session(&mut self, doc: Document, assets: BTreeMap<String, Vec<u8>>) {
        self.doc = doc;
        self.assets = assets;
        self.history.clear();
        self.selection.clear();
        self.tool = None;
        self.gesture = Gesture::Idle;
        self.editing = None;
        self.text_box = None;
        self.last_click = None;
        self.extents.clear();
        self.asked.clear();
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

    /// The kind of the armed creation tool, if any.
    pub fn tool(&self) -> Option<&str> {
        self.tool.as_ref().map(KindId::as_str)
    }

    /// Handles one raw input event and returns what the page must redraw.
    pub fn handle(&mut self, input: Input) -> Delta {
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
                    | Input::SetBaseFill { .. }
                    | Input::SetIconFill { .. }
                    | Input::EditSelection { .. }
                    | Input::DeleteSelection { .. }
                    | Input::Compose { .. }
                    | Input::Paste { .. }
                    | Input::GroupUnits { .. }
                    | Input::UngroupUnits { .. }
            )
        {
            return self.take_delta();
        }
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
            Input::SetTool { kind, .. } => self.set_tool(kind),
            Input::TextMeasured {
                id,
                width,
                min_height,
                ..
            } => self.text_measured(&id, width, min_height),
            Input::SetAvatarFace { face, .. } => self.set_avatar_face(face),
            Input::SetAvatarLead { lead, .. } => self.set_avatar_lead(lead),
            Input::SetBaseKind { kind, .. } => self.set_base_kind(kind),
            Input::SetBaseFill { fill, .. } => self.set_base_fill(fill),
            Input::SetIconFill { fill, .. } => self.set_icon_fill(fill),
            Input::SetFont {
                font, min_height, ..
            } => self.set_font(font, min_height),
            Input::SetTextColor { color, .. } => self.set_text_color(color),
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
            Input::ResetTextBox { .. } => self.reset_text_box(),
            Input::Paste { fragment, x, y, .. } => {
                if matches!(self.gesture, Gesture::Idle) {
                    self.paste_fragment(&fragment, pt(x, y));
                }
            }
            Input::TextExtent {
                id,
                text,
                width,
                height,
                ..
            } => self.text_extent(&id, &text, width, height),
            Input::Compose {
                command, text_mins, ..
            } => self.compose(command, &text_mins),
            Input::GroupUnits { .. } => self.group_units(),
            Input::UngroupUnits { .. } => self.ungroup_units(),
            Input::CommitText {
                text, min_height, ..
            } => self.commit_text(&text, min_height),
            Input::PointerDown { .. } | Input::PointerUp { .. } | Input::KeyUp { .. } => {}
        }
        self.take_delta()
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
        self.tool = kind.map(KindId).filter(|k| definition(k).is_some());
    }

    fn take_delta(&mut self) -> Delta {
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
                rotation: s.rotation,
            })
            .collect();
        // The guides are view data of the running gesture: never stored, so undo and redo never
        // restore or clear them (`alignment-guides`, design D2 and D7).
        let (guides, size_guides) = match &self.gesture {
            Gesture::Translating(t) => (t.guides.clone(), Vec::new()),
            Gesture::Resizing(r) => (r.guides.clone(), r.size_guides.clone()),
            _ => (Vec::new(), Vec::new()),
        };
        Delta {
            reset,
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
            handles: self.handles_visible(),
            editing: self.editing.clone(),
            text_box: self.text_box_visible().is_some(),
            resizing: self.resizing_shape(),
            dragging: matches!(
                self.gesture,
                Gesture::Translating(_)
                    | Gesture::Brushing(_)
                    | Gesture::MovingTextBox(_)
                    | Gesture::ResizingTextBox(_)
            ),
            brush: self.brush_view(),
            measure,
            composition,
            group_outlines,
            guides,
            size_guides,
            guides_enabled: self.doc.settings.guides,
        }
    }

    // ------------------------------------------------------------------ hit testing

    /// The topmost shape under a document point: a Base anywhere inside its outline or within the
    /// hit margin around it, a member anywhere on its surface within the margin.
    fn hit(&self, p: Pt) -> Option<ShapeId> {
        let margin = HIT_MARGIN / self.camera.zoom;
        self.doc.shapes.iter().rev().find_map(|s| {
            let poly = shape_polygon(s);
            let hit = match definition(&s.kind).map_or(HitArea::Surface, |d| d.role.hit) {
                HitArea::Outline => {
                    point_in_convex(p, &poly) || distance_to_outline(p, &poly) <= margin
                }
                HitArea::Surface => {
                    point_in_convex(p, &poly)
                        || distance_to_outline(p, &poly) <= margin
                        || self.name_hit(s, p, margin)
                }
            };
            hit.then(|| s.id.clone())
        })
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
        // A press inside the selected text box starts its drag; a click without Shift keeps it.
        if !mods.shift && self.press_inside_selected_text_box(press_doc) {
            let id = self.text_box.clone().expect("the box has a shape");
            self.gesture = Gesture::Pointing(Pointing {
                target: Some(id),
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: false,
                deselect: Vec::new(),
                descend: false,
                forced: None,
                before: self.selection.clone(),
                inside_text_box: true,
                selects_text_box: true,
            });
            return;
        }
        // Any other press on the board clears the box selection.
        self.text_box = None;
        if self.press_on_handle(screen, mods) {
            return;
        }
        // Alt and Control force a region selection from anywhere: the press hits no shape, so it
        // selects, moves and resizes nothing. Control wins when both are held (design D2).
        let forced = if mods.ctrl {
            Some(BrushKind::Lasso)
        } else if mods.alt {
            Some(BrushKind::Rect)
        } else {
            None
        };
        if forced.is_some() {
            self.gesture = Gesture::Pointing(Pointing {
                target: None,
                press_screen: screen,
                press_doc,
                press_t: t,
                shift: mods.shift,
                deselect: Vec::new(),
                descend: false,
                forced,
                before: self.selection.clone(),
                inside_text_box: false,
                selects_text_box: false,
            });
            return;
        }
        let target = self.hit(press_doc);
        let before = self.selection.clone();
        // The box is selected on the release of a click on the text of the shape that is already
        // the only selected one; a click on a shape that is not selected selects the shape only.
        let selects_text_box = !mods.shift
            && target
                .as_ref()
                .is_some_and(|id| self.text_box_click(id, press_doc));
        let mut deselect = Vec::new();
        let mut descend = false;
        match &target {
            Some(id) if mods.shift => {
                // Shift takes the whole outermost group: it is added at the end of the selection,
                // or removed when every one of its shapes is already selected.
                let shapes = groups::ids_of(&self.doc, &groups::unit_of_outermost(&self.doc, id));
                if shapes.iter().all(|s| self.selection.contains(s)) {
                    deselect = shapes;
                } else {
                    for shape in shapes {
                        if !self.selection.contains(&shape) {
                            self.selection.push(shape);
                        }
                    }
                }
            }
            Some(id) if !self.selection.contains(id) => self.selection = self.unit_selection(id),
            Some(_) => descend = true,
            None if !mods.shift => self.selection.clear(),
            None => {}
        }
        self.gesture = Gesture::Pointing(Pointing {
            target,
            press_screen: screen,
            press_doc,
            press_t: t,
            shift: mods.shift,
            deselect,
            descend,
            forced: None,
            before,
            inside_text_box: false,
            selects_text_box,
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
                } else if p.target.is_some() {
                    let mut t = self.start_translating(p.press_doc);
                    self.translate(&mut t, screen);
                    self.gesture = Gesture::Translating(t);
                } else {
                    let mut b = self.start_brushing(&p);
                    self.brush_move(&mut b, screen);
                    self.gesture = Gesture::Brushing(b);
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
            Gesture::Creating(c) => {
                let (dx, dy) = (screen.x - c.press_screen.x, screen.y - c.press_screen.y);
                // A press that becomes a drag creates nothing and leaves the tool armed.
                self.gesture = if dx * dx + dy * dy >= DRAG_DISTANCE * DRAG_DISTANCE {
                    Gesture::Canceled
                } else {
                    Gesture::Creating(c)
                };
            }
            other => self.gesture = other,
        }
    }

    fn pointer_up(&mut self) {
        match std::mem::take(&mut self.gesture) {
            Gesture::Creating(c) => self.create_shape(&c.kind, c.press_doc),
            Gesture::Translating(t) => {
                // The parents are recomputed before the entry is built, so the change of parent
                // belongs to the undo step of the move (nested-containment, design D3.2).
                self.reparent_after_move(&t);
                let entry = Entry::between(&t.snapshot, &self.doc);
                self.history.record(entry);
            }
            Gesture::Resizing(r) => self.finish_resize(&r),
            Gesture::MovingTextBox(m) => {
                let entry = Entry::between(&[m.snapshot], &self.doc);
                self.history.record(entry);
            }
            Gesture::ResizingTextBox(r) => self.finish_text_box_resize(&r),
            Gesture::Pointing(Pointing {
                target: Some(id),
                descend,
                deselect,
                press_screen,
                press_t,
                shift,
                selects_text_box,
                ..
            }) => {
                if selects_text_box {
                    // The box belongs to one shape, not to its group: the click selects it and
                    // leaves the selection as it is, without descending (`text-box`, design D11).
                    self.text_box = Some(id.clone());
                } else if descend {
                    let selection = self.selection.clone();
                    self.selection = groups::click_selection(&self.doc, &selection, &id);
                } else if !deselect.is_empty() {
                    self.selection.retain(|s| !deselect.contains(s));
                }
                if !shift {
                    self.register_click(id, press_screen, press_t);
                }
            }
            // The selection of the region stays; nothing was recorded. A forced press released
            // before the threshold is a click on the background: it clears the selection unless
            // Shift was held at the press (design D2).
            Gesture::Pointing(Pointing {
                target: None,
                shift,
                ..
            }) => {
                if !shift {
                    self.selection.clear();
                }
            }
            Gesture::Brushing(_) | Gesture::Canceled | Gesture::Idle => {}
        }
    }

    /// The shapes a plain click on `id` selects: every shape of its outermost group, or the shape
    /// itself when it is in none (`groups`, design D2).
    fn unit_selection(&self, id: &ShapeId) -> Vec<ShapeId> {
        groups::ids_of(&self.doc, &groups::unit_of_outermost(&self.doc, id))
    }

    /// The selected shapes, closed under descent: every shape they contain, at every depth, in
    /// paint order (nested-containment, design D4). A container moved with them carries them all
    /// by the same offset, and a deletion takes the whole subtree.
    fn moving_set(&self) -> BTreeSet<ShapeId> {
        let selected: BTreeSet<ShapeId> = self.selection.iter().cloned().collect();
        closure(&self.doc, &selected)
    }

    fn start_translating(&self, press_doc: Pt) -> Translating {
        let moving = self.moving_set();
        let snapshot = self
            .doc
            .shapes
            .iter()
            .filter(|s| moving.contains(&s.id))
            .cloned()
            .collect();
        Translating {
            press_doc,
            snapshot,
            moving,
            clamp: None,
            accepted: pt(0.0, 0.0),
            guides: Vec::new(),
        }
    }

    /// The parts of every footprint, for the non-overlap clamp. A shape with no Base has no
    /// footprint and never constrains anything.
    fn clamp_parts(&self, moving: &BTreeSet<ShapeId>) -> Vec<Part> {
        let mut owners: BTreeMap<ShapeId, usize> = BTreeMap::new();
        let mut parts = Vec::new();
        for s in &self.doc.shapes {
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
            .map(|s| guides::bounds(s.x, s.y, s.w, s.h))
            .reduce(guides::union)
            .unwrap_or(guides::bounds(0.0, 0.0, 0.0, 0.0))
    }

    /// The boxes a move aligns on: every shape outside the moved set, taken alone. A member of the
    /// moved Base is in the set and never a reference; the parent Base of a moved member is not in
    /// the set and is one (design D3).
    fn reference_boxes(&self, moving: &BTreeSet<ShapeId>) -> Vec<Bounds> {
        self.doc
            .shapes
            .iter()
            .filter(|s| !moving.contains(&s.id))
            .map(|s| guides::bounds(s.x, s.y, s.w, s.h))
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
    /// design D3.2). A kind that cannot be contained (the Post-it) never gets a parent.
    fn reparent_after_move(&mut self, t: &Translating) {
        for snapshot in &t.snapshot {
            if snapshot
                .parent
                .as_ref()
                .is_some_and(|p| t.moving.contains(p))
            {
                continue;
            }
            let Some(shape) = self.doc.find(&snapshot.id).cloned() else {
                continue;
            };
            if !contained(&shape) {
                continue;
            }
            let Some(index) = self.doc.shapes.iter().position(|s| s.id == shape.id) else {
                continue;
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
    }

    fn apply_offset(&mut self, t: &Translating) {
        for s in &t.snapshot {
            if let Some(d) = self.doc.find_mut(&s.id) {
                d.x = s.x + t.accepted.x;
                d.y = s.y + t.accepted.y;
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

    fn key_down(&mut self, key: &str, mods: Mods) {
        let key = key.to_lowercase();
        if key == "escape" {
            match std::mem::take(&mut self.gesture) {
                Gesture::Translating(t) => {
                    for s in &t.snapshot {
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
                Gesture::Brushing(b) => self.cancel_brushing(b),
                // The press already started is canceled, so its release creates nothing.
                Gesture::Creating(_) => {
                    self.tool = None;
                    self.gesture = Gesture::Canceled;
                }
                _ => {
                    self.tool = None;
                    self.text_box = None;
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
        if !undo && !redo {
            return;
        }
        let order_before: Vec<ShapeId> = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        let ids = if undo {
            self.history.undo(&mut self.doc)
        } else {
            self.history.redo(&mut self.doc)
        };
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

#[path = "editor_text_box.rs"]
mod text_box_edit;

#[path = "editor_compose.rs"]
mod composing;

#[path = "editor_groups.rs"]
mod grouping;

#[cfg(test)]
#[path = "editor_tests.rs"]
mod tests;

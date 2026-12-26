//! Creation and deletion of shapes: where a created shape sits in the paint order, which container
//! it belongs to, and how a gesture is recorded as one undo step (foundations, design D5 and D7;
//! nested-containment, design D3 and D4).

use std::collections::BTreeSet;

use board_model::Shape;
use board_model::{Avatar, KindId, ShapeDef, ShapeId, ToolFamily, definition};

use super::{Drawing, Editor, shape_polygon, turned_bounds};
use crate::delta::{DropGhost, Guide};
use crate::drawing::drawn_box;
use crate::geometry::{Pt, pt};
use crate::grid;
use crate::groups::normalize;
use crate::guides;
use crate::history::{Entry, Op};
use crate::ids::issue_id_in;
use crate::input::Mods;
use crate::membership::{base_owner, effective_layer, in_footprint, is_base, parent_for};
use crate::placement::{Footprint, place};

impl Editor {
    /// Creates one shape of `kind` centered on `center` at the default size of its kind, records
    /// it as one undo step, disarms the tool and selects the new shape.
    pub(super) fn create_shape(&mut self, kind: &KindId, center: Pt) {
        let Some(def) = definition(kind) else { return };
        let placed = self.creation_box(kind, def, center, false);
        self.insert_created(kind, def, placed);
    }

    /// The drop of a palette tile (change `palette-drag-drop`, design D2): the creation of a click
    /// placement at `center`, the armed tool kept as it was.
    pub(super) fn drop_shape(&mut self, kind: &KindId, center: Pt) {
        let Some(def) = definition(kind) else { return };
        let tool = self.tool.clone();
        let placed = self.creation_box(kind, def, center, true);
        self.insert_created(kind, def, placed);
        self.tool = tool;
    }

    /// Where a new shape of `kind` centred on `center` goes, at the default size of its kind: its
    /// top-left corner and its final centre (change `palette-drag-drop`, design D2). With
    /// `with_guides` (a drop) and the guides on, the box first snaps to the alignment guides as a
    /// move does, and the magnet only moves the axes a guide left free.
    fn creation_box(
        &self,
        kind: &KindId,
        def: &ShapeDef,
        center: Pt,
        with_guides: bool,
    ) -> CreationBox {
        // The magnet puts the top-left corner of the new shape on the nearest dots, at the default
        // size; the center used for the parent and the Base placement is the one of that box, so
        // the placement wins over the magnet when it moves the Base (design D3).
        // A frame takes the ratio of the document (frames, design D5).
        let (w, h) = self.default_size_of(def);
        let mut x = center.x - w / 2.0;
        let mut y = center.y - h / 2.0;
        let (mut guide_x, mut guide_y) = (false, false);
        if with_guides && self.doc.settings.guides {
            let start = turned_bounds(&self.new_shape(kind, def, ShapeId::new(""), x, y));
            let refs = self.reference_boxes(&BTreeSet::new());
            let threshold = guides::GUIDE_THRESHOLD / self.camera.zoom;
            let (shift_x, shift_y) = guides::shift_axes(&start, &refs, threshold);
            x += shift_x.unwrap_or(0.0);
            y += shift_y.unwrap_or(0.0);
            (guide_x, guide_y) = (shift_x.is_some(), shift_y.is_some());
        }
        if self.doc.settings.snap {
            if !guide_x {
                x = grid::snap(x);
            }
            if !guide_y {
                y = grid::snap(y);
            }
        }
        let mut center = pt(x + w / 2.0, y + h / 2.0);
        let probe = self.new_shape(kind, def, ShapeId::new(""), x, y);
        let mut placed = false;
        if is_base(&probe) && self.doc.settings.non_overlap {
            // Only a Base is subject to the rule. The place found is the place recorded, so redo
            // does not run the search again.
            let at = place(
                center,
                |c| vec![centered_polygon(&probe, c)],
                &self.footprints(),
            );
            x = at.x - w / 2.0;
            y = at.y - h / 2.0;
            placed = at != center;
            center = at;
        }
        // The guides are those of the final place, none when the Base placement moved it (as a
        // move drops the guides of a clamped position).
        let guides = if with_guides && self.doc.settings.guides && !placed {
            let refs = self.reference_boxes(&BTreeSet::new());
            let margin = guides::GUIDE_MARGIN / self.camera.zoom;
            let at = Shape { x, y, ..probe };
            guides::alignments(&turned_bounds(&at), &refs, margin)
        } else {
            Vec::new()
        };
        CreationBox {
            x,
            y,
            w,
            h,
            center,
            guides,
        }
    }

    /// The ghost of a drop of `kind` centred on `center` and its guides (change
    /// `palette-drag-drop`, design D3), or `None` for a kind the current page does not offer.
    pub(super) fn drop_preview(
        &self,
        kind: &KindId,
        center: Pt,
    ) -> Option<(DropGhost, Vec<Guide>)> {
        let def = definition(kind).filter(|d| self.offers(ToolFamily::of(d.family)))?;
        let b = self.creation_box(kind, def, center, true);
        let ghost = DropGhost {
            kind: kind.0.clone(),
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
        };
        Some((ghost, b.guides))
    }

    /// Inserts a new shape of `kind` at the place `placed`, in its rank of the paint order and in
    /// its parent, and records it as one undo step.
    fn insert_created(&mut self, kind: &KindId, def: &ShapeDef, placed: CreationBox) {
        let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), kind);
        let mut shape = self.new_shape(kind, def, id, placed.x, placed.y);
        let index = self.paint_index(def.layer);
        // The parent is the topmost container drawn below the shape, at its final place: after the
        // magnet and after the Base placement (design D3.1). A kind that cannot be contained (the
        // Post-it) has none.
        shape.parent = if def.role.contained {
            parent_for(&self.doc, index, placed.center)
        } else {
            None
        };
        self.doc.shapes.insert(index, shape.clone());
        self.finish_creation(def, shape, index);
    }

    /// A new shape of `kind` at `(x, y)`, at the default size of its kind, with no parent: the
    /// fields every creation starts from (a click and a drawing).
    pub(super) fn new_shape(
        &self,
        kind: &KindId,
        def: &ShapeDef,
        id: ShapeId,
        x: f64,
        y: f64,
    ) -> Shape {
        let (w, h) = self.default_size_of(def);
        let mut shape = Shape {
            id,
            kind: kind.clone(),
            parent: None,
            x,
            y,
            w,
            h,
            angle: None,
            text: None,
            // A kind that is an avatar starts with the face and the role of its kind.
            avatar: def.avatar.map(|a| Avatar {
                face: a.default_face.to_owned(),
                lead: a.default_lead,
            }),
            // A new shape has no fill: the Base toolbar gives it one (base-toolbar, design D1).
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
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
            number: def.numbered.then(|| self.next_number(kind)),
            asset: None,
        };
        self.name_new_frame(def, &mut shape);
        shape
    }

    /// Records the creation of `shape`, already in the document at `index`, as one undo step,
    /// disarms the tool and selects the new shape.
    fn finish_creation(&mut self, def: &ShapeDef, shape: Shape, index: usize) {
        let id = shape.id.clone();
        self.record_step(Entry {
            ops: vec![Op::Create { shape, index }],
        });
        self.tool = None;
        self.selection = vec![id.clone()];
        // A kind that asks for it opens at once, so that what is typed next goes into it. A label
        // does not: it is opened on purpose.
        if def.text.is_some_and(|t| t.opens_on_create) {
            self.editing = Some(id.clone());
        }
        self.dirty.insert(id);
        self.order_dirty = true;
    }

    /// The first move of a drag with the tool of a kind drawn by a drag (shapes-core, design D5):
    /// the shape is inserted on top of its rank, with no parent and no history entry. `None` for a
    /// kind that is not drawn by a drag.
    pub(super) fn start_drawing(&mut self, kind: &KindId, press_doc: Pt) -> Option<Drawing> {
        // A frame is drawn by a drag as well, with the ratio of the document (frames, design D5).
        let def = definition(kind).filter(|d| d.draw.is_some() || d.frame.is_some())?;
        let counter = self.doc.next_id;
        let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), kind);
        let shape = self.new_shape(kind, def, id.clone(), press_doc.x, press_doc.y);
        let index = self.paint_index(def.layer);
        self.doc.shapes.insert(index, shape);
        self.text_box = None;
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        Some(Drawing {
            kind: kind.clone(),
            press_doc,
            id,
            index,
            counter,
        })
    }

    /// Escape during a drawing: the shape leaves the document, the id counter is the one of the
    /// press, so that the ids of a session do not depend on a cancelled drawing, and the tool is
    /// disarmed. No step is recorded.
    pub(super) fn cancel_drawing(&mut self, d: Drawing) {
        if self.doc.shapes.get(d.index).is_some_and(|s| s.id == d.id) {
            self.doc.shapes.remove(d.index);
        }
        self.doc.next_id = d.counter;
        self.tool = None;
        self.dirty.insert(d.id);
        self.order_dirty = true;
    }

    /// The drawn shape takes the box between the press and the pointer.
    pub(super) fn draw_to(&mut self, d: &mut Drawing, screen: Pt, mods: Mods) {
        let Some(def) = definition(&d.kind) else {
            return;
        };
        let (mut min_w, mut min_h) = def.resize.map_or((1.0, 1.0), |r| (r.min_w, r.min_h));
        let fixed_ratio = def.resize.and_then(|r| r.keep_ratio);
        let mut ratio = fixed_ratio.or(def.draw.map(|p| p.ratio)).unwrap_or(1.0);
        let mut shift = mods.shift || fixed_ratio.is_some();
        // A frame forces the ratio of the document whatever Shift is, from its minimum width
        // (frames, design D5).
        if let Some(f) = def.frame {
            ratio = self.frame_ratio();
            shift = true;
            min_w = f.min_width;
            min_h = f.min_width / ratio;
        }
        let pointer = self.screen_to_doc(screen);
        let b = drawn_box(
            d.press_doc,
            pointer,
            shift,
            ratio,
            (min_w, min_h),
            self.doc.settings.snap,
        );
        if let Some(s) = self.doc.shapes.get_mut(d.index) {
            s.x = b.x;
            s.y = b.y;
            s.w = b.w;
            s.h = b.h;
            self.dirty.insert(d.id.clone());
        }
    }

    /// The release of a drawing: the parent under the centre of the drawn box, one undo step, the
    /// tool disarmed and the shape selected.
    pub(super) fn finish_drawing(&mut self, d: Drawing) {
        let Some(def) = definition(&d.kind) else {
            return;
        };
        let Some(s) = self.doc.shapes.get(d.index) else {
            return;
        };
        let center = pt(s.x + s.w / 2.0, s.y + s.h / 2.0);
        let parent = if def.role.contained {
            parent_for(&self.doc, d.index, center)
        } else {
            None
        };
        self.doc.shapes[d.index].parent = parent;
        let shape = self.doc.shapes[d.index].clone();
        self.finish_creation(def, shape, d.index);
    }

    /// The number a new shape of a `numbered` kind takes: one more than the largest number carried
    /// by a shape of that kind, and 1 when the document holds none (lifecycle-badges, design D2).
    /// Nothing is stored: the document is scanned at the moment of the creation, so a deletion, an
    /// undo and an open all give the right next number with no extra state. A shape of the kind
    /// without a stored number counts as 1.
    fn next_number(&self, kind: &KindId) -> u32 {
        self.doc
            .shapes
            .iter()
            .filter(|s| &s.kind == kind)
            .map(Shape::number_or_first)
            .max()
            .map_or(1, |largest| largest.saturating_add(1))
    }

    /// Deletes the selected shapes and everything they contain, at every depth, as one undo step.
    pub(super) fn delete_selection(&mut self) {
        let doomed = self.doomed_set();
        if doomed.is_empty() {
            return;
        }
        let entry = self.delete_shapes(doomed);
        self.record_step(entry);
        // The locked elements of the selection stay, selected (change `shape-lock`).
        let doc = &self.doc;
        self.selection
            .retain(|id| doc.find(id).is_some_and(|s| s.locked));
    }

    /// Deletes the shapes `doomed` (closed under descent by the caller) and the connectors attached
    /// to them, and returns the entry that records it, for the Delete key and the `delete` command
    /// (change `agent-commands`, design D7). The operations go from the highest index to the
    /// lowest, so that every recorded index is valid when its undo runs (the lowest comes back
    /// first).
    pub(super) fn delete_shapes(&mut self, mut doomed: BTreeSet<ShapeId>) -> Entry {
        // The connectors attached to a deleted shape go with it, in the same step; a connector
        // selected with its shapes is in the set once (connectors-model, design D9).
        doomed.extend(super::connectors_edit::attached_to(&self.doc, &doomed));
        // The groups and every surviving shape that carries one, for the normalization below and
        // for the one history entry that holds it (`groups`, design D8).
        let groups_before = self.doc.groups.clone();
        let shapes_before: Vec<Shape> = self
            .doc
            .shapes
            .iter()
            .filter(|s| s.group.is_some() && !doomed.contains(&s.id))
            .cloned()
            .collect();
        let mut ops = Vec::new();
        for index in (0..self.doc.shapes.len()).rev() {
            if doomed.contains(&self.doc.shapes[index].id) {
                let shape = self.doc.shapes.remove(index);
                self.dirty.insert(shape.id.clone());
                ops.push(Op::Delete { shape, index });
            }
        }
        // A group left with fewer than two children is dissolved in the same step.
        normalize(&mut self.doc);
        ops.extend(Entry::between(&shapes_before, &self.doc).ops);
        for shape in &shapes_before {
            self.dirty.insert(shape.id.clone());
        }
        if groups_before != self.doc.groups {
            ops.push(Op::Groups {
                before: groups_before,
                after: self.doc.groups.clone(),
            });
        }
        self.order_dirty = true;
        Entry { ops }
    }

    /// The footprint of every Base, in paint order: its outline and every shape that belongs to it,
    /// at every depth (nested-containment, design D4). A marker belongs to the Base above it but
    /// adds nothing to its footprint: it owns none and may overlap any Base (spec `base-marker`).
    pub(super) fn footprints(&self) -> Vec<Footprint> {
        self.doc
            .shapes
            .iter()
            .filter(|s| is_base(s))
            .map(|base| {
                let mut parts = vec![shape_polygon(base)];
                parts.extend(
                    self.doc
                        .shapes
                        .iter()
                        .filter(|s| {
                            s.id != base.id
                                && in_footprint(s)
                                && base_owner(&self.doc, s).as_ref() == Some(&base.id)
                        })
                        .map(shape_polygon),
                );
                Footprint { parts }
            })
            .collect()
    }

    /// Where a new shape of `layer` goes in the paint order: just after the last shape whose
    /// effective layer rank is the same or lower, so equal ranks stack in creation order and higher
    /// ranks stay in front. The effective layer puts a marker with the avatars (design D2).
    pub(super) fn paint_index(&self, layer: u8) -> usize {
        self.doc
            .shapes
            .iter()
            .rposition(|s| effective_layer(s) <= layer)
            .map_or(0, |i| i + 1)
    }
}

/// The place of a new shape: its top-left corner and its centre, after the magnet and the Base
/// placement.
#[derive(Debug, Clone)]
struct CreationBox {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    center: Pt,
    /// The alignment guides of the place, for the ghost of a drop.
    guides: Vec<Guide>,
}

/// The polygon of `shape` moved so that its center is `center`.
fn centered_polygon(shape: &Shape, center: Pt) -> crate::geometry::Poly {
    shape_polygon(&Shape {
        x: center.x - shape.w / 2.0,
        y: center.y - shape.h / 2.0,
        ..shape.clone()
    })
}

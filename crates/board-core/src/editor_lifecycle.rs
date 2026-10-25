//! Creation and deletion of shapes: where a created shape sits in the paint order, which Base it
//! belongs to, and how a gesture is recorded as one undo step (foundations, design D5 and D7).

use board_model::{Avatar, KindId, Role, Shape, ShapeDef, ShapeId, definition};

use super::{Editor, shape_polygon};
use crate::geometry::{Pt, point_in_convex, pt};
use crate::grid;
use crate::groups::normalize;
use crate::history::{Entry, Op};
use crate::ids::issue_id;
use crate::membership::{members_of, role_of};
use crate::placement::{Footprint, place};

impl Editor {
    /// Creates one shape of `kind` centered on `center` at the default size of its kind, records
    /// it as one undo step, disarms the tool and selects the new shape.
    pub(super) fn create_shape(&mut self, kind: &KindId, center: Pt) {
        let Some(def) = definition(kind) else { return };
        let id = issue_id(&mut self.doc, kind);
        // The magnet puts the top-left corner of the new shape on the nearest dots, at the default
        // size; the center used for the parent and the Base placement is the one of that box, so
        // the placement wins over the magnet when it moves the Base (design D3).
        let mut x = center.x - def.default_size.w / 2.0;
        let mut y = center.y - def.default_size.h / 2.0;
        if self.doc.settings.snap {
            x = grid::snap(x);
            y = grid::snap(y);
        }
        let center = pt(x + def.default_size.w / 2.0, y + def.default_size.h / 2.0);
        let parent = self.parent_for(def, center);
        let mut shape = Shape {
            id: id.clone(),
            kind: kind.clone(),
            parent,
            x,
            y,
            w: def.default_size.w,
            h: def.default_size.h,
            rotation: 0.0,
            text: None,
            // A kind that is an avatar starts as a Member with the default face of its kind.
            avatar: def.avatar.map(|a| Avatar {
                face: a.default_face.to_owned(),
                lead: false,
            }),
            // A new shape has no fill: the Base toolbar gives it one (base-toolbar, design D1).
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            text_box: None,
            text_fit: false,
            group: None,
        };
        if def.role == Role::Container && self.doc.settings.non_overlap {
            // Only a Base is subject to the rule. The place found is the place recorded, so redo
            // does not run the search again.
            let at = place(
                center,
                |c| vec![centered_polygon(&shape, c)],
                &self.footprints(),
            );
            shape.x = at.x - shape.w / 2.0;
            shape.y = at.y - shape.h / 2.0;
        }
        let index = self.paint_index(def);
        self.doc.shapes.insert(index, shape.clone());
        self.history.record(Entry {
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

    /// Deletes the selected shapes and the members of the selected Bases as one undo step. The
    /// operations go from the highest index to the lowest, so that every recorded index is valid
    /// when its undo runs (the lowest comes back first).
    pub(super) fn delete_selection(&mut self) {
        let doomed = self.moving_set();
        if doomed.is_empty() {
            return;
        }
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
        self.history.record(Entry { ops });
        self.selection.clear();
        self.order_dirty = true;
    }

    /// The footprint of every Base, in paint order: its outline and its members.
    pub(super) fn footprints(&self) -> Vec<Footprint> {
        self.doc
            .shapes
            .iter()
            .filter(|s| role_of(s) == Role::Container)
            .map(|base| {
                let mut parts = vec![shape_polygon(base)];
                parts.extend(members_of(&self.doc, &base.id).map(shape_polygon));
                Footprint { parts }
            })
            .collect()
    }

    /// Where a new shape goes in the paint order: just after the last shape whose layer rank is
    /// the same or lower, so equal ranks stack in creation order and higher ranks stay in front.
    pub(super) fn paint_index(&self, def: &ShapeDef) -> usize {
        self.doc
            .shapes
            .iter()
            .rposition(|s| definition(&s.kind).is_none_or(|d| d.layer <= def.layer))
            .map_or(0, |i| i + 1)
    }

    /// The Base a new member belongs to: the last container in paint order whose outline
    /// contains the center. Other roles have no parent.
    pub(super) fn parent_for(&self, def: &ShapeDef, center: Pt) -> Option<ShapeId> {
        if def.role != Role::Member {
            return None;
        }
        self.doc
            .shapes
            .iter()
            .rev()
            .find(|s| {
                definition(&s.kind).is_some_and(|d| d.role == Role::Container)
                    && point_in_convex(center, &shape_polygon(s))
            })
            .map(|s| s.id.clone())
    }
}

/// The polygon of `shape` moved so that its center is `center`.
fn centered_polygon(shape: &Shape, center: Pt) -> crate::geometry::Poly {
    shape_polygon(&Shape {
        x: center.x - shape.w / 2.0,
        y: center.y - shape.h / 2.0,
        ..shape.clone()
    })
}

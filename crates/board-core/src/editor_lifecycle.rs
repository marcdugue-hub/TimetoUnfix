//! Creation and deletion of shapes: where a created shape sits in the paint order, which Base it
//! belongs to, and how a gesture is recorded as one undo step (foundations, design D5 and D7).

use board_model::{KindId, Role, Shape, ShapeDef, ShapeId, definition};

use super::{Editor, shape_polygon};
use crate::geometry::{Pt, point_in_convex};
use crate::history::{Entry, Op};
use crate::ids::issue_id;

impl Editor {
    /// Creates one shape of `kind` centered on `center` at the default size of its kind, records
    /// it as one undo step, disarms the tool and selects the new shape.
    pub(super) fn create_shape(&mut self, kind: &KindId, center: Pt) {
        let Some(def) = definition(kind) else { return };
        let id = issue_id(&mut self.doc, kind);
        let parent = self.parent_for(def, center);
        let shape = Shape {
            id: id.clone(),
            kind: kind.clone(),
            parent,
            x: center.x - def.default_size.w / 2.0,
            y: center.y - def.default_size.h / 2.0,
            w: def.default_size.w,
            h: def.default_size.h,
            rotation: 0.0,
        };
        let index = self.paint_index(def);
        self.doc.shapes.insert(index, shape.clone());
        self.history.record(Entry {
            ops: vec![Op::Create { shape, index }],
        });
        self.tool = None;
        self.selection = vec![id.clone()];
        self.dirty.insert(id);
        self.order_dirty = true;
    }

    /// Where a new shape goes in the paint order: just after the last shape whose layer rank is
    /// the same or lower, so equal ranks stack in creation order and higher ranks stay in front.
    fn paint_index(&self, def: &ShapeDef) -> usize {
        self.doc
            .shapes
            .iter()
            .rposition(|s| definition(&s.kind).is_none_or(|d| d.layer <= def.layer))
            .map_or(0, |i| i + 1)
    }

    /// The Base a new member belongs to: the last container in paint order whose outline
    /// contains the center. Other roles have no parent.
    fn parent_for(&self, def: &ShapeDef, center: Pt) -> Option<ShapeId> {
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

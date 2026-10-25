//! Duplicating, copying and pasting (clipboard, design D3). A duplicate and a paste are one
//! insertion of copies, so ids, membership, paint order and placement are written once.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Fragment, Role, Shape, ShapeId, definition};

use super::{Editor, shape_polygon};
use crate::geometry::{Poly, Pt, polygon_bounds, pt, translate};
use crate::history::{Entry, Op};
use crate::ids::issue_id;
use crate::membership::role_of;
use crate::placement::place;

/// Where a duplicate lands from its originals, in document units (`clipboard`, Duplicating the
/// selection). Ours to change.
const DUPLICATE_OFFSET: f64 = 24.0;

/// Where a group of copies is put before the non-overlap rule moves it.
enum Anchor {
    /// Moved by this offset from where the originals are.
    Offset(f64, f64),
    /// Moved so that the center of the box that holds the group is this document point.
    Center(Pt),
}

impl Editor {
    /// What a copy puts on the clipboard: the selected shapes and the members of the selected
    /// Bases, in paint order. `None` when nothing is selected. It changes nothing.
    ///
    /// The ids are local to the fragment (`c0`, `c1`, ... in paint order), so that the clipboard
    /// holds no id that the document issued; a parent outside the fragment is dropped.
    pub fn copy_fragment(&self) -> Option<Fragment> {
        let copied = self.moving_set();
        if copied.is_empty() {
            return None;
        }
        let originals: Vec<&Shape> = self
            .doc
            .shapes
            .iter()
            .filter(|s| copied.contains(&s.id))
            .collect();
        let local: BTreeMap<&ShapeId, ShapeId> = originals
            .iter()
            .enumerate()
            .map(|(i, s)| (&s.id, ShapeId(format!("c{i}"))))
            .collect();
        Some(Fragment {
            groups: Vec::new(),
            shapes: originals
                .iter()
                .map(|s| Shape {
                    id: local[&s.id].clone(),
                    parent: s.parent.as_ref().and_then(|p| local.get(p)).cloned(),
                    ..(*s).clone()
                })
                .collect(),
        })
    }

    /// Cmd or Ctrl and D: copies the selection beside the originals. The clipboard is not touched.
    pub(super) fn duplicate_selection(&mut self) {
        if let Some(fragment) = self.copy_fragment() {
            self.insert_copies(
                &fragment,
                &Anchor::Offset(DUPLICATE_OFFSET, DUPLICATE_OFFSET),
            );
        }
    }

    /// Cmd or Ctrl and V: puts the copies of a fragment where the pointer is, a screen point.
    pub(super) fn paste_fragment(&mut self, fragment: &Fragment, screen: Pt) {
        let at = self.screen_to_doc(screen);
        self.insert_copies(fragment, &Anchor::Center(at));
    }

    /// Inserts copies of the shapes of a fragment as one undo step and selects the copies that have
    /// no parent among the copies. A fragment with no shape, or with a kind that has no
    /// definition, changes nothing.
    fn insert_copies(&mut self, fragment: &Fragment, anchor: &Anchor) {
        if fragment.shapes.is_empty()
            || fragment
                .shapes
                .iter()
                .any(|s| definition(&s.kind).is_none())
        {
            return;
        }

        // 1. New ids, and the parents remapped to them; a parent outside the group is dropped.
        let mut renamed: BTreeMap<ShapeId, ShapeId> = BTreeMap::new();
        let mut copies: Vec<Shape> = Vec::with_capacity(fragment.shapes.len());
        for original in &fragment.shapes {
            let id = issue_id(&mut self.doc, &original.kind);
            renamed.insert(original.id.clone(), id.clone());
            copies.push(Shape {
                id,
                ..original.clone()
            });
        }
        for copy in &mut copies {
            copy.parent = copy.parent.as_ref().and_then(|p| renamed.get(p)).cloned();
        }
        let grouped: BTreeSet<ShapeId> = copies
            .iter()
            .filter(|c| c.parent.is_some())
            .map(|c| c.id.clone())
            .collect();

        // 2. Where the anchor puts the group.
        let whole = center_of(
            copies
                .iter()
                .map(shape_polygon)
                .collect::<Vec<_>>()
                .as_slice(),
        );
        let (dx, dy) = match anchor {
            Anchor::Offset(x, y) => (*x, *y),
            Anchor::Center(p) => (p.x - whole.x, p.y - whole.y),
        };
        move_all(&mut copies, dx, dy);

        // 3. A group that holds a Base keeps its distance from the other Bases when the rule is
        // on. The place found is the place recorded, so redo does not search again.
        if self.doc.settings.non_overlap {
            let bases: BTreeSet<&ShapeId> = copies
                .iter()
                .filter(|c| role_of(c) == Role::Container)
                .map(|c| &c.id)
                .collect();
            let footprint: Vec<Poly> = copies
                .iter()
                .filter(|c| {
                    bases.contains(&c.id) || c.parent.as_ref().is_some_and(|p| bases.contains(p))
                })
                .map(shape_polygon)
                .collect();
            if !bases.is_empty() {
                let from = center_of(&footprint);
                let at = place(
                    from,
                    |c| {
                        footprint
                            .iter()
                            .map(|p| translate(p, c.x - from.x, c.y - from.y))
                            .collect()
                    },
                    &self.footprints(),
                );
                move_all(&mut copies, at.x - from.x, at.y - from.y);
            }
        }

        // 4. Each copy takes its place in the paint order by the layer rank of its kind, in the
        // order of the fragment, which keeps the order of the originals among themselves.
        let mut ops = Vec::with_capacity(copies.len());
        for copy in &copies {
            let Some(def) = definition(&copy.kind) else {
                continue;
            };
            let index = self.paint_index(def);
            self.doc.shapes.insert(index, copy.clone());
            ops.push(Op::Create {
                shape: copy.clone(),
                index,
            });
        }

        // 5. A member with no parent among the copies belongs to the Base that holds its center.
        for (copy, op) in copies.iter().zip(&mut ops) {
            let Some(def) = definition(&copy.kind) else {
                continue;
            };
            if copy.parent.is_some() || def.role != Role::Member {
                continue;
            }
            let center = center_of(&[shape_polygon(copy)]);
            let parent = self.parent_for(def, center);
            if let Some(slot) = self.doc.find_mut(&copy.id) {
                slot.parent = parent.clone();
            }
            if let Op::Create { shape, .. } = op {
                shape.parent = parent;
            }
        }

        // 6. One step; the copies that came without a parent are selected.
        self.history.record(Entry { ops });
        self.selection = copies
            .iter()
            .filter(|c| !grouped.contains(&c.id))
            .map(|c| c.id.clone())
            .collect();
        for copy in &copies {
            self.dirty.insert(copy.id.clone());
        }
        self.order_dirty = true;
    }
}

/// The center of the box that holds all the polygons.
fn center_of(polygons: &[Poly]) -> Pt {
    let all: Vec<Pt> = polygons.iter().flatten().copied().collect();
    let b = polygon_bounds(&all);
    pt((b.min_x + b.max_x) / 2.0, (b.min_y + b.max_y) / 2.0)
}

fn move_all(copies: &mut [Shape], dx: f64, dy: f64) {
    for copy in copies {
        copy.x += dx;
        copy.y += dy;
    }
}

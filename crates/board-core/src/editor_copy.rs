//! Duplicating, copying and pasting (clipboard, design D3). A duplicate and a paste are one
//! insertion of copies, so ids, membership, paint order and placement are written once.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Fragment, Group, GroupId, Shape, ShapeId, definition};

use super::{Editor, shape_polygon};
use crate::geometry::{Poly, Pt, polygon_bounds, pt, translate};
use crate::groups;
use crate::history::{Entry, Op};
use crate::ids::{issue_group_id, issue_id};
use crate::membership::{children_of, closure, contained, is_base};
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
    /// What a copy puts on the clipboard: the selected shapes and the direct children of the
    /// selected Bases, in paint order, as it does today. It changes nothing. A copy of a Turf or a
    /// Crew copies it alone: the copy of a subtree belongs to `nested-copy-resize` (design D6).
    ///
    /// The ids are local to the fragment (`c0`, `c1`, ... in paint order), so that the clipboard
    /// holds no id that the document issued; a parent outside the fragment is dropped.
    pub fn copy_fragment(&self) -> Option<Fragment> {
        let mut copied: BTreeSet<ShapeId> = self.selection.iter().cloned().collect();
        for id in &self.selection {
            if self.doc.find(id).is_some_and(is_base) {
                copied.extend(children_of(&self.doc, id).map(|c| c.id.clone()));
            }
        }
        self.fragment_of(&copied)
    }

    /// What a cut puts on the clipboard: every shape it is about to delete, so that a cut loses
    /// nothing (design D6). A cut deletes the whole subtree, so the fragment holds the closure of
    /// the selection, at every depth.
    pub fn cut_fragment(&self) -> Option<Fragment> {
        let selected: BTreeSet<ShapeId> = self.selection.iter().cloned().collect();
        self.fragment_of(&closure(&self.doc, &selected))
    }

    /// The fragment of a set of shapes, under ids local to the fragment.
    fn fragment_of(&self, copied: &BTreeSet<ShapeId>) -> Option<Fragment> {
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
        // The groups whose every shape below them is copied, under local `g0`, `g1`... ids in
        // document order (`groups`, design D9). A group with a child outside the copy is left
        // out, so no copied group can fall below two children.
        let mut local_groups: BTreeMap<&GroupId, GroupId> = BTreeMap::new();
        let mut carried: Vec<(&Group, GroupId)> = Vec::new();
        for group in &self.doc.groups {
            let below = groups::shapes_of(&self.doc, &group.id);
            if below.is_empty() || !below.iter().all(|id| copied.contains(id)) {
                continue;
            }
            let id = GroupId(format!("g{}", local_groups.len()));
            local_groups.insert(&group.id, id.clone());
            carried.push((group, id));
        }
        let groups: Vec<Group> = carried
            .iter()
            .map(|(original, id)| Group {
                id: id.clone(),
                parent: original
                    .parent
                    .as_ref()
                    .and_then(|parent| local_groups.get(parent))
                    .cloned(),
            })
            .collect();
        Some(Fragment {
            shapes: originals
                .iter()
                .map(|s| Shape {
                    id: local[&s.id].clone(),
                    parent: s.parent.as_ref().and_then(|p| local.get(p)).cloned(),
                    group: s.group.as_ref().and_then(|g| local_groups.get(g)).cloned(),
                    ..(*s).clone()
                })
                .collect(),
            groups,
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

        // 1. New ids, for the groups and for the shapes, and the parents and groups remapped to
        // them; a parent or a group outside the fragment is dropped (`groups`, design D9). The
        // new group ids come from the one counter, like the shape ids.
        let groups_before = self.doc.groups.clone();
        let mut renamed_groups: BTreeMap<GroupId, GroupId> = BTreeMap::new();
        let mut new_groups: Vec<Group> = Vec::with_capacity(fragment.groups.len());
        for group in &fragment.groups {
            let id = issue_group_id(&mut self.doc);
            renamed_groups.insert(group.id.clone(), id.clone());
            new_groups.push(Group { id, parent: None });
        }
        for (new, original) in new_groups.iter_mut().zip(fragment.groups.iter()) {
            new.parent = original
                .parent
                .as_ref()
                .and_then(|p| renamed_groups.get(p))
                .cloned();
        }
        let mut renamed: BTreeMap<ShapeId, ShapeId> = BTreeMap::new();
        let mut copies: Vec<Shape> = Vec::with_capacity(fragment.shapes.len());
        for original in &fragment.shapes {
            let id = issue_id(&mut self.doc, &original.kind);
            renamed.insert(original.id.clone(), id.clone());
            copies.push(Shape {
                id,
                group: original
                    .group
                    .as_ref()
                    .and_then(|g| renamed_groups.get(g))
                    .cloned(),
                ..original.clone()
            });
        }
        for copy in &mut copies {
            copy.parent = copy.parent.as_ref().and_then(|p| renamed.get(p)).cloned();
        }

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
                .filter(|c| is_base(c))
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

        // 5. A copy that can be contained and has no parent among the copies takes the parent its
        // place gives: the topmost container drawn below its center, at any depth.
        for (copy, op) in copies.iter().zip(&mut ops) {
            if definition(&copy.kind).is_none() {
                continue;
            }
            if copy.parent.is_some() || !contained(copy) {
                continue;
            }
            let center = center_of(&[shape_polygon(copy)]);
            let index = self
                .doc
                .shapes
                .iter()
                .position(|s| s.id == copy.id)
                .unwrap_or(0);
            let parent = crate::membership::parent_for(&self.doc, index, center);
            if let Some(slot) = self.doc.find_mut(&copy.id) {
                slot.parent = parent.clone();
            }
            if let Op::Create { shape, .. } = op {
                shape.parent = parent;
            }
        }

        // 6. The pasted groups join the document and are normalized with it: a pasted group that
        // would have fewer than two children is dissolved in the same step.
        self.doc.groups.extend(new_groups.iter().cloned());
        groups::normalize(&mut self.doc);
        let root_groups: BTreeSet<GroupId> = new_groups
            .iter()
            .filter(|g| g.parent.is_none())
            .map(|g| g.id.clone())
            .filter(|id| self.doc.groups.iter().any(|g| &g.id == id))
            .collect();
        let copy_ids: BTreeSet<&ShapeId> = copies.iter().map(|c| &c.id).collect();
        // The copies of the units: every shape of each pasted outermost group, and each pasted
        // shape with no group and no parent among the copies (design D9).
        self.selection = self
            .doc
            .shapes
            .iter()
            .filter(|s| copy_ids.contains(&s.id))
            .filter(|s| match &s.group {
                Some(_) => {
                    let chain = groups::chain(&self.doc, &s.id);
                    chain.iter().any(|g| root_groups.contains(g))
                }
                None => s
                    .parent
                    .as_ref()
                    .is_none_or(|parent| !copy_ids.contains(parent)),
            })
            .map(|s| s.id.clone())
            .collect();
        // One step: the shapes and the groups together (`groups`, design D8).
        if groups_before != self.doc.groups {
            ops.push(Op::Groups {
                before: groups_before,
                after: self.doc.groups.clone(),
            });
        }
        self.history.record(Entry { ops });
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

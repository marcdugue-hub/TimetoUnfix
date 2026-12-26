//! Duplicating, copying and pasting (clipboard, design D3). A duplicate and a paste are one
//! insertion of copies, so ids, membership, paint order and placement are written once.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Family, Fragment, Group, GroupId, Shape, ShapeId, definition};

use super::connectors_edit::{moved, remap_ends};
use super::{Editor, shape_polygon};
use crate::geometry::{Poly, Pt, polygon_bounds, pt, translate};
use crate::groups;
use crate::history::{Entry, Op};
use crate::ids::{issue_group_id_in, issue_id_in};
use crate::membership::{closure, contained, effective_layer, is_base};
use crate::placement::place;

/// Where a duplicate lands from its originals, in document units (`clipboard`, Duplicating the
/// selection). Ours to change.
const DUPLICATE_OFFSET: f64 = 24.0;

/// Where the same copy pasted again at the same centre lands, further right and down each time
/// (`clipboard`, "Pasting the same copy again cascades"). Ours to change.
const PASTE_CASCADE: f64 = 24.0;

/// The memory of the last paste (`clipboard`, "Pasting the same copy again cascades"): the content,
/// the document point of its centre and how many times that content was already pasted there. One
/// slot, session state, never a record.
#[derive(Debug, Clone)]
pub(super) struct PasteRepeat {
    fragment: Fragment,
    center: Pt,
    times: u32,
}

/// Where a group of copies is put before the non-overlap rule moves it.
pub(super) enum Anchor {
    /// Moved by this offset from where the originals are.
    Offset(f64, f64),
    /// Moved so that the center of the box that holds the group is this document point.
    Center(Pt),
}

/// What an insertion that records no entry gives back to the gesture that made it (design D3).
pub(super) struct Inserted {
    /// The ids of the copies, in paint order.
    pub ids: Vec<ShapeId>,
    /// The groups of the document before the insertion, for the one step of the gesture.
    pub groups: Vec<Group>,
    /// The document as it was before the insertion, ids included: Escape gives it back whole.
    pub document: Document,
}

impl Editor {
    /// The shapes a copy holds: every selected shape with everything it contains, at every depth,
    /// in paint order (`membership::closure`). A Crew brings its avatars, a Turf its Crews and
    /// their avatars, and a shape selected together with one of its ancestors is copied once.
    ///
    /// The ids are local to the fragment (`c0`, `c1`, ... in paint order), so that the clipboard
    /// holds no id that the document issued; a parent outside the fragment is dropped. The cut
    /// carries the same set: the page copies and then deletes what the fragment holds.
    pub fn copy_fragment(&self) -> Option<Fragment> {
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
                .map(|s| {
                    let mut copy = Shape {
                        id: local[&s.id].clone(),
                        parent: s.parent.as_ref().and_then(|p| local.get(p)).cloned(),
                        group: s.group.as_ref().and_then(|g| local_groups.get(g)).cloned(),
                        ..(*s).clone()
                    };
                    // An end attached to a copied shape names its local id; an end attached to a
                    // shape left out is free at its last position (connectors-model, design D10).
                    if let Some(c) = copy.connector.as_mut() {
                        remap_ends(c, |id| local.get(id).cloned());
                    }
                    copy
                })
                .collect(),
            groups,
        })
    }

    /// Cmd or Ctrl and D: copies the selection beside the originals. The clipboard is not touched
    /// and the memory of the paste is neither read nor written (`clipboard`).
    pub(super) fn duplicate_selection(&mut self) {
        if let Some(fragment) = self.copy_fragment() {
            let _ = self.insert_copies(
                &fragment,
                &Anchor::Offset(DUPLICATE_OFFSET, DUPLICATE_OFFSET),
            );
        }
    }

    /// Cmd or Ctrl and V: puts the copies of a fragment where the pointer is, a screen point. The
    /// same content pasted again at the same centre cascades 24 units further right and down each
    /// time (`clipboard`, "Pasting the same copy again cascades").
    pub(super) fn paste_fragment(&mut self, fragment: &Fragment, screen: Pt) {
        let at = self.screen_to_doc(screen);
        let times = match &self.paste_repeat {
            Some(last) if last.fragment == *fragment && last.center == at => last.times + 1,
            _ => 0,
        };
        let offset = PASTE_CASCADE * f64::from(times);
        let mut center = pt(at.x + offset, at.y + offset);
        let mut pasted = fragment.clone();
        if self.frames_refused {
            // The template editor (change `personal-page-templates`, design D9): the frames are
            // left out and the rest lands where it would have landed with them.
            let kept: Vec<Shape> = fragment
                .shapes
                .iter()
                .filter(|s| !definition(&s.kind).is_some_and(|d| d.family == Family::Frame))
                .cloned()
                .collect();
            if kept.len() < fragment.shapes.len() && !kept.is_empty() {
                let all = center_of(
                    &fragment
                        .shapes
                        .iter()
                        .map(shape_polygon)
                        .collect::<Vec<_>>(),
                );
                let rest = center_of(&kept.iter().map(shape_polygon).collect::<Vec<_>>());
                center = pt(center.x + rest.x - all.x, center.y + rest.y - all.y);
            }
            pasted.shapes = kept;
        }
        if !self.insert_copies(&pasted, &Anchor::Center(center)) {
            return;
        }
        self.paste_repeat = Some(PasteRepeat {
            fragment: fragment.clone(),
            center: at,
            times,
        });
    }

    /// A pasted text (`clipboard`, "Pasting what this application did not copy"): one free text
    /// of this canonical `text`, as high as the page measured (one line at least), pasted as a
    /// fragment of one shape, so that the place, the parent, the selection, the cascade and the
    /// one undo step are those of a paste of shapes.
    pub(super) fn paste_text(&mut self, text: &str, min_height: f64, screen: Pt) {
        let kind = board_model::KindId::new("text");
        let Some(def) = definition(&kind) else { return };
        let height = if min_height.is_finite() {
            min_height.max(def.default_size.h)
        } else {
            def.default_size.h
        };
        let fragment = Fragment {
            shapes: vec![Shape {
                id: ShapeId::new("c0"),
                kind,
                parent: None,
                x: 0.0,
                y: 0.0,
                w: def.default_size.w,
                h: height,
                angle: None,
                text: Some(text.to_owned()),
                avatar: None,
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
                number: None,
                asset: None,
            }],
            groups: Vec::new(),
        };
        self.paste_fragment(&fragment, screen);
    }

    /// Inserts copies of the shapes of a fragment as one undo step and selects the copies that have
    /// no parent among the copies. A fragment with no shape, or with a kind that has no
    /// definition, changes nothing: it answers `false`.
    fn insert_copies(&mut self, fragment: &Fragment, anchor: &Anchor) -> bool {
        let groups = self.doc.groups.clone();
        let Some(ids) = self.insert_copies_unrecorded(fragment, anchor) else {
            return false;
        };
        // One step: the shapes and the groups together (`groups`, design D8).
        self.record_step(self.creation_entry(&ids, groups));
        true
    }

    /// The duplicate drag of `board-interaction` (design D3): the same copies as a duplicate, at
    /// the place of `copied` — the closure of the set read at the press — and without an entry of
    /// its own, so that the gesture records one step from this insertion to its drop. `None` when
    /// the set holds no shape the document can copy.
    pub(super) fn insert_copies_of(
        &mut self,
        copied: &[ShapeId],
        anchor: &Anchor,
    ) -> Option<Inserted> {
        let copied: BTreeSet<ShapeId> = copied.iter().cloned().collect();
        let closed = closure(&self.doc, &copied);
        let fragment = self.fragment_of(&closed)?;
        let document = self.doc.clone();
        let groups = self.doc.groups.clone();
        let ids = self.insert_copies_unrecorded(&fragment, anchor)?;
        Some(Inserted {
            ids,
            groups,
            document,
        })
    }

    /// True when every shape of the set is of a unique kind that the document holds, so that a
    /// duplicate of the set would add nothing.
    pub(super) fn holds_only_unique(&self, set: Option<&[ShapeId]>) -> bool {
        let Some(set) = set else { return false };
        !set.is_empty()
            && set.iter().all(|id| {
                self.doc
                    .find(id)
                    .and_then(|s| definition(&s.kind))
                    .is_some_and(|d| d.unique)
            })
    }

    /// The fragment without the images whose asset the session does not hold (image-import,
    /// design D8): the clipboard text names the asset and carries no bytes, so a document that
    /// lacks it cannot show the picture. The image contains nothing, so no other shape has it as a
    /// parent; a group left with one child is dissolved with the paste.
    fn without_missing_assets(&self, fragment: &Fragment) -> Fragment {
        let shapes = fragment
            .shapes
            .iter()
            .filter(|s| {
                !definition(&s.kind).is_some_and(|d| d.image.is_some())
                    || s.asset
                        .as_ref()
                        .is_some_and(|a| self.assets.contains_key(a))
            })
            .cloned()
            .collect();
        Fragment {
            shapes,
            groups: fragment.groups.clone(),
        }
    }

    /// The fragment without the shapes of a unique kind that the document already holds. The
    /// shapes of a unique kind in the fragment itself are kept once, so that a hand-made fragment
    /// with two legends adds at most one.
    fn without_second_unique(&self, fragment: &Fragment) -> Fragment {
        let mut seen: BTreeSet<&str> = BTreeSet::new();
        let held = |kind: &str| self.doc.shapes.iter().any(|s| s.kind.as_str() == kind);
        let shapes = fragment
            .shapes
            .iter()
            .filter(|s| {
                let unique = definition(&s.kind).is_some_and(|d| d.unique);
                !unique || (!held(s.kind.as_str()) && seen.insert(s.kind.as_str()))
            })
            .cloned()
            .collect();
        Fragment {
            shapes,
            groups: fragment.groups.clone(),
        }
    }

    /// The entry that creates `ids` where the document now holds them, in paint order, plus the
    /// `Groups` operation when the insertion changed the list (`groups`, design D8).
    pub(super) fn creation_entry(&self, ids: &[ShapeId], groups: Vec<Group>) -> Entry {
        let created: BTreeSet<&ShapeId> = ids.iter().collect();
        let mut ops = Vec::with_capacity(ids.len() + 1);
        for (index, shape) in self.doc.shapes.iter().enumerate() {
            if created.contains(&shape.id) {
                ops.push(Op::Create {
                    shape: shape.clone(),
                    index,
                });
            }
        }
        if groups != self.doc.groups {
            ops.push(Op::Groups {
                before: groups,
                after: self.doc.groups.clone(),
            });
        }
        Entry { ops }
    }

    /// Inserts the copies and selects them, without recording: the caller owns the one entry of
    /// its gesture. Gives back the ids of the copies, in paint order.
    fn insert_copies_unrecorded(
        &mut self,
        fragment: &Fragment,
        anchor: &Anchor,
    ) -> Option<Vec<ShapeId>> {
        if fragment.shapes.is_empty()
            || fragment
                .shapes
                .iter()
                .any(|s| definition(&s.kind).is_none())
        {
            return None;
        }
        // A document holds at most one shape of a unique kind (the legend): a copy of one is
        // dropped, silently, while the document holds one, and the other shapes of the fragment
        // are inserted as they are. A fragment left with nothing changes nothing, and no id is
        // issued for it (spec `clipboard`, legend design D9). The unique kinds contain nothing,
        // so no other shape of the fragment has one as its parent.
        let fragment = &self.without_second_unique(fragment);
        // An image whose asset the session lacks is dropped in the same way and silently
        // (image-import, design D8).
        let fragment = &self.without_missing_assets(fragment);
        if fragment.shapes.is_empty() {
            return None;
        }

        // 1. New ids, for the groups and for the shapes, and the parents and groups remapped to
        // them; a parent or a group outside the fragment is dropped (`groups`, design D9). The
        // new group ids come from the one counter, like the shape ids.
        let mut renamed_groups: BTreeMap<GroupId, GroupId> = BTreeMap::new();
        let mut new_groups: Vec<Group> = Vec::with_capacity(fragment.groups.len());
        for group in &fragment.groups {
            let id = issue_group_id_in(&mut self.doc, self.author_seed.as_deref());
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
            let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), &original.kind);
            renamed.insert(original.id.clone(), id.clone());
            copies.push(Shape {
                id,
                // A copy of a locked element is unlocked (change `shape-lock`, design D5).
                locked: false,
                group: original
                    .group
                    .as_ref()
                    .and_then(|g| renamed_groups.get(g))
                    .cloned(),
                ..original.clone()
            });
        }
        // The kinds of the copies, by their id in the fragment: an end may be attached to a copy
        // only when its kind is connectable (connectors-model, design D10).
        let connectable: BTreeSet<&ShapeId> = fragment
            .shapes
            .iter()
            .filter(|s| definition(&s.kind).is_some_and(|d| d.connectable))
            .map(|s| &s.id)
            .collect();
        for copy in &mut copies {
            copy.parent = copy.parent.as_ref().and_then(|p| renamed.get(p)).cloned();
            if let Some(c) = copy.connector.as_mut() {
                remap_ends(c, |id| {
                    connectable
                        .contains(id)
                        .then(|| renamed.get(id).cloned())
                        .flatten()
                });
            }
            // A copy carries its angle as the clipboard holds it; a value outside one turn is
            // brought into [0, 360) once, in memory, for a kind that rotates (`rotation`, design
            // D1). The clipboard text itself is never rewritten.
            if board_model::definition(&copy.kind).is_some_and(|d| d.rotatable) {
                copy.angle = crate::rotation::normalized(copy.angle.unwrap_or(0.0));
            }
            // A reference is kept only when the slot of this document holds the hex of its field,
            // so that a paste never recolours (change `document-colors`, design D8).
            crate::document_colors::settle_refs(copy, &self.doc.document_colors);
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
        // on. The footprint is the outline of every copied Base and every copy that belongs to it
        // at any depth, read from the copies' own parents (`nested-copy-resize`, design D3). The
        // place found is the place recorded, so redo does not search again.
        if self.doc.settings.non_overlap {
            let footprint: Vec<Poly> = copies
                .iter()
                .filter(|c| copy_base_of(&copies, c).is_some())
                .map(shape_polygon)
                .collect();
            if copies.iter().any(is_base) {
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

        // 4. Each copy takes its place in the paint order by the layer rank its mode gives it, in
        // the order of the fragment, which keeps the order of the originals among themselves: a
        // copied marker goes in front of the Bases with the avatars (spec `base-marker`).
        for copy in &copies {
            if definition(&copy.kind).is_none() {
                continue;
            }
            let index = self.paint_index(effective_layer(copy));
            self.doc.shapes.insert(index, copy.clone());
        }

        // 5. A parent is kept only when the copy can have it: it is another copy, drawn before it
        // in the paint order, and its definition contains (`nested-copy-resize`, design D2). A
        // copy that can be contained and has no parent among the copies takes the parent its
        // place gives: the topmost container drawn below its center, at any depth.
        let at: BTreeMap<ShapeId, usize> = self
            .doc
            .shapes
            .iter()
            .enumerate()
            .map(|(i, s)| (s.id.clone(), i))
            .collect();
        for copy in copies.iter() {
            if definition(&copy.kind).is_none() {
                continue;
            }
            let kept = copy.parent.as_ref().is_some_and(|parent| {
                let (Some(parent_at), Some(mine)) = (at.get(parent), at.get(&copy.id)) else {
                    return false;
                };
                parent_at < mine
                    && self
                        .doc
                        .shapes
                        .get(*parent_at)
                        .is_some_and(crate::membership::contains)
            });
            let parent = if !contained(copy) {
                None
            } else if kept {
                copy.parent.clone()
            } else {
                let center = center_of(&[shape_polygon(copy)]);
                let index = at.get(&copy.id).copied().unwrap_or(0);
                crate::membership::parent_for(&self.doc, index, center)
            };
            if let Some(slot) = self.doc.find_mut(&copy.id) {
                slot.parent = parent;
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
        for copy in &copies {
            self.dirty.insert(copy.id.clone());
        }
        self.order_dirty = true;
        Some(copies.iter().map(|c| c.id.clone()).collect())
    }
}

/// The copy of the Base a copy belongs to: the copy itself when it is a Base, the nearest copied
/// Base ancestor otherwise, and none when the copy has no copied Base above it. A walk of the
/// copies' own parents, so that a copy twice removed still counts in the group that the non-overlap
/// rule moves (`nested-copy-resize`, design D3).
fn copy_base_of(copies: &[Shape], copy: &Shape) -> Option<ShapeId> {
    let mut current = copy;
    for _ in 0..=copies.len() {
        if is_base(current) {
            return Some(current.id.clone());
        }
        let parent = current.parent.as_ref()?;
        current = copies.iter().find(|c| &c.id == parent)?;
    }
    None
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
        // A copied connector moves its ends and its route with the copies (design D10).
        if let Some(c) = copy.connector.as_mut() {
            *c = moved(c, pt(dx, dy));
        }
    }
}

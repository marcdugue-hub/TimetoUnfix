//! The composition palette, core side (selection-composition, design D5 to D7): one `Compose`
//! input moves or resizes the selected shapes from the reference `compose::plan` gives, carries the
//! members of the selected Bases with them, stops the Bases at contact while the non-overlap rule
//! is on, and records the whole command as one history entry.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Shape, ShapeId};

use super::resizing::member_box;
use super::{Editor, Gesture, kind_polygon};
use crate::compose::{TargetUnit, box_of, plan};
use crate::geometry::{
    Bounds, BoxSpec, CLAMP_TOLERANCE, EPSILON, Poly, farthest_free_scalar, polygon_bounds,
    polygon_gap, polygons_overlap,
};
use crate::groups::Unit;
use crate::history::{Entry, Op};
use crate::input::{ComposeCommand, TextMin};
use crate::membership::{
    base_owner, carried_descendants, contains, descendants_of, in_footprint, is_base, is_marker,
    left_behind, settle_mode, snap_marker,
};
use crate::resize::{Rect, Scale};

/// One polygon of a footprint, with the bounds that reject most pairs before the full test.
type Part = (Bounds, Poly);

/// The axis a composition command changes: a move changes `x` or `y`, a size changes `w` or `h`.
/// Both types of command are monotone in that one value, which is what the sweep of D7 needs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Axis {
    X,
    Y,
    W,
    H,
}

impl Editor {
    /// One composition command: exact when it changes nothing, one step when it changes something.
    /// Ignored while a gesture runs (a drag, a brush, a resize) or a shape is open, like the Base
    /// toolbar, so that one undo step can never hold half a command and half a gesture.
    pub(super) fn compose(&mut self, command: ComposeCommand, text_mins: &[TextMin]) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let selection = self.selection.clone();
        let Some(plan) = plan(&self.doc, &selection, command, text_mins) else {
            return;
        };
        // Every shape the command may change: the shapes of the selection, everything the
        // selected containers hold, and the same for the containers held by a selected group,
        // which the group carries. Deduplicated by id, since a selected member of a selected
        // container is in both sets.
        let mut before: BTreeMap<ShapeId, Shape> = BTreeMap::new();
        let snapshot = |editor: &Editor, ids: &[ShapeId], before: &mut BTreeMap<ShapeId, Shape>| {
            for id in ids {
                let Some(shape) = editor.doc.find(id) else {
                    continue;
                };
                before.insert(shape.id.clone(), shape.clone());
                // A command that moves a container carries everything it contains; a resize
                // scales it at every depth (nested-copy-resize, design D5).
                for held in descendants_of(&editor.doc, &shape.id) {
                    before.insert(held.id.clone(), held.clone());
                }
            }
        };
        snapshot(self, &selection, &mut before);
        for target in &plan.targets {
            if matches!(target.unit, Unit::Group(_)) {
                snapshot(self, &target.ids, &mut before);
            }
        }
        // The shapes that are not Bases move and resize freely: a member on its own still stops at
        // the footprint of another Base while the member resize rule is on (design D7). They are
        // placed first, so that the footprints the Base sweeps read are the ones at apply time.
        let free: Vec<TargetUnit> = plan
            .targets
            .iter()
            .filter(|t| match &t.unit {
                Unit::Shape(id) => !self.is_container(id),
                Unit::Group(_) => false,
            })
            .cloned()
            .collect();
        for target in &free {
            self.place_free(target);
        }
        // The selected Bases that are units of their own are swept one by one; a Base that is part
        // of a group moves with the group.
        let bases: Vec<TargetUnit> = plan
            .targets
            .iter()
            .filter(|t| match &t.unit {
                Unit::Shape(id) => self.is_container(id),
                Unit::Group(_) => false,
            })
            .cloned()
            .collect();
        if self.doc.settings.non_overlap {
            self.place_bases(&bases, &plan.reference_ids);
        } else {
            for target in &bases {
                let id = target.ids[0].clone();
                self.apply_target(&id, target.before, target.after);
            }
        }
        // A group moves as one rigid body, its Bases carrying their members; the non-overlap rule
        // stops the whole group at its nearest contact (design D5).
        let grouped: Vec<TargetUnit> = plan
            .targets
            .iter()
            .filter(|t| matches!(t.unit, Unit::Group(_)))
            .cloned()
            .collect();
        for target in &grouped {
            self.place_group(target);
        }
        // A Base the command left in marker mode takes the size of its marker around the center of
        // the box the command gave it, in the same step (spec `selection-composition`, marker-round
        // design D2). Only the shapes the command changed are snapped.
        let touched: Vec<ShapeId> = before
            .values()
            .filter(|snapshot| {
                self.doc
                    .find(&snapshot.id)
                    .is_some_and(|now| now != *snapshot)
            })
            .map(|snapshot| snapshot.id.clone())
            .collect();
        for id in touched {
            if snap_marker(&mut self.doc, &id) {
                self.dirty.insert(id);
            }
        }
        // A size command that took a Base under the threshold, or a marker back over it, changes
        // the mode of the shape: its place in the paint order and its parent follow in the same
        // step (spec `base-marker`, design D3).
        let changed: Vec<ShapeId> = before
            .values()
            .filter(|snapshot| {
                self.doc
                    .find(&snapshot.id)
                    .is_some_and(|now| is_marker(now) != is_marker(snapshot))
            })
            .map(|snapshot| snapshot.id.clone())
            .collect();
        let mut reorders = Vec::new();
        for id in changed {
            if let Some((from, to)) = settle_mode(&mut self.doc, &id) {
                reorders.push(Op::Reorder { id, from, to });
            }
        }
        // The Crews and Forums that a moved Crew or Forum left in place lose the parent that moved
        // away, in the same step (crews-stay-on-move, design D6). They are in the snapshot above,
        // as shapes held by a selected container.
        let moved_roots: BTreeSet<ShapeId> = selection
            .iter()
            .filter(|id| {
                before.get(*id).is_some_and(|b| {
                    self.doc
                        .find(id)
                        .is_some_and(|now| now.x != b.x || now.y != b.y)
                })
            })
            .cloned()
            .collect();
        for id in left_behind(&self.doc, &moved_roots) {
            self.reparent(&id);
        }
        let before: Vec<Shape> = before.into_values().collect();
        // A place that changed is a paint order the page must read again.
        if !reorders.is_empty() {
            self.order_dirty = true;
        }
        let mut entry = Entry::between(&before, &self.doc);
        entry.ops.extend(reorders);
        self.history.record(entry);
    }

    /// True when the shape is a Base, the container the composition sweeps at contact.
    fn is_container(&self, id: &ShapeId) -> bool {
        self.doc.find(id).is_some_and(is_base)
    }

    /// A shape that is not a Base: exact, unless a member's size changes while the member resize
    /// rule is on, in which case it stops at the footprint of another Base, as a handle would. A
    /// marker owns no footprint, so it is exact (spec `base-marker`, design D4).
    fn place_free(&mut self, target: &TargetUnit) {
        let Some(id) = target.ids.first().cloned() else {
            return;
        };
        let Some((axis, to)) = axis_of(target.before, target.after) else {
            return;
        };
        // Every shape that has a Base ancestor is a member for the member resize rule, whatever
        // its kind (nested-containment, design D5).
        let member = self.doc.find(&id).is_some_and(|s| {
            in_footprint(s) && base_owner(&self.doc, s).is_some_and(|owner| owner != s.id)
        });
        let sizes = matches!(axis, Axis::W | Axis::H);
        if member && sizes && self.doc.settings.member_non_overlap {
            let from = axis.value(target.before);
            let fixed = self.member_obstacles(&id);
            let shape = self.doc.find(&id).cloned();
            let blocked = |v: f64| {
                let Some(shape) = &shape else {
                    return false;
                };
                let candidate = with_bounds(vec![poly_at(shape, axis.at(target.before, v))]);
                hits(&candidate, &fixed, CLAMP_TOLERANCE)
            };
            let accepted = farthest_free_scalar(from, to, blocked);
            self.apply_target(&id, target.before, axis.at(target.before, accepted));
        } else {
            self.apply_target(&id, target.before, target.after);
        }
    }

    /// The parts of the other Bases that a member resized on its own may not overlap: every part of
    /// every other Base's footprint, minus the Bases whose footprint already overlaps the member's
    /// Base when the command starts (the exemption of `ResizeClamp`).
    fn member_obstacles(&self, id: &ShapeId) -> Vec<Part> {
        let Some(shape) = self.doc.find(id) else {
            return Vec::new();
        };
        let Some(owner) = base_owner(&self.doc, shape) else {
            return Vec::new();
        };
        let own: Vec<Part> = self
            .doc
            .shapes
            .iter()
            .filter(|s| in_footprint(s) && base_owner(&self.doc, s).as_ref() == Some(&owner))
            .flat_map(|s| with_bounds(vec![poly_at(s, box_of(s))]))
            .collect();
        let mut fixed = Vec::new();
        for base in &self.doc.shapes {
            if !is_base(base) || base.id == owner {
                continue;
            }
            let parts = with_bounds(footprint(&self.doc, base));
            if hits(&own, &parts, EPSILON) {
                continue;
            }
            fixed.extend(parts);
        }
        fixed
    }

    /// The Bases of a command that are units of their own, one by one from the nearest to the
    /// farthest from the reference (design D7). A Base stops at its first contact with a Base that
    /// stays or that is already placed; the reference stays where it is.
    fn place_bases(&mut self, bases: &[TargetUnit], reference: &[ShapeId]) {
        let moving: Vec<TargetUnit> = bases
            .iter()
            .filter(|t| axis_of(t.before, t.after).is_some())
            .cloned()
            .collect();
        if moving.is_empty() {
            return;
        }
        // The start footprints of every Base, for the exemption: a pair whose footprints already
        // overlap when the command starts never constrains it.
        let starts: Vec<(ShapeId, usize, Vec<Part>)> = self
            .doc
            .shapes
            .iter()
            .enumerate()
            .filter(|(_, s)| is_base(s))
            .map(|(i, s)| (s.id.clone(), i, with_bounds(footprint(&self.doc, s))))
            .collect();
        let mut exempt: BTreeMap<ShapeId, BTreeSet<ShapeId>> = BTreeMap::new();
        for target in &moving {
            let id = &target.ids[0];
            let mine = starts
                .iter()
                .find(|(other, _, _)| other == id)
                .map(|(_, _, parts)| parts.clone())
                .unwrap_or_default();
            let set: BTreeSet<ShapeId> = starts
                .iter()
                .filter(|(other, _, _)| other != id)
                .filter(|(_, _, parts)| hits(&mine, parts, EPSILON))
                .map(|(other, _, _)| other.clone())
                .collect();
            exempt.insert(id.clone(), set);
        }
        // The order of the placement: the gap to the reference's footprint, then the paint order.
        let reference_parts = with_bounds(
            reference
                .iter()
                .filter_map(|id| self.doc.find(id))
                .flat_map(|shape| footprint(&self.doc, shape))
                .collect(),
        );
        let mut order: Vec<(f64, usize, TargetUnit)> = moving
            .iter()
            .map(|t| {
                let (_, index, parts) = starts
                    .iter()
                    .find(|(id, _, _)| id == &t.ids[0])
                    .map(|(_, i, parts)| (t.ids[0].clone(), *i, parts.clone()))
                    .unwrap_or((t.ids[0].clone(), usize::MAX, Vec::new()));
                (gap(&parts, &reference_parts), index, t.clone())
            })
            .collect();
        order.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));

        // A Base not yet placed is not an obstacle: the spec says "a fixed or an already placed
        // Base", so the pending ones leave the fixed set until their turn.
        let mut pending: BTreeSet<ShapeId> =
            order.iter().map(|(_, _, t)| t.ids[0].clone()).collect();
        for (_, _, target) in order {
            let id = target.ids[0].clone();
            let Some((axis, to)) = axis_of(target.before, target.after) else {
                continue;
            };
            let Some(shape) = self.doc.find(&id).cloned() else {
                continue;
            };
            let held = self.subtree(&id);
            let scale_members = self.doc.settings.scale_members;
            // Every Base still to be placed, this one included, is not an obstacle yet.
            let skip = pending.clone();
            let fixed = self.fixed_parts(&skip, exempt.get(&id));
            let blocked = |v: f64| {
                let next = axis.at(target.before, v);
                let polys = footprint_at(&shape, &held, target.before, next, axis, scale_members);
                hits(&with_bounds(polys), &fixed, CLAMP_TOLERANCE)
            };
            let accepted = farthest_free_scalar(axis.value(target.before), to, blocked);
            pending.remove(&id);
            self.apply_target(&id, target.before, axis.at(target.before, accepted));
        }
    }

    /// A group moves as one rigid body: every shape of the unit by the same offset, its Bases
    /// carrying their members (a shape in the unit and a member of a Base of the unit moves once).
    /// While the non-overlap rule is on, its Bases are swept together by the single axis value of
    /// the alignment: the one that stops first decides for the whole group (design D5).
    fn place_group(&mut self, target: &TargetUnit) {
        let Some((axis, to)) = axis_of(target.before, target.after) else {
            return;
        };
        // A size command never targets a group (the plan skips it): only a move reaches here.
        if matches!(axis, Axis::W | Axis::H) {
            return;
        }
        let delta = to - axis.value(target.before);
        if delta == 0.0 {
            return;
        }
        let movement = if self.doc.settings.non_overlap {
            self.group_movement(target, axis, delta)
        } else {
            delta
        };
        if movement != 0.0 {
            self.translate_unit(&target.ids, axis, movement);
        }
    }

    /// The offset a group may travel along one axis without a Base of the group meeting another
    /// Base's footprint: the smallest movement among its Bases, each swept on its own, the Bases of
    /// the group never being obstacles to one another because they move together.
    fn group_movement(&self, target: &TargetUnit, axis: Axis, delta: f64) -> f64 {
        let unit: BTreeSet<&ShapeId> = target.ids.iter().collect();
        let starts: Vec<(ShapeId, Vec<Part>)> = self
            .doc
            .shapes
            .iter()
            .filter(|s| is_base(s))
            .map(|s| (s.id.clone(), with_bounds(footprint(&self.doc, s))))
            .collect();
        let mut movement = delta;
        for id in &target.ids {
            let Some(base) = self.doc.find(id) else {
                continue;
            };
            if !is_base(base) {
                continue;
            }
            let mine = starts
                .iter()
                .find(|(other, _)| other == id)
                .map(|(_, parts)| parts.clone())
                .unwrap_or_default();
            // Pair exemption: a Base whose footprint already overlaps this one never constrains it.
            let exempt: BTreeSet<ShapeId> = starts
                .iter()
                .filter(|(other, _)| other != id && !unit.contains(other))
                .filter(|(_, parts)| hits(&mine, parts, EPSILON))
                .map(|(other, _)| other.clone())
                .collect();
            // The Bases of the unit move with it and are never obstacles.
            let fixed = self.fixed_parts(
                &unit.iter().map(|id| (*id).clone()).collect(),
                Some(&exempt),
            );
            let held = self.subtree(id);
            let start = box_of(base);
            let from = axis.value(start);
            let blocked = |v: f64| {
                let next = axis.at(start, v);
                let polys = footprint_at(base, &held, start, next, axis, false);
                hits(&with_bounds(polys), &fixed, CLAMP_TOLERANCE)
            };
            let accepted = farthest_free_scalar(from, from + delta, blocked);
            let allowed = accepted - from;
            if allowed.abs() < movement.abs() {
                movement = allowed;
            }
        }
        movement
    }

    /// Moves every shape of a unit along one axis and carries the members of its Bases that are
    /// outside the unit, once (design D5).
    fn translate_unit(&mut self, ids: &[ShapeId], axis: Axis, delta: f64) {
        let selected: BTreeSet<ShapeId> = ids.iter().cloned().collect();
        let moved = crate::membership::carried_by(&self.doc, &selected);
        for id in moved {
            let Some(shape) = self.doc.find_mut(&id) else {
                continue;
            };
            match axis {
                Axis::X => shape.x += delta,
                Axis::Y => shape.y += delta,
                Axis::W | Axis::H => {}
            }
            self.dirty.insert(id);
        }
    }

    /// The parts of the footprints of the Bases that stay, out of `skip` and of the exempt ones,
    /// read from the document as it is now (the Bases already placed included).
    fn fixed_parts(
        &self,
        skip: &BTreeSet<ShapeId>,
        exempt: Option<&BTreeSet<ShapeId>>,
    ) -> Vec<Part> {
        let mut parts = Vec::new();
        for shape in &self.doc.shapes {
            if !is_base(shape) || skip.contains(&shape.id) {
                continue;
            }
            if exempt.is_some_and(|e| e.contains(&shape.id)) {
                continue;
            }
            parts.extend(with_bounds(footprint(&self.doc, shape)));
        }
        parts
    }

    /// Puts one shape at its target box and carries what it holds with it: the same offset when it
    /// moves, the scaling of `shape-resize` at every depth when its size changes and the member
    /// scaling setting is on, nothing when it is off. The reference is never a target, so it never
    /// moves.
    fn apply_target(&mut self, id: &ShapeId, before: Rect, after: Rect) {
        let scale_members = self.doc.settings.scale_members;
        let contains = self.doc.find(id).is_some_and(contains);
        let Some(shape) = self.doc.find_mut(id) else {
            return;
        };
        (shape.x, shape.y, shape.w, shape.h) = (after.x, after.y, after.w, after.h);
        self.dirty.insert(id.clone());
        if !contains {
            return;
        }
        let moved = after.x != before.x || after.y != before.y;
        let resized = after.w != before.w || after.h != before.h;
        let scale = Scale::between(before, after);
        // A move carries the whole subtree; a resize scales every container's subtree, a
        // factor of 1 on the side the command does not change (design D5).
        let scaling = resized && scale_members;
        let (dx, dy) = (after.x - before.x, after.y - before.y);
        // A move leaves the Crews and Forums of a Crew or a Forum in place; a resize scales them
        // all (crews-stay-on-move, design D6).
        let held: Vec<Shape> = if scaling {
            descendants_of(&self.doc, id).cloned().collect()
        } else {
            let carried = carried_descendants(&self.doc, id);
            descendants_of(&self.doc, id)
                .filter(|s| carried.contains(&s.id))
                .cloned()
                .collect()
        };
        for held in held {
            let b = if scaling {
                member_box(&held, before, after, scale)
            } else if moved {
                Rect {
                    x: held.x + dx,
                    y: held.y + dy,
                    ..box_of(&held)
                }
            } else {
                continue;
            };
            if let Some(shape) = self.doc.find_mut(&held.id) {
                (shape.x, shape.y, shape.w, shape.h) = (b.x, b.y, b.w, b.h);
                self.dirty.insert(held.id.clone());
            }
        }
    }

    /// Everything a container holds, at every depth, in paint order: a move carries all of it and
    /// a resize scales all of it.
    fn subtree(&self, id: &ShapeId) -> Vec<Shape> {
        descendants_of(&self.doc, id).cloned().collect()
    }
}

impl Axis {
    /// The box `before` with the coordinate or the size of this axis set to `value`.
    fn at(self, before: Rect, value: f64) -> Rect {
        match self {
            Axis::X => Rect { x: value, ..before },
            Axis::Y => Rect { y: value, ..before },
            Axis::W => Rect { w: value, ..before },
            Axis::H => Rect { h: value, ..before },
        }
    }

    /// The value of this axis in a box.
    fn value(self, b: Rect) -> f64 {
        match self {
            Axis::X => b.x,
            Axis::Y => b.y,
            Axis::W => b.w,
            Axis::H => b.h,
        }
    }
}

/// The axis a target changes, with the value the command asks for, or `None` when the box does not
/// change at all (a command that changes nothing).
fn axis_of(before: Rect, after: Rect) -> Option<(Axis, f64)> {
    if after.x != before.x {
        Some((Axis::X, after.x))
    } else if after.y != before.y {
        Some((Axis::Y, after.y))
    } else if after.w != before.w {
        Some((Axis::W, after.w))
    } else if after.h != before.h {
        Some((Axis::H, after.h))
    } else {
        None
    }
}

/// The polygon of a shape placed in a box.
fn poly_at(shape: &Shape, b: Rect) -> Poly {
    kind_polygon(
        &shape.kind,
        &BoxSpec {
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
            rotation: crate::rotation::shape_radians(shape),
        },
    )
}

/// A Base's footprint in the document as it is now: its outline and every shape that belongs to
/// it, at every depth.
fn footprint(doc: &Document, base: &Shape) -> Vec<Poly> {
    let mut polys = vec![poly_at(base, box_of(base))];
    polys.extend(
        doc.shapes
            .iter()
            .filter(|s| in_footprint(s) && base_owner(doc, s).as_ref() == Some(&base.id))
            .map(|m| poly_at(m, box_of(m))),
    );
    polys
}

/// The footprint of a Base at a candidate box: everything it holds follows by the same offset when
/// the Base moves, and by the scaling of `shape-resize` at every depth when its size changes and
/// the setting is on; with the setting off it keeps the size and the place it has.
fn footprint_at(
    base: &Shape,
    held: &[Shape],
    before: Rect,
    next: Rect,
    axis: Axis,
    scale_members: bool,
) -> Vec<Poly> {
    let mut polys = vec![poly_at(base, next)];
    match axis {
        Axis::X | Axis::Y => {
            let (dx, dy) = (next.x - before.x, next.y - before.y);
            for member in held {
                let b = Rect {
                    x: member.x + dx,
                    y: member.y + dy,
                    ..box_of(member)
                };
                polys.push(poly_at(member, b));
            }
        }
        Axis::W | Axis::H => {
            let scale = Scale::between(before, next);
            for member in held {
                let b = if scale_members {
                    member_box(member, before, next, scale)
                } else {
                    box_of(member)
                };
                polys.push(poly_at(member, b));
            }
        }
    }
    polys
}

fn with_bounds(polys: Vec<Poly>) -> Vec<Part> {
    polys.into_iter().map(|p| (polygon_bounds(&p), p)).collect()
}

/// True when a part of the candidate meets a part of the fixed set, deep enough to count as an
/// overlap at this tolerance.
fn hits(candidate: &[Part], fixed: &[Part], tolerance: f64) -> bool {
    candidate.iter().any(|(cb, cp)| {
        fixed
            .iter()
            .any(|(fb, fp)| meet(cb, fb) && polygons_overlap(cp, fp, tolerance))
    })
}

/// The bounding boxes meet, which is the cheap test before the polygon one.
fn meet(a: &Bounds, b: &Bounds) -> bool {
    a.min_x < b.max_x && b.min_x < a.max_x && a.min_y < b.max_y && b.min_y < a.max_y
}

/// The smallest gap between two footprints, the distance that orders the Bases of a command.
fn gap(a: &[Part], b: &[Part]) -> f64 {
    let mut best = f64::INFINITY;
    for (_, pa) in a {
        for (_, pb) in b {
            best = best.min(polygon_gap(pa, pb));
        }
    }
    best
}

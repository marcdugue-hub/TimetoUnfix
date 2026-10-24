//! The composition palette, core side (selection-composition, design D5 to D7): one `Compose`
//! input moves or resizes the selected shapes from the reference `compose::plan` gives, carries the
//! members of the selected Bases with them, stops the Bases at contact while the non-overlap rule
//! is on, and records the whole command as one history entry.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Role, Shape, ShapeId};

use super::resizing::member_box;
use super::{Editor, Gesture, kind_polygon};
use crate::compose::{Target, box_of, plan};
use crate::geometry::{
    Bounds, BoxSpec, CLAMP_TOLERANCE, EPSILON, Poly, farthest_free_scalar, polygon_bounds,
    polygon_gap, polygons_overlap,
};
use crate::history::Entry;
use crate::input::{ComposeCommand, TextMin};
use crate::membership::{members_of, role_of};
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
        // Every shape the command may change: the selection (its targets are all selected) and the
        // members of every selected Base, which the Base carries. Deduplicated by id, since a
        // selected member of a selected Base is in both sets.
        let mut before: BTreeMap<ShapeId, Shape> = BTreeMap::new();
        for id in &selection {
            let Some(shape) = self.doc.find(id) else {
                continue;
            };
            before.insert(shape.id.clone(), shape.clone());
            if role_of(shape) == Role::Container {
                for member in members_of(&self.doc, &shape.id) {
                    before.insert(member.id.clone(), member.clone());
                }
            }
        }
        // The shapes that are not Bases move and resize freely: a member on its own still stops at
        // the footprint of another Base while the member resize rule is on (design D7). They are
        // placed first, so that the footprints the Base sweeps read are the ones at apply time.
        let free: Vec<Target> = plan
            .targets
            .iter()
            .filter(|t| !self.is_container(&t.id))
            .cloned()
            .collect();
        for target in &free {
            self.place_free(target);
        }
        let bases: Vec<Target> = plan
            .targets
            .iter()
            .filter(|t| self.is_container(&t.id))
            .cloned()
            .collect();
        if self.doc.settings.non_overlap {
            self.place_bases(&bases, &plan.reference);
        } else {
            for target in &bases {
                self.apply_target(&target.id, target.before, target.after);
            }
        }
        let before: Vec<Shape> = before.into_values().collect();
        self.history.record(Entry::between(&before, &self.doc));
    }

    fn is_container(&self, id: &ShapeId) -> bool {
        self.doc
            .find(id)
            .is_some_and(|s| role_of(s) == Role::Container)
    }

    /// A shape that is not a Base: exact, unless a member's size changes while the member resize
    /// rule is on, in which case it stops at the footprint of another Base, as a handle would.
    fn place_free(&mut self, target: &Target) {
        let Some((axis, to)) = axis_of(target.before, target.after) else {
            return;
        };
        let member = self
            .doc
            .find(&target.id)
            .is_some_and(|s| role_of(s) == Role::Member);
        let sizes = matches!(axis, Axis::W | Axis::H);
        if member && sizes && self.doc.settings.member_non_overlap {
            let from = axis.value(target.before);
            let fixed = self.member_obstacles(&target.id);
            let shape = self.doc.find(&target.id).cloned();
            let blocked = |v: f64| {
                let Some(shape) = &shape else {
                    return false;
                };
                let candidate = with_bounds(vec![poly_at(shape, axis.at(target.before, v))]);
                hits(&candidate, &fixed, CLAMP_TOLERANCE)
            };
            let accepted = farthest_free_scalar(from, to, blocked);
            self.apply_target(&target.id, target.before, axis.at(target.before, accepted));
        } else {
            self.apply_target(&target.id, target.before, target.after);
        }
    }

    /// The parts of the other Bases that a member resized on its own may not overlap: every part of
    /// every other Base's footprint, minus the Bases whose footprint already overlaps the member's
    /// Base when the command starts (the exemption of `ResizeClamp`).
    fn member_obstacles(&self, id: &ShapeId) -> Vec<Part> {
        let Some(shape) = self.doc.find(id) else {
            return Vec::new();
        };
        let Some(owner) = shape.parent.clone() else {
            return Vec::new();
        };
        let own: Vec<Part> = self
            .doc
            .shapes
            .iter()
            .filter(|s| s.id == owner || s.parent.as_ref() == Some(&owner))
            .flat_map(|s| with_bounds(vec![poly_at(s, box_of(s))]))
            .collect();
        let mut fixed = Vec::new();
        for base in &self.doc.shapes {
            if role_of(base) != Role::Container || base.id == owner {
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

    /// The Bases of a command, one by one from the nearest to the farthest from the reference
    /// (design D7). A Base stops at its first contact with a Base that stays or that is already
    /// placed; the reference stays where it is.
    fn place_bases(&mut self, bases: &[Target], reference: &ShapeId) {
        let moving: Vec<Target> = bases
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
            .filter(|(_, s)| role_of(s) == Role::Container)
            .map(|(i, s)| (s.id.clone(), i, with_bounds(footprint(&self.doc, s))))
            .collect();
        let mut exempt: BTreeMap<ShapeId, BTreeSet<ShapeId>> = BTreeMap::new();
        for target in &moving {
            let mine = starts
                .iter()
                .find(|(id, _, _)| id == &target.id)
                .map(|(_, _, parts)| parts.clone())
                .unwrap_or_default();
            let set: BTreeSet<ShapeId> = starts
                .iter()
                .filter(|(id, _, _)| id != &target.id)
                .filter(|(_, _, parts)| hits(&mine, parts, EPSILON))
                .map(|(id, _, _)| id.clone())
                .collect();
            exempt.insert(target.id.clone(), set);
        }
        // The order of the placement: the gap to the reference's footprint, then the paint order.
        let reference_parts = self.doc.find(reference).map_or_else(Vec::new, |shape| {
            if role_of(shape) == Role::Container {
                with_bounds(footprint(&self.doc, shape))
            } else {
                with_bounds(vec![poly_at(shape, box_of(shape))])
            }
        });
        let mut order: Vec<(f64, usize, Target)> = moving
            .iter()
            .map(|t| {
                let (_, index, parts) = starts
                    .iter()
                    .find(|(id, _, _)| id == &t.id)
                    .map(|(_, i, parts)| (t.id.clone(), *i, parts.clone()))
                    .unwrap_or((t.id.clone(), usize::MAX, Vec::new()));
                (gap(&parts, &reference_parts), index, t.clone())
            })
            .collect();
        order.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));

        // A Base not yet placed is not an obstacle: the spec says "a fixed or an already placed
        // Base", so the pending ones leave the fixed set until their turn.
        let mut pending: BTreeSet<ShapeId> = order.iter().map(|(_, _, t)| t.id.clone()).collect();
        for (_, _, target) in order {
            let Some((axis, to)) = axis_of(target.before, target.after) else {
                continue;
            };
            let Some(shape) = self.doc.find(&target.id).cloned() else {
                continue;
            };
            let members: Vec<Shape> = members_of(&self.doc, &target.id).cloned().collect();
            let scale_members = self.doc.settings.scale_members;
            // Every Base still to be placed, this one included, is not an obstacle yet.
            let skip = pending.clone();
            let fixed = self.fixed_parts(&skip, exempt.get(&target.id));
            let blocked = |v: f64| {
                let next = axis.at(target.before, v);
                let polys =
                    footprint_at(&shape, &members, target.before, next, axis, scale_members);
                hits(&with_bounds(polys), &fixed, CLAMP_TOLERANCE)
            };
            let accepted = farthest_free_scalar(axis.value(target.before), to, blocked);
            pending.remove(&target.id);
            self.apply_target(&target.id, target.before, axis.at(target.before, accepted));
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
            if role_of(shape) != Role::Container || skip.contains(&shape.id) {
                continue;
            }
            if exempt.is_some_and(|e| e.contains(&shape.id)) {
                continue;
            }
            parts.extend(with_bounds(footprint(&self.doc, shape)));
        }
        parts
    }

    /// Puts one shape at its target box and carries the members of a Base with it: the same offset
    /// when it moves, the scaling of `shape-resize` when its size changes and the member scaling
    /// setting is on, nothing when it is off. The reference is never a target, so it never moves.
    fn apply_target(&mut self, id: &ShapeId, before: Rect, after: Rect) {
        let Some(shape) = self.doc.find_mut(id) else {
            return;
        };
        (shape.x, shape.y, shape.w, shape.h) = (after.x, after.y, after.w, after.h);
        self.dirty.insert(id.clone());
        let container = role_of(shape) == Role::Container;
        if !container {
            return;
        }
        let moved = after.x != before.x || after.y != before.y;
        let resized = after.w != before.w || after.h != before.h;
        let scale = Scale::between(before, after);
        let scale_members = self.doc.settings.scale_members;
        let members: Vec<Shape> = members_of(&self.doc, id).cloned().collect();
        for member in members {
            let b = if resized {
                if !scale_members {
                    continue;
                }
                member_box(&member, before, after, scale)
            } else if moved {
                Rect {
                    x: member.x + (after.x - before.x),
                    y: member.y + (after.y - before.y),
                    ..box_of(&member)
                }
            } else {
                continue;
            };
            if let Some(shape) = self.doc.find_mut(&member.id) {
                (shape.x, shape.y, shape.w, shape.h) = (b.x, b.y, b.w, b.h);
                self.dirty.insert(member.id.clone());
            }
        }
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
            rotation: shape.rotation,
        },
    )
}

/// A Base's footprint in the document as it is now: its outline and its members.
fn footprint(doc: &Document, base: &Shape) -> Vec<Poly> {
    let mut polys = vec![poly_at(base, box_of(base))];
    polys.extend(members_of(doc, &base.id).map(|m| poly_at(m, box_of(m))));
    polys
}

/// The footprint of a Base at a candidate box: the members follow by the same offset when the Base
/// moves, and by the scaling of `shape-resize` when its size changes and the setting is on; with
/// the setting off they keep the size and the place they have.
fn footprint_at(
    base: &Shape,
    members: &[Shape],
    before: Rect,
    next: Rect,
    axis: Axis,
    scale_members: bool,
) -> Vec<Poly> {
    let mut polys = vec![poly_at(base, next)];
    match axis {
        Axis::X | Axis::Y => {
            let (dx, dy) = (next.x - before.x, next.y - before.y);
            for member in members {
                let b = Rect {
                    x: member.x + dx,
                    y: member.y + dy,
                    ..box_of(member)
                };
                polys.push(poly_at(member, b));
            }
        }
        Axis::W | Axis::H => {
            if scale_members {
                let scale = Scale::between(before, next);
                for member in members {
                    polys.push(poly_at(member, member_box(member, before, next, scale)));
                }
            } else {
                for member in members {
                    polys.push(poly_at(member, box_of(member)));
                }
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

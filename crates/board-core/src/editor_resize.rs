//! The resize gesture: the eight handles of a selected resizable shape and the drag that moves one
//! of them (rich-post-it, spec `shape-resize`, design D8). The handles are drawn by the page from
//! `Delta.handles` and the outline; which handle a press hits is decided here, so that a replay
//! reproduces it.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{KindId, Shape, ShapeId, definition};

use super::text_edit::{exact_text, has_auto_text, one_line, text_grows};
use super::{DRAG_DISTANCE, Editor, Gesture, kind_polygon, shape_polygon};
use crate::delta::{Guide, GuideAxis, SizeGuide};
use crate::geometry::{
    Bounds, BoxSpec, CLAMP_TOLERANCE, Poly, Pt, ResizeClamp, polygons_overlap, pt,
};
use crate::grid;
use crate::guides;
use crate::history::{Entry, Op};
use crate::input::Mods;
use crate::membership::{
    base_owner, contains, descendants_of, in_footprint, is_base, is_marker, role_of, settle_mode,
    snap_marker,
};
use crate::resize::{Handle, Limits, Rect, Scale, resized, scale_fixed_center, scale_member};
use crate::rotation;

/// Screen pixels around the center of a handle that still hit it (the handle itself is drawn 8
/// pixels wide).
pub(super) const HANDLE_HIT: f64 = 6.0;

/// What a resize took on one axis while the guides are on: nothing (the magnet may apply), the
/// dragged edge or a size match (design D4).
#[derive(Debug, Clone, Copy, PartialEq)]
enum GuideChoice {
    None,
    Edge,
    /// The width or the height matched, with the reference size and the reference's index.
    Size {
        value: f64,
        index: usize,
    },
}

/// The box of a shape as the resize arithmetic takes it.
fn rect_of(s: &Shape) -> Rect {
    Rect {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
    }
}

/// The box a shape a container holds takes when the container goes from `start` to `next`: the
/// same arithmetic as the footprint clamp, so that what stops the gesture is what is drawn.
///
/// A kind with no `resize` part (the avatar) or whose box keeps a ratio (the star) keeps its size
/// and only its center follows; the others are scaled and floored at the minimum of their kind
/// (`nested-copy-resize`, design D4).
pub(super) fn member_box(member: &Shape, start: Rect, next: Rect, scale: Scale) -> Rect {
    match definition(&member.kind).and_then(|d| d.resize) {
        // A star keeps its size as an avatar does: only its center follows the scale
        // (investment-stars, design D4).
        Some(spec) if spec.keep_ratio.is_none() && !spec.keep_own_ratio => {
            scale_member(rect_of(member), start, next, scale, spec.min_w, spec.min_h)
        }
        _ => scale_fixed_center(rect_of(member), start, next, scale),
    }
}

/// The ratio, width over height, that the box of the shape keeps when it is resized: the field of
/// its definition (investment-stars, design D3; teaming-options, design D3), never its key, or,
/// for a kind that keeps its own ratio, the one the box has when the gesture begins, which is the
/// ratio of its picture (image-import, design D9).
fn kept_ratio(snapshot: &Shape, frame_ratio: f64) -> Option<f64> {
    // A frame keeps the frame ratio of the document (frames, design D8).
    if definition(&snapshot.kind).is_some_and(|d| d.frame.is_some()) {
        return Some(frame_ratio);
    }
    let spec = definition(&snapshot.kind).and_then(|d| d.resize)?;
    if spec.keep_own_ratio && snapshot.w > 0.0 && snapshot.h > 0.0 {
        return Some(snapshot.w / snapshot.h);
    }
    spec.keep_ratio
}

/// A press on a handle. Nothing changes until the pointer has travelled `DRAG_DISTANCE`.
#[derive(Debug)]
pub(super) struct Resizing {
    handle: Handle,
    /// The shape as it was when the press happened.
    snapshot: Shape,
    /// Everything the shape contains at the press, in paint order, whatever the state of the
    /// member scaling setting: every descendant at every depth, taken once. A kind that contains
    /// nothing has an empty list.
    subtree: Vec<Shape>,
    /// Whether the subtree follows the gesture: the setting as it was at the press, so that a
    /// mid-gesture change cannot split one gesture into two rules.
    scale_members: bool,
    press_screen: Pt,
    press_doc: Pt,
    started: bool,
    /// The height the text of the shape needs at its width, from the last `TextMeasured`.
    text_min: f64,
    /// The last pointer position and modifiers, to apply the resize again when a measure arrives.
    last: Pt,
    mods: Mods,
    /// Built when the resize starts: for a member while the member resize rule is on, for a Base
    /// while the Base non-overlap rule is on.
    clamp: Option<ResizeClamp>,
    /// The pointer movement, in document units, that the shape follows: the real movement, or
    /// the farthest one the clamp lets through.
    accepted: Pt,
    /// The guides of the dragged edges at the final box, and the size markers of a match (spec
    /// `alignment-guides`). Session view data, cleared when the gesture ends.
    pub(super) guides: Vec<Guide>,
    pub(super) size_guides: Vec<SizeGuide>,
}

/// The correction one axis of a resize takes, and what it took: the dragged edge or a size match.
///
/// `start_edge` is the dragged edge at the press, `delta` the pointer movement on that axis,
/// `size_before` the size at the press and `side` its sign. The edge candidate is the dragged edge
/// plus the movement; the size candidate is the size the movement gives. The smaller distance wins
/// and a tie goes to the edge (design D4). The correction is expressed as a movement, so a size
/// match is applied with the sign of the dragged side.
#[allow(clippy::too_many_arguments)]
fn guide_axis(
    start_edge: f64,
    delta: f64,
    size_before: f64,
    side: f64,
    refs: &[Bounds],
    threshold: f64,
    allow_size: bool,
    vertical: bool,
) -> (f64, GuideChoice) {
    let edge = start_edge + delta;
    let mut edge_best: Option<(f64, f64)> = None;
    for r in refs {
        let (v, h) = guides::lines(r);
        let lines = if vertical { v } else { h };
        if let Some(correction) = guides::edge_shift(edge, lines, threshold) {
            let distance = correction.abs();
            edge_best = Some(match edge_best {
                None => (distance, correction),
                Some((d, c)) => {
                    if distance < d - f64::EPSILON {
                        (distance, correction)
                    } else {
                        (d, c)
                    }
                }
            });
        }
    }
    let sizes: Vec<f64> = refs
        .iter()
        .map(|r| {
            if vertical {
                r.max_x - r.min_x
            } else {
                r.max_y - r.min_y
            }
        })
        .collect();
    let size = size_before + side * delta;
    let size_best = if allow_size {
        guides::size_shift(size, &sizes, threshold)
    } else {
        None
    };
    match (edge_best, size_best) {
        (Some((edge_distance, edge_correction)), Some((correction, size_distance, index))) => {
            if edge_distance <= size_distance {
                (delta + edge_correction, GuideChoice::Edge)
            } else {
                (
                    delta + correction * side,
                    GuideChoice::Size {
                        value: sizes[index],
                        index,
                    },
                )
            }
        }
        (Some((_, correction)), None) => (delta + correction, GuideChoice::Edge),
        (None, Some((correction, _, index))) => (
            delta + correction * side,
            GuideChoice::Size {
                value: sizes[index],
                index,
            },
        ),
        (None, None) => (delta, GuideChoice::None),
    }
}

impl Editor {
    /// The shape whose handles are offered: the only selected shape, when its kind can be resized,
    /// nothing is being dragged and no creation tool is armed.
    fn resizable(&self) -> Option<&Shape> {
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() || self.editing.is_some() {
            return None;
        }
        let [id] = self.selection.as_slice() else {
            return None;
        };
        // A locked element offers no handle (change `shape-lock`, design D2).
        let shape = self.doc.find(id).filter(|s| !s.locked)?;
        definition(&shape.kind)?.resize.is_some().then_some(shape)
    }

    /// The shape whose resize has started.
    pub(super) fn resizing_shape(&self) -> Option<ShapeId> {
        match &self.gesture {
            Gesture::Resizing(r) if r.started => Some(r.snapshot.id.clone()),
            _ => None,
        }
    }

    pub(super) fn handles_visible(&self) -> bool {
        self.resizable().is_some()
    }

    /// Starts a resize when a press hits a handle. Corners are tested before edges, and the
    /// nearest of the handles hit wins.
    pub(super) fn press_on_handle(&mut self, screen: Pt, mods: Mods) -> bool {
        let Some((snapshot, handle)) = self.resize_handle_at(screen) else {
            return false;
        };
        // A container carries its whole subtree: every shape it holds, at every depth, is taken
        // once at the press, so that a pointer move applies the factors to the same boxes.
        let subtree: Vec<Shape> = if contains(&snapshot) {
            descendants_of(&self.doc, &snapshot.id).cloned().collect()
        } else {
            Vec::new()
        };
        let scale_members = self.doc.settings.scale_members;
        self.gesture = Gesture::Resizing(Resizing {
            handle,
            snapshot,
            subtree,
            scale_members,
            press_screen: screen,
            press_doc: self.screen_to_doc(screen),
            started: false,
            text_min: 0.0,
            last: screen,
            mods,
            clamp: None,
            accepted: pt(0.0, 0.0),
            guides: Vec::new(),
            size_guides: Vec::new(),
        });
        true
    }

    /// The resize handle of the only selected shape under a screen point, with that shape; no
    /// state changes (shared with `touches_background`, change `mobile-touch`, design D4).
    pub(super) fn resize_handle_at(&self, screen: Pt) -> Option<(Shape, Handle)> {
        let snapshot = self.resizable()?.clone();
        let rect = Rect {
            x: snapshot.x,
            y: snapshot.y,
            w: snapshot.w,
            h: snapshot.h,
        };
        // The handles sit on the corners and the edge middles of the shape in its own frame: a
        // turned shape shows them on its turned outline (spec `shape-resize`).
        let t = rotation::shape_radians(&snapshot);
        let (sin, cos) = (libm::sin(t), libm::cos(t));
        let nearest = |handles: &[Handle]| {
            handles
                .iter()
                .filter_map(|&h| {
                    // The handle in the frame of the shape, then turned about its origin.
                    let local = rect.handle_point(h);
                    let local = pt(local.x - rect.x, local.y - rect.y);
                    let p = pt(
                        snapshot.x + local.x * cos - local.y * sin,
                        snapshot.y + local.x * sin + local.y * cos,
                    );
                    let (sx, sy) = self.to_screen(p.x, p.y);
                    let (dx, dy) = (sx - screen.x, sy - screen.y);
                    (dx.abs() <= HANDLE_HIT && dy.abs() <= HANDLE_HIT)
                        .then_some((h, dx * dx + dy * dy))
                })
                .min_by(|a, b| a.1.total_cmp(&b.1))
                .map(|(h, _)| h)
        };
        // A kind that shows its corners only is resized by them alone (frames, design D8).
        let corners_only = definition(&snapshot.kind)
            .and_then(|d| d.resize)
            .is_some_and(|r| r.corners_only);
        let edges: &[Handle] = if corners_only { &[] } else { &Handle::EDGES };
        let handle = nearest(&Handle::CORNERS).or_else(|| nearest(edges))?;
        Some((snapshot, handle))
    }

    pub(super) fn resize_move(&mut self, r: &mut Resizing, screen: Pt, mods: Mods) {
        r.last = screen;
        r.mods = mods;
        if !r.started {
            let (dx, dy) = (screen.x - r.press_screen.x, screen.y - r.press_screen.y);
            if dx * dx + dy * dy < DRAG_DISTANCE * DRAG_DISTANCE {
                return;
            }
            r.started = true;
            r.clamp = self.resize_clamp(&r.snapshot, &r.subtree);
            // A kind with a second layout enters its fit mode from any handle that changes the
            // height; the left and right middle handles change the width only (free-text, design
            // D3). The flag is part of the gesture: `Entry::between` and `cancel_resize` compare
            // and restore the whole shape, so it is the same undo step and the same Escape.
            if has_auto_text(&r.snapshot.kind) && r.handle.changes_height() {
                let id = r.snapshot.id.clone();
                if self.doc.find(&id).is_some_and(|s| !s.text_fit) {
                    if let Some(shape) = self.doc.find_mut(&id) {
                        shape.text_fit = true;
                    }
                    self.dirty.insert(id);
                }
            }
        }
        self.apply_resize(r);
    }

    /// The clamp of the resize, or `None` when the rule that applies is off.
    ///
    /// A member stops at the footprints of the other Bases while the member resize rule is on.
    /// A Base drags its whole footprint, the outline and its subtree, and stops at the footprints
    /// of the other Bases while the Base non-overlap rule is on, whatever the member resize rule
    /// says. A marker owns no footprint and may overlap any Base, so nothing clamps it while it
    /// stays a marker: the stop at the threshold is `marker_stop` (spec `base-marker`, design D4).
    fn resize_clamp(&self, snapshot: &Shape, subtree: &[Shape]) -> Option<ResizeClamp> {
        if !in_footprint(snapshot) {
            return None;
        }
        if is_base(snapshot) {
            if !self.doc.settings.non_overlap {
                return None;
            }
            let mut own: Vec<Poly> = vec![shape_polygon(snapshot)];
            own.extend(subtree.iter().map(shape_polygon));
            let mut others: Vec<(usize, Poly)> = Vec::new();
            let mut numbers: BTreeMap<ShapeId, usize> = BTreeMap::new();
            for s in &self.doc.shapes {
                // The Base and its whole subtree are the gesture's own footprint, not obstacles.
                if s.id == snapshot.id || base_owner(&self.doc, s).as_ref() == Some(&snapshot.id) {
                    continue;
                }
                // A star adds nothing to the footprint of its Base (investment-stars, design D4).
                if !role_of(s).footprint {
                    continue;
                }
                let Some(base) = base_owner(&self.doc, s) else {
                    continue;
                };
                let next = numbers.len();
                let number = *numbers.entry(base).or_insert(next);
                others.push((number, shape_polygon(s)));
            }
            return Some(ResizeClamp::new(&own, others));
        }
        // Every shape that has a Base ancestor stops at the contact with another Base, whatever
        // its kind: a Turf contained by a Base is a member for this rule (nested-containment,
        // design D5).
        if !self.doc.settings.member_non_overlap {
            return None;
        }
        let owner = base_owner(&self.doc, snapshot)?;
        if owner == snapshot.id {
            return None;
        }
        let mut own: Vec<Poly> = Vec::new();
        let mut others: Vec<(usize, Poly)> = Vec::new();
        let mut numbers: BTreeMap<ShapeId, usize> = BTreeMap::new();
        // What the gesture carries is the container with its snapshot subtree: the shapes of the
        // other Base that stay count at the box they have now.
        let held: BTreeMap<&ShapeId, &Shape> = std::iter::once(snapshot)
            .chain(subtree)
            .map(|s| (&s.id, s))
            .collect();
        for s in &self.doc.shapes {
            if !role_of(s).footprint {
                continue;
            }
            let Some(base) = base_owner(&self.doc, s) else {
                continue;
            };
            if base == owner {
                own.push(shape_polygon(held.get(&s.id).copied().unwrap_or(s)));
            } else {
                let next = numbers.len();
                let number = *numbers.entry(base).or_insert(next);
                others.push((number, shape_polygon(s)));
            }
        }
        Some(ResizeClamp::new(&own, others))
    }

    /// The pointer movement with the dragged edges put on the nearest dots. An axis whose edge the
    /// handle does not drag keeps its movement; Alt, which resizes about the center, and Shift on a
    /// corner, which keeps the ratio, never snap (design D3).
    fn snapped_resize_delta(&self, r: &Resizing, start: Rect, delta: Pt) -> Pt {
        if !self.doc.settings.snap || r.mods.alt || (r.mods.shift && r.handle.is_corner()) {
            return delta;
        }
        let (sx, sy) = r.handle.sides();
        let snap_edge = |side: f64, origin: f64, size: f64, value: f64| {
            if side < 0.0 {
                grid::snap(origin + value) - origin
            } else if side > 0.0 {
                let edge = origin + size;
                grid::snap(edge + value) - edge
            } else {
                value
            }
        };
        pt(
            snap_edge(sx, start.x, start.w, delta.x),
            snap_edge(sy, start.y, start.h, delta.y),
        )
    }

    /// The boxes a resize aligns on: every shape the gesture does not move, taken alone. A
    /// container carries its subtree, so the shapes below it are excluded with it (design D4).
    fn resize_refs(&self, snapshot: &Shape, subtree: &[Shape]) -> Vec<Bounds> {
        let held: BTreeSet<&ShapeId> = subtree.iter().map(|s| &s.id).collect();
        self.doc
            .shapes
            .iter()
            .filter(|s| s.id != snapshot.id && !held.contains(&s.id))
            .map(super::turned_bounds)
            .collect()
    }

    /// The resize of a shape that carries an angle (design D6): the pointer movement is read in
    /// the frame of the shape, the arithmetic of `resize::resized` runs on the local box, and the
    /// origin is put back so that the opposite corner stays where it is in the drawing. The
    /// magnet and the guides do not apply: the edges of a turned shape are not the axes of the
    /// board (design D7). The minimum, the limits and the non-overlap clamps still apply.
    fn apply_turned_resize(&mut self, r: &mut Resizing, theta: f64) {
        if definition(&r.snapshot.kind)
            .and_then(|d| d.resize)
            .is_none()
        {
            return;
        }
        let (sin, cos) = (libm::sin(theta), libm::cos(theta));
        let local_start = Rect {
            x: 0.0,
            y: 0.0,
            w: r.snapshot.w,
            h: r.snapshot.h,
        };
        let cur = self.screen_to_doc(r.last);
        let raw = pt(cur.x - r.press_doc.x, cur.y - r.press_doc.y);
        // R(-theta) brings the movement of the pointer into the frame of the shape.
        let delta_local = pt(raw.x * cos + raw.y * sin, -raw.x * sin + raw.y * cos);
        let text_min = if text_grows(&r.snapshot.kind) {
            r.text_min
        } else {
            0.0
        };
        let (min_w, min_h) = self.resize_minimum(&r.snapshot);
        let limits = Limits {
            min_w,
            min_h: min_h.max(text_min),
            ratio: kept_ratio(&r.snapshot, self.frame_ratio()),
            // Shift forces the proportion of a free shape (shapes-core, design D6).
            shift_ratio: definition(&r.snapshot.kind)
                .and_then(|d| d.draw)
                .map(|d| d.ratio),
        };
        let (shift, alt, handle) = (r.mods.shift, r.mods.alt, r.handle);
        let kind = &r.snapshot.kind;
        let frame = Turned {
            origin: pt(r.snapshot.x, r.snapshot.y),
            sin,
            cos,
        };
        let delta = match &r.clamp {
            Some(clamp) => clamp.clamp(r.accepted, delta_local, |d| {
                let b = resized(local_start, handle, d, shift, alt, limits);
                let origin = frame.anchor(local_start, b, handle, alt);
                vec![kind_polygon_at(kind, b, origin, theta)]
            }),
            None => delta_local,
        };
        r.accepted = delta;
        let mut next = resized(local_start, handle, delta, shift, alt, limits);
        // An auto free text takes the exact height of its wrapped text, as when it is upright.
        let fitted = self.doc.find(&r.snapshot.id).is_some_and(|s| s.text_fit);
        if exact_text(&r.snapshot.kind, fitted) && r.text_min > 0.0 {
            next.h = r
                .text_min
                .max(one_line(&r.snapshot, &self.doc.settings.text_sizes));
        }
        let origin = frame.anchor(local_start, next, handle, alt);
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && (shape.x, shape.y, shape.w, shape.h) != (origin.x, origin.y, next.w, next.h)
        {
            (shape.x, shape.y, shape.w, shape.h) = (origin.x, origin.y, next.w, next.h);
            self.dirty.insert(r.snapshot.id.clone());
        }
        // A note contains nothing, so no subtree is scaled, and no guide nor marker is drawn on a
        // turned shape.
        r.guides.clear();
        r.size_guides.clear();
    }

    /// Puts the shape where the pointer, the modifiers and the limits say, from the snapshot, so
    /// that nothing of an earlier move sticks. A Base also scales its members from their own
    /// snapshots when the member scaling setting was on at the press.
    fn apply_resize(&mut self, r: &mut Resizing) {
        let theta = rotation::shape_radians(&r.snapshot);
        if theta != 0.0 {
            return self.apply_turned_resize(r, theta);
        }
        if definition(&r.snapshot.kind)
            .and_then(|d| d.resize)
            .is_none()
        {
            return;
        }
        let cur = self.screen_to_doc(r.last);
        let start = rect_of(&r.snapshot);
        let raw = pt(cur.x - r.press_doc.x, cur.y - r.press_doc.y);
        let (sx, sy) = r.handle.sides();
        // The guides snap the dragged edges, and the width or the height to another shape, from
        // the unsnapped pointer of this move (`alignment-guides`, design D4).
        let margin = guides::GUIDE_MARGIN / self.camera.zoom;
        let threshold = guides::GUIDE_THRESHOLD / self.camera.zoom;
        let on = self.doc.settings.guides;
        let refs = if on {
            self.resize_refs(&r.snapshot, &r.subtree)
        } else {
            Vec::new()
        };
        let mut delta = raw;
        let mut choice_x = GuideChoice::None;
        let mut choice_y = GuideChoice::None;
        if on {
            // Alt doubles the edge correction and Shift applies the ratio after it: neither ever
            // matches a size, and the edge alignment stays for both (design D4).
            let allow_size = !r.mods.alt && !r.mods.shift;
            if sx != 0.0 {
                let edge = if sx < 0.0 { start.x } else { start.x + start.w };
                let (d, choice) =
                    guide_axis(edge, raw.x, start.w, sx, &refs, threshold, allow_size, true);
                delta.x = d;
                choice_x = choice;
            }
            if sy != 0.0 {
                let edge = if sy < 0.0 { start.y } else { start.y + start.h };
                let (d, choice) = guide_axis(
                    edge, raw.y, start.h, sy, &refs, threshold, allow_size, false,
                );
                delta.y = d;
                choice_y = choice;
            }
        }
        // The magnet puts the axes a guide left free on a dot, from the same unsnapped pointer;
        // `resized` then applies the minimum and the clamp wins (`grid-snap`, design D3).
        let magnet = self.snapped_resize_delta(r, start, raw);
        if !on || matches!(choice_x, GuideChoice::None) {
            delta.x = magnet.x;
        }
        if !on || matches!(choice_y, GuideChoice::None) {
            delta.y = magnet.y;
        }
        // Only the text of a kind that grows its shape raises the minimum height.
        let text_min = if text_grows(&r.snapshot.kind) {
            r.text_min
        } else {
            0.0
        };
        let (min_w, min_h) = self.resize_minimum(&r.snapshot);
        let limits = Limits {
            min_w,
            min_h: min_h.max(text_min),
            ratio: kept_ratio(&r.snapshot, self.frame_ratio()),
            // Shift forces the proportion of a free shape (shapes-core, design D6).
            shift_ratio: definition(&r.snapshot.kind)
                .and_then(|d| d.draw)
                .map(|d| d.ratio),
        };
        let (shift, alt, handle) = (r.mods.shift, r.mods.alt, r.handle);
        let (clamp, subtree, scale_on, kind) =
            (&r.clamp, &r.subtree, r.scale_members, &r.snapshot.kind);
        let magnitude = delta;
        let delta =
            match clamp {
                // The shape stops at contact with another Base and follows the pointer again as soon
                // as it no longer causes an overlap.
                Some(clamp) => clamp.clamp(r.accepted, delta, |d| {
                    let b = resized(start, handle, d, shift, alt, limits);
                    let box_spec = |b: Rect| BoxSpec {
                        x: b.x,
                        y: b.y,
                        w: b.w,
                        h: b.h,
                        rotation: 0.0,
                    };
                    let mut footprint = vec![kind_polygon(kind, &box_spec(b))];
                    // The clamp reads the shapes as the scaling will draw them: the scaled boxes
                    // when the setting was on, the boxes they have now when it was off.
                    if scale_on {
                        let scale = Scale::between(start, b);
                        footprint.extend(subtree.iter().map(|m| {
                            kind_polygon(&m.kind, &box_spec(member_box(m, start, b, scale)))
                        }));
                    } else {
                        footprint.extend(subtree.iter().map(shape_polygon));
                    }
                    footprint
                }),
                None => delta,
            };
        // A contact the clamp had to correct takes the gesture: no guide and no marker is drawn
        // for the alignment or the size the non-overlap rule took away (`base-non-overlap`).
        let clamped = delta != magnitude;
        r.accepted = delta;
        let mut next = resized(start, handle, delta, shift, alt, limits);
        // A marker that grows back into a Base stops at the threshold when that Base would overlap
        // another Base (spec `base-marker`, design D4).
        if let Some(limited) = self.marker_stop(&r.snapshot, start, next, delta, handle, alt) {
            r.accepted = limited;
            next = resized(start, handle, limited, false, alt, limits);
        }
        // An auto free text takes the exact height of its wrapped text, down or up, once the page
        // has measured it at this width (free-text, design D2). A fitted text and the post-it
        // only raise their minimum, which `limits` already did.
        let fitted = self.doc.find(&r.snapshot.id).is_some_and(|s| s.text_fit);
        if exact_text(&r.snapshot.kind, fitted) && r.text_min > 0.0 {
            next.h = r
                .text_min
                .max(one_line(&r.snapshot, &self.doc.settings.text_sizes));
        }
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && (shape.x, shape.y, shape.w, shape.h) != (next.x, next.y, next.w, next.h)
        {
            (shape.x, shape.y, shape.w, shape.h) = (next.x, next.y, next.w, next.h);
            self.dirty.insert(r.snapshot.id.clone());
        }
        if r.scale_members {
            self.place_subtree(r, start, next);
        }
        // The guides and the markers are those of the final box: the ratio, the minimum and the
        // clamp are applied before them, so a guide the projection pulled away is never drawn.
        r.guides.clear();
        r.size_guides.clear();
        if on && !clamped {
            let final_box = guides::bounds(next.x, next.y, next.w, next.h);
            if sx != 0.0 {
                let edge = if sx < 0.0 { next.x } else { next.x + next.w };
                r.guides
                    .extend(guides::edge_guides(edge, &refs, &final_box, margin, true));
            }
            if sy != 0.0 {
                let edge = if sy < 0.0 { next.y } else { next.y + next.h };
                r.guides
                    .extend(guides::edge_guides(edge, &refs, &final_box, margin, false));
            }
            // A size match only draws its markers when the final size still is the reference size:
            // a minimum or a clamp that won leaves no marker at all (design D5).
            for (choice, size, axis) in [
                (choice_x, next.w, GuideAxis::Vertical),
                (choice_y, next.h, GuideAxis::Horizontal),
            ] {
                if let GuideChoice::Size { value, index } = choice
                    && (size - value).abs() <= guides::GUIDE_TOLERANCE
                    && let Some(reference) = refs.get(index)
                {
                    r.size_guides
                        .push(guides::size_guide(axis, value, &final_box, reference));
                }
            }
        }
    }

    /// Puts everything the container holds at the box the scaling of `start` to `next` gives, from
    /// the snapshots: never accumulated, so nothing of an earlier move sticks. The factors are
    /// those of the container for every descendant, at every depth, which is the recursion of the
    /// rule because the scaling is affine (`nested-copy-resize`, design D4). Only the box changes,
    /// never the name, the face, the role, the parent or the paint order.
    fn place_subtree(&mut self, r: &Resizing, start: Rect, next: Rect) {
        let scale = Scale::between(start, next);
        for held in &r.subtree {
            let b = member_box(held, start, next, scale);
            if let Some(shape) = self.doc.find_mut(&held.id)
                && (shape.x, shape.y, shape.w, shape.h) != (b.x, b.y, b.w, b.h)
            {
                (shape.x, shape.y, shape.w, shape.h) = (b.x, b.y, b.w, b.h);
                self.dirty.insert(held.id.clone());
            }
        }
    }

    /// The pointer movement that stops a marker at the threshold of its kind, when the Base it
    /// would become overlaps the footprint of another Base and the non-overlap rule is on; `None`
    /// when the resize is free. The shape stops at the threshold itself, as it stops at a contact,
    /// and the axes that cross are those set to the threshold (spec `base-marker`, design D4).
    fn marker_stop(
        &self,
        snapshot: &Shape,
        start: Rect,
        next: Rect,
        delta: Pt,
        handle: Handle,
        alt: bool,
    ) -> Option<Pt> {
        if !is_marker(snapshot) || !self.doc.settings.non_overlap {
            return None;
        }
        let threshold = definition(&snapshot.kind)
            .and_then(|d| d.marker)
            .map(|m| m.threshold)?;
        // Still a marker on one side: it owns no footprint and may stay where it is.
        if next.w < threshold || next.h < threshold {
            return None;
        }
        if !self.base_would_overlap(snapshot, next) {
            return None;
        }
        let (sx, sy) = handle.sides();
        let factor = if alt { 2.0 } else { 1.0 };
        Some(pt(
            if sx != 0.0 {
                (next.w.min(threshold) - start.w) / (sx * factor)
            } else {
                delta.x
            },
            if sy != 0.0 {
                (next.h.min(threshold) - start.h) / (sy * factor)
            } else {
                delta.y
            },
        ))
    }

    /// True when the box a marker would take as a Base overlaps the footprint of another Base: the
    /// outline of that Base and every shape it holds, a marker excluded (spec `base-non-overlap`).
    fn base_would_overlap(&self, snapshot: &Shape, next: Rect) -> bool {
        let candidate = kind_polygon(
            &snapshot.kind,
            &BoxSpec {
                x: next.x,
                y: next.y,
                w: next.w,
                h: next.h,
                rotation: 0.0,
            },
        );
        self.doc.shapes.iter().any(|s| {
            s.id != snapshot.id
                && in_footprint(s)
                && base_owner(&self.doc, s).is_some()
                && polygons_overlap(&candidate, &shape_polygon(s), CLAMP_TOLERANCE)
        })
    }

    /// The release: one step if the shape or one of the shapes it holds changed, none otherwise.
    /// A resize that crossed the threshold takes the place and the parent its mode gives in that
    /// same step, so that one undo gives the box, the place and the parent back (spec `undo-redo`,
    /// `base-marker` design D3).
    pub(super) fn finish_resize(&mut self, r: &Resizing) {
        if !r.started {
            return;
        }
        let entry = self.settle_resize(r);
        self.record_step(entry);
    }

    /// Gives `id` the box of a drag of its bottom-right handle to `w` by `h`, its top-left corner
    /// kept, under the rules of a resize by a handle, with no magnet and no guide (change
    /// `agent-commands`, design D7): the minimum of the kind and of its members, the scaling of the
    /// members of a Base when the switch is on, the stop at another Base, the marker threshold.
    /// Records nothing: the command records its own step.
    pub(super) fn resize_to(&mut self, id: &ShapeId, w: f64, h: f64) {
        let Some(snapshot) = self.doc.find(id).cloned() else {
            return;
        };
        let subtree: Vec<Shape> = if contains(&snapshot) {
            descendants_of(&self.doc, &snapshot.id).cloned().collect()
        } else {
            Vec::new()
        };
        let corner = pt(snapshot.x + snapshot.w, snapshot.y + snapshot.h);
        let (sx, sy) = self.to_screen(corner.x, corner.y);
        let (tx, ty) = self.to_screen(corner.x + w - snapshot.w, corner.y + h - snapshot.h);
        let clamp = self.resize_clamp(&snapshot, &subtree);
        let mut r = Resizing {
            handle: Handle::Br,
            snapshot,
            subtree,
            scale_members: self.doc.settings.scale_members,
            press_screen: pt(sx, sy),
            press_doc: corner,
            started: true,
            text_min: 0.0,
            last: pt(tx, ty),
            mods: Mods::default(),
            clamp,
            accepted: pt(0.0, 0.0),
            guides: Vec::new(),
            size_guides: Vec::new(),
        };
        // The coordinates of a command are exact: the magnet and the guides are off for it.
        let (snap, guides) = (self.doc.settings.snap, self.doc.settings.guides);
        (self.doc.settings.snap, self.doc.settings.guides) = (false, false);
        self.apply_resize(&mut r);
        (self.doc.settings.snap, self.doc.settings.guides) = (snap, guides);
        let _ = self.settle_resize(&r);
    }

    /// The end of a resize: a Base left in marker mode takes its marker size, and the place and the
    /// parent its mode gives, in the entry of the resize, which is returned.
    fn settle_resize(&mut self, r: &Resizing) -> Entry {
        // A Base the gesture left in marker mode takes the size of its marker around the center of
        // the box it has at the release: the resized shape, and a member Base its container scaled.
        // It lands in the same entry as the size (spec `shape-resize`, "A Base that ends a resize as
        // a marker takes 64 by 64"; marker-round design D2 and D3).
        let mut snapped = vec![r.snapshot.id.clone()];
        snapped.extend(
            r.subtree
                .iter()
                .filter(|held| self.doc.find(&held.id).is_some_and(|now| *now != **held))
                .map(|held| held.id.clone()),
        );
        for id in snapped {
            // The page draws what the delta carries: a snapped box is a shape to draw again.
            if snap_marker(&mut self.doc, &id) {
                self.dirty.insert(id);
            }
        }
        let mode_changed = self
            .doc
            .find(&r.snapshot.id)
            .is_some_and(|s| is_marker(s) != is_marker(&r.snapshot));
        let reordered = if mode_changed {
            settle_mode(&mut self.doc, &r.snapshot.id).map(|(from, to)| Op::Reorder {
                id: r.snapshot.id.clone(),
                from,
                to,
            })
        } else {
            None
        };
        let mut before = Vec::with_capacity(1 + r.subtree.len());
        before.push(r.snapshot.clone());
        before.extend(r.subtree.iter().cloned());
        let mut entry = Entry::between(&before, &self.doc);
        entry.ops.extend(reordered);
        // A place that changed is a paint order the page must read again.
        if !entry.ops.is_empty() && mode_changed {
            self.order_dirty = true;
        }
        entry
    }

    /// Escape: the container and everything it holds go back to what they were when the press
    /// happened.
    pub(super) fn cancel_resize(&mut self, r: &Resizing) {
        for snapshot in std::iter::once(&r.snapshot).chain(r.subtree.iter()) {
            if let Some(shape) = self.doc.find_mut(&snapshot.id)
                && *shape != *snapshot
            {
                *shape = snapshot.clone();
                self.dirty.insert(snapshot.id.clone());
            }
        }
    }

    /// The page measured the text of a shape: at this width it needs this height at the smallest
    /// font. It raises the minimum height of a resize in progress; a measure for another width
    /// or shape, or outside a resize, changes nothing.
    pub(super) fn text_measured(&mut self, id: &str, width: f64, min_height: f64) {
        let gesture = std::mem::take(&mut self.gesture);
        self.gesture = match gesture {
            Gesture::Resizing(mut r) => {
                let current = self.doc.find(&r.snapshot.id).map(|s| s.w);
                if r.started
                    && r.snapshot.id.0 == id
                    && current.is_some_and(|w| (w - width).abs() < 1e-6)
                {
                    r.text_min = min_height;
                    self.apply_resize(&mut r);
                }
                Gesture::Resizing(r)
            }
            other => other,
        };
    }
}

/// The frame of a shape turned by an angle: its world origin and the sine and cosine of the angle.
/// A local point of its box is `point(local)`, and a resize puts the origin back through it.
#[derive(Debug, Clone, Copy)]
struct Turned {
    origin: Pt,
    sin: f64,
    cos: f64,
}

impl Turned {
    /// A local point of the box, measured from its origin, in the world.
    fn point(self, local: Pt) -> Pt {
        pt(
            self.origin.x + local.x * self.cos - local.y * self.sin,
            self.origin.y + local.x * self.sin + local.y * self.cos,
        )
    }

    /// The origin a box turned by the angle takes when its local box goes from `start` to `b` with
    /// `handle` dragged: the anchor the resize keeps (the opposite corner, the opposite edge, or
    /// the centre with Alt) stays at the same world point.
    fn anchor(self, start: Rect, b: Rect, handle: Handle, alt: bool) -> Pt {
        let (sx, sy) = handle.sides();
        // The point of the local box the handle leaves where it is, before and after the resize.
        let along = |size: f64, side: f64| {
            if alt {
                size / 2.0
            } else if side < 0.0 {
                size
            } else {
                0.0
            }
        };
        let before = pt(along(start.w, sx), along(start.h, sy));
        let after = pt(along(b.w, sx), along(b.h, sy));
        let anchor = self.point(before);
        pt(
            anchor.x - (after.x * self.cos - after.y * self.sin),
            anchor.y - (after.x * self.sin + after.y * self.cos),
        )
    }
}

/// The polygon of a kind placed in a box turned by `theta` about its origin.
fn kind_polygon_at(kind: &KindId, b: Rect, origin: Pt, theta: f64) -> Poly {
    kind_polygon(
        kind,
        &BoxSpec {
            x: origin.x,
            y: origin.y,
            w: b.w,
            h: b.h,
            rotation: theta,
        },
    )
}

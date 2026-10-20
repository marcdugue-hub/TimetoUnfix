//! The resize gesture: the eight handles of a selected resizable shape and the drag that moves one
//! of them (rich-post-it, spec `shape-resize`, design D8). The handles are drawn by the page from
//! `Delta.handles` and the outline; which handle a press hits is decided here, so that a replay
//! reproduces it.

use std::collections::BTreeMap;

use board_model::{Role, Shape, ShapeId, definition};

use super::text_edit::text_grows;
use super::{DRAG_DISTANCE, Editor, Gesture, shape_polygon};
use crate::geometry::{BoxSpec, Poly, Pt, ResizeClamp, pt, rect_polygon};
use crate::history::Entry;
use crate::input::Mods;
use crate::membership::{owner_of, role_of};
use crate::resize::{Handle, Limits, Rect, resized};

/// Screen pixels around the center of a handle that still hit it (the handle itself is drawn 8
/// pixels wide).
const HANDLE_HIT: f64 = 6.0;

/// A press on a handle. Nothing changes until the pointer has travelled `DRAG_DISTANCE`.
#[derive(Debug)]
pub(super) struct Resizing {
    handle: Handle,
    /// The shape as it was when the press happened.
    snapshot: Shape,
    press_screen: Pt,
    press_doc: Pt,
    started: bool,
    /// The height the text of the shape needs at its width, from the last `TextMeasured`.
    text_min: f64,
    /// The last pointer position and modifiers, to apply the resize again when a measure arrives.
    last: Pt,
    mods: Mods,
    /// Built when the resize starts, for a member while the member resize rule is on.
    clamp: Option<ResizeClamp>,
    /// The pointer movement, in document units, that the shape follows: the real movement, or
    /// the farthest one the clamp lets through.
    accepted: Pt,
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
        let shape = self.doc.find(id)?;
        let resizable = definition(&shape.kind)?.resize.is_some();
        // Handles are offered for upright shapes only; no kind rotates yet.
        (resizable && shape.rotation == 0.0).then_some(shape)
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
        let Some(shape) = self.resizable() else {
            return false;
        };
        let snapshot = shape.clone();
        let rect = Rect {
            x: snapshot.x,
            y: snapshot.y,
            w: snapshot.w,
            h: snapshot.h,
        };
        let nearest = |handles: &[Handle]| {
            handles
                .iter()
                .filter_map(|&h| {
                    let p = rect.handle_point(h);
                    let (sx, sy) = self.to_screen(p.x, p.y);
                    let (dx, dy) = (sx - screen.x, sy - screen.y);
                    (dx.abs() <= HANDLE_HIT && dy.abs() <= HANDLE_HIT)
                        .then_some((h, dx * dx + dy * dy))
                })
                .min_by(|a, b| a.1.total_cmp(&b.1))
                .map(|(h, _)| h)
        };
        let Some(handle) = nearest(&Handle::CORNERS).or_else(|| nearest(&Handle::EDGES)) else {
            return false;
        };
        self.gesture = Gesture::Resizing(Resizing {
            handle,
            snapshot,
            press_screen: screen,
            press_doc: self.screen_to_doc(screen),
            started: false,
            text_min: 0.0,
            last: screen,
            mods,
            clamp: None,
            accepted: pt(0.0, 0.0),
        });
        true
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
            r.clamp = self.resize_clamp(&r.snapshot);
        }
        self.apply_resize(r);
    }

    /// The clamp of the resize of a member against the other Bases (B2), or `None` when the
    /// member resize rule is off or the shape is not a member of a Base. Only the member resize
    /// setting is read: the Base non-overlap setting has no say here.
    fn resize_clamp(&self, snapshot: &Shape) -> Option<ResizeClamp> {
        if !self.doc.settings.member_non_overlap || role_of(snapshot) != Role::Member {
            return None;
        }
        let owner = owner_of(snapshot)?;
        let mut own: Vec<Poly> = Vec::new();
        let mut others: Vec<(usize, Poly)> = Vec::new();
        let mut numbers: BTreeMap<ShapeId, usize> = BTreeMap::new();
        for s in &self.doc.shapes {
            let Some(base) = owner_of(s) else { continue };
            if base == owner {
                // The member counts at the size it had when the gesture started.
                own.push(shape_polygon(if s.id == snapshot.id {
                    snapshot
                } else {
                    s
                }));
            } else {
                let next = numbers.len();
                let number = *numbers.entry(base).or_insert(next);
                others.push((number, shape_polygon(s)));
            }
        }
        Some(ResizeClamp::new(&own, others))
    }

    /// Puts the shape where the pointer, the modifiers and the limits say, from the snapshot, so
    /// that nothing of an earlier move sticks.
    fn apply_resize(&mut self, r: &mut Resizing) {
        let Some(spec) = definition(&r.snapshot.kind).and_then(|d| d.resize) else {
            return;
        };
        let cur = self.screen_to_doc(r.last);
        let delta = pt(cur.x - r.press_doc.x, cur.y - r.press_doc.y);
        let start = Rect {
            x: r.snapshot.x,
            y: r.snapshot.y,
            w: r.snapshot.w,
            h: r.snapshot.h,
        };
        // Only the text of a kind that grows its shape raises the minimum height.
        let text_min = if text_grows(&r.snapshot.kind) {
            r.text_min
        } else {
            0.0
        };
        let limits = Limits {
            min_w: spec.min_w,
            min_h: spec.min_h.max(text_min),
        };
        let (shift, alt, handle) = (r.mods.shift, r.mods.alt, r.handle);
        let delta = match &r.clamp {
            // The member stops at contact with another Base and follows the pointer again as
            // soon as it no longer causes an overlap.
            Some(clamp) => clamp.clamp(r.accepted, delta, |d| {
                let b = resized(start, handle, d, shift, alt, limits);
                rect_polygon(&BoxSpec {
                    x: b.x,
                    y: b.y,
                    w: b.w,
                    h: b.h,
                    rotation: 0.0,
                })
            }),
            None => delta,
        };
        r.accepted = delta;
        let next = resized(start, handle, delta, shift, alt, limits);
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && (shape.x, shape.y, shape.w, shape.h) != (next.x, next.y, next.w, next.h)
        {
            (shape.x, shape.y, shape.w, shape.h) = (next.x, next.y, next.w, next.h);
            self.dirty.insert(r.snapshot.id.clone());
        }
    }

    /// The release: one step if the shape changed, none otherwise.
    pub(super) fn finish_resize(&mut self, r: &Resizing) {
        if r.started {
            let entry = Entry::between(std::slice::from_ref(&r.snapshot), &self.doc);
            self.history.record(entry);
        }
    }

    /// Escape: the shape goes back to what it was when the press happened.
    pub(super) fn cancel_resize(&mut self, r: &Resizing) {
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && *shape != r.snapshot
        {
            *shape = r.snapshot.clone();
            self.dirty.insert(r.snapshot.id.clone());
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

//! The rotation gesture of a Post-it and of a free text (spec `rotation`, design D4 and D5): the
//! handle outside the bottom-left corner of the only selected note, the press that starts a turn
//! about the centre, the 15-degree steps of Shift read at the press, the double click that resets
//! the angle, Escape, and the one history entry of a gesture.

use board_model::{Shape, definition};

use super::{DRAG_DISTANCE, Editor, Gesture};
use crate::delta::RotateHandle;
use crate::geometry::Pt;
use crate::history::Entry;
use crate::input::Mods;
use crate::rotation;

/// Milliseconds between the two presses of the double click that resets the angle: the same as the
/// double click that opens the text of a shape (`post-it`, design D3).
const DOUBLE_CLICK_MS: f64 = 450.0;

/// The last click on the rotation handle, kept to recognize the double click of the reset.
#[derive(Debug)]
pub(super) struct HandleClick {
    id: board_model::ShapeId,
    screen: Pt,
    t: f64,
}

/// A press on the rotation handle. Nothing changes until the pointer has travelled
/// `DRAG_DISTANCE`.
#[derive(Debug)]
pub(super) struct Rotating {
    /// The shape at the press: Escape and the entry start there.
    snapshot: Shape,
    /// The world centre of the shape at the press, never moved by the gesture.
    centre: Pt,
    /// The angle of the pointer around the centre at the press, in degrees.
    press_angle: f64,
    /// The angle the shape had at the press, in degrees.
    angle_at_press: f64,
    press_screen: Pt,
    press_t: f64,
    started: bool,
    /// Shift was held at the press: the resulting angle snaps to steps of 15 degrees.
    snap: bool,
}

impl Editor {
    /// The only selected shape whose definition says that it rotates, when no gesture runs, no
    /// creation tool is armed and no text is open: the conditions of the eight resize handles.
    fn rotatable(&self) -> Option<&Shape> {
        if !matches!(self.gesture, Gesture::Idle) || self.tool.is_some() || self.editing.is_some() {
            return None;
        }
        let [id] = self.selection.as_slice() else {
            return None;
        };
        // A locked element offers no rotation handle (change `shape-lock`, design D2).
        let shape = self.doc.find(id).filter(|s| !s.locked)?;
        definition(&shape.kind)
            .is_some_and(|d| d.rotatable)
            .then_some(shape)
    }

    /// The rotation handle the page draws, when one is offered.
    pub(super) fn rotate_handle(&self) -> Option<RotateHandle> {
        let shape = self.rotatable()?;
        let at = rotation::handle_point(shape, self.camera.zoom);
        Some(RotateHandle {
            id: shape.id.clone(),
            x: at.x,
            y: at.y,
        })
    }

    /// The shape whose rotation handle lies under a screen point; no state changes (shared with
    /// `touches_background`, change `mobile-touch`, design D4).
    pub(super) fn rotate_handle_at(&self, screen: Pt) -> Option<&Shape> {
        let shape = self.rotatable()?;
        rotation::hit(shape, self.screen_to_doc(screen), self.camera.zoom).then_some(shape)
    }

    /// Starts a rotation when a press hits the handle of the only selected note, or turns the
    /// shape upright when it is the second press of a double click. Never selects, moves or
    /// resizes anything else.
    pub(super) fn press_on_rotate_handle(&mut self, screen: Pt, mods: Mods, t: f64) -> bool {
        let Some(shape) = self.rotate_handle_at(screen) else {
            return false;
        };
        let snapshot = shape.clone();
        // The second press of a double click resets the angle, as one entry, and the gesture then
        // turns the upright shape from 0 (design D5).
        let double = self.last_handle_click.as_ref().is_some_and(|c| {
            let (dx, dy) = (screen.x - c.screen.x, screen.y - c.screen.y);
            c.id == snapshot.id
                && (0.0..=DOUBLE_CLICK_MS).contains(&(t - c.t))
                && dx * dx + dy * dy <= DRAG_DISTANCE * DRAG_DISTANCE
        });
        if double {
            self.last_handle_click = None;
            self.reset_angle(&snapshot);
        }
        let start = self.doc.find(&snapshot.id).cloned().unwrap_or(snapshot);
        self.start_rotating(start, screen, t, mods);
        true
    }

    /// Turns the shape upright about its centre, as one history entry (none when it already was).
    fn reset_angle(&mut self, snapshot: &Shape) {
        if snapshot.angle.is_none() {
            return;
        }
        let at = rotation::centre(snapshot);
        let origin = rotation::origin_about(at, snapshot.w, snapshot.h, 0.0);
        if let Some(shape) = self.doc.find_mut(&snapshot.id) {
            shape.x = origin.x;
            shape.y = origin.y;
            shape.angle = None;
        }
        self.dirty.insert(snapshot.id.clone());
        let entry = Entry::between(std::slice::from_ref(snapshot), &self.doc);
        self.record_step(entry);
    }

    fn start_rotating(&mut self, snapshot: Shape, screen: Pt, t: f64, mods: Mods) {
        let centre = rotation::centre(&snapshot);
        let press_angle = rotation::angle_of(centre, self.screen_to_doc(screen));
        let angle_at_press = snapshot.angle.unwrap_or(0.0);
        self.gesture = Gesture::Rotating(Rotating {
            snapshot,
            centre,
            press_angle,
            angle_at_press,
            press_screen: screen,
            press_t: t,
            started: false,
            snap: mods.shift,
        });
    }

    /// Follows the pointer: the angle the pointer travelled around the centre, added to the angle
    /// at the press, snapped to 15 degrees when Shift was held at the press. The size, the text,
    /// the parent and the paint order are untouched; only `(x, y)` and the angle change, the
    /// centre staying where it was (design D2).
    pub(super) fn rotate_move(&mut self, r: &mut Rotating, screen: Pt) {
        if !r.started {
            let (dx, dy) = (screen.x - r.press_screen.x, screen.y - r.press_screen.y);
            if dx * dx + dy * dy < DRAG_DISTANCE * DRAG_DISTANCE {
                return;
            }
            r.started = true;
        }
        let pointer = rotation::angle_of(r.centre, self.screen_to_doc(screen));
        let raw = r.angle_at_press + (pointer - r.press_angle);
        let degrees = if r.snap { rotation::snapped(raw) } else { raw };
        let angle = rotation::normalized(degrees);
        let origin = rotation::origin_about(r.centre, r.snapshot.w, r.snapshot.h, degrees);
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && (shape.x, shape.y, shape.angle) != (origin.x, origin.y, angle)
        {
            shape.x = origin.x;
            shape.y = origin.y;
            shape.angle = angle;
            self.dirty.insert(r.snapshot.id.clone());
        }
    }

    /// The release: the click of the double click is only remembered when the press never became
    /// a drag; a gesture that turned the shape is one entry.
    pub(super) fn finish_rotating(&mut self, r: Rotating) {
        if !r.started {
            self.last_handle_click = Some(HandleClick {
                id: r.snapshot.id.clone(),
                screen: r.press_screen,
                t: r.press_t,
            });
            return;
        }
        self.last_handle_click = None;
        let entry = Entry::between(std::slice::from_ref(&r.snapshot), &self.doc);
        self.record_step(entry);
    }

    /// Escape: the shape gets the angle and the position it had at the press, and the rest of the
    /// gesture is ignored. No step, and the redo stack is kept.
    pub(super) fn cancel_rotating(&mut self, r: &Rotating) {
        if let Some(shape) = self.doc.find_mut(&r.snapshot.id)
            && *shape != r.snapshot
        {
            *shape = r.snapshot.clone();
            self.dirty.insert(r.snapshot.id.clone());
        }
    }
}

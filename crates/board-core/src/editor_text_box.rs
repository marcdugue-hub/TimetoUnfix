//! The text box of a label and of an avatar name (spec `text-box`, design D4 and D7): the state
//! of the editor that selects it, the press on its area and on its eight handles, the two drags,
//! Escape, the reset command and the one history entry each. The geometry is in `textbox.rs`; this
//! module only routes it.

use board_model::{Shape, ShapeId, TextPlacement};

use super::{DRAG_DISTANCE, Editor, Gesture, MovingTextBox, Pointing, ResizingTextBox};
use crate::delta::TextBoxView;
use crate::geometry::Pt;
use crate::history::{Entry, Op};
use crate::resize::Handle;
use crate::textbox;

/// How near, in screen pixels, a press must be to a handle of a text box to resize it: the side of
/// the handle drawn for it (`HANDLE_SIZE` of the scene), and the distance at which a press becomes
/// a drag. A box may be one line high (10.4 document units), and its middle must stay a press on
/// the box that moves it, not a resize that would do nothing.
const TEXT_HANDLE_HIT: f64 = 4.0;

/// True when `p` lies in the axis-aligned rectangle of a shape's text box.
fn inside(shape: &Shape, rect: crate::resize::Rect, p: Pt) -> bool {
    let (x, y) = (shape.x + rect.x, shape.y + rect.y);
    p.x >= x && p.x <= x + rect.w && p.y >= y && p.y <= y + rect.h
}

impl Editor {
    /// The box of a shape in document units from its origin (`text-box`, design D5): the stored
    /// one, or the tight box of an auto label from the extent the page reported. The one place the
    /// gestures, the hit test of a name and the delta read it.
    pub(super) fn resolved_box(&self, shape: &Shape) -> crate::resize::Rect {
        textbox::resolved(shape, self.extent_of(shape))
    }

    /// The box the page draws the outline and the eight handles of (design D5), when the condition
    /// of `text_box_visible` holds.
    pub(super) fn text_box_view(&self) -> Option<TextBoxView> {
        let id = self.text_box_visible()?;
        let shape = self.doc.find(id)?;
        let rect = self.resolved_box(shape);
        Some(TextBoxView {
            id: id.clone(),
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
        })
    }

    /// The shape whose text box the editor draws, when the selection holds it alone, its text is
    /// not empty, its kind carries a box and no text is open. Session state, never a record.
    pub(super) fn text_box_visible(&self) -> Option<&ShapeId> {
        if self.editing.is_some() {
            return None;
        }
        let id = self.text_box.as_ref()?;
        if self.selection.len() != 1 || &self.selection[0] != id {
            return None;
        }
        let shape = self.doc.find(id)?;
        if crate::rotation::shape_radians(shape) != 0.0
            || shape.text.as_deref().is_none_or(str::is_empty)
        {
            return None;
        }
        textbox::storable(shape).then_some(id)
    }

    /// True when a click at `p` on the already selected shape `id` selects its text box. A label
    /// answers anywhere inside its box; the name of an avatar answers on its letters, as the hit
    /// test of the name does.
    pub(super) fn text_box_click(&self, id: &ShapeId, p: Pt) -> bool {
        if self.selection.len() != 1 || &self.selection[0] != id {
            return false;
        }
        let Some(shape) = self.doc.find(id) else {
            return false;
        };
        if shape.text.as_deref().is_none_or(str::is_empty) || !textbox::storable(shape) {
            return false;
        }
        let rect = self.resolved_box(shape);
        match crate::membership::text_spec(shape).map(|t| t.placement) {
            Some(TextPlacement::Below { .. }) => self.name_hit(shape, p, 0.0),
            _ => inside(shape, rect, p),
        }
    }

    /// True when the press landed inside the selected text box.
    pub(super) fn press_inside_selected_text_box(&self, p: Pt) -> bool {
        let Some(id) = self.text_box_visible() else {
            return false;
        };
        let Some(shape) = self.doc.find(id) else {
            return false;
        };
        inside(shape, self.resolved_box(shape), p)
    }

    /// A press on one of the eight handles of the selected text box. Corners are tested before
    /// edges, and the nearest of the handles hit wins, as for the handles of a shape.
    pub(super) fn press_on_text_box_handle(&mut self, screen: Pt) -> bool {
        let Some((snapshot, rect, handle)) = self.text_box_handle_at(screen) else {
            return false;
        };
        // The first gesture stores the box the user sees: the tight box of an auto label (design
        // D6), or the stored box as it is.
        let start = textbox::store(&snapshot, rect);
        self.gesture = Gesture::ResizingTextBox(ResizingTextBox {
            snapshot,
            start,
            handle,
            press_screen: screen,
            started: false,
        });
        true
    }

    /// The handle of the selected text box under a screen point, with the shape and its box; no
    /// state changes (shared with `touches_background`, change `mobile-touch`, design D4).
    pub(super) fn text_box_handle_at(
        &self,
        screen: Pt,
    ) -> Option<(Shape, crate::resize::Rect, Handle)> {
        let id = self.text_box_visible()?;
        let snapshot = self.doc.find(id).cloned()?;
        let rect = self.resolved_box(&snapshot);
        let nearest = |handles: &[Handle]| {
            handles
                .iter()
                .filter_map(|&h| {
                    let p = rect.handle_point(h);
                    let (sx, sy) = self.to_screen(snapshot.x + p.x, snapshot.y + p.y);
                    let (dx, dy) = (sx - screen.x, sy - screen.y);
                    (dx.abs() <= TEXT_HANDLE_HIT && dy.abs() <= TEXT_HANDLE_HIT)
                        .then_some((h, dx * dx + dy * dy))
                })
                .min_by(|a, b| a.1.total_cmp(&b.1))
                .map(|(h, _)| h)
        };
        let handle = nearest(&Handle::CORNERS).or_else(|| nearest(&Handle::EDGES))?;
        Some((snapshot, rect, handle))
    }

    /// The drag of the box starts with the press point and the box the shape had: the shape
    /// itself does not move.
    pub(super) fn start_moving_text_box(&self, p: &Pointing) -> MovingTextBox {
        let id = p.target.clone().expect("a box belongs to a shape");
        let snapshot = self
            .doc
            .find(&id)
            .cloned()
            .expect("the shape of the box is there");
        // The drag starts from the box the user sees: the tight box of an auto label (design D6),
        // or the stored box as it is.
        let start = textbox::store(&snapshot, self.resolved_box(&snapshot));
        MovingTextBox {
            snapshot,
            start,
            press_doc: p.press_doc,
        }
    }

    /// Applies the move of the box from its state at the press: every step is computed from it,
    /// so nothing of an earlier move sticks.
    pub(super) fn move_text_box(&mut self, m: &mut MovingTextBox, screen: Pt) {
        let cur = self.screen_to_doc(screen);
        let delta = crate::geometry::pt(cur.x - m.press_doc.x, cur.y - m.press_doc.y);
        let next = textbox::moved(&m.snapshot, m.start, delta);
        let id = m.snapshot.id.clone();
        if let Some(shape) = self.doc.find_mut(&id)
            && shape.text_box != Some(next)
        {
            shape.text_box = Some(next);
            self.dirty.insert(id);
        }
    }

    /// Applies one step of a resize of the box, once the pointer has travelled `DRAG_DISTANCE`.
    pub(super) fn resize_text_box(&mut self, r: &mut ResizingTextBox, screen: Pt) {
        if !r.started {
            let (dx, dy) = (screen.x - r.press_screen.x, screen.y - r.press_screen.y);
            if dx * dx + dy * dy < DRAG_DISTANCE * DRAG_DISTANCE {
                return;
            }
            r.started = true;
        }
        let (cur_x, cur_y) = self.to_doc(screen.x, screen.y);
        let (press_x, press_y) = self.to_doc(r.press_screen.x, r.press_screen.y);
        let delta = crate::geometry::pt(cur_x - press_x, cur_y - press_y);
        let next = textbox::resized(&r.snapshot, r.start, r.handle, delta);
        let id = r.snapshot.id.clone();
        if let Some(shape) = self.doc.find_mut(&id)
            && shape.text_box != Some(next)
        {
            shape.text_box = Some(next);
            self.dirty.insert(id);
        }
    }

    /// The release: one step if the box changed, none otherwise.
    pub(super) fn finish_text_box_resize(&mut self, r: &ResizingTextBox) {
        if !r.started {
            return;
        }
        let entry = Entry::between(std::slice::from_ref(&r.snapshot), &self.doc);
        self.record_step(entry);
    }

    /// Escape: the box goes back to what it was when the press happened. Nothing recorded.
    pub(super) fn cancel_text_box(&mut self, snapshot: &Shape) {
        if let Some(shape) = self.doc.find_mut(&snapshot.id)
            && *shape != *snapshot
        {
            *shape = snapshot.clone();
            self.dirty.insert(snapshot.id.clone());
        }
    }

    /// The reset button (design D7): removes the text box of the only selected shape, one step.
    pub(super) fn reset_text_box(&mut self) {
        if !matches!(self.gesture, Gesture::Idle) || self.editing.is_some() {
            return;
        }
        let selection = self.selection.clone();
        let [id] = selection.as_slice() else {
            return;
        };
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        if before.text_box.is_none() || !textbox::storable(&before) {
            return;
        }
        let mut after = before.clone();
        after.text_box = None;
        if let Some(shape) = self.doc.find_mut(id) {
            *shape = after.clone();
        }
        self.record_step(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id.clone());
        // The outline goes away with the box.
        self.text_box = None;
    }
}

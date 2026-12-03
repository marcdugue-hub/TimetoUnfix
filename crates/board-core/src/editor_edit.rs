//! The edit mode: which shape is open for editing, the double click that opens it, and the commit
//! that ends a session (rich-post-it, design D3). The text editor lives in the page; the core
//! only holds the state and the one history entry a session makes.

use board_model::{KindId, ShapeId, TextPlacement, definition};

use super::{DRAG_DISTANCE, Editor};
use crate::geometry::Pt;
use crate::history::{Entry, Op};
use crate::richtext;

/// Milliseconds between the presses of a double click, read from the timestamps of the events.
const DOUBLE_CLICK_MS: f64 = 450.0;

/// A click on a shape, kept to recognize the second click of a double click.
#[derive(Debug)]
pub(super) struct Click {
    id: ShapeId,
    screen: Pt,
    t: f64,
}

/// True when the text of the kind grows its shape and raises its minimum size (the post-it, the
/// free text). The label of every other kind is cut at the edge of its area and never changes the
/// shape.
pub(super) fn text_grows(kind: &KindId) -> bool {
    definition(kind)
        .and_then(|d| d.text)
        .is_some_and(|t| t.grow)
}

/// True when the kind has a second layout: a fixed font whose height follows the wrapped text,
/// which the user leaves by dragging a height handle (the free text, free-text design D1).
pub(super) fn has_auto_text(kind: &KindId) -> bool {
    definition(kind)
        .and_then(|d| d.text)
        .is_some_and(|t| t.auto_font.is_some())
}

/// True when a shape of the kind lays its text out at the fixed font and takes the height of the
/// wrapped text, growing and shrinking: the free text while it is not in its fit mode (free-text,
/// design D2).
pub(super) fn exact_text(kind: &KindId, text_fit: bool) -> bool {
    !text_fit && has_auto_text(kind)
}

/// The height of one line of the shape: the floor of the exact height of an auto free text. At an
/// imposed size, or at the size the document gives to its family, it is the line height of the
/// kind times that size (change `text-size`, design D3; `text-size-defaults`, design D4);
/// otherwise the default height of the kind.
pub(super) fn one_line(shape: &board_model::Shape, sizes: &board_model::TextSizes) -> f64 {
    let Some(d) = definition(&shape.kind) else {
        return 0.0;
    };
    let size = shape
        .font_size
        .or_else(|| crate::text_family::family_size(shape, sizes));
    match (size, d.text) {
        (Some(size), Some(text)) => text.line_height * f64::from(size),
        _ => d.default_size.h,
    }
}

/// True when the text of the kind sits on the line of a connector (connector-label, design D2).
fn on_line(kind: &KindId) -> bool {
    definition(kind)
        .and_then(|d| d.text)
        .is_some_and(|t| matches!(t.placement, TextPlacement::OnLine { .. }))
}

/// True when a text holds at least one character that is not a space.
fn has_letter(text: &str) -> bool {
    richtext::read(text)
        .paragraphs
        .iter()
        .flat_map(|p| &p.runs)
        .any(|r| !r.text.trim().is_empty())
}

impl Editor {
    /// Opens a shape for editing if its kind carries text. The shape becomes the only selected one.
    pub(super) fn open_for_editing(&mut self, id: &ShapeId) {
        // A locked element opens no text (change `shape-lock`, design D2).
        let carries_text = self
            .doc
            .find(id)
            .filter(|s| !s.locked)
            .and_then(|s| definition(&s.kind))
            .is_some_and(|d| d.text.is_some());
        if carries_text {
            self.editing = Some(id.clone());
            self.selection = vec![id.clone()];
            // Opening the text ends the selection of its box: the editor takes the clicks.
            self.text_box = None;
        }
    }

    /// Enter: opens the only selected shape when its kind carries text.
    pub(super) fn open_selected(&mut self) {
        if let [id] = self.selection.clone().as_slice() {
            self.open_for_editing(id);
        }
    }

    /// A click on a shape, pressed at `screen` at time `t`: the second of a double click opens
    /// the shape, any other is kept to be the first.
    pub(super) fn register_click(&mut self, id: ShapeId, screen: Pt, t: f64) {
        let double = self.last_click.as_ref().is_some_and(|c| {
            let (dx, dy) = (screen.x - c.screen.x, screen.y - c.screen.y);
            c.id == id
                && (0.0..=DOUBLE_CLICK_MS).contains(&(t - c.t))
                && dx * dx + dy * dy <= DRAG_DISTANCE * DRAG_DISTANCE
        });
        if double {
            self.last_click = None;
            // A frame opens its name only when the press is on its drawn name (frames, D4, D7).
            let is_frame = self
                .doc
                .find(&id)
                .and_then(|s| definition(&s.kind))
                .is_some_and(|d| d.frame.is_some());
            if is_frame {
                let p = self.screen_to_doc(screen);
                let on_name = self
                    .doc
                    .find(&id)
                    .filter(|s| !s.locked)
                    .and_then(|s| self.frame_name_box(s))
                    .is_some_and(|b| crate::geometry::point_in_convex(p, &b));
                if on_name {
                    self.editing = Some(id.clone());
                    self.selection = vec![id];
                    self.text_box = None;
                }
                return;
            }
            self.open_for_editing(&id);
        } else {
            self.last_click = Some(Click { id, screen, t });
        }
    }

    /// Ends the session: the text is stored in its canonical form (none when it is empty), the
    /// height of a kind whose text grows its shape grows to hold it and never shrinks (the
    /// post-it), or is set to exactly what the text needs (an auto free text), and the whole
    /// session is one history entry, or none when the shape is as it was.
    pub(super) fn commit_text(&mut self, text: &str, min_height: f64) {
        let Some(id) = self.editing.take() else {
            return;
        };
        let Some(before) = self.doc.find(&id).cloned() else {
            return;
        };
        let mut canonical = richtext::canonical(text);
        // A label on a line with no letter, only empty paragraphs (an emptied centred paragraph
        // reads `::center::`), is an empty label: it is removed (connector-label, design D6).
        if on_line(&before.kind) && !has_letter(&canonical) {
            canonical.clear();
        }
        let mut after = before.clone();
        // A text that reads the same as the stored one is left as it is: opening a shape and
        // leaving it again is not a change.
        if richtext::canonical(before.text.as_deref().unwrap_or("")) != canonical {
            after.text = (!canonical.is_empty()).then_some(canonical);
        }
        // An emptied label of a connector forgets its place too, in the same entry, so that a
        // later one starts in the middle (connector-label, design D6).
        if after.text.is_none()
            && let Some(c) = after.connector.as_mut()
        {
            c.label_at = None;
        }
        if min_height.is_finite() && text_grows(&before.kind) {
            after.h = if exact_text(&before.kind, before.text_fit) {
                // The auto mode holds the height of the wrapped text, one line at least.
                min_height.max(one_line(&before, &self.doc.settings.text_sizes))
            } else {
                before.h.max(min_height)
            };
        }
        if after == before {
            return;
        }
        if let Some(slot) = self.doc.find_mut(&id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id);
    }
}

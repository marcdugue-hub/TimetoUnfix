//! The avatar, core side (avatar-smileys): the face and the role as one history entry each, and the
//! box of a text that a kind draws outside its shape, which the page measures and the hit test
//! reads. No rule names the avatar: a kind is an avatar because its definition has the part, and
//! its name is hit because its text is placed below the shape.

use std::collections::BTreeSet;

use board_model::{Avatar, Shape, ShapeId, TextAlign, TextBox, TextPlacement, definition};

use super::{Editor, Gesture};
use crate::geometry::{BoxSpec, Poly, Pt, distance_to_outline, point_in_convex, rect_polygon};
use crate::history::{Entry, Op};
use crate::textbox;

/// The key of a text box in the measure bookkeeping: the four numbers, or none.
fn box_key(text_box: Option<TextBox>) -> String {
    match text_box {
        Some(b) => format!("{},{}|{},{}", b.x, b.y, b.w, b.h),
        None => String::new(),
    }
}

/// True when the layout of the text of a shape depends on the size of its box: every text but the
/// label of a connector, laid out at most 200 wide whatever its box (connector-label, design D4).
fn sized_by_box(s: &Shape) -> bool {
    crate::membership::text_spec(s)
        .is_none_or(|spec| !matches!(spec.placement, TextPlacement::OnLine { .. }))
}

/// The size the page reported for the drawn text of a shape, the text it measured, the font it
/// measured it in and the size of the shape at the measure. It is used only while the shape still
/// has that text, that font and that size.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Extent {
    text: String,
    /// The font key of the shape at the measure, or `None` for the system font.
    font: Option<String>,
    /// The width and the height of the shape at the measure: a resize fits its text again, so the
    /// tight box of a label hugs another layout.
    shape: (f64, f64),
    w: f64,
    h: f64,
}

impl Editor {
    /// True when the editor needs the measure of the drawn text of a shape (design D4): the name of
    /// an avatar, always, because it is the hit area of the name; the label of the **only selected**
    /// shape, because its tight box is the outline, the handles, the hit test and the seed of the
    /// first gesture. A label whose box the user stored needs no measure.
    fn wants_extent(&self, s: &Shape) -> bool {
        let Some(spec) = crate::membership::text_spec(s) else {
            return false;
        };
        if s.text.as_deref().is_none_or(str::is_empty) {
            return false;
        }
        match spec.placement {
            TextPlacement::Below { .. } => true,
            TextPlacement::Inside => {
                textbox::storable(s)
                    && s.text_box.is_none()
                    && self.selection.len() == 1
                    && self.selection[0] == s.id
            }
            // The label of a connector, always: its field is its hit area (connector-label, D4).
            TextPlacement::OnLine { .. } => true,
        }
    }

    /// The measured rectangle of the drawn text of a shape, when the page reported it for the shape
    /// as it is now. Session state, never a record.
    pub(super) fn extent_of(&self, s: &Shape) -> Option<(f64, f64)> {
        let x = self.extents.get(&s.id)?;
        (x.text == s.text.clone().unwrap_or_default()
            && x.font == s.font
            && (!sized_by_box(s) || x.shape == (s.w, s.h)))
            .then_some((x.w, x.h))
    }
}

impl Editor {
    /// Changes the face of the only selected avatar.
    pub(super) fn set_avatar_face(&mut self, face: String) {
        if face.is_empty() {
            return;
        }
        self.change_avatar(|a| a.face = face);
    }

    /// Changes the role of the only selected avatar.
    pub(super) fn set_avatar_lead(&mut self, lead: bool) {
        self.change_avatar(|a| a.lead = lead);
    }

    /// One history entry for a change of the avatar data of the only selected shape, or none when
    /// the selection is not one avatar or the data is as it was. A shape whose kind is an avatar
    /// but that holds no data (a hand-written file) starts from a Member with the default face.
    fn change_avatar(&mut self, change: impl FnOnce(&mut Avatar)) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let selection = self.selection.clone();
        let [id] = selection.as_slice() else {
            return;
        };
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        let Some(spec) = definition(&before.kind).and_then(|d| d.avatar) else {
            return;
        };
        let mut avatar = before.avatar.clone().unwrap_or_else(|| Avatar {
            face: spec.default_face.to_owned(),
            lead: false,
        });
        change(&mut avatar);
        let mut after = before.clone();
        after.avatar = Some(avatar);
        if after == before {
            return;
        }
        if let Some(slot) = self.doc.find_mut(id) {
            *slot = after.clone();
        }
        self.history.record(Entry {
            ops: vec![Op::Modify { before, after }],
        });
        self.dirty.insert(id.clone());
    }

    /// Keeps the reply of the page about the drawn text of a shape. It is ignored for a shape that
    /// is not there, for a shape the editor does not ask about, for a text that is not the current
    /// one, and for a size that is not a size.
    pub(super) fn text_extent(&mut self, id: &str, text: &str, w: f64, h: f64) {
        if !(w.is_finite() && h.is_finite() && w > 0.0 && h > 0.0) {
            return;
        }
        let id = ShapeId::new(id);
        let Some(shape) = self.doc.find(&id) else {
            return;
        };
        if !self.wants_extent(shape) || shape.text.as_deref() != Some(text) {
            return;
        }
        self.extents.insert(
            id,
            Extent {
                text: text.to_owned(),
                font: shape.font.clone(),
                shape: (shape.w, shape.h),
                w,
                h,
            },
        );
    }

    /// Settles the extents after a step and returns the shapes the page must measure. An extent is
    /// dropped with its shape, when the text, the font or the size of the shape it was measured for
    /// is gone, and when the shape gains a text box. A shape is listed once for each text, font and
    /// size it has (a resize fits its label again). The only selected shape is looked at even when
    /// it did not change, since a label is measured only while it is the only selected one.
    pub(super) fn settle_extents(
        &mut self,
        changed: &[Shape],
        removed: &[ShapeId],
    ) -> Vec<ShapeId> {
        for id in removed {
            self.extents.remove(id);
            self.asked.remove(id);
        }
        let mut measure = Vec::new();
        let mut seen = BTreeSet::new();
        let only = match self.selection.as_slice() {
            [id] => self.doc.find(id).cloned(),
            _ => None,
        };
        for s in changed.iter().cloned().chain(only) {
            if !seen.insert(s.id.clone()) {
                continue;
            }
            let text = s.text.clone().unwrap_or_default();
            let wanted = self.wants_extent(&s);
            let boxed = sized_by_box(&s);
            let stale = self.extents.get(&s.id).is_some_and(|x| {
                !wanted || x.text != text || x.font != s.font || (boxed && x.shape != (s.w, s.h))
            });
            if stale {
                self.extents.remove(&s.id);
            }
            if !wanted {
                self.asked.remove(&s.id);
                continue;
            }
            // The key is the font, the text box, the size of the shape and the text: a change of
            // any of them asks for a measure (the name is cut at the width of its new box, a
            // resized label is fitted again).
            // The label of a connector is laid out whatever its box, which follows its route: only
            // its text and its font ask for a measure (connector-label, design D4).
            let key = if boxed {
                format!(
                    "{}|{}|{}x{}|{text}",
                    s.font.as_deref().unwrap_or(""),
                    box_key(s.text_box),
                    s.w,
                    s.h
                )
            } else {
                format!("{}|{text}", s.font.as_deref().unwrap_or(""))
            };
            if self.asked.get(&s.id) != Some(&key) {
                self.asked.insert(s.id.clone(), key);
                measure.push(s.id.clone());
            }
        }
        measure
    }

    /// The box of the drawn text of a shape, when its kind places the text below the shape and the
    /// page reported its extent for the current text. It lies in the resolved text box of the
    /// shape (the default field under the disc, or the one the user moved), centered when the kind
    /// centers its name, and is as large as the extent, cut at the box.
    fn name_polygon(&self, s: &Shape) -> Option<Poly> {
        let spec = crate::membership::text_spec(s)?;
        let TextPlacement::Below { .. } = spec.placement else {
            return None;
        };
        let extent = self.extents.get(&s.id)?;
        if s.text.as_deref() != Some(extent.text.as_str()) {
            return None;
        }
        let rect = self.resolved_box(s);
        let w = extent.w.min(rect.w);
        let left = match spec.align {
            TextAlign::Center => rect.x + (rect.w - w) / 2.0,
            TextAlign::Left => rect.x,
        };
        let top = rect.y + spec.padding;
        let t = crate::rotation::shape_radians(s);
        let (sin, cos) = (libm::sin(t), libm::cos(t));
        Some(rect_polygon(&BoxSpec {
            x: s.x + left * cos - top * sin,
            y: s.y + left * sin + top * cos,
            w,
            h: extent.h,
            rotation: t,
        }))
    }

    /// True when `p` is on the box of the drawn text of `s`, within the margin.
    pub(super) fn name_hit(&self, s: &Shape, p: Pt, margin: f64) -> bool {
        self.name_polygon(s).is_some_and(|poly| {
            point_in_convex(p, &poly) || distance_to_outline(p, &poly) <= margin
        })
    }
}

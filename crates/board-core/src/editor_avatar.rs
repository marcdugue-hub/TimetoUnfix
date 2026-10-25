//! The avatar, core side (avatar-smileys): the face and the role as one history entry each, and the
//! box of a text that a kind draws outside its shape, which the page measures and the hit test
//! reads. No rule names the avatar: a kind is an avatar because its definition has the part, and
//! its name is hit because its text is placed below the shape.

use board_model::{Avatar, KindId, Shape, ShapeId, TextAlign, TextBox, TextPlacement, definition};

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

/// The size the page reported for the drawn text of a shape, the text it measured and the font it
/// measured it in. It is used only while the shape still has that text and that font.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Extent {
    text: String,
    /// The font key of the shape at the measure, or `None` for the system font.
    font: Option<String>,
    w: f64,
    h: f64,
}

/// True when the text of the kind is drawn outside its box, so that the page measures it.
fn asks_extent(kind: &KindId) -> bool {
    definition(kind)
        .and_then(|d| d.text)
        .is_some_and(|t| matches!(t.placement, TextPlacement::Below { .. }))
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
    /// is not there, for a kind that does not ask, for a text that is not the current one, and for
    /// a size that is not a size.
    pub(super) fn text_extent(&mut self, id: &str, text: &str, w: f64, h: f64) {
        if !(w.is_finite() && h.is_finite() && w > 0.0 && h > 0.0) {
            return;
        }
        let id = ShapeId::new(id);
        let Some(shape) = self.doc.find(&id) else {
            return;
        };
        if !asks_extent(&shape.kind) || shape.text.as_deref() != Some(text) {
            return;
        }
        self.extents.insert(
            id,
            Extent {
                text: text.to_owned(),
                font: shape.font.clone(),
                w,
                h,
            },
        );
    }

    /// Settles the extents after a step and returns the shapes the page must measure. An extent
    /// is dropped with its shape and when the text it was measured for, or the font, is gone; a
    /// shape is listed once for each text and font it has (a font change gives a new width).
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
        for s in changed {
            let text = s.text.as_deref().filter(|t| !t.is_empty());
            let font = s.font.as_deref();
            if self
                .extents
                .get(&s.id)
                .is_some_and(|x| Some(x.text.as_str()) != text || x.font.as_deref() != font)
            {
                self.extents.remove(&s.id);
            }
            match text {
                Some(t) if asks_extent(&s.kind) => {
                    // The key is the font, the text box and the text: a change of any of them
                    // asks for a measure (the name is cut at the width of its new box).
                    let key = format!("{}|{}|{t}", font.unwrap_or(""), box_key(s.text_box));
                    if self.asked.get(&s.id) != Some(&key) {
                        self.asked.insert(s.id.clone(), key);
                        measure.push(s.id.clone());
                    }
                }
                _ => {
                    self.asked.remove(&s.id);
                }
            }
        }
        measure
    }

    /// The box of the drawn text of a shape, when its kind places the text below the shape and the
    /// page reported its extent for the current text. It lies in the resolved text box of the
    /// shape (the default field under the disc, or the one the user moved), centered when the kind
    /// centers its name, and is as large as the extent, cut at the box.
    fn name_polygon(&self, s: &Shape) -> Option<Poly> {
        let spec = definition(&s.kind)?.text?;
        let TextPlacement::Below { .. } = spec.placement else {
            return None;
        };
        let extent = self.extents.get(&s.id)?;
        if s.text.as_deref() != Some(extent.text.as_str()) {
            return None;
        }
        let area = textbox::resolve(s);
        let w = extent.w.min(area.w);
        let left = match spec.align {
            TextAlign::Center => area.x + (area.w - w) / 2.0,
            TextAlign::Left => area.x,
        };
        let top = area.y + spec.padding;
        let (sin, cos) = (libm::sin(s.rotation), libm::cos(s.rotation));
        Some(rect_polygon(&BoxSpec {
            x: s.x + left * cos - top * sin,
            y: s.y + left * sin + top * cos,
            w,
            h: extent.h,
            rotation: s.rotation,
        }))
    }

    /// True when `p` is on the box of the drawn text of `s`, within the margin.
    pub(super) fn name_hit(&self, s: &Shape, p: Pt, margin: f64) -> bool {
        self.name_polygon(s).is_some_and(|poly| {
            point_in_convex(p, &poly) || distance_to_outline(p, &poly) <= margin
        })
    }
}

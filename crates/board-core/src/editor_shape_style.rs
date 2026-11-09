//! The shape style bar, core side (spec `shapes`, change `shape-style`, design D2 and D3): one
//! command for every choice of the bar, applied to every selected free shape in one history entry.
//! A shape is free because its definition has a `draw` part, never because of its key; the
//! defaults are the ones of its row, so the document holds only what differs from them.

use board_model::{Dash, Shape, ShapeDef, definition};

use super::{Editor, Gesture};
use crate::history::{Entry, Op};
use crate::input::StyleChange;

impl Editor {
    /// Applies one choice of the shape style bar to every selected free shape (the radius to the
    /// kinds that take one), as one history entry. Nothing when the selection is empty, holds a
    /// shape that is not a free shape, a gesture runs, or no shape changes.
    pub(super) fn set_shape_style(&mut self, change: StyleChange, _preview: bool) {
        if !matches!(self.gesture, Gesture::Idle) || self.selection.is_empty() {
            return;
        }
        // A width or a radius that is not a number of 0 or more is not a choice.
        if let StyleChange::Width(n) | StyleChange::Radius(n) = change
            && !(n.is_finite() && n >= 0.0)
        {
            return;
        }
        let mut targets = Vec::new();
        for id in &self.selection {
            let Some(shape) = self.doc.find(id) else {
                return;
            };
            let Some(def) = definition(&shape.kind).filter(|d| d.draw.is_some()) else {
                return;
            };
            targets.push((shape.clone(), def));
        }
        let mut ops = Vec::new();
        for (before, def) in targets {
            let mut after = before.clone();
            apply(&mut after, def, &change);
            if after != before {
                ops.push(Op::Modify { before, after });
            }
        }
        if ops.is_empty() {
            return;
        }
        for op in &ops {
            if let Op::Modify { after, .. } = op {
                if let Some(slot) = self.doc.find_mut(&after.id) {
                    *slot = after.clone();
                }
                self.dirty.insert(after.id.clone());
            }
        }
        self.history.record(Entry { ops });
    }
}

/// `value`, or none when it is the default of the kind.
fn unless_default<T: PartialEq>(value: T, default: T) -> Option<T> {
    (value != default).then_some(value)
}

/// One choice applied to one free shape, a value equal to the default of its row removing the
/// field.
fn apply(shape: &mut Shape, def: &ShapeDef, change: &StyleChange) {
    let draw = def.draw.expect("a free shape");
    match change {
        StyleChange::Stroke(stroke) => {
            shape.stroke = stroke
                .clone()
                .filter(|s| !s.is_empty() && s != def.style.stroke);
        }
        StyleChange::Fill(fill) => {
            shape.fill = fill
                .clone()
                .filter(|f| !f.is_empty() && Some(f.as_str()) != def.style.fill);
            // A user who picks a fill wants to see it (design D10).
            shape.no_fill = None;
        }
        StyleChange::NoFill(on) => shape.no_fill = on.then_some(true),
        StyleChange::Width(width) => {
            shape.stroke_width = unless_default(*width, def.style.stroke_width);
        }
        StyleChange::Dash(dash) => shape.dash = unless_default(*dash, Dash::Solid),
        StyleChange::Radius(radius) => {
            if draw.corner_radius {
                shape.radius = unless_default(*radius, draw.radius);
            }
        }
    }
}

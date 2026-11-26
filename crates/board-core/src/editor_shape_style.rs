//! The shape style bar, core side (spec `shapes`, change `shape-style`, design D2 and D3): one
//! command for every choice of the bar, applied to every selected free shape in one history entry.
//! A shape is free because its definition has a `draw` part, never because of its key; the
//! defaults are the ones of its row, so the document holds only what differs from them.

use board_model::{Dash, Shape, ShapeDef, definition};

use super::{Editor, Gesture};
use crate::document_colors::{ColorField, chosen_hex};
use crate::history::{Entry, Op};
use crate::input::StyleChange;

impl Editor {
    /// Applies one choice of the shape style bar to every selected free shape (the radius to the
    /// kinds that take one), as one history entry. Nothing when the selection is empty, holds a
    /// shape that is not a free shape, a gesture runs, or no shape changes. A `preview` (a value of
    /// the slider while it is dragged) changes the document with no entry and keeps the shapes as
    /// they were before the first one; the commit records one entry from them (design D3).
    ///
    /// A `slot` of the document colours, read for a stroke or a fill only (change
    /// `document-colors`, design D2), gives the field the hex of that slot, kept even when it is
    /// the default of the kind, with a reference to it; an empty slot changes nothing. A stroke or
    /// a fill without one removes the reference of that field.
    pub(super) fn set_shape_style(&mut self, change: StyleChange, preview: bool, slot: Option<u8>) {
        if !matches!(self.gesture, Gesture::Idle) || self.selection.is_empty() {
            return;
        }
        let slot = match change {
            StyleChange::Stroke(_) | StyleChange::Fill(_) => slot,
            _ => None,
        };
        let change = match (slot, change) {
            (Some(n), StyleChange::Stroke(_)) => match chosen_hex(&self.doc, n) {
                Some(hex) => StyleChange::Stroke(Some(hex)),
                None => return,
            },
            (Some(n), StyleChange::Fill(_)) => match chosen_hex(&self.doc, n) {
                Some(hex) => StyleChange::Fill(Some(hex)),
                None => return,
            },
            (_, change) => change,
        };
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
        if preview && self.style_preview.is_none() {
            self.style_preview = Some(targets.iter().map(|(s, _)| s.clone()).collect());
        }
        for (before, _) in &targets {
            self.shape_style_of(&before.id, &change, slot);
        }
        if preview {
            return;
        }
        let before = self
            .style_preview
            .take()
            .unwrap_or_else(|| targets.into_iter().map(|(s, _)| s).collect());
        self.record_style(before);
    }

    /// One choice of the bar applied to the free shape `id` with no entry: the body of the bar for
    /// one shape, shared with the command language (change `agent-commands-board`, design D5).
    /// Nothing for a shape that is not a free shape.
    pub(super) fn shape_style_of(
        &mut self,
        id: &board_model::ShapeId,
        change: &StyleChange,
        slot: Option<u8>,
    ) {
        let Some(before) = self.doc.find(id).cloned() else {
            return;
        };
        let Some(def) = definition(&before.kind).filter(|d| d.draw.is_some()) else {
            return;
        };
        let mut after = before.clone();
        apply(&mut after, def, change, slot);
        if after != before {
            if let Some(slot) = self.doc.find_mut(&after.id) {
                *slot = after.clone();
            }
            self.dirty.insert(after.id);
        }
    }

    /// Records the pending preview of the slider as one entry, if one runs.
    pub(super) fn finalise_style_preview(&mut self) {
        if let Some(before) = self.style_preview.take() {
            self.record_style(before);
        }
    }

    /// One entry from the shapes as they were to the shapes now, with one Modify per changed shape;
    /// none when no shape changed.
    fn record_style(&mut self, before: Vec<Shape>) {
        let ops: Vec<Op> = before
            .into_iter()
            .filter_map(|before| {
                let after = self.doc.find(&before.id)?.clone();
                (after != before).then_some(Op::Modify { before, after })
            })
            .collect();
        if !ops.is_empty() {
            self.history.record(Entry { ops });
        }
    }
}

/// The stroke width of a free shape with no fill, in document units, or none for any other shape:
/// such a shape is hit and touched by its outline only (design D5).
pub(super) fn transparent_width(shape: &Shape) -> Option<f64> {
    if shape.no_fill != Some(true) {
        return None;
    }
    let def = definition(&shape.kind).filter(|d| d.draw.is_some())?;
    Some(shape.stroke_width.unwrap_or(def.style.stroke_width))
}

/// `value`, or none when it is the default of the kind.
fn unless_default<T: PartialEq>(value: T, default: T) -> Option<T> {
    (value != default).then_some(value)
}

/// One choice applied to one free shape, a value equal to the default of its row removing the
/// field, unless it comes from a slot of the document colours, whose reference needs the field.
fn apply(shape: &mut Shape, def: &ShapeDef, change: &StyleChange, slot: Option<u8>) {
    let draw = def.draw.expect("a free shape");
    match change {
        StyleChange::Stroke(stroke) => {
            shape.stroke = stroke
                .clone()
                .filter(|s| !s.is_empty() && (slot.is_some() || s != def.style.stroke));
            ColorField::Stroke.set_reference(shape, slot);
        }
        StyleChange::Fill(fill) => {
            shape.fill = fill.clone().filter(|f| {
                !f.is_empty() && (slot.is_some() || Some(f.as_str()) != def.style.fill)
            });
            ColorField::Fill.set_reference(shape, slot);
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

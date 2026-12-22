//! The connector style bar, core side (spec `connectors`, change `connector-style`, design D4): one
//! command for every choice of the bar, applied to every selected connector in one history entry.
//! A shape is a connector because its definition says it is hit on its line (its role), never
//! because of its key; a value equal to the default of the connector removes the field, so that
//! the document holds only what differs from the defaults (Black, solid, no head at the start, the
//! open arrow at the end, the elbow route).

use board_model::{Connector, Dash, Head, Shape, definition};

use super::connectors_edit::{is_line, settled};
use super::{Editor, Gesture};
use crate::document_colors::{ColorField, chosen_hex};
use crate::history::{Entry, Op};
use crate::input::ConnectorStyleChange;

impl Editor {
    /// Applies one choice of the connector style bar to every selected connector, as one history
    /// entry. Nothing when the selection is empty, holds a shape that is not a connector, a gesture
    /// runs, or no connector changes. A path routes each connector again at once,
    /// so that the entry holds its new points and its box.
    ///
    /// A `slot` of the document colours, read for the line colour only (change `document-colors`,
    /// design D2), gives every selected connector the hex of that slot, kept even when it is Black,
    /// with a reference to it; an empty slot changes nothing. A line colour without one removes the
    /// reference.
    pub(super) fn set_connector_style(&mut self, change: ConnectorStyleChange, slot: Option<u8>) {
        if !matches!(self.gesture, Gesture::Idle) || self.selection.is_empty() {
            return;
        }
        let slot = match change {
            ConnectorStyleChange::Stroke(_) => slot,
            _ => None,
        };
        let change = match slot {
            Some(n) => match chosen_hex(&self.doc, n) {
                Some(hex) => ConnectorStyleChange::Stroke(Some(hex)),
                None => return,
            },
            None => change,
        };
        let mut targets = Vec::new();
        for id in &self.selection {
            match self.doc.find(id) {
                Some(shape) if is_line(shape) && shape.connector.is_some() => {
                    targets.push(shape.clone());
                }
                _ => return,
            }
        }
        let mut ops = Vec::new();
        for before in targets {
            if let Some(after) = self.connector_style_of(&before.id, &change, slot) {
                ops.push(Op::Modify { before, after });
            }
        }
        if !ops.is_empty() {
            self.record_step(Entry { ops });
        }
    }

    /// Reset path (edit-bezier-connectors, design D7): every selected connector that holds a manual
    /// path drops it and takes its automatic route again, as one history entry; nothing when none
    /// holds one or a gesture runs. The selection is kept.
    pub(super) fn reset_path(&mut self) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let mut ops = Vec::new();
        for id in self.selection.clone() {
            let Some(before) = self
                .doc
                .find(&id)
                .filter(|s| {
                    is_line(s)
                        && s.connector
                            .as_ref()
                            .is_some_and(|c| c.path.is_some() || c.waypoints.is_some())
                })
                .cloned()
            else {
                continue;
            };
            let mut after = before.clone();
            with(&mut after, |c| {
                c.path = None;
                c.waypoints = None;
            });
            if let Some(next) = settled(&self.doc.shapes, &after) {
                after = next;
            }
            if let Some(slot) = self.doc.find_mut(&id) {
                *slot = after.clone();
            }
            self.dirty.insert(id);
            ops.push(Op::Modify { before, after });
        }
        if !ops.is_empty() {
            self.record_step(Entry { ops });
        }
    }
}

/// `value`, or none when it is the default.
impl Editor {
    /// One choice of the connector style bar applied to the connector `id` with no entry, its
    /// route settled after a change of route: the body of the bar for one connector, shared with
    /// the command language (change `agent-commands-board`, design D5). The connector after the
    /// change, or none when nothing changed.
    pub(super) fn connector_style_of(
        &mut self,
        id: &board_model::ShapeId,
        change: &ConnectorStyleChange,
        slot: Option<u8>,
    ) -> Option<Shape> {
        let before = self.doc.find(id).filter(|s| s.connector.is_some())?.clone();
        let mut after = before.clone();
        apply(&mut after, change, slot);
        if matches!(change, ConnectorStyleChange::Route(_))
            && let Some(next) = settled(&self.doc.shapes, &after)
        {
            after = next;
        }
        if after == before {
            return None;
        }
        if let Some(slot) = self.doc.find_mut(&after.id) {
            *slot = after.clone();
        }
        self.dirty.insert(after.id.clone());
        Some(after)
    }
}

fn unless_default<T: PartialEq>(value: T, default: T) -> Option<T> {
    (value != default).then_some(value)
}

/// One choice applied to one connector, a value equal to the default removing the field, unless
/// it comes from a slot of the document colours, whose reference needs the field.
fn apply(shape: &mut Shape, change: &ConnectorStyleChange, slot: Option<u8>) {
    let stroke = definition(&shape.kind).map_or("#000000", |d| d.style.stroke);
    match change {
        ConnectorStyleChange::Stroke(value) => {
            shape.stroke = value
                .clone()
                .filter(|s| !s.is_empty() && (slot.is_some() || s != stroke));
            ColorField::Stroke.set_reference(shape, slot);
        }
        ConnectorStyleChange::Dash(dash) => shape.dash = unless_default(*dash, Dash::Solid),
        ConnectorStyleChange::StartHead(head) => {
            with(shape, |c| c.start_head = unless_default(*head, Head::None));
        }
        ConnectorStyleChange::EndHead(head) => {
            with(shape, |c| c.end_head = unless_default(*head, Head::Arrow));
        }
        // Another route drops the manual path, which belongs to the route it was drawn on
        // (edit-bezier-connectors, design D7); the same route keeps it.
        ConnectorStyleChange::Route(route) => with(shape, |c| {
            if c.route != *route {
                c.path = None;
                c.waypoints = None;
            }
            c.route = *route;
        }),
    }
}

fn with(shape: &mut Shape, f: impl FnOnce(&mut Connector)) {
    if let Some(c) = shape.connector.as_mut() {
        f(c);
    }
}

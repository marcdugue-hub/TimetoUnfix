//! Group and Ungroup, core side (`groups`, design D3): the two inputs take the units of the
//! selection, change the group list and the group of the shapes that point to it, normalize what
//! the change left short, and record the whole command as one history entry.

use std::collections::BTreeMap;

use board_model::{Group, GroupId, Shape, ShapeId};

use super::{Editor, Gesture};
use crate::groups::{Unit, normalize, remove_group, selected_groups, units};
use crate::history::Entry;
use crate::ids::issue_group_id_in;

impl Editor {
    /// Cmd+G / Ctrl+G and the Group button: the units of the selection become the direct children
    /// of one new group, an existing group by its parent and a shape by its group. Nothing with
    /// fewer than two units. The selection keeps the same shapes in the same order.
    pub(super) fn group_units(&mut self) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let units = units(&self.doc, &self.selection);
        if units.len() < 2 {
            return;
        }
        let (before_shapes, before_groups) = self.snapshot();
        self.group_of(units);
        self.record(&before_shapes, &before_groups);
    }

    /// The body of Group with no entry (shared with the command language, change
    /// `agent-commands-board`, design D10): `units` become the direct children of one new group,
    /// whose id is returned.
    pub(super) fn group_of(&mut self, units: Vec<Unit>) -> GroupId {
        let new_id = issue_group_id_in(&mut self.doc, self.author_seed.as_deref());
        self.doc.groups.push(Group {
            id: new_id.clone(),
            parent: None,
        });
        for unit in units {
            match unit {
                Unit::Shape(id) => {
                    if let Some(shape) = self.doc.find_mut(&id) {
                        shape.group = Some(new_id.clone());
                    }
                }
                Unit::Group(id) => {
                    if let Some(group) = self.doc.groups.iter_mut().find(|g| g.id == id) {
                        group.parent = Some(new_id.clone());
                    }
                }
            }
        }
        normalize(&mut self.doc);
        new_id
    }

    /// Cmd+Shift+G / Ctrl+Shift+G and the Ungroup button: one level of every selected group,
    /// outermost or inner, is removed and its children take its place, still selected. Nothing
    /// with no selected group.
    pub(super) fn ungroup_units(&mut self) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let groups = selected_groups(&self.doc, &self.selection);
        if groups.is_empty() {
            return;
        }
        let (before_shapes, before_groups) = self.snapshot();
        self.ungroup_of(&groups);
        self.record(&before_shapes, &before_groups);
    }

    /// The body of Ungroup with no entry (shared with the command language, design D10): one
    /// level of each group removed, its children taking its place.
    pub(super) fn ungroup_of(&mut self, groups: &[GroupId]) {
        for group in groups {
            remove_group(&mut self.doc, group);
        }
        normalize(&mut self.doc);
    }

    /// Every shape a group command may touch, and the group list: the shapes that carry a group,
    /// the selected shapes (they may gain or lose one) and every shape below a selected group.
    fn snapshot(&self) -> (Vec<Shape>, Vec<Group>) {
        let mut before: BTreeMap<ShapeId, Shape> = BTreeMap::new();
        for shape in &self.doc.shapes {
            if shape.group.is_some() || self.selection.contains(&shape.id) {
                before.insert(shape.id.clone(), shape.clone());
            }
        }
        (before.into_values().collect(), self.doc.groups.clone())
    }

    /// One history entry for the command, or none when it changed nothing.
    fn record(&mut self, before_shapes: &[Shape], before_groups: &[Group]) {
        let entry = Entry::between_with_groups(before_shapes, before_groups, &self.doc);
        if entry.is_empty() {
            return;
        }
        for shape in &self.doc.shapes {
            if before_shapes.iter().any(|b| b.id == shape.id) {
                self.dirty.insert(shape.id.clone());
            }
        }
        self.history.record(entry);
    }
}

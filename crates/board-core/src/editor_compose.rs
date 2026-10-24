//! The composition palette, core side (selection-composition, design D5 and D6): one `Compose`
//! input moves or resizes the selected shapes from the reference `compose::plan` gives, carries the
//! members of the selected Bases with them, and records the whole command as one history entry.
//!
//! The non-overlap sweeps of D7 are applied here too, around the plan.

use std::collections::BTreeMap;

use board_model::{Role, Shape, ShapeId};

use super::resizing::member_box;
use super::{Editor, Gesture};
use crate::compose::{box_of, plan};
use crate::history::Entry;
use crate::input::{ComposeCommand, TextMin};
use crate::membership::{members_of, role_of};
use crate::resize::{Rect, Scale};

impl Editor {
    /// One composition command: exact when it changes nothing, one step when it changes something.
    /// Ignored while a gesture runs (a drag, a brush, a resize) or a shape is open, like the Base
    /// toolbar, so that one undo step can never hold half a command and half a gesture.
    pub(super) fn compose(&mut self, command: ComposeCommand, text_mins: &[TextMin]) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let selection = self.selection.clone();
        let Some(plan) = plan(&self.doc, &selection, command, text_mins) else {
            return;
        };
        // Every shape the command may change: the selection (its targets are all selected) and the
        // members of every selected Base, which the Base carries. Deduplicated by id, since a
        // selected member of a selected Base is in both sets.
        let mut before: BTreeMap<ShapeId, Shape> = BTreeMap::new();
        for id in &selection {
            let Some(shape) = self.doc.find(id) else {
                continue;
            };
            before.insert(shape.id.clone(), shape.clone());
            if role_of(shape) == Role::Container {
                for member in members_of(&self.doc, &shape.id) {
                    before.insert(member.id.clone(), member.clone());
                }
            }
        }
        for target in &plan.targets {
            self.apply_target(&target.id, target.before, target.after);
        }
        let before: Vec<Shape> = before.into_values().collect();
        self.history.record(Entry::between(&before, &self.doc));
    }

    /// Puts one shape at its target box and carries the members of a Base with it: the same offset
    /// when it moves, the scaling of `shape-resize` when its size changes and the member scaling
    /// setting is on, nothing when it is off. The reference is never a target, so it never moves.
    fn apply_target(&mut self, id: &ShapeId, before: Rect, after: Rect) {
        let Some(shape) = self.doc.find_mut(id) else {
            return;
        };
        (shape.x, shape.y, shape.w, shape.h) = (after.x, after.y, after.w, after.h);
        self.dirty.insert(id.clone());
        let container = role_of(shape) == Role::Container;
        if !container {
            return;
        }
        let moved = after.x != before.x || after.y != before.y;
        let resized = after.w != before.w || after.h != before.h;
        let scale = Scale::between(before, after);
        let scale_members = self.doc.settings.scale_members;
        let members: Vec<Shape> = members_of(&self.doc, id).cloned().collect();
        for member in members {
            let b = if resized {
                if !scale_members {
                    continue;
                }
                member_box(&member, before, after, scale)
            } else if moved {
                Rect {
                    x: member.x + (after.x - before.x),
                    y: member.y + (after.y - before.y),
                    ..box_of(&member)
                }
            } else {
                continue;
            };
            if let Some(shape) = self.doc.find_mut(&member.id) {
                (shape.x, shape.y, shape.w, shape.h) = (b.x, b.y, b.w, b.h);
                self.dirty.insert(member.id.clone());
            }
        }
    }
}

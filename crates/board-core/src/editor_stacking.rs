//! The free stack, editor side (`stacking-order`, design D4): one `Arrange` input turns the order
//! `stacking::plan` gives into moves of one shape at a time and records them as one history entry.

use board_model::ShapeId;

use super::{Editor, Gesture};
use crate::delta::MenuTarget;
use crate::geometry::Pt;
use crate::history::{Entry, Op};
use crate::input::StackCommand;
use crate::stacking::{StackCommands, available, free_start, plan};

impl Editor {
    /// Which of the four commands would change the order for the current selection (design D6):
    /// a query of the context menu when it opens, never a field of the delta.
    pub fn stack_commands(&self) -> StackCommands {
        available(&self.doc, &self.selection)
    }

    /// One command of the free stack: one step when the order changes, nothing otherwise (no
    /// entry, so the redo stack is kept). Ignored while a gesture runs or a text is open. The
    /// selection is kept and no parent changes: a free element contains nothing and every
    /// container is an unFIX element below it.
    pub(super) fn arrange(&mut self, command: StackCommand) {
        if !matches!(self.gesture, Gesture::Idle) || self.editing.is_some() {
            return;
        }
        // A locked element keeps its place in the paint order (change `shape-lock`, design D2).
        let editable: Vec<_> = self
            .selection
            .iter()
            .filter(|id| self.doc.find(id).is_some_and(|s| !s.locked))
            .cloned()
            .collect();
        let Some(order) = plan(&self.doc, &editable, command) else {
            return;
        };
        let start = free_start(&self.doc);
        let ops = self.move_into(start, &order);
        if ops.is_empty() {
            return;
        }
        self.record_step(Entry { ops });
        self.order_dirty = true;
    }

    /// A right click at a screen point (design D5): the shape a click there would hit, and the
    /// unit a click would select unless the selection already holds that shape; the delta then
    /// asks for the menu of the selection. An empty place clears the selection, as a click there
    /// does, and asks for the board menu (change `board-context-menu`, design D1). Ignored during
    /// a gesture and while a text is open.
    pub(super) fn context_press(&mut self, screen: Pt) {
        if !matches!(self.gesture, Gesture::Idle) || self.editing.is_some() {
            return;
        }
        let Some(id) = self.hit(self.screen_to_doc(screen)) else {
            self.text_box = None;
            self.selection.clear();
            self.context_menu = Some(MenuTarget::Board);
            return;
        };
        if !self.selection.contains(&id) {
            self.text_box = None;
            self.selection = self.unit_selection(&id);
        }
        self.context_menu = Some(MenuTarget::Selection);
    }

    /// Moves the shapes of `order` one at a time so that they follow one another from `start`,
    /// and returns one `Reorder` for each move, each valid at the moment it is applied, so that
    /// undo, which applies them in reverse, gives back the exact order.
    pub(super) fn move_into(&mut self, start: usize, order: &[ShapeId]) -> Vec<Op> {
        let mut ops = Vec::new();
        for (k, id) in order.iter().enumerate() {
            let to = start + k;
            let Some(from) = self.doc.shapes.iter().position(|s| &s.id == id) else {
                continue;
            };
            if from == to {
                continue;
            }
            let shape = self.doc.shapes.remove(from);
            self.doc.shapes.insert(to, shape);
            ops.push(Op::Reorder {
                id: id.clone(),
                from,
                to,
            });
        }
        ops
    }
}

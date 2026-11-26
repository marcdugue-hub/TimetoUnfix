//! The application of a command to the editor (change `agent-commands`, design D2 and D3).

use super::Editor;
use crate::commands::{Command, CommandOutcome};

impl Editor {
    /// Applies one command to the current page as one undo step, or changes nothing and says why.
    /// The native entry point of the command language; the page sends `Input::Command`.
    pub fn apply_command(&mut self, command: Command) -> CommandOutcome {
        let _ = command;
        todo!()
    }
}

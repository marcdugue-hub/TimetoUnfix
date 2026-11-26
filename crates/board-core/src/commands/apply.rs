//! The application of a command to the editor (change `agent-commands`, design D2 and D3).

use board_model::{KindId, definition};

use super::Editor;
use crate::commands::{Command, CommandError, CommandOutcome, CreateSpec, ErrorCode, TextFormat};
use crate::ids::issue_id;
use crate::input::Input;

impl Editor {
    /// Applies one command to the current page as one undo step, or changes nothing and says why.
    /// The native entry point of the command language; the page sends `Input::Command`.
    pub fn apply_command(&mut self, command: Command) -> CommandOutcome {
        self.handle(Input::Command {
            command: Box::new(command),
            t: 0.0,
        })
        .command
        .unwrap_or_default()
    }

    /// The arm of `Input::Command`: applies the command and keeps its outcome for the delta.
    pub(super) fn run_command(&mut self, command: Command) {
        let outcome = match command {
            Command::Create(spec) => self.command_create(&spec),
            _ => CommandOutcome::failed(CommandError::new(
                ErrorCode::InvalidCommand,
                "This operation is not available.",
                "",
            )),
        };
        self.command_outcome = Some(outcome);
    }

    fn command_create(&mut self, spec: &CreateSpec) -> CommandOutcome {
        let kind = KindId::new(&spec.kind);
        let Some(def) = definition(&kind) else {
            return CommandOutcome::failed(CommandError::new(
                ErrorCode::UnknownKind,
                &format!("The kind {} does not exist.", spec.kind),
                "/kind",
            ));
        };
        let id = issue_id(&mut self.doc, &kind);
        let mut shape = self.new_shape(&kind, def, id.clone(), 0.0, 0.0);
        if let Some(text) = &spec.label {
            shape.text = stored_text(text, spec.format);
        }
        let index = self.paint_index(def.layer);
        self.doc.shapes.insert(index, shape);
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        CommandOutcome {
            ok: true,
            created: vec![id],
            ..CommandOutcome::default()
        }
    }
}

/// The text a label or a text of a command is stored as (design D8): plain text by default.
fn stored_text(text: &str, _format: Option<TextFormat>) -> Option<String> {
    crate::richtext::from_plain(text).map(|(text, _)| text)
}

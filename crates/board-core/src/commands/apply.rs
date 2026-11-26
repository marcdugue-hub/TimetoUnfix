//! The application of a command to the editor (change `agent-commands`, design D2 to D7).

use board_model::{Definitions, KindId, Shape, ShapeDef, ShapeId, definition};

use super::{Editor, shape_polygon, turned_bounds};
use crate::commands::{
    Candidate, ChildSpec, Command, CommandError, CommandOutcome, ErrorCode, MAX_SIDE, Point,
    TextFormat, creatable,
};
use crate::geometry::{Pt, pt};
use crate::guides;
use crate::ids::issue_id;
use crate::input::Input;
use crate::membership::{is_base, parent_for};
use crate::placement::place;

/// The space between the content of the page and an element created with no place (design D4).
const BESIDE_GAP: f64 = 40.0;

type Res<T> = Result<T, CommandError>;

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
        let result = match command {
            Command::Create(spec) => {
                let (_inside, child) = spec.split();
                self.create_element(&child, "").map(|id| vec![id])
            }
            _ => Err(CommandError::new(
                ErrorCode::InvalidCommand,
                "This operation is not available.",
                "",
            )),
        };
        let outcome = match result {
            Ok(created) => CommandOutcome {
                ok: true,
                created,
                ..CommandOutcome::default()
            },
            Err(error) => CommandOutcome::failed(error),
        };
        self.command_outcome = Some(outcome);
    }

    /// Makes one element at the top level of the page (design D4) and returns its id. `pointer`
    /// is the JSON Pointer of the element in the command.
    fn create_element(&mut self, spec: &ChildSpec, pointer: &str) -> Res<ShapeId> {
        let def = creatable_def(&spec.kind, pointer)?;
        let (w, h) = self.command_size(def, spec, pointer)?;
        let mut corner = match spec.at {
            Some(Point { x, y }) => pt(x, y),
            None => self.beside_content(),
        };
        let id = issue_id(&mut self.doc, &KindId::new(&spec.kind));
        let mut shape = self.new_shape(&KindId::new(&spec.kind), def, id.clone(), 0.0, 0.0);
        (shape.w, shape.h) = (w, h);
        if is_base(&Shape {
            x: corner.x,
            y: corner.y,
            ..shape.clone()
        }) && self.doc.settings.non_overlap
        {
            // The place a click at the centre of the box would give (design D4).
            let centre = pt(corner.x + w / 2.0, corner.y + h / 2.0);
            let at = place(
                centre,
                |c| {
                    vec![shape_polygon(&Shape {
                        x: c.x - w / 2.0,
                        y: c.y - h / 2.0,
                        ..shape.clone()
                    })]
                },
                &self.footprints(),
            );
            corner = pt(at.x - w / 2.0, at.y - h / 2.0);
        }
        (shape.x, shape.y) = (corner.x, corner.y);
        if let Some(text) = &spec.label {
            shape.text = stored_text(text, spec.format);
        }
        let index = self.paint_index(def.layer);
        if def.role.contained {
            shape.parent = parent_for(&self.doc, index, pt(corner.x + w / 2.0, corner.y + h / 2.0));
        }
        self.doc.shapes.insert(index, shape);
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        Ok(id)
    }

    /// The size an element takes: the default size of its kind, or the size the command gives
    /// within the bounds of the kind (design D6).
    fn command_size(&self, def: &ShapeDef, spec: &ChildSpec, pointer: &str) -> Res<(f64, f64)> {
        let Some(size) = spec.size else {
            return Ok(self.default_size_of(def));
        };
        let Some(resize) = def.resize else {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!("A {} has a fixed size: remove size.", def.key),
                &format!("{pointer}/size"),
            ));
        };
        for (value, min, axis) in [(size.w, resize.min_w, "w"), (size.h, resize.min_h, "h")] {
            if !(min..=MAX_SIDE).contains(&value) {
                let mut error = CommandError::new(
                    ErrorCode::OutOfBounds,
                    &format!(
                        "The {} of a {} must be from {min} to {MAX_SIDE}: {value} is out of bounds.",
                        if axis == "w" { "width" } else { "height" },
                        def.key
                    ),
                    &format!("{pointer}/size/{axis}"),
                );
                error.min = Some(min);
                error.max = Some(MAX_SIDE);
                return Err(error);
            }
        }
        Ok((size.w, size.h))
    }

    /// The top-left corner of an element created with no place: right of the content of the page,
    /// aligned on its top, or the origin of an empty page (design D4).
    fn beside_content(&self) -> Pt {
        self.doc
            .shapes
            .iter()
            .map(turned_bounds)
            .reduce(guides::union)
            .map_or(pt(0.0, 0.0), |b| pt(b.max_x + BESIDE_GAP, b.min_y))
    }
}

/// The definition of a kind `create` accepts, or the error that says why it does not.
fn creatable_def(key: &str, pointer: &str) -> Res<&'static ShapeDef> {
    let Some(def) = definition(&KindId::new(key)) else {
        return Err(CommandError::new(
            ErrorCode::UnknownKind,
            &format!("The kind {key} does not exist."),
            &format!("{pointer}/kind"),
        ));
    };
    if !creatable(def) {
        let accepted = accepted_kinds();
        let mut error = CommandError::new(
            ErrorCode::UnsupportedKind,
            &format!(
                "create does not accept the kind {key} in this version; it accepts {}.",
                accepted.join(", ")
            ),
            &format!("{pointer}/kind"),
        );
        error.candidates = accepted
            .into_iter()
            .map(|k| Candidate {
                id: k.clone(),
                path: k,
            })
            .collect();
        return Err(error);
    }
    Ok(def)
}

/// The keys of the kinds `create` accepts, in the order of the table.
fn accepted_kinds() -> Vec<String> {
    Definitions::all()
        .kinds
        .iter()
        .filter(|d| creatable(d))
        .map(|d| d.key.to_owned())
        .collect()
}

/// The text a label or a text of a command is stored as (design D8): plain text by default.
fn stored_text(text: &str, _format: Option<TextFormat>) -> Option<String> {
    crate::richtext::from_plain(text).map(|(text, _)| text)
}

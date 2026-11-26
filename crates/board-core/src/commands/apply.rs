//! The application of a command to the editor (change `agent-commands`, design D2 to D7).

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Definitions, Document, KindId, Shape, ShapeDef, ShapeId, definition};

use super::{Editor, shape_polygon, turned_bounds};
use crate::commands::target::resolve;
use crate::commands::{
    Candidate, ChildSpec, Command, CommandError, CommandOutcome, ErrorCode, MAX_SIDE, Point,
    TextFormat, creatable,
};
use crate::geometry::{Pt, pt};
use crate::guides;
use crate::history::{Entry, Op};
use crate::ids::issue_id;
use crate::input::Input;
use crate::membership::{closure, is_base, parent_for};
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
    /// A command is refused while a gesture runs or a text is open (design D2). A failed command
    /// gives the document back exactly as it was, the counter of ids included (design D3).
    pub(super) fn run_command(&mut self, command: Command) {
        if !matches!(self.gesture, super::Gesture::Idle) || self.editing.is_some() {
            self.command_outcome = Some(CommandOutcome::failed(CommandError::new(
                ErrorCode::Busy,
                "The board is busy: a gesture runs or a text is open. Close it and send the command again.",
                "",
            )));
            return;
        }
        let before = self.doc.clone();
        let dirty = self.dirty.clone();
        let order_dirty = self.order_dirty;
        let result = match command {
            Command::Create(spec) => {
                let (_inside, child) = spec.split();
                let mut created = Vec::new();
                self.create_tree(&child, "", &mut created).map(|()| created)
            }
            Command::Set {
                target,
                label,
                format,
                ..
            } => self.command_set(&target, label.as_deref(), format),
            Command::Delete { target } => self.command_delete(&target),
            _ => Err(CommandError::new(
                ErrorCode::InvalidCommand,
                "This operation is not available.",
                "",
            )),
        };
        let outcome = match result {
            Ok(_) => self.record_command(&before),
            Err(error) => {
                self.doc = before;
                self.dirty = dirty;
                self.order_dirty = order_dirty;
                CommandOutcome::failed(error)
            }
        };
        self.command_outcome = Some(outcome);
    }

    /// Records the step of a command that succeeded (design D3): the whole shape list of the current
    /// page before and after, and the groups when they changed. A command that changed nothing
    /// records nothing and keeps the redo stack. The outcome lists what was created, changed and
    /// deleted, in paint order.
    fn record_command(&mut self, before: &Document) -> CommandOutcome {
        let old: BTreeMap<&ShapeId, &Shape> = before.shapes.iter().map(|s| (&s.id, s)).collect();
        let new: BTreeSet<&ShapeId> = self.doc.shapes.iter().map(|s| &s.id).collect();
        let created: Vec<ShapeId> = self
            .doc
            .shapes
            .iter()
            .filter(|s| !old.contains_key(&s.id))
            .map(|s| s.id.clone())
            .collect();
        let changed: Vec<ShapeId> = self
            .doc
            .shapes
            .iter()
            .filter(|s| old.get(&s.id).is_some_and(|b| **b != **s))
            .map(|s| s.id.clone())
            .collect();
        let deleted: Vec<ShapeId> = before
            .shapes
            .iter()
            .filter(|s| !new.contains(&s.id))
            .map(|s| s.id.clone())
            .collect();
        let shapes_changed = before.shapes != self.doc.shapes;
        let groups_changed = before.groups != self.doc.groups;
        if shapes_changed || groups_changed {
            let mut ops = vec![Op::PageShapes {
                before: before.shapes.clone(),
                after: self.doc.shapes.clone(),
            }];
            if groups_changed {
                ops.push(Op::Groups {
                    before: before.groups.clone(),
                    after: self.doc.groups.clone(),
                });
            }
            self.history.record(Entry { ops });
            self.dirty
                .extend(before.shapes.iter().map(|s| s.id.clone()));
            self.dirty
                .extend(self.doc.shapes.iter().map(|s| s.id.clone()));
            self.order_dirty = true;
        }
        let gone: BTreeSet<&ShapeId> = deleted.iter().collect();
        self.selection.retain(|id| !gone.contains(id));
        CommandOutcome {
            ok: true,
            created,
            changed,
            deleted,
            error: None,
        }
    }

    /// `set` (design D7).
    fn command_set(
        &mut self,
        target: &str,
        label: Option<&str>,
        format: Option<TextFormat>,
    ) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        if let (Some(text), Some(shape)) = (label, self.doc.find_mut(&id)) {
            shape.text = stored_text(text, format);
        }
        Ok(Vec::new())
    }

    /// `delete` (design D7): the target, everything it holds at every depth and the connectors
    /// attached to them, the groups normalised, as the Delete key does.
    fn command_delete(&mut self, target: &str) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        let mut doomed = closure(&self.doc, &BTreeSet::from([id]));
        doomed.extend(super::connectors_edit::attached_to(&self.doc, &doomed));
        self.doc.shapes.retain(|s| !doomed.contains(&s.id));
        crate::groups::normalize(&mut self.doc);
        Ok(Vec::new())
    }

    /// Makes an element and its children, depth first, parents first in `created`.
    fn create_tree(
        &mut self,
        spec: &ChildSpec,
        pointer: &str,
        created: &mut Vec<ShapeId>,
    ) -> Res<()> {
        let id = self.create_element(spec, pointer)?;
        created.push(id);
        for (i, child) in spec.children.iter().enumerate() {
            self.create_tree(child, &format!("{pointer}/children/{i}"), created)?;
        }
        Ok(())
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
        let near = near_kinds(key);
        let mut error = CommandError::new(
            ErrorCode::UnknownKind,
            &format!(
                "The kind {key} does not exist; did you mean {}? The kinds query lists them all.",
                near.join(", ")
            ),
            &format!("{pointer}/kind"),
        );
        error.candidates = kind_candidates(near);
        return Err(error);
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
        error.candidates = kind_candidates(accepted);
        return Err(error);
    }
    Ok(def)
}

/// Kinds as candidates of an error: the key is both the id and the path.
fn kind_candidates(keys: Vec<String>) -> Vec<Candidate> {
    keys.into_iter()
        .map(|k| Candidate {
            id: k.clone(),
            path: k,
        })
        .collect()
}

/// The lowercase words of a camelCase key: `crewPlatfrom` gives `crew` and `platfrom`.
fn words(key: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for c in key.chars() {
        if c.is_uppercase() || out.is_empty() {
            out.push(String::new());
        }
        if let Some(last) = out.last_mut() {
            last.extend(c.to_lowercase());
        }
    }
    out.retain(|w| !w.is_empty());
    out
}

/// The accepted kinds an unknown key may have meant (design D6): those sharing a word with it or
/// its first four letters, or every accepted kind when none does.
fn near_kinds(key: &str) -> Vec<String> {
    let wanted = words(key);
    let lower = key.to_lowercase();
    let prefix: String = lower.chars().take(4).collect();
    let near: Vec<String> = accepted_kinds()
        .into_iter()
        .filter(|k| {
            let theirs = words(k);
            wanted.iter().any(|w| w.len() > 2 && theirs.contains(w))
                || (prefix.chars().count() == 4 && k.to_lowercase().starts_with(&prefix))
        })
        .collect();
    if near.is_empty() {
        accepted_kinds()
    } else {
        near
    }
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

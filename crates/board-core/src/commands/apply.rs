//! The application of a command to the editor (change `agent-commands`, design D2 to D7).

use std::collections::{BTreeMap, BTreeSet};

use board_model::{
    Anchor, Definitions, Document, End, KindId, Shape, ShapeDef, ShapeId, definition,
};

use super::{Editor, shape_polygon, turned_bounds};
use crate::commands::place::free_centre;
use crate::commands::target::{candidate, path, resolve, resolve_page};
use crate::commands::{
    ArrangeTo, Candidate, ChildSpec, ColorValue, Command, CommandError, CommandOutcome, EndRef,
    ErrorCode, FontSize, Layout, LayoutKind, MAX_SIDE, MemberSpec, Members, Offset, Picture, Point,
    Size, SlotRef, TextFormat, creatable,
};
use crate::geometry::TranslateClamp;
use crate::geometry::{Pt, pt};
use crate::guides;
use crate::history::{Entry, Op};
use crate::ids::issue_id_in;
use crate::input::{ConnectorStyleChange, Input, StackCommand, StyleChange, TextHeight};
use crate::membership::{
    carried_by, closure, contains, descendants_of, effective_layer, is_base, parent_for,
};
use crate::placement::{fit_longer_side, place};

/// Where `in` puts a created element: inside a container, its member, or inside an area (a
/// frame, or a container for a kind that is never contained), its parent left to the rules
/// (change `agent-commands-board`, design D4).
#[derive(Debug, Clone, PartialEq, Eq)]
enum Within {
    Container(ShapeId),
    Area(ShapeId),
}

/// The most items of one `createMany`, and the default gap of its layout (design D7).
const MAX_ITEMS: usize = 200;
const DEFAULT_GAP: f64 = 20.0;

/// The inset of the first free place inside an area, its grid and the space kept around an
/// element (design D4).
const AREA_INSET: f64 = 20.0;
const AREA_STEP: f64 = 4.0;
const AREA_SPACE: f64 = 4.0;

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
        // A switch changes no document and is no step (design D11).
        if let Command::SwitchPage { page } = &command {
            self.command_outcome = Some(match resolve_page(&self.doc, page, "/page") {
                Ok(id) => {
                    self.switch_page(&id);
                    CommandOutcome {
                        ok: true,
                        page: Some(id),
                        ..CommandOutcome::default()
                    }
                }
                Err(error) => CommandOutcome::failed(error),
            });
            return;
        }
        if let Command::SetDocument {
            title,
            author,
            description,
            format,
            language,
            frame_ratio,
            colors,
            text_sizes,
        } = &command
        {
            let set = DocumentMembers {
                title: title.as_deref(),
                author: author.as_deref(),
                description: description.as_deref(),
                format: *format,
                language: language.as_deref(),
                frame_ratio: *frame_ratio,
                colors: colors.as_deref(),
                text_sizes: text_sizes.as_ref(),
            };
            self.command_outcome = Some(match self.command_set_document(&set) {
                Ok(ops) => {
                    self.history.record(Entry { ops });
                    CommandOutcome {
                        ok: true,
                        ..CommandOutcome::default()
                    }
                }
                Err(error) => CommandOutcome::failed(error),
            });
            return;
        }
        if let Some(outcome) = self.run_page_command(&command) {
            self.command_outcome = Some(outcome);
            return;
        }
        let before = self.doc.clone();
        let dirty = self.dirty.clone();
        let order_dirty = self.order_dirty;
        // The group a `group` command made and the page a page command acted on (design D1).
        let mut group: Option<String> = None;
        let page: Option<String> = None;
        let result = match command {
            Command::Create(spec) => {
                let (inside, child) = spec.split();
                let mut created = Vec::new();
                self.command_area(inside.as_deref(), "/in", &child.kind)
                    .and_then(|within| self.create_tree(&child, "", within.as_ref(), &mut created))
                    .map(|()| created)
            }
            set @ Command::Set { .. } => self.command_set(set),
            Command::Delete { target } => self.command_delete(&target),
            Command::Resize { target, size } => self.command_resize(&target, size),
            Command::Move {
                target,
                to,
                by,
                inside,
            } => self.command_move(&target, to, by, inside.as_deref()),
            Command::CreateMany {
                items,
                layout,
                inside,
                next_to,
                at,
            } => {
                self.command_create_many(&items, layout, inside.as_deref(), next_to.as_deref(), at)
            }
            Command::Group { targets } => self.command_group(&targets).map(|id| {
                group = Some(id);
                Vec::new()
            }),
            Command::Ungroup { target } => self.command_ungroup(&target),
            Command::Arrange { target, to } => self.command_arrange(&target, to),
            // Handled before the clone (switch and page commands, design D11).
            Command::CreatePage { .. }
            | Command::DuplicatePage { .. }
            | Command::DeletePage { .. }
            | Command::SwitchPage { .. }
            | Command::SetPage { .. } => Ok(Vec::new()),
            Command::SetPresentation { order, transition } => {
                self.command_set_presentation(order.as_deref(), transition)
            }
            // Handled before the clone (design D13).
            Command::SetDocument { .. } => Ok(Vec::new()),
        };
        let outcome = match result {
            Ok(_) => {
                // The derived size of the legend belongs to the step (spec `legend`).
                self.settle_legend();
                let mut outcome = self.record_command(&before);
                outcome.group = group;
                outcome.page = page;
                outcome
            }
            Err(error) => {
                self.doc = before;
                self.dirty = dirty;
                self.order_dirty = order_dirty;
                CommandOutcome::failed(error)
            }
        };
        self.command_outcome = Some(outcome);
    }

    /// The page commands that change the list of pages (change `agent-commands-board`, design
    /// D11): every member checked before any change, so a failure changes nothing; the bodies of
    /// the page operations applied, and their operations recorded as one step that belongs to no
    /// page. `None` for any other command.
    fn run_page_command(&mut self, command: &Command) -> Option<CommandOutcome> {
        // The page current before the command, which its undo makes current again while it still
        // exists (spec `undo-redo`, "Undo of a page created by a command").
        let previous = self.current_page_id();
        let result = match command {
            Command::CreatePage { name, background } => {
                self.command_create_page(name.as_deref(), background.as_ref())
            }
            Command::DuplicatePage { page, name } => {
                self.command_duplicate_page(page, name.as_deref())
            }
            Command::DeletePage { page } => self.command_delete_page(page),
            Command::SetPage {
                page,
                name,
                index,
                background,
            } => self.command_set_page(
                page.as_deref(),
                name.as_deref(),
                *index,
                background.as_ref(),
            ),
            _ => return None,
        };
        Some(match result {
            Ok((ops, outcome)) => {
                if self.page_index(&previous.0).is_some() {
                    self.history.record_on(Entry { ops }, previous);
                } else {
                    self.history.record_unpaged(Entry { ops });
                }
                outcome
            }
            Err(error) => CommandOutcome::failed(error),
        })
    }

    /// `createPage` (design D11): the page appended and current, then its background.
    fn command_create_page(
        &mut self,
        name: Option<&str>,
        background: Option<&Option<ColorValue>>,
    ) -> Res<(Vec<Op>, CommandOutcome)> {
        let color = background
            .map(|value| self.color_of(value.as_ref(), "/background"))
            .transpose()?;
        let mut ops = vec![self.create_page_body(name)];
        let index = self.doc.current_page;
        if let Some((hex, slot)) = color
            && let Some(op) = self.page_background_body(index, hex.as_deref(), slot)
        {
            ops.push(op);
        }
        Ok((ops, self.page_outcome()))
    }

    /// `duplicatePage` (design D11): the copy after the page, named `name` or by the template of
    /// the language of the document, current.
    fn command_duplicate_page(
        &mut self,
        page: &str,
        name: Option<&str>,
    ) -> Res<(Vec<Op>, CommandOutcome)> {
        let id = resolve_page(&self.doc, page, "/page")?;
        let index = self.page_index(&id).expect("a resolved page");
        let wanted = name.map_or_else(
            || {
                crate::commands::names::page_copy_name(
                    &self.doc.pages[index].name,
                    self.doc.language.as_deref(),
                )
            },
            str::to_owned,
        );
        let ops = self.duplicate_page_body(index, Some(&wanted));
        let mut outcome = self.page_outcome();
        outcome.created = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        Ok((ops, outcome))
    }

    /// `deletePage` (design D11): the page and its shapes; the last page is `lastPage`.
    fn command_delete_page(&mut self, page: &str) -> Res<(Vec<Op>, CommandOutcome)> {
        let id = resolve_page(&self.doc, page, "/page")?;
        if self.doc.pages.len() < 2 {
            return Err(CommandError::new(
                ErrorCode::LastPage,
                &format!("{page} is the only page of the document: a document keeps one page."),
                "/page",
            ));
        }
        let index = self.page_index(&id).expect("a resolved page");
        let deleted: Vec<ShapeId> = self
            .page_content(index)
            .shapes
            .iter()
            .map(|s| s.id.clone())
            .collect();
        let ops = vec![self.delete_page_body(index)];
        let mut outcome = CommandOutcome {
            ok: true,
            deleted,
            page: Some(id),
            ..CommandOutcome::default()
        };
        outcome.changed.clear();
        Ok((ops, outcome))
    }

    /// `setPage` (design D11 and D12): the page named, the current one by default, renamed,
    /// moved and given its background in that order, every member checked first.
    fn command_set_page(
        &mut self,
        page: Option<&str>,
        name: Option<&str>,
        index: Option<usize>,
        background: Option<&Option<ColorValue>>,
    ) -> Res<(Vec<Op>, CommandOutcome)> {
        let id = match page {
            Some(reference) => resolve_page(&self.doc, reference, "/page")?,
            None => self.current_page_id().0,
        };
        let color = background
            .map(|value| self.color_of(value.as_ref(), "/background"))
            .transpose()?;
        let mut ops = Vec::new();
        if let Some(name) = name {
            let at = self.page_index(&id).expect("a resolved page");
            ops.extend(self.rename_page_body(at, name));
        }
        if let Some(to) = index {
            let at = self.page_index(&id).expect("a resolved page");
            ops.extend(self.reorder_page_body(at, to));
        }
        if let Some((hex, slot)) = color {
            let at = self.page_index(&id).expect("a resolved page");
            ops.extend(self.page_background_body(at, hex.as_deref(), slot));
        }
        Ok((
            ops,
            CommandOutcome {
                ok: true,
                page: Some(id),
                ..CommandOutcome::default()
            },
        ))
    }

    /// The outcome of a page command that made a page current: that page.
    fn page_outcome(&self) -> CommandOutcome {
        CommandOutcome {
            ok: true,
            page: Some(self.current_page_id().0),
            ..CommandOutcome::default()
        }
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
        let mut ops = Vec::new();
        if shapes_changed {
            ops.extend(shape_steps(&before.shapes, &self.doc.shapes));
        }
        if groups_changed {
            ops.push(Op::Groups {
                before: before.groups.clone(),
                after: self.doc.groups.clone(),
            });
        }
        // What a command changes beyond the current page (design D14): the presentation and the
        // properties and settings of the document, each one operation of the same entry.
        if before.presentation != self.doc.presentation {
            ops.push(Op::Slides {
                before: before.presentation.clone(),
                after: self.doc.presentation.clone(),
            });
        }
        let (settings_before, settings_after) = (
            crate::history::DocumentSettings::of(before),
            crate::history::DocumentSettings::of(&self.doc),
        );
        if settings_before != settings_after {
            ops.push(Op::DocumentSettings {
                before: Box::new(settings_before),
                after: Box::new(settings_after),
            });
        }
        if !ops.is_empty() {
            self.history.record(Entry { ops });
            self.dirty
                .extend(before.shapes.iter().map(|s| s.id.clone()));
            self.dirty
                .extend(self.doc.shapes.iter().map(|s| s.id.clone()));
            self.order_dirty = true;
        }
        let gone: BTreeSet<&ShapeId> = deleted.iter().collect();
        self.selection.retain(|id| !gone.contains(id));
        // A text the command set on a kind whose text grows its shape waits for the page to
        // measure it, inside the step of the command (design D15).
        let origin = FitOrigin::Command {
            recorded: self.history.recorded(),
            travels: self.history.travels(),
        };
        let written: Vec<(ShapeId, String)> = self
            .doc
            .shapes
            .iter()
            .filter(|s| grows(s) && s.text.as_ref().is_some_and(|t| !t.is_empty()))
            .filter(|s| old.get(&s.id).is_none_or(|b| b.text != s.text))
            .map(|s| (s.id.clone(), s.text.clone().unwrap_or_default()))
            .collect();
        for (id, text) in written {
            self.pending_fit.insert(
                id,
                PendingFit {
                    origin,
                    text,
                    listed: false,
                },
            );
        }
        CommandOutcome {
            ok: true,
            created,
            changed,
            deleted,
            page: None,
            group: None,
            error: None,
        }
    }

    /// Every text of the document whose kind grows its shape waits for the page after an open
    /// (design D15): the file may come from a program with no layout.
    pub(super) fn fit_after_open(&mut self) {
        let shapes: Vec<(ShapeId, String)> = self
            .doc
            .all_shapes()
            .filter(|s| grows(s) && s.text.as_ref().is_some_and(|t| !t.is_empty()))
            .map(|s| (s.id.clone(), s.text.clone().unwrap_or_default()))
            .collect();
        for (id, text) in shapes {
            self.pending_fit.insert(
                id,
                PendingFit {
                    origin: FitOrigin::Open,
                    text,
                    listed: false,
                },
            );
        }
    }

    /// The shapes of the current page a delta lists for the page to measure, once each.
    pub(super) fn take_fit(&mut self) -> Vec<ShapeId> {
        let mut out = Vec::new();
        for s in &self.doc.shapes {
            if let Some(pending) = self.pending_fit.get_mut(&s.id)
                && !pending.listed
                && Some(&pending.text) == s.text.as_ref()
            {
                pending.listed = true;
                out.push(s.id.clone());
            }
        }
        out
    }

    /// The heights the page measured (design D15): each listed shape whose text is still the one it
    /// was listed for rises to at least its height, never lower; after a command the growth joins
    /// its step, after an open it is no step. Anything else is ignored.
    pub(super) fn text_fitted(&mut self, heights: &[TextHeight]) {
        for height in heights {
            let Some(pending) = self.pending_fit.remove(&height.id) else {
                continue;
            };
            let Some(before) = self.doc.find(&height.id).cloned() else {
                continue;
            };
            if before.text.clone().unwrap_or_default() != pending.text
                || !height.min_height.is_finite()
                || height.min_height <= before.h
            {
                continue;
            }
            let mut after = before.clone();
            after.h = height.min_height;
            match pending.origin {
                FitOrigin::Open => {}
                FitOrigin::Command { recorded, travels } => {
                    if self.history.recorded() != recorded || self.history.travels() != travels {
                        continue;
                    }
                    self.history.amend_last(Op::PageShape {
                        page: self.current_page_id(),
                        before,
                        after: after.clone(),
                    });
                }
            }
            if let Some(slot) = self.doc.find_mut(&height.id) {
                *slot = after;
            }
            self.dirty.insert(height.id.clone());
        }
    }

    /// `set` (design D7): each member given changes the target by the rule of its toolbar; a member
    /// the kind does not have, or a value out of its bounds, fails the whole command.
    fn command_set(&mut self, set: Command) -> Res<Vec<ShapeId>> {
        let Command::Set {
            target,
            label,
            text,
            format,
            kind,
            fill,
            text_color,
            icon_fill,
            font_size,
            lead,
            face,
            number,
            stroke,
            no_fill,
            stroke_width,
            dash,
            radius,
            start_head,
            end_head,
            route,
            fit,
        } = set
        else {
            return Ok(Vec::new());
        };
        let id = resolve(&self.doc, &target, "/target")?;
        let shape = self.doc.find(&id).cloned().expect("a resolved id");
        let def = definition(&shape.kind).ok_or_else(|| {
            CommandError::new(
                ErrorCode::InvalidValue,
                &format!("{target} has a kind this version does not know."),
                "/target",
            )
        })?;
        if label.is_some() && text.is_some() {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                "label and text are the same field: give one of them.",
                "/text",
            ));
        }
        if let Some(value) = label.as_ref().or(text.as_ref())
            && def.frame.is_some()
        {
            let name = super::frames_edit::frame_name(value);
            if name.is_empty() {
                return Err(CommandError::new(
                    ErrorCode::InvalidValue,
                    "The name of a frame cannot be empty.",
                    if label.is_some() { "/label" } else { "/text" },
                ));
            }
            if let Some(slot) = self.doc.find_mut(&id) {
                slot.name = Some(name);
            }
        } else if let Some(value) = label.as_ref().or(text.as_ref()) {
            if def.text.is_none() {
                return Err(lacks(
                    def,
                    if label.is_some() { "label" } else { "text" },
                    "",
                ));
            }
            if let Some(slot) = self.doc.find_mut(&id) {
                slot.text = stored_text(value, format);
            }
        }
        if let Some(wanted) = kind {
            self.set_kind(&id, def, &wanted)?;
        }
        if let Some(value) = fill {
            if def.style.fill_source == board_model::FillSource::Kind {
                return Err(lacks(def, "fill", ""));
            }
            let (hex, slot) = self.fill_value(def, value.as_ref(), "/fill")?;
            let _ = self.fill_of(&id, hex, slot);
        }
        if let Some(value) = text_color {
            if def.text.is_none() {
                return Err(lacks(def, "textColor", ""));
            }
            let (hex, slot) = self.color_of(value.as_ref(), "/textColor")?;
            let _ = self.text_color_of(&id, hex, slot);
        }
        if let Some(value) = icon_fill {
            if def.icon.is_none() {
                return Err(lacks(def, "iconFill", ""));
            }
            let (hex, slot) = self.color_of(value.as_ref(), "/iconFill")?;
            let _ = self.icon_fill_of(&id, hex, slot);
        }
        if let Some(size) = font_size {
            if def.text.is_none() {
                return Err(lacks(def, "fontSize", ""));
            }
            let size = match size {
                FontSize::Size(value) => Some(font_size_value(value)?),
                FontSize::Auto(_) => None,
            };
            let _ = self.text_size_of(&id, size, 0.0);
        }
        if lead.is_some() || face.is_some() {
            if def.avatar.is_none() {
                return Err(lacks(def, if lead.is_some() { "lead" } else { "face" }, ""));
            }
            if let Some(face) = &face {
                check_face(face, "/face")?;
            }
            let _ = self.change_avatar_of(&id, |a| {
                if let Some(lead) = lead {
                    a.lead = lead;
                }
                if let Some(face) = face {
                    a.face = face;
                }
            });
        }
        if let Some(value) = number {
            if !def.numbered {
                return Err(lacks(def, "number", ""));
            }
            let n = badge_number(value, "/number")?;
            let _ = self.badge_number_of(&id, n);
        }
        if let Some(fit) = fit {
            if !def.text.is_some_and(|t| t.auto_font.is_some()) {
                return Err(lacks(def, "fit", ""));
            }
            if let Some(slot) = self.doc.find_mut(&id) {
                slot.text_fit = fit;
            }
        }
        let style = StyleMembers {
            stroke,
            no_fill,
            stroke_width,
            dash,
            radius,
        };
        let line = LineMembers {
            start_head,
            end_head,
            route,
        };
        if def.primitive == board_model::Primitive::Connector {
            for (change, slot) in self.connector_changes(def, &style, &line, "")? {
                let _ = self.connector_style_of(&id, &change, slot);
            }
        } else {
            line.refuse(def, "")?;
            for (change, slot) in self.style_changes(def, &style, "")? {
                self.shape_style_of(&id, &change, slot);
            }
        }
        Ok(Vec::new())
    }

    /// A change of kind by `set` (design D7): another kind of the same family and figure, not a
    /// legacy one, keeping id, box, parent and members, by the rule of the type toolbars.
    fn set_kind(&mut self, id: &ShapeId, def: &ShapeDef, wanted: &str) -> Res<()> {
        let Some(target) = definition(&KindId::new(wanted)) else {
            let near = near_kinds(wanted);
            let mut error = CommandError::new(
                ErrorCode::UnknownKind,
                &format!(
                    "The kind {wanted} does not exist; did you mean {}?",
                    near.join(", ")
                ),
                "/kind",
            );
            error.candidates = kind_candidates(near);
            return Err(error);
        };
        let figure = |d: &ShapeDef| std::mem::discriminant(&d.primitive);
        let compatible = |d: &ShapeDef| {
            d.family == def.family && figure(d) == figure(def) && !d.legacy && !d.numbered
        };
        if target.key == def.key {
            return Ok(());
        }
        if !compatible(target) {
            let same: Vec<String> = Definitions::all()
                .kinds
                .iter()
                .filter(|d| compatible(d))
                .map(|d| d.key.to_owned())
                .collect();
            let mut error = CommandError::new(
                ErrorCode::IncompatibleKind,
                &format!(
                    "A {} cannot become a {wanted}: its kind changes only to a kind of the same family and figure ({}).",
                    def.key,
                    same.join(", ")
                ),
                "/kind",
            );
            error.candidates = kind_candidates(same);
            return Err(error);
        }
        let _ = self.change_kind_of(id, def.family, true, KindId::new(wanted));
        Ok(())
    }

    /// The hex and the slot of a colour of a command: a hex `#rrggbb`, a filled slot of the
    /// document colours, or none (design D6 and D7).
    fn color_of(
        &self,
        value: Option<&ColorValue>,
        pointer: &str,
    ) -> Res<(Option<String>, Option<u8>)> {
        match value {
            None => Ok((None, None)),
            Some(ColorValue::Hex(hex)) => board_model::normalized_hex(hex)
                .map(|hex| (Some(hex), None))
                .ok_or_else(|| {
                    CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!("{hex} is not a colour: give #rrggbb, {{\"slot\": n}} or null."),
                        pointer,
                    )
                }),
            Some(ColorValue::Slot(SlotRef { slot })) => {
                match crate::document_colors::chosen_hex(&self.doc, *slot) {
                    Some(hex) if (1..=board_model::DOCUMENT_COLOR_SLOTS).contains(slot) => {
                        Ok((Some(hex), Some(*slot)))
                    }
                    _ => Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!(
                            "Slot {slot} of the document colours is empty or does not exist: name a filled slot from 1 to {}.",
                            board_model::DOCUMENT_COLOR_SLOTS
                        ),
                        &format!("{pointer}/slot"),
                    )),
                }
            }
        }
    }

    /// The hex and the slot of a fill (change `agent-commands-board`, design D3): a colour, or on
    /// a kind with a palette (the Post-it) a colour name of it; a name elsewhere is refused.
    fn fill_value(
        &self,
        def: &ShapeDef,
        value: Option<&ColorValue>,
        pointer: &str,
    ) -> Res<(Option<String>, Option<u8>)> {
        let Some(ColorValue::Hex(word)) = value else {
            return self.color_of(value, pointer);
        };
        if board_model::normalized_hex(word).is_some() {
            return self.color_of(value, pointer);
        }
        let palette = crate::commands::palette::palette_of(def);
        if let Some((_, hex)) = palette.iter().find(|(name, _)| name == word) {
            return Ok((hex.map(str::to_owned), None));
        }
        let message = if palette.is_empty() {
            format!(
                "{word} is not a colour, and a {} has no palette: give #rrggbb, {{\"slot\": n}} or null.",
                def.key
            )
        } else {
            format!(
                "{word} is not a colour of the palette of a {}: give one of {}, #rrggbb, {{\"slot\": n}} or null.",
                def.key,
                crate::commands::palette::names()
            )
        };
        Err(CommandError::new(
            ErrorCode::InvalidValue,
            &message,
            pointer,
        ))
    }

    /// `move` (design D7): `to` (a top-left corner, relative to the container `in` names when it
    /// is given), `by` (an offset), or `in` alone (a place in that container, as a created element
    /// takes). The target moves as one drag moves it.
    fn command_move(
        &mut self,
        target: &str,
        to: Option<Point>,
        by: Option<Offset>,
        inside: Option<&str>,
    ) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        if by.is_some() && (to.is_some() || inside.is_some()) {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                "by is an offset: give it alone, or give to and in instead.",
                "/by",
            ));
        }
        let shape = self.doc.find(&id).cloned().expect("a resolved id");
        let container = self.command_container(inside, "/in")?;
        let offset = match (to, by, &container) {
            (_, Some(Offset { dx, dy }), _) => pt(dx, dy),
            (Some(Point { x, y }), None, None) => pt(x - shape.x, y - shape.y),
            (at, None, Some(c)) => {
                if *c == id || descendants_of(&self.doc, &id).any(|d| &d.id == c) {
                    return Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        "An element cannot move into itself or into an element it holds.",
                        "/in",
                    ));
                }
                let index = self.doc.shapes.iter().position(|s| s.id == id).unwrap_or(0);
                let moving: Vec<ShapeId> = carried_by(&self.doc, &BTreeSet::from([id.clone()]))
                    .into_iter()
                    .collect();
                let corner = self.corner_in(&shape, c, at, index, "", &moving)?;
                pt(corner.x - shape.x, corner.y - shape.y)
            }
            (None, None, None) => {
                return Err(CommandError::new(
                    ErrorCode::InvalidValue,
                    "move needs to, by or in.",
                    "",
                ));
            }
        };
        // A place in a container is taken as a created element takes it; a move by an offset or to
        // a point stops at the contact of another Base as a drag does.
        self.translate_target(&id, offset, container.is_none());
        Ok(Vec::new())
    }

    /// Moves `id` by `offset` as a drag of it alone does (design D7): what it carries moves with
    /// it, the Crews and Forums it leaves stay, a Base stops at contact while the non-overlap rule
    /// is on (`clamp`), and the parents are computed again as at a drop. No magnet, no guides.
    fn translate_target(&mut self, id: &ShapeId, offset: Pt, clamp: bool) {
        let selection = std::mem::replace(&mut self.selection, vec![id.clone()]);
        let mut t = self.start_translating(pt(0.0, 0.0));
        self.selection = selection;
        let next = if clamp && self.doc.settings.non_overlap {
            TranslateClamp::new(self.clamp_parts(&t.moving)).clamp(pt(0.0, 0.0), offset)
        } else {
            offset
        };
        t.accepted = next;
        self.apply_offset(&t);
        self.settle_connectors();
        self.reparent_after_move(&t);
    }

    /// `resize` (design D7): the size within the bounds of the kind and of its members, applied by
    /// the rule of a drag of the bottom-right handle; a size the rules stop is reported in the box,
    /// not as an error.
    fn command_resize(&mut self, target: &str, size: Size) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        let shape = self.doc.find(&id).cloned().expect("a resolved id");
        let def = definition(&shape.kind);
        if def.and_then(|d| d.resize).is_none() || def.is_some_and(|d| d.layout.is_some()) {
            return Err(CommandError::new(
                ErrorCode::NotResizable,
                &format!("A {} cannot be resized: its size is fixed.", shape.kind.0),
                "/target",
            ));
        }
        let (min_w, min_h) = self.resize_minimum(&shape);
        for (value, min, axis) in [(size.w, min_w, "w"), (size.h, min_h, "h")] {
            if !(min..=MAX_SIDE).contains(&value) {
                let mut error = CommandError::new(
                    ErrorCode::OutOfBounds,
                    &format!(
                        "The {} of {target} must be from {min} to {MAX_SIDE}: {value} is out of bounds.",
                        if axis == "w" { "width" } else { "height" }
                    ),
                    &format!("/size/{axis}"),
                );
                error.min = Some(min);
                error.max = Some(MAX_SIDE);
                return Err(error);
            }
        }
        self.resize_to(&id, size.w, size.h);
        Ok(Vec::new())
    }

    /// `delete` (design D7): the target, everything it holds at every depth and the connectors
    /// attached to them, the groups normalised, as the Delete key does.
    fn command_delete(&mut self, target: &str) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        let doomed = closure(&self.doc, &BTreeSet::from([id]));
        // The step is the one of the whole command: the entry of the Delete key is not recorded.
        let _ = self.delete_shapes(doomed);
        Ok(Vec::new())
    }

    /// The container a reference names, or none for no reference; an element that contains
    /// nothing is `notAContainer` (design D5).
    fn command_container(&self, reference: Option<&str>, pointer: &str) -> Res<Option<ShapeId>> {
        let Some(reference) = reference else {
            return Ok(None);
        };
        let id = resolve(&self.doc, reference, pointer)?;
        let shape = self
            .doc
            .find(&id)
            .expect("a resolved id is in the document");
        if !contains(shape) {
            let mut error = CommandError::new(
                ErrorCode::NotAContainer,
                &format!(
                    "{reference} is a {}, which contains nothing; name a Base, a Turf, a Crew or a Forum.",
                    kind_name(shape)
                ),
                pointer,
            );
            error.candidates = vec![candidate(&self.doc, shape)];
            return Err(error);
        }
        Ok(Some(id))
    }

    /// `createMany` (change `agent-commands-board`, design D7): the items sized, laid out in a row,
    /// a column or a grid, the block placed in an area or a container, next to an element, at a
    /// point or at the default place, and each item created at its place as a child with `at`.
    fn command_create_many(
        &mut self,
        items: &[ChildSpec],
        layout: Option<Layout>,
        inside: Option<&str>,
        next_to: Option<&str>,
        at: Option<Point>,
    ) -> Res<Vec<ShapeId>> {
        let n = items.len();
        if !(1..=MAX_ITEMS).contains(&n) {
            let mut error = CommandError::new(
                ErrorCode::OutOfBounds,
                &format!("createMany makes 1 to {MAX_ITEMS} items: {n} is out of bounds."),
                "/items",
            );
            error.min = Some(1.0);
            error.max = Some(MAX_ITEMS as f64);
            return Err(error);
        }
        if inside.is_some() && next_to.is_some() {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                "in and nextTo place the block twice: give one of them.",
                "/nextTo",
            ));
        }
        let layout = layout.unwrap_or(Layout {
            kind: LayoutKind::Grid,
            gap: None,
            columns: None,
        });
        let gap = layout.gap.unwrap_or(DEFAULT_GAP);
        bounded(gap, (0.0, 1000.0), "/layout/gap", "gap")?;
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        let columns = match layout.columns {
            Some(c) => {
                bounded(
                    f64::from(c),
                    (1.0, MAX_ITEMS as f64),
                    "/layout/columns",
                    "number of columns",
                )?;
                c as usize
            }
            None => (n as f64).sqrt().ceil() as usize,
        };
        let mut sizes = Vec::with_capacity(n);
        for (k, item) in items.iter().enumerate() {
            let pointer = format!("/items/{k}");
            let def = creatable_def(&item.kind, &pointer)?;
            let (w, mut h) = self.command_size(def, item, &pointer)?;
            if def.frame.is_some() {
                h = w / self.frame_ratio();
            }
            sizes.push((w, h));
        }
        let (cell_w, cell_h) = sizes
            .iter()
            .fold((0.0_f64, 0.0_f64), |(a, b), (w, h)| (a.max(*w), b.max(*h)));
        let mut offsets = Vec::with_capacity(n);
        let mut run = 0.0;
        for (k, (w, h)) in sizes.iter().enumerate() {
            offsets.push(match layout.kind {
                LayoutKind::Row => {
                    let o = pt(run, 0.0);
                    run += w + gap;
                    o
                }
                LayoutKind::Column => {
                    let o = pt(0.0, run);
                    run += h + gap;
                    o
                }
                LayoutKind::Grid => pt(
                    (k % columns) as f64 * (cell_w + gap),
                    (k / columns) as f64 * (cell_h + gap),
                ),
            });
        }
        // The top-left corner of the block, relative to the area or container for `in`.
        let origin = match (inside, next_to, at) {
            (Some(_), _, Some(Point { x, y })) | (None, None, Some(Point { x, y })) => pt(x, y),
            (Some(_), _, None) => pt(gap, gap),
            (None, Some(reference), _) => {
                let id = resolve(&self.doc, reference, "/nextTo")?;
                let b = turned_bounds(self.doc.find(&id).expect("a resolved id"));
                pt(b.max_x + gap, b.min_y)
            }
            (None, None, None) => self.beside_content(),
        };
        for (k, item) in items.iter().enumerate() {
            let pointer = format!("/items/{k}");
            let within = self.command_area(inside, "/in", &item.kind)?;
            let mut child = item.clone();
            child.at = Some(Point {
                x: origin.x + offsets[k].x,
                y: origin.y + offsets[k].y,
            });
            let mut created = Vec::new();
            self.create_tree(&child, &pointer, within.as_ref(), &mut created)
                .map_err(|mut error| {
                    if error.code == ErrorCode::NotInside
                        && error.pointer == format!("{pointer}/at")
                    {
                        error.pointer = pointer.clone();
                    }
                    error
                })?;
        }
        Ok(Vec::new())
    }

    /// `setDocument` (design D13): every member checked first, so a failure changes nothing; then
    /// the properties and settings, the colours merged into the six slots by the body of the
    /// Apply of the dialog, the text sizes merged likewise. Returns the operations of the step.
    fn command_set_document(&mut self, set: &DocumentMembers) -> Res<Vec<Op>> {
        if let Some(language) = set.language
            && !matches!(language, "en" | "fr")
        {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!("{language} is not a language of the document: give en or fr."),
                "/language",
            ));
        }
        let colors = match set.colors {
            Some(list) => Some(self.merged_colors(list)?),
            None => None,
        };
        let sizes = match set.text_sizes {
            Some(map) => Some(merged_sizes(self.doc.settings.text_sizes, map)?),
            None => None,
        };
        let before = crate::history::DocumentSettings::of(&self.doc);
        let cleaned = |value: &str| Some(value.trim().to_owned()).filter(|v| !v.is_empty());
        if let Some(title) = set.title {
            self.doc.meta.title = cleaned(title);
        }
        if let Some(author) = set.author {
            self.doc.meta.author = cleaned(author);
        }
        if let Some(description) = set.description {
            self.doc.description = stored_text(description, set.format);
        }
        if let Some(language) = set.language {
            self.doc.language = Some(language.to_owned());
        }
        if let Some(ratio) = set.frame_ratio {
            self.doc.settings.frame_ratio = ratio;
        }
        let mut ops = Vec::new();
        if let Some(colors) = colors {
            ops.extend(self.document_color_ops(&colors));
        }
        if let Some(sizes) = sizes {
            ops.extend(self.text_sizes_ops(sizes, &[]));
        }
        let after = crate::history::DocumentSettings::of(&self.doc);
        if before != after {
            ops.push(Op::DocumentSettings {
                before: Box::new(before),
                after: Box::new(after),
            });
        }
        Ok(ops)
    }

    /// The six slots once the colours of a `setDocument` are merged in (design D13): a hex fills
    /// its slot (its name given, or the one it had), `null` empties it.
    fn merged_colors(
        &self,
        list: &[crate::commands::DocumentColorSpec],
    ) -> Res<Vec<board_model::DocumentColor>> {
        let mut colors = self.doc.document_colors.clone();
        let mut seen = Vec::new();
        for (k, spec) in list.iter().enumerate() {
            let pointer = format!("/colors/{k}");
            if !(1..=board_model::DOCUMENT_COLOR_SLOTS).contains(&spec.slot)
                || seen.contains(&spec.slot)
            {
                return Err(CommandError::new(
                    ErrorCode::InvalidValue,
                    &format!(
                        "Slot {} is not a slot from 1 to {}, or is given twice.",
                        spec.slot,
                        board_model::DOCUMENT_COLOR_SLOTS
                    ),
                    &format!("{pointer}/slot"),
                ));
            }
            seen.push(spec.slot);
            let former = colors.iter().find(|c| c.slot == spec.slot).cloned();
            colors.retain(|c| c.slot != spec.slot);
            if let Some(hex) = &spec.hex {
                let Some(hex) = board_model::normalized_hex(hex) else {
                    return Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!("{hex} is not a colour: give #rrggbb, or null to empty the slot."),
                        &format!("{pointer}/hex"),
                    ));
                };
                colors.push(board_model::DocumentColor {
                    slot: spec.slot,
                    hex,
                    name: spec.name.clone().or(former.and_then(|c| c.name)),
                });
            }
        }
        colors.sort_by_key(|c| c.slot);
        Ok(colors)
    }

    /// `setPresentation` (design D8): the frames of `order` first, in that order, the other slides
    /// after them in their former order; then the transition.
    fn command_set_presentation(
        &mut self,
        order: Option<&[String]>,
        transition: Option<board_model::Transition>,
    ) -> Res<Vec<ShapeId>> {
        if let Some(order) = order {
            let mut first: Vec<ShapeId> = Vec::new();
            for (k, reference) in order.iter().enumerate() {
                let pointer = format!("/order/{k}");
                let id = match self.doc.all_shapes().find(|s| s.id.0 == *reference) {
                    Some(s) => s.id.clone(),
                    None => resolve(&self.doc, reference, &pointer)?,
                };
                let frame = self
                    .doc
                    .all_shapes()
                    .find(|s| s.id == id)
                    .and_then(|s| definition(&s.kind))
                    .is_some_and(|d| d.frame.is_some());
                if !frame {
                    return Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!(
                            "{reference} is not a frame: the presentation orders frames only."
                        ),
                        &pointer,
                    ));
                }
                if first.contains(&id) {
                    return Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!("{reference} is already in the order: name each frame once."),
                        &pointer,
                    ));
                }
                first.push(id);
            }
            let rest: Vec<ShapeId> = self
                .doc
                .presentation
                .iter()
                .filter(|id| !first.contains(id))
                .cloned()
                .collect();
            first.extend(rest);
            self.doc.presentation = first;
        }
        if let Some(transition) = transition {
            self.doc.settings.transition = transition;
        }
        Ok(Vec::new())
    }

    /// `group` (change `agent-commands-board`, design D10): the outermost units of the targets
    /// become one group, as Group does on a selection of them; fewer than two units is refused.
    fn command_group(&mut self, targets: &[String]) -> Res<String> {
        let mut units = Vec::new();
        for (k, target) in targets.iter().enumerate() {
            let id = resolve(&self.doc, target, &format!("/targets/{k}"))?;
            let unit = crate::groups::unit_of_outermost(&self.doc, &id);
            if !units.contains(&unit) {
                units.push(unit);
            }
        }
        if units.len() < 2 {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                "group needs at least two elements that are not already in one group.",
                "/targets",
            ));
        }
        Ok(self.group_of(units).0)
    }

    /// `ungroup` (design D10): the outermost group of the target loses one level, as Ungroup.
    fn command_ungroup(&mut self, target: &str) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        let Some(group) = crate::groups::outermost(&self.doc, &id) else {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!("{target} belongs to no group: there is nothing to ungroup."),
                "/target",
            ));
        };
        self.ungroup_of(&[group]);
        Ok(Vec::new())
    }

    /// `arrange` (design D10): a free element moved in the free stack as the stacking commands
    /// move a selection of it alone; an element that is not free is `notFree`.
    fn command_arrange(&mut self, target: &str, to: ArrangeTo) -> Res<Vec<ShapeId>> {
        let id = resolve(&self.doc, target, "/target")?;
        let start = crate::stacking::free_start(&self.doc);
        let index = self.doc.shapes.iter().position(|s| s.id == id).unwrap_or(0);
        if index < start {
            let shape = self.doc.find(&id).expect("a resolved id");
            let mut error = CommandError::new(
                ErrorCode::NotFree,
                &format!(
                    "{target} is a {}, whose place in the paint order the rules give: only a free element (a Post-it, a free text, a shape, a connector, an image, a card) is arranged.",
                    kind_name(shape)
                ),
                "/target",
            );
            error.candidates = vec![candidate(&self.doc, shape)];
            return Err(error);
        }
        let command = match to {
            ArrangeTo::Front => StackCommand::BringToFront,
            ArrangeTo::Back => StackCommand::SendToBack,
            ArrangeTo::Forward => StackCommand::BringForward,
            ArrangeTo::Backward => StackCommand::SendBackward,
        };
        if let Some(order) = crate::stacking::plan(&self.doc, &[id], command) {
            let _ = self.move_into(start, &order);
        }
        Ok(Vec::new())
    }

    /// Where `in` puts a created element of `kind` (change `agent-commands-board`, design D4): a
    /// frame is an area; a container is an area for a kind that is never contained (the Post-it)
    /// and a container otherwise; anything else is `notAContainer`.
    fn command_area(
        &self,
        reference: Option<&str>,
        pointer: &str,
        kind: &str,
    ) -> Res<Option<Within>> {
        let Some(reference) = reference else {
            return Ok(None);
        };
        let id = resolve(&self.doc, reference, pointer)?;
        let shape = self.doc.find(&id).expect("a resolved id");
        let def = definition(&shape.kind);
        let created = definition(&KindId::new(kind));
        if def.is_some_and(|d| d.frame.is_some()) {
            return Ok(Some(Within::Area(id)));
        }
        if contains(shape) && created.is_some_and(|d| !d.role.contained) {
            return Ok(Some(Within::Area(id)));
        }
        Ok(self
            .command_container(Some(reference), pointer)?
            .map(Within::Container))
    }

    /// The frame of the current page that comes last in the presentation (design D8).
    fn last_frame(&self) -> Option<&Shape> {
        self.doc
            .presentation
            .iter()
            .rev()
            .find_map(|id| self.doc.find(id))
            .filter(|s| definition(&s.kind).is_some_and(|d| d.frame.is_some()))
    }

    /// The top-left corner of an element inside an area (design D4): `at` relative to the
    /// top-left corner of the area, its centre inside it; or the first place, row by row from the
    /// top inset by 20, on a grid of 4, whose box grown by 4 overlaps no element of the same
    /// family whose centre lies in the area; or the top-left corner inset by 20.
    fn corner_in_area(
        &self,
        shape: &Shape,
        area: &ShapeId,
        at: Option<Point>,
        pointer: &str,
    ) -> Res<Pt> {
        let a = self.doc.find(area).expect("a resolved area");
        let (w, h) = (shape.w, shape.h);
        let holds = |x: f64, y: f64| x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
        if let Some(Point { x, y }) = at {
            let corner = pt(a.x + x, a.y + y);
            if !holds(corner.x + w / 2.0, corner.y + h / 2.0) {
                return Err(CommandError::new(
                    ErrorCode::NotInside,
                    &format!(
                        "at puts the element outside {}: give a point relative to its top-left corner, inside it ({} by {}).",
                        path(&self.doc, a),
                        a.w,
                        a.h
                    ),
                    &format!("{pointer}/at"),
                ));
            }
            return Ok(corner);
        }
        let family = definition(&shape.kind).map(|d| d.family);
        let obstacles: Vec<(f64, f64, f64, f64)> = self
            .doc
            .shapes
            .iter()
            .filter(|s| {
                s.id != a.id
                    && definition(&s.kind).map(|d| d.family) == family
                    && holds(s.x + s.w / 2.0, s.y + s.h / 2.0)
            })
            .map(|s| (s.x, s.y, s.w, s.h))
            .collect();
        let start = pt(a.x + AREA_INSET, a.y + AREA_INSET);
        let mut y = start.y;
        while y + h <= a.y + a.h - AREA_INSET {
            let mut x = start.x;
            while x + w <= a.x + a.w - AREA_INSET {
                let grown = (
                    x - AREA_SPACE,
                    y - AREA_SPACE,
                    w + 2.0 * AREA_SPACE,
                    h + 2.0 * AREA_SPACE,
                );
                if !obstacles.iter().any(|o| {
                    grown.0 < o.0 + o.2
                        && o.0 < grown.0 + grown.2
                        && grown.1 < o.1 + o.3
                        && o.1 < grown.1 + grown.3
                }) {
                    return Ok(pt(x, y));
                }
                x += AREA_STEP;
            }
            y += AREA_STEP;
        }
        Ok(start)
    }

    /// Makes an element and its children, depth first, parents first in `created`.
    fn create_tree(
        &mut self,
        spec: &ChildSpec,
        pointer: &str,
        within: Option<&Within>,
        created: &mut Vec<ShapeId>,
    ) -> Res<()> {
        let id = self.create_element(spec, pointer, within)?;
        created.push(id.clone());
        let parent = Within::Container(id.clone());
        for (i, child) in spec.children.iter().enumerate() {
            self.create_tree(
                child,
                &format!("{pointer}/children/{i}"),
                Some(&parent),
                created,
            )?;
        }
        // The members come after the children, inside the element (design D4).
        let listed = matches!(spec.members, Some(Members::List(_)));
        for (i, member) in members_of(spec.members.as_ref(), pointer)?
            .iter()
            .enumerate()
        {
            let at = if listed {
                format!("{pointer}/members/{i}")
            } else {
                format!("{pointer}/members")
            };
            self.create_tree(member, &at, Some(&parent), created)?;
        }
        Ok(())
    }

    /// Makes one element (design D4), at the top level or inside `container`, and returns its id.
    /// `pointer` is the JSON Pointer of the element in the command.
    fn create_element(
        &mut self,
        spec: &ChildSpec,
        pointer: &str,
        within: Option<&Within>,
    ) -> Res<ShapeId> {
        let def = creatable_def(&spec.kind, pointer)?;
        if def.primitive == board_model::Primitive::Connector {
            return self.create_connector_element(def, spec, pointer, within.is_some());
        }
        let container = match within {
            Some(Within::Container(c)) => Some(c),
            _ => None,
        };
        let kind = KindId::new(&spec.kind);
        self.check_unique(def, pointer)?;
        check_fields(def, spec, pointer)?;
        let (mut w, mut h) = self.command_size(def, spec, pointer)?;
        // A frame is a slide: never inside anything, its height given by the ratio (design D8).
        if def.frame.is_some() {
            if within.is_some() {
                return Err(CommandError::new(
                    ErrorCode::InvalidValue,
                    "A frame is never inside an element: remove in.",
                    if pointer.is_empty() { "/in" } else { pointer },
                ));
            }
            h = w / self.frame_ratio();
        }
        // A Base made inside a container, or asked as one, is a Base marker (B4,
        // `docs/business_needs/unfix/17-regles-implicites.md`).
        if let Some(marker) = def.marker
            && (container.is_some() || spec.marker == Some(true))
        {
            (w, h) = (marker.size, marker.size);
        }
        // A kind whose size is automatic takes the size of its rows (the legend).
        if let Some(layout) = def.layout {
            (w, h) = (
                layout.width,
                layout.height(crate::legend::rows(&self.doc).len()),
            );
        }
        // A kind that shows a picture takes the fitted size of its picture (design D12).
        let asset = match def.image {
            Some(image) => {
                let picture = self.command_picture(spec, pointer)?;
                let (pw, ph) = fit_longer_side(picture.w, picture.h, image.max_side);
                (w, h) = (pw, ph * (1.0 + image.strip));
                Some(picture.asset.clone())
            }
            None => None,
        };
        let id = issue_id_in(&mut self.doc, self.author_seed.as_deref(), &kind);
        let mut shape = self.new_shape(&kind, def, id.clone(), 0.0, 0.0);
        (shape.w, shape.h) = (w, h);
        shape.asset = asset;
        if let Some(text) = spec.label.as_ref().or(spec.text.as_ref()) {
            if def.frame.is_some() {
                let name = super::frames_edit::frame_name(text);
                if !name.is_empty() {
                    shape.name = Some(name);
                }
            } else {
                shape.text = stored_text(text, spec.format);
            }
        }
        if let Some(avatar) = shape.avatar.as_mut() {
            if let Some(lead) = spec.lead {
                avatar.lead = lead;
            }
            if let Some(face) = &spec.face {
                avatar.face.clone_from(face);
            }
        }
        if let Some(number) = spec.number {
            shape.number = Some(badge_number(number, &format!("{pointer}/number"))?);
        }
        if let Some(fit) = spec.fit {
            if !def.text.is_some_and(|t| t.auto_font.is_some()) {
                return Err(lacks(def, "fit", pointer));
            }
            // A text box keeps its box, as a free text drawn by a drag (design D2).
            shape.text_fit = fit;
        }
        if let Some(value) = &spec.fill {
            if def.style.fill_source == board_model::FillSource::Kind {
                return Err(lacks(def, "fill", pointer));
            }
            let (hex, slot) = self.fill_value(def, Some(value), &format!("{pointer}/fill"))?;
            shape.fill = hex;
            crate::document_colors::ColorField::Fill.set_reference(&mut shape, slot);
        }
        let index = self.paint_index(effective_layer(&shape));
        let corner = match within {
            Some(Within::Container(container)) => {
                self.corner_in(&shape, container, spec.at, index, pointer, &[])?
            }
            Some(Within::Area(area)) => self.corner_in_area(&shape, area, spec.at, pointer)?,
            None => match (def.frame, spec.at, self.last_frame()) {
                (Some(_), None, Some(last)) => pt(last.x + last.w + BESIDE_GAP, last.y),
                _ => self.corner_top_level(&shape, spec.at),
            },
        };
        (shape.x, shape.y) = (corner.x, corner.y);
        if def.role.contained {
            shape.parent = parent_for(&self.doc, index, pt(corner.x + w / 2.0, corner.y + h / 2.0));
        }
        let style = StyleMembers {
            stroke: spec.stroke.clone().map(Some),
            no_fill: spec.no_fill,
            stroke_width: spec.stroke_width,
            dash: spec.dash,
            radius: spec.radius,
        };
        let changes = self.style_changes(def, &style, pointer)?;
        self.doc.shapes.insert(index, shape);
        self.dirty.insert(id.clone());
        self.order_dirty = true;
        for (change, slot) in changes {
            self.shape_style_of(&id, &change, slot);
        }
        Ok(id)
    }

    /// A connector made by `create` (change `agent-commands-board`, design D6): its ends resolved
    /// on the current page, attached at the anchors given or facing each other, built as the
    /// connection gesture builds it, then its label and its style.
    fn create_connector_element(
        &mut self,
        def: &ShapeDef,
        spec: &ChildSpec,
        pointer: &str,
        inside: bool,
    ) -> Res<ShapeId> {
        let misplaced = [
            ("in", inside),
            ("at", spec.at.is_some()),
            ("size", spec.size.is_some()),
            ("children", !spec.children.is_empty()),
            ("members", spec.members.is_some()),
        ];
        if let Some((member, _)) = misplaced.iter().find(|(_, given)| *given) {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!(
                    "A connector lies between its ends: remove {member} and give from and to."
                ),
                &format!("{pointer}/{member}"),
            ));
        }
        check_fields(def, spec, pointer)?;
        let from = self.end_of(spec.from.as_ref(), spec.from_anchor, pointer, "from")?;
        let to = self.end_of(spec.to.as_ref(), spec.to_anchor, pointer, "to")?;
        let (from, to) = self.facing(from, to);
        let style = StyleMembers {
            stroke: spec.stroke.clone().map(Some),
            no_fill: spec.no_fill,
            stroke_width: spec.stroke_width,
            dash: spec.dash,
            radius: spec.radius,
        };
        let line = LineMembers {
            start_head: spec.start_head,
            end_head: spec.end_head,
            route: spec.route,
        };
        let changes = self.connector_changes(def, &style, &line, pointer)?;
        if spec.fill.is_some() {
            return Err(lacks(def, "fill", pointer));
        }
        let id = self.insert_connector(from, to);
        if let Some(text) = spec.label.as_ref().or(spec.text.as_ref())
            && let Some(slot) = self.doc.find_mut(&id)
        {
            slot.text = stored_text(text, spec.format);
        }
        for (change, slot) in changes {
            let _ = self.connector_style_of(&id, &change, slot);
        }
        self.settle_connectors();
        Ok(id)
    }

    /// One end of a connector made by a command: a connectable element of the current page, or a
    /// point; `anchor` only on an attached end. Its anchor is chosen by `facing` when not given.
    fn end_of(
        &self,
        end: Option<&EndRef>,
        anchor: Option<Anchor>,
        pointer: &str,
        member: &str,
    ) -> Res<End> {
        let at = format!("{pointer}/{member}");
        match end {
            None => Err(CommandError::new(
                ErrorCode::InvalidValue,
                &format!("A connector needs {member}: an element or a point."),
                &at,
            )),
            Some(EndRef::Point(Point { x, y })) => {
                if anchor.is_some() {
                    return Err(CommandError::new(
                        ErrorCode::InvalidValue,
                        &format!("{member} is a point: its anchor means nothing; remove it."),
                        &format!("{pointer}/{member}Anchor"),
                    ));
                }
                Ok(End {
                    x: *x,
                    y: *y,
                    shape: None,
                    anchor: None,
                })
            }
            Some(EndRef::Reference(reference)) => {
                let id = resolve(&self.doc, reference, &at)?;
                let shape = self.doc.find(&id).expect("a resolved id");
                if !super::connect::attachable(shape) {
                    let mut error = CommandError::new(
                        ErrorCode::NotConnectable,
                        &format!(
                            "{reference} is a {} that no connector may join: name another element, or give a point.",
                            kind_name(shape)
                        ),
                        &at,
                    );
                    error.candidates = vec![candidate(&self.doc, shape)];
                    return Err(error);
                }
                Ok(End {
                    x: 0.0,
                    y: 0.0,
                    shape: Some(id),
                    anchor,
                })
            }
        }
    }

    /// The ends with their anchors (design D6): the anchors given, otherwise for two attached ends
    /// the pair whose points are nearest (ties in the order top, right, bottom, left of the start,
    /// then of the end), for one attached end its anchor nearest to the other end. The point of
    /// an attached end is the point of its anchor.
    fn facing(&self, mut from: End, mut to: End) -> (End, End) {
        let candidates = |end: &End| -> Vec<(Anchor, Pt)> {
            let Some(shape) = end.shape.as_ref().and_then(|id| self.doc.find(id)) else {
                return vec![];
            };
            let (primitive, b) = (
                super::connect::primitive_of(shape),
                super::connect::box_of(shape),
            );
            let anchors: Vec<Anchor> = match end.anchor {
                Some(a) => vec![a],
                None => crate::connectors::ANCHORS.to_vec(),
            };
            anchors
                .into_iter()
                .map(|a| (a, crate::connectors::anchor_point(primitive, &b, a)))
                .collect()
        };
        let free = |end: &End| vec![(None, pt(end.x, end.y))];
        let starts: Vec<EndPoint> = if from.shape.is_some() {
            candidates(&from)
                .into_iter()
                .map(|(a, p)| (Some(a), p))
                .collect()
        } else {
            free(&from)
        };
        let ends: Vec<EndPoint> = if to.shape.is_some() {
            candidates(&to)
                .into_iter()
                .map(|(a, p)| (Some(a), p))
                .collect()
        } else {
            free(&to)
        };
        let mut best: Option<(f64, EndPoint, EndPoint)> = None;
        for s in &starts {
            for e in &ends {
                let d = libm::hypot(s.1.x - e.1.x, s.1.y - e.1.y);
                if best.as_ref().is_none_or(|(b, _, _)| d < *b) {
                    best = Some((d, *s, *e));
                }
            }
        }
        if let Some((_, s, e)) = best {
            if from.shape.is_some() {
                (from.anchor, from.x, from.y) = (s.0, s.1.x, s.1.y);
            }
            if to.shape.is_some() {
                (to.anchor, to.x, to.y) = (e.0, e.1.x, e.1.y);
            }
        }
        (from, to)
    }

    /// The choices of the connector style bar that the members of a command make (design D5):
    /// stroke, dash, the heads and the route; the style members of a free shape are refused.
    fn connector_changes(
        &self,
        def: &ShapeDef,
        style: &StyleMembers,
        line: &LineMembers,
        pointer: &str,
    ) -> Res<Vec<(ConnectorStyleChange, Option<u8>)>> {
        for (member, given) in [
            ("noFill", style.no_fill.is_some()),
            ("strokeWidth", style.stroke_width.is_some()),
            ("radius", style.radius.is_some()),
        ] {
            if given {
                return Err(lacks(def, member, pointer));
            }
        }
        let mut out = Vec::new();
        if let Some(value) = &style.stroke {
            let (hex, slot) = self.color_of(value.as_ref(), &format!("{pointer}/stroke"))?;
            out.push((ConnectorStyleChange::Stroke(hex), slot));
        }
        if let Some(dash) = style.dash {
            out.push((ConnectorStyleChange::Dash(dash), None));
        }
        if let Some(head) = line.start_head {
            out.push((ConnectorStyleChange::StartHead(head), None));
        }
        if let Some(head) = line.end_head {
            out.push((ConnectorStyleChange::EndHead(head), None));
        }
        if let Some(route) = line.route {
            out.push((ConnectorStyleChange::Route(route), None));
        }
        Ok(out)
    }

    /// The choices of the shape style bar that the style members of a command make (change
    /// `agent-commands-board`, design D5), each checked: a member the kind does not take is
    /// `invalidValue`, a width or a radius out of its bounds `outOfBounds`.
    fn style_changes(
        &self,
        def: &ShapeDef,
        style: &StyleMembers,
        pointer: &str,
    ) -> Res<Vec<(StyleChange, Option<u8>)>> {
        let mut out = Vec::new();
        let free = def.draw;
        let need = |member: &str| -> Res<board_model::DrawSpec> {
            free.ok_or_else(|| lacks(def, member, pointer))
        };
        if let Some(value) = &style.stroke {
            need("stroke")?;
            let (hex, slot) = self.color_of(value.as_ref(), &format!("{pointer}/stroke"))?;
            out.push((StyleChange::Stroke(hex), slot));
        }
        if let Some(on) = style.no_fill {
            need("noFill")?;
            out.push((StyleChange::NoFill(on), None));
        }
        if let Some(width) = style.stroke_width {
            need("strokeWidth")?;
            bounded(
                width,
                STROKE_WIDTH,
                &format!("{pointer}/strokeWidth"),
                "stroke width",
            )?;
            out.push((StyleChange::Width(width), None));
        }
        if let Some(dash) = style.dash {
            need("dash")?;
            out.push((StyleChange::Dash(dash), None));
        }
        if let Some(radius) = style.radius {
            if !need("radius")?.corner_radius {
                return Err(lacks(def, "radius", pointer));
            }
            bounded(
                radius,
                RADIUS,
                &format!("{pointer}/radius"),
                "corner radius",
            )?;
            out.push((StyleChange::Radius(radius), None));
        }
        Ok(out)
    }

    /// A second element of a `unique` kind (the legend) is refused with the id of the first.
    fn check_unique(&self, def: &ShapeDef, pointer: &str) -> Res<()> {
        if !def.unique {
            return Ok(());
        }
        let Some(existing) = self.doc.shapes.iter().find(|s| s.kind.as_str() == def.key) else {
            return Ok(());
        };
        let mut error = CommandError::new(
            ErrorCode::Unique,
            &format!(
                "The document already holds its {}, {}: a document holds one.",
                def.key, existing.id.0
            ),
            &format!("{pointer}/kind"),
        );
        error.candidates = vec![candidate(&self.doc, existing)];
        Err(error)
    }

    /// The picture of a kind that shows one: given, and held by the session (design D12).
    fn command_picture<'a>(&self, spec: &'a ChildSpec, pointer: &str) -> Res<&'a Picture> {
        let missing = |message: &str| {
            Err(CommandError::new(
                ErrorCode::MissingPicture,
                message,
                &format!("{pointer}/picture"),
            ))
        };
        let Some(picture) = &spec.picture else {
            return missing(&format!(
                "A {} needs its picture: give picture (an asset of the session and its size), or card through the page.",
                spec.kind
            ));
        };
        if self.asset(&picture.asset).is_none() {
            return missing(&format!(
                "The session holds no asset {}: add the picture first.",
                picture.asset
            ));
        }
        if !(picture.w.is_finite() && picture.h.is_finite() && picture.w > 0.0 && picture.h > 0.0) {
            return Err(CommandError::new(
                ErrorCode::InvalidValue,
                "The size of a picture is two positive numbers.",
                &format!("{pointer}/picture"),
            ));
        }
        Ok(picture)
    }

    /// The top-left corner of an element at the top level (design D4): `at`, or beside the content
    /// of the page; a Base then takes the place a click at the centre of its box would give while
    /// the non-overlap rule is on.
    fn corner_top_level(&self, shape: &Shape, at: Option<Point>) -> Pt {
        let (w, h) = (shape.w, shape.h);
        let corner = match at {
            Some(Point { x, y }) => pt(x, y),
            None => self.beside_content(),
        };
        let placed = Shape {
            x: corner.x,
            y: corner.y,
            ..shape.clone()
        };
        if !is_base(&placed) || !self.doc.settings.non_overlap {
            return corner;
        }
        let centre = pt(corner.x + w / 2.0, corner.y + h / 2.0);
        let at = place(
            centre,
            |c| {
                vec![shape_polygon(&Shape {
                    x: c.x - w / 2.0,
                    y: c.y - h / 2.0,
                    ..placed.clone()
                })]
            },
            &self.footprints(),
        );
        pt(at.x - w / 2.0, at.y - h / 2.0)
    }

    /// The top-left corner of an element inside `container` (design D4): `at` relative to the
    /// container, which must then hold the element, or the first free place of its family.
    fn corner_in(
        &self,
        shape: &Shape,
        container: &ShapeId,
        at: Option<Point>,
        index: usize,
        pointer: &str,
        skip: &[ShapeId],
    ) -> Res<Pt> {
        let c = self.doc.find(container).expect("a resolved container");
        let (w, h) = (shape.w, shape.h);
        let Some(Point { x, y }) = at else {
            let family = definition(&shape.kind).map(|d| d.family);
            let centre = free_centre(&self.doc, c, family, (w, h), index, skip);
            return Ok(pt(centre.x - w / 2.0, centre.y - h / 2.0));
        };
        let corner = pt(c.x + x, c.y + y);
        let parent = parent_for(&self.doc, index, pt(corner.x + w / 2.0, corner.y + h / 2.0));
        let inside = parent.as_ref().is_some_and(|p| {
            p == container || descendants_of(&self.doc, container).any(|d| &d.id == p)
        });
        if !inside {
            return Err(CommandError::new(
                ErrorCode::NotInside,
                &format!(
                    "at puts the element outside {}: give a point relative to the top-left corner of the container, inside it ({} by {}).",
                    path(&self.doc, c),
                    c.w,
                    c.h
                ),
                &format!("{pointer}/at"),
            ));
        }
        Ok(corner)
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

/// An imposed font size: from 6 to 200 (design D6).
fn font_size_value(value: f64) -> Res<f64> {
    let (min, max) = (
        f64::from(board_model::TEXT_SIZE_MIN),
        f64::from(board_model::TEXT_SIZE_MAX),
    );
    if (min..=max).contains(&value) {
        return Ok(value);
    }
    let mut error = CommandError::new(
        ErrorCode::OutOfBounds,
        &format!("A font size is from {min} to {max}: {value} is out of bounds."),
        "/fontSize",
    );
    error.min = Some(min);
    error.max = Some(max);
    Err(error)
}

/// The style members of a `create` or a `set` (design D5).
struct StyleMembers {
    stroke: Option<Option<ColorValue>>,
    no_fill: Option<bool>,
    stroke_width: Option<f64>,
    dash: Option<board_model::Dash>,
    radius: Option<f64>,
}

/// A candidate point of an end of a connector and its anchor, none for a free end.
type EndPoint = (Option<Anchor>, Pt);

/// The members of a `setDocument` (design D13).
struct DocumentMembers<'a> {
    title: Option<&'a str>,
    author: Option<&'a str>,
    description: Option<&'a str>,
    format: Option<TextFormat>,
    language: Option<&'a str>,
    frame_ratio: Option<board_model::FrameRatio>,
    colors: Option<&'a [crate::commands::DocumentColorSpec]>,
    text_sizes: Option<&'a BTreeMap<String, Option<f64>>>,
}

/// The text sizes once those of a `setDocument` are merged in (design D13): each family given
/// takes its size, from 6 to 200, or none for `null`.
fn merged_sizes(
    mut sizes: board_model::TextSizes,
    map: &BTreeMap<String, Option<f64>>,
) -> Res<board_model::TextSizes> {
    for (family, value) in map {
        let pointer = format!("/textSizes/{family}");
        let size = match value {
            None => None,
            Some(v) => {
                let (min, max) = (
                    f64::from(board_model::TEXT_SIZE_MIN),
                    f64::from(board_model::TEXT_SIZE_MAX),
                );
                bounded(*v, (min, max), &pointer, "text size")?;
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                Some(v.round() as u16)
            }
        };
        let slot = match family.as_str() {
            "avatarName" => &mut sizes.avatar_name,
            "markerName" => &mut sizes.marker_name,
            "baseTitle" => &mut sizes.base_title,
            "crewTitle" => &mut sizes.crew_title,
            "forumTitle" => &mut sizes.forum_title,
            "postIt" => &mut sizes.post_it,
            "freeText" => &mut sizes.free_text,
            _ => {
                return Err(CommandError::new(
                    ErrorCode::InvalidValue,
                    &format!(
                        "{family} is not a text size family: give avatarName, markerName, baseTitle, crewTitle, forumTitle, postIt or freeText."
                    ),
                    &pointer,
                ));
            }
        };
        *slot = size;
    }
    Ok(sizes)
}

/// The members of a connector line (design D5).
struct LineMembers {
    start_head: Option<board_model::Head>,
    end_head: Option<board_model::Head>,
    route: Option<board_model::Route>,
}

impl LineMembers {
    /// The line members on a kind that is not a connector: refused.
    fn refuse(&self, def: &ShapeDef, pointer: &str) -> Res<()> {
        for (member, given) in [
            ("startHead", self.start_head.is_some()),
            ("endHead", self.end_head.is_some()),
            ("route", self.route.is_some()),
        ] {
            if given {
                return Err(lacks(def, member, pointer));
            }
        }
        Ok(())
    }
}

/// The bounds of the width of an outline (design D5).
const STROKE_WIDTH: (f64, f64) = (0.5, 20.0);
/// The bounds of the corner radius of a rectangle (design D5).
const RADIUS: (f64, f64) = (0.0, 32.0);

/// A number within its bounds, or `outOfBounds` with them.
fn bounded(value: f64, (min, max): (f64, f64), pointer: &str, what: &str) -> Res<()> {
    if (min..=max).contains(&value) {
        return Ok(());
    }
    let mut error = CommandError::new(
        ErrorCode::OutOfBounds,
        &format!("A {what} is from {min} to {max}: {value} is out of bounds."),
        pointer,
    );
    error.min = Some(min);
    error.max = Some(max);
    Err(error)
}

/// The largest number of a lifecycle badge (design D6).
const MAX_BADGE: f64 = 999.0;
/// The longest face of an avatar.
const MAX_FACE: usize = 64;

/// The error of a member the kind does not have.
fn lacks(def: &ShapeDef, member: &str, pointer: &str) -> CommandError {
    CommandError::new(
        ErrorCode::InvalidValue,
        &format!("A {} has no {member}: remove it.", def.key),
        &format!("{pointer}/{member}"),
    )
}

/// The members of a `create` that only some kinds have (design D6 and D7): `lead` and `face` on
/// an avatar, `number` on a numbered kind, `marker` on a kind with a marker, `picture` on a kind
/// that shows one; a face is lowercase letters, digits and `-`.
fn check_fields(def: &ShapeDef, spec: &ChildSpec, pointer: &str) -> Res<()> {
    if spec.label.is_some() && spec.text.is_some() {
        return Err(CommandError::new(
            ErrorCode::InvalidValue,
            "label and text are the same field: give one of them.",
            &format!("{pointer}/text"),
        ));
    }
    if def.avatar.is_none() {
        if spec.lead.is_some() {
            return Err(lacks(def, "lead", pointer));
        }
        if spec.face.is_some() {
            return Err(lacks(def, "face", pointer));
        }
    }
    if let Some(face) = &spec.face {
        check_face(face, &format!("{pointer}/face"))?;
    }
    if spec.number.is_some() && !def.numbered {
        return Err(lacks(def, "number", pointer));
    }
    if spec.marker == Some(true) && def.marker.is_none() {
        return Err(lacks(def, "marker", pointer));
    }
    if spec.picture.is_some() && def.image.is_none() {
        return Err(lacks(def, "picture", pointer));
    }
    Ok(())
}

/// A face: non-empty, at most 64 characters of `a-z`, `0-9` and `-`.
fn check_face(face: &str, pointer: &str) -> Res<()> {
    let valid = !face.is_empty()
        && face.len() <= MAX_FACE
        && face
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
    if valid {
        Ok(())
    } else {
        Err(CommandError::new(
            ErrorCode::InvalidValue,
            &format!(
                "The face {face:?} is not a face: lowercase letters, digits and '-', at most {MAX_FACE} characters (for example cowboy-hat-face)."
            ),
            pointer,
        ))
    }
}

/// The number of a lifecycle badge: a whole number from 1 to 999.
fn badge_number(number: f64, pointer: &str) -> Res<u32> {
    if !(1.0..=MAX_BADGE).contains(&number) {
        let mut error = CommandError::new(
            ErrorCode::OutOfBounds,
            &format!("The number of a badge is from 1 to {MAX_BADGE}: {number} is out of bounds."),
            pointer,
        );
        error.min = Some(1.0);
        error.max = Some(MAX_BADGE);
        return Err(error);
    }
    if number.fract() != 0.0 {
        return Err(CommandError::new(
            ErrorCode::InvalidValue,
            &format!("The number of a badge is a whole number: {number} is not."),
            pointer,
        ));
    }
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    Ok(number as u32)
}

/// The most member avatars one element may list (design D6).
const MAX_MEMBERS: u32 = 50;

/// One member avatar as an element to make: the kind `avatar` unless the member names another.
fn member(m: &MemberSpec) -> ChildSpec {
    ChildSpec {
        kind: m.kind.clone().unwrap_or_else(|| "avatar".to_owned()),
        label: m.label.clone(),
        lead: m.lead,
        face: m.face.clone(),
        ..ChildSpec::default()
    }
}

/// The member avatars of an element as elements to make: a number of plain members, or the list.
fn members_of(members: Option<&Members>, pointer: &str) -> Res<Vec<ChildSpec>> {
    let count = match members {
        None => return Ok(Vec::new()),
        Some(Members::Count(n)) => *n,
        Some(Members::List(list)) => u32::try_from(list.len()).unwrap_or(u32::MAX),
    };
    if count > MAX_MEMBERS {
        let mut error = CommandError::new(
            ErrorCode::OutOfBounds,
            &format!("An element holds at most {MAX_MEMBERS} members: {count} is too many."),
            &format!("{pointer}/members"),
        );
        error.min = Some(0.0);
        error.max = Some(f64::from(MAX_MEMBERS));
        return Err(error);
    }
    Ok(match members {
        Some(Members::List(list)) => list.iter().map(member).collect(),
        _ => (0..count).map(|_| member(&MemberSpec::default())).collect(),
    })
}

/// Where a text that waits for the page comes from (design D15).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum FitOrigin {
    /// A command, which recorded the step these counts of the history identify.
    Command { recorded: u64, travels: u64 },
    /// An open: the growth is derived data, no step.
    Open,
}

/// A text that waits for the page to measure it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PendingFit {
    origin: FitOrigin,
    text: String,
    listed: bool,
}

/// True when the text of the kind grows its shape (the Post-it, the free text).
fn grows(shape: &Shape) -> bool {
    definition(&shape.kind)
        .and_then(|d| d.text)
        .is_some_and(|t| t.grow)
}

/// The key of the kind of a shape, as an error names it.
fn kind_name(shape: &Shape) -> String {
    shape.kind.0.clone()
}

/// The text a label or a text of a command is stored as (design D8): plain text by default, one
/// paragraph per line; with the format `markdown`, the reader of a pasted Markdown text, and plain
/// text when it finds no construct. The stored text is canonical.
fn stored_text(text: &str, format: Option<TextFormat>) -> Option<String> {
    if format == Some(TextFormat::Markdown)
        && let Some(rich) = crate::markdown::read_markdown(text)
    {
        return Some(crate::richtext::write(&rich)).filter(|t| !t.is_empty());
    }
    crate::richtext::from_plain(text).map(|(text, _)| text)
}

/// The operations, one per shape, that turn the shapes `before` into the shapes `after` exactly
/// (change `shape-patches`, design D5): a `Delete` for each shape gone, from the highest place of
/// `before` down, so that each place is the one at its removal; a `Modify` for each shape changed;
/// then, walking `after` from its first place on a simulated list of ids, a `Create` for a new
/// shape and a `Reorder` for a shape out of place. Applied backward in reverse order they give back
/// `before`; with shapes of other participants in between, they touch only these.
fn shape_steps(before: &[Shape], after: &[Shape]) -> Vec<Op> {
    let kept: BTreeSet<&ShapeId> = after.iter().map(|s| &s.id).collect();
    let mut ops = Vec::new();
    for (index, shape) in before.iter().enumerate().rev() {
        if !kept.contains(&shape.id) {
            ops.push(Op::Delete {
                shape: shape.clone(),
                index,
            });
        }
    }
    let old: BTreeMap<&ShapeId, &Shape> = before.iter().map(|s| (&s.id, s)).collect();
    for shape in after {
        if let Some(b) = old.get(&shape.id)
            && **b != *shape
        {
            ops.push(Op::Modify {
                before: (*b).clone(),
                after: shape.clone(),
            });
        }
    }
    let mut list: Vec<&ShapeId> = before
        .iter()
        .map(|s| &s.id)
        .filter(|id| kept.contains(id))
        .collect();
    for (to, shape) in after.iter().enumerate() {
        match list.iter().position(|id| **id == shape.id) {
            None => {
                ops.push(Op::Create {
                    shape: shape.clone(),
                    index: to,
                });
                list.insert(to, &shape.id);
            }
            Some(from) if from != to => {
                ops.push(Op::Reorder {
                    id: shape.id.clone(),
                    from,
                    to,
                });
                let id = list.remove(from);
                list.insert(to, id);
            }
            Some(_) => {}
        }
    }
    ops
}

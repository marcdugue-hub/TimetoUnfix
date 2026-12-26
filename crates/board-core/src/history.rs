//! Undo and redo: one entry per completed gesture (design D6 of the spike, D4 of foundations).
//!
//! An entry holds the operations of one gesture in the order they were applied: a shape created,
//! a shape deleted, or a shape changed from a state to another. Undo applies the opposite of
//! each operation in reverse order, redo applies them in order, directly: the non-overlap rule
//! runs in gestures only, never here. Selection, camera, the armed tool and settings are not
//! records, so they can never become steps.

use std::collections::BTreeSet;

use board_model::{
    Document, DocumentColor, Group, GroupId, HiddenTools, Page, PageId, Shape, ShapeId, TextSizes,
};

/// What a remote operation changed, named by key (change `author-undo`, design D1): an own step
/// that changed the same key is overtaken.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub(crate) enum Key {
    Shape(ShapeId),
    Group(GroupId),
    /// A shape or a group of the page changed.
    PageContent(PageId),
    /// The page was deleted.
    PageGone(PageId),
    PageName(PageId),
    PagePlace(PageId),
    PageBackground(PageId),
    /// The tool set of the page changed (change `page-tool-sets`, design D2).
    PageTools(PageId),
    /// The order of the slides changed value.
    Slides,
    /// The document colours, the text sizes, the other settings and the properties of the
    /// document, each when it changed value.
    DocumentColors,
    TextSizes,
    Settings,
    Properties,
}

/// The keys a remote apply changed (design D1).
pub(crate) type Touched = BTreeSet<Key>;

/// One change to the document.
// The two states of a modification are kept by value: an entry is a small list of them, and the
// sizes are close enough that boxing would buy nothing.
#[allow(clippy::large_enum_variant)]
#[derive(Debug, Clone, PartialEq)]
pub enum Op {
    /// A shape was inserted. `index` is its position in the paint order after the insertion.
    Create { shape: Shape, index: usize },
    /// A shape was removed. `index` is the position it had before the removal.
    Delete { shape: Shape, index: usize },
    /// A shape changed from `before` to `after`.
    Modify { before: Shape, after: Shape },
    /// A shape changed its place in the paint order (`from` and `to` are indexes of the document
    /// shapes): a Base that crossed the threshold of its marker moves to the layer of the marker,
    /// and back (spec `base-marker`, design D3). One entry beside the `Modify` of the same shape,
    /// so one undo gives the place back without running a rule.
    Reorder { id: ShapeId, from: usize, to: usize },
    /// The list of groups of the document changed from `before` to `after` (design D8). A group
    /// and the shapes that point to it come and go together: this operation is applied last on
    /// redo and, being last in the entry, first on undo.
    Groups {
        before: Vec<Group>,
        after: Vec<Group>,
    },
    /// A page was inserted at `index` with its content (spec `pages`, design D5): a created page
    /// (empty) or a duplicate (the copy). The page is self-contained, so redo gives back the same
    /// ids. Applied by the editor, which keeps the current page and the views (design D5).
    PageCreate { page: Page, index: usize },
    /// A page was removed from `index`, with the content it held then.
    PageDelete { page: Page, index: usize },
    /// A page changed its name.
    PageRename {
        id: PageId,
        before: String,
        after: String,
    },
    /// A page moved in the list from `from` to `to`.
    PageMove { id: PageId, from: usize, to: usize },
    /// The sequence of the slides of the presentation changed from `before` to `after` (spec
    /// `presentation`, design D2): a document-level list like `Groups`, applied last on redo and
    /// first on undo.
    Slides {
        before: Vec<ShapeId>,
        after: Vec<ShapeId>,
    },
    /// The slots of the document colours changed from `before` to `after` (change
    /// `document-colors`, design D3): a document-level list like `Slides`. An entry that holds it
    /// belongs to no page.
    DocumentColors {
        before: Vec<DocumentColor>,
        after: Vec<DocumentColor>,
    },
    /// The text sizes of the document changed from `before` to `after` (change
    /// `text-size-defaults`, design D3). An entry that holds it belongs to no page.
    TextSizes { before: TextSizes, after: TextSizes },
    /// The properties and the settings of the document a command set (change
    /// `agent-commands-board`, design D13). An entry that holds it belongs to no page.
    DocumentSettings {
        before: Box<DocumentSettings>,
        after: Box<DocumentSettings>,
    },
    /// A shape of the page `page` changed from `before` to `after` (design D3): applied to that
    /// page whether it is current or parked, so that the entry needs no switch of page.
    PageShape {
        page: PageId,
        before: Shape,
        after: Shape,
    },
    /// The background of the page `id` changed from `before` to `after` (change
    /// `page-background`, design D3): applied to that page whether it is current or parked.
    PageBackground {
        id: PageId,
        before: PageBackground,
        after: PageBackground,
    },
    /// The tool set of the page `id` changed from `before` to `after` (change `page-tool-sets`,
    /// design D2): applied to that page whether it is current or parked.
    PageTools {
        id: PageId,
        before: HiddenTools,
        after: HiddenTools,
    },
}

/// The background of a page as an operation holds it: its color, none for the default, and the
/// slot of the document colors it follows.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct PageBackground {
    pub color: Option<String>,
    pub slot: Option<u8>,
}

impl PageBackground {
    /// The background the page holds.
    pub fn of(page: &Page) -> Self {
        Self {
            color: page.background.clone(),
            slot: page.background_ref,
        }
    }
}

impl Op {
    fn id(&self) -> Option<&ShapeId> {
        match self {
            Op::Create { shape, .. } | Op::Delete { shape, .. } => Some(&shape.id),
            Op::Modify { after, .. } => Some(&after.id),
            Op::Reorder { id, .. } => Some(id),
            Op::Groups { .. }
            | Op::Slides { .. }
            | Op::DocumentColors { .. }
            | Op::TextSizes { .. }
            | Op::DocumentSettings { .. }
            | Op::PageShape { .. }
            | Op::PageBackground { .. }
            | Op::PageTools { .. }
            | Op::PageCreate { .. }
            | Op::PageDelete { .. }
            | Op::PageRename { .. }
            | Op::PageMove { .. } => None,
        }
    }

    /// True for an operation on the list of pages, which the editor applies (design D5).
    pub fn is_page_op(&self) -> bool {
        matches!(
            self,
            Op::PageCreate { .. }
                | Op::PageDelete { .. }
                | Op::PageRename { .. }
                | Op::PageMove { .. }
        )
    }

    fn apply(&self, doc: &mut Document, forward: bool) {
        match (self, forward) {
            (Op::Create { shape, index }, true) | (Op::Delete { shape, index }, false) => {
                doc.shapes
                    .insert((*index).min(doc.shapes.len()), shape.clone());
            }
            (Op::Create { shape, .. }, false) | (Op::Delete { shape, .. }, true) => {
                doc.shapes.retain(|s| s.id != shape.id);
            }
            (Op::Modify { before, after }, forward) => {
                let state = if forward { after } else { before };
                if let Some(slot) = doc.find_mut(&state.id) {
                    *slot = state.clone();
                }
            }
            (Op::Reorder { id, from, to }, forward) => {
                // Forward: the shape leaves `from` and takes `to`; backward the other way round.
                let somewhere = if forward { *to } else { *from };
                let Some(index) = doc.shapes.iter().position(|s| &s.id == id) else {
                    return;
                };
                let shape = doc.shapes.remove(index);
                doc.shapes.insert(somewhere.min(doc.shapes.len()), shape);
            }
            (Op::Groups { before, after }, forward) => {
                doc.groups = if forward { after } else { before }.clone();
            }
            (Op::Slides { before, after }, forward) => {
                doc.presentation = if forward { after } else { before }.clone();
            }
            (Op::DocumentColors { before, after }, forward) => {
                doc.document_colors = if forward { after } else { before }.clone();
            }
            (Op::DocumentSettings { before, after }, forward) => {
                let state = if forward { after } else { before };
                state.write(doc);
            }
            (Op::TextSizes { before, after }, forward) => {
                doc.settings.text_sizes = if forward { *after } else { *before };
            }
            (
                Op::PageShape {
                    page,
                    before,
                    after,
                },
                forward,
            ) => {
                let state = if forward { after } else { before };
                let current = doc.pages.get(doc.current_page).map(|p| &p.id) == Some(page);
                let shapes = if current {
                    Some(&mut doc.shapes)
                } else {
                    doc.pages
                        .iter_mut()
                        .find(|p| &p.id == page)
                        .map(|p| &mut p.shapes)
                };
                if let Some(slot) = shapes.and_then(|s| s.iter_mut().find(|s| s.id == state.id)) {
                    *slot = state.clone();
                }
            }
            (Op::PageBackground { id, before, after }, forward) => {
                let state = if forward { after } else { before };
                if let Some(page) = doc.pages.iter_mut().find(|p| &p.id == id) {
                    page.background.clone_from(&state.color);
                    page.background_ref = state.slot;
                }
            }
            (Op::PageTools { id, before, after }, forward) => {
                let state = if forward { after } else { before };
                if let Some(page) = doc.pages.iter_mut().find(|p| &p.id == id) {
                    page.hidden_tools.clone_from(state);
                }
            }
            // The operations on the pages need the session (the current page, the views): the
            // editor applies them (`editor_pages.rs`).
            (
                Op::PageCreate { .. }
                | Op::PageDelete { .. }
                | Op::PageRename { .. }
                | Op::PageMove { .. },
                _,
            ) => {}
        }
    }
}

/// The properties and settings of a document that a `setDocument` or a `setPresentation` sets
/// (change `agent-commands-board`, design D13): settings outside the history for the dialog, one
/// step for a command.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct DocumentSettings {
    pub title: Option<String>,
    pub author: Option<String>,
    pub description: Option<String>,
    pub language: Option<String>,
    pub frame_ratio: board_model::FrameRatio,
    pub transition: board_model::Transition,
}

impl DocumentSettings {
    /// The properties and settings `doc` holds.
    pub fn of(doc: &Document) -> Self {
        Self {
            title: doc.meta.title.clone(),
            author: doc.meta.author.clone(),
            description: doc.description.clone(),
            language: doc.language.clone(),
            frame_ratio: doc.settings.frame_ratio,
            transition: doc.settings.transition,
        }
    }

    /// Writes them into `doc`.
    pub fn write(&self, doc: &mut Document) {
        doc.meta.title.clone_from(&self.title);
        doc.meta.author.clone_from(&self.author);
        doc.description.clone_from(&self.description);
        doc.language.clone_from(&self.language);
        doc.settings.frame_ratio = self.frame_ratio;
        doc.settings.transition = self.transition;
    }
}

/// All the operations of one gesture.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Entry {
    pub ops: Vec<Op>,
}

impl Entry {
    /// The entry that turns the `before` shapes into their current state in `doc`. Shapes that
    /// did not change are left out.
    pub fn between(before: &[Shape], doc: &Document) -> Entry {
        let ops = before
            .iter()
            .filter_map(|b| {
                let after = doc.find(&b.id)?;
                (after != b).then(|| Op::Modify {
                    before: b.clone(),
                    after: after.clone(),
                })
            })
            .collect();
        Entry { ops }
    }

    /// The entry that turns the `before` shapes into their current state in `doc`, plus one
    /// `Groups` operation when the list of groups changed (design D8). The shapes that did not
    /// change are left out; the group operation is last, so it applies first on undo.
    pub fn between_with_groups(before: &[Shape], groups: &[Group], doc: &Document) -> Entry {
        let mut entry = Entry::between(before, doc);
        if groups != doc.groups.as_slice() {
            entry.ops.push(Op::Groups {
                before: groups.to_vec(),
                after: doc.groups.clone(),
            });
        }
        entry
    }

    pub fn is_empty(&self) -> bool {
        self.ops.is_empty()
    }

    /// Applies the entry backward on the document, as an undo does, and returns the ids it
    /// touched: the guard of the lock takes back a step it refuses (change `shape-lock`, design
    /// D2).
    pub(crate) fn revert(&self, doc: &mut Document) -> Vec<ShapeId> {
        self.apply(doc, false, false)
    }

    /// True when a remote change of `touched` overtook this entry of the page `page` (design D1):
    /// it changed one of the same shapes or groups, or a shape of a page another participant
    /// deleted, or a page another participant changed.
    fn overtaken_by(&self, page: Option<&PageId>, touched: &Touched) -> bool {
        let has = |key: Key| touched.contains(&key);
        let gone = |p: Option<&PageId>| p.is_some_and(|p| has(Key::PageGone(p.clone())));
        // A reorder of the slides alone (design D4).
        if has(Key::Slides) && self.ops.iter().all(|op| matches!(op, Op::Slides { .. })) {
            return true;
        }
        self.ops.iter().any(|op| match op {
            Op::Create { shape, .. } | Op::Delete { shape, .. } => {
                has(Key::Shape(shape.id.clone())) || gone(page)
            }
            Op::Modify { after, .. } => has(Key::Shape(after.id.clone())) || gone(page),
            Op::Reorder { id, .. } => has(Key::Shape(id.clone())) || gone(page),
            Op::PageShape { page: p, after, .. } => {
                has(Key::Shape(after.id.clone())) || gone(Some(p))
            }
            Op::Groups { before, after } => {
                before
                    .iter()
                    .filter(|g| !after.contains(g))
                    .chain(after.iter().filter(|g| !before.contains(g)))
                    .any(|g| has(Key::Group(g.id.clone())))
                    || gone(page)
            }
            Op::PageCreate { page: p, .. } | Op::PageDelete { page: p, .. } => {
                let id = &p.id;
                has(Key::PageContent(id.clone()))
                    || has(Key::PageName(id.clone()))
                    || has(Key::PagePlace(id.clone()))
                    || has(Key::PageBackground(id.clone()))
                    || has(Key::PageTools(id.clone()))
                    || gone(Some(id))
            }
            Op::DocumentColors { .. } => has(Key::DocumentColors),
            Op::TextSizes { .. } => has(Key::TextSizes),
            Op::DocumentSettings { .. } => has(Key::Settings) || has(Key::Properties),
            Op::PageRename { id, .. } => has(Key::PageName(id.clone())) || gone(Some(id)),
            Op::PageMove { id, .. } => has(Key::PagePlace(id.clone())) || gone(Some(id)),
            Op::PageBackground { id, .. } => has(Key::PageBackground(id.clone())) || gone(Some(id)),
            Op::PageTools { id, .. } => has(Key::PageTools(id.clone())) || gone(Some(id)),
            _ => false,
        })
    }

    /// Applies the entry forward (redo) or backward (undo) and returns the ids it touched.
    /// The order of the slides is left as it is when `keep_slides` (change `author-undo`, design
    /// D4).
    fn apply(&self, doc: &mut Document, forward: bool, keep_slides: bool) -> Vec<ShapeId> {
        let ops = self
            .ops
            .iter()
            .filter(|op| !(keep_slides && matches!(op, Op::Slides { .. })));
        if forward {
            for op in ops {
                op.apply(doc, true);
            }
        } else {
            for op in ops.rev() {
                op.apply(doc, false);
            }
        }
        // A shape of the current page changed by a page-addressed operation is redrawn; one of a
        // parked page is drawn when its page is entered.
        let current = doc.pages.get(doc.current_page).map(|p| p.id.clone());
        self.ops
            .iter()
            .flat_map(|op| match op {
                Op::PageShape { page, after, .. } if Some(page) == current.as_ref() => {
                    vec![after.id.clone()]
                }
                op => op.id().cloned().into_iter().collect(),
            })
            .collect()
    }
}

/// An entry and the page whose shapes or groups it edits (`pages-model`, design D5): `None` for an
/// entry of operations on the pages. Kept beside the entry by the history, so that the builders of
/// the entries do not change.
#[derive(Debug, Clone, PartialEq)]
struct Stamped {
    entry: Entry,
    page: Option<PageId>,
    /// Another participant changed something this entry changed since it was recorded, undone or
    /// redone (change `author-undo`, design D1): the next undo or redo that reaches it drops it.
    overtaken: bool,
    /// Another participant changed only the order of the slides of this entry, which also changes
    /// shapes (design D4): undo and redo leave the order as it is.
    slides_overtaken: bool,
}

/// One operation the history applied, in the direction it was applied, with the page of its entry
/// (the current page for an entry that belongs to none): what a patch is built from (change
/// `shape-patches`, design D3).
#[derive(Debug, Clone, PartialEq)]
pub struct Applied {
    pub op: Op,
    pub forward: bool,
    pub page: Option<PageId>,
}

#[derive(Debug, Default, Clone)]
pub struct History {
    undos: Vec<Stamped>,
    redos: Vec<Stamped>,
    /// The depth of the revision that the last Save or Open left (`undo-redo`, design D1). The
    /// history is linear, so the depth of the undo stack identifies the state of the shapes.
    saved: usize,
    /// The current page, told by the editor, which every recorded entry that edits shapes or groups
    /// belongs to (design D5).
    page: Option<PageId>,
    /// The count of recorded entries and the count of undos and redos (design D2 of
    /// `presentation-sequence`).
    recorded: u64,
    travels: u64,
    /// What the history applied since the last drain, in order (design D3).
    outbox: Vec<Applied>,
}

impl History {
    /// Records a completed gesture. An empty entry is dropped; a new entry clears redo. An entry
    /// that edits shapes or groups belongs to the current page.
    pub fn record(&mut self, entry: Entry) {
        if entry.is_empty() {
            return;
        }
        // The sequence of the slides belongs to no page: an entry of `Op::Slides` alone, a reorder
        // of the slides, switches no page when it is undone (presentation, design D2).
        // The Apply of the document colours belongs to no page either: it edits the shapes of every
        // page by page-addressed operations (document-colors, design D3).
        // The text sizes of the document too (change `text-size-defaults`, design D3).
        let colors = entry.ops.iter().any(|op| {
            matches!(
                op,
                Op::DocumentColors { .. } | Op::TextSizes { .. } | Op::DocumentSettings { .. }
            )
        });
        let page = (!colors
            && entry
                .ops
                .iter()
                .any(|op| !op.is_page_op() && !matches!(op, Op::Slides { .. })))
        .then(|| self.page.clone())
        .flatten();
        self.push(entry, page);
    }

    /// Records an entry that belongs to the page `page`, whatever page is current (change
    /// `page-background`, design D3): its undo and its redo make that page current.
    pub fn record_on(&mut self, entry: Entry, page: PageId) {
        if entry.is_empty() {
            return;
        }
        self.push(entry, Some(page));
    }

    /// Records an entry that belongs to no page, whatever it holds: the step of a page command of
    /// the command language (change `agent-commands-board`, design D14).
    pub fn record_unpaged(&mut self, entry: Entry) {
        if entry.is_empty() {
            return;
        }
        self.push(entry, None);
    }

    fn push(&mut self, entry: Entry, page: Option<PageId>) {
        // A step recorded after the user undid below the saved revision clears the redo stack: the
        // saved state is then out of reach for good, and no later depth may claim to be it.
        if self.saved > self.undos.len() {
            self.saved = usize::MAX;
        }
        self.send(&entry, true, page.clone(), false);
        self.undos.push(Stamped {
            entry,
            page,
            overtaken: false,
            slides_overtaken: false,
        });
        self.redos.clear();
        self.recorded += 1;
    }

    /// Adds the operations of an entry applied in one direction to the outbox (design D3): in the
    /// order they were applied, backward in reverse.
    /// The order of the slides is left out when `keep_slides` (design D4).
    fn send(&mut self, entry: &Entry, forward: bool, page: Option<PageId>, keep_slides: bool) {
        let page = page.or_else(|| self.page.clone());
        let kept = entry
            .ops
            .iter()
            .filter(|op| !(keep_slides && matches!(op, Op::Slides { .. })));
        let ops: Vec<&Op> = if forward {
            kept.collect()
        } else {
            kept.rev().collect()
        };
        self.outbox.extend(ops.into_iter().map(|op| Applied {
            op: op.clone(),
            forward,
            page: page.clone(),
        }));
    }

    /// The ids of the shapes the operations applied since the last drain touched (design D7).
    pub fn pending_shapes(&self) -> Vec<ShapeId> {
        self.outbox
            .iter()
            .filter_map(|a| match &a.op {
                Op::PageShape { after, .. } => Some(after.id.clone()),
                op => op.id().cloned(),
            })
            .collect()
    }

    /// Takes what the history applied since the last drain (design D3).
    pub fn drain_outbox(&mut self) -> Vec<Applied> {
        std::mem::take(&mut self.outbox)
    }

    /// Adds the change of the sequence of the slides that an input made beside the entry it
    /// recorded (spec `presentation`, design D2), so that the two are one step: an entry that
    /// already holds an `Op::Slides` keeps its `before` and takes the new `after`; any other entry
    /// gets the operation last, so that it applies first on undo. The page of the entry is kept.
    pub fn amend_last(&mut self, op: Op) {
        let Some(last) = self.undos.last_mut() else {
            return;
        };
        let page = last.page.clone().or_else(|| self.page.clone());
        self.outbox.push(Applied {
            op: op.clone(),
            forward: true,
            page,
        });
        if let Op::Slides { after: new, .. } = &op
            && let Some(Op::Slides { after, .. }) = last
                .entry
                .ops
                .iter_mut()
                .find(|o| matches!(o, Op::Slides { .. }))
        {
            after.clone_from(new);
            return;
        }
        last.entry.ops.push(op);
    }

    /// The number of entries recorded since the history was made: it only goes up, so that the
    /// editor knows whether an input recorded a step (design D2).
    pub fn recorded(&self) -> u64 {
        self.recorded
    }

    /// The number of undos and redos applied since the history was made (design D2).
    pub fn travels(&self) -> u64 {
        self.travels
    }

    /// Tells the history the current page (design D5): the page of the entries recorded next.
    pub fn set_page(&mut self, page: PageId) {
        self.page = Some(page);
    }

    /// Undoes the last entry; returns the ids of the shapes it touched.
    pub fn undo(&mut self, doc: &mut Document) -> Option<Vec<ShapeId>> {
        let stamped = self.undos.pop()?;
        let keep = stamped.slides_overtaken;
        let ids = stamped.entry.apply(doc, false, keep);
        self.send(&stamped.entry, false, stamped.page.clone(), keep);
        self.redos.push(stamped);
        self.travels += 1;
        Some(ids)
    }

    pub fn redo(&mut self, doc: &mut Document) -> Option<Vec<ShapeId>> {
        let stamped = self.redos.pop()?;
        let keep = stamped.slides_overtaken;
        let ids = stamped.entry.apply(doc, true, keep);
        self.send(&stamped.entry, true, stamped.page.clone(), keep);
        self.undos.push(stamped);
        self.travels += 1;
        Some(ids)
    }

    /// Marks every entry of both stacks that a remote change of `touched` overtook (design D1).
    /// Changes neither the document nor the stacks.
    pub(crate) fn overtake(&mut self, touched: &Touched) {
        if touched.is_empty() {
            return;
        }
        for stamped in self.undos.iter_mut().chain(self.redos.iter_mut()) {
            if stamped.overtaken {
                continue;
            }
            if stamped.entry.overtaken_by(stamped.page.as_ref(), touched) {
                stamped.overtaken = true;
            } else if touched.contains(&Key::Slides)
                && stamped
                    .entry
                    .ops
                    .iter()
                    .any(|op| matches!(op, Op::Slides { .. }))
            {
                // A reorder of the slides alone is overtaken whole (above); in a step that also
                // changes shapes only the order of the slides is (design D4).
                stamped.slides_overtaken = true;
            }
        }
    }

    /// Drops every overtaken entry on top of the undo stack (or the redo stack): it goes to
    /// neither stack, nothing is applied and nothing is sent (design D2). True when it dropped one.
    pub fn drop_overtaken(&mut self, undo: bool) -> bool {
        let stack = if undo {
            &mut self.undos
        } else {
            &mut self.redos
        };
        let mut dropped = false;
        while stack.last().is_some_and(|s| s.overtaken) {
            stack.pop();
            dropped = true;
        }
        // The dropped entry left its effect in the document: no depth is the saved state any more
        // (design D3).
        if dropped {
            self.saved = usize::MAX;
        }
        dropped
    }

    /// The entry the next undo reverts, if any.
    pub fn next_undo(&self) -> Option<&Entry> {
        self.undos.last().map(|s| &s.entry)
    }

    /// The entry the next redo applies again, if any.
    pub fn next_redo(&self) -> Option<&Entry> {
        self.redos.last().map(|s| &s.entry)
    }

    /// The page of the entry the next undo reverts, when it edits shapes or groups.
    pub fn next_undo_page(&self) -> Option<&PageId> {
        self.undos.last().and_then(|s| s.page.as_ref())
    }

    /// The page of the entry the next redo applies again, when it edits shapes or groups.
    pub fn next_redo_page(&self) -> Option<&PageId> {
        self.redos.last().and_then(|s| s.page.as_ref())
    }

    pub fn can_undo(&self) -> bool {
        !self.undos.is_empty()
    }

    pub fn can_redo(&self) -> bool {
        !self.redos.is_empty()
    }

    pub fn undo_count(&self) -> usize {
        self.undos.len()
    }

    pub fn redo_count(&self) -> usize {
        self.redos.len()
    }

    /// Marks the current revision as the one a Save or an Open left (spec `undo-redo`).
    pub fn mark_saved(&mut self) {
        self.saved = self.undos.len();
    }

    /// The depth of the saved revision: undo and redo back to it leave the document unmodified.
    pub fn saved_depth(&self) -> usize {
        self.saved
    }

    pub fn clear(&mut self) {
        self.undos.clear();
        self.redos.clear();
        self.outbox.clear();
        // A seed and an open start a fresh session, which equals a just-opened file.
        self.saved = 0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::{KindId, Settings};

    fn bar(id: &str, x: f64, y: f64) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new("crewBar"),
            parent: None,
            x,
            y,
            w: 10.0,
            h: 10.0,
            angle: None,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            vertical_align: None,
            text_box: None,
            stroke: None,
            stroke_width: None,
            dash: None,
            radius: None,
            no_fill: None,
            connector: None,
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
        }
    }

    fn doc(shapes: Vec<Shape>) -> Document {
        Document {
            shapes,
            settings: Settings::default(),
            ..Document::default()
        }
    }

    /// Moves every shape by `d` and returns the entry of that gesture.
    fn gesture(d: &mut Document, dx: f64) -> Entry {
        let before = d.shapes.clone();
        for s in &mut d.shapes {
            s.x += dx;
        }
        Entry::between(&before, d)
    }

    #[test]
    fn undo_restores_the_state_before_and_redo_the_state_after() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 30.0);
        h.record(e);
        assert!(h.undo(&mut d).is_some());
        assert_eq!(d.shapes[0].x, 0.0);
        assert!(h.redo(&mut d).is_some());
        assert_eq!(d.shapes[0].x, 30.0);
    }

    #[test]
    fn one_entry_covers_every_shape_of_the_gesture() {
        let mut d = doc(vec![
            bar("a", 0.0, 0.0),
            bar("b", 5.0, 5.0),
            bar("c", 9.0, 9.0),
        ]);
        let mut h = History::default();
        let e = gesture(&mut d, 7.0);
        assert_eq!(e.ops.len(), 3);
        h.record(e);
        assert_eq!(h.undo_count(), 1);
        h.undo(&mut d);
        assert_eq!(
            d.shapes.iter().map(|s| s.x).collect::<Vec<_>>(),
            [0.0, 5.0, 9.0]
        );
    }

    #[test]
    fn shapes_that_did_not_change_are_left_out() {
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let before = d.shapes.clone();
        d.shapes[1].x = 6.0;
        let e = Entry::between(&before, &d);
        assert_eq!(e.ops.len(), 1);
        assert!(matches!(&e.ops[0], Op::Modify { after, .. } if after.id == ShapeId::new("b")));
    }

    #[test]
    fn an_empty_entry_is_not_recorded() {
        let d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        h.record(Entry::between(&d.shapes.clone(), &d));
        assert!(!h.can_undo());
    }

    #[test]
    fn a_new_entry_clears_redo() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 1.0);
        h.record(e);
        h.undo(&mut d);
        assert!(h.can_redo());
        let e = gesture(&mut d, 2.0);
        h.record(e);
        assert!(!h.can_redo());
        assert!(h.redo(&mut d).is_none());
    }

    #[test]
    fn undo_and_redo_with_nothing_to_do_return_none() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        assert!(h.undo(&mut d).is_none());
        assert!(h.redo(&mut d).is_none());
        assert_eq!(d.shapes[0].x, 0.0);
    }

    #[test]
    fn several_entries_undo_in_reverse_order() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        for dx in [10.0, 20.0, 30.0] {
            let e = gesture(&mut d, dx);
            h.record(e);
        }
        let mut seen = vec![d.shapes[0].x];
        for _ in 0..3 {
            h.undo(&mut d);
            seen.push(d.shapes[0].x);
        }
        assert_eq!(seen, [60.0, 30.0, 10.0, 0.0]);
    }

    #[test]
    fn clear_forgets_everything() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        let e = gesture(&mut d, 1.0);
        h.record(e);
        h.clear();
        assert!(!h.can_undo() && !h.can_redo());
    }

    // ------------------------------------------------------------ create and delete

    fn ids(d: &Document) -> Vec<&str> {
        d.shapes.iter().map(|s| s.id.0.as_str()).collect()
    }

    /// Inserts a shape the way a creation does and returns the entry that records it.
    fn create(d: &mut Document, shape: Shape, index: usize) -> Entry {
        d.shapes.insert(index, shape.clone());
        Entry {
            ops: vec![Op::Create { shape, index }],
        }
    }

    /// Removes the shapes the way a deletion does, from the highest index to the lowest.
    fn delete(d: &mut Document, targets: &[&str]) -> Entry {
        let mut found: Vec<(usize, Shape)> = d
            .shapes
            .iter()
            .enumerate()
            .filter(|(_, s)| targets.contains(&s.id.0.as_str()))
            .map(|(i, s)| (i, s.clone()))
            .collect();
        found.sort_by_key(|(i, _)| std::cmp::Reverse(*i));
        let ops = found
            .into_iter()
            .map(|(index, shape)| {
                d.shapes.remove(index);
                Op::Delete { shape, index }
            })
            .collect();
        Entry { ops }
    }

    #[test]
    fn undo_of_a_creation_removes_the_shape_and_redo_brings_it_back_in_place() {
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let mut h = History::default();
        let e = create(&mut d, bar("c", 9.0, 9.0), 1);
        h.record(e);
        assert_eq!(ids(&d), ["a", "c", "b"]);
        h.undo(&mut d);
        assert_eq!(ids(&d), ["a", "b"]);
        h.redo(&mut d);
        assert_eq!(ids(&d), ["a", "c", "b"]);
        assert_eq!(d.shapes[1], bar("c", 9.0, 9.0));
    }

    #[test]
    fn undo_of_a_deletion_restores_the_shape_at_its_former_index() {
        let mut d = doc(vec![
            bar("a", 0.0, 0.0),
            bar("b", 5.0, 5.0),
            bar("c", 9.0, 9.0),
        ]);
        let mut h = History::default();
        let e = delete(&mut d, &["b"]);
        h.record(e);
        assert_eq!(ids(&d), ["a", "c"]);
        h.undo(&mut d);
        assert_eq!(ids(&d), ["a", "b", "c"]);
        h.redo(&mut d);
        assert_eq!(ids(&d), ["a", "c"]);
    }

    #[test]
    fn several_deletions_restore_at_their_former_indexes() {
        let mut d = doc(vec![
            bar("a", 0.0, 0.0),
            bar("b", 1.0, 0.0),
            bar("c", 2.0, 0.0),
            bar("d", 3.0, 0.0),
            bar("e", 4.0, 0.0),
        ]);
        let before = d.clone();
        let mut h = History::default();
        let e = delete(&mut d, &["b", "d", "e"]);
        assert_eq!(e.ops.len(), 3);
        h.record(e);
        assert_eq!(ids(&d), ["a", "c"]);
        h.undo(&mut d);
        assert_eq!(d, before);
        h.redo(&mut d);
        assert_eq!(ids(&d), ["a", "c"]);
        assert_eq!(h.undo_count(), 1);
    }

    #[test]
    fn operations_undo_in_reverse_order_and_redo_in_order() {
        // One entry that creates a shape and then moves it: undo must put it back where the
        // creation put it before removing it, and redo must create it before moving it.
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let created = bar("c", 9.0, 9.0);
        let mut moved = created.clone();
        moved.x = 40.0;
        d.shapes.push(moved.clone());
        let entry = Entry {
            ops: vec![
                Op::Create {
                    shape: created.clone(),
                    index: 1,
                },
                Op::Modify {
                    before: created,
                    after: moved,
                },
            ],
        };
        let mut h = History::default();
        h.record(entry);
        h.undo(&mut d);
        assert_eq!(ids(&d), ["a"]);
        h.redo(&mut d);
        assert_eq!(ids(&d), ["a", "c"]);
        assert_eq!(d.shapes[1].x, 40.0);
    }

    #[test]
    fn undo_and_redo_report_every_shape_they_touched() {
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let mut h = History::default();
        let e = delete(&mut d, &["a", "b"]);
        h.record(e);
        let mut undone = h.undo(&mut d).unwrap();
        undone.sort();
        assert_eq!(undone, [ShapeId::new("a"), ShapeId::new("b")]);
        let mut redone = h.redo(&mut d).unwrap();
        redone.sort();
        assert_eq!(redone, [ShapeId::new("a"), ShapeId::new("b")]);
    }

    #[test]
    fn an_entry_with_no_operation_is_not_recorded() {
        let mut h = History::default();
        h.record(Entry { ops: Vec::new() });
        assert!(!h.can_undo());
    }

    // ------------------------------------------------------------ the place in the paint order

    #[test]
    fn a_reorder_gives_the_former_place_back_on_undo_and_the_new_one_on_redo() {
        // One entry that reorders a shape (`base-marker`, design D3): undo puts it back at its old
        // index, redo at the new one, and nothing runs a rule.
        let mut d = doc(vec![
            bar("a", 0.0, 0.0),
            bar("b", 1.0, 0.0),
            bar("c", 2.0, 0.0),
        ]);
        // `a` moves from the bottom to the front.
        let shape = d.shapes.remove(0);
        d.shapes.push(shape);
        let mut h = History::default();
        h.record(Entry {
            ops: vec![Op::Reorder {
                id: ShapeId::new("a"),
                from: 0,
                to: 2,
            }],
        });
        assert_eq!(ids(&d), ["b", "c", "a"]);
        assert!(h.undo(&mut d).is_some());
        assert_eq!(ids(&d), ["a", "b", "c"]);
        assert!(h.redo(&mut d).is_some());
        assert_eq!(ids(&d), ["b", "c", "a"]);
        // The operation names the shape it moved, so undo and redo report it.
        h.undo(&mut d);
        let mut touched = h.redo(&mut d).unwrap();
        touched.sort();
        assert_eq!(touched, [ShapeId::new("a")]);
    }

    // ------------------------------------------------------------ groups

    fn group(id: &str, parent: Option<&str>) -> board_model::Group {
        board_model::Group {
            id: board_model::GroupId::new(id),
            parent: parent.map(board_model::GroupId::new),
        }
    }

    #[test]
    fn undo_restores_the_group_list_and_redo_gives_it_back() {
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let shapes_before = d.shapes.clone();
        let groups_before = d.groups.clone();
        for s in &mut d.shapes {
            s.group = Some(board_model::GroupId::new("group-0"));
        }
        d.groups.push(group("group-0", None));
        let mut h = History::default();
        h.record(Entry::between_with_groups(
            &shapes_before,
            &groups_before,
            &d,
        ));
        assert_eq!(h.undo_count(), 1);
        h.undo(&mut d);
        assert!(d.groups.is_empty());
        assert!(d.shapes.iter().all(|s| s.group.is_none()));
        h.redo(&mut d);
        assert_eq!(d.groups, vec![group("group-0", None)]);
        assert_eq!(
            d.shapes[0].group,
            Some(board_model::GroupId::new("group-0"))
        );
    }

    #[test]
    fn between_with_groups_records_one_group_operation_and_one_modify_per_shape() {
        let d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let before = d.shapes.clone();
        let mut after = d.clone();
        after.shapes[0].group = Some(board_model::GroupId::new("group-0"));
        after.shapes[1].group = Some(board_model::GroupId::new("group-0"));
        after.groups.push(group("group-0", None));
        let e = Entry::between_with_groups(&before, &[], &after);
        assert_eq!(
            e.ops
                .iter()
                .filter(|o| matches!(o, Op::Modify { .. }))
                .count(),
            2
        );
        assert_eq!(
            e.ops
                .iter()
                .filter(|o| matches!(o, Op::Groups { .. }))
                .count(),
            1
        );
        assert!(
            matches!(e.ops.last(), Some(Op::Groups { before, after }) if before.is_empty() && after.len() == 1)
        );
    }

    #[test]
    fn an_entry_that_changes_no_shape_but_a_group_is_recorded() {
        let d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut after = d.clone();
        after.groups.push(group("group-0", None));
        let mut h = History::default();
        h.record(Entry::between_with_groups(&[], &[], &after));
        assert_eq!(h.undo_count(), 1);
    }

    // ------------------------------------------------------------ the saved revision marker

    #[test]
    fn a_new_history_is_saved_at_its_empty_depth() {
        let h = History::default();
        assert_eq!(h.saved_depth(), 0);
        assert_eq!(h.undo_count(), h.saved_depth());
    }

    #[test]
    fn the_saved_depth_survives_a_record_an_undo_and_a_redo() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        h.record(gesture(&mut d, 1.0));
        h.record(gesture(&mut d, 1.0));
        h.mark_saved();
        assert_eq!(h.saved_depth(), 2);
        h.record(gesture(&mut d, 1.0));
        assert_eq!(h.saved_depth(), 2, "a new entry does not move the mark");
        h.undo(&mut d);
        assert_eq!(h.saved_depth(), 2);
        h.undo(&mut d);
        assert_eq!(h.saved_depth(), 2);
        h.redo(&mut d);
        assert_eq!(h.saved_depth(), 2);
    }

    #[test]
    fn clear_for_a_seed_or_an_open_marks_the_empty_history() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        h.record(gesture(&mut d, 1.0));
        h.undo(&mut d);
        h.clear();
        assert_eq!(h.saved_depth(), 0);
        assert_eq!(h.undo_count(), h.saved_depth());
    }

    #[test]
    fn a_step_recorded_after_undoing_below_the_saved_state_never_matches_it_again() {
        let mut d = doc(vec![bar("a", 0.0, 0.0)]);
        let mut h = History::default();
        h.record(gesture(&mut d, 1.0));
        h.record(gesture(&mut d, 1.0));
        h.mark_saved();
        h.undo(&mut d);
        h.undo(&mut d);
        // The saved state left the history with the redo stack: two new entries take the count
        // back to two, but they are not the saved revision.
        h.record(gesture(&mut d, 1.0));
        h.record(gesture(&mut d, 1.0));
        assert_eq!(h.undo_count(), 2);
        assert_ne!(h.saved_depth(), h.undo_count());
    }

    // ------------------------------------------------------------ a step another participant overtook

    #[test]
    fn dropping_an_overtaken_entry_leaves_the_saved_revision_out_of_reach() {
        // Change `author-undo`, design D3: the dropped entry leaves its effect in the document, so
        // the depth below it is not the saved state any more.
        let mut d = doc(vec![bar("a", 0.0, 0.0), bar("b", 5.0, 5.0)]);
        let mut h = History::default();
        let before = d.shapes.clone();
        d.shapes[0].x = 1.0;
        h.record(Entry::between(&before, &d));
        h.mark_saved();
        let before = d.shapes.clone();
        d.shapes[1].x = 6.0;
        h.record(Entry::between(&before, &d));
        h.overtake(&Touched::from([Key::Shape(ShapeId::new("b"))]));
        assert!(h.drop_overtaken(true));
        assert_eq!(h.undo_count(), 1);
        assert_ne!(h.saved_depth(), h.undo_count());
    }
}

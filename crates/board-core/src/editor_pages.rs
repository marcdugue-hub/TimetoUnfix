//! The pages of the editor (spec `pages`, change `pages-model`): the switch of the current page
//! and the session state each page remembers (design D4).

use super::{Editor, Gesture};
use crate::delta::{Camera, PageInfo};
use crate::document_colors::chosen_hex;
use crate::history::{Entry, Op, PageBackground};
use crate::ids::{issue_group_id_in, issue_id_in, issue_page_id_in};
use crate::pages::clean_page_name;
use board_model::{
    DEFAULT_PAGE_BACKGROUND, Group, GroupId, HiddenTools, Page, PageId, Shape, ShapeId, ToolColumn,
    ToolFamily, normalized_hex,
};
use std::collections::BTreeMap;

/// What a page remembers for the session when it is left (design D4): its camera and its
/// selection. Never in the document, never saved, never a record.
#[derive(Debug, Clone, Default)]
pub(super) struct PageView {
    camera: Camera,
    selection: Vec<ShapeId>,
}

impl Editor {
    /// The index of the page `id`, or `None` when the document holds no such page.
    pub(super) fn page_index(&self, id: &str) -> Option<usize> {
        self.doc.pages.iter().position(|p| p.id.0 == id)
    }

    /// The pages as the page lists them: id and name, in order.
    pub(super) fn page_infos(&self) -> Vec<PageInfo> {
        self.doc
            .pages
            .iter()
            .map(|p| PageInfo {
                id: p.id.0.clone(),
                name: p.name.clone(),
                background: p.background.clone(),
                background_slot: p.background_ref,
                hidden_tools: p.hidden_tools.clone(),
            })
            .collect()
    }

    /// Some page holds a shape other than frames, the current page or a parked one
    /// (`export-empty-page`, design D1): the rule of the Export button. An unknown kind counts as a
    /// shape, as it is kept in the document. The scan stops at the first such shape.
    pub(super) fn exportable(&self) -> bool {
        self.doc
            .all_shapes()
            .any(|s| board_model::definition(&s.kind).is_none_or(|d| d.frame.is_none()))
    }

    /// The id of the current page.
    pub(super) fn current_page_id(&self) -> PageId {
        self.doc.pages[self.doc.current_page].id.clone()
    }

    /// `switchPage` (spec `pages`, "Switching the current page"): ignored during a gesture, for an
    /// unknown page and for the current page.
    pub(super) fn switch_page(&mut self, id: &str) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(index) = self.page_index(id) else {
            return;
        };
        if index != self.doc.current_page {
            self.enter_page(index);
        }
    }

    /// `createPage` (spec `pages`, "Creating a page", design D6): an empty page appended, named
    /// with the name given or "Page N" by its position, current with the default view, on the
    /// background of the current page (change `page-background`, design D4). Ignored
    /// during a gesture.
    pub(super) fn create_page(&mut self, name: Option<&str>) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let op = self.create_page_body(name);
        self.record_page_step(op);
    }

    /// The body of `createPage` with no entry (shared with the command language, change
    /// `agent-commands-board`, design D11): the page appended and made current; its operation.
    pub(super) fn create_page_body(&mut self, name: Option<&str>) -> Op {
        let index = self.doc.pages.len();
        let id = issue_page_id_in(&mut self.doc, self.author_seed.as_deref());
        let page = Page {
            id,
            name: clean_page_name(name.unwrap_or_default(), index + 1),
            shapes: Vec::new(),
            groups: Vec::new(),
            // The new page takes the background of the page it is created from (design D4).
            background: self.doc.pages[self.doc.current_page].background.clone(),
            background_ref: self.doc.pages[self.doc.current_page].background_ref,
            // And its tool set (change `page-tool-sets`, design D2).
            hidden_tools: self.doc.pages[self.doc.current_page].hidden_tools.clone(),
        };
        let op = Op::PageCreate {
            page: page.clone(),
            index,
        };
        self.insert_page(index, page);
        op
    }

    /// `setPageBackground` (spec `pages`, change `page-background`, design D2).
    /// With a slot, the hex of that slot and a reference to it; otherwise the color is a hex
    /// `#rrggbb` (read in lower case) or none for the default, and the board grey without a slot
    /// is the default. An empty slot changes nothing. An unknown page, an invalid hex and the background the page
    /// already has change nothing. One step that belongs to the page it changes (design D3).
    /// Ignored during a gesture.
    pub(super) fn set_page_background(
        &mut self,
        page: &str,
        color: Option<&str>,
        slot: Option<u8>,
    ) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(index) = self.page_index(page) else {
            return;
        };
        if let Some(op) = self.page_background_body(index, color, slot) {
            let id = self.doc.pages[index].id.clone();
            self.history.record_on(Entry { ops: vec![op] }, id);
        }
    }

    /// The body of `setPageBackground` with no entry (design D11 of `agent-commands-board`): the
    /// background of the page at `index` changed; its operation, or none when nothing changes.
    pub(super) fn page_background_body(
        &mut self,
        index: usize,
        color: Option<&str>,
        slot: Option<u8>,
    ) -> Option<Op> {
        // A slot gives its hex and its reference, kept even for the board grey; an empty slot
        // changes nothing.
        let after = if let Some(slot) = slot {
            let hex = chosen_hex(&self.doc, slot)?;
            PageBackground {
                color: Some(hex),
                slot: Some(slot),
            }
        } else {
            let color = match color {
                None => None,
                Some(value) => {
                    let hex = normalized_hex(value)?;
                    (hex != DEFAULT_PAGE_BACKGROUND).then_some(hex)
                }
            };
            PageBackground { color, slot: None }
        };
        let target = &mut self.doc.pages[index];
        let before = PageBackground::of(target);
        if before == after {
            return None;
        }
        target.background.clone_from(&after.color);
        target.background_ref = after.slot;
        Some(Op::PageBackground {
            id: target.id.clone(),
            before,
            after,
        })
    }

    /// `setPageTools` (spec `pages`, "Setting the tool set of a page from its menu", change
    /// `page-tool-sets`, design D2): shows or hides `family` in `column` of the tool set of the
    /// page `page`. One step that belongs to the page it changes; nothing for an unknown page or a
    /// press that changes nothing. Ignored during a gesture.
    pub(super) fn set_page_tools(
        &mut self,
        page: &str,
        column: ToolColumn,
        family: ToolFamily,
        shown: bool,
    ) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(index) = self.page_index(page) else {
            return;
        };
        let target = &mut self.doc.pages[index];
        let before = target.hidden_tools.clone();
        let mut owner = before.owner.clone();
        let mut participants = before.participants.clone();
        let list = match column {
            ToolColumn::Owner => &mut owner,
            ToolColumn::Participants => &mut participants,
        };
        list.retain(|f| *f != family);
        if !shown {
            list.push(family);
        }
        let after = HiddenTools::new(owner, participants);
        if after == before {
            return;
        }
        target.hidden_tools.clone_from(&after);
        let id = target.id.clone();
        self.history.record_on(
            Entry {
                ops: vec![Op::PageTools {
                    id: id.clone(),
                    before,
                    after,
                }],
            },
            id,
        );
    }

    /// Takes the one-page template `doc` in as the pending template page (change
    /// `insert-page-template`, design D1): its first page as `page_template` writes it out (frames
    /// dropped, colours and text sizes written out). No shape and no step is added.
    pub fn take_template_page(&mut self, doc: board_model::Document) {
        let Some(id) = doc.pages.first().map(|p| p.id.clone()) else {
            return;
        };
        let snapshot = crate::template::page_template(&doc, &id);
        self.pending_template = snapshot.pages_view().into_iter().next();
    }

    /// Drops the pending template page, if any (design D1).
    pub fn discard_template_page(&mut self) {
        self.pending_template = None;
    }

    /// `insertTemplatePage` (spec `pages`, "Inserting a template page", design D2): a copy of the
    /// pending template page under new ids, appended at the end of the list and made current, one
    /// create-page step. Ignored during a gesture or without a pending template, which is cleared
    /// after use.
    pub(super) fn insert_template_page(&mut self) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(template) = self.pending_template.take() else {
            return;
        };
        let page = self.copy_of(&template);
        let index = self.doc.pages.len();
        let op = Op::PageCreate {
            page: page.clone(),
            index,
        };
        self.insert_page(index, page);
        self.record_page_step(op);
    }

    /// Records one operation on the pages as one undo step (spec `undo-redo`, design D5).
    fn record_page_step(&mut self, op: Op) {
        self.history.record(Entry { ops: vec![op] });
    }

    /// `renamePage` (spec `pages`, "Renaming a page", design D6): the name cleaned by the rule of
    /// the names at the position of the page. An unknown page and a name equal to the one the page
    /// has change nothing. Ignored during a gesture.
    pub(super) fn rename_page(&mut self, id: &str, name: &str) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(index) = self.page_index(id) else {
            return;
        };
        if let Some(op) = self.rename_page_body(index, name) {
            self.record_page_step(op);
        }
    }

    /// The body of `renamePage` with no entry (design D11 of `agent-commands-board`).
    pub(super) fn rename_page_body(&mut self, index: usize, name: &str) -> Option<Op> {
        let name = clean_page_name(name, index + 1);
        if self.doc.pages[index].name == name {
            return None;
        }
        let before = std::mem::replace(&mut self.doc.pages[index].name, name.clone());
        Some(Op::PageRename {
            id: self.doc.pages[index].id.clone(),
            before,
            after: name,
        })
    }

    /// `reorderPage` (spec `pages`, "Reordering the pages", design D6): the page moves to `index`,
    /// clamped to the last position; the current page stays the same page. An unknown page and a
    /// move that leaves the page where it is change nothing. Ignored during a gesture.
    pub(super) fn reorder_page(&mut self, id: &str, index: usize) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(from) = self.page_index(id) else {
            return;
        };
        if let Some(op) = self.reorder_page_body(from, index) {
            self.record_page_step(op);
        }
    }

    /// The body of `reorderPage` with no entry (design D11 of `agent-commands-board`).
    pub(super) fn reorder_page_body(&mut self, from: usize, index: usize) -> Option<Op> {
        let to = index.min(self.doc.pages.len() - 1);
        if from == to {
            return None;
        }
        let op = Op::PageMove {
            id: self.doc.pages[from].id.clone(),
            from,
            to,
        };
        self.move_page(from, to);
        Some(op)
    }

    /// `deletePage` (spec `pages`, "Deleting a page", design D6): the page goes with its shapes
    /// and its groups. The last page is refused. When it is the current page, the page right before
    /// it, or right after it for the first, becomes current with its view. Ignored during a gesture.
    pub(super) fn delete_page(&mut self, id: &str) {
        if !matches!(self.gesture, Gesture::Idle) || self.doc.pages.len() < 2 {
            return;
        }
        let Some(index) = self.page_index(id) else {
            return;
        };
        let op = self.delete_page_body(index);
        self.record_page_step(op);
    }

    /// The body of `deletePage` with no entry (design D11 of `agent-commands-board`).
    pub(super) fn delete_page_body(&mut self, index: usize) -> Op {
        let page = self.remove_page(index);
        Op::PageDelete { page, index }
    }

    /// Removes the page at `index` with its content. A current page is first left for its
    /// neighbor: the page right before it, or right after it when it is the first (design D5).
    pub(super) fn remove_page(&mut self, index: usize) -> Page {
        if index == self.doc.current_page {
            self.enter_page(if index > 0 { index - 1 } else { 1 });
        }
        let current = self.current_page_id();
        let page = self.doc.pages.remove(index);
        self.follow_current_page(&current);
        page
    }

    /// Points `current_page` at the page `current` again after the list changed around it.
    fn follow_current_page(&mut self, current: &PageId) {
        self.doc.current_page = self
            .page_index(&current.0)
            .expect("the current page is still in the list");
        debug_assert_eq!(self.doc.page_invariants(), Ok(()));
    }

    /// `duplicatePage` (spec `pages`, "Duplicating a page", design D6): a copy of the page, its
    /// shapes and groups under new ids, inserted right after it and made current with the default
    /// view. Named `name`, or "<name> copy" in English, cleaned by the rule of the names. Ignored
    /// during a gesture and for an unknown page.
    pub(super) fn duplicate_page(&mut self, id: &str, name: Option<&str>) {
        if !matches!(self.gesture, Gesture::Idle) {
            return;
        }
        let Some(index) = self.page_index(id) else {
            return;
        };
        let ops = self.duplicate_page_body(index, name);
        self.history.record(Entry { ops });
    }

    /// The body of `duplicatePage` with no entry (design D11 of `agent-commands-board`): the copy
    /// inserted after the page and made current; its operations.
    pub(super) fn duplicate_page_body(&mut self, index: usize, name: Option<&str>) -> Vec<Op> {
        let original = self.page_content(index);
        let wanted = name.map_or_else(|| format!("{} copy", original.name), str::to_owned);
        let copy = Page {
            name: clean_page_name(&wanted, index + 2),
            ..self.copy_of(&original)
        };
        // The copies of the frames take their slides right after the last slide of the page they
        // copy, in the order of the slides of their originals (presentation, design D4).
        let slides = self.slides_after_duplicate(&original, &copy);
        let mut ops = vec![Op::PageCreate {
            page: copy.clone(),
            index: index + 1,
        }];
        if let Some(after) = slides {
            ops.push(Op::Slides {
                before: std::mem::replace(&mut self.doc.presentation, after.clone()),
                after,
            });
        }
        self.insert_page(index + 1, copy);
        ops
    }

    /// The sequence of the slides once `copy` duplicates `original` (presentation, design D4): the
    /// copies of the frames of the original page, ordered as their originals are in the sequence,
    /// inserted right after the last slide of the original page. `None` when the page holds no
    /// slide. The shapes of a copy are in the order of the shapes of the original.
    fn slides_after_duplicate(&self, original: &Page, copy: &Page) -> Option<Vec<ShapeId>> {
        let copies: BTreeMap<&ShapeId, &ShapeId> = original
            .shapes
            .iter()
            .zip(copy.shapes.iter())
            .map(|(o, c)| (&o.id, &c.id))
            .collect();
        let sequence = &self.doc.presentation;
        let last = sequence.iter().rposition(|id| copies.contains_key(id))?;
        let mut after = sequence.clone();
        let inserted = sequence
            .iter()
            .filter_map(|id| copies.get(id).map(|c| (*c).clone()));
        after.splice(last + 1..last + 1, inserted.collect::<Vec<_>>());
        Some(after)
    }

    /// The page at `index` with its content, read from the flat fields when it is current.
    pub(super) fn page_content(&self, index: usize) -> Page {
        let mut page = self.doc.pages[index].clone();
        if index == self.doc.current_page {
            page.shapes = self.doc.shapes.clone();
            page.groups = self.doc.groups.clone();
        }
        page
    }

    /// A copy of a page under new ids, issued in a fixed order: the shapes in paint order, the
    /// groups in list order, then the page (design D6). The parents and the groups of the copy
    /// point to the copies; the assets are shared.
    fn copy_of(&mut self, original: &Page) -> Page {
        let shapes: BTreeMap<ShapeId, ShapeId> = original
            .shapes
            .iter()
            .map(|s| {
                (
                    s.id.clone(),
                    issue_id_in(&mut self.doc, self.author_seed.as_deref(), &s.kind),
                )
            })
            .collect();
        let groups: BTreeMap<GroupId, GroupId> = original
            .groups
            .iter()
            .map(|g| {
                (
                    g.id.clone(),
                    issue_group_id_in(&mut self.doc, self.author_seed.as_deref()),
                )
            })
            .collect();
        let id = issue_page_id_in(&mut self.doc, self.author_seed.as_deref());
        Page {
            id,
            name: original.name.clone(),
            shapes: original
                .shapes
                .iter()
                .map(|s| {
                    let mut copy = Shape {
                        id: shapes[&s.id].clone(),
                        parent: s.parent.as_ref().and_then(|p| shapes.get(p)).cloned(),
                        group: s.group.as_ref().and_then(|g| groups.get(g)).cloned(),
                        ..s.clone()
                    };
                    // Every attached end finds the copy of its shape (connectors-model, D10).
                    if let Some(c) = copy.connector.as_mut() {
                        super::connectors_edit::remap_ends(c, |id| shapes.get(id).cloned());
                    }
                    copy
                })
                .collect(),
            groups: original
                .groups
                .iter()
                .map(|g| Group {
                    id: groups[&g.id].clone(),
                    parent: g.parent.as_ref().and_then(|p| groups.get(p)).cloned(),
                })
                .collect(),
            background: original.background.clone(),
            background_ref: original.background_ref,
            hidden_tools: original.hidden_tools.clone(),
        }
    }

    /// Inserts a page with its content at `index` and makes it current (a created, duplicated or
    /// restored page).
    pub(super) fn insert_page(&mut self, index: usize, page: Page) {
        self.doc.pages.insert(index, page);
        if self.doc.current_page >= index {
            self.doc.current_page += 1;
        }
        self.enter_page(index);
    }

    /// Applies the operations of an entry on the pages, forward (redo) or backward (undo), in
    /// the order the entry gives (design D5). A page that comes back by a creation, a duplicate or
    /// a deletion becomes current; a current page that goes leaves for its neighbor.
    pub(super) fn apply_page_ops(&mut self, entry: &Entry, forward: bool) {
        let ops: Vec<&Op> = if forward {
            entry.ops.iter().collect()
        } else {
            entry.ops.iter().rev().collect()
        };
        for op in ops {
            match (op, forward) {
                (Op::PageCreate { page, index }, true)
                | (Op::PageDelete { page, index }, false) => {
                    self.insert_page((*index).min(self.doc.pages.len()), page.clone());
                }
                (Op::PageCreate { page, .. }, false) | (Op::PageDelete { page, .. }, true) => {
                    if let Some(index) = self.page_index(&page.id.0) {
                        self.remove_page(index);
                    }
                }
                (Op::PageRename { id, before, after }, forward) => {
                    if let Some(index) = self.page_index(&id.0) {
                        self.doc.pages[index].name = if forward { after } else { before }.clone();
                    }
                }
                (Op::PageMove { id, from, to }, forward) => {
                    let target = if forward { *to } else { *from };
                    if let Some(index) = self.page_index(&id.0) {
                        let target = target.min(self.doc.pages.len() - 1);
                        if index != target {
                            self.move_page(index, target);
                        }
                    }
                }
                _ => {}
            }
        }
    }

    /// Moves the page at `from` to `to`, the current page following its page.
    pub(super) fn move_page(&mut self, from: usize, to: usize) {
        let current = self.current_page_id();
        let page = self.doc.pages.remove(from);
        self.doc.pages.insert(to, page);
        self.follow_current_page(&current);
    }

    /// The one function that changes the current page (design D4): the view of the page left is
    /// remembered under its id, the page at `index` becomes current with the view it remembered
    /// (the default one for a page never shown), the session caches of the page left are dropped,
    /// and the whole page is drawn again.
    pub(super) fn enter_page(&mut self, index: usize) {
        if index >= self.doc.pages.len() {
            return;
        }
        let left = self.current_page_id();
        self.views.insert(
            left,
            PageView {
                camera: self.camera,
                selection: std::mem::take(&mut self.selection),
            },
        );
        self.doc.switch_to(index);
        debug_assert_eq!(self.doc.page_invariants(), Ok(()));
        self.history.set_page(self.current_page_id());
        let view = self
            .views
            .get(&self.current_page_id())
            .cloned()
            .unwrap_or_default();
        self.camera = view.camera;
        let doc = &self.doc;
        self.selection = view
            .selection
            .into_iter()
            .filter(|id| doc.find(id).is_some())
            .collect();
        self.text_box = None;
        self.last_click = None;
        self.last_handle_click = None;
        self.extents.clear();
        self.name_extents.clear();
        self.asked.clear();
        self.paste_repeat = None;
        self.dirty = self.doc.shapes.iter().map(|s| s.id.clone()).collect();
        self.order_dirty = true;
        self.reset = true;
    }
}

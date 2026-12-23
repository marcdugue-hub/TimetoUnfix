//! The exchange format of the online mode (change `shape-patches`, design D1, D2): a patch is the
//! list of the per-shape and per-page operations of one recorded step, with the author seed of the
//! session and the base version it was made on. Data only: producing and applying a patch are rules
//! of `board-core`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::{
    Document, DocumentColor, Group, GroupId, HiddenTools, Page, PageId, Settings, Shape, ShapeId,
};

/// The version of the wire format this crate writes and reads (design D2).
pub const PATCH_VERSION: u32 = 1;

/// One patch: the version of the format, the author seed of the session that made it (absent
/// without a seed), the base version (the sequence number of the last remote patch the session
/// applied, 0 when none) and the operations, in the order they apply.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Patch {
    pub v: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub author: Option<String>,
    pub base: u64,
    pub ops: Vec<PatchOp>,
}

/// The properties of the document and its language, as one `properties` operation holds them: the
/// whole state after the change (design D2).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DocumentState {
    pub title: Option<String>,
    pub author: Option<String>,
    pub description: Option<String>,
    pub language: Option<String>,
}

/// One operation of a patch, tagged by `op` (design D2). A shape operation names its page; a
/// `put` holds the whole shape after the change.
// The shape and the page are held by value: a patch is a short list of them.
#[allow(clippy::large_enum_variant)]
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "op", rename_all = "camelCase")]
pub enum PatchOp {
    /// A shape of `page` as it is after the change; `index` is its place in the paint order, for a
    /// shape the step created or restored.
    #[serde(rename_all = "camelCase")]
    Put {
        page: PageId,
        shape: Shape,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "ts", tsify(optional))]
        index: Option<usize>,
    },
    /// A shape removed from `page`.
    #[serde(rename_all = "camelCase")]
    Delete { page: PageId, id: ShapeId },
    /// A shape of `page` that takes the place `index` in the paint order.
    #[serde(rename_all = "camelCase")]
    Order {
        page: PageId,
        id: ShapeId,
        index: usize,
    },
    /// A group of `page` as it is after the change.
    #[serde(rename_all = "camelCase")]
    Group { page: PageId, group: Group },
    /// A group removed from `page`.
    #[serde(rename_all = "camelCase")]
    Ungroup { page: PageId, id: GroupId },
    /// A page inserted at `index` with its shapes and groups.
    #[serde(rename_all = "camelCase")]
    PageCreate { page: Page, index: usize },
    /// A page removed.
    #[serde(rename_all = "camelCase")]
    PageDelete { id: PageId },
    /// The name of a page.
    #[serde(rename_all = "camelCase")]
    PageRename { id: PageId, name: String },
    /// A page that takes the place `index` in the list.
    #[serde(rename_all = "camelCase")]
    PageMove { id: PageId, index: usize },
    /// The background of a page: its colour (none for the default) and the slot it follows.
    #[serde(rename_all = "camelCase")]
    PageBackground {
        id: PageId,
        color: Option<String>,
        slot: Option<u8>,
    },
    /// The tool set of a page as it is after the change (change `page-tool-sets`, design D7): the
    /// families it hides, per column, read leniently.
    #[serde(rename_all = "camelCase")]
    PageTools { id: PageId, hidden: HiddenTools },
    /// The sequence of the slides.
    #[serde(rename_all = "camelCase")]
    Slides { ids: Vec<ShapeId> },
    /// The document colours.
    #[serde(rename_all = "camelCase")]
    DocumentColors { colors: Vec<DocumentColor> },
    /// The settings of the document.
    #[serde(rename_all = "camelCase")]
    Settings { settings: Settings },
    /// The properties of the document and its language.
    #[serde(rename_all = "camelCase")]
    Properties { properties: DocumentState },
}

/// Moves the content of the current page into its entry of `pages` and makes the first page
/// current (change `sync-server`, design D5): every page then holds its own shapes and groups,
/// the form the server keeps.
pub fn fold(mut doc: Document) -> Document {
    if let Some(current) = doc.pages.get_mut(doc.current_page) {
        current.shapes = std::mem::take(&mut doc.shapes);
        current.groups = std::mem::take(&mut doc.groups);
    }
    doc.current_page = 0;
    doc
}

/// Moves the content of the first page of a folded document back to the top level, the first page
/// current: the wire form the page seeds (change `sync-server`, design D5).
pub fn unfold(mut doc: Document) -> Document {
    doc.current_page = 0;
    if let Some(first) = doc.pages.first_mut() {
        doc.shapes = std::mem::take(&mut first.shapes);
        doc.groups = std::mem::take(&mut first.groups);
    }
    doc
}

/// Applies a patch to a folded document as written, with no rule (change `sync-server`, design
/// D5; spec `board-core`, "A patch applies to a document without the editor"): each operation on
/// the page it names; a `put` of a shape the page does not hold adds it at `index`, or on top
/// without one; an operation on a page or a shape the document does not hold, other than a `put`,
/// changes nothing. The only page is never deleted.
pub fn apply(doc: &mut Document, patch: &Patch) {
    for op in &patch.ops {
        apply_op(doc, op);
    }
}

fn page_mut<'a>(doc: &'a mut Document, id: &PageId) -> Option<&'a mut Page> {
    doc.pages.iter_mut().find(|p| &p.id == id)
}

fn apply_op(doc: &mut Document, op: &PatchOp) {
    match op {
        PatchOp::Put { page, shape, index } => {
            let Some(page) = page_mut(doc, page) else {
                return;
            };
            if let Some(slot) = page.shapes.iter_mut().find(|s| s.id == shape.id) {
                *slot = shape.clone();
            } else {
                let at = index.unwrap_or(page.shapes.len()).min(page.shapes.len());
                page.shapes.insert(at, shape.clone());
            }
        }
        PatchOp::Delete { page, id } => {
            if let Some(page) = page_mut(doc, page) {
                page.shapes.retain(|s| &s.id != id);
            }
        }
        PatchOp::Order { page, id, index } => {
            let Some(page) = page_mut(doc, page) else {
                return;
            };
            if let Some(at) = page.shapes.iter().position(|s| &s.id == id) {
                let shape = page.shapes.remove(at);
                let at = (*index).min(page.shapes.len());
                page.shapes.insert(at, shape);
            }
        }
        PatchOp::Group { page, group } => {
            if let Some(page) = page_mut(doc, page) {
                match page.groups.iter_mut().find(|g| g.id == group.id) {
                    Some(slot) => *slot = group.clone(),
                    None => page.groups.push(group.clone()),
                }
            }
        }
        PatchOp::Ungroup { page, id } => {
            if let Some(page) = page_mut(doc, page) {
                page.groups.retain(|g| &g.id != id);
            }
        }
        PatchOp::PageCreate { page, index } => {
            if doc.pages.iter().all(|p| p.id != page.id) {
                let at = (*index).min(doc.pages.len());
                doc.pages.insert(at, page.clone());
            }
        }
        PatchOp::PageDelete { id } => {
            if doc.pages.len() > 1 {
                doc.pages.retain(|p| &p.id != id);
            }
        }
        PatchOp::PageRename { id, name } => {
            if let Some(page) = page_mut(doc, id) {
                page.name.clone_from(name);
            }
        }
        PatchOp::PageMove { id, index } => {
            if let Some(from) = doc.pages.iter().position(|p| &p.id == id) {
                let page = doc.pages.remove(from);
                let at = (*index).min(doc.pages.len());
                doc.pages.insert(at, page);
            }
        }
        PatchOp::PageBackground { id, color, slot } => {
            if let Some(page) = page_mut(doc, id) {
                page.background.clone_from(color);
                page.background_ref = *slot;
            }
        }
        PatchOp::PageTools { id, hidden } => {
            if let Some(page) = page_mut(doc, id) {
                page.hidden_tools.clone_from(hidden);
            }
        }
        PatchOp::Slides { ids } => doc.presentation.clone_from(ids),
        PatchOp::DocumentColors { colors } => doc.document_colors.clone_from(colors),
        PatchOp::Settings { settings } => doc.settings = settings.clone(),
        PatchOp::Properties { properties } => {
            doc.meta.title.clone_from(&properties.title);
            doc.meta.author.clone_from(&properties.author);
            doc.description.clone_from(&properties.description);
            doc.language.clone_from(&properties.language);
        }
    }
}

/// The patch that turns the folded document `current` into the folded document `target`, on the
/// sequence number `base`, without an author (change `document-versions`, design D6): the restore
/// of a version, sent to every page as one ordinary patch. The properties of `current` are kept.
pub fn replacing(current: &Document, target: &Document, base: u64) -> Patch {
    let mut ops = Vec::new();
    for (at, page) in target.pages.iter().enumerate() {
        match current.pages.iter().find(|p| p.id == page.id) {
            Some(now) => replacing_page(now, page, &mut ops),
            None => ops.push(PatchOp::PageCreate {
                page: page.clone(),
                index: at,
            }),
        }
    }
    // The deletes after the creates, so that a page always remains.
    for page in &current.pages {
        if target.pages.iter().all(|p| p.id != page.id) {
            ops.push(PatchOp::PageDelete {
                id: page.id.clone(),
            });
        }
    }
    for (index, page) in target.pages.iter().enumerate() {
        ops.push(PatchOp::PageMove {
            id: page.id.clone(),
            index,
        });
    }
    ops.push(PatchOp::Slides {
        ids: target.presentation.clone(),
    });
    ops.push(PatchOp::DocumentColors {
        colors: target.document_colors.clone(),
    });
    ops.push(PatchOp::Settings {
        settings: target.settings.clone(),
    });
    Patch {
        v: PATCH_VERSION,
        author: None,
        base,
        ops,
    }
}

/// The operations that turn the page `now` into the page `then` of the same id.
fn replacing_page(now: &Page, then: &Page, ops: &mut Vec<PatchOp>) {
    let page = &then.id;
    for shape in &now.shapes {
        if then.shapes.iter().all(|s| s.id != shape.id) {
            ops.push(PatchOp::Delete {
                page: page.clone(),
                id: shape.id.clone(),
            });
        }
    }
    for (index, shape) in then.shapes.iter().enumerate() {
        ops.push(PatchOp::Put {
            page: page.clone(),
            shape: shape.clone(),
            index: Some(index),
        });
    }
    // A `put` keeps the place of a shape the page holds: the paint order is set after.
    for (index, shape) in then.shapes.iter().enumerate() {
        ops.push(PatchOp::Order {
            page: page.clone(),
            id: shape.id.clone(),
            index,
        });
    }
    // The groups kept stay in place and new ones are added last: when that is not the order of
    // `then`, every group is taken out and given again in its order.
    let kept: Vec<&Group> = now
        .groups
        .iter()
        .filter(|g| then.groups.iter().any(|t| t.id == g.id))
        .collect();
    let mut order: Vec<&GroupId> = kept.iter().map(|g| &g.id).collect();
    order.extend(
        then.groups
            .iter()
            .filter(|g| kept.iter().all(|k| k.id != g.id))
            .map(|g| &g.id),
    );
    let in_order = order.iter().copied().eq(then.groups.iter().map(|g| &g.id));
    for group in &now.groups {
        if !in_order || then.groups.iter().all(|g| g.id != group.id) {
            ops.push(PatchOp::Ungroup {
                page: page.clone(),
                id: group.id.clone(),
            });
        }
    }
    for group in &then.groups {
        ops.push(PatchOp::Group {
            page: page.clone(),
            group: group.clone(),
        });
    }
    if now.name != then.name {
        ops.push(PatchOp::PageRename {
            id: page.clone(),
            name: then.name.clone(),
        });
    }
    ops.push(PatchOp::PageBackground {
        id: page.clone(),
        color: then.background.clone(),
        slot: then.background_ref,
    });
    ops.push(PatchOp::PageTools {
        id: page.clone(),
        hidden: then.hidden_tools.clone(),
    });
}

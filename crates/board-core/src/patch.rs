//! Patches (change `shape-patches`, design D3): the operations of the history an input applied,
//! turned into the operations of a patch, read from the document as it is now.

use board_model::{
    Document, DocumentColor, DocumentState, Group, PageId, PatchOp, Settings, Shape, ShapeId,
};

use crate::history::{Applied, Op, PageBackground};

/// The shapes and the groups of the page `page`: the working lists when it is current, its entry
/// otherwise; `None` for a page the document does not hold.
fn content<'a>(doc: &'a Document, page: &PageId) -> Option<(&'a [Shape], &'a [Group])> {
    let index = doc.pages.iter().position(|p| &p.id == page)?;
    Some(if index == doc.current_page {
        (doc.shapes.as_slice(), doc.groups.as_slice())
    } else {
        (
            doc.pages[index].shapes.as_slice(),
            doc.pages[index].groups.as_slice(),
        )
    })
}

/// The key of an operation: one operation per key in a patch (design D3).
fn key(op: &PatchOp) -> (u8, String, String) {
    match op {
        PatchOp::Put { page, shape, .. } => (0, page.0.clone(), shape.id.0.clone()),
        PatchOp::Delete { page, id } => (0, page.0.clone(), id.0.clone()),
        PatchOp::Order { page, id, .. } => (1, page.0.clone(), id.0.clone()),
        PatchOp::Group { page, group } => (2, page.0.clone(), group.id.0.clone()),
        PatchOp::Ungroup { page, id } => (2, page.0.clone(), id.0.clone()),
        PatchOp::PageCreate { page, .. } => (3, String::new(), page.id.0.clone()),
        PatchOp::PageDelete { id } => (3, String::new(), id.0.clone()),
        PatchOp::PageRename { id, .. } => (4, String::new(), id.0.clone()),
        PatchOp::PageMove { id, .. } => (5, String::new(), id.0.clone()),
        PatchOp::PageBackground { id, .. } => (6, String::new(), id.0.clone()),
        PatchOp::PageTools { id, .. } => (11, String::new(), id.0.clone()),
        PatchOp::Slides { .. } => (7, String::new(), String::new()),
        PatchOp::DocumentColors { .. } => (8, String::new(), String::new()),
        PatchOp::Settings { .. } => (9, String::new(), String::new()),
        PatchOp::Properties { .. } => (10, String::new(), String::new()),
    }
}

/// What a remote operation changed on the current page (design D6): the shapes to redraw or
/// remove, and whether the paint order changed.
#[derive(Debug, Default, PartialEq)]
pub struct Effect {
    pub touched: Vec<ShapeId>,
    pub order: bool,
}

/// The shapes of the page `page`, mutable: the working list when it is current.
fn shapes_mut<'a>(doc: &'a mut Document, page: &PageId) -> Option<(&'a mut Vec<Shape>, bool)> {
    let index = doc.pages.iter().position(|p| &p.id == page)?;
    Some(if index == doc.current_page {
        (&mut doc.shapes, true)
    } else {
        (&mut doc.pages[index].shapes, false)
    })
}

/// The groups of the page `page`, mutable: the working list when it is current.
fn groups_mut<'a>(doc: &'a mut Document, page: &PageId) -> Option<&'a mut Vec<Group>> {
    let index = doc.pages.iter().position(|p| &p.id == page)?;
    Some(if index == doc.current_page {
        &mut doc.groups
    } else {
        &mut doc.pages[index].groups
    })
}

/// Applies one operation of a remote patch to `doc` as written, with no rule (design D6): shape
/// and group operations on the page they name, current or parked; page and document operations on
/// the document. An operation on a page or a shape the document does not hold, other than a `put`,
/// changes nothing. The current page stays the same page; a deletion of the current page is the
/// editor's (it changes the current page) and changes nothing here.
pub fn apply_op(doc: &mut Document, op: &PatchOp) -> Effect {
    let mut effect = Effect::default();
    match op {
        PatchOp::Put { page, shape, index } => {
            let Some((shapes, current)) = shapes_mut(doc, page) else {
                return effect;
            };
            if let Some(slot) = shapes.iter_mut().find(|s| s.id == shape.id) {
                *slot = shape.clone();
            } else {
                let at = index.unwrap_or(shapes.len()).min(shapes.len());
                shapes.insert(at, shape.clone());
                effect.order = current;
            }
            if current {
                effect.touched.push(shape.id.clone());
            }
        }
        PatchOp::Delete { page, id } => {
            let Some((shapes, current)) = shapes_mut(doc, page) else {
                return effect;
            };
            if let Some(at) = shapes.iter().position(|s| &s.id == id) {
                shapes.remove(at);
                if current {
                    effect.touched.push(id.clone());
                    effect.order = true;
                }
            }
        }
        PatchOp::Order { page, id, index } => {
            let Some((shapes, current)) = shapes_mut(doc, page) else {
                return effect;
            };
            if let Some(at) = shapes.iter().position(|s| &s.id == id) {
                let shape = shapes.remove(at);
                shapes.insert((*index).min(shapes.len()), shape);
                effect.order = current;
            }
        }
        PatchOp::Group { page, group } => {
            if let Some(groups) = groups_mut(doc, page) {
                match groups.iter_mut().find(|g| g.id == group.id) {
                    Some(slot) => *slot = group.clone(),
                    None => groups.push(group.clone()),
                }
            }
        }
        PatchOp::Ungroup { page, id } => {
            if let Some(groups) = groups_mut(doc, page) {
                groups.retain(|g| &g.id != id);
            }
        }
        PatchOp::PageCreate { page, index } => {
            if doc.pages.iter().any(|p| p.id == page.id) {
                return effect;
            }
            let at = (*index).min(doc.pages.len());
            doc.pages.insert(at, page.clone());
            if doc.current_page >= at {
                doc.current_page += 1;
            }
        }
        PatchOp::PageDelete { id } => {
            if let Some(at) = doc.pages.iter().position(|p| &p.id == id)
                && at != doc.current_page
            {
                doc.pages.remove(at);
                if doc.current_page > at {
                    doc.current_page -= 1;
                }
            }
        }
        PatchOp::PageRename { id, name } => {
            if let Some(page) = doc.pages.iter_mut().find(|p| &p.id == id) {
                page.name.clone_from(name);
            }
        }
        PatchOp::PageMove { id, index } => {
            if let Some(from) = doc.pages.iter().position(|p| &p.id == id) {
                let current = doc.pages[doc.current_page].id.clone();
                let page = doc.pages.remove(from);
                doc.pages.insert((*index).min(doc.pages.len()), page);
                if let Some(at) = doc.pages.iter().position(|p| p.id == current) {
                    doc.current_page = at;
                }
            }
        }
        PatchOp::PageBackground { id, color, slot } => {
            if let Some(page) = doc.pages.iter_mut().find(|p| &p.id == id) {
                page.background.clone_from(color);
                page.background_ref = *slot;
            }
        }
        PatchOp::PageTools { id, hidden } => {
            if let Some(page) = doc.pages.iter_mut().find(|p| &p.id == id) {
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
    effect
}

/// The operations of a patch for what the history applied, read from `doc` as it is now (design
/// D3): in the order of the outbox, page creations first and page deletions last. A shape inserted
/// or moved in the paint order keeps the place its operation gave it, so that the operations replay
/// the changes of the list in their order; a `put` of a shape already put, and any other repeated
/// key, is left out (its record is the current one either way).
pub fn build(doc: &Document, applied: &[Applied]) -> Vec<PatchOp> {
    let mut raw = Vec::new();
    for a in applied {
        build_one(doc, a, &mut raw);
    }
    let mut ops: Vec<PatchOp> = Vec::new();
    for op in raw {
        let k = key(&op);
        let plain_put = matches!(op, PatchOp::Put { index: None, .. });
        let index_op = matches!(
            op,
            PatchOp::Put { index: Some(_), .. } | PatchOp::Order { .. }
        );
        if let Some(at) = ops.iter().rposition(|o| key(o) == k) {
            if plain_put && matches!(ops[at], PatchOp::Put { .. }) {
                continue;
            }
            // A change of the paint order is replayed in sequence; any other key keeps its last
            // operation only.
            if !index_op {
                ops.remove(at);
            }
        }
        ops.push(op);
    }
    let (created, rest): (Vec<PatchOp>, Vec<PatchOp>) = ops
        .into_iter()
        .partition(|o| matches!(o, PatchOp::PageCreate { .. }));
    let (deleted, middle): (Vec<PatchOp>, Vec<PatchOp>) = rest
        .into_iter()
        .partition(|o| matches!(o, PatchOp::PageDelete { .. }));
    created.into_iter().chain(middle).chain(deleted).collect()
}

fn build_one(doc: &Document, a: &Applied, ops: &mut Vec<PatchOp>) {
    match &a.op {
        Op::Create { shape, index } | Op::Delete { shape, index } => {
            let inserted = matches!(a.op, Op::Create { .. }) == a.forward;
            if inserted {
                insert_op(doc, a, &shape.id, *index, ops);
            } else if let Some(page) = &a.page {
                ops.push(PatchOp::Delete {
                    page: page.clone(),
                    id: shape.id.clone(),
                });
            }
        }
        Op::Modify { after, .. } => shape_op(doc, a, &after.id, ops),
        Op::PageShape { page, after, .. } => {
            let a = Applied {
                page: Some(page.clone()),
                ..a.clone()
            };
            shape_op(doc, &a, &after.id, ops);
        }
        Op::Reorder { id, from, to } => {
            let Some(page) = &a.page else { return };
            if let Some((shapes, _)) = content(doc, page)
                && shapes.iter().any(|s| &s.id == id)
            {
                ops.push(PatchOp::Order {
                    page: page.clone(),
                    id: id.clone(),
                    index: if a.forward { *to } else { *from },
                });
            }
        }
        Op::Groups { before, after } => {
            let Some(page) = &a.page else { return };
            let Some((_, groups)) = content(doc, page) else {
                return;
            };
            let mut ids: Vec<board_model::GroupId> = Vec::new();
            for g in before.iter().chain(after) {
                if !(before.contains(g) && after.contains(g)) && !ids.contains(&g.id) {
                    ids.push(g.id.clone());
                }
            }
            for id in ids {
                match groups.iter().find(|g| g.id == id) {
                    Some(group) => ops.push(PatchOp::Group {
                        page: page.clone(),
                        group: group.clone(),
                    }),
                    None => ops.push(PatchOp::Ungroup {
                        page: page.clone(),
                        id,
                    }),
                }
            }
        }
        Op::PageCreate { page, .. } | Op::PageDelete { page, .. } => {
            let created = matches!(a.op, Op::PageCreate { .. }) == a.forward;
            match doc.pages.iter().position(|p| p.id == page.id) {
                Some(index) if created => {
                    let mut page = doc.pages[index].clone();
                    if index == doc.current_page {
                        page.shapes = doc.shapes.clone();
                        page.groups = doc.groups.clone();
                    }
                    ops.push(PatchOp::PageCreate { page, index });
                }
                None if !created => ops.push(PatchOp::PageDelete {
                    id: page.id.clone(),
                }),
                _ => {}
            }
        }
        Op::PageRename { id, .. } => {
            if let Some(page) = doc.pages.iter().find(|p| &p.id == id) {
                ops.push(PatchOp::PageRename {
                    id: id.clone(),
                    name: page.name.clone(),
                });
            }
        }
        Op::PageMove { id, .. } => {
            if let Some(index) = doc.pages.iter().position(|p| &p.id == id) {
                ops.push(PatchOp::PageMove {
                    id: id.clone(),
                    index,
                });
            }
        }
        Op::PageBackground { id, .. } => {
            if let Some(page) = doc.pages.iter().find(|p| &p.id == id) {
                let now = PageBackground::of(page);
                ops.push(PatchOp::PageBackground {
                    id: id.clone(),
                    color: now.color,
                    slot: now.slot,
                });
            }
        }
        Op::PageTools { id, .. } => {
            if let Some(page) = doc.pages.iter().find(|p| &p.id == id) {
                ops.push(PatchOp::PageTools {
                    id: id.clone(),
                    hidden: page.hidden_tools.clone(),
                });
            }
        }
        // The document-level state is compared instead (design D4).
        Op::DocumentColors { .. }
        | Op::Slides { .. }
        | Op::TextSizes { .. }
        | Op::DocumentSettings { .. } => {}
    }
}

/// The current record of the shape `id` on the page of the operation, if the page holds it.
fn current<'a>(doc: &'a Document, a: &Applied, id: &ShapeId) -> Option<(&'a Shape, PageId)> {
    let page = a.page.as_ref()?;
    let (shapes, _) = content(doc, page)?;
    shapes
        .iter()
        .find(|s| &s.id == id)
        .map(|s| (s, page.clone()))
}

/// A `put` of a changed shape as it is now; nothing when the page no longer holds it (a change of a
/// shape another participant deleted is not put back).
fn shape_op(doc: &Document, a: &Applied, id: &ShapeId, ops: &mut Vec<PatchOp>) {
    if let Some((shape, page)) = current(doc, a, id) {
        ops.push(PatchOp::Put {
            page,
            shape: shape.clone(),
            index: None,
        });
    }
}

/// A `put` of an inserted shape as it is now, with the place its operation gave it.
fn insert_op(doc: &Document, a: &Applied, id: &ShapeId, index: usize, ops: &mut Vec<PatchOp>) {
    if let Some((shape, page)) = current(doc, a, id) {
        ops.push(PatchOp::Put {
            page,
            shape: shape.clone(),
            index: Some(index),
        });
    }
}

/// The document-level state an input may change with or without a step (design D4): small values,
/// compared before and after the input.
#[derive(Debug, Clone, PartialEq)]
pub struct Level {
    settings: Settings,
    properties: DocumentState,
    colors: Vec<DocumentColor>,
    slides: Vec<ShapeId>,
}

/// The document-level state of `doc`.
pub fn level(doc: &Document) -> Level {
    Level {
        settings: doc.settings.clone(),
        properties: DocumentState {
            title: doc.meta.title.clone(),
            author: doc.meta.author.clone(),
            description: doc.description.clone(),
            language: doc.language.clone(),
        },
        colors: doc.document_colors.clone(),
        slides: doc.presentation.clone(),
    }
}

/// One operation per part of the document-level state that differs from `before`, with the whole
/// state after (design D4).
pub fn level_ops(before: &Level, doc: &Document) -> Vec<PatchOp> {
    let now = level(doc);
    let mut ops = Vec::new();
    if now.slides != before.slides {
        ops.push(PatchOp::Slides { ids: now.slides });
    }
    if now.colors != before.colors {
        ops.push(PatchOp::DocumentColors { colors: now.colors });
    }
    if now.settings != before.settings {
        ops.push(PatchOp::Settings {
            settings: now.settings,
        });
    }
    if now.properties != before.properties {
        ops.push(PatchOp::Properties {
            properties: now.properties,
        });
    }
    ops
}

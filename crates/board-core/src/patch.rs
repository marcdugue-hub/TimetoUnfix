//! Patches (change `shape-patches`, design D3): the operations of the history an input applied,
//! turned into the operations of a patch, read from the document as it is now.

use board_model::{Document, Group, PageId, PatchOp, Shape};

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

/// The operations of a patch for what the history applied, read from `doc` as it is now.
pub fn build(doc: &Document, applied: &[Applied]) -> Vec<PatchOp> {
    let mut ops = Vec::new();
    for a in applied {
        build_one(doc, a, &mut ops);
    }
    ops
}

fn build_one(doc: &Document, a: &Applied, ops: &mut Vec<PatchOp>) {
    match &a.op {
        Op::Create { shape, .. } | Op::Delete { shape, .. } => shape_op(doc, a, &shape.id, ops),
        Op::Modify { after, .. } => shape_op(doc, a, &after.id, ops),
        Op::PageShape { page, after, .. } => {
            let a = Applied {
                page: Some(page.clone()),
                ..a.clone()
            };
            shape_op(doc, &a, &after.id, ops);
        }
        Op::Reorder { id, .. } => {
            let Some(page) = &a.page else { return };
            if let Some((shapes, _)) = content(doc, page)
                && let Some(index) = shapes.iter().position(|s| &s.id == id)
            {
                ops.push(PatchOp::Order {
                    page: page.clone(),
                    id: id.clone(),
                    index,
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
        Op::DocumentColors { .. } => ops.push(PatchOp::DocumentColors {
            colors: doc.document_colors.clone(),
        }),
        Op::Slides { .. }
        | Op::TextSizes { .. }
        | Op::DocumentSettings { .. }
        | Op::PageShapes { .. } => {}
    }
}

/// A `put` of the shape `id` as it is now on the page of the operation, or a `delete` when the page
/// no longer holds it.
fn shape_op(doc: &Document, a: &Applied, id: &board_model::ShapeId, ops: &mut Vec<PatchOp>) {
    let Some(page) = &a.page else { return };
    let Some((shapes, _)) = content(doc, page) else {
        return;
    };
    ops.push(match shapes.iter().find(|s| &s.id == id) {
        Some(shape) => PatchOp::Put {
            page: page.clone(),
            shape: shape.clone(),
            index: None,
        },
        None => PatchOp::Delete {
            page: page.clone(),
            id: id.clone(),
        },
    });
}

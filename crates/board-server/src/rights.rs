//! The roles of the participants (design D6, D7): what an owner, a guest and a reader may change.
//! Pure functions over the document and the patch.

use board_model::{Document, Patch, PatchOp, ShapeId};

/// The role of a participant on the document it joined (design D6).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Role {
    Owner,
    /// A guest, with the ids of the pages shared with it; `None` shares every page.
    Guest(Option<Vec<String>>),
    /// A reader, with the ids of the pages shared with it (change `guest-links`); `None` shares
    /// every page.
    Reader(Option<Vec<String>>),
}

impl Role {
    /// The role of a join address's query (design D6): `role=owner|guest|reader` and, for a guest,
    /// `pages=<id>,<id>`; no `role` (or an unknown one) is an owner, no `pages` shares every page.
    pub(crate) fn from_query(query: Option<&str>) -> Role {
        let mut role = None;
        let mut pages = None;
        for pair in query.unwrap_or_default().split('&') {
            match pair.split_once('=') {
                Some(("role", value)) => role = Some(value),
                Some(("pages", value)) => {
                    pages = Some(
                        value
                            .split(',')
                            .filter(|p| !p.is_empty())
                            .map(str::to_owned)
                            .collect(),
                    );
                }
                _ => {}
            }
        }
        match role {
            Some("reader") => Role::Reader(None),
            Some("guest") => Role::Guest(pages),
            _ => Role::Owner,
        }
    }

    /// The name of the role in a welcome.
    pub(crate) fn name(&self) -> &'static str {
        match self {
            Role::Owner => "owner",
            Role::Guest(_) => "guest",
            Role::Reader(_) => "reader",
        }
    }
}

/// True when `role` may apply `patch` to the folded `doc` (design D7, the table of rights): an
/// owner changes anything, a reader nothing; a guest changes shapes, groups and the slides of the
/// pages shared with it, and no page nor document part; it never puts, deletes or reorders a shape
/// the document holds locked, nor changes a lock (spec `shape-lock`), and never puts a shape with
/// the id of a shape another page holds (spec `sharing`).
pub(crate) fn allowed(role: &Role, doc: &Document, patch: &Patch) -> bool {
    let shared = match role {
        Role::Owner => return true,
        Role::Reader(_) => return false,
        Role::Guest(shared) => shared,
    };
    let on_shared =
        |page: &board_model::PageId| shared.as_ref().is_none_or(|pages| pages.contains(&page.0));
    let held = |page: &board_model::PageId, id: &board_model::ShapeId| {
        doc.pages
            .iter()
            .find(|p| &p.id == page)
            .and_then(|p| p.shapes.iter().find(|s| &s.id == id))
    };
    let locked = |page, id| held(page, id).is_some_and(|s| s.locked);
    patch.ops.iter().all(|op| match op {
        PatchOp::Put { page, shape, .. } => {
            let was_locked = held(page, &shape.id).is_some_and(|s| s.locked);
            let elsewhere = doc
                .pages
                .iter()
                .any(|p| &p.id != page && p.shapes.iter().any(|s| s.id == shape.id));
            on_shared(page) && !was_locked && !shape.locked && !elsewhere
        }
        PatchOp::Delete { page, id } | PatchOp::Order { page, id, .. } => {
            on_shared(page) && !locked(page, id)
        }
        PatchOp::Group { page, .. } | PatchOp::Ungroup { page, .. } => on_shared(page),
        PatchOp::Slides { ids } => guest_slides(shared.as_deref(), doc, patch, ids).is_some(),
        PatchOp::PageCreate { .. }
        | PatchOp::PageDelete { .. }
        | PatchOp::PageRename { .. }
        | PatchOp::PageMove { .. }
        | PatchOp::PageBackground { .. }
        | PatchOp::PageTools { .. }
        | PatchOp::DocumentColors { .. }
        | PatchOp::Settings { .. }
        | PatchOp::Properties { .. } => false,
    })
}

/// The full sequence of the slides after a guest's `Slides { ids }` of `patch`, or `None` when the
/// guest may not make that change (change `guest-links`, design D5).
///
/// With `old` the guest's view of the sequence and `new` its ids: the slides removed must be frames
/// the same patch deletes, the slides added shapes the same patch puts on a shared page and that
/// the page did not hold, and the other slides keep their order. The full sequence is the stored
/// one without the removed slides whose frame no unshared page holds, each added slide inserted
/// after the nearest slide before it in `new` that the full sequence holds, else before the nearest
/// one after it, else at the end.
pub(crate) fn guest_slides(
    shared: Option<&[String]>,
    doc: &Document,
    patch: &Patch,
    ids: &[ShapeId],
) -> Option<Vec<ShapeId>> {
    use std::collections::BTreeSet;
    let on_shared = |page: &board_model::PageId| shared.is_none_or(|pages| pages.contains(&page.0));
    let held = |page: &board_model::PageId, id: &ShapeId| {
        doc.pages
            .iter()
            .any(|p| &p.id == page && p.shapes.iter().any(|s| &s.id == id))
    };
    let seen: BTreeSet<&ShapeId> = doc
        .pages
        .iter()
        .filter(|p| on_shared(&p.id))
        .flat_map(|p| p.shapes.iter().map(|s| &s.id))
        .collect();
    let deleted: BTreeSet<&ShapeId> = patch
        .ops
        .iter()
        .filter_map(|op| match op {
            PatchOp::Delete { page, id } if on_shared(page) => Some(id),
            _ => None,
        })
        .collect();
    let put: BTreeSet<&ShapeId> = patch
        .ops
        .iter()
        .filter_map(|op| match op {
            PatchOp::Put { page, shape, .. } if on_shared(page) && !held(page, &shape.id) => {
                Some(&shape.id)
            }
            _ => None,
        })
        .collect();
    let old: Vec<&ShapeId> = doc
        .presentation
        .iter()
        .filter(|id| seen.contains(id))
        .collect();
    let new: Vec<&ShapeId> = ids.iter().collect();
    if new.iter().collect::<BTreeSet<_>>().len() != new.len() {
        return None;
    }
    let removed: Vec<&ShapeId> = old.iter().copied().filter(|id| !new.contains(id)).collect();
    let added: Vec<&ShapeId> = new.iter().copied().filter(|id| !old.contains(id)).collect();
    if !removed.iter().all(|id| deleted.contains(id)) || !added.iter().all(|id| put.contains(id)) {
        return None;
    }
    let kept_old: Vec<&ShapeId> = old
        .iter()
        .copied()
        .filter(|id| !removed.contains(id))
        .collect();
    let kept_new: Vec<&ShapeId> = new
        .iter()
        .copied()
        .filter(|id| !added.contains(id))
        .collect();
    if kept_old != kept_new {
        return None;
    }
    let unseen = |id: &ShapeId| {
        doc.pages
            .iter()
            .any(|p| !on_shared(&p.id) && p.shapes.iter().any(|s| &s.id == id))
    };
    let mut full: Vec<ShapeId> = doc
        .presentation
        .iter()
        .filter(|id| !removed.contains(id) || unseen(id))
        .cloned()
        .collect();
    for (i, id) in new.iter().enumerate() {
        if !added.contains(id) {
            continue;
        }
        let place = |anchor: &&ShapeId| full.iter().position(|f| f == *anchor);
        let at = new[..i]
            .iter()
            .rev()
            .find_map(place)
            .map(|p| p + 1)
            .or_else(|| new[i + 1..].iter().find_map(place))
            .unwrap_or(full.len());
        full.insert(at, (*id).clone());
    }
    Some(full)
}

/// `patch` as it applies (design D5): a guest's slides rewritten into the full sequence; any
/// other patch unchanged. Called once `allowed` accepted it.
pub(crate) fn rewritten(role: &Role, doc: &Document, patch: &Patch) -> Patch {
    let Role::Guest(shared) = role else {
        return patch.clone();
    };
    let ops = patch
        .ops
        .iter()
        .map(|op| match op {
            PatchOp::Slides { ids } => PatchOp::Slides {
                ids: guest_slides(shared.as_deref(), doc, patch, ids)
                    .unwrap_or_else(|| ids.clone()),
            },
            other => other.clone(),
        })
        .collect();
    Patch {
        ops,
        ..patch.clone()
    }
}

#[cfg(test)]
mod tests {
    use super::guest_slides;
    use board_model::{Document, Page, PageId, Patch, PatchOp, Shape, ShapeId};
    use serde_json::json;

    fn frame(id: &str) -> Shape {
        serde_json::from_value(json!({
            "id": id, "kind": "frame", "x": 0.0, "y": 0.0, "w": 320.0, "h": 180.0
        }))
        .expect("a frame")
    }

    fn page(id: &str, frames: &[&str]) -> Page {
        Page {
            id: PageId::new(id),
            name: id.to_owned(),
            shapes: frames.iter().map(|f| frame(f)).collect(),
            groups: Vec::new(),
            background: None,
            background_ref: None,
            hidden_tools: Default::default(),
        }
    }

    fn ids(list: &[&str]) -> Vec<ShapeId> {
        list.iter().map(|s| ShapeId::new(s)).collect()
    }

    /// A folded document of the pages `a` (not shared) and `b` (shared), their frames, and the
    /// presentation `slides`.
    fn doc(a: &[&str], b: &[&str], slides: &[&str]) -> Document {
        let mut doc = board_model::patch::fold(Document::default());
        doc.pages = vec![page("a", a), page("b", b)];
        doc.presentation = ids(slides);
        doc
    }

    fn shared() -> Vec<String> {
        vec!["b".to_owned()]
    }

    fn put(id: &str) -> PatchOp {
        PatchOp::Put {
            page: PageId::new("b"),
            shape: frame(id),
            index: None,
        }
    }

    fn delete(id: &str) -> PatchOp {
        PatchOp::Delete {
            page: PageId::new("b"),
            id: ShapeId::new(id),
        }
    }

    fn slides_of(ops: Vec<PatchOp>, doc: &Document) -> Option<Vec<ShapeId>> {
        let patch = Patch {
            v: board_model::PATCH_VERSION,
            author: None,
            base: 0,
            ops,
        };
        let new = patch
            .ops
            .iter()
            .find_map(|op| match op {
                PatchOp::Slides { ids } => Some(ids.clone()),
                _ => None,
            })
            .expect("a slides operation");
        guest_slides(Some(&shared()), doc, &patch, &new)
    }

    #[test]
    fn a_frame_added_by_the_guest_keeps_the_slides_it_does_not_see() {
        let doc = doc(&["fa"], &["fb"], &["fa", "fb"]);
        let ops = vec![
            put("fc"),
            PatchOp::Slides {
                ids: ids(&["fb", "fc"]),
            },
        ];
        assert_eq!(slides_of(ops, &doc), Some(ids(&["fa", "fb", "fc"])));
    }

    #[test]
    fn a_frame_deleted_by_the_guest_takes_its_slide_only() {
        let doc = doc(&["fa"], &["fb"], &["fa", "fb"]);
        let ops = vec![delete("fb"), PatchOp::Slides { ids: Vec::new() }];
        assert_eq!(slides_of(ops, &doc), Some(ids(&["fa"])));
    }

    #[test]
    fn a_reorder_by_the_guest_is_refused() {
        let doc = doc(&["fa"], &["fb1", "fb2"], &["fa", "fb1", "fb2"]);
        let ops = vec![PatchOp::Slides {
            ids: ids(&["fb2", "fb1"]),
        }];
        assert_eq!(slides_of(ops, &doc), None);
    }

    #[test]
    fn a_slide_added_without_its_frame_is_refused() {
        let doc = doc(&["fa"], &["fb1", "fb2"], &["fa", "fb1"]);
        let ops = vec![PatchOp::Slides {
            ids: ids(&["fb1", "fb2"]),
        }];
        assert_eq!(slides_of(ops, &doc), None);
    }

    #[test]
    fn a_slide_removed_without_its_frame_deleted_is_refused() {
        let doc = doc(&["fa"], &["fb1", "fb2"], &["fa", "fb1", "fb2"]);
        let ops = vec![PatchOp::Slides { ids: ids(&["fb1"]) }];
        assert_eq!(slides_of(ops, &doc), None);
    }

    #[test]
    fn a_guest_cannot_reuse_an_id_its_delete_keeps_the_slide_of_an_unshared_page() {
        // "fx" is held by the unshared page `a` and by the shared page `b`.
        let doc = doc(&["fx"], &["fx"], &["fx"]);
        let ops = vec![delete("fx"), PatchOp::Slides { ids: Vec::new() }];
        assert_eq!(slides_of(ops, &doc), Some(ids(&["fx"])));
    }

    #[test]
    fn the_undo_of_a_deletion_puts_the_slide_back_at_its_old_place() {
        // fb1 was between fa and fb2; the guest deleted it, then undoes the deletion.
        let doc = doc(&["fa"], &["fb2"], &["fa", "fb2"]);
        let ops = vec![
            put("fb1"),
            PatchOp::Slides {
                ids: ids(&["fb1", "fb2"]),
            },
        ];
        assert_eq!(slides_of(ops, &doc), Some(ids(&["fa", "fb1", "fb2"])));
    }
}

//! The roles of the participants (design D6, D7): what an owner, a guest and a reader may change.
//! Pure functions over the document and the patch.

use board_model::{Document, Patch, PatchOp};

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
/// the document holds locked, nor changes a lock (spec `shape-lock`).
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
            on_shared(page) && !was_locked && !shape.locked
        }
        PatchOp::Delete { page, id } | PatchOp::Order { page, id, .. } => {
            on_shared(page) && !locked(page, id)
        }
        PatchOp::Group { page, .. } | PatchOp::Ungroup { page, .. } => on_shared(page),
        PatchOp::Slides { .. } => true,
        PatchOp::PageCreate { .. }
        | PatchOp::PageDelete { .. }
        | PatchOp::PageRename { .. }
        | PatchOp::PageMove { .. }
        | PatchOp::PageBackground { .. }
        | PatchOp::DocumentColors { .. }
        | PatchOp::Settings { .. }
        | PatchOp::Properties { .. } => false,
    })
}

//! The checks of a patch that do not depend on the participant (design D7): its version, the kinds
//! of the shapes it puts, and the number of shapes the document would hold after it.

use std::collections::HashSet;

use board_model::{Document, PATCH_VERSION, Patch, PatchOp, definition};

/// `Ok` when `patch` may apply to the folded `doc`, else the code of the refusal: `bad-version`,
/// `bad-shape` (a kind outside the shape table) or `too-many-shapes` (more than `max_shapes`
/// after it).
pub(crate) fn validate(
    doc: &Document,
    patch: &Patch,
    max_shapes: usize,
) -> Result<(), &'static str> {
    if patch.v != PATCH_VERSION {
        return Err("bad-version");
    }
    let known = |kind| definition(kind).is_some();
    for op in &patch.ops {
        let fine = match op {
            PatchOp::Put { shape, .. } => known(&shape.kind),
            PatchOp::PageCreate { page, .. } => page.shapes.iter().all(|s| known(&s.kind)),
            _ => true,
        };
        if !fine {
            return Err("bad-shape");
        }
    }
    if shapes_after(doc, patch) > max_shapes {
        return Err("too-many-shapes");
    }
    Ok(())
}

/// The number of shapes `doc` would hold after `patch`, counted from its operations.
fn shapes_after(doc: &Document, patch: &Patch) -> usize {
    let mut held: HashSet<(&str, &str)> = doc
        .pages
        .iter()
        .flat_map(|p| p.shapes.iter().map(|s| (p.id.0.as_str(), s.id.0.as_str())))
        .collect();
    let mut pages: HashSet<&str> = doc.pages.iter().map(|p| p.id.0.as_str()).collect();
    for op in &patch.ops {
        match op {
            PatchOp::Put { page, shape, .. } if pages.contains(page.0.as_str()) => {
                held.insert((&page.0, &shape.id.0));
            }
            PatchOp::Delete { page, id } => {
                held.remove(&(page.0.as_str(), id.0.as_str()));
            }
            PatchOp::PageCreate { page, .. } if pages.insert(&page.id.0) => {
                held.extend(
                    page.shapes
                        .iter()
                        .map(|s| (page.id.0.as_str(), s.id.0.as_str())),
                );
            }
            PatchOp::PageDelete { id } if pages.len() > 1 && pages.remove(id.0.as_str()) => {
                held.retain(|(page, _)| *page != id.0);
            }
            _ => {}
        }
    }
    held.len()
}

//! Targeting (change `agent-commands`, design D5): an element of the current page named by its id,
//! its label, or a path of labels.

use board_model::{Document, Shape, ShapeId};

use crate::commands::{Candidate, CommandError, ErrorCode};
use crate::richtext;

/// The most candidates a `notFound` lists.
const MAX_NEAR: usize = 10;

/// The label of a shape (design D5): the plain text of its text, the runs of each paragraph
/// concatenated and the paragraphs joined by one space, trimmed, every run of white space read as
/// one space. `None` for a shape with no text.
pub fn label(shape: &Shape) -> Option<String> {
    // The label of a frame is its name (change `agent-commands-board`, design D15).
    let Some(text) = shape.text.as_deref() else {
        let name = shape
            .name
            .as_deref()?
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        return (!name.is_empty()).then_some(name);
    };
    let plain = richtext::read(text)
        .paragraphs
        .iter()
        .map(|p| p.runs.iter().map(|r| r.text.as_str()).collect::<String>())
        .collect::<Vec<_>>()
        .join(" ");
    let label = plain.split_whitespace().collect::<Vec<_>>().join(" ");
    (!label.is_empty()).then_some(label)
}

/// A label or a segment of a path as it is compared: white space folded, lower case.
fn key(text: &str) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// The ancestors of a shape, from its parent up to the root.
fn ancestors<'a>(doc: &'a Document, shape: &'a Shape) -> Vec<&'a Shape> {
    let mut out = Vec::new();
    let mut current = shape;
    while let Some(parent) = current.parent.as_ref().and_then(|p| doc.find(p)) {
        // A hand-edited file could hold a cycle; the paint order bounds the walk.
        if out.len() > doc.shapes.len() {
            break;
        }
        out.push(parent);
        current = parent;
    }
    out
}

/// The path of a shape: the labels of its labelled ancestors and its own, from the root, joined by
/// `/`; its id stands for an unlabelled shape itself.
pub fn path(doc: &Document, shape: &Shape) -> String {
    let mut parts: Vec<String> = ancestors(doc, shape)
        .into_iter()
        .rev()
        .filter_map(label)
        .collect();
    parts.push(label(shape).unwrap_or_else(|| shape.id.0.clone()));
    parts.join("/")
}

/// The candidate a shape is in an error.
pub fn candidate(doc: &Document, shape: &Shape) -> Candidate {
    Candidate {
        id: shape.id.0.clone(),
        path: path(doc, shape),
    }
}

/// True when the shape's label matches `segment`.
fn matches(shape: &Shape, segment: &str) -> bool {
    label(shape).is_some_and(|l| key(&l) == segment)
}

/// The shapes a path of labels names: the label of each matches the last segment and its
/// ancestors match the earlier ones in order, each an ancestor of the next.
fn by_path<'a>(doc: &'a Document, segments: &[String]) -> Vec<&'a Shape> {
    let Some((last, earlier)) = segments.split_last() else {
        return Vec::new();
    };
    doc.shapes
        .iter()
        .filter(|s| matches(s, last))
        .filter(|s| {
            // The ancestors from the nearest up; the earlier segments are matched from the last.
            let mut wanted = earlier.iter().rev().peekable();
            for a in ancestors(doc, s) {
                if wanted.peek().is_some_and(|w| matches(a, w)) {
                    wanted.next();
                }
            }
            wanted.peek().is_none()
        })
        .collect()
}

/// The element of the current page that `reference` names, or the error that says why none or
/// several do. `pointer` is the JSON Pointer of the reference in the command.
pub fn resolve(doc: &Document, reference: &str, pointer: &str) -> Result<ShapeId, CommandError> {
    if let Some(s) = doc.shapes.iter().find(|s| s.id.0 == reference) {
        return Ok(s.id.clone());
    }
    let whole = key(reference);
    let mut found: Vec<&Shape> = doc.shapes.iter().filter(|s| matches(s, &whole)).collect();
    let segments: Vec<String> = reference.split('/').map(key).collect();
    if found.is_empty() && segments.len() > 1 {
        found = by_path(doc, &segments);
    }
    match found.as_slice() {
        [one] => Ok(one.id.clone()),
        [] => {
            let last = segments.last().cloned().unwrap_or_default();
            let near: Vec<Candidate> = doc
                .shapes
                .iter()
                .filter(|s| !last.is_empty() && label(s).is_some_and(|l| key(&l).contains(&last)))
                .take(MAX_NEAR)
                .map(|s| candidate(doc, s))
                .collect();
            let mut error = CommandError::new(
                ErrorCode::NotFound,
                &format!(
                    "{reference} matches no element of the current page; use an id, a label or a path such as Acme/Payments (describe lists them)."
                ),
                pointer,
            );
            error.candidates = near;
            Err(error)
        }
        several => {
            let candidates: Vec<Candidate> = several.iter().map(|s| candidate(doc, s)).collect();
            let paths: Vec<&str> = candidates.iter().map(|c| c.path.as_str()).collect();
            let mut error = CommandError::new(
                ErrorCode::Ambiguous,
                &format!(
                    "{reference} matches {} elements; use one of the paths {} or an id.",
                    several.len(),
                    paths.join(", ")
                ),
                pointer,
            );
            error.candidates = candidates;
            Err(error)
        }
    }
}

/// The page a page command names (change `agent-commands-board`, design D11): the page of that
/// id, otherwise the pages whose name matches as a label does. None is `notFound` with every page
/// as a candidate, several `ambiguous` with the matches. Returns the id of the page.
pub fn resolve_page(
    doc: &Document,
    reference: &str,
    pointer: &str,
) -> Result<String, CommandError> {
    if let Some(p) = doc.pages.iter().find(|p| p.id.0 == reference) {
        return Ok(p.id.0.clone());
    }
    let wanted = key(reference);
    let as_candidate = |p: &board_model::Page| Candidate {
        id: p.id.0.clone(),
        path: p.name.clone(),
    };
    let found: Vec<&board_model::Page> = doc
        .pages
        .iter()
        .filter(|p| key(&p.name) == wanted)
        .collect();
    match found.as_slice() {
        [one] => Ok(one.id.0.clone()),
        [] => {
            let mut error = CommandError::new(
                ErrorCode::NotFound,
                &format!(
                    "{reference} matches no page; name a page by its id or its name (describe lists them)."
                ),
                pointer,
            );
            error.candidates = doc.pages.iter().map(as_candidate).collect();
            Err(error)
        }
        several => {
            let mut error = CommandError::new(
                ErrorCode::Ambiguous,
                &format!(
                    "{reference} matches {} pages; name one by its id.",
                    several.len()
                ),
                pointer,
            );
            error.candidates = several.iter().map(|p| as_candidate(p)).collect();
            Err(error)
        }
    }
}

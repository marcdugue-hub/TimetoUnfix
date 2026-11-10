//! The text a copy puts on the system clipboard (clipboard, design D4): a small JSON object with
//! a mark that identifies this application, its own version, and the copied shapes.
//!
//! It is not a file and is not versioned with `.ttufx`. A clipboard is untrusted input, so reading
//! is strict: anything that is not a whole, valid copy is refused as a whole, and the caller
//! ignores it.

use std::collections::BTreeSet;

use board_model::{Fragment, Group, Shape, definition};
use serde::Serialize;
use serde_json::Value;

const MARK: &str = "clipboard";
/// The version of the clipboard format. A text of another version is not read.
pub const VERSION: u32 = 1;
/// A copy with more shapes than this is not a copy of this application.
pub const MAX_SHAPES: usize = 10_000;

#[derive(Serialize)]
struct Text<'a> {
    ttufx: &'a str,
    version: u32,
    shapes: &'a [Shape],
    /// The groups whose children are all inside the copy. Written only when there is one, so a
    /// copy of a plain shape is the same text as before.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    groups: &'a Vec<Group>,
}

/// The clipboard text of a fragment. The same fragment always gives the same bytes. It holds
/// no document id, no setting and no history: only the shapes.
pub fn write(fragment: &Fragment) -> String {
    serde_json::to_string(&Text {
        ttufx: MARK,
        version: VERSION,
        shapes: &fragment.shapes,
        groups: &fragment.groups,
    })
    .expect("a fragment serializes")
}

/// True when the text claims to be a copy of this application: a JSON object whose `ttufx` is the
/// mark, whatever else it holds, or, for a text that is not JSON (a copy cut in the middle), a
/// text that opens as a copy does, `{"ttufx":"clipboard"`. Cheap and total: it builds nothing and
/// never fails. Whether the copy can be read is `read`'s question.
pub fn is_marked(text: &str) -> bool {
    if let Ok(value) = serde_json::from_str::<Value>(text) {
        return value.get("ttufx").and_then(Value::as_str) == Some(MARK);
    }
    opens_as_a_copy(text)
}

fn opens_as_a_copy(text: &str) -> bool {
    let rest = text.trim_start();
    let Some(rest) = rest.strip_prefix('{') else {
        return false;
    };
    let Some(rest) = rest.trim_start().strip_prefix("\"ttufx\"") else {
        return false;
    };
    let Some(rest) = rest.trim_start().strip_prefix(':') else {
        return false;
    };
    rest.trim_start().starts_with(&format!("\"{MARK}\""))
}

/// The fragment a clipboard text holds, or `None` when the text is not a valid copy of this
/// application: a wrong or missing mark, another version, a kind with no definition, a number
/// that is not finite, two shapes with one id, too many shapes, or text that is not JSON. A
/// `parent` that is not one of the shapes of the fragment is dropped.
pub fn read(text: &str) -> Option<Fragment> {
    let value: Value = serde_json::from_str(text).ok()?;
    let object = value.as_object()?;
    if object.get("ttufx")?.as_str()? != MARK
        || object.get("version")?.as_u64()? != u64::from(VERSION)
    {
        return None;
    }
    let listed = object.get("shapes")?.as_array()?;
    if listed.len() > MAX_SHAPES {
        return None;
    }
    let mut shapes = Vec::with_capacity(listed.len());
    for item in listed {
        let shape: Shape = serde_json::from_value(item.clone()).ok()?;
        let numbers = [shape.x, shape.y, shape.w, shape.h];
        let angle_ok = shape.angle.is_none_or(f64::is_finite);
        if definition(&shape.kind).is_none() || !numbers.iter().all(|n| n.is_finite()) || !angle_ok
        {
            return None;
        }
        shapes.push(shape);
    }
    let mut ids = BTreeSet::new();
    if !shapes.iter().all(|s| ids.insert(s.id.clone())) {
        return None;
    }
    // The groups of the copy, under ids local to it. A malformed group refuses the whole text.
    let listed_groups = match object.get("groups") {
        None => Vec::new(),
        Some(_) => object.get("groups")?.as_array()?.clone(),
    };
    let mut groups = Vec::with_capacity(listed_groups.len());
    for item in listed_groups {
        groups.push(serde_json::from_value::<Group>(item).ok()?);
    }
    let mut group_ids = BTreeSet::new();
    if !groups.iter().all(|g| group_ids.insert(g.id.clone())) {
        return None;
    }
    crate::drop_foreign_numbers(&mut shapes);
    crate::drop_foreign_assets(&mut shapes);
    for shape in &mut shapes {
        if shape.parent.as_ref().is_some_and(|p| !ids.contains(p)) {
            shape.parent = None;
        }
        if shape.group.as_ref().is_some_and(|g| !group_ids.contains(g)) {
            shape.group = None;
        }
        // An end of a connector that names a shape the copy does not hold is a free end at its
        // point; the copy is not refused for it (connectors-model, design D10).
        if let Some(c) = shape.connector.as_mut() {
            for end in [&mut c.from, &mut c.to] {
                if end.shape.as_ref().is_some_and(|s| !ids.contains(s)) {
                    end.shape = None;
                    end.anchor = None;
                }
            }
        }
    }
    // A group whose parent is not part of the copy is a root group.
    for group in &mut groups {
        if group
            .parent
            .as_ref()
            .is_some_and(|p| !group_ids.contains(p))
        {
            group.parent = None;
        }
    }
    Some(Fragment { shapes, groups })
}

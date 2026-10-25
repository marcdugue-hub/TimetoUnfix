//! The text a copy puts on the system clipboard (clipboard, design D4): a small JSON object with
//! a mark that identifies this application, its own version, and the copied shapes.
//!
//! It is not a file and is not versioned with `.ttufx`. A clipboard is untrusted input, so reading
//! is strict: anything that is not a whole, valid copy is refused as a whole, and the caller
//! ignores it.

use std::collections::BTreeSet;

use board_model::{Fragment, Shape, definition};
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
}

/// The clipboard text of a fragment. The same fragment always gives the same bytes. It holds
/// no document id, no setting and no history: only the shapes.
pub fn write(fragment: &Fragment) -> String {
    serde_json::to_string(&Text {
        ttufx: MARK,
        version: VERSION,
        shapes: &fragment.shapes,
    })
    .expect("a fragment serializes")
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
        let numbers = [shape.x, shape.y, shape.w, shape.h, shape.rotation];
        if definition(&shape.kind).is_none() || !numbers.iter().all(|n| n.is_finite()) {
            return None;
        }
        shapes.push(shape);
    }
    let mut ids = BTreeSet::new();
    if !shapes.iter().all(|s| ids.insert(s.id.clone())) {
        return None;
    }
    for shape in &mut shapes {
        if shape.parent.as_ref().is_some_and(|p| !ids.contains(p)) {
            shape.parent = None;
        }
    }
    Some(Fragment {
        shapes,
        groups: Vec::new(),
    })
}

//! Data model of the unFIX board: shapes in paint order and the document settings.
//!
//! This crate is data and nothing else (foundations, design D1): `serde` for reading and
//! writing, no behavior that interprets a role, no math library. Rules live in `board-core`,
//! the file format in `board-file`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

pub mod definitions;

pub use definitions::{Definitions, Primitive, Role, ShapeDef, Size, Style, definition};

/// Stable identifier of a shape. Ids come from the seeded document, never from a random source.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct ShapeId(pub String);

impl ShapeId {
    pub fn new(id: &str) -> Self {
        Self(id.to_owned())
    }
}

/// Key of a kind of shape: a plain string in the document, looked up in the table of
/// definitions (`definitions`). The core reads the role and the primitive of the definition,
/// never the key.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(transparent)]
pub struct KindId(pub String);

impl KindId {
    pub fn new(key: &str) -> Self {
        Self(key.to_owned())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// A shape. Positions are absolute document coordinates; `parent` only records membership.
/// The box is placed at `(x, y)` and rotated about that point.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Shape {
    pub id: ShapeId,
    pub kind: KindId,
    #[serde(default)]
    pub parent: Option<ShapeId>,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    #[serde(default)]
    pub rotation: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// The Base non-overlap rule (B1 in `unfix/17-regles-implicites.md`), on by default.
    pub non_overlap: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self { non_overlap: true }
    }
}

/// The document: shapes in paint order (first is drawn first, so it is at the back).
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub shapes: Vec<Shape>,
    #[serde(default)]
    pub settings: Settings,
}

impl Document {
    pub fn find(&self, id: &ShapeId) -> Option<&Shape> {
        self.shapes.iter().find(|s| &s.id == id)
    }

    pub fn find_mut(&mut self, id: &ShapeId) -> Option<&mut Shape> {
        self.shapes.iter_mut().find(|s| &s.id == id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shape(id: &str, kind: &str, parent: Option<&str>) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: parent.map(ShapeId::new),
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
            rotation: 0.0,
        }
    }

    #[test]
    fn records_keep_paint_order() {
        let doc = Document {
            shapes: vec![
                shape("b", "base", None),
                shape("a", "base", None),
                shape("m", "crewBar", Some("a")),
            ],
            settings: Settings::default(),
        };
        let ids: Vec<&str> = doc.shapes.iter().map(|s| s.id.0.as_str()).collect();
        assert_eq!(ids, ["b", "a", "m"]);
    }

    #[test]
    fn non_overlap_is_on_by_default_and_missing_fields_take_defaults() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[{"id":"a","kind":"base","x":0,"y":0,"w":10,"h":10}]}"#,
        )
        .unwrap();
        assert!(doc.settings.non_overlap);
        assert_eq!(doc.shapes[0].rotation, 0.0);
        assert_eq!(doc.shapes[0].parent, None);
    }
}

//! Document model: shapes in paint order and the document settings.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

/// Stable identifier of a shape. Ids come from the seeded document, never from a random source.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct ShapeId(pub String);

impl ShapeId {
    pub fn new(id: &str) -> Self {
        Self(id.to_owned())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum ShapeKind {
    /// Ellipse outline with no fill, inscribed in its box.
    Base,
    /// Rectangle (placeholder for a Crew bar).
    CrewBar,
}

/// A shape. Positions are absolute document coordinates; `parent` only records membership.
/// The box is placed at `(x, y)` and rotated about that point.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Shape {
    pub id: ShapeId,
    pub kind: ShapeKind,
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

    /// Members of a Base, in paint order.
    pub fn members_of<'a>(&'a self, base: &'a ShapeId) -> impl Iterator<Item = &'a Shape> + 'a {
        self.shapes
            .iter()
            .filter(move |s| s.parent.as_ref() == Some(base))
    }

    /// The Base a shape belongs to: itself when it is a Base, its parent otherwise.
    pub fn owner_of(&self, shape: &Shape) -> Option<ShapeId> {
        match shape.kind {
            ShapeKind::Base => Some(shape.id.clone()),
            ShapeKind::CrewBar => shape.parent.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shape(id: &str, kind: ShapeKind, parent: Option<&str>) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind,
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
                shape("b", ShapeKind::Base, None),
                shape("a", ShapeKind::Base, None),
                shape("m", ShapeKind::CrewBar, Some("a")),
            ],
            settings: Settings::default(),
        };
        let ids: Vec<&str> = doc.shapes.iter().map(|s| s.id.0.as_str()).collect();
        assert_eq!(ids, ["b", "a", "m"]);
    }

    #[test]
    fn members_and_owner() {
        let doc = Document {
            shapes: vec![
                shape("a", ShapeKind::Base, None),
                shape("m1", ShapeKind::CrewBar, Some("a")),
                shape("m2", ShapeKind::CrewBar, Some("b")),
            ],
            settings: Settings::default(),
        };
        let a = ShapeId::new("a");
        let members: Vec<&str> = doc.members_of(&a).map(|s| s.id.0.as_str()).collect();
        assert_eq!(members, ["m1"]);
        assert_eq!(doc.owner_of(doc.find(&a).unwrap()), Some(a.clone()));
        assert_eq!(
            doc.owner_of(doc.find(&ShapeId::new("m1")).unwrap()),
            Some(a)
        );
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

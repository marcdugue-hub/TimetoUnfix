//! Data model of the unFIX board: shapes in paint order and the document settings.
//!
//! This crate is data and nothing else (foundations, design D1): `serde` for reading and
//! writing, no behavior that interprets a role, no math library. Rules live in `board-core`,
//! the file format in `board-file`.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

pub mod definitions;

pub use definitions::{
    Definitions, Family, IconAnchor, IconSpec, Insets, Primitive, ResizeSpec, Role, ShapeDef, Size,
    Style, TextAlign, TextSpec, definition,
};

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
    /// The text of the shape, in the format of `board-core/src/richtext.rs`. The model holds
    /// the string and nothing else about it. A shape without text writes no field, so that
    /// documents written before text existed read and write back unchanged.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// The Base non-overlap rule (B1 in `unfix/17-regles-implicites.md`), on by default.
    pub non_overlap: bool,
    /// The member resize rule: a resized Crew or Forum stops at contact with another Base (B2).
    /// On by default, and independent of `non_overlap`.
    #[serde(default = "enabled")]
    pub member_non_overlap: bool,
}

fn enabled() -> bool {
    true
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            non_overlap: true,
            member_non_overlap: true,
        }
    }
}

/// A binary file the document carries (an image or an SVG), declared by its identity: the
/// lowercase hexadecimal SHA-256 of its bytes. The bytes themselves are not part of the document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct AssetRef {
    pub id: String,
    /// Media type, for example `image/png`.
    pub mime: String,
    /// Size in bytes.
    pub size: u64,
}

/// What the file records about itself. It lives in the manifest of the file and not in the
/// document JSON, so that no information has two homes. All optional, never invented.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Meta {
    /// ISO 8601 UTC time of the first save, kept by every later save.
    pub created_at: Option<String>,
    pub author: Option<String>,
    pub title: Option<String>,
}

/// The document: shapes in paint order (first is drawn first, so it is at the back).
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub shapes: Vec<Shape>,
    #[serde(default)]
    pub settings: Settings,
    /// Counter that issues the ids of new shapes. It only goes up.
    #[serde(default)]
    pub next_id: u64,
    /// Declared assets, sorted by id.
    #[serde(default)]
    pub assets: Vec<AssetRef>,
    /// Written to and read from the manifest of the file, never the document JSON.
    #[serde(skip)]
    pub meta: Meta,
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
            text: None,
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
            ..Document::default()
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

    #[test]
    fn member_non_overlap_is_on_by_default_and_independent_of_the_base_rule() {
        assert!(Settings::default().member_non_overlap);
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert!(doc.settings.member_non_overlap);
        // A document saved before the setting existed has the Base rule only.
        let doc: Document =
            serde_json::from_str(r#"{"shapes":[],"settings":{"nonOverlap":false}}"#).unwrap();
        assert!(!doc.settings.non_overlap);
        assert!(doc.settings.member_non_overlap);
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":false}}"#,
        )
        .unwrap();
        assert!(doc.settings.non_overlap);
        assert!(!doc.settings.member_non_overlap);
        let json = serde_json::to_string(&doc.settings).unwrap();
        assert!(json.contains(r#""memberNonOverlap":false"#), "{json}");
    }

    #[test]
    fn a_document_without_counter_assets_or_meta_reads_with_defaults() {
        let doc: Document = serde_json::from_str(r#"{"shapes":[]}"#).unwrap();
        assert_eq!(doc.next_id, 0);
        assert!(doc.assets.is_empty());
        assert_eq!(doc.meta, Meta::default());
    }

    #[test]
    fn the_counter_and_the_assets_are_written_and_the_meta_is_not() {
        let doc = Document {
            next_id: 3,
            assets: vec![AssetRef {
                id: "ab".to_owned(),
                mime: "image/png".to_owned(),
                size: 4,
            }],
            meta: Meta {
                created_at: Some("2026-01-01T00:00:00Z".to_owned()),
                author: Some("Ada".to_owned()),
                title: Some("Plan".to_owned()),
            },
            ..Document::default()
        };
        let json = serde_json::to_string(&doc).unwrap();
        assert!(json.contains(r#""nextId":3"#), "{json}");
        assert!(
            json.contains(r#""assets":[{"id":"ab","mime":"image/png","size":4}]"#),
            "{json}"
        );
        for absent in ["meta", "author", "title", "createdAt", "Ada"] {
            assert!(!json.contains(absent), "{json} holds {absent}");
        }
    }

    #[test]
    fn a_shape_has_no_text_by_default_and_an_old_document_reads() {
        let doc: Document = serde_json::from_str(
            r#"{"shapes":[{"id":"a","kind":"base","x":0,"y":0,"w":10,"h":10,"rotation":0}]}"#,
        )
        .unwrap();
        assert_eq!(doc.shapes[0].text, None);
    }

    #[test]
    fn a_shape_without_text_writes_no_text_field() {
        let json = serde_json::to_string(&shape("a", "postIt", None)).unwrap();
        assert!(!json.contains("text"), "{json}");
    }

    #[test]
    fn a_text_round_trips_exactly_with_its_numbers() {
        let mut s = shape("a", "postIt", None);
        s.x = 0.1 + 0.2;
        s.h = 233.33333333333334;
        s.text = Some("# Titre\n::center:: **gras** \u{1F600} \\ \"q\"".to_owned());
        let json = serde_json::to_string(&s).unwrap();
        let back: Shape = serde_json::from_str(&json).unwrap();
        assert_eq!(back, s);
        assert_eq!(back.x.to_bits(), s.x.to_bits());
        assert_eq!(back.h.to_bits(), s.h.to_bits());
    }
}

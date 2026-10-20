//! The table of definitions: what each kind of shape is, as data (foundations, design D2).
//!
//! The behavior reads the `role` and the `primitive` of a definition, never its key, so that a
//! new kind is a new row and no change to the rules of interaction.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::KindId;

/// What a shape does in the rules.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub enum Role {
    /// A Base: hit by its outline, carries members, owns a footprint.
    Container,
    /// Hit on its whole surface, belongs to a Base, adds to that Base's footprint.
    Member,
    /// Hit on its whole surface, no parent, no footprint.
    Free,
}

/// The geometric figure inscribed in the box of a shape.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Primitive {
    Ellipse,
    RoundedRect { radius: f64 },
    Rect,
}

/// A width and a height, in document units.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Size {
    pub w: f64,
    pub h: f64,
}

/// How a kind is drawn. Colors are CSS colors; `fill` is `None` for an outline.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Style {
    pub fill: Option<&'static str>,
    pub stroke: &'static str,
    pub stroke_width: f64,
    /// SVG dash pattern of the outline, or `None` for a solid line.
    pub dash: Option<&'static str>,
}

/// How the text of a kind is fitted to its box (rich-post-it, design D1). A kind with this part
/// opens for editing and draws text. The font size is derived from it and never stored.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct TextSpec {
    /// Smallest and largest font size, in document units. The fit picks a whole size in between.
    pub min_font: f64,
    pub max_font: f64,
    /// Space between the box and the text, on each side.
    pub padding: f64,
    /// Line height as a multiple of the font size.
    pub line_height: f64,
}

/// A kind with this part shows eight handles when selected alone (rich-post-it, design D1).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ResizeSpec {
    pub min_w: f64,
    pub min_h: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ShapeDef {
    pub key: &'static str,
    /// Key of the name in the interface dictionaries: the model holds no interface text.
    pub name_key: &'static str,
    pub role: Role,
    pub primitive: Primitive,
    /// Rank in the layering of `unfix/02-lire-le-schema.md` (L): the higher, the closer to the front.
    pub layer: u8,
    pub default_size: Size,
    pub style: Style,
    /// Present when the kind carries text.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text: Option<TextSpec>,
    /// Present when the kind can be resized.
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub resize: Option<ResizeSpec>,
}

/// Every kind the board knows, in layer order, back to front. The palette follows this order.
pub const DEFINITIONS: &[ShapeDef] = &[
    ShapeDef {
        key: "base",
        name_key: "kind.base",
        role: Role::Container,
        primitive: Primitive::Ellipse,
        layer: 2,
        default_size: Size { w: 416.0, h: 400.0 },
        style: Style {
            fill: None,
            stroke: "#000",
            stroke_width: 2.0,
            dash: None,
        },
        text: None,
        resize: None,
    },
    ShapeDef {
        key: "turf",
        name_key: "kind.turf",
        role: Role::Free,
        primitive: Primitive::Rect,
        layer: 4,
        default_size: Size { w: 393.0, h: 112.0 },
        style: Style {
            fill: Some("#d9d9d9"),
            stroke: "#bfbfbf",
            stroke_width: 2.0,
            dash: None,
        },
        text: None,
        resize: None,
    },
    ShapeDef {
        key: "crewBar",
        name_key: "kind.crewBar",
        role: Role::Member,
        primitive: Primitive::RoundedRect { radius: 6.0 },
        layer: 5,
        default_size: Size { w: 452.0, h: 44.0 },
        style: Style {
            fill: Some("#fad45a"),
            stroke: "#000",
            stroke_width: 2.0,
            dash: None,
        },
        text: None,
        resize: None,
    },
    // Not an unFIX symbol: `unfix/` defines no post-it, so the colors are a placeholder of the
    // editor (rich-post-it, design D1).
    ShapeDef {
        key: "postIt",
        name_key: "kind.postIt",
        role: Role::Free,
        primitive: Primitive::Rect,
        layer: 6,
        default_size: Size { w: 200.0, h: 200.0 },
        style: Style {
            fill: Some("#fff3a0"),
            stroke: "#d9c24a",
            stroke_width: 2.0,
            dash: None,
        },
        text: Some(TextSpec {
            min_font: 8.0,
            max_font: 72.0,
            padding: 12.0,
            line_height: 1.3,
        }),
        resize: Some(ResizeSpec {
            min_w: 60.0,
            min_h: 60.0,
        }),
    },
];

/// The whole table as one value, for the page to load once at start.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Definitions {
    pub kinds: Vec<ShapeDef>,
}

impl Definitions {
    pub fn all() -> Self {
        Self {
            kinds: DEFINITIONS.to_vec(),
        }
    }
}

/// The definition of a kind, or `None` for a key that is not defined (a data error).
pub fn definition(kind: &KindId) -> Option<&'static ShapeDef> {
    DEFINITIONS.iter().find(|d| d.key == kind.as_str())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_definition_has_a_unique_key() {
        for (i, a) in DEFINITIONS.iter().enumerate() {
            for b in &DEFINITIONS[i + 1..] {
                assert_ne!(a.key, b.key);
            }
        }
    }

    #[test]
    fn every_name_key_is_the_key_under_kind() {
        for d in DEFINITIONS {
            assert_eq!(d.name_key, format!("kind.{}", d.key));
        }
    }

    #[test]
    fn every_default_size_is_positive() {
        for d in DEFINITIONS {
            assert!(
                d.default_size.w > 0.0 && d.default_size.h > 0.0,
                "{}",
                d.key
            );
        }
    }

    #[test]
    fn the_table_lists_the_kinds_in_layer_order() {
        let keys: Vec<&str> = DEFINITIONS.iter().map(|d| d.key).collect();
        assert_eq!(keys, ["base", "turf", "crewBar", "postIt"]);
        let layers: Vec<u8> = DEFINITIONS.iter().map(|d| d.layer).collect();
        assert_eq!(layers, [2, 4, 5, 6]);
        assert!(layers.windows(2).all(|w| w[0] <= w[1]));
    }

    #[test]
    fn the_three_kinds_of_this_change_are_defined_as_specified() {
        let get = |key: &str| definition(&KindId::new(key)).expect(key);
        let base = get("base");
        assert_eq!(base.role, Role::Container);
        assert_eq!(base.primitive, Primitive::Ellipse);
        assert_eq!((base.default_size.w, base.default_size.h), (416.0, 400.0));
        assert_eq!(base.style.fill, None);
        assert_eq!(base.style.stroke, "#000");

        let bar = get("crewBar");
        assert_eq!(bar.role, Role::Member);
        assert!(matches!(bar.primitive, Primitive::RoundedRect { .. }));
        assert_eq!((bar.default_size.w, bar.default_size.h), (452.0, 44.0));
        assert_eq!(bar.style.fill, Some("#fad45a"));
        assert_eq!(bar.style.stroke, "#000");

        let turf = get("turf");
        assert_eq!(turf.role, Role::Free);
        assert_eq!(turf.primitive, Primitive::Rect);
        assert_eq!((turf.default_size.w, turf.default_size.h), (393.0, 112.0));
        assert_eq!(turf.style.fill, Some("#d9d9d9"));
        assert_eq!(turf.style.stroke, "#bfbfbf");
    }

    #[test]
    fn the_post_it_is_a_free_pale_yellow_square_that_carries_text_and_can_be_resized() {
        let post_it = definition(&KindId::new("postIt")).expect("postIt");
        assert_eq!(post_it.name_key, "kind.postIt");
        assert_eq!(post_it.role, Role::Free);
        assert_eq!(post_it.primitive, Primitive::Rect);
        assert_eq!(post_it.layer, 6);
        assert_eq!(
            (post_it.default_size.w, post_it.default_size.h),
            (200.0, 200.0)
        );
        assert_eq!(post_it.style.fill, Some("#fff3a0"));
        assert_eq!(post_it.style.stroke, "#d9c24a");
        assert_eq!(
            post_it.text,
            Some(TextSpec {
                min_font: 8.0,
                max_font: 72.0,
                padding: 12.0,
                line_height: 1.3,
            })
        );
        assert_eq!(
            post_it.resize,
            Some(ResizeSpec {
                min_w: 60.0,
                min_h: 60.0,
            })
        );
    }

    #[test]
    fn no_other_kind_carries_text_or_can_be_resized() {
        for d in DEFINITIONS.iter().filter(|d| d.key != "postIt") {
            assert_eq!(d.text, None, "{}", d.key);
            assert_eq!(d.resize, None, "{}", d.key);
        }
    }

    #[test]
    fn a_key_with_no_definition_is_not_found() {
        assert!(definition(&KindId::new("nope")).is_none());
    }
}

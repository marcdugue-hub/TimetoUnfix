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

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ShapeDef {
    pub key: &'static str,
    pub role: Role,
    pub primitive: Primitive,
}

/// Every kind the board knows.
pub const DEFINITIONS: &[ShapeDef] = &[
    ShapeDef {
        key: "base",
        role: Role::Container,
        primitive: Primitive::Ellipse,
    },
    ShapeDef {
        key: "crewBar",
        role: Role::Member,
        primitive: Primitive::RoundedRect { radius: 6.0 },
    },
];

/// The definition of a kind, or `None` for a key that is not defined (a data error).
pub fn definition(kind: &KindId) -> Option<&'static ShapeDef> {
    DEFINITIONS.iter().find(|d| d.key == kind.as_str())
}

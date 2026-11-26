//! `kinds` (change `agent-commands`, design D13): the vocabulary of the command language, read
//! from the table of definitions so that a new row is listed with no other change.

use board_model::{Definitions, ShapeDef};
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::commands::creatable;
use crate::commands::describe::family_name;
use crate::commands::names::names;

/// The names of a kind in the two languages of the interface.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct KindNames {
    pub en: String,
    pub fr: String,
}

/// The role of a kind, as the rules read it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct KindRole {
    pub contains: bool,
    pub contained: bool,
    pub peer: bool,
}

/// A default size, in document units.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct KindSize {
    pub w: f64,
    pub h: f64,
}

/// One kind of the vocabulary.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct KindInfo {
    pub kind: String,
    pub family: String,
    pub role: KindRole,
    pub names: KindNames,
    pub default_size: KindSize,
    /// The kinds an element of this kind may be created in.
    pub parents: Vec<String>,
    /// `create` accepts the kind in this version.
    pub creatable: bool,
    pub legacy: bool,
    /// The members of `create` that only some kinds have and this one accepts.
    pub members: Vec<String>,
}

/// Every kind of the table of definitions, in the order of the table.
pub fn kinds() -> Vec<KindInfo> {
    let table = Definitions::all().kinds;
    let containers: Vec<String> = table
        .iter()
        .filter(|d| d.role.contains && !d.legacy)
        .map(|d| d.key.to_owned())
        .collect();
    table
        .iter()
        .map(|d| {
            let (en, fr) = names(d.name_key).unwrap_or(("", ""));
            KindInfo {
                kind: d.key.to_owned(),
                family: family_name(d.family).to_owned(),
                role: KindRole {
                    contains: d.role.contains,
                    contained: d.role.contained,
                    peer: d.role.peer,
                },
                names: KindNames {
                    en: en.to_owned(),
                    fr: fr.to_owned(),
                },
                default_size: KindSize {
                    w: d.default_size.w,
                    h: d.default_size.h,
                },
                parents: if d.role.contained {
                    containers.clone()
                } else {
                    Vec::new()
                },
                creatable: creatable(d),
                legacy: d.legacy,
                members: members(d),
            }
        })
        .collect()
}

/// The members of `create` that only some kinds have, read from the parts of the definition.
fn members(d: &ShapeDef) -> Vec<String> {
    let mut out: Vec<&str> = Vec::new();
    if d.avatar.is_some() {
        out.extend(["lead", "face"]);
    }
    if d.numbered {
        out.push("number");
    }
    if d.marker.is_some() {
        out.push("marker");
    }
    if let Some(image) = d.image {
        // A kind with a banner strip shows an official card, which the page resolves.
        if image.strip > 0.0 {
            out.extend(["card", "language"]);
        }
        out.push("picture");
    }
    if d.role.contains {
        out.extend(["children", "members"]);
    }
    out.into_iter().map(str::to_owned).collect()
}

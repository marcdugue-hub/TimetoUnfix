//! `kinds` (change `agent-commands`, design D13): the vocabulary of the command language, read
//! from the table of definitions so that a new row is listed with no other change.

use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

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
    todo!()
}

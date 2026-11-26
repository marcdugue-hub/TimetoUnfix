//! `describe` (change `agent-commands`, design D10): the document as a tree an agent can read, in
//! JSON and as a short indented text, with the warnings of `warnings.rs`.

use board_model::Document;
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::Editor;

/// The document as a tree: its pages in order, then the warnings.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Description {
    pub pages: Vec<PageDescription>,
    pub warnings: Vec<Warning>,
}

/// One page: its id, its name, whether it is current, and its root elements in paint order.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct PageDescription {
    pub id: String,
    pub name: String,
    pub current: bool,
    pub elements: Vec<Element>,
}

/// The two parts of the role of an element that the tree reads.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct RoleInfo {
    pub contains: bool,
    pub contained: bool,
}

/// A box, in document units.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
pub struct Bounds {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// A colour of an element: its hex, and the slot of the document colours it refers to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct ColorInfo {
    pub hex: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub slot: Option<u8>,
}

/// One element of a page and the elements whose parent it is.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Element {
    pub id: String,
    pub kind: String,
    pub family: String,
    pub role: RoleInfo,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub label: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text: Option<String>,
    pub bounds: Bounds,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub parent: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub marker: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub fill: Option<ColorInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub text_color: Option<ColorInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub icon_fill: Option<ColorInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub font_size: Option<u16>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub lead: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub face: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub number: Option<u32>,
    pub children: Vec<Element>,
}

/// A structural break of the unFIX norm (design D10): a code, the ids it concerns, a message and
/// the rule it reads. Never shown in the interface, never blocking anything.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Warning {
    pub code: String,
    pub ids: Vec<String>,
    pub message: String,
    pub rule: String,
}

/// The description of a document.
pub fn describe(doc: &Document) -> Description {
    let _ = doc;
    todo!()
}

/// The short indented text of a description.
pub fn describe_text(doc: &Document) -> String {
    let _ = doc;
    todo!()
}

impl Editor {
    /// The document as a tree (design D10). Changes nothing.
    pub fn describe(&self) -> Description {
        describe(self.document())
    }

    /// The document as a short indented text (design D10). Changes nothing.
    pub fn describe_text(&self) -> String {
        describe_text(self.document())
    }
}

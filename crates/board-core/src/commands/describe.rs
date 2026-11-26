//! `describe` (change `agent-commands`, design D10): the document as a tree an agent can read, in
//! JSON and as a short indented text, with the warnings of `warnings.rs`.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Family, Shape, ShapeId, definition};
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::Editor;
use crate::commands::target::label;
use crate::document_colors::ColorField;
use crate::membership::{effective_role, is_marker};
use crate::richtext;

/// The document as a tree: its pages in order, then the warnings.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Description {
    pub document: DocumentDescription,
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub background: Option<ColorInfo>,
    pub elements: Vec<Element>,
}

/// The properties, settings, colours, text sizes and presentation of the document (change
/// `agent-commands-board`, design D15).
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DocumentDescription {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub author: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub description: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub language: Option<String>,
    pub frame_ratio: String,
    pub transition: String,
    pub colors: Vec<DocumentColorInfo>,
    pub text_sizes: BTreeMap<String, u16>,
    pub presentation: Vec<String>,
}

/// A slot of the document colours.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct DocumentColorInfo {
    pub slot: u8,
    pub hex: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub name: Option<String>,
}

/// An end of a connector: the element and anchor it is attached to, and its point.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct EndInfo {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub anchor: Option<String>,
    pub x: f64,
    pub y: f64,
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub group: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stroke: Option<ColorInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub stroke_width: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub dash: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub radius: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub asset: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub slide: Option<usize>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub from: Option<EndInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub to: Option<EndInfo>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub route: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub start_head: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub end_head: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub no_fill: bool,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub fit: bool,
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

/// The description of a document: every page in order, read from the shapes alone.
pub fn describe(doc: &Document) -> Description {
    let pages = doc
        .pages_view()
        .iter()
        .enumerate()
        .map(|(index, page)| PageDescription {
            id: page.id.0.clone(),
            name: page.name.clone(),
            current: index == doc.current_page,
            background: None,
            elements: tree(&page.shapes),
        })
        .collect();
    Description {
        document: DocumentDescription::default(),
        pages,
        warnings: crate::commands::warnings::warnings(doc),
    }
}

/// The elements of a page as a tree: the roots (no parent, or a parent the page does not hold)
/// and under each the elements whose parent it is, in paint order.
fn tree(shapes: &[Shape]) -> Vec<Element> {
    let ids: BTreeSet<&ShapeId> = shapes.iter().map(|s| &s.id).collect();
    let mut children: BTreeMap<&ShapeId, Vec<&Shape>> = BTreeMap::new();
    let mut roots = Vec::new();
    for s in shapes {
        match s.parent.as_ref().filter(|p| ids.contains(p) && **p != s.id) {
            Some(parent) => children.entry(parent).or_default().push(s),
            None => roots.push(s),
        }
    }
    let mut seen = BTreeSet::new();
    roots
        .into_iter()
        .map(|s| element(s, &children, &mut seen))
        .collect()
}

fn element<'a>(
    s: &'a Shape,
    children: &BTreeMap<&'a ShapeId, Vec<&'a Shape>>,
    seen: &mut BTreeSet<&'a ShapeId>,
) -> Element {
    seen.insert(&s.id);
    let def = definition(&s.kind);
    let role = effective_role(s);
    let color = |field: ColorField| {
        field.value(s).map(|hex| ColorInfo {
            hex: hex.to_owned(),
            slot: field.reference(s),
        })
    };
    let kids: Vec<&Shape> = children
        .get(&s.id)
        .map(|list| {
            list.iter()
                .copied()
                .filter(|c| !seen.contains(&c.id))
                .collect()
        })
        .unwrap_or_default();
    Element {
        id: s.id.0.clone(),
        kind: s.kind.0.clone(),
        family: def.map_or("unknown", |d| family_name(d.family)).to_owned(),
        role: RoleInfo {
            contains: role.contains,
            contained: role.contained,
        },
        label: label(s),
        text: s
            .text
            .as_deref()
            .filter(|t| formatted(t))
            .map(richtext::canonical),
        bounds: Bounds {
            x: s.x,
            y: s.y,
            w: s.w,
            h: s.h,
        },
        parent: s.parent.as_ref().map(|p| p.0.clone()),
        marker: is_marker(s),
        fill: color(ColorField::Fill),
        text_color: color(ColorField::TextColor),
        icon_fill: color(ColorField::IconFill),
        font_size: s.font_size,
        lead: s.avatar.as_ref().map(|a| a.lead),
        face: s.avatar.as_ref().map(|a| a.face.clone()),
        number: def.is_some_and(|d| d.numbered).then(|| s.number_or_first()),
        group: None,
        stroke: None,
        stroke_width: None,
        dash: None,
        radius: None,
        asset: None,
        slide: None,
        from: None,
        to: None,
        route: None,
        start_head: None,
        end_head: None,
        no_fill: false,
        fit: false,
        children: kids
            .into_iter()
            .map(|c| element(c, children, seen))
            .collect(),
    }
}

/// True when a text holds more than its label says: several paragraphs, a mark, a block or an
/// alignment.
fn formatted(text: &str) -> bool {
    let rich = richtext::read(text);
    rich.paragraphs.len() > 1
        || rich.paragraphs.iter().any(|p| {
            p.block != richtext::Block::Plain
                || p.align != richtext::Align::Left
                || p.runs
                    .iter()
                    .any(|r| r.bold || r.italic || r.underline || r.strike || r.link.is_some())
        })
}

/// The name of a family as the table writes it.
pub(crate) fn family_name(family: Family) -> &'static str {
    match family {
        Family::Base => "base",
        Family::Forum => "forum",
        Family::Turf => "turf",
        Family::Crew => "crew",
        Family::Person => "person",
        Family::Note => "note",
        Family::Annotation => "annotation",
        Family::Teaming => "teaming",
        Family::Shape => "shape",
        Family::Connector => "connector",
        Family::Frame => "frame",
    }
}

/// A number of the text form: one decimal at most, no trailing `.0`.
fn number(value: f64) -> String {
    let rounded = (value * 10.0).round() / 10.0;
    if rounded.fract() == 0.0 {
        format!("{rounded:.0}")
    } else {
        format!("{rounded:.1}")
    }
}

/// The short indented text of a description (design D10): a line per page, a line per element
/// indented by two spaces per level, then the warnings.
pub fn describe_text(doc: &Document) -> String {
    let d = describe(doc);
    let mut out = String::new();
    for (index, page) in d.pages.iter().enumerate() {
        out.push_str(&format!(
            "Page {} \"{}\"{}\n",
            index + 1,
            page.name,
            if page.current { " (current)" } else { "" }
        ));
        for e in &page.elements {
            line(&mut out, e, 1);
        }
    }
    if d.warnings.is_empty() {
        out.push_str("Warnings: none\n");
    } else {
        out.push_str("Warnings:\n");
        for w in &d.warnings {
            out.push_str(&format!(
                "  {} {}: {}\n",
                w.code,
                w.ids.join(" "),
                w.message
            ));
        }
    }
    out
}

fn line(out: &mut String, e: &Element, depth: usize) {
    let mut text = format!("{}{} {}", "  ".repeat(depth), e.id, e.kind);
    if let Some(label) = &e.label {
        text.push_str(&format!(" \"{label}\""));
    }
    text.push_str(&format!(
        " {},{} {}x{}",
        number(e.bounds.x),
        number(e.bounds.y),
        number(e.bounds.w),
        number(e.bounds.h)
    ));
    if e.lead == Some(true) {
        text.push_str(" lead");
    }
    if let Some(face) = &e.face {
        text.push_str(&format!(" face={face}"));
    }
    if let Some(n) = e.number {
        text.push_str(&format!(" number={n}"));
    }
    if let Some(fill) = &e.fill {
        text.push_str(&format!(" fill={}", fill.hex));
        if let Some(slot) = fill.slot {
            text.push_str(&format!("(slot {slot})"));
        }
    }
    if let Some(size) = e.font_size {
        text.push_str(&format!(" fontSize={size}"));
    }
    if e.marker {
        text.push_str(" marker");
    }
    out.push_str(&text);
    out.push('\n');
    for child in &e.children {
        line(out, child, depth + 1);
    }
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

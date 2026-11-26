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
            background: page.background.as_ref().map(|hex| ColorInfo {
                hex: hex.clone(),
                slot: page.background_ref,
            }),
            elements: tree(&page.shapes, &doc.presentation),
        })
        .collect();
    Description {
        document: document(doc),
        pages,
        warnings: crate::commands::warnings::warnings(doc),
    }
}

/// The properties, settings, colours, text sizes and presentation of a document (design D15).
fn document(doc: &Document) -> DocumentDescription {
    let s = &doc.settings.text_sizes;
    let sizes = [
        ("avatarName", s.avatar_name),
        ("markerName", s.marker_name),
        ("baseTitle", s.base_title),
        ("crewTitle", s.crew_title),
        ("forumTitle", s.forum_title),
        ("postIt", s.post_it),
        ("freeText", s.free_text),
    ];
    DocumentDescription {
        title: doc.meta.title.clone(),
        author: doc.meta.author.clone(),
        description: doc.description.as_deref().map(richtext::canonical),
        language: doc.language.clone(),
        frame_ratio: match doc.settings.frame_ratio {
            board_model::FrameRatio::Wide => "16:9",
            board_model::FrameRatio::Standard => "4:3",
        }
        .to_owned(),
        transition: match doc.settings.transition {
            board_model::Transition::Animated => "animated",
            board_model::Transition::Cut => "cut",
        }
        .to_owned(),
        colors: doc
            .document_colors
            .iter()
            .map(|c| DocumentColorInfo {
                slot: c.slot,
                hex: c.hex.clone(),
                name: c.name.clone(),
            })
            .collect(),
        text_sizes: sizes
            .into_iter()
            .filter_map(|(k, v)| v.map(|v| (k.to_owned(), v)))
            .collect(),
        presentation: doc.presentation.iter().map(|id| id.0.clone()).collect(),
    }
}

/// A word of the model as the description writes it (its name in the file).
trait Word {
    fn word(&self) -> &'static str;
}

impl Word for board_model::Dash {
    fn word(&self) -> &'static str {
        match self {
            board_model::Dash::Solid => "solid",
            board_model::Dash::Dashed => "dashed",
            board_model::Dash::Dotted => "dotted",
        }
    }
}

impl Word for board_model::Route {
    fn word(&self) -> &'static str {
        match self {
            board_model::Route::Elbow => "elbow",
            board_model::Route::Straight => "straight",
            board_model::Route::Curve => "curve",
        }
    }
}

impl Word for board_model::Head {
    fn word(&self) -> &'static str {
        match self {
            board_model::Head::None => "none",
            board_model::Head::Arrow => "arrow",
            board_model::Head::Triangle => "triangle",
            board_model::Head::Circle => "circle",
            board_model::Head::Diamond => "diamond",
        }
    }
}

impl Word for board_model::Anchor {
    fn word(&self) -> &'static str {
        match self {
            board_model::Anchor::Top => "top",
            board_model::Anchor::Right => "right",
            board_model::Anchor::Bottom => "bottom",
            board_model::Anchor::Left => "left",
        }
    }
}

fn word<T: Word>(value: &T) -> Option<String> {
    Some(value.word().to_owned())
}

/// The elements of a page as a tree: the roots (no parent, or a parent the page does not hold)
/// and under each the elements whose parent it is, in paint order.
fn tree(shapes: &[Shape], slides: &[ShapeId]) -> Vec<Element> {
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
        .map(|s| element(s, &children, &mut seen, slides))
        .collect()
}

fn element<'a>(
    s: &'a Shape,
    children: &BTreeMap<&'a ShapeId, Vec<&'a Shape>>,
    seen: &mut BTreeSet<&'a ShapeId>,
    slides: &[ShapeId],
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
        group: s.group.as_ref().map(|g| g.0.clone()),
        stroke: color(ColorField::Stroke),
        stroke_width: s.stroke_width,
        dash: s.dash.as_ref().and_then(word),
        radius: s.radius,
        asset: s.asset.clone(),
        slide: def
            .is_some_and(|d| d.frame.is_some())
            .then(|| slides.iter().position(|id| *id == s.id).map(|i| i + 1))
            .flatten(),
        from: s.connector.as_ref().map(|c| end_info(&c.from)),
        to: s.connector.as_ref().map(|c| end_info(&c.to)),
        route: s.connector.as_ref().and_then(|c| word(&c.route)),
        start_head: s
            .connector
            .as_ref()
            .and_then(|c| c.start_head.as_ref())
            .and_then(word),
        end_head: s
            .connector
            .as_ref()
            .and_then(|c| c.end_head.as_ref())
            .and_then(word),
        no_fill: s.no_fill == Some(true),
        fit: s.text_fit,
        children: kids
            .into_iter()
            .map(|c| element(c, children, seen, slides))
            .collect(),
    }
}

/// An end of a connector as the description writes it.
fn end_info(end: &board_model::End) -> EndInfo {
    let attached = end.attachment();
    EndInfo {
        id: attached.map(|(id, _)| id.0.clone()),
        anchor: attached.and_then(|(_, a)| word(&a)),
        x: end.x,
        y: end.y,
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
    let mut out = String::from("Document");
    let doc_line = &d.document;
    if let Some(title) = &doc_line.title {
        out.push_str(&format!(" \"{title}\""));
    }
    if let Some(author) = &doc_line.author {
        out.push_str(&format!(" author=\"{author}\""));
    }
    if let Some(language) = &doc_line.language {
        out.push_str(&format!(" language={language}"));
    }
    out.push_str(&format!(
        " ratio={} transition={}",
        doc_line.frame_ratio, doc_line.transition
    ));
    for c in &doc_line.colors {
        out.push_str(&format!(" slot{}={}", c.slot, c.hex));
    }
    for (family, size) in &doc_line.text_sizes {
        out.push_str(&format!(" {family}={size}"));
    }
    out.push('\n');
    for (index, page) in d.pages.iter().enumerate() {
        out.push_str(&format!(
            "Page {} \"{}\"{}{}\n",
            index + 1,
            page.name,
            page.background
                .as_ref()
                .map(|b| format!(" background={}", b.hex))
                .unwrap_or_default(),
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
    if let Some(slide) = e.slide {
        text.push_str(&format!(" slide={slide}"));
    }
    if let Some(group) = &e.group {
        text.push_str(&format!(" group={group}"));
    }
    if let Some(stroke) = &e.stroke {
        text.push_str(&format!(" stroke={}", stroke.hex));
    }
    if let Some(dash) = &e.dash {
        text.push_str(&format!(" dash={dash}"));
    }
    let end = |end: &EndInfo| match (&end.id, &end.anchor) {
        (Some(id), Some(anchor)) => format!("{id}.{anchor}"),
        _ => format!("{},{}", number(end.x), number(end.y)),
    };
    if let (Some(from), Some(to)) = (&e.from, &e.to) {
        text.push_str(&format!(" from={} to={}", end(from), end(to)));
    }
    if let Some(route) = &e.route {
        text.push_str(&format!(" route={route}"));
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

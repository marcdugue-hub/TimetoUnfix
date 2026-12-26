//! The snapshot of a page as a personal template (change `personal-page-templates`, design D8): a
//! pure function of the document, so that a template keeps the look the page had in any document.

use std::collections::BTreeSet;

use board_model::{Document, Family, Group, GroupId, Meta, PageId, Shape, ShapeId, definition};

use crate::document_colors::{ColorField, slot_hex};
use crate::text_family::family_size;

/// True when `shape` is a frame: its definition is of the Frame family, never its key.
fn is_frame(shape: &Shape) -> bool {
    definition(&shape.kind).is_some_and(|d| d.family == Family::Frame)
}

/// The one-page document of the page `page` of `doc` (design D8): the page's id, name, background
/// and tool set; its shapes in paint order without frames; its groups without frame members, a
/// group left with fewer than two members dropped; its connectors, an end on a removed frame left
/// free at its point; every colour that follows a slot written out with no reference; every text
/// at the size it is drawn at; no document colours, text sizes, slide sequence, export choices or
/// description; the assets the kept shapes show; titled with the page name. An unknown page gives
/// an empty page of that id.
pub fn page_template(doc: &Document, page: &PageId) -> Document {
    let source = doc
        .pages_view()
        .into_iter()
        .find(|p| &p.id == page)
        .unwrap_or_else(|| board_model::Page {
            id: page.clone(),
            name: String::new(),
            shapes: Vec::new(),
            groups: Vec::new(),
            background: None,
            background_ref: None,
            hidden_tools: Default::default(),
        });
    let colors = &doc.document_colors;
    let sizes = &doc.settings.text_sizes;
    let frames: BTreeSet<&ShapeId> = source
        .shapes
        .iter()
        .filter(|s| is_frame(s))
        .map(|s| &s.id)
        .collect();
    let mut shapes: Vec<Shape> = source
        .shapes
        .iter()
        .filter(|s| !is_frame(s))
        .cloned()
        .collect();
    for shape in &mut shapes {
        if shape.parent.as_ref().is_some_and(|p| frames.contains(p)) {
            shape.parent = None;
        }
        if let Some(connector) = shape.connector.as_mut() {
            for end in [&mut connector.from, &mut connector.to] {
                if end.shape.as_ref().is_some_and(|s| frames.contains(s)) {
                    end.shape = None;
                    end.anchor = None;
                }
            }
        }
        for field in ColorField::ALL {
            if let Some(slot) = field.reference(shape) {
                if let Some(hex) = slot_hex(colors, slot) {
                    field.set_value(shape, Some(hex.to_owned()));
                }
                field.set_reference(shape, None);
            }
        }
        if shape.font_size.is_none() {
            shape.font_size = family_size(shape, sizes);
        }
    }
    let groups = kept_groups(&mut shapes, source.groups);
    let mut background = source.background.clone();
    if let Some(slot) = source.background_ref
        && let Some(hex) = slot_hex(colors, slot)
    {
        background = Some(hex.to_owned());
    }
    let shown: BTreeSet<&str> = shapes.iter().filter_map(|s| s.asset.as_deref()).collect();
    let assets = doc
        .assets
        .iter()
        .filter(|a| shown.contains(a.id.as_str()))
        .cloned()
        .collect();
    let mut settings = doc.settings.clone();
    settings.text_sizes = Default::default();
    let page = board_model::Page {
        id: source.id.clone(),
        name: source.name.clone(),
        shapes: Vec::new(),
        groups: Vec::new(),
        background,
        background_ref: None,
        hidden_tools: source.hidden_tools.clone(),
    };
    Document {
        shapes,
        settings,
        next_id: doc.next_id,
        assets,
        groups,
        description: None,
        language: doc.language.clone(),
        export: None,
        pages: vec![page],
        current_page: 0,
        stack: doc.stack,
        presentation: Vec::new(),
        document_colors: Vec::new(),
        meta: Meta {
            title: Some(source.name),
            ..Meta::default()
        },
    }
}

/// The groups of `groups` that keep two members or more among `shapes` and the kept groups, in
/// their order; the members of a dropped group move to its parent (design D8).
fn kept_groups(shapes: &mut [Shape], mut groups: Vec<Group>) -> Vec<Group> {
    loop {
        let members = |id: &GroupId, shapes: &[Shape], groups: &[Group]| {
            shapes
                .iter()
                .filter(|s| s.group.as_ref() == Some(id))
                .count()
                + groups
                    .iter()
                    .filter(|g| g.parent.as_ref() == Some(id))
                    .count()
        };
        let Some(index) = groups
            .iter()
            .position(|g| members(&g.id, shapes, &groups) < 2)
        else {
            return groups;
        };
        let dropped = groups.remove(index);
        for shape in shapes.iter_mut() {
            if shape.group.as_ref() == Some(&dropped.id) {
                shape.group = dropped.parent.clone();
            }
        }
        for group in &mut groups {
            if group.parent.as_ref() == Some(&dropped.id) {
                group.parent = dropped.parent.clone();
            }
        }
    }
}

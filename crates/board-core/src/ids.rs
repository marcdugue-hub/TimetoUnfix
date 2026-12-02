//! Issuing of shape ids from the counter stored in the document (foundations, design D3).
//!
//! Ids come from the document and from nothing else, so the same document and the same inputs
//! always give the same ids; a counter that only goes up means an id is never reused.

use board_model::{Document, GroupId, KindId, PageId, ShapeId};

/// Issues the next id for a shape of `kind`: `"{kind}-{n}"` with `n` taken from the counter,
/// which is then incremented, repeated until no shape, group or page of any page of the document
/// holds that id (spec `pages`, "Ids are unique across the pages").
pub fn issue_id(doc: &mut Document, kind: &KindId) -> ShapeId {
    ShapeId(issue(doc, kind.as_str()))
}

/// Issues the next id for a shape of `kind` in a session that has an author seed (change
/// `author-scoped-ids`, design D2): `"{kind}-{seed}-{n}"`, so that two sessions never issue the
/// same id. With no seed, it is `issue_id`. Neither a kind key nor a seed holds a `-`, so two
/// seeded ids are equal only when kind, seed and counter are.
pub fn issue_id_in(doc: &mut Document, seed: Option<&str>, kind: &KindId) -> ShapeId {
    match seed {
        Some(seed) => ShapeId(issue(doc, &format!("{}-{seed}", kind.as_str()))),
        None => issue_id(doc, kind),
    }
}

/// The rule of an author seed (design D1): 1 to 16 characters of `[a-z0-9]`, the first in `[a-z]`.
pub fn valid_seed(seed: &str) -> bool {
    let mut chars = seed.chars();
    seed.len() <= 16
        && chars.next().is_some_and(|c| c.is_ascii_lowercase())
        && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
}

/// Issues the next id for a group: `"group-{n}"` from the same counter as the shapes, repeated
/// until no shape, group or page of the document holds that id (design D1).
pub fn issue_group_id(doc: &mut Document) -> GroupId {
    GroupId(issue(doc, "group"))
}

/// Issues the next id for a page: `"page-{n}"` from the same counter, repeated until the id is free
/// (change `pages-model`, design D6), so that the first page created in a migrated document skips
/// the fixed `page-0`.
pub fn issue_page_id(doc: &mut Document) -> PageId {
    PageId(issue(doc, "page"))
}

/// Issues the next id for a group in a session that has an author seed: `"group-{seed}-{n}"`
/// (change `author-scoped-ids`, design D2). With no seed, it is `issue_group_id`.
pub fn issue_group_id_in(doc: &mut Document, seed: Option<&str>) -> GroupId {
    match seed {
        Some(seed) => GroupId(issue(doc, &format!("group-{seed}"))),
        None => issue_group_id(doc),
    }
}

/// Issues the next id for a page in a session that has an author seed: `"page-{seed}-{n}"`
/// (change `author-scoped-ids`, design D2). With no seed, it is `issue_page_id`.
pub fn issue_page_id_in(doc: &mut Document, seed: Option<&str>) -> PageId {
    match seed {
        Some(seed) => PageId(issue(doc, &format!("page-{seed}"))),
        None => issue_page_id(doc),
    }
}

fn issue(doc: &mut Document, prefix: &str) -> String {
    loop {
        let candidate = format!("{prefix}-{}", doc.next_id);
        doc.next_id += 1;
        if !doc.holds_id(&candidate) {
            return candidate;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::Shape;

    fn shape(id: &str) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new("base"),
            parent: None,
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
            angle: None,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            vertical_align: None,
            text_box: None,
            stroke: None,
            stroke_width: None,
            dash: None,
            radius: None,
            no_fill: None,
            connector: None,
            number: None,
            asset: None,
            text_fit: false,
            color_refs: None,
            font_size: None,
            name: None,
            group: None,
        }
    }

    #[test]
    fn the_counter_starts_at_zero() {
        assert_eq!(Document::default().next_id, 0);
    }

    #[test]
    fn an_id_is_the_kind_and_the_counter() {
        let mut doc = Document::default();
        assert_eq!(
            issue_id(&mut doc, &KindId::new("base")),
            ShapeId::new("base-0")
        );
        assert_eq!(doc.next_id, 1);
    }

    #[test]
    fn the_counter_is_shared_by_every_kind() {
        let mut doc = Document::default();
        issue_id(&mut doc, &KindId::new("base"));
        assert_eq!(
            issue_id(&mut doc, &KindId::new("crewBar")),
            ShapeId::new("crewBar-1")
        );
    }

    #[test]
    fn an_id_used_by_a_loaded_shape_is_skipped() {
        let mut doc = Document {
            shapes: vec![shape("base-1"), shape("base-2")],
            next_id: 1,
            ..Document::default()
        };
        assert_eq!(
            issue_id(&mut doc, &KindId::new("base")),
            ShapeId::new("base-3")
        );
        assert_eq!(doc.next_id, 4);
    }

    #[test]
    fn the_counter_is_never_decremented() {
        let mut doc = Document::default();
        let first = issue_id(&mut doc, &KindId::new("base"));
        doc.shapes.push(shape(&first.0));
        doc.shapes.clear();
        let second = issue_id(&mut doc, &KindId::new("base"));
        assert_ne!(first, second);
        assert_eq!(doc.next_id, 2);
    }

    #[test]
    fn the_same_inputs_give_the_same_ids() {
        let run = || {
            let mut doc = Document::default();
            (0..5)
                .map(|i| {
                    issue_id(
                        &mut doc,
                        &KindId::new(if i % 2 == 0 { "base" } else { "turf" }),
                    )
                })
                .collect::<Vec<_>>()
        };
        assert_eq!(run(), run());
    }

    // ------------------------------------------------------------ group ids

    #[test]
    fn a_group_id_is_the_kind_and_the_counter() {
        let mut doc = Document::default();
        assert_eq!(issue_group_id(&mut doc), GroupId::new("group-0"));
        assert_eq!(doc.next_id, 1);
    }

    #[test]
    fn group_ids_share_the_counter_with_shape_ids() {
        let mut doc = Document::default();
        let _ = issue_id(&mut doc, &KindId::new("base"));
        assert_eq!(issue_group_id(&mut doc), GroupId::new("group-1"));
    }

    #[test]
    fn a_group_id_held_by_a_group_or_a_shape_is_skipped() {
        let mut doc = Document {
            shapes: vec![shape("group-0")],
            groups: vec![board_model::Group {
                id: GroupId::new("group-1"),
                parent: None,
            }],
            next_id: 0,
            ..Document::default()
        };
        assert_eq!(issue_group_id(&mut doc), GroupId::new("group-2"));
        assert_eq!(doc.next_id, 3);
    }

    #[test]
    fn the_same_document_gives_the_same_group_ids() {
        let run = || {
            let mut doc = Document::default();
            let ids: Vec<GroupId> = (0..3).map(|_| issue_group_id(&mut doc)).collect();
            (ids, doc.next_id)
        };
        assert_eq!(run(), run());
    }
}

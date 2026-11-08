//! Opening and seeding a document of several pages (change `pages-model`, design D8): the
//! normalizations of an open run on every page, the names are cleaned, and the session starts on
//! the first page. Spec `pages`, "Each page remembers its camera and its selection", spec
//! `document-file`, "The pages of the document travel in the file" and "The parents of an opened
//! document are recomputed".

mod common;

use std::collections::BTreeMap;

use board_core::{Camera, Document, Editor, Settings, Shape};
use board_model::{Group, GroupId, Page};
use common::*;

/// A document of two pages whose second page is parked with `second`, as a codec would give it.
fn file(first: Vec<Shape>, second: Vec<Shape>) -> Document {
    Document {
        shapes: first,
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page("page-4", "Page 2", second),
        ],
        next_id: 10,
        settings: Settings::default(),
        ..Document::default()
    }
}

fn opened(doc: Document) -> Editor {
    let mut e = Editor::new();
    e.open(doc, BTreeMap::new());
    e
}

fn parked<'a>(e: &'a Editor, page: &str, id: &str) -> &'a Shape {
    e.document()
        .pages
        .iter()
        .find(|p| p.id.0 == page)
        .and_then(|p| p.shapes.iter().find(|s| s.id.0 == id))
        .unwrap_or_else(|| panic!("{id} parked on {page}"))
}

/// Each page remembers its camera and its selection › Opening a file starts on the first page.
#[test]
fn opening_a_file_starts_on_the_first_page() {
    let mut doc = file(
        vec![shape("A", "base", None, (0.0, 0.0, 300.0, 300.0))],
        vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
    );
    // The file says nothing of a current page; a document handed over with the second current is
    // opened on the first all the same.
    doc.switch_to(1);
    let mut e = two_pages();
    click(&mut e, 110.0, 250.0);
    pan(&mut e, 50.0, 50.0);
    e.open(doc, BTreeMap::new());
    assert_eq!(e.document().current_page, 0);
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(page_ids(&e, "page-4"), ["C"]);
    assert!(sel(&e).is_empty());
    assert_eq!(e.camera(), Camera::default());
    assert_eq!(e.document().page_invariants(), Ok(()));
    // The views of the session before are forgotten: the second page starts clean.
    switch(&mut e, "page-4");
    assert_eq!(e.camera(), Camera::default());
}

/// A seed starts on the first page too.
#[test]
fn a_seed_starts_on_the_first_page() {
    let mut doc = file(
        vec![shape("A", "base", None, (0.0, 0.0, 300.0, 300.0))],
        vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
    );
    doc.switch_to(1);
    let mut e = Editor::new();
    e.seed(doc);
    assert_eq!(e.document().current_page, 0);
    assert_eq!(ids(&e), ["A"]);
}

/// The pages of the document travel in the file › A page name from a file is cleaned.
#[test]
fn a_page_name_from_a_file_is_cleaned() {
    let mut doc = file(Vec::new(), Vec::new());
    doc.pages[0].name = "  Plan  ".to_owned();
    doc.pages[1].name = String::new();
    let e = opened(doc);
    let names: Vec<&str> = e.document().pages.iter().map(|p| p.name.as_str()).collect();
    assert_eq!(names, ["Plan", "Page 2"]);
}

/// The parents of an opened document are recomputed › Opening an older file recomputes the
/// parents, on a page that is not the first.
#[test]
fn opening_an_older_file_recomputes_the_parents() {
    let e = opened(file(
        Vec::new(),
        vec![
            shape("B", "base", None, (0.0, 0.0, 416.0, 400.0)),
            shape("C", "crewBar", None, (20.0, 100.0, 300.0, 44.0)),
        ],
    ));
    assert_eq!(
        parked(&e, "page-4", "C")
            .parent
            .as_ref()
            .map(|p| p.0.as_str()),
        Some("B")
    );
}

/// The parents of an opened document are recomputed › A parent that the place does not give is
/// replaced, on a page that is not the first.
#[test]
fn a_parent_that_the_place_does_not_give_is_replaced() {
    let e = opened(file(
        Vec::new(),
        vec![
            shape("B", "base", None, (0.0, 0.0, 416.0, 400.0)),
            shape("C", "crewBar", Some("B"), (900.0, 900.0, 300.0, 44.0)),
        ],
    ));
    assert_eq!(parked(&e, "page-4", "C").parent, None);
}

/// A group with one child opens dissolved on a page that is not the first (spec `document-file`,
/// "A group with one child opens dissolved").
#[test]
fn a_group_with_one_child_opens_dissolved_on_another_page() {
    let mut lone = shape("C", "crewBar", None, (900.0, 900.0, 300.0, 44.0));
    lone.group = Some(GroupId::new("group-1"));
    let mut doc = file(Vec::new(), vec![lone]);
    doc.pages[1].groups = vec![Group {
        id: GroupId::new("group-1"),
        parent: None,
    }];
    let e = opened(doc);
    let second: &Page = &e.document().pages[1];
    assert!(second.groups.is_empty());
    assert_eq!(parked(&e, "page-4", "C").group, None);
}

/// A small Base opens as a 64 by 64 marker on a page that is not the first (spec `document-file`,
/// "A marker of an opened document is 64 by 64").
#[test]
fn a_small_base_opens_as_a_marker_on_another_page() {
    let e = opened(file(
        Vec::new(),
        vec![shape("B", "base", None, (0.0, 0.0, 50.0, 30.0))],
    ));
    let b = parked(&e, "page-4", "B");
    assert_eq!((b.w, b.h), (64.0, 64.0));
}

/// The size of a legend is the size of its rows on a page that is not the first (spec `legend`,
/// "The size comes from the rows when the file is opened").
#[test]
fn the_legend_of_another_page_takes_the_size_of_its_rows() {
    let content = || {
        vec![
            shape("C", "crewGovernance", None, (0.0, 0.0, 400.0, 44.0)),
            shape("L", "legend", None, (50.0, 60.0, 10.0, 10.0)),
        ]
    };
    let on_first = opened(file(content(), Vec::new()));
    let expected = get(&on_first, "L").clone();
    assert_ne!((expected.w, expected.h), (10.0, 10.0));
    let on_second = opened(file(Vec::new(), content()));
    let legend = parked(&on_second, "page-4", "L");
    assert_eq!((legend.w, legend.h), (expected.w, expected.h));
}

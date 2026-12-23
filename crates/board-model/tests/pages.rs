//! Spec `pages`, requirement "A document holds an ordered list of pages", and the in-memory and
//! wire form of the pages (change `pages-model`, design D1 and D2): the current page is held flat
//! in `shapes` and `groups`, the other pages are parked in `pages`, and a document that never used
//! a page reads and writes exactly as before.

use board_model::{
    Anchor, Connector, Document, End, Group, GroupId, KindId, Page, PageId, Route, Shape, ShapeId,
    default_page_name, default_pages,
};

fn shape(id: &str) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new("crewBar"),
        parent: None,
        x: 1.0,
        y: 2.0,
        w: 452.0,
        h: 44.0,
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
        locked: false,
        name: None,
        group: None,
    }
}

fn page(id: &str, name: &str, shapes: Vec<Shape>) -> Page {
    Page {
        id: PageId::new(id),
        name: name.to_owned(),
        shapes,
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }
}

/// A document of two pages: the first is current and holds `a` (flat), the second holds `b` and
/// the group `g` (parked).
fn two_pages() -> Document {
    let mut second = page("page-7", "Target", vec![shape("b")]);
    second.groups = vec![Group {
        id: GroupId::new("g"),
        parent: None,
    }];
    Document {
        shapes: vec![shape("a")],
        pages: vec![page("page-0", "Page 1", Vec::new()), second],
        current_page: 0,
        next_id: 8,
        ..Document::default()
    }
}

/// A document holds an ordered list of pages › A new document holds one page.
#[test]
fn a_new_document_holds_one_page() {
    let doc = Document::default();
    assert_eq!(doc.pages.len(), 1);
    assert_eq!(doc.pages[0].id, PageId::new("page-0"));
    assert_eq!(doc.pages[0].name, "Page 1");
    assert_eq!(doc.current_page, 0);
    assert!(doc.pages[0].shapes.is_empty());
    assert!(doc.pages[0].groups.is_empty());
    assert_eq!(default_pages(), doc.pages);
}

/// The default name of a page is "Page N", N its position from 1.
#[test]
fn the_default_name_is_page_and_the_position() {
    assert_eq!(default_page_name(1), "Page 1");
    assert_eq!(default_page_name(12), "Page 12");
}

/// A document holds an ordered list of pages › A shape belongs to one page.
#[test]
fn a_shape_belongs_to_one_page() {
    let mut doc = two_pages();
    doc.switch_to(1);
    assert_eq!(doc.current_page, 1);
    assert_eq!(doc.shapes, vec![shape("b")]);
    assert_eq!(doc.groups.len(), 1);
    assert_eq!(doc.pages[0].shapes, vec![shape("a")]);
    assert!(doc.pages[1].shapes.is_empty());
    assert!(doc.pages[1].groups.is_empty());
    doc.switch_to(0);
    assert_eq!(doc, two_pages());
}

/// Switching to the current page changes nothing.
#[test]
fn switching_to_the_current_page_changes_nothing() {
    let mut doc = two_pages();
    doc.switch_to(0);
    assert_eq!(doc, two_pages());
}

/// The three invariants of design D1 hold after a switch, and a broken one is reported.
#[test]
fn the_invariants_hold_after_switch_to() {
    let mut doc = two_pages();
    assert_eq!(doc.page_invariants(), Ok(()));
    doc.switch_to(1);
    assert_eq!(doc.page_invariants(), Ok(()));
    let mut broken = two_pages();
    broken.pages[0].shapes.push(shape("c"));
    assert!(
        broken.page_invariants().is_err(),
        "content parked on the current page"
    );
    let mut broken = two_pages();
    broken.current_page = 2;
    assert!(
        broken.page_invariants().is_err(),
        "current page out of range"
    );
    let mut broken = two_pages();
    broken.pages.clear();
    assert!(broken.page_invariants().is_err(), "no page");
    let mut broken = two_pages();
    broken.pages[1].shapes.push(shape("a"));
    assert!(
        broken.page_invariants().is_err(),
        "one shape id on two pages"
    );
    let mut broken = two_pages();
    broken.pages[1].id = PageId::new("page-0");
    assert!(broken.page_invariants().is_err(), "two pages of one id");
}

/// A connector attached at `to`'s right anchor, free at its start (connectors-model, design D3).
fn connector(id: &str, to: &str) -> Shape {
    let mut s = shape(id);
    s.kind = KindId::new("connector");
    s.connector = Some(Connector {
        from: End {
            x: 0.0,
            y: 0.0,
            shape: None,
            anchor: None,
        },
        to: End {
            x: 10.0,
            y: 10.0,
            shape: Some(ShapeId::new(to)),
            anchor: Some(Anchor::Right),
        },
        route: Route::Elbow,
        points: Vec::new(),
        start_head: None,
        end_head: None,
        label_at: None,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    s
}

/// Spec `pages`, "A connector belongs to the page of its elements": an attached end names a
/// connectable shape of the same page, or the invariant is reported broken (design D3).
#[test]
fn an_attached_end_names_a_connectable_shape_of_the_same_page() {
    let mut doc = two_pages();
    doc.shapes.push(connector("k", "a"));
    assert_eq!(doc.page_invariants(), Ok(()));
    let mut broken = two_pages();
    broken.shapes.push(connector("k", "b"));
    assert!(broken.page_invariants().is_err(), "a shape of another page");
    let mut broken = two_pages();
    broken.shapes.push(connector("k", "nowhere"));
    assert!(broken.page_invariants().is_err(), "a missing shape");
    let mut broken = two_pages();
    let mut avatar = shape("v");
    avatar.kind = KindId::new("avatar");
    broken.shapes.push(avatar);
    broken.shapes.push(connector("k", "v"));
    assert!(
        broken.page_invariants().is_err(),
        "a kind that is not connectable"
    );
    // The parked pages are checked too.
    let mut broken = two_pages();
    broken.pages[1].shapes.push(connector("k", "a"));
    assert!(
        broken.page_invariants().is_err(),
        "a parked connector to the current page"
    );
}

/// `holds_id` finds a shape, a group and a page on any page.
#[test]
fn holds_id_finds_an_id_on_any_page() {
    let doc = two_pages();
    for id in ["a", "b", "g", "page-0", "page-7"] {
        assert!(doc.holds_id(id), "{id}");
    }
    assert!(!doc.holds_id("c"));
}

/// `pages_view` gives every page with its content, the current one included, and `all_shapes`
/// walks the shapes of every page.
#[test]
fn the_full_view_holds_every_page() {
    let mut doc = two_pages();
    doc.switch_to(1);
    let view = doc.pages_view();
    assert_eq!(view.len(), 2);
    assert_eq!(view[0].shapes, vec![shape("a")]);
    assert_eq!(view[1].shapes, vec![shape("b")]);
    assert_eq!(view[1].groups.len(), 1);
    assert_eq!(view[1].name, "Target");
    let mut ids: Vec<&str> = doc.all_shapes().map(|s| s.id.0.as_str()).collect();
    ids.sort_unstable();
    assert_eq!(ids, ["a", "b"]);
}

/// A document written before the pages (no `pages` field) reads as one page "Page 1" that holds
/// every shape (design D2: this is also the migration of a version 1 file).
#[test]
fn a_document_without_pages_reads_as_one_page() {
    let doc: Document = serde_json::from_str(
        r#"{"shapes":[{"id":"a","kind":"crewBar","x":1,"y":2,"w":452,"h":44}],"nextId":3}"#,
    )
    .unwrap();
    assert_eq!(doc.pages, default_pages());
    assert_eq!(doc.current_page, 0);
    assert_eq!(doc.shapes.len(), 1);
    assert_eq!(doc.next_id, 3);
}

/// A document that never used a page is written byte for byte as before the pages.
#[test]
fn the_default_document_serializes_as_before() {
    let text = serde_json::to_string(&Document::default()).unwrap();
    assert_eq!(
        text,
        concat!(
            r#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":true,"#,
            r#""scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"#,
            r#""nextId":0,"assets":[]}"#
        )
    );
}

/// A document whose only page is renamed writes its pages, so that the name is not lost.
#[test]
fn a_renamed_only_page_serializes_its_pages() {
    let mut doc = Document::default();
    doc.pages[0].name = "Page 2".to_owned();
    let text = serde_json::to_string(&doc).unwrap();
    assert!(
        text.contains(r#""pages":[{"id":"page-0","name":"Page 2""#),
        "{text}"
    );
    let back: Document = serde_json::from_str(&text).unwrap();
    assert_eq!(back, doc);
}

/// A document of two pages, with the second current, round-trips through its wire form.
#[test]
fn two_pages_round_trip_through_json() {
    let mut doc = two_pages();
    doc.switch_to(1);
    let text = serde_json::to_string(&doc).unwrap();
    assert!(text.contains(r#""currentPage":1"#), "{text}");
    let back: Document = serde_json::from_str(&text).unwrap();
    assert_eq!(back, doc);
}

//! Spec `pages`, requirement "Duplicating a page", and spec `legend`, "The legend belongs to its
//! page" (change `pages-model`, design D6).

mod common;

use board_core::{Camera, Editor, Input, Shape};
use board_model::{Group, GroupId};
use common::*;

/// The first page holds the Base `B` and the Crew bar `C` inside it; the second page (parked)
/// holds the Crew bars `P` and `Q`, grouped in `g1`, nested in `g0`, and the Post-it `N`.
fn world() -> Editor {
    let mut p = shape("P", "crewBar", None, (600.0, 600.0, 300.0, 44.0));
    p.group = Some(GroupId::new("g1"));
    let mut q = shape("Q", "crewBar", None, (600.0, 700.0, 300.0, 44.0));
    q.group = Some(GroupId::new("g1"));
    let mut n = shape("N", "postIt", None, (1000.0, 600.0, 200.0, 200.0));
    n.group = Some(GroupId::new("g0"));
    let mut second = page("page-5", "Today", vec![p, q, n]);
    second.groups = vec![
        Group {
            id: GroupId::new("g0"),
            parent: None,
        },
        Group {
            id: GroupId::new("g1"),
            parent: Some(GroupId::new("g0")),
        },
    ];
    paged_editor(
        vec![
            shape("B", "base", None, (100.0, 100.0, 416.0, 400.0)),
            shape("C", "crewBar", Some("B"), (120.0, 200.0, 300.0, 44.0)),
        ],
        vec![second],
        6,
    )
}

fn boxes(shapes: &[Shape]) -> Vec<(String, f64, f64, f64, f64)> {
    shapes
        .iter()
        .map(|s| (s.kind.0.clone(), s.x, s.y, s.w, s.h))
        .collect()
}

/// Duplicating a page › A duplicate has the same shapes under new ids.
#[test]
fn a_duplicate_has_the_same_shapes_under_new_ids() {
    let mut e = world();
    let originals = e.document().shapes.clone();
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().pages.len(), 3);
    assert_eq!(e.document().current_page, 1);
    let copies = e.document().shapes.clone();
    assert_eq!(boxes(&copies), boxes(&originals));
    for c in &copies {
        assert!(originals.iter().all(|o| o.id != c.id), "{} is new", c.id.0);
    }
    assert_eq!(copies[1].parent.as_ref(), Some(&copies[0].id));
    assert_eq!(page_ids(&e, "page-0"), ["B", "C"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Duplicating a page › A duplicate is named after its original.
#[test]
fn a_duplicate_is_named_after_its_original() {
    let mut e = world();
    duplicate_page(&mut e, "page-5", Some("Today copy"));
    assert_eq!(page_names(&e), ["Page 1", "Today", "Today copy"]);
    duplicate_page(&mut e, "page-5", Some("  Copie de Today "));
    assert_eq!(page_names(&e)[2], "Copie de Today");
}

/// Duplicating a page › A duplicate without a name is named in English.
#[test]
fn a_duplicate_without_a_name_is_named_in_english() {
    let mut e = world();
    duplicate_page(&mut e, "page-5", None);
    assert_eq!(page_names(&e), ["Page 1", "Today", "Today copy"]);
}

/// Duplicating a page › The duplicate is current and the original is untouched.
#[test]
fn the_duplicate_is_current_and_the_original_is_untouched() {
    let mut e = world();
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["B", "C"]);
    pan(&mut e, 30.0, 30.0);
    let camera = e.camera();
    let before = e.document().pages_view();
    let d = duplicate_page(&mut e, "page-0", None);
    assert!(d.reset);
    assert!(sel(&e).is_empty());
    assert_eq!(e.camera(), Camera::default());
    let after = e.document().pages_view();
    assert_eq!(after[0], before[0]);
    assert_eq!(after[2], before[1]);
    switch(&mut e, "page-0");
    assert_eq!(sel(&e), ["B", "C"]);
    assert_eq!(e.camera(), camera);
}

/// Duplicating a page › The groups of a duplicate are new groups.
#[test]
fn the_groups_of_a_duplicate_are_new_groups() {
    let mut e = world();
    duplicate_page(&mut e, "page-5", None);
    assert_eq!(e.document().current_page, 2);
    let doc = e.document();
    assert_eq!(doc.groups.len(), 2);
    let (outer, inner) = (&doc.groups[0], &doc.groups[1]);
    assert!(outer.id.0 != "g0" && outer.id.0 != "g1");
    assert!(inner.id.0 != "g0" && inner.id.0 != "g1");
    assert_eq!(inner.parent.as_ref(), Some(&outer.id));
    assert_eq!(doc.shapes[0].group.as_ref(), Some(&inner.id));
    assert_eq!(doc.shapes[1].group.as_ref(), Some(&inner.id));
    assert_eq!(doc.shapes[2].group.as_ref(), Some(&outer.id));
    assert_eq!(doc.page_invariants(), Ok(()));
}

/// Duplicating a page › A duplicate keeps the order.
#[test]
fn a_duplicate_keeps_the_order() {
    let mut e = paged_editor(
        vec![
            shape("s1", "base", None, (0.0, 0.0, 416.0, 400.0)),
            shape("s2", "crewBar", None, (900.0, 0.0, 300.0, 44.0)),
            shape("s3", "crewPlatform", None, (900.0, 100.0, 300.0, 44.0)),
            shape("s4", "postIt", None, (900.0, 300.0, 200.0, 200.0)),
            shape("s5", "text", None, (900.0, 600.0, 200.0, 40.0)),
        ],
        Vec::new(),
        6,
    );
    let originals = e.document().shapes.clone();
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().current_page, 1);
    assert_eq!(boxes(&e.document().shapes), boxes(&originals));
}

/// The ids of a duplicate come from the counter in a fixed order: the shapes in paint order, the
/// groups in list order, then the page (design D6), so that a replay gives the same ids.
#[test]
fn the_ids_of_a_duplicate_are_issued_in_a_fixed_order() {
    let mut e = world();
    duplicate_page(&mut e, "page-5", None);
    let doc = e.document();
    let ids: Vec<&str> = doc.shapes.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(ids, ["crewBar-6", "crewBar-7", "postIt-8"]);
    let groups: Vec<&str> = doc.groups.iter().map(|g| g.id.0.as_str()).collect();
    assert_eq!(groups, ["group-9", "group-10"]);
    assert_eq!(current(&e), "page-11");
    assert_eq!(doc.next_id, 12);
}

/// The legend belongs to its page › The duplicate of a page with a legend has a legend.
#[test]
fn the_duplicate_of_a_page_with_a_legend_has_a_legend() {
    for original_is_current in [true, false] {
        let content = vec![
            shape("G", "crewGovernance", None, (0.0, 0.0, 400.0, 44.0)),
            shape("L", "legend", None, (50.0, 600.0, 10.0, 10.0)),
        ];
        let mut e = if original_is_current {
            paged_editor(content, Vec::new(), 3)
        } else {
            paged_editor(Vec::new(), vec![page("page-2", "Page 2", content)], 3)
        };
        let id = if original_is_current {
            "page-0"
        } else {
            "page-2"
        };
        duplicate_page(&mut e, id, None);
        let legends = e
            .document()
            .shapes
            .iter()
            .filter(|s| s.kind.as_str() == "legend")
            .count();
        assert_eq!(legends, 1, "original current: {original_is_current}");
        let rows: Vec<String> = e.legend_rows().into_iter().map(|r| r.id).collect();
        assert_eq!(rows, ["crewGovernance"]);
    }
}

/// Duplicating is ignored during a gesture, while a text is open and for an unknown page.
#[test]
fn duplicating_waits_for_the_gesture_and_the_text() {
    let mut e = world();
    down(&mut e, 110.0, 250.0);
    duplicate_page(&mut e, "page-0", None);
    up(&mut e, 110.0, 250.0);
    duplicate_page(&mut e, "page-77", None);
    assert_eq!(e.document().pages.len(), 2);
    create(&mut e, "postIt", 900.0, 1300.0);
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().pages.len(), 2);
    e.handle(Input::CommitText {
        text: "Plan".to_owned(),
        min_height: 200.0,
        t: 0.0,
    });
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().pages.len(), 3);
}

/// A frame belongs to its page › Duplicating a page copies its frames (spec `pages` changed by
/// `frames`).
#[test]
fn duplicating_a_page_copies_its_frames() {
    let mut intro = shape("F", "frame", None, (0.0, 0.0, 1280.0, 720.0));
    intro.name = Some("Intro".to_owned());
    let mut detail = shape("G", "frame", None, (2000.0, 0.0, 1280.0, 720.0));
    detail.name = Some("Detail".to_owned());
    let bar = shape("C", "crewBar", None, (100.0, 100.0, 300.0, 44.0));
    let mut e = paged_editor(vec![intro, detail, bar], vec![], 10);
    duplicate_page(&mut e, "page-0", None);
    let copies = e.document().shapes.clone();
    let kinds: Vec<&str> = copies.iter().map(|s| s.kind.as_str()).collect();
    assert_eq!(kinds, ["frame", "frame", "crewBar"]);
    let names: Vec<Option<&str>> = copies.iter().map(|s| s.name.as_deref()).collect();
    assert_eq!(names, [Some("Intro"), Some("Detail"), None]);
    for c in &copies {
        assert!(
            !["F", "G", "C"].contains(&c.id.0.as_str()),
            "{} is new",
            c.id.0
        );
    }
    let first = &e.document().pages[0].shapes;
    let originals: Vec<&str> = first.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(originals, ["F", "G", "C"]);
}

// ------------------------------------------- The slides follow the operations on the pages
// (spec `pages` changed by `presentation-sequence`, design D4)

/// A frame named `id`, at `x`.
fn slide(id: &str, x: f64) -> Shape {
    let mut s = shape(id, "frame", None, (x, 0.0, 320.0, 180.0));
    s.name = Some(id.to_owned());
    s
}

/// The page "Today" (`page-0`, current) holds the frames `A` and `B` in that paint order, the page
/// "Target" (`page-5`) the frame `C`; the sequence is `order`.
fn today_and_target(order: &[&str]) -> Editor {
    let mut e = Editor::new();
    e.seed(board_core::Document {
        shapes: vec![slide("A", 0.0), slide("B", 500.0)],
        pages: vec![
            page("page-0", "Today", Vec::new()),
            page("page-5", "Target", vec![slide("C", 0.0)]),
        ],
        next_id: 6,
        presentation: order
            .iter()
            .map(|id| board_core::ShapeId::new(id))
            .collect(),
        ..board_core::Document::default()
    });
    e
}

/// The names of the slides with the name of the page that holds each frame.
fn slides_with_pages(e: &Editor) -> Vec<(String, String)> {
    let d = e.document();
    let pages = d.pages_view();
    d.presentation
        .iter()
        .map(|id| {
            let page = pages
                .iter()
                .find(|p| p.shapes.iter().any(|s| &s.id == id))
                .expect("a frame of a page");
            let name = page
                .shapes
                .iter()
                .find(|s| &s.id == id)
                .and_then(|s| s.name.clone())
                .unwrap_or_default();
            (name, page.name.clone())
        })
        .collect()
}

fn pairs(list: &[(&str, &str)]) -> Vec<(String, String)> {
    list.iter()
        .map(|(a, b)| ((*a).to_owned(), (*b).to_owned()))
        .collect()
}

/// The slides follow the operations on the pages › Duplicating a page puts its slides after the
/// slides of the page.
#[test]
fn duplicating_a_page_puts_its_slides_after_the_slides_of_the_page() {
    let mut e = today_and_target(&[]);
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(
        slides_with_pages(&e),
        pairs(&[
            ("A", "Today"),
            ("B", "Today"),
            ("A", "Today copy"),
            ("B", "Today copy"),
            ("C", "Target"),
        ])
    );
    assert_eq!(e.undo_count(), 1, "one step");
}

/// The slides follow the operations on the pages › The copies follow the order of the slides, not
/// the paint order.
#[test]
fn the_copies_follow_the_order_of_the_slides_not_the_paint_order() {
    let mut e = today_and_target(&["B", "C", "A"]);
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(
        slides_with_pages(&e),
        pairs(&[
            ("B", "Today"),
            ("C", "Target"),
            ("A", "Today"),
            ("B", "Today copy"),
            ("A", "Today copy"),
        ])
    );
}

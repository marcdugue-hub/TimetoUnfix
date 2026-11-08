//! A gesture acts on the current page only (change `pages-model`, design D1 and D7): guards of the
//! scenarios of `pages`, `shape-lifecycle`, `selection-composition`, `groups`, `legend` and
//! `clipboard` on a document of two pages. The current page is held flat in the document, so every
//! rule that reads the shapes reads it and no other: these tests hold by construction and guard it.

mod common;

use board_core::{ComposeCommand, Editor, Fragment, Input, Shape};
use common::*;

/// The first page (`page-0`, current) holds `first`; the second (`page-5`, parked) holds `second`.
fn pages(first: Vec<Shape>, second: Vec<Shape>) -> Editor {
    paged_editor(first, vec![page("page-5", "Page 2", second)], 20)
}

fn bar(id: &str, x: f64, y: f64, w: f64) -> Shape {
    shape(id, "crewBar", None, (x, y, w, 44.0))
}

fn paste(e: &mut Editor, fragment: &Fragment, x: f64, y: f64) {
    e.handle(Input::Paste {
        fragment: fragment.clone(),
        x,
        y,
        t: 0.0,
    });
}

fn select_all(e: &mut Editor) {
    key(e, "a", accel());
}

fn delete(e: &mut Editor) {
    key(e, "Delete", mods());
}

fn show_legend(e: &mut Editor) {
    e.handle(Input::ShowLegend {
        width: 1000.0,
        height: 800.0,
        t: 0.0,
    });
}

fn legends(e: &Editor) -> Vec<Shape> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "legend")
        .cloned()
        .collect()
}

fn rows(e: &Editor) -> Vec<String> {
    e.legend_rows().into_iter().map(|r| r.id).collect()
}

// ------------------------------------------------------------------ pages

/// A gesture acts on the current page only › A Base of another page does not stop a drag.
#[test]
fn a_base_of_another_page_does_not_stop_a_drag() {
    let mut e = pages(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![shape("B", "base", None, (500.0, 100.0, 300.0, 300.0))],
    );
    drag(&mut e, (250.0, 250.0), (650.0, 250.0));
    assert_eq!(pos(&e, "A"), (500.0, 100.0));
}

/// A gesture acts on the current page only › A Base of another page holds no member.
#[test]
fn a_base_of_another_page_holds_no_member() {
    let mut e = pages(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        Vec::new(),
    );
    switch(&mut e, "page-5");
    create(&mut e, "crewBar", 250.0, 250.0);
    assert_eq!(e.document().shapes[0].parent, None);
    switch(&mut e, "page-0");
    assert!(e.document().shapes.iter().all(|s| s.parent.is_none()));
}

/// A gesture acts on the current page only › A click hits the current page only.
#[test]
fn a_click_hits_the_current_page_only() {
    let mut e = pages(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        Vec::new(),
    );
    switch(&mut e, "page-5");
    click(&mut e, 250.0, 250.0);
    assert!(sel(&e).is_empty());
}

/// A gesture acts on the current page only › Select all takes the current page.
#[test]
fn select_all_takes_the_current_page() {
    let mut e = pages(
        vec![bar("a1", 0.0, 0.0, 300.0), bar("a2", 0.0, 100.0, 300.0)],
        vec![
            bar("b1", 0.0, 0.0, 300.0),
            bar("b2", 0.0, 100.0, 300.0),
            bar("b3", 0.0, 200.0, 300.0),
        ],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    assert_eq!(sel(&e), ["b1", "b2", "b3"]);
}

/// A gesture acts on the current page only › Deleting acts on the current page.
#[test]
fn deleting_acts_on_the_current_page() {
    let mut e = pages(
        vec![bar("a1", 0.0, 0.0, 300.0), bar("a2", 0.0, 100.0, 300.0)],
        vec![bar("b1", 0.0, 0.0, 300.0)],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    delete(&mut e);
    assert!(e.document().shapes.is_empty());
    assert_eq!(page_ids(&e, "page-0"), ["a1", "a2"]);
}

/// A gesture acts on the current page only › A guide ignores another page.
#[test]
fn a_guide_ignores_another_page() {
    let mut e = pages(
        vec![bar("a", 300.0, 0.0, 300.0)],
        vec![bar("b", 0.0, 400.0, 300.0)],
    );
    switch(&mut e, "page-5");
    down(&mut e, 150.0, 420.0);
    for i in 1..=10 {
        mv(&mut e, 150.0 + 30.0 * f64::from(i) + 3.0, 420.0);
    }
    let d = e.handle(Input::PointerMove {
        x: 453.0,
        y: 420.0,
        mods: mods(),
        t: 0.0,
    });
    assert!(d.guides.is_empty());
    up(&mut e, 453.0, 420.0);
    assert_eq!(pos(&e, "b"), (303.0, 400.0));
}

// ------------------------------------------------------------------ shape-lifecycle

/// Shapes are created, contained and deleted on the current page › A shape created on a page is
/// on that page.
#[test]
fn a_shape_created_on_a_page_is_on_that_page() {
    let mut e = pages(Vec::new(), Vec::new());
    switch(&mut e, "page-5");
    create(&mut e, "baseStronglyAligned", 300.0, 300.0);
    assert_eq!(e.document().shapes.len(), 1);
    assert!(page_ids(&e, "page-0").is_empty());
}

/// Shapes are created, contained and deleted on the current page › A shape created over a Base of
/// another page has no parent.
#[test]
fn a_shape_created_over_a_base_of_another_page_has_no_parent() {
    let mut e = pages(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        Vec::new(),
    );
    switch(&mut e, "page-5");
    create(&mut e, "crewBar", 250.0, 250.0);
    assert_eq!(e.document().shapes[0].parent, None);
}

/// Shapes are created, contained and deleted on the current page › Deleting a Base deletes the
/// members of its page only.
#[test]
fn deleting_a_base_deletes_the_members_of_its_page_only() {
    let mut e = pages(
        vec![
            shape("A", "base", None, (100.0, 100.0, 300.0, 300.0)),
            shape("m", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
        ],
        vec![shape("n", "crewBar", None, (150.0, 180.0, 100.0, 40.0))],
    );
    click(&mut e, 110.0, 300.0);
    assert_eq!(sel(&e), ["A"]);
    delete(&mut e);
    assert!(e.document().shapes.is_empty());
    assert_eq!(page_ids(&e, "page-5"), ["n"]);
}

/// Shapes are created, contained and deleted on the current page › A new shape is on top of its
/// page.
#[test]
fn a_new_shape_is_on_top_of_its_page() {
    let mut e = pages(
        vec![shape("p", "postIt", None, (0.0, 0.0, 200.0, 200.0))],
        vec![bar("b1", 0.0, 0.0, 300.0), bar("b2", 0.0, 100.0, 300.0)],
    );
    switch(&mut e, "page-5");
    create(&mut e, "postIt", 900.0, 900.0);
    let last = e.document().shapes.last().expect("a shape");
    assert_eq!(last.kind.as_str(), "postIt");
    assert_eq!(e.document().shapes.len(), 3);
}

// ------------------------------------------------------------------ selection-composition

/// The selection and the composition commands work on the current page › Select all takes the
/// shapes of the page.
#[test]
fn select_all_takes_the_shapes_of_the_page() {
    let mut e = pages(
        vec![bar("a1", 0.0, 0.0, 300.0), bar("a2", 0.0, 100.0, 300.0)],
        vec![
            bar("b1", 0.0, 0.0, 300.0),
            bar("b2", 0.0, 100.0, 300.0),
            bar("b3", 0.0, 200.0, 300.0),
        ],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    assert_eq!(sel(&e).len(), 3);
    assert!(sel(&e).iter().all(|id| id.starts_with('b')));
}

/// The selection and the composition commands work on the current page › A rectangle selects on
/// its page.
#[test]
fn a_rectangle_selects_on_its_page() {
    let mut e = pages(vec![bar("a", 100.0, 100.0, 300.0)], Vec::new());
    switch(&mut e, "page-5");
    drag(&mut e, (50.0, 50.0), (500.0, 200.0));
    assert!(sel(&e).is_empty());
}

/// The selection and the composition commands work on the current page › A composition command
/// leaves the other pages alone.
#[test]
fn a_composition_command_leaves_the_other_pages_alone() {
    let mut e = pages(
        vec![bar("a", 0.0, 0.0, 100.0)],
        vec![bar("b", 0.0, 0.0, 200.0), bar("c", 0.0, 100.0, 300.0)],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    e.handle(Input::Compose {
        command: ComposeCommand::SameWidth,
        text_mins: Vec::new(),
        t: 0.0,
    });
    assert_eq!(get(&e, "c").w, 200.0);
    switch(&mut e, "page-0");
    assert_eq!(get(&e, "a").w, 100.0);
}

/// The selection and the composition commands work on the current page › The palette follows the
/// page.
#[test]
fn the_palette_follows_the_page() {
    let mut e = pages(
        vec![bar("a1", 0.0, 0.0, 300.0), bar("a2", 0.0, 100.0, 300.0)],
        Vec::new(),
    );
    select_all(&mut e);
    let d = switch(&mut e, "page-5");
    assert_eq!(d.composition.units, 0);
    let d = switch(&mut e, "page-0");
    assert_eq!(d.composition.units, 2);
}

// ------------------------------------------------------------------ groups

/// A group belongs to one page › A group stays on its page.
#[test]
fn a_group_stays_on_its_page() {
    let mut e = pages(
        vec![bar("a", 0.0, 0.0, 300.0)],
        vec![bar("b1", 0.0, 0.0, 300.0), bar("b2", 0.0, 100.0, 300.0)],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    e.handle(Input::GroupUnits { t: 0.0 });
    assert_eq!(e.document().groups.len(), 1);
    switch(&mut e, "page-0");
    assert!(e.document().groups.is_empty());
    click(&mut e, 150.0, 22.0);
    assert_eq!(sel(&e), ["a"]);
}

/// A group belongs to one page › Deleting a page deletes its groups.
#[test]
fn deleting_a_page_deletes_its_groups() {
    let mut e = pages(
        Vec::new(),
        vec![bar("b1", 0.0, 0.0, 300.0), bar("b2", 0.0, 100.0, 300.0)],
    );
    switch(&mut e, "page-5");
    select_all(&mut e);
    e.handle(Input::GroupUnits { t: 0.0 });
    delete_page(&mut e, "page-5");
    assert!(e.document().all_groups().next().is_none());
}

// ------------------------------------------------------------------ legend

/// The legend belongs to its page › Each page lists its own symbols.
#[test]
fn each_page_lists_its_own_symbols() {
    let mut e = pages(
        vec![
            shape("G", "crewGovernance", None, (0.0, 0.0, 400.0, 44.0)),
            shape("L1", "legend", None, (0.0, 600.0, 10.0, 10.0)),
        ],
        vec![
            shape("F", "forumMarket", None, (0.0, 0.0, 300.0, 300.0)),
            shape("L2", "legend", None, (0.0, 600.0, 10.0, 10.0)),
        ],
    );
    assert_eq!(rows(&e), ["crewGovernance"]);
    switch(&mut e, "page-5");
    assert_eq!(rows(&e), ["forumMarket"]);
}

/// The legend belongs to its page › The Legend button inserts one per page.
#[test]
fn the_legend_button_inserts_one_per_page() {
    let mut e = pages(Vec::new(), Vec::new());
    show_legend(&mut e);
    create_page(&mut e, None);
    show_legend(&mut e);
    assert_eq!(legends(&e).len(), 1);
    switch(&mut e, "page-0");
    assert_eq!(legends(&e).len(), 1);
}

/// The legend belongs to its page › The Legend button ignores the legend of another page.
#[test]
fn the_legend_button_ignores_the_legend_of_another_page() {
    let mut e = pages(Vec::new(), Vec::new());
    show_legend(&mut e);
    let first = legends(&e)[0].clone();
    switch(&mut e, "page-5");
    pan(&mut e, 5000.0, 3000.0);
    show_legend(&mut e);
    let second = legends(&e);
    assert_eq!(second.len(), 1);
    assert_ne!(second[0].id, first.id);
    assert_eq!(sel(&e), std::slice::from_ref(&second[0].id.0));
    let (cx, cy) = e.to_doc(500.0, 400.0);
    assert!((second[0].x + second[0].w / 2.0 - cx).abs() < 0.01);
    assert!((second[0].y + second[0].h / 2.0 - cy).abs() < 0.01);
    switch(&mut e, "page-0");
    assert_eq!(legends(&e)[0], first);
}

/// The legend belongs to its page › A change on another page does not change the legend.
#[test]
fn a_change_on_another_page_does_not_change_the_legend() {
    let mut e = pages(
        vec![shape("L", "legend", None, (0.0, 600.0, 10.0, 10.0))],
        Vec::new(),
    );
    switch(&mut e, "page-5");
    create(&mut e, "crewPlatform", 300.0, 300.0);
    switch(&mut e, "page-0");
    assert!(rows(&e).is_empty());
}

// ------------------------------------------------------------------ clipboard

/// Copying, cutting, pasting and duplicating act on the current page › A copy pastes into another
/// page with new ids.
#[test]
fn a_copy_pastes_into_another_page_with_new_ids() {
    let mut e = pages(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        Vec::new(),
    );
    click(&mut e, 110.0, 300.0);
    let copy = e.copy_fragment().expect("a copy");
    switch(&mut e, "page-5");
    paste(&mut e, &copy, 600.0, 500.0);
    let pasted = e.document().shapes[0].clone();
    assert_ne!(pasted.id.0, "A");
    assert_eq!(
        (pasted.x + pasted.w / 2.0, pasted.y + pasted.h / 2.0),
        (600.0, 500.0)
    );
    assert_eq!(sel(&e), std::slice::from_ref(&pasted.id.0));
    assert_eq!(page_ids(&e, "page-0"), ["A"]);
}

/// Copying, cutting, pasting and duplicating act on the current page › A cut moves a shape to
/// another page.
#[test]
fn a_cut_moves_a_shape_to_another_page() {
    let mut e = pages(vec![bar("c", 0.0, 0.0, 300.0)], Vec::new());
    click(&mut e, 150.0, 22.0);
    let copy = e.copy_fragment().expect("a copy");
    delete(&mut e);
    switch(&mut e, "page-5");
    paste(&mut e, &copy, 600.0, 500.0);
    assert!(page_ids(&e, "page-0").is_empty());
    assert_eq!(e.document().shapes.len(), 1);
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert!(e.document().shapes.is_empty());
}

/// Copying, cutting, pasting and duplicating act on the current page › A duplicate stays on its
/// page.
#[test]
fn a_duplicate_stays_on_its_page() {
    let mut e = pages(
        vec![bar("c", 0.0, 0.0, 300.0)],
        vec![bar("d", 0.0, 0.0, 300.0)],
    );
    click(&mut e, 150.0, 22.0);
    key(&mut e, "d", accel());
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(page_ids(&e, "page-5"), ["d"]);
}

/// Copying, cutting, pasting and duplicating act on the current page › A paste takes its parent
/// among the shapes of its page.
#[test]
fn a_paste_takes_its_parent_among_the_shapes_of_its_page() {
    let mut e = pages(
        vec![bar("c", 900.0, 900.0, 300.0)],
        vec![shape("B", "base", None, (100.0, 100.0, 416.0, 400.0))],
    );
    click(&mut e, 1050.0, 922.0);
    let copy = e.copy_fragment().expect("a copy");
    switch(&mut e, "page-5");
    paste(&mut e, &copy, 300.0, 300.0);
    let pasted = e.document().shapes.last().expect("pasted").clone();
    assert_eq!(pasted.parent.as_ref().map(|p| p.0.as_str()), Some("B"));
}

/// Copying, cutting, pasting and duplicating act on the current page › The cascade does not follow
/// a switch.
#[test]
fn the_cascade_does_not_follow_a_switch() {
    let mut e = pages(vec![bar("c", 0.0, 0.0, 300.0)], Vec::new());
    click(&mut e, 150.0, 22.0);
    let copy = e.copy_fragment().expect("a copy");
    paste(&mut e, &copy, 600.0, 500.0);
    paste(&mut e, &copy, 600.0, 500.0);
    let second = e.document().shapes.last().expect("pasted").clone();
    assert_ne!(
        (second.x, second.y),
        (450.0, 478.0),
        "the second paste cascades"
    );
    switch(&mut e, "page-5");
    paste(&mut e, &copy, 600.0, 500.0);
    let pasted = e.document().shapes[0].clone();
    assert_eq!((pasted.x, pasted.y), (450.0, 478.0));
}

//! Spec `undo-redo`, requirement "An undo or a redo of a step of another page makes that page
//! current", with the scenarios of `pages`, `groups` and `legend` that rest on it (change
//! `pages-model`, design D5).

mod common;

use board_core::{Editor, Input};
use common::*;

/// The first page (`page-0`, current) holds the Base `A` at (100, 100); the second (`page-5`)
/// holds the Crew bar `C` at (600, 600).
fn world() -> Editor {
    two_pages()
}

/// An undo or a redo of a step of another page makes that page current › Undo of a step on
/// another page switches to it.
#[test]
fn undo_of_a_step_on_another_page_switches_to_it() {
    let mut e = world();
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    assert_eq!(pos(&e, "A"), (150.0, 100.0));
    switch(&mut e, "page-5");
    let second = e.document().shapes.clone();
    let d = undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(d.reset, "the page entered is drawn again");
    assert_eq!(d.page, "page-0");
    assert_eq!(e.document().pages[1].shapes, second);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// An undo or a redo of a step of another page makes that page current › Redo of a step on another
/// page switches to it.
#[test]
fn redo_of_a_step_on_another_page_switches_to_it() {
    let mut e = world();
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    undo(&mut e);
    switch(&mut e, "page-5");
    redo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(pos(&e, "A"), (150.0, 100.0));
}

/// An undo or a redo of a step of another page makes that page current › The selection of that
/// page is given back.
#[test]
fn the_selection_of_that_page_is_given_back() {
    let mut e = world();
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    assert_eq!(sel(&e), ["A"]);
    switch(&mut e, "page-5");
    click(&mut e, 700.0, 620.0);
    assert_eq!(sel(&e), ["C"]);
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(sel(&e), ["A"]);
}

/// An undo or a redo of a step of another page makes that page current › A step on the current
/// page does not switch.
#[test]
fn a_step_on_the_current_page_does_not_switch() {
    let mut e = world();
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    switch(&mut e, "page-5");
    drag(&mut e, (700.0, 620.0), (700.0, 720.0));
    assert_eq!(pos(&e, "C"), (600.0, 700.0));
    let d = undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(pos(&e, "C"), (600.0, 600.0));
    assert!(!d.reset);
}

/// An undo or a redo of a step of another page makes that page current › Undo follows the order of
/// the gestures across pages.
#[test]
fn undo_follows_the_order_of_the_gestures_across_pages() {
    let mut e = world();
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    switch(&mut e, "page-5");
    drag(&mut e, (700.0, 620.0), (700.0, 720.0));
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(pos(&e, "C"), (600.0, 600.0));
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(e.undo_count(), 0);
    assert_eq!(e.redo_count(), 2);
}

/// An undo or a redo of a step of another page makes that page current › The camera of that page
/// is given back.
#[test]
fn the_camera_of_that_page_is_given_back() {
    let mut e = world();
    zoom_at(&mut e, 10.0, 10.0, -40.0);
    let zoomed = e.camera();
    let (sx, sy) = e.to_screen(250.0, 250.0);
    let (tx, ty) = e.to_screen(300.0, 250.0);
    drag(&mut e, (sx, sy), (tx, ty));
    assert_ne!(pos(&e, "A"), (100.0, 100.0));
    switch(&mut e, "page-5");
    zoom_at(&mut e, 10.0, 10.0, 80.0);
    assert_ne!(e.camera(), zoomed);
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.camera(), zoomed);
}

/// An undo or a redo of a step of another page makes that page current › A creation undone from
/// another page.
#[test]
fn a_creation_undone_from_another_page() {
    let mut e = world();
    create(&mut e, "crewBar", 900.0, 200.0);
    assert_eq!(e.document().shapes.len(), 2);
    switch(&mut e, "page-5");
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
}

/// Each page remembers its camera and its selection › The remembered selection drops deleted
/// shapes.
#[test]
fn the_remembered_selection_drops_deleted_shapes() {
    let mut e = world();
    create(&mut e, "baseStronglyAligned", 900.0, 900.0);
    assert_eq!(sel(&e).len(), 1);
    switch(&mut e, "page-5");
    let d = undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert!(sel(&e).is_empty());
    assert!(d.selection.is_empty());
}

/// Switching the current page is not an undo step › A switch adds no step, after an undo that
/// switched the page.
#[test]
fn a_switch_adds_no_step_after_a_cross_page_undo() {
    let mut e = world();
    create(&mut e, "crewBar", 900.0, 200.0);
    drag(&mut e, (250.0, 250.0), (300.0, 250.0));
    switch(&mut e, "page-5");
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert_eq!((e.undo_count(), e.redo_count()), (1, 1));
    switch(&mut e, "page-5");
    switch(&mut e, "page-0");
    assert_eq!((e.undo_count(), e.redo_count()), (1, 1));
    undo(&mut e);
    assert_eq!(ids(&e), ["A"]);
}

/// A group belongs to one page › Undoing a grouping made on another page.
#[test]
fn undoing_a_grouping_made_on_another_page() {
    let mut e = paged_editor(
        vec![
            shape("a", "crewBar", None, (0.0, 0.0, 300.0, 44.0)),
            shape("b", "crewBar", None, (0.0, 200.0, 300.0, 44.0)),
        ],
        vec![page("page-5", "Page 2", Vec::new())],
        6,
    );
    key(&mut e, "a", accel());
    e.handle(Input::GroupUnits { t: 0.0 });
    assert_eq!(e.document().groups.len(), 1);
    switch(&mut e, "page-5");
    assert!(e.document().groups.is_empty());
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert!(e.document().groups.is_empty());
    assert!(e.document().shapes.iter().all(|s| s.group.is_none()));
}

/// A step on a page that is then deleted: undoing the deletion brings the page back, and the next
/// undo reverts the step with that page current (design D5).
#[test]
fn a_step_on_a_deleted_page_is_undone_after_the_page_comes_back() {
    let mut e = world();
    switch(&mut e, "page-5");
    drag(&mut e, (700.0, 620.0), (700.0, 720.0));
    switch(&mut e, "page-0");
    delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0"]);
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(pos(&e, "C"), (600.0, 700.0));
    switch(&mut e, "page-0");
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(pos(&e, "C"), (600.0, 600.0));
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// The legend belongs to its page › Undoing a step of another page updates its legend.
#[test]
fn undoing_a_step_of_another_page_updates_its_legend() {
    let mut e = paged_editor(
        vec![shape("L", "legend", None, (0.0, 0.0, 10.0, 10.0))],
        vec![page("page-5", "Page 2", Vec::new())],
        6,
    );
    create(&mut e, "forumMarket", 900.0, 900.0);
    assert_eq!(e.legend_rows().len(), 1);
    switch(&mut e, "page-5");
    undo(&mut e);
    assert_eq!(current(&e), "page-0");
    assert!(e.legend_rows().is_empty());
    let legend = get(&e, "L").clone();
    let fresh = editor(vec![shape("L", "legend", None, (0.0, 0.0, 10.0, 10.0))]);
    let empty = get(&fresh, "L").clone();
    assert_eq!((legend.w, legend.h), (empty.w, empty.h));
}

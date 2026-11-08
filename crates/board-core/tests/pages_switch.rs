//! Spec `pages`, requirements "Switching the current page" and "Each page remembers its camera and
//! its selection", spec `undo-redo`, "Switching the current page is not an undo step", and spec
//! `board-core`, "The page draws the current page only" (change `pages-model`, design D4, D9).

mod common;

use board_core::{Camera, Mods, ShapeId};
use common::*;

/// Switching the current page › Switching shows the other page.
#[test]
fn switching_shows_the_other_page() {
    let mut e = two_pages();
    let d = switch(&mut e, "page-5");
    assert!(d.reset, "the page forgets what it drew");
    assert_eq!(d.page, "page-5");
    let changed: Vec<&str> = d.changed.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(changed, ["C"]);
    let pages: Vec<(&str, &str)> = d
        .pages
        .iter()
        .map(|p| (p.id.as_str(), p.name.as_str()))
        .collect();
    assert_eq!(pages, [("page-0", "Page 1"), ("page-5", "Page 2")]);
    assert_eq!(ids(&e), ["C"]);
    let d = switch(&mut e, "page-0");
    assert!(d.reset);
    let changed: Vec<&str> = d.changed.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(changed, ["A"]);
    assert_eq!(d.page, "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(page_ids(&e, "page-5"), ["C"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Every delta names the pages and the current page, not only the delta of a switch.
#[test]
fn every_delta_lists_the_pages() {
    let mut e = two_pages();
    let d = e.full_delta();
    assert_eq!(d.page, "page-0");
    assert_eq!(d.pages.len(), 2);
}

/// Switching the current page › Switching to the current page does nothing.
#[test]
fn switching_to_the_current_page_does_nothing() {
    let mut e = two_pages();
    click(&mut e, 110.0, 250.0);
    assert_eq!(sel(&e), ["A"]);
    let before = e.document().clone();
    let d = switch(&mut e, "page-0");
    assert!(!d.reset);
    assert!(d.changed.is_empty());
    assert_eq!(e.document(), &before);
    assert_eq!(sel(&e), ["A"]);
    // An unknown page is ignored too.
    let d = switch(&mut e, "page-77");
    assert!(!d.reset);
    assert_eq!(e.document(), &before);
    assert_eq!(current(&e), "page-0");
    // The pages are listed all the same.
    assert_eq!(d.pages.len(), 2);
}

/// Switching the current page › Switching is ignored during a gesture.
#[test]
fn switching_is_ignored_during_a_gesture() {
    let mut e = two_pages();
    down(&mut e, 110.0, 250.0);
    mv(&mut e, 130.0, 250.0);
    switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-0");
    mv(&mut e, 160.0, 250.0);
    up(&mut e, 160.0, 250.0);
    assert_eq!(pos(&e, "A"), (150.0, 100.0));
    assert_eq!(e.undo_count(), 1);
    // A switch requested once the gesture is over is applied.
    switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
}

/// Switching the current page › Switching leaves the tool armed.
#[test]
fn switching_leaves_the_tool_armed() {
    let mut e = two_pages();
    arm(&mut e, "crewBar");
    switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
    assert_eq!(tool(&mut e).as_deref(), Some("crewBar"));
    click(&mut e, 600.0, 200.0);
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(page_ids(&e, "page-0"), ["A"]);
}

/// Each page remembers its camera and its selection › The camera is remembered per page.
#[test]
fn the_camera_is_remembered_per_page() {
    let mut e = two_pages();
    zoom_at(&mut e, 300.0, 200.0, -100.0);
    pan(&mut e, 40.0, 10.0);
    let first = e.camera();
    assert_ne!(first, Camera::default());
    switch(&mut e, "page-5");
    assert_eq!(
        e.camera(),
        Camera::default(),
        "a page never shown starts at the origin"
    );
    zoom_at(&mut e, 100.0, 100.0, 100.0);
    let second = e.camera();
    assert_ne!(second, first);
    let d = switch(&mut e, "page-0");
    assert_eq!(e.camera(), first);
    assert_eq!(d.camera, first);
    switch(&mut e, "page-5");
    assert_eq!(e.camera(), second);
}

/// Each page remembers its camera and its selection › The selection is remembered per page.
#[test]
fn the_selection_is_remembered_per_page() {
    let mut e = two_pages();
    click(&mut e, 110.0, 250.0);
    assert_eq!(sel(&e), ["A"]);
    let d = switch(&mut e, "page-5");
    assert!(sel(&e).is_empty());
    assert!(d.selection.is_empty());
    click(&mut e, 700.0, 620.0);
    assert_eq!(sel(&e), ["C"]);
    let d = switch(&mut e, "page-0");
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(d.selection.len(), 1);
    assert_eq!(d.selection[0].id, ShapeId::new("A"));
    switch(&mut e, "page-5");
    assert_eq!(sel(&e), ["C"]);
}

/// Each page remembers its camera and its selection › A new page starts clean.
#[test]
fn a_new_page_starts_clean() {
    let mut e = two_pages();
    click(&mut e, 110.0, 250.0);
    pan(&mut e, 300.0, 300.0);
    switch(&mut e, "page-5");
    assert!(sel(&e).is_empty());
    assert_eq!(e.camera(), Camera::default());
}

/// Switching the current page is not an undo step › A switch adds no step.
#[test]
fn a_switch_adds_no_step() {
    let mut e = two_pages();
    create(&mut e, "crewBar", 700.0, 700.0);
    assert_eq!(e.undo_count(), 1);
    switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
    assert_eq!(e.undo_count(), 1);
    switch(&mut e, "page-0");
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.undo_count(), 1);
    assert_eq!(e.redo_count(), 0);
    key(&mut e, "z", accel());
    assert_eq!(ids(&e), ["A"]);
}

/// Switching the current page is not an undo step › A switch keeps the redo stack.
#[test]
fn a_switch_keeps_the_redo_stack() {
    let mut e = two_pages();
    create(&mut e, "crewBar", 700.0, 700.0);
    key(&mut e, "z", accel());
    assert_eq!(e.redo_count(), 1);
    switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
    switch(&mut e, "page-0");
    assert_eq!(e.redo_count(), 1);
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(e.document().shapes.len(), 2);
}

/// Page operations mark the document as modified › Switching a page does not mark the document.
#[test]
fn switching_a_page_does_not_mark_the_document() {
    let mut e = two_pages();
    assert!(!e.modified());
    let d = switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
    assert!(!d.modified);
    assert!(!e.modified());
    assert_eq!(e.undo_count(), 0);
}

//! Spec `pages`, requirement "Creating a page" (change `pages-model`, design D6).

mod common;

use board_core::Camera;
use common::*;

/// Creating a page › A created page is last, current and empty.
#[test]
fn a_created_page_is_last_current_and_empty() {
    let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
    click(&mut e, 110.0, 250.0);
    assert_eq!(sel(&e), ["A"]);
    let d = create_page(&mut e, None);
    assert_eq!(e.document().pages.len(), 2);
    assert_eq!(e.document().current_page, 1);
    assert!(e.document().shapes.is_empty());
    assert!(sel(&e).is_empty());
    assert!(d.reset);
    assert!(d.changed.is_empty());
    assert_eq!(d.pages.len(), 2);
    assert_eq!(d.page, current(&e));
    assert_eq!(page_ids(&e, "page-0"), ["A"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Creating a page › A created page is named by its position.
#[test]
fn a_created_page_is_named_by_its_position() {
    let mut e = editor(Vec::new());
    create_page(&mut e, None);
    create_page(&mut e, None);
    assert_eq!(page_names(&e), ["Page 1", "Page 2", "Page 3"]);
}

/// Creating a page › A created page can be given a name.
#[test]
fn a_created_page_can_be_given_a_name() {
    let mut e = editor(Vec::new());
    create_page(&mut e, Some("Target"));
    create_page(&mut e, Some("   "));
    assert_eq!(page_names(&e), ["Page 1", "Target", "Page 3"]);
}

/// A created page takes a fresh id from the counter: the first one skips the fixed `page-0`.
#[test]
fn a_created_page_takes_a_fresh_id() {
    let mut e = editor(Vec::new());
    create_page(&mut e, None);
    create_page(&mut e, None);
    let pages = page_list(&e);
    assert_eq!(pages.len(), 3);
    assert_eq!(pages[0], "page-0");
    assert_ne!(pages[1], "page-0");
    assert_ne!(pages[1], pages[2]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Creating a page › A created page is framed on the origin.
#[test]
fn a_created_page_is_framed_on_the_origin() {
    let mut e = editor(Vec::new());
    zoom_at(&mut e, 300.0, 200.0, -100.0);
    pan(&mut e, 40.0, 10.0);
    let first = e.camera();
    let d = create_page(&mut e, None);
    assert_eq!(e.camera(), Camera::default());
    assert_eq!(d.camera, Camera::default());
    switch(&mut e, "page-0");
    assert_eq!(e.camera(), first);
}

/// Creating a page › Creating is ignored during a gesture.
#[test]
fn creating_is_ignored_during_a_gesture() {
    let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
    down(&mut e, 110.0, 250.0);
    create_page(&mut e, None);
    assert_eq!(e.document().pages.len(), 1);
    up(&mut e, 110.0, 250.0);
    create_page(&mut e, None);
    assert_eq!(e.document().pages.len(), 2);
}

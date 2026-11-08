//! Spec `pages`, requirements "Deleting a page" and "A document holds an ordered list of pages"
//! (change `pages-model`, design D5, D6).

mod common;

use board_core::Input;
use common::*;

/// Deleting a page › Deleting the current page shows the previous one.
#[test]
fn deleting_the_current_page_shows_the_previous_one() {
    let mut e = three_pages();
    click(&mut e, 110.0, 250.0);
    pan(&mut e, 20.0, 0.0);
    let camera = e.camera();
    switch(&mut e, "page-5");
    let d = delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0", "page-6"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.camera(), camera);
    assert!(d.reset);
    assert_eq!(d.page, "page-0");
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Deleting a page › Deleting the first page shows the next one.
#[test]
fn deleting_the_first_page_shows_the_next_one() {
    let mut e = two_pages();
    delete_page(&mut e, "page-0");
    assert_eq!(page_list(&e), ["page-5"]);
    assert_eq!(current(&e), "page-5");
    assert_eq!(ids(&e), ["C"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Deleting a page › Deleting another page keeps the current page.
#[test]
fn deleting_another_page_keeps_the_current_page() {
    let mut e = three_pages();
    switch(&mut e, "page-6");
    click(&mut e, 700.0, 920.0);
    assert_eq!(sel(&e), ["D"]);
    pan(&mut e, 0.0, 40.0);
    let camera = e.camera();
    delete_page(&mut e, "page-0");
    assert_eq!(page_list(&e), ["page-5", "page-6"]);
    assert_eq!(current(&e), "page-6");
    assert_eq!(ids(&e), ["D"]);
    assert_eq!(sel(&e), ["D"]);
    assert_eq!(e.camera(), camera);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Deleting a page › Deleting a page deletes its shapes.
#[test]
fn deleting_a_page_deletes_its_shapes() {
    let mut e = two_pages();
    switch(&mut e, "page-5");
    create(&mut e, "baseStronglyAligned", 300.0, 300.0);
    switch(&mut e, "page-0");
    delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0"]);
    assert!(
        e.document()
            .all_shapes()
            .all(|s| s.kind.as_str() != "baseStronglyAligned")
    );
    assert_eq!(ids(&e), ["A"]);
}

/// Deleting a page › The last page cannot be deleted.
#[test]
fn the_last_page_cannot_be_deleted() {
    let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
    let before = e.document().clone();
    delete_page(&mut e, "page-0");
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

/// A document holds an ordered list of pages › A document is never without a page.
#[test]
fn a_document_is_never_without_a_page() {
    let mut e = two_pages();
    delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0"]);
    delete_page(&mut e, "page-0");
    assert_eq!(page_list(&e), ["page-0"]);
    assert_eq!(ids(&e), ["A"]);
}

/// Deleting is ignored during a gesture, for an unknown page, and while a text is open; so is a
/// reorder while a text is open.
#[test]
fn deleting_waits_for_the_gesture_and_the_text() {
    let mut e = three_pages();
    down(&mut e, 110.0, 250.0);
    delete_page(&mut e, "page-5");
    up(&mut e, 110.0, 250.0);
    delete_page(&mut e, "page-77");
    assert_eq!(page_list(&e), ["page-0", "page-5", "page-6"]);
    create(&mut e, "postIt", 900.0, 300.0);
    delete_page(&mut e, "page-5");
    reorder_page(&mut e, "page-6", 0);
    assert_eq!(page_list(&e), ["page-0", "page-5", "page-6"]);
    e.handle(Input::CommitText {
        text: "Plan".to_owned(),
        min_height: 200.0,
        t: 0.0,
    });
    delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0", "page-6"]);
}

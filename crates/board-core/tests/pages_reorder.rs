//! Spec `pages`, requirement "Reordering the pages" (change `pages-model`, design D6).

mod common;

use common::*;

/// Reordering the pages › A page moves to the front.
#[test]
fn a_page_moves_to_the_front() {
    let mut e = three_pages();
    rename_page(&mut e, "page-0", "A");
    rename_page(&mut e, "page-5", "B");
    rename_page(&mut e, "page-6", "C");
    let d = reorder_page(&mut e, "page-6", 0);
    assert_eq!(page_names(&e), ["C", "A", "B"]);
    let listed: Vec<&str> = d.pages.iter().map(|p| p.name.as_str()).collect();
    assert_eq!(listed, ["C", "A", "B"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Reordering the pages › A position beyond the end puts the page last.
#[test]
fn a_position_beyond_the_end_puts_the_page_last() {
    let mut e = three_pages();
    reorder_page(&mut e, "page-0", 9);
    assert_eq!(page_list(&e), ["page-5", "page-6", "page-0"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Reordering the pages › The current page follows its page.
#[test]
fn the_current_page_follows_its_page() {
    let mut e = three_pages();
    switch(&mut e, "page-5");
    reorder_page(&mut e, "page-5", 0);
    assert_eq!(page_list(&e), ["page-5", "page-0", "page-6"]);
    assert_eq!(e.document().current_page, 0);
    assert_eq!(current(&e), "page-5");
    assert_eq!(ids(&e), ["C"]);
    assert_eq!(page_ids(&e, "page-0"), ["A"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Reordering the pages › Moving to the same place changes nothing.
#[test]
fn moving_to_the_same_place_changes_nothing() {
    let mut e = three_pages();
    // The delta of the seed is taken first, so that the next one says what the move did.
    tool(&mut e);
    let before = e.document().clone();
    let d = reorder_page(&mut e, "page-0", 0);
    assert_eq!(e.document(), &before);
    assert!(!d.reset);
    reorder_page(&mut e, "page-6", 2);
    reorder_page(&mut e, "page-6", 7);
    reorder_page(&mut e, "page-77", 0);
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
    reorder_page(&mut e, "page-0", 1);
    assert_eq!(page_list(&e), ["page-5", "page-0", "page-6"]);
}

/// Reordering the pages › A default name does not follow the position.
#[test]
fn a_default_name_does_not_follow_the_position() {
    let mut e = three_pages();
    reorder_page(&mut e, "page-6", 0);
    assert_eq!(page_names(&e), ["Page 3", "Page 1", "Page 2"]);
}

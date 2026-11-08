//! Spec `pages`, requirements "Renaming a page" and "A page name is free text with a default"
//! (change `pages-model`, design D6).

mod common;

use board_core::Input;
use common::*;

/// Renaming a page › Renaming changes only the name.
#[test]
fn renaming_changes_only_the_name() {
    let mut e = three_pages();
    click(&mut e, 110.0, 250.0);
    pan(&mut e, 30.0, 0.0);
    let camera = e.camera();
    let shapes = e.document().pages_view();
    rename_page(&mut e, "page-5", "Target");
    assert_eq!(page_names(&e), ["Page 1", "Target", "Page 3"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.camera(), camera);
    let after = e.document().pages_view();
    for (a, b) in shapes.iter().zip(&after) {
        assert_eq!(a.shapes, b.shapes);
    }
}

/// The name of a rename is cleaned, with the default name of the position of the page.
#[test]
fn a_rename_is_cleaned() {
    let mut e = three_pages();
    rename_page(&mut e, "page-0", "  Target  ");
    rename_page(&mut e, "page-6", "");
    rename_page(&mut e, "page-5", &"x".repeat(100));
    assert_eq!(
        page_names(&e),
        ["Target".to_owned(), "x".repeat(80), "Page 3".to_owned()]
    );
}

/// Renaming a page › The same name changes nothing.
#[test]
fn the_same_name_changes_nothing() {
    let mut e = three_pages();
    rename_page(&mut e, "page-0", " Page 1 ");
    assert_eq!(page_names(&e)[0], "Page 1");
    assert_eq!(e.undo_count(), 0);
    rename_page(&mut e, "page-0", "Other");
    assert_eq!(page_names(&e)[0], "Other");
}

/// Renaming a page › An unknown page is ignored.
#[test]
fn an_unknown_page_is_ignored() {
    let mut e = three_pages();
    rename_page(&mut e, "page-77", "Target");
    assert_eq!(page_names(&e), ["Page 1", "Page 2", "Page 3"]);
    assert_eq!(e.undo_count(), 0);
    rename_page(&mut e, "page-6", "Target");
    assert_eq!(page_names(&e), ["Page 1", "Page 2", "Target"]);
}

/// A page name is free text with a default › Two pages may share a name.
#[test]
fn two_pages_may_share_a_name() {
    let mut e = three_pages();
    rename_page(&mut e, "page-5", "Target");
    rename_page(&mut e, "page-6", "Target");
    assert_eq!(page_names(&e), ["Page 1", "Target", "Target"]);
    assert_eq!(page_ids(&e, "page-5"), ["C"]);
    assert_eq!(page_ids(&e, "page-6"), ["D"]);
}

/// The page operations do nothing while a shape is open for editing (spec `pages`: the page
/// ends the edit session first).
#[test]
fn page_operations_are_ignored_while_a_text_is_open() {
    let mut e = three_pages();
    create(&mut e, "postIt", 900.0, 300.0);
    let before = e.document().clone();
    create_page(&mut e, None);
    rename_page(&mut e, "page-5", "Target");
    switch(&mut e, "page-5");
    assert_eq!(e.document(), &before);
    // Once the text is closed, they apply again.
    e.handle(Input::CommitText {
        text: "Plan".to_owned(),
        min_height: 200.0,
        t: 0.0,
    });
    rename_page(&mut e, "page-5", "Target");
    assert_eq!(page_names(&e)[1], "Target");
}

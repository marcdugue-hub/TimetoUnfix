//! Spec `undo-redo`, requirement "Page operations mark the document as modified" (change
//! `pages-model`, design D5): the marker is the depth of the one history.

mod common;

use common::*;

/// Page operations mark the document as modified › Creating a page marks the document.
#[test]
fn creating_a_page_marks_the_document() {
    let mut e = editor(Vec::new());
    assert!(!e.modified());
    let d = create_page(&mut e, None);
    assert!(e.modified());
    assert!(d.modified);
}

/// Page operations mark the document as modified › Renaming, deleting, duplicating and reordering
/// mark the document.
#[test]
fn renaming_deleting_duplicating_and_reordering_mark_the_document() {
    let mut e = three_pages();
    e.mark_saved();
    rename_page(&mut e, "page-5", "Target");
    assert!(e.modified(), "rename");
    e.mark_saved();
    delete_page(&mut e, "page-6");
    assert!(e.modified(), "delete");
    e.mark_saved();
    duplicate_page(&mut e, "page-0", None);
    assert!(e.modified(), "duplicate");
    e.mark_saved();
    reorder_page(&mut e, "page-0", 2);
    assert!(e.modified(), "reorder");
}

/// Page operations mark the document as modified › Undoing back to the saved state clears the
/// marker.
#[test]
fn undoing_back_to_the_saved_state_clears_the_marker() {
    let mut e = editor(Vec::new());
    e.mark_saved();
    create_page(&mut e, None);
    assert!(e.modified());
    undo(&mut e);
    assert!(!e.modified());
}

/// Page operations mark the document as modified › Undoing past the saved state marks the document
/// again.
#[test]
fn undoing_past_the_saved_state_marks_the_document_again() {
    let mut e = editor(Vec::new());
    create_page(&mut e, None);
    let created = current(&e);
    e.mark_saved();
    delete_page(&mut e, &created);
    assert!(e.modified());
    undo(&mut e);
    assert!(!e.modified());
    undo(&mut e);
    assert!(e.modified());
}

/// Page operations mark the document as modified › A rename to the same name leaves the marker.
#[test]
fn a_rename_to_the_same_name_leaves_the_marker() {
    let mut e = three_pages();
    e.mark_saved();
    rename_page(&mut e, "page-5", "Page 2");
    assert!(!e.modified());
}

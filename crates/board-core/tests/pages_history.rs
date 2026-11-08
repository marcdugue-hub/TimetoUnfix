//! Spec `undo-redo`, requirement "Creating, renaming, deleting, duplicating and reordering a page
//! are undo steps", and spec `pages`, "Ids are unique across the pages" (change `pages-model`,
//! design D5).

mod common;

use board_core::Editor;
use board_model::{Group, GroupId};
use common::*;

/// The pages with their content and the current page: what an undo must give back.
fn state(e: &Editor) -> (Vec<board_model::Page>, String) {
    (e.document().pages_view(), current(e))
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo removes a
/// created page.
#[test]
fn undo_removes_a_created_page() {
    let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
    let before = state(&e);
    create_page(&mut e, None);
    assert_eq!(e.undo_count(), 1);
    let d = undo(&mut e);
    assert_eq!(state(&e), before);
    assert_eq!(e.undo_count(), 0);
    assert!(d.reset);
    assert_eq!(d.page, "page-0");
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Undo of a creation from another page than the last makes the page right before the created
/// one current: the rule of every removal of the current page (spec `undo-redo`).
#[test]
fn undo_of_a_creation_follows_the_rule_of_the_neighbor() {
    let mut e = two_pages();
    create_page(&mut e, None);
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5"]);
    assert_eq!(current(&e), "page-5");
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Redo gives back
/// a created page.
#[test]
fn redo_gives_back_a_created_page() {
    let mut e = two_pages();
    create_page(&mut e, Some("Target"));
    let created = state(&e);
    undo(&mut e);
    assert_eq!(e.document().pages.len(), 2);
    redo(&mut e);
    assert_eq!(state(&e), created);
    assert_eq!(page_names(&e)[2], "Target");
    assert_eq!(e.document().current_page, 2);
}

/// Ids are unique across the pages › Redo gives back the page and its id.
#[test]
fn redo_gives_back_the_page_and_its_id() {
    let mut e = editor(Vec::new());
    create_page(&mut e, None);
    let id = current(&e);
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0"]);
    redo(&mut e);
    assert_eq!(page_list(&e), ["page-0".to_owned(), id.clone()]);
    assert_eq!(current(&e), id);
    assert_eq!(page_names(&e), ["Page 1", "Page 2"]);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo gives back
/// a name.
#[test]
fn undo_gives_back_a_name() {
    let mut e = two_pages();
    rename_page(&mut e, "page-0", "Target");
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(page_names(&e), ["Page 1", "Page 2"]);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Redo applies a
/// rename again.
#[test]
fn redo_applies_a_rename_again() {
    let mut e = two_pages();
    rename_page(&mut e, "page-0", "Target");
    undo(&mut e);
    assert_eq!(page_names(&e), ["Page 1", "Page 2"]);
    redo(&mut e);
    assert_eq!(page_names(&e), ["Target", "Page 2"]);
    assert_eq!(current(&e), "page-0");
}

/// The second page holds the Base `B`, the Crew bar `C` inside it, and the bars `P` and `Q`
/// grouped in `g`.
fn rich_second_page() -> Editor {
    let mut p = shape("P", "crewBar", None, (900.0, 600.0, 300.0, 44.0));
    p.group = Some(GroupId::new("g"));
    let mut q = shape("Q", "crewBar", None, (900.0, 700.0, 300.0, 44.0));
    q.group = Some(GroupId::new("g"));
    let mut second = page(
        "page-5",
        "Second",
        vec![
            shape("B", "base", None, (0.0, 0.0, 416.0, 400.0)),
            shape("C", "crewBar", Some("B"), (20.0, 100.0, 300.0, 44.0)),
            p,
            q,
        ],
    );
    second.groups = vec![Group {
        id: GroupId::new("g"),
        parent: None,
    }];
    paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![second, page("page-6", "Third", Vec::new())],
        7,
    )
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo of a
/// deletion gives back the page with its content.
#[test]
fn undo_of_a_deletion_gives_back_the_page_with_its_content() {
    let mut e = rich_second_page();
    let before = e.document().pages_view();
    delete_page(&mut e, "page-5");
    assert_eq!(page_list(&e), ["page-0", "page-6"]);
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(e.document().pages_view(), before);
    assert_eq!(current(&e), "page-5");
    assert_eq!(ids(&e), ["B", "C", "P", "Q"]);
    assert_eq!(e.document().groups[0].id, GroupId::new("g"));
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// The deletion of the current page is undone with the view that page had.
#[test]
fn undo_of_the_deletion_of_the_current_page_gives_back_its_view() {
    let mut e = rich_second_page();
    switch(&mut e, "page-5");
    // Inside the Base, away from its Crew bar: the outline of a Base is not its box.
    click(&mut e, 200.0, 300.0);
    assert_eq!(sel(&e), ["B"]);
    pan(&mut e, 15.0, 0.0);
    let camera = e.camera();
    delete_page(&mut e, "page-5");
    assert_eq!(current(&e), "page-0");
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(sel(&e), ["B"]);
    assert_eq!(e.camera(), camera);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Redo deletes
/// the page again.
#[test]
fn redo_deletes_the_page_again() {
    let mut e = rich_second_page();
    delete_page(&mut e, "page-5");
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5", "page-6"]);
    redo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-6"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// A page of five shapes.
fn five() -> Editor {
    paged_editor(
        vec![
            shape("s1", "base", None, (0.0, 0.0, 416.0, 400.0)),
            shape("s2", "crewBar", None, (900.0, 0.0, 300.0, 44.0)),
            shape("s3", "crewPlatform", None, (900.0, 100.0, 300.0, 44.0)),
            shape("s4", "postIt", None, (900.0, 300.0, 200.0, 200.0)),
            shape("s5", "text", None, (900.0, 600.0, 200.0, 40.0)),
        ],
        Vec::new(),
        6,
    )
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo of a
/// duplicate removes the whole copy in one step.
#[test]
fn undo_of_a_duplicate_removes_the_whole_copy_in_one_step() {
    let mut e = five();
    let before = state(&e);
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().pages.len(), 2);
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(state(&e), before);
    assert_eq!(e.undo_count(), 0);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Redo of a
/// duplicate gives back the same ids.
#[test]
fn redo_of_a_duplicate_gives_back_the_same_ids() {
    let mut e = five();
    duplicate_page(&mut e, "page-0", None);
    let copied = state(&e);
    undo(&mut e);
    assert_eq!(e.document().pages.len(), 1);
    redo(&mut e);
    assert_eq!(state(&e), copied);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo gives back
/// an order.
#[test]
fn undo_gives_back_an_order() {
    let mut e = three_pages();
    reorder_page(&mut e, "page-6", 0);
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5", "page-6"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Redo applies a
/// reorder again.
#[test]
fn redo_applies_a_reorder_again() {
    let mut e = three_pages();
    reorder_page(&mut e, "page-6", 0);
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5", "page-6"]);
    redo(&mut e);
    assert_eq!(page_list(&e), ["page-6", "page-0", "page-5"]);
    assert_eq!(current(&e), "page-0");
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › A refused
/// deletion is no step.
#[test]
fn a_refused_deletion_is_no_step() {
    let mut e = editor(Vec::new());
    create(&mut e, "crewBar", 300.0, 300.0);
    delete_page(&mut e, "page-0");
    // A step that changes something, so that the count says which steps were recorded.
    rename_page(&mut e, "page-0", "Target");
    assert_eq!(e.undo_count(), 2);
    undo(&mut e);
    undo(&mut e);
    assert!(e.document().shapes.is_empty());
    assert_eq!(page_list(&e), ["page-0"]);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › A rename to the
/// same name is no step.
#[test]
fn a_rename_to_the_same_name_is_no_step() {
    let mut e = editor(Vec::new());
    create(&mut e, "crewBar", 300.0, 300.0);
    rename_page(&mut e, "page-0", "Target");
    undo(&mut e);
    assert_eq!(page_names(&e), ["Page 1"]);
    rename_page(&mut e, "page-0", "Page 1");
    assert_eq!(e.redo_count(), 1);
    redo(&mut e);
    assert_eq!(page_names(&e), ["Target"]);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › Undo of the
/// creation removes the current page.
#[test]
fn undo_of_the_creation_removes_the_current_page() {
    let mut e = editor(Vec::new());
    create_page(&mut e, None);
    let second = current(&e);
    create_page(&mut e, None);
    assert_eq!(e.document().current_page, 2);
    undo(&mut e);
    assert_eq!(current(&e), second);
    assert_eq!(e.document().pages.len(), 2);
}

/// Creating, renaming, deleting, duplicating and reordering a page are undo steps › A page step
/// clears the redo stack.
#[test]
fn a_page_step_clears_the_redo_stack() {
    let mut e = editor(Vec::new());
    create(&mut e, "crewBar", 300.0, 300.0);
    undo(&mut e);
    create_page(&mut e, None);
    assert_eq!(e.redo_count(), 0);
    redo(&mut e);
    assert!(e.document().all_shapes().next().is_none());
}

/// Ids are unique across the pages › A deleted page frees no id.
#[test]
fn a_deleted_page_frees_no_id() {
    let mut e = two_pages();
    switch(&mut e, "page-5");
    create(&mut e, "baseStronglyAligned", 300.0, 1300.0);
    let first = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "baseStronglyAligned")
        .map(|s| s.id.clone())
        .expect("created");
    delete_page(&mut e, "page-5");
    assert_eq!(e.undo_count(), 2);
    create(&mut e, "baseStronglyAligned", 300.0, 1300.0);
    let second = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "baseStronglyAligned")
        .map(|s| s.id.clone())
        .expect("created");
    assert_ne!(first, second);
}

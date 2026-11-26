//! Page commands (change `agent-commands-board`, spec `agent-commands`): references to pages,
//! switching, creating, duplicating, deleting and changing a page.

mod common;

use board_core::Editor;
use board_core::commands::ErrorCode;
use common::commands::apply;
use common::*;

/// The pages "Page 1" (`page-0`, current, the Base `A`) and "Ideas" (`page-5`, the Crew bar `C`).
fn ideas() -> Editor {
    paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![page(
            "page-5",
            "Ideas",
            vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
        )],
        6,
    )
}

// ------------------------------------------------------------ A page is referenced by its id or its name

/// A page is referenced by its id or its name › A page is found by its name in any case
#[test]
fn a_page_is_found_by_its_name_in_any_case() {
    let mut e = ideas();
    let o = apply(&mut e, r#"{"op":"switchPage","page":"ideas"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(current(&e), "page-5");
}

/// A page is referenced by its id or its name › An unknown page is refused with the pages
#[test]
fn an_unknown_page_is_refused_with_the_pages() {
    let mut e = ideas();
    let o = apply(&mut e, r#"{"op":"switchPage","page":"Nowhere"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotFound);
    assert_eq!(error.pointer, "/page");
    let names: Vec<&str> = error.candidates.iter().map(|c| c.path.as_str()).collect();
    assert_eq!(names, vec!["Page 1", "Ideas"]);
    assert_eq!(current(&e), "page-0");
}

/// A page is referenced by its id or its name › Two pages of the same name are ambiguous
#[test]
fn two_pages_of_the_same_name_are_ambiguous() {
    let mut e = paged_editor(
        Vec::new(),
        vec![
            page("page-5", "Ideas", Vec::new()),
            page("page-6", "Ideas", Vec::new()),
        ],
        7,
    );
    let o = apply(&mut e, r#"{"op":"deletePage","page":"Ideas"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::Ambiguous);
    let ids: Vec<&str> = error.candidates.iter().map(|c| c.id.as_str()).collect();
    assert_eq!(ids, vec!["page-5", "page-6"]);
    assert_eq!(
        page_list(&e),
        vec!["page-0", "page-5", "page-6"],
        "both pages remain"
    );
}

// ------------------------------------------------------------ A command switches the current page

/// A command switches the current page › Switching the page by a command
#[test]
fn switching_the_page_by_a_command() {
    let mut e = ideas();
    let o = apply(&mut e, r#"{"op":"switchPage","page":"Ideas"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(current(&e), "page-5");
    assert!(
        o.created.is_empty() && o.changed.is_empty() && o.deleted.is_empty(),
        "{o:?}"
    );
    assert_eq!(o.page.as_deref(), Some("page-5"));
}

// ------------------------------------------------------------ Pages are created, duplicated and deleted by commands

/// The background of the page `id`.
fn background(e: &Editor, id: &str) -> Option<String> {
    e.document()
        .pages
        .iter()
        .find(|p| p.id.0 == id)
        .and_then(|p| p.background.clone())
}

/// Pages are created, duplicated and deleted by commands › A page is created and becomes current
#[test]
fn a_page_is_created_and_becomes_current() {
    let mut e = paged_editor(Vec::new(), Vec::new(), 1);
    let o = apply(
        &mut e,
        r##"{"op":"createPage","name":"Ideas","background":"#fff8e1"}"##,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(page_names(&e), vec!["Page 1", "Ideas"]);
    let second = page_list(&e)[1].clone();
    assert_eq!(current(&e), second);
    assert_eq!(background(&e, &second).as_deref(), Some("#fff8e1"));
    let o = apply(&mut e, r#"{"op":"create","kind":"postIt"}"#);
    assert!(o.ok, "{o:?}");
    assert!(
        page_ids(&e, &second).contains(&o.created[0].0),
        "the Post-it is on it"
    );
}

/// The page "Ideas" (`page-5`, current) on the background `#fff8e1` holding the Post-it `P`.
fn ideas_with_a_post_it(language: Option<&str>, name: &str) -> Editor {
    let mut ideas = page("page-5", name, Vec::new());
    ideas.background = Some("#fff8e1".to_owned());
    let mut e = Editor::new();
    e.seed(board_core::Document {
        pages: vec![page("page-0", "Page 1", Vec::new()), ideas],
        current_page: 1,
        shapes: vec![shape("P", "postIt", None, (10.0, 20.0, 200.0, 200.0))],
        next_id: 6,
        language: language.map(str::to_owned),
        ..board_core::Document::default()
    });
    e
}

/// Pages are created, duplicated and deleted by commands › A page is duplicated with its background
#[test]
fn a_page_is_duplicated_with_its_background() {
    let mut e = ideas_with_a_post_it(None, "Ideas");
    let o = apply(&mut e, r#"{"op":"duplicatePage","page":"Ideas"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(page_names(&e), vec!["Page 1", "Ideas", "Ideas copy"]);
    let copy = page_list(&e)[2].clone();
    assert_eq!(current(&e), copy);
    assert_eq!(o.page.as_deref(), Some(copy.as_str()));
    assert_eq!(background(&e, &copy).as_deref(), Some("#fff8e1"));
    let copied = page_ids(&e, &copy);
    assert_eq!(copied.len(), 1);
    assert_ne!(copied[0], "P");
    assert_eq!(pos(&e, &copied[0]), (10.0, 20.0));
    assert_eq!(page_ids(&e, "page-5"), vec!["P"], "Ideas is unchanged");
}

/// Pages are created, duplicated and deleted by commands › The copy of a page of a French document is named in French
#[test]
fn the_copy_of_a_page_of_a_french_document_is_named_in_french() {
    let mut e = ideas_with_a_post_it(Some("fr"), "Idées");
    let o = apply(&mut e, r#"{"op":"duplicatePage","page":"Idées"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(page_names(&e)[2], "Idées (copie)");
}

/// Pages are created, duplicated and deleted by commands › A page is deleted
#[test]
fn a_page_is_deleted() {
    let mut e = Editor::new();
    e.seed(board_core::Document {
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page("page-5", "Ideas", Vec::new()),
        ],
        current_page: 1,
        shapes: vec![
            shape("P1", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
            shape("P2", "postIt", None, (300.0, 0.0, 200.0, 200.0)),
        ],
        next_id: 6,
        ..board_core::Document::default()
    });
    let o = apply(&mut e, r#"{"op":"deletePage","page":"Ideas"}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(page_list(&e), vec!["page-0"]);
    assert_eq!(current(&e), "page-0");
    let mut deleted: Vec<String> = o.deleted.iter().map(|d| d.0.clone()).collect();
    deleted.sort();
    assert_eq!(deleted, vec!["P1", "P2"]);
}

/// Pages are created, duplicated and deleted by commands › The last page cannot be deleted
#[test]
fn the_last_page_cannot_be_deleted() {
    let mut e = paged_editor(Vec::new(), Vec::new(), 1);
    let o = apply(&mut e, r#"{"op":"deletePage","page":"Page 1"}"#);
    assert!(!o.ok, "{o:?}");
    assert_eq!(o.error.map(|e| e.code), Some(ErrorCode::LastPage));
    assert_eq!(page_list(&e), vec!["page-0"]);
}

// ------------------------------------------------------------ A page is renamed, reordered and given a background by one command

/// Sets slot `slot` of the document colours to `hex`.
fn slot(e: &mut Editor, slot: u8, hex: &str) {
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![board_core::DocumentColor {
            slot,
            hex: hex.to_owned(),
            name: None,
        }],
        t: 0.0,
    });
}

/// A page is renamed, reordered and given a background by one command › A page is renamed, moved and given a background in one command
#[test]
fn a_page_is_renamed_moved_and_given_a_background_in_one_command() {
    let mut e = ideas();
    slot(&mut e, 2, "#d6edfe");
    let o = apply(
        &mut e,
        r#"{"op":"setPage","page":"Ideas","name":"Board","index":0,"background":{"slot":2}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(page_list(&e), vec!["page-5", "page-0"]);
    assert_eq!(page_names(&e), vec!["Board", "Page 1"]);
    let p = &e.document().pages[0];
    assert_eq!(p.background.as_deref(), Some("#d6edfe"));
    assert_eq!(p.background_ref, Some(2));
    assert_eq!(o.page.as_deref(), Some("page-5"));
}

/// A page is renamed, reordered and given a background by one command › A page background is reset to the default
#[test]
fn a_page_background_is_reset_to_the_default() {
    let mut first = page("page-0", "Page 1", Vec::new());
    first.background = Some("#fff8e1".to_owned());
    let mut e = Editor::new();
    e.seed(board_core::Document {
        pages: vec![first],
        ..board_core::Document::default()
    });
    let o = apply(&mut e, r#"{"op":"setPage","background":null}"#);
    assert!(o.ok, "{o:?}");
    assert_eq!(e.document().pages[0].background, None);
}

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

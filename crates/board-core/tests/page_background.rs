//! Spec `pages`, requirements "Each page has a background color", "Setting the background color
//! of a page from its menu" and "A background chosen among the document colors follows its slot";
//! spec `undo-redo`, "Changing the background color of a page is one undo step"; spec
//! `document-file`, "The background color of a page travels in the file" (change
//! `page-background`, design D2 to D4).

mod common;

use board_core::{Delta, Editor, Input};
use common::*;

/// Sets the background of the page `page`, as the background dialog sends it.
fn set_bg(e: &mut Editor, page: &str, color: Option<&str>, slot: Option<u8>) -> Delta {
    e.handle(Input::SetPageBackground {
        page: page.to_owned(),
        color: color.map(str::to_owned),
        slot,
        t: 0.0,
    })
}

/// The background and the slot of the page `id`, as the document holds them.
fn bg(e: &Editor, id: &str) -> (Option<String>, Option<u8>) {
    let page = e
        .document()
        .pages
        .iter()
        .find(|p| p.id.0 == id)
        .unwrap_or_else(|| panic!("no page {id}"));
    (page.background.clone(), page.background_ref)
}

fn hex(value: &str) -> (Option<String>, Option<u8>) {
    (Some(value.to_owned()), None)
}

const DEFAULT: (Option<String>, Option<u8>) = (None, None);

/// Setting the background color of a page from its menu › Choosing a light tone colors the board.
#[test]
fn choosing_a_light_tone_colors_the_board() {
    let mut e = two_pages();
    let d = set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    assert_eq!(bg(&e, "page-0"), hex("#d6edfe"));
    assert_eq!(e.undo_count(), 1);
    assert_eq!(d.pages[0].background.as_deref(), Some("#d6edfe"));
    assert_eq!(d.pages[0].background_slot, None);
    assert_eq!(d.pages[1].background, None);
}

/// Setting the background color of a page from its menu › Default gives back the board grey.
#[test]
fn default_gives_back_the_board_grey() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    set_bg(&mut e, "page-0", None, None);
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(e.undo_count(), 2);
}

/// Setting the background color of a page from its menu › A free hex is applied.
#[test]
fn a_free_hex_is_applied() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#1f2a44"), None);
    assert_eq!(bg(&e, "page-0"), hex("#1f2a44"));
    assert_eq!(e.undo_count(), 1);
}

/// Setting the background color of a page from its menu › An invalid hex is refused.
#[test]
fn an_invalid_hex_is_refused() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#12345"), None);
    set_bg(&mut e, "page-0", Some("blue"), None);
    set_bg(&mut e, "page-77", Some("#d6edfe"), None);
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(e.undo_count(), 0);
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    assert_eq!(bg(&e, "page-0"), hex("#d6edfe"));
}

/// Setting the background color of a page from its menu › The background of another page is set
/// without switching.
#[test]
fn the_background_of_another_page_is_set_without_switching() {
    let mut e = two_pages();
    set_bg(&mut e, "page-5", Some("#ffe2df"), None);
    assert_eq!(current(&e), "page-0");
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(bg(&e, "page-5"), hex("#ffe2df"));
    switch(&mut e, "page-5");
    assert_eq!(bg(&e, "page-5"), hex("#ffe2df"));
}

/// Setting the background color of a page from its menu › Choosing the current background adds no
/// step.
#[test]
fn choosing_the_current_background_adds_no_step() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    set_bg(&mut e, "page-5", Some("#d6edfe"), None);
    undo(&mut e);
    switch(&mut e, "page-0");
    assert_eq!(e.redo_count(), 1);
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    assert_eq!(e.undo_count(), 1);
    assert_eq!(e.redo_count(), 1, "the redo stack is kept");
    set_bg(&mut e, "page-5", None, None);
    assert_eq!(e.redo_count(), 1, "Default on a default page adds no step");
}

/// Each page has a background color › A new document has the default background.
#[test]
fn a_new_document_has_the_default_background() {
    let mut e = Editor::new();
    let d = switch(&mut e, "page-0");
    assert!(
        e.document()
            .pages
            .iter()
            .all(|p| p.background.is_none() && p.background_ref.is_none())
    );
    assert_eq!(d.pages[0].background, None);
    assert_eq!(d.pages[0].background_slot, None);
}

/// Each page has a background color › A new document has the default background: a color equal
/// to `#f2f2f2` without a slot is the default.
#[test]
fn the_default_grey_without_a_slot_is_stored_as_the_default() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#f2f2f2"), None);
    assert_eq!(e.undo_count(), 0, "the page already has the default");
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    set_bg(&mut e, "page-0", Some("#F2F2F2"), None);
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(e.undo_count(), 2);
}

/// Changing the background color of a page is one undo step › Undo and redo of a background.
#[test]
fn undo_and_redo_of_a_background() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    let d = undo(&mut e);
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(d.pages[0].background, None);
    let d = redo(&mut e);
    assert_eq!(bg(&e, "page-0"), hex("#d6edfe"));
    assert_eq!(d.pages[0].background.as_deref(), Some("#d6edfe"));
}

/// Changing the background color of a page is one undo step › Undo of a background of another
/// page makes that page current.
#[test]
fn undo_of_a_background_of_another_page_makes_that_page_current() {
    let mut e = two_pages();
    set_bg(&mut e, "page-5", Some("#ffe2df"), None);
    assert_eq!(current(&e), "page-0");
    let d = undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(d.page, "page-5");
    assert_eq!(bg(&e, "page-5"), DEFAULT);
    let d = redo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(bg(&e, "page-5"), hex("#ffe2df"));
    assert_eq!(d.page, "page-5");
    // A redo from the first page switches to the page of the step too.
    undo(&mut e);
    switch(&mut e, "page-0");
    redo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// Changing the background color of a page is one undo step › Changing a background marks the
/// document.
#[test]
fn changing_a_background_marks_the_document() {
    let mut e = two_pages();
    e.mark_saved();
    assert!(!e.modified());
    set_bg(&mut e, "page-0", Some("#d9f2d3"), None);
    assert!(e.modified());
    undo(&mut e);
    assert!(!e.modified());
}

// ---------------------------------------------------------------- document colors

fn slot(n: u8, hex: &str) -> board_model::DocumentColor {
    board_model::DocumentColor {
        slot: n,
        hex: hex.to_owned(),
        name: None,
    }
}

fn set_colors(e: &mut Editor, colors: Vec<board_model::DocumentColor>) {
    e.handle(Input::SetDocumentColors { colors, t: 0.0 });
}

/// Two pages, slot 2 holding `#336699`, the history empty.
fn with_slot() -> Editor {
    let mut e = two_pages();
    let mut doc = e.document().clone();
    doc.document_colors = vec![slot(2, "#336699")];
    e.seed(doc);
    e
}

/// A background chosen among the document colors follows its slot › Choosing a document color
/// references its slot.
#[test]
fn choosing_a_document_color_references_its_slot() {
    let mut e = with_slot();
    let d = set_bg(&mut e, "page-0", None, Some(2));
    assert_eq!(bg(&e, "page-0"), (Some("#336699".to_owned()), Some(2)));
    assert_eq!(e.undo_count(), 1);
    assert_eq!(d.pages[0].background_slot, Some(2));
    set_bg(&mut e, "page-0", None, Some(3));
    set_bg(&mut e, "page-0", None, Some(9));
    assert_eq!(bg(&e, "page-0"), (Some("#336699".to_owned()), Some(2)));
    assert_eq!(e.undo_count(), 1, "an empty slot changes nothing");
    set_bg(&mut e, "page-0", None, Some(2));
    assert_eq!(e.undo_count(), 1, "the same reference adds no step");
}

/// A background chosen among the document colors follows its slot › Another choice drops the
/// reference.
#[test]
fn another_choice_drops_the_reference() {
    let mut e = with_slot();
    set_bg(&mut e, "page-0", None, Some(2));
    set_bg(&mut e, "page-0", Some("#ffe2df"), None);
    assert_eq!(bg(&e, "page-0"), hex("#ffe2df"));
    set_bg(&mut e, "page-0", None, Some(2));
    set_bg(&mut e, "page-0", Some("#336699"), None);
    assert_eq!(
        bg(&e, "page-0"),
        hex("#336699"),
        "the same hex drops the reference"
    );
    assert_eq!(e.undo_count(), 4);
}

/// A background chosen among the document colors follows its slot › A matching hex without a
/// reference does not follow the slot.
#[test]
fn a_matching_hex_without_a_reference_does_not_follow_the_slot() {
    let mut e = with_slot();
    set_bg(&mut e, "page-0", Some("#336699"), None);
    assert_eq!(bg(&e, "page-0"), hex("#336699"));
}

/// The background color of a page travels in the file › A background that references a grey slot
/// is kept: chosen by its slot, the board grey keeps its color and its reference.
#[test]
fn a_grey_slot_chosen_by_slot_keeps_its_reference() {
    let mut e = two_pages();
    set_colors(&mut e, vec![slot(1, "#f2f2f2")]);
    set_bg(&mut e, "page-0", None, Some(1));
    assert_eq!(bg(&e, "page-0"), (Some("#f2f2f2".to_owned()), Some(1)));
}

// ---------------------------------------------------------------- create and duplicate

/// Each page has a background color › A created page takes the background of the current page.
#[test]
fn a_created_page_takes_the_background_of_the_current_page() {
    let mut e = with_slot();
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    create_page(&mut e, None);
    let created = current(&e);
    assert_ne!(created, "page-0");
    assert_eq!(bg(&e, &created), hex("#d6edfe"));
    assert_eq!(bg(&e, "page-0"), hex("#d6edfe"));
    // With its reference too.
    set_bg(&mut e, &created, None, Some(2));
    create_page(&mut e, None);
    let third = current(&e);
    assert_eq!(bg(&e, &third), (Some("#336699".to_owned()), Some(2)));
}

/// Each page has a background color › A duplicated page keeps its own background.
#[test]
fn a_duplicated_page_keeps_its_own_background() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#ffe2df"), None);
    set_bg(&mut e, "page-5", Some("#ece5fe"), None);
    duplicate_page(&mut e, "page-5", Some("Page 2 copy"));
    let copy = current(&e);
    assert_ne!(copy, "page-5");
    assert_eq!(bg(&e, &copy), hex("#ece5fe"));
    assert_eq!(bg(&e, "page-0"), hex("#ffe2df"));
}

/// Changing the background color of a page is one undo step › Undo of a created page removes its
/// inherited background.
#[test]
fn undo_of_a_created_page_removes_its_inherited_background() {
    let mut e = two_pages();
    set_bg(&mut e, "page-0", Some("#d6edfe"), None);
    create_page(&mut e, None);
    let created = current(&e);
    let steps = e.undo_count();
    undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5"]);
    assert_eq!(e.undo_count(), steps - 1);
    redo(&mut e);
    assert_eq!(current(&e), created);
    assert_eq!(bg(&e, &created), hex("#d6edfe"));
}

// ---------------------------------------------------------------- the Apply of the document colors

/// Two pages whose backgrounds reference slot 2 (`#336699`), the first current, the history empty.
fn following_slot() -> Editor {
    let mut e = with_slot();
    set_bg(&mut e, "page-0", None, Some(2));
    set_bg(&mut e, "page-5", None, Some(2));
    let doc = e.document().clone();
    e.seed(doc);
    e
}

/// A background chosen among the document colors follows its slot › Changing the slot recolors
/// the background of every page that references it.
#[test]
fn changing_the_slot_recolors_the_background_of_every_page_that_references_it() {
    let mut e = following_slot();
    set_colors(&mut e, vec![slot(2, "#aa3300")]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(bg(&e, "page-0"), (Some("#aa3300".to_owned()), Some(2)));
    assert_eq!(bg(&e, "page-5"), (Some("#aa3300".to_owned()), Some(2)));
    assert_eq!(e.undo_count(), 1, "one entry with the slots");
}

/// A background chosen among the document colors follows its slot › Clearing the slot keeps the
/// background.
#[test]
fn clearing_the_slot_keeps_the_background() {
    let mut e = following_slot();
    set_colors(&mut e, Vec::new());
    assert_eq!(bg(&e, "page-0"), hex("#336699"));
    set_colors(&mut e, vec![slot(2, "#aa3300")]);
    assert_eq!(bg(&e, "page-0"), hex("#336699"));
    assert_eq!(bg(&e, "page-5"), hex("#336699"));
}

/// Changing the background color of a page is one undo step › Undo of an Apply gives back the
/// backgrounds that follow the slot.
#[test]
fn undo_of_an_apply_gives_back_the_backgrounds_that_follow_the_slot() {
    let mut e = following_slot();
    switch(&mut e, "page-5");
    set_colors(&mut e, vec![slot(2, "#aa3300")]);
    assert_eq!(bg(&e, "page-0"), (Some("#aa3300".to_owned()), Some(2)));
    undo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(bg(&e, "page-0"), (Some("#336699".to_owned()), Some(2)));
    assert_eq!(bg(&e, "page-5"), (Some("#336699".to_owned()), Some(2)));
    redo(&mut e);
    assert_eq!(current(&e), "page-5");
    assert_eq!(bg(&e, "page-0"), (Some("#aa3300".to_owned()), Some(2)));
}

// ---------------------------------------------------------------- open

/// Opens a document of three pages with the backgrounds given and the slots given.
fn opened(
    backgrounds: [(Option<&str>, Option<u8>); 3],
    colors: Vec<board_model::DocumentColor>,
) -> Editor {
    let mut pages: Vec<board_model::Page> = ["page-0", "page-5", "page-6"]
        .iter()
        .enumerate()
        .map(|(i, id)| page(id, &format!("Page {}", i + 1), Vec::new()))
        .collect();
    for (p, (color, slot)) in pages.iter_mut().zip(backgrounds) {
        p.background = color.map(str::to_owned);
        p.background_ref = slot;
    }
    let doc = board_model::Document {
        pages,
        next_id: 7,
        document_colors: colors,
        ..board_model::Document::default()
    };
    let mut e = Editor::new();
    e.open(doc, std::collections::BTreeMap::new());
    e
}

/// The background color of a page travels in the file › A background reference that does not
/// match its slot is dropped on open.
#[test]
fn a_background_reference_that_does_not_match_its_slot_is_dropped_on_open() {
    let e = opened(
        [
            (Some("#aa3300"), Some(2)),
            (Some("#d6edfe"), Some(5)),
            (Some("#336699"), Some(2)),
        ],
        vec![slot(2, "#336699")],
    );
    assert_eq!(bg(&e, "page-0"), hex("#aa3300"));
    assert_eq!(bg(&e, "page-5"), hex("#d6edfe"));
    assert_eq!(bg(&e, "page-6"), (Some("#336699".to_owned()), Some(2)));
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

/// The background color of a page travels in the file › Unreadable backgrounds read as the
/// default: the board grey with no valid reference, and a reference with no background.
#[test]
fn unreadable_backgrounds_read_as_the_default_on_open() {
    let e = opened(
        [
            (Some("#f2f2f2"), None),
            (None, Some(2)),
            (Some("#F2F2F2"), Some(4)),
        ],
        vec![slot(2, "#336699")],
    );
    assert_eq!(bg(&e, "page-0"), DEFAULT);
    assert_eq!(bg(&e, "page-5"), DEFAULT);
    assert_eq!(bg(&e, "page-6"), DEFAULT);
    assert!(!e.modified());
}

/// The background color of a page travels in the file › A background that references a grey slot
/// is kept.
#[test]
fn a_background_that_references_a_grey_slot_is_kept() {
    let e = opened(
        [(Some("#f2f2f2"), Some(1)), (None, None), (None, None)],
        vec![slot(1, "#F2F2F2")],
    );
    assert_eq!(bg(&e, "page-0"), (Some("#f2f2f2".to_owned()), Some(1)));
}

//! Spec `text-style`, requirements "The text of an element may hold an imposed size", "The text
//! size is chosen with minus, a field, plus and Auto" and "The text size applies to every selected
//! element that carries text"; spec `undo-redo`, "Changing the text size is one undo step"; specs
//! `post-it` and `free-text` for the heights (change `text-size`, design D2 and D3).

mod common;

use board_core::{Editor, Input, ShapeId, TextSizeChange};
use common::{
    accel, center, click, create, down, editor_free, get, key, mv, sel, shape, shift_click, up,
};

fn world() -> Editor {
    let mut crew = shape(
        "M",
        "crewGovernance",
        Some("A"),
        (1050.0, 200.0, 303.0, 44.0),
    );
    crew.text = Some("Ops".to_owned());
    crew.font = Some("lora".to_owned());
    crew.text_color = Some("#7a487c".to_owned());
    crew.vertical_align = Some(board_model::VerticalAlign::Bottom);
    let mut note = shape("P", "postIt", None, (800.0, 100.0, 200.0, 200.0));
    note.text = Some("**Plan**".to_owned());
    editor_free(vec![
        shape(
            "A",
            "baseStronglyAligned",
            None,
            (1000.0, 100.0, 416.0, 400.0),
        ),
        crew,
        note,
        shape("Q", "postIt", None, (800.0, 600.0, 200.0, 200.0)),
        shape("X", "text", None, (100.0, 100.0, 200.0, 20.8)),
        shape("I", "image", None, (100.0, 600.0, 100.0, 100.0)),
    ])
}

fn select(e: &mut Editor, id: &str) {
    let (x, y) = center(e, id);
    click(e, x, y);
    assert_eq!(sel(e), [id]);
}

fn add(e: &mut Editor, id: &str) {
    let (x, y) = center(e, id);
    shift_click(e, x, y);
}

fn change(id: &str, size: Option<f64>, min_height: f64) -> TextSizeChange {
    TextSizeChange {
        id: ShapeId::new(id),
        size,
        min_height,
    }
}

fn set(e: &mut Editor, changes: Vec<TextSizeChange>) {
    e.handle(Input::SetTextSize { changes, t: 0.0 });
}

fn size(e: &Editor, id: &str) -> Option<u16> {
    get(e, id).font_size
}

fn undo(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut Editor) {
    key(
        e,
        "z",
        board_core::Mods {
            shift: true,
            ..accel()
        },
    );
}

// ---------------------------------------------------------------- one element

/// The text of an element may hold an imposed size › A new element holds no imposed size.
#[test]
fn a_new_element_holds_no_imposed_size() {
    let mut e = editor_free(vec![]);
    for (i, kind) in ["postIt", "crewGovernance", "shapeRect", "text", "avatar"]
        .iter()
        .enumerate()
    {
        create(&mut e, kind, 200.0 + 400.0 * i as f64, 300.0);
        // A Post-it and a free text open for editing at their creation.
        e.handle(Input::CommitText {
            text: String::new(),
            min_height: 0.0,
            t: 0.0,
        });
        key(&mut e, "Escape", common::mods());
    }
    assert_eq!(e.document().shapes.len(), 5);
    assert!(e.document().shapes.iter().all(|s| s.font_size.is_none()));
}

/// The text of an element may hold an imposed size › A size keeps the other fields of the element.
#[test]
fn a_size_keeps_the_other_fields_of_the_element() {
    let mut e = world();
    let before = get(&e, "M").clone();
    select(&mut e, "M");
    set(&mut e, vec![change("M", Some(20.0), 0.0)]);
    let after = get(&e, "M").clone();
    assert_eq!(after.font_size, Some(20));
    let mut expected = before;
    expected.font_size = Some(20);
    assert_eq!(after, expected);
}

/// The text of an element may hold an imposed size › The size is not in the text.
#[test]
fn the_size_is_not_in_the_text() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(24.0), 0.0)]);
    assert_eq!(size(&e, "P"), Some(24));
    assert_eq!(get(&e, "P").text.as_deref(), Some("**Plan**"));
}

/// The text size is chosen with minus, a field, plus and Auto › A typed size is brought back
/// within the bounds.
#[test]
fn a_typed_size_is_brought_back_within_the_bounds() {
    let mut e = world();
    select(&mut e, "P");
    for (typed, held) in [(300.0, 200), (2.0, 6), (12.6, 13), (12.4, 12)] {
        set(&mut e, vec![change("P", Some(typed), 0.0)]);
        assert_eq!(size(&e, "P"), Some(held), "{typed}");
    }
    let steps = e.undo_count();
    for bad in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        set(&mut e, vec![change("P", Some(bad), 0.0)]);
        assert_eq!(size(&e, "P"), Some(12), "{bad}");
    }
    assert_eq!(e.undo_count(), steps);
}

/// The text size is chosen with minus, a field, plus and Auto › Auto goes back to the fit.
#[test]
fn auto_goes_back_to_the_fit() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(24.0), 0.0)]);
    set(&mut e, vec![change("P", None, 0.0)]);
    assert_eq!(size(&e, "P"), None);
    let steps = e.undo_count();
    // Auto on an element with no size is no step.
    set(&mut e, vec![change("P", None, 0.0)]);
    assert_eq!(e.undo_count(), steps);
}

/// The text size is chosen with minus, a field, plus and Auto › A size chosen while editing shows
/// at once: the size is accepted while the text is open.
#[test]
fn a_size_is_accepted_while_the_text_is_open() {
    let mut e = world();
    select(&mut e, "P");
    e.handle(Input::EditSelection { t: 0.0 });
    set(&mut e, vec![change("P", Some(30.0), 0.0)]);
    assert_eq!(size(&e, "P"), Some(30));
}

/// The text size is chosen with minus, a field, plus and Auto › A press on the control keeps the
/// selection: nothing happens during a gesture.
#[test]
fn nothing_during_a_gesture() {
    let mut e = world();
    select(&mut e, "P");
    let (x, y) = center(&e, "P");
    down(&mut e, x, y);
    mv(&mut e, x + 40.0, y + 40.0);
    set(&mut e, vec![change("P", Some(30.0), 0.0)]);
    up(&mut e, x + 40.0, y + 40.0);
    assert_eq!(size(&e, "P"), None);
}

/// Changing the text size is one undo step › Undo and redo of a typed size.
#[test]
fn undo_and_redo_of_a_typed_size() {
    let mut e = world();
    select(&mut e, "P");
    let steps = e.undo_count();
    set(&mut e, vec![change("P", Some(24.0), 0.0)]);
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(size(&e, "P"), None);
    redo(&mut e);
    assert_eq!(size(&e, "P"), Some(24));
}

/// Changing the text size is one undo step › The current size is no step.
#[test]
fn the_current_size_is_no_step() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(24.0), 0.0)]);
    let steps = e.undo_count();
    set(&mut e, vec![change("P", Some(24.0), 0.0)]);
    set(&mut e, vec![change("P", Some(24.2), 0.0)]);
    set(&mut e, vec![]);
    assert_eq!(e.undo_count(), steps);
}

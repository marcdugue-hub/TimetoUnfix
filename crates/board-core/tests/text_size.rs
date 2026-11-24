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
    let mut fitted = shape("F", "text", None, (100.0, 300.0, 200.0, 100.0));
    fitted.text_fit = true;
    fitted.text = Some("Plan".to_owned());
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
        shape("R", "postIt", None, (1100.0, 700.0, 200.0, 200.0)),
        shape("X", "text", None, (100.0, 100.0, 200.0, 20.8)),
        shape("I", "image", None, (100.0, 600.0, 100.0, 100.0)),
        fitted,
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

// ---------------------------------------------------------------- the heights

fn h(e: &Editor, id: &str) -> f64 {
    get(e, id).h
}

/// An imposed text size replaces the fit of a Post-it › Typing 24 on a Post-it imposes 24 and the
/// Post-it grows.
#[test]
fn typing_24_on_a_post_it_imposes_24_and_the_post_it_grows() {
    let mut e = world();
    select(&mut e, "P");
    let steps = e.undo_count();
    set(&mut e, vec![change("P", Some(24.0), 320.0)]);
    assert_eq!(size(&e, "P"), Some(24));
    assert_eq!(h(&e, "P"), 320.0);
    assert_eq!(get(&e, "P").y, 100.0, "the top is kept");
    assert_eq!(e.undo_count(), steps + 1);
}

/// An imposed text size replaces the fit of a Post-it › A smaller size does not shrink the
/// Post-it.
#[test]
fn a_smaller_size_does_not_shrink_the_post_it() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(24.0), 320.0)]);
    set(&mut e, vec![change("P", Some(10.0), 40.0)]);
    assert_eq!(size(&e, "P"), Some(10));
    assert_eq!(h(&e, "P"), 320.0);
}

/// An imposed text size replaces the fit of a Post-it › Undo of a size gives back the height.
#[test]
fn undo_of_a_size_gives_back_the_height() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(24.0), 320.0)]);
    undo(&mut e);
    assert_eq!(size(&e, "P"), None);
    assert_eq!(h(&e, "P"), 200.0);
    redo(&mut e);
    assert_eq!(h(&e, "P"), 320.0);
}

/// An imposed text size replaces the size of both modes of a free text › An auto free text at an
/// imposed size follows its text.
#[test]
fn an_auto_free_text_at_an_imposed_size_follows_its_text() {
    let mut e = world();
    select(&mut e, "X");
    set(&mut e, vec![change("X", Some(30.0), 39.0)]);
    assert_eq!(size(&e, "X"), Some(30));
    assert_eq!(h(&e, "X"), 39.0);
}

/// An imposed text size replaces the size of both modes of a free text › An auto free text grows
/// and shrinks with its imposed size.
#[test]
fn an_auto_free_text_grows_and_shrinks_with_its_imposed_size() {
    let mut e = world();
    select(&mut e, "X");
    // With no measure, the floor is one line at the size: 1.3 times 10.
    set(&mut e, vec![change("X", Some(10.0), 0.0)]);
    assert!((h(&e, "X") - 13.0).abs() < 1e-9, "{}", h(&e, "X"));
    set(&mut e, vec![change("X", Some(40.0), 52.0)]);
    assert_eq!(h(&e, "X"), 52.0);
    set(&mut e, vec![change("X", Some(10.0), 13.0)]);
    assert!((h(&e, "X") - 13.0).abs() < 1e-9, "{}", h(&e, "X"));
}

/// An imposed text size replaces the size of both modes of a free text › A fitted free text grows
/// when its imposed size does not fit.
#[test]
fn a_fitted_free_text_grows_when_its_imposed_size_does_not_fit() {
    let mut e = world();
    select(&mut e, "F");
    set(&mut e, vec![change("F", Some(40.0), 150.0)]);
    assert_eq!(h(&e, "F"), 150.0);
    assert_eq!(get(&e, "F").y, 300.0, "the top is kept");
}

/// An imposed text size replaces the size of both modes of a free text › A fitted free text does
/// not shrink with a smaller size.
#[test]
fn a_fitted_free_text_does_not_shrink_with_a_smaller_size() {
    let mut e = world();
    select(&mut e, "F");
    set(&mut e, vec![change("F", Some(40.0), 150.0)]);
    set(&mut e, vec![change("F", Some(8.0), 20.0)]);
    assert_eq!(size(&e, "F"), Some(8));
    assert_eq!(h(&e, "F"), 150.0);
}

/// An imposed text size replaces the size of both modes of a free text › Auto gives an auto free
/// text its 16 back.
#[test]
fn auto_gives_an_auto_free_text_its_16_back() {
    let mut e = world();
    select(&mut e, "X");
    set(&mut e, vec![change("X", Some(30.0), 39.0)]);
    assert_eq!(h(&e, "X"), 39.0);
    set(&mut e, vec![change("X", None, 20.8)]);
    assert_eq!(size(&e, "X"), None);
    assert_eq!(h(&e, "X"), 20.8);
}

// ---------------------------------------------------------------- a multi-selection

/// The text size applies to every selected element that carries text › A typed size applies to
/// every selected element.
#[test]
fn a_typed_size_applies_to_every_selected_element() {
    let mut e = world();
    select(&mut e, "P");
    add(&mut e, "M");
    assert_eq!(sel(&e).len(), 2);
    let steps = e.undo_count();
    set(
        &mut e,
        vec![change("P", Some(20.0), 0.0), change("M", Some(20.0), 0.0)],
    );
    assert_eq!(size(&e, "P"), Some(20));
    assert_eq!(size(&e, "M"), Some(20));
    assert_eq!(e.undo_count(), steps + 1);
}

/// The text size applies to every selected element that carries text › Plus steps each element
/// from its own size.
#[test]
fn plus_steps_each_element_from_its_own_size() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(20.0), 0.0)]);
    select(&mut e, "Q");
    set(&mut e, vec![change("Q", Some(30.0), 0.0)]);
    add(&mut e, "P");
    set(
        &mut e,
        vec![change("P", Some(21.0), 0.0), change("Q", Some(31.0), 0.0)],
    );
    assert_eq!(size(&e, "P"), Some(21));
    assert_eq!(size(&e, "Q"), Some(31));
}

/// The text size applies to every selected element that carries text › Auto clears every selected
/// element.
#[test]
fn auto_clears_every_selected_element() {
    let mut e = world();
    select(&mut e, "P");
    set(&mut e, vec![change("P", Some(20.0), 0.0)]);
    select(&mut e, "M");
    set(&mut e, vec![change("M", Some(30.0), 0.0)]);
    add(&mut e, "P");
    set(&mut e, vec![change("P", None, 0.0), change("M", None, 0.0)]);
    assert_eq!(size(&e, "P"), None);
    assert_eq!(size(&e, "M"), None);
}

/// The text size applies to every selected element that carries text › An element without text is
/// left alone.
#[test]
fn an_element_without_text_is_left_alone() {
    let mut e = world();
    select(&mut e, "P");
    add(&mut e, "I");
    let image = get(&e, "I").clone();
    set(
        &mut e,
        vec![change("P", Some(20.0), 0.0), change("I", Some(20.0), 0.0)],
    );
    assert_eq!(size(&e, "P"), Some(20));
    assert_eq!(get(&e, "I"), &image);
}

/// The text size applies to every selected element that carries text › An element without text is
/// left alone: an id that is not selected is ignored.
#[test]
fn an_id_that_is_not_selected_is_ignored() {
    let mut e = world();
    select(&mut e, "P");
    add(&mut e, "M");
    set(
        &mut e,
        vec![
            change("P", Some(20.0), 0.0),
            change("M", Some(20.0), 0.0),
            change("Q", Some(20.0), 0.0),
        ],
    );
    assert_eq!(size(&e, "P"), Some(20));
    assert_eq!(size(&e, "Q"), None);
}

/// The text size applies to every selected element that carries text › The members of a selected
/// group take the size.
#[test]
fn the_members_of_a_selected_group_take_the_size() {
    let mut e = world();
    select(&mut e, "P");
    add(&mut e, "Q");
    e.handle(Input::GroupUnits { t: 0.0 });
    assert!(get(&e, "P").group.is_some());
    select(&mut e, "X");
    let (x, y) = center(&e, "P");
    click(&mut e, x, y);
    assert_eq!(sel(&e).len(), 2, "{:?}", sel(&e));
    add(&mut e, "R");
    assert_eq!(sel(&e).len(), 3, "{:?}", sel(&e));
    set(
        &mut e,
        vec![
            change("P", Some(18.0), 0.0),
            change("Q", Some(18.0), 0.0),
            change("R", Some(18.0), 0.0),
        ],
    );
    for id in ["P", "Q", "R"] {
        assert_eq!(size(&e, id), Some(18), "{id}");
    }
}

/// Changing the text size is one undo step › Undo of a size on a multi-selection restores every
/// element.
#[test]
fn undo_of_a_size_on_a_multi_selection_restores_every_element() {
    let mut e = world();
    select(&mut e, "P");
    add(&mut e, "M");
    set(
        &mut e,
        vec![change("P", Some(20.0), 0.0), change("M", Some(20.0), 0.0)],
    );
    undo(&mut e);
    assert_eq!(size(&e, "P"), None);
    assert_eq!(size(&e, "M"), None);
    redo(&mut e);
    assert_eq!(size(&e, "P"), Some(20));
    assert_eq!(size(&e, "M"), Some(20));
}

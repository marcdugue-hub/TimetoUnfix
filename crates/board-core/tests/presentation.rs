//! Spec `presentation` (change `presentation-sequence`): the one ordered sequence of the slides of a
//! document, one slide per frame of any page, kept by the core. Each test names its requirement in
//! its doc comment.

mod common;

use std::collections::BTreeMap;

use board_core::{Document, Editor, Input, Mods, Settings, Shape, ShapeId};
use common::*;

/// A frame of 320 by 180 at `(x, y)`, named `name`.
fn frame(id: &str, x: f64, y: f64, name: &str) -> Shape {
    let mut s = shape(id, "frame", None, (x, y, 320.0, 180.0));
    s.name = (!name.is_empty()).then(|| name.to_owned());
    s
}

/// The ids of the sequence, in order.
fn seq(e: &Editor) -> Vec<String> {
    e.document()
        .presentation
        .iter()
        .map(|id| id.0.clone())
        .collect()
}

/// The names of the frames of the sequence, in order, read on every page.
fn seq_names(e: &Editor) -> Vec<String> {
    let d = e.document();
    d.presentation
        .iter()
        .map(|id| {
            d.all_shapes()
                .find(|s| &s.id == id)
                .unwrap_or_else(|| panic!("{} is a shape of the document", id.0))
                .name
                .clone()
                .unwrap_or_default()
        })
        .collect()
}

/// Selects a frame by a click on its left edge (its line), at the middle of its height.
fn select_frame(e: &mut Editor, id: &str) {
    let f = get(e, id).clone();
    click(e, f.x, f.y + f.h / 2.0);
    assert_eq!(sel(e), [id], "the click on the line selects the frame");
}

/// The frames "A", "B" and "C" in a row on one page, created in that order.
fn abc() -> Editor {
    editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
        frame("C", 1100.0, 100.0, "C"),
    ])
}

/// The frames "A" and "B" in a row on one page.
fn ab() -> Editor {
    editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
    ])
}

fn alt() -> Mods {
    Mods {
        alt: true,
        ..Mods::default()
    }
}

/// The document of a file of two pages whose first page holds the frames "A" and "B" (in that
/// paint order) and a Crew bar "K", and whose second page holds the frame "C"; it records the
/// sequence `presentation`.
fn two_page_file(presentation: &[&str]) -> Document {
    Document {
        shapes: vec![
            frame("A", 100.0, 100.0, "A"),
            frame("B", 600.0, 100.0, "B"),
            shape("K", "crewBar", None, (100.0, 600.0, 300.0, 44.0)),
        ],
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page("page-5", "Page 2", vec![frame("C", 100.0, 100.0, "C")]),
        ],
        next_id: 6,
        settings: Settings::default(),
        presentation: presentation.iter().map(|id| ShapeId::new(id)).collect(),
        ..Document::default()
    }
}

// ------------------------------------------------ The document holds one ordered sequence of slides

/// The document holds one ordered sequence of slides › The default order runs across two pages.
#[test]
fn the_default_order_runs_across_two_pages() {
    let e = paged_editor(
        vec![frame("A", 100.0, 100.0, "A"), frame("B", 600.0, 100.0, "B")],
        vec![page(
            "page-5",
            "Page 2",
            vec![frame("C", 100.0, 100.0, "C")],
        )],
        6,
    );
    assert_eq!(seq(&e), ["A", "B", "C"]);
}

/// The document holds one ordered sequence of slides › A new frame joins the end.
#[test]
fn a_new_frame_joins_the_end() {
    let mut e = paged_editor(
        vec![frame("A", 100.0, 100.0, "A")],
        vec![page(
            "page-5",
            "Page 2",
            vec![frame("B", 100.0, 100.0, "B")],
        )],
        6,
    );
    switch(&mut e, "page-5");
    switch(&mut e, "page-0");
    create(&mut e, "frame", 2000.0, 1000.0);
    let s = seq(&e);
    assert_eq!(s.len(), 3, "{s:?}");
    assert_eq!(s[..2], ["A", "B"]);
    assert_eq!(seq_names(&e), ["A", "B", "Frame 1"]);
}

/// The document holds one ordered sequence of slides › Deleting a frame removes its slide.
#[test]
fn deleting_a_frame_removes_its_slide() {
    let mut e = abc();
    assert_eq!(seq(&e), ["A", "B", "C"]);
    select_frame(&mut e, "B");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(seq(&e), ["A", "C"]);
}

/// The document holds one ordered sequence of slides › A pasted frame joins the end.
#[test]
fn a_pasted_frame_joins_the_end() {
    let mut e = ab();
    select_frame(&mut e, "A");
    let fragment = e.copy_fragment().expect("a copy");
    e.handle(Input::Paste {
        fragment,
        x: 900.0,
        y: 900.0,
        t: 0.0,
    });
    assert_eq!(seq(&e).len(), 3);
    assert_eq!(seq(&e)[..2], ["A", "B"]);
    assert_eq!(seq_names(&e), ["A", "B", "A"]);
}

/// The document holds one ordered sequence of slides › A duplicated frame joins the end.
#[test]
fn a_duplicated_frame_joins_the_end() {
    let mut e = ab();
    select_frame(&mut e, "A");
    key(&mut e, "d", accel());
    assert_eq!(seq(&e).len(), 3);
    assert_eq!(seq(&e)[..2], ["A", "B"]);
    assert_eq!(seq_names(&e), ["A", "B", "A"]);
}

/// The document holds one ordered sequence of slides › A frame copied by a drag with Alt joins
/// the end.
#[test]
fn a_frame_copied_by_a_drag_with_alt_joins_the_end() {
    let mut e = ab();
    let press = (100.0, 190.0);
    e.handle(Input::PointerDown {
        x: press.0,
        y: press.1,
        button: 0,
        mods: alt(),
        t: 0.0,
    });
    for i in 1..=10 {
        e.handle(Input::PointerMove {
            x: press.0 + 30.0 * f64::from(i),
            y: press.1 + 60.0 * f64::from(i),
            mods: alt(),
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: press.0 + 300.0,
        y: press.1 + 600.0,
        button: 0,
        mods: alt(),
        t: 0.0,
    });
    assert_eq!(e.document().shapes.len(), 3, "the drag copied the frame");
    assert_eq!(seq(&e).len(), 3);
    assert_eq!(seq(&e)[..2], ["A", "B"]);
    assert_eq!(seq_names(&e), ["A", "B", "A"]);
}

/// The document holds one ordered sequence of slides › A cut frame leaves the sequence.
#[test]
fn a_cut_frame_leaves_the_sequence() {
    let mut e = abc();
    select_frame(&mut e, "A");
    let _ = e.copy_fragment().expect("a copy");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(seq(&e), ["B", "C"]);
}

/// The document holds one ordered sequence of slides › Moving and renaming keep the order.
#[test]
fn moving_and_renaming_keep_the_order() {
    let mut e = ab();
    drag(&mut e, (100.0, 190.0), (100.0, 590.0));
    assert_eq!(pos(&e, "A"), (100.0, 500.0), "the drag moved the frame");
    e.handle(Input::RenameFrame {
        id: "A".to_owned(),
        name: "Intro".to_owned(),
        t: 0.0,
    });
    e.handle(Input::SetFrameRatio {
        ratio: "4:3".to_owned(),
        t: 0.0,
    });
    assert_eq!(seq(&e), ["A", "B"]);
    assert_eq!(seq_names(&e), ["Intro", "B"]);
}

/// The document holds one ordered sequence of slides › Opening builds the order without a step
/// (spec `document-file`, "A file without the order opens in the default order").
#[test]
fn opening_builds_the_order_without_a_step() {
    let mut e = Editor::new();
    e.open(two_page_file(&[]), BTreeMap::new());
    assert_eq!(seq(&e), ["A", "B", "C"]);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

/// The document holds one ordered sequence of slides › An order that names unknown ids is cleaned
/// (spec `document-file`): the ids of no shape, of a shape that is not a frame and the repeats
/// are dropped, the frames it does not name are appended in the default order.
#[test]
fn an_order_that_names_unknown_ids_is_cleaned() {
    let mut e = Editor::new();
    e.open(two_page_file(&["B", "zz", "K", "B"]), BTreeMap::new());
    assert_eq!(seq(&e), ["B", "A", "C"]);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

// ------------------------------------------------ The order of the slides follows undo and redo

fn undo(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut Editor) {
    key(
        e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
}

/// The order of the slides follows undo and redo › Undoing the deletion of a frame gives back its
/// place.
#[test]
fn undoing_the_deletion_of_a_frame_gives_back_its_place() {
    let mut e = abc();
    select_frame(&mut e, "B");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(seq(&e), ["A", "C"]);
    undo(&mut e);
    assert_eq!(seq(&e), ["A", "B", "C"]);
    redo(&mut e);
    assert_eq!(seq(&e), ["A", "C"]);
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
}

/// The order of the slides follows undo and redo › Undoing the creation of a frame takes its slide
/// away.
#[test]
fn undoing_the_creation_of_a_frame_takes_its_slide_away() {
    // The order is not the paint order, so that a rule that rebuilt it would show.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![frame("A", 100.0, 100.0, "A"), frame("B", 600.0, 100.0, "B")],
        presentation: vec![ShapeId::new("B"), ShapeId::new("A")],
        ..Document::default()
    });
    let start = seq(&e);
    assert_eq!(start, ["B", "A"]);
    create(&mut e, "frame", 2000.0, 1000.0);
    let created = seq(&e);
    assert_eq!(created.len(), start.len() + 1);
    undo(&mut e);
    assert_eq!(seq(&e), start);
    redo(&mut e);
    assert_eq!(seq(&e), created, "the same id at the end");
}

/// The order of the slides follows undo and redo › Undoing a cut gives back the place of the
/// slide.
#[test]
fn undoing_a_cut_gives_back_the_place_of_the_slide() {
    let mut e = abc();
    select_frame(&mut e, "A");
    let _ = e.copy_fragment().expect("a copy");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(seq(&e), ["B", "C"]);
    undo(&mut e);
    assert_eq!(seq(&e), ["A", "B", "C"]);
}

/// The order of the slides follows undo and redo › Undoing a paste takes the slide away.
#[test]
fn undoing_a_paste_takes_the_slide_away() {
    let mut e = abc();
    select_frame(&mut e, "B");
    let fragment = e.copy_fragment().expect("a copy");
    e.handle(Input::Paste {
        fragment,
        x: 900.0,
        y: 900.0,
        t: 0.0,
    });
    let pasted = seq(&e);
    assert_eq!(pasted.len(), 4);
    // The deletion of "A" then its undo: the pasted slide keeps its place after the others.
    select_frame(&mut e, "A");
    e.handle(Input::DeleteSelection { t: 0.0 });
    undo(&mut e);
    assert_eq!(seq(&e), pasted);
    undo(&mut e);
    assert_eq!(seq(&e), ["A", "B", "C"]);
    redo(&mut e);
    assert_eq!(seq(&e), pasted);
}

/// The order of the slides follows undo and redo › An undo never amends a step: undo and redo
/// give back the same orders however many times they run.
#[test]
fn an_undo_never_amends_a_step() {
    let mut e = abc();
    drag(&mut e, (100.0, 190.0), (100.0, 590.0));
    select_frame(&mut e, "B");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(seq(&e), ["A", "C"]);
    for _ in 0..2 {
        undo(&mut e);
        assert_eq!(seq(&e), ["A", "B", "C"]);
        undo(&mut e);
        assert_eq!(seq(&e), ["A", "B", "C"]);
        assert_eq!(pos(&e, "A"), (100.0, 100.0));
        assert_eq!((e.undo_count(), e.redo_count()), (0, 2));
        redo(&mut e);
        redo(&mut e);
        assert_eq!(seq(&e), ["A", "C"]);
        assert_eq!(pos(&e, "A"), (100.0, 500.0));
        assert_eq!((e.undo_count(), e.redo_count()), (2, 0));
    }
}

/// The order of the slides follows undo and redo › Opening and seeding record no slides step
/// (spec `document-file`: building or cleaning the order at the open is not an undo step).
#[test]
fn opening_and_seeding_record_no_slides_step() {
    let mut e = Editor::new();
    e.open(two_page_file(&["B", "zz"]), BTreeMap::new());
    assert_eq!(seq(&e), ["B", "A", "C"]);
    assert!(!e.can_undo());
    undo(&mut e);
    assert_eq!(seq(&e), ["B", "A", "C"]);
    let mut e = Editor::new();
    e.seed(two_page_file(&["C"]));
    assert_eq!(seq(&e), ["C", "A", "B"]);
    assert!(!e.can_undo());
    assert!(!e.modified());
}

// ------------------------------------------------ Reordering the slides (ReorderSlide)

fn reorder(e: &mut Editor, id: &str, index: usize) -> board_core::Delta {
    e.handle(Input::ReorderSlide {
        id: id.to_owned(),
        index,
        t: 0.0,
    })
}

/// Dragging a slide reorders the sequence › A drag moves a slide to the front (the core input).
#[test]
fn reorder_slide_moves_a_slide_to_the_front() {
    let mut e = abc();
    reorder(&mut e, "C", 0);
    assert_eq!(seq(&e), ["C", "A", "B"]);
    assert_eq!(e.undo_count(), 1);
}

/// Move up and Move down reorder the sequence: an index past the end is the last place.
#[test]
fn reorder_slide_clamps_beyond_the_end() {
    let mut e = abc();
    reorder(&mut e, "A", 99);
    assert_eq!(seq(&e), ["B", "C", "A"]);
    assert_eq!(e.undo_count(), 1);
}

/// Dragging a slide reorders the sequence › A slide drag released at its place changes nothing.
#[test]
fn a_reorder_to_the_same_place_records_nothing() {
    let mut e = abc();
    reorder(&mut e, "B", 1);
    reorder(&mut e, "C", 7);
    assert_eq!(seq(&e), ["A", "B", "C"]);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

/// Dragging a slide reorders the sequence: an id that names no slide changes nothing.
#[test]
fn an_unknown_slide_is_ignored() {
    let mut e = editor(vec![
        frame("A", 100.0, 100.0, "A"),
        frame("B", 600.0, 100.0, "B"),
        shape("K", "crewBar", None, (100.0, 600.0, 300.0, 44.0)),
    ]);
    reorder(&mut e, "zz", 0);
    reorder(&mut e, "K", 0);
    assert_eq!(seq(&e), ["A", "B"]);
    assert_eq!(e.undo_count(), 0);
}

/// Dragging a slide reorders the sequence › A reorder by drag is one undo step.
#[test]
fn a_reorder_is_one_undo_step() {
    let mut e = abc();
    reorder(&mut e, "C", 0);
    assert_eq!(e.undo_count(), 1);
    assert!(e.modified());
    undo(&mut e);
    assert_eq!(seq(&e), ["A", "B", "C"]);
    redo(&mut e);
    assert_eq!(seq(&e), ["C", "A", "B"]);
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
}

/// The order of the slides follows undo and redo › Undoing a reorder of the slides does not switch
/// the page.
#[test]
fn undoing_a_reorder_of_the_slides_does_not_switch_the_page() {
    let mut e = paged_editor(
        vec![frame("A", 100.0, 100.0, "A")],
        vec![page(
            "page-5",
            "Page 2",
            vec![frame("C", 100.0, 100.0, "C")],
        )],
        6,
    );
    switch(&mut e, "page-5");
    reorder(&mut e, "C", 0);
    assert_eq!(seq(&e), ["C", "A"]);
    switch(&mut e, "page-0");
    pan(&mut e, 40.0, 30.0);
    let camera = e.camera();
    undo(&mut e);
    assert_eq!(seq(&e), ["A", "C"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.camera(), camera);
    redo(&mut e);
    assert_eq!(seq(&e), ["C", "A"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(e.camera(), camera);
}

/// Dragging a slide reorders the sequence: a reorder changes no frame, no page, no selection and
/// no camera.
#[test]
fn a_reorder_changes_no_frame_page_selection_or_camera() {
    let mut e = abc();
    select_frame(&mut e, "A");
    pan(&mut e, 40.0, 30.0);
    let shapes = e.document().shapes.clone();
    let pages = e.document().pages.clone();
    let camera = e.camera();
    let d = reorder(&mut e, "C", 0);
    assert_eq!(seq(&e), ["C", "A", "B"]);
    assert_eq!(e.document().shapes, shapes);
    assert_eq!(e.document().pages, pages);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.camera(), camera);
    assert!(d.changed.is_empty() && d.removed.is_empty() && d.order.is_none());
}

// ------------------------------------------------ The slides follow the operations on the pages

/// The first page holds "A" and "B", the second page (`page-5`) holds "C"; the sequence is "A",
/// "C", "B".
fn a_c_b() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![frame("A", 100.0, 100.0, "A"), frame("B", 600.0, 100.0, "B")],
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page("page-5", "Page 2", vec![frame("C", 100.0, 100.0, "C")]),
        ],
        next_id: 6,
        presentation: vec![ShapeId::new("A"), ShapeId::new("C"), ShapeId::new("B")],
        ..Document::default()
    });
    e
}

/// The slides follow the operations on the pages › Deleting a page removes its slides.
#[test]
fn deleting_a_page_removes_its_slides() {
    let mut e = a_c_b();
    delete_page(&mut e, "page-5");
    assert_eq!(seq(&e), ["A", "B"]);
    assert_eq!(e.undo_count(), 1);
}

/// The order of the slides follows undo and redo › Undoing the deletion of a page gives back its
/// slides at their places.
#[test]
fn undoing_the_deletion_of_a_page_gives_back_its_slides_at_their_places() {
    let mut e = a_c_b();
    delete_page(&mut e, "page-5");
    undo(&mut e);
    assert_eq!(e.document().pages.len(), 2);
    assert_eq!(seq(&e), ["A", "C", "B"]);
    redo(&mut e);
    assert_eq!(seq(&e), ["A", "B"]);
}

/// The order of the slides follows undo and redo › Undoing the duplicate of a page takes its slides
/// away.
#[test]
fn undoing_the_duplicate_of_a_page_takes_its_slides_away() {
    let mut e = a_c_b();
    duplicate_page(&mut e, "page-5", None);
    let duplicated = seq(&e);
    assert_eq!(duplicated.len(), 4);
    assert_eq!(
        duplicated[..2],
        ["A", "C"],
        "the copy follows the slide of its page"
    );
    assert_eq!(duplicated[3], "B");
    undo(&mut e);
    assert_eq!(e.document().pages.len(), 2, "the copy of the page is gone");
    assert_eq!(seq(&e), ["A", "C", "B"]);
    redo(&mut e);
    assert_eq!(seq(&e), duplicated);
}

/// The slides follow the operations on the pages › Reordering the pages leaves the order of the
/// slides.
#[test]
fn reordering_the_pages_leaves_the_order_of_the_slides() {
    let mut e = a_c_b();
    reorder_page(&mut e, "page-5", 0);
    assert_eq!(seq(&e), ["A", "C", "B"]);
    rename_page(&mut e, "page-5", "Target");
    create_page(&mut e, None);
    switch(&mut e, "page-0");
    assert_eq!(seq(&e), ["A", "C", "B"]);
}

// ------------------------------------------------ The transition is a setting of the document

fn transition(e: &mut Editor, value: &str) -> board_core::Delta {
    e.handle(Input::SetTransition {
        transition: value.to_owned(),
        t: 0.0,
    })
}

fn the_transition(e: &Editor) -> board_model::Transition {
    e.document().settings.transition
}

/// The transition is a setting of the document › Choosing Cut sets the transition.
#[test]
fn set_transition_sets_the_transition() {
    let mut e = ab();
    assert_eq!(the_transition(&e), board_model::Transition::Animated);
    transition(&mut e, "cut");
    assert_eq!(the_transition(&e), board_model::Transition::Cut);
    transition(&mut e, "animated");
    assert_eq!(the_transition(&e), board_model::Transition::Animated);
}

/// The transition is a setting of the document › The transition is not an undo step: the undo and
/// the redo stacks are kept.
#[test]
fn the_transition_is_not_an_undo_step() {
    let mut e = ab();
    drag(&mut e, (100.0, 190.0), (100.0, 590.0));
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
    transition(&mut e, "cut");
    assert_eq!(the_transition(&e), board_model::Transition::Cut);
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
    undo(&mut e);
    assert_eq!(
        pos(&e, "A"),
        (100.0, 100.0),
        "the undo moves the frame back"
    );
    assert_eq!(the_transition(&e), board_model::Transition::Cut);
    transition(&mut e, "animated");
    assert_eq!(
        (e.undo_count(), e.redo_count()),
        (0, 1),
        "the redo stack is kept"
    );
    redo(&mut e);
    assert_eq!(pos(&e, "A"), (100.0, 500.0));
}

/// The document knows whether it has changed since it was saved › A change of the transition marks
/// the document.
#[test]
fn a_change_of_the_transition_marks_the_document() {
    let mut e = ab();
    assert!(!e.modified());
    let d = transition(&mut e, "cut");
    assert!(e.modified());
    assert!(d.modified);
}

/// The document knows whether it has changed since it was saved › A change of the transition marks
/// the document: brought back to its saved value it leaves no marker.
#[test]
fn the_transition_back_to_its_saved_value_leaves_no_marker() {
    let mut e = ab();
    transition(&mut e, "cut");
    assert_eq!(the_transition(&e), board_model::Transition::Cut);
    e.mark_saved();
    transition(&mut e, "animated");
    assert!(e.modified());
    transition(&mut e, "cut");
    assert!(!e.modified());
}

/// The transition is a setting of the document: a value that is not one of the two is ignored.
#[test]
fn an_unknown_transition_is_ignored() {
    let mut e = ab();
    transition(&mut e, "cut");
    for value in ["fade", "Cut", "", "animated "] {
        transition(&mut e, value);
        assert_eq!(the_transition(&e), board_model::Transition::Cut, "{value}");
    }
    assert_eq!(e.undo_count(), 0);
}

// ------------------------------------------------ The slides and the transition in the delta (D6)

/// The page "Today" (`page-0`, current) holds the frames "Intro" and "Detail" and the Crew bar
/// "K"; the page "Target" (`page-5`) holds the frame "Plan".
fn today_target() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            frame("A", 100.0, 100.0, "Intro"),
            frame("B", 600.0, 100.0, "Detail"),
            shape("K", "crewBar", None, (100.0, 600.0, 300.0, 44.0)),
        ],
        pages: vec![
            page("page-0", "Today", Vec::new()),
            page("page-5", "Target", vec![frame("C", 3000.0, 2000.0, "Plan")]),
        ],
        next_id: 6,
        ..Document::default()
    });
    e
}

/// A slide of the delta as a tuple: id, name, page, page name and box.
type Row = (String, String, String, String, f64, f64, f64, f64);

/// The delta lists the slides in the order of the sequence, each with the name of its frame, the
/// id and the name of its page and the box of its frame (design D6).
#[test]
fn the_delta_lists_the_slides_with_their_pages() {
    let mut e = today_target();
    reorder(&mut e, "C", 1);
    let slides = e.full_delta().slides.expect("the slides on a reset");
    let rows: Vec<Row> = slides
        .iter()
        .map(|s| {
            (
                s.id.clone(),
                s.name.clone(),
                s.page.clone(),
                s.page_name.clone(),
                s.x,
                s.y,
                s.w,
                s.h,
            )
        })
        .collect();
    let row = |id: &str, name: &str, page: &str, page_name: &str, x: f64, y: f64| {
        (
            id.to_owned(),
            name.to_owned(),
            page.to_owned(),
            page_name.to_owned(),
            x,
            y,
            320.0,
            180.0,
        )
    };
    assert_eq!(
        rows,
        [
            row("A", "Intro", "page-0", "Today", 100.0, 100.0),
            row("C", "Plan", "page-5", "Target", 3000.0, 2000.0),
            row("B", "Detail", "page-0", "Today", 600.0, 100.0),
        ]
    );
    let json = serde_json::to_value(&slides[0]).unwrap();
    assert_eq!(json["pageName"], "Today", "camelCase on the wire: {json}");
}

/// The delta sends the slides when they change and only then: a drag of a Crew bar sends none, a
/// rename, a drag of a frame and a rename of a page do.
#[test]
fn the_delta_sends_the_slides_only_when_they_change() {
    let mut e = today_target();
    assert!(e.full_delta().slides.is_some(), "a reset sends them");
    down(&mut e, 250.0, 620.0);
    for i in 1..=5 {
        let d = e.handle(Input::PointerMove {
            x: 250.0 + 20.0 * f64::from(i),
            y: 620.0,
            mods: mods(),
            t: 0.0,
        });
        assert!(d.slides.is_none(), "move {i} of the Crew bar");
    }
    let d = e.handle(Input::PointerUp {
        x: 350.0,
        y: 620.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(d.slides.is_none(), "the release of the Crew bar");
    assert_eq!(pos(&e, "K"), (200.0, 600.0), "the Crew bar moved");
    let d = e.handle(Input::RenameFrame {
        id: "B".to_owned(),
        name: "Plan B".to_owned(),
        t: 0.0,
    });
    let names: Vec<String> = d
        .slides
        .expect("a rename sends them")
        .into_iter()
        .map(|s| s.name)
        .collect();
    assert_eq!(names, ["Intro", "Plan B", "Plan"]);
    down(&mut e, 100.0, 190.0);
    let d = e.handle(Input::PointerMove {
        x: 100.0,
        y: 290.0,
        mods: mods(),
        t: 0.0,
    });
    let first = d.slides.expect("a drag of a frame sends them");
    assert_eq!(first[0].y, 200.0);
    up(&mut e, 100.0, 290.0);
    let d = rename_page(&mut e, "page-5", "Goal");
    let pages: Vec<String> = d
        .slides
        .expect("a rename of a page sends them")
        .into_iter()
        .map(|s| s.page_name)
        .collect();
    assert_eq!(pages, ["Today", "Today", "Goal"]);
    assert!(
        transition(&mut e, "cut").slides.is_none(),
        "nothing changed in them"
    );
}

/// The delta relays the transition of the document on every delta (design D6).
#[test]
fn the_delta_relays_the_transition() {
    let mut e = ab();
    assert_eq!(e.full_delta().transition, "animated");
    assert_eq!(transition(&mut e, "cut").transition, "cut");
    assert_eq!(reorder(&mut e, "A", 1).transition, "cut");
}

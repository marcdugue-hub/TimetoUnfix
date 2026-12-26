//! `stacking-order` and `shape-lifecycle`: the free elements (Post-it, free text, image, card,
//! legend) form one stack above every unFIX element; a created free element goes on top of it and
//! a created unFIX element below every free element. Black-box tests on the public surface of the
//! editor.

mod common;

use board_core::input::PlaceLayout;
use board_core::{Editor, ImageItem, Input, Shape, StackCommand};
use common::*;

const VIEW: (f64, f64) = (1000.0, 600.0);

const FREE: [&str; 5] = ["postIt", "text", "image", "card", "legend"];

/// An editor that holds the assets `a` and `b` (any bytes), over the shapes.
fn with_assets(shapes: Vec<Shape>) -> Editor {
    let mut e = editor(shapes);
    for id in ["a", "b"] {
        e.add_asset(id, "image/png", id.as_bytes().to_vec());
    }
    e
}

fn place(e: &mut Editor, kind: Option<&str>, at: (f64, f64)) {
    e.handle(Input::PlaceImages {
        width: VIEW.0,
        height: VIEW.1,
        at: Some(board_core::Pt { x: at.0, y: at.1 }),
        images: vec![ImageItem {
            asset: "a".to_owned(),
            w: 200.0,
            h: 200.0,
        }],
        kind: kind.map(str::to_owned),
        layout: kind.map(|_| PlaceLayout::Stack),
        t: 0.0,
    });
}

/// Ends the edit session that a created Post-it or free text opens.
fn commit(e: &mut Editor) {
    e.handle(Input::CommitText {
        text: "Plan".to_owned(),
        min_height: 0.0,
        t: 0.0,
    });
}

fn legend(e: &mut Editor) {
    e.handle(Input::ShowLegend {
        width: VIEW.0,
        height: VIEW.1,
        t: 0.0,
    });
}

fn is_free(kind: &str) -> bool {
    FREE.contains(&kind)
}

#[test]
fn a_created_post_it_goes_on_top_of_the_free_stack() {
    // The free text is the topmost free element: the Post-it still goes above it.
    let mut e = with_assets(vec![
        shape("I", "image", None, (300.0, 0.0, 200.0, 200.0)),
        shape("L", "legend", None, (600.0, 0.0, 300.0, 84.0)),
        shape("T", "text", None, (0.0, 0.0, 200.0, 20.8)),
    ]);
    create(&mut e, "postIt", 500.0, 400.0);
    assert_eq!(kinds(&e), ["image", "legend", "text", "postIt"]);
}

#[test]
fn a_crew_created_later_goes_below_every_free_element() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (300.0, 0.0, 200.0, 20.8)),
    ]);
    create(&mut e, "crewBar", 500.0, 400.0);
    assert_eq!(kinds(&e), ["crewBar", "postIt", "text"]);
}

#[test]
fn a_new_free_element_goes_on_top_of_the_free_stack_whatever_its_kind() {
    let mut e = with_assets(vec![]);
    create(&mut e, "text", 500.0, 300.0);
    commit(&mut e);
    create(&mut e, "postIt", 520.0, 300.0);
    commit(&mut e);
    place(&mut e, None, (540.0, 300.0));
    assert_eq!(kinds(&e), ["text", "postIt", "image"]);
}

#[test]
fn the_free_kinds_are_drawn_above_every_unfix_element() {
    let mut e = with_assets(vec![]);
    create(&mut e, "postIt", 500.0, 300.0);
    commit(&mut e);
    create(&mut e, "text", 520.0, 300.0);
    commit(&mut e);
    legend(&mut e);
    place(&mut e, None, (540.0, 300.0));
    place(&mut e, Some("card"), (560.0, 300.0));
    create(&mut e, "baseStronglyAligned", 500.0, 300.0);
    create(&mut e, "crewBar", 500.0, 300.0);
    create(&mut e, "avatar", 500.0, 300.0);
    create(&mut e, "starMaintenance", 500.0, 300.0);
    let kinds = kinds(&e);
    assert_eq!(kinds.len(), 9, "{kinds:?}");
    let last_unfix = kinds.iter().rposition(|k| !is_free(k)).unwrap();
    let first_free = kinds.iter().position(|k| is_free(k)).unwrap();
    assert!(last_unfix < first_free, "{kinds:?}");
    // The free elements keep the order of their creation, the newest on top.
    assert_eq!(
        &kinds[4..],
        ["postIt", "text", "legend", "image", "card"],
        "{kinds:?}"
    );
}

// ------------------------------------------------- spec `undo-redo`: one undo step per command

/// A Post-it P, an image I and a free text T, in that order: P and I overlap, I and T overlap,
/// P and T do not.
fn three() -> Editor {
    editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("I", "image", None, (150.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (300.0, 50.0, 200.0, 20.8)),
    ])
}

const ON_P: (f64, f64) = (50.0, 100.0);
const ON_I: (f64, f64) = (250.0, 150.0);
const ON_T: (f64, f64) = (450.0, 60.0);

fn arrange(e: &mut Editor, command: StackCommand) -> board_core::Delta {
    e.handle(Input::Arrange { command, t: 0.0 })
}

fn undo_key(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo_key(e: &mut Editor) {
    key(
        e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
}

/// Runs `command` on the selection made by `points`, checks the order it gives, one history
/// entry and the order in the delta, then undo and redo.
fn round_trip(points: &[(f64, f64)], command: StackCommand, before: &[&str], after: &[&str]) {
    let mut e = three();
    for (i, &(x, y)) in points.iter().enumerate() {
        if i == 0 {
            click(&mut e, x, y);
        } else {
            shift_click(&mut e, x, y);
        }
    }
    assert_eq!(ids(&e), before);
    let steps = e.undo_count();
    let delta = arrange(&mut e, command);
    assert_eq!(ids(&e), after, "{command:?}");
    assert_eq!(e.undo_count(), steps + 1);
    let drawn: Option<Vec<String>> = delta
        .order
        .map(|order| order.into_iter().map(|id| id.0).collect());
    assert_eq!(
        drawn.as_deref(),
        Some(
            after
                .iter()
                .map(|s| s.to_string())
                .collect::<Vec<_>>()
                .as_slice()
        )
    );
    undo_key(&mut e);
    assert_eq!(ids(&e), before);
    redo_key(&mut e);
    assert_eq!(ids(&e), after);
}

#[test]
fn undo_of_bring_to_front_gives_the_order_back() {
    round_trip(
        &[ON_P],
        StackCommand::BringToFront,
        &["P", "I", "T"],
        &["I", "T", "P"],
    );
}

#[test]
fn undo_of_bring_forward_gives_the_order_back() {
    round_trip(
        &[ON_P],
        StackCommand::BringForward,
        &["P", "I", "T"],
        &["I", "P", "T"],
    );
}

#[test]
fn undo_of_send_backward_gives_the_order_back() {
    round_trip(
        &[ON_I],
        StackCommand::SendBackward,
        &["P", "I", "T"],
        &["I", "P", "T"],
    );
}

#[test]
fn undo_of_send_to_back_gives_the_order_back() {
    round_trip(
        &[ON_I, ON_T],
        StackCommand::SendToBack,
        &["P", "I", "T"],
        &["I", "T", "P"],
    );
}

#[test]
fn a_stacking_command_that_changes_nothing_adds_no_step() {
    let mut e = three();
    click(&mut e, ON_T.0, ON_T.1);
    let steps = e.undo_count();
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(ids(&e), ["P", "I", "T"]);
    // The bottommost one moves, and that is one step.
    click(&mut e, ON_P.0, ON_P.1);
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn a_stacking_command_that_changes_nothing_keeps_the_redo_stack() {
    let mut e = editor(vec![
        shape("K", "crewBar", None, (0.0, 400.0, 452.0, 44.0)),
        shape("I", "image", None, (150.0, 0.0, 200.0, 200.0)),
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
    ]);
    click(&mut e, 50.0, 100.0);
    arrange(&mut e, StackCommand::SendToBack);
    assert_eq!(ids(&e), ["K", "P", "I"]);
    undo_key(&mut e);
    assert_eq!(e.redo_count(), 1);
    click(&mut e, 400.0, 420.0);
    assert_eq!(sel(&e), ["K"]);
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(e.redo_count(), 1);
    redo_key(&mut e);
    assert_eq!(ids(&e), ["K", "P", "I"]);
}

#[test]
fn a_stacking_command_keeps_the_selection() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    shift_click(&mut e, ON_I.0, ON_I.1);
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(ids(&e), ["T", "P", "I"]);
    assert_eq!(sel(&e), ["P", "I"]);
}

#[test]
fn a_stacking_command_is_ignored_while_a_text_is_open_or_a_gesture_runs() {
    let mut e = three();
    // A drag of P is running.
    down(&mut e, ON_P.0, ON_P.1);
    mv(&mut e, ON_P.0 + 30.0, ON_P.1);
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(ids(&e), ["P", "I", "T"]);
    up(&mut e, ON_P.0 + 30.0, ON_P.1);
    // The text of P is open.
    e.handle(Input::EditSelection { t: 0.0 });
    let steps = e.undo_count();
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(ids(&e), ["P", "I", "T"]);
    assert_eq!(e.undo_count(), steps);
    commit(&mut e);
    // Once the text is closed the command runs.
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(ids(&e), ["I", "T", "P"]);
}

#[test]
fn a_stacking_command_keeps_every_parent() {
    let mut e = editor(vec![
        shape("B", "baseStronglyAligned", None, (0.0, 0.0, 800.0, 700.0)),
        shape("K", "crewBar", Some("B"), (100.0, 300.0, 452.0, 44.0)),
        shape("I", "image", Some("K"), (150.0, 290.0, 100.0, 60.0)),
        shape("T", "text", Some("K"), (200.0, 310.0, 200.0, 20.8)),
    ]);
    click(&mut e, 175.0, 300.0);
    assert_eq!(sel(&e), ["I"]);
    arrange(&mut e, StackCommand::BringToFront);
    assert_eq!(ids(&e), ["B", "K", "T", "I"]);
    let parent = |e: &Editor, id: &str| get(e, id).parent.as_ref().map(|p| p.0.clone());
    assert_eq!(parent(&e, "I").as_deref(), Some("K"));
    assert_eq!(parent(&e, "T").as_deref(), Some("K"));
    assert_eq!(parent(&e, "K").as_deref(), Some("B"));
}

// ------------------------------------------- spec `stacking-order`, the right click (design D5)

fn context_press(e: &mut Editor, at: (f64, f64)) -> board_core::Delta {
    e.handle(Input::ContextPress {
        x: at.0,
        y: at.1,
        t: 0.0,
    })
}

/// The menu the delta asks for, read through the serialized delta (change `board-context-menu`,
/// design D1): `"selection"`, `"board"`, or nothing; a bare `true` reads `"true"`.
fn menu(delta: &board_core::Delta) -> Option<String> {
    match &serde_json::to_value(delta).expect("a delta serializes")["contextMenu"] {
        serde_json::Value::String(s) => Some(s.clone()),
        serde_json::Value::Bool(true) => Some("true".to_owned()),
        _ => None,
    }
}

fn asks(delta: &board_core::Delta) -> Option<&'static str> {
    match menu(delta).as_deref() {
        Some("selection") => Some("selection"),
        Some("board") => Some("board"),
        Some(_) => Some("something else"),
        None => None,
    }
}

#[test]
fn a_context_press_on_the_selection_keeps_it_and_asks_for_the_menu() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    let delta = context_press(&mut e, ON_P);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn a_context_press_on_an_unselected_shape_selects_it_like_a_click() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    let delta = context_press(&mut e, ON_T);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["T"]);
}

#[test]
fn a_context_press_inside_a_multi_selection_keeps_it() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    shift_click(&mut e, ON_I.0, ON_I.1);
    let delta = context_press(&mut e, ON_P);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["P", "I"]);
}

#[test]
fn a_context_press_on_a_member_of_a_group_keeps_the_selected_group() {
    let group = Some(board_core::GroupId::new("g"));
    let mut post_it = shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0));
    post_it.group = group.clone();
    let mut crew = shape("K", "crewBar", None, (0.0, 400.0, 452.0, 44.0));
    crew.group = group;
    let mut e = editor(vec![crew, post_it]);
    let mut doc = e.document().clone();
    doc.groups = vec![board_core::Group {
        id: board_core::GroupId::new("g"),
        parent: None,
    }];
    e.seed(doc);
    click(&mut e, 50.0, 100.0);
    assert_eq!(sel(&e), ["K", "P"]);
    let delta = context_press(&mut e, (50.0, 100.0));
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["K", "P"]);
    // From nothing selected, the press selects the whole group, as a click does.
    click(&mut e, 900.0, 900.0);
    assert!(sel(&e).is_empty());
    let delta = context_press(&mut e, (50.0, 100.0));
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["K", "P"]);
}

/// The owner lifted the rule of an empty place (change `board-context-menu`, design D1): "the
/// selection is cleared first, as a click there does", then the board menu is asked for.
#[test]
fn a_context_press_on_an_empty_place_clears_the_selection_and_asks_for_the_board_menu() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    let delta = context_press(&mut e, (900.0, 900.0));
    assert_eq!(asks(&delta), Some("board"));
    assert!(sel(&e).is_empty());
    assert_eq!(asks(&context_press(&mut e, ON_P)), Some("selection"));
}

#[test]
fn a_context_press_on_a_shape_asks_for_the_selection_menu() {
    let mut e = three();
    let delta = context_press(&mut e, ON_I);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["I"]);
}

#[test]
fn a_context_press_on_an_empty_place_while_a_text_is_open_asks_for_nothing() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    e.handle(Input::EditSelection { t: 0.0 });
    let delta = context_press(&mut e, (900.0, 900.0));
    assert_eq!(asks(&delta), None);
    assert_eq!(sel(&e), ["P"]);
    assert!(
        e.handle(Input::CommitText {
            text: "Plan".to_owned(),
            min_height: 0.0,
            t: 0.0
        })
        .editing
        .is_none()
    );
}

#[test]
fn a_context_press_on_an_empty_place_of_a_read_only_board_asks_for_the_board_menu() {
    let mut e = three();
    e.handle(Input::SetReadOnly { on: true, t: 0.0 });
    click(&mut e, ON_P.0, ON_P.1);
    assert_eq!(sel(&e), ["P"]);
    let delta = context_press(&mut e, (900.0, 900.0));
    assert_eq!(asks(&delta), Some("board"));
    assert!(sel(&e).is_empty());
    assert!(!e.modified());
}

#[test]
fn a_context_press_on_an_empty_place_adds_no_history_entry() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    let steps = e.undo_count();
    let delta = context_press(&mut e, (900.0, 900.0));
    assert_eq!(asks(&delta), Some("board"));
    assert_eq!(e.undo_count(), steps);
    assert!(!e.modified());
}

#[test]
fn a_context_press_while_a_text_is_open_asks_for_no_menu() {
    let mut e = three();
    click(&mut e, ON_P.0, ON_P.1);
    e.handle(Input::EditSelection { t: 0.0 });
    let delta = context_press(&mut e, ON_I);
    assert_eq!(asks(&delta), None);
    assert_eq!(sel(&e), ["P"]);
    commit(&mut e);
    let delta = context_press(&mut e, ON_I);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["I"]);
    // The flag lives in the delta of the press only.
    assert_eq!(asks(&arrange(&mut e, StackCommand::BringToFront)), None);
}

#[test]
fn a_context_press_adds_no_history_entry() {
    let mut e = three();
    let steps = e.undo_count();
    let delta = context_press(&mut e, ON_T);
    assert_eq!(asks(&delta), Some("selection"));
    assert_eq!(sel(&e), ["T"]);
    assert_eq!(e.undo_count(), steps);
    assert!(!e.modified());
}

// ------------------------------------- spec `stacking-order`, an older document (design D9)

fn opened(shapes: Vec<Shape>, stack: Option<u32>) -> Editor {
    let mut e = Editor::new();
    e.open(
        board_core::Document {
            shapes,
            stack,
            ..board_core::Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    e
}

#[test]
fn an_older_file_opens_drawn_as_before() {
    let mut e = opened(
        vec![
            shape("K", "crewBar", None, (0.0, 50.0, 452.0, 44.0)),
            shape("I", "image", None, (20.0, 20.0, 200.0, 200.0)),
            shape("P", "postIt", None, (40.0, 40.0, 200.0, 200.0)),
            shape("T", "text", None, (60.0, 60.0, 200.0, 20.8)),
        ],
        None,
    );
    assert_eq!(ids(&e), ["K", "I", "P", "T"]);
    // The opened document carries the marker: it is never normalised again.
    assert_eq!(e.document().stack, Some(1));
    click(&mut e, 100.0, 70.0);
    assert_eq!(sel(&e), ["T"]);
    create(&mut e, "postIt", 800.0, 500.0);
    assert_eq!(kinds(&e).last().map(String::as_str), Some("postIt"));
}

#[test]
fn an_older_file_whose_order_breaks_the_old_ranks_is_drawn_by_the_old_ranks() {
    let e = opened(
        vec![
            shape("K", "crewBar", None, (0.0, 0.0, 452.0, 44.0)),
            shape("T", "text", None, (0.0, 100.0, 200.0, 20.8)),
            shape("P", "postIt", None, (0.0, 200.0, 200.0, 200.0)),
            shape("C", "card", None, (300.0, 200.0, 200.0, 214.0)),
            shape("I", "image", None, (600.0, 200.0, 200.0, 200.0)),
        ],
        None,
    );
    assert_eq!(ids(&e), ["K", "C", "I", "P", "T"]);
}

#[test]
fn a_file_of_this_version_is_not_normalised_again() {
    let shapes = vec![
        shape("T", "text", None, (0.0, 100.0, 200.0, 20.8)),
        shape("P", "postIt", None, (0.0, 200.0, 200.0, 200.0)),
        shape("I", "image", None, (600.0, 200.0, 200.0, 200.0)),
    ];
    let e = opened(shapes.clone(), Some(1));
    assert_eq!(ids(&e), ["T", "P", "I"]);
    // A marker of an unknown value keeps the order as well.
    let e = opened(shapes.clone(), Some(0));
    assert_eq!(ids(&e), ["T", "P", "I"]);
    // The same file without the marker is sorted by the old ranks.
    let e = opened(shapes, None);
    assert_eq!(ids(&e), ["I", "P", "T"]);
}

#[test]
fn a_free_element_written_before_an_unfix_element_opens_above_it() {
    let mut e = opened(
        vec![
            shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
            shape("K", "crewBar", None, (0.0, 50.0, 452.0, 44.0)),
        ],
        Some(1),
    );
    assert_eq!(ids(&e), ["K", "P"]);
    click(&mut e, 100.0, 70.0);
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn every_page_of_an_older_file_is_normalised() {
    let mut e = Editor::new();
    let second = page(
        "p2",
        "Second",
        vec![
            shape("T", "text", None, (0.0, 100.0, 200.0, 20.8)),
            shape("P", "postIt", None, (0.0, 200.0, 200.0, 200.0)),
        ],
    );
    e.open(
        board_core::Document {
            shapes: vec![
                shape("T1", "text", None, (0.0, 100.0, 200.0, 20.8)),
                shape("P1", "postIt", None, (0.0, 200.0, 200.0, 200.0)),
            ],
            pages: vec![page("page-0", "Page 1", Vec::new()), second],
            ..board_core::Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(ids(&e), ["P1", "T1"]);
    switch(&mut e, "p2");
    assert_eq!(ids(&e), ["P", "T"]);
}

#[test]
fn opening_an_older_file_adds_no_step_and_leaves_it_unmodified() {
    let e = opened(
        vec![
            shape("T", "text", None, (0.0, 100.0, 200.0, 20.8)),
            shape("P", "postIt", None, (0.0, 200.0, 200.0, 200.0)),
        ],
        None,
    );
    assert_eq!(ids(&e), ["P", "T"]);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.modified());
}

// ------------------------------------------------ spec `stacking-order` changed by `frames`

/// The free elements form one stack above every unFIX element › A frame stays behind every unFIX
/// element.
#[test]
fn a_frame_stays_behind_every_unfix_element() {
    let mut e = with_assets(vec![]);
    create(&mut e, "baseStronglyAligned", 500.0, 300.0);
    create(&mut e, "crewBar", 500.0, 300.0);
    create(&mut e, "frame", 500.0, 300.0);
    create(&mut e, "frame", 3000.0, 300.0);
    let kinds = kinds(&e);
    assert_eq!(&kinds[..2], ["frame", "frame"], "{kinds:?}");
}

/// The free elements form one stack above every unFIX element › The stacking commands leave a frame
/// in place.
#[test]
fn the_stacking_commands_leave_a_frame_in_place() {
    let frame = shape("F", "frame", None, (0.0, 0.0, 1280.0, 720.0));
    let p = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let mut e = editor(vec![frame, p]);
    key(&mut e, "a", accel());
    for command in [
        StackCommand::BringToFront,
        StackCommand::BringForward,
        StackCommand::SendBackward,
        StackCommand::SendToBack,
    ] {
        arrange(&mut e, command);
        assert_eq!(ids(&e)[0], "F", "{command:?}");
    }
}

/// The free elements form one stack above every unFIX element › A file listing a frame after a
/// Base draws it behind (design D9).
#[test]
fn a_file_listing_a_frame_after_a_base_draws_it_behind() {
    let base = shape("B", "base", None, (100.0, 100.0, 200.0, 200.0));
    let frame = shape("F", "frame", None, (0.0, 0.0, 1280.0, 720.0));
    let p = shape("P", "postIt", None, (400.0, 400.0, 100.0, 100.0));
    let mut e = Editor::new();
    e.open(
        board_core::Document {
            shapes: vec![base, p, frame],
            ..board_core::Document::default()
        },
        Default::default(),
    );
    assert_eq!(ids(&e), vec!["F", "B", "P"]);
}

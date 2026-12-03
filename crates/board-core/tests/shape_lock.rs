//! `shape-lock`, `board-interaction`, `undo-redo`: the lock of an element. Black-box tests on the
//! public surface of the editor.

mod common;

use board_core::{Editor, Input};
use common::*;

/// Sends the lock command: `None` toggles, as the shortcut and the menu item do.
fn lock(e: &mut Editor, locked: Option<bool>) -> board_core::Delta {
    e.handle(Input::SetLocked { locked, t: 0.0 })
}

fn is_locked(e: &Editor, id: &str) -> bool {
    get(e, id).locked
}

/// A Post-it `P` at (0, 0) and a free text `T` at (400, 0), nothing locked.
fn note_and_text() -> Editor {
    let mut e = editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (400.0, 0.0, 200.0, 20.8)),
    ]);
    guides_off(&mut e);
    e
}

// ------------------------------------------------------------------ the lock command

/// The selection is locked and unlocked with one command › The shortcut locks the selected Post-it
#[test]
fn locked_and_unlocked_the_shortcut_locks_the_selected_post_it() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    assert_eq!(sel(&e), ["P"]);
    lock(&mut e, None);
    assert!(is_locked(&e, "P"), "the Post-it is locked");
    assert!(!is_locked(&e, "T"));
    assert_eq!(
        sel(&e),
        ["P"],
        "the Post-it is still the only selected element"
    );
    assert_eq!(e.undo_count(), 1, "one step");
}

/// The selection is locked and unlocked with one command › The shortcut unlocks a locked selection
#[test]
fn locked_and_unlocked_the_shortcut_unlocks_a_locked_selection() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    lock(&mut e, None);
    assert!(is_locked(&e, "P"));
    lock(&mut e, None);
    assert!(!is_locked(&e, "P"), "the Post-it is unlocked");
    assert_eq!(e.undo_count(), 2);
}

/// The selection is locked and unlocked with one command › A mixed selection is locked whole
#[test]
fn locked_and_unlocked_a_mixed_selection_is_locked_whole() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    lock(&mut e, Some(true));
    assert!(is_locked(&e, "P"));
    shift_click(&mut e, 450.0, 10.0);
    assert_eq!(sel(&e), ["P", "T"]);
    lock(&mut e, None);
    assert!(is_locked(&e, "P") && is_locked(&e, "T"), "both are locked");
    assert_eq!(sel(&e), ["P", "T"]);
}

/// The selection is locked and unlocked with one command › The shortcut does nothing with no selection
#[test]
fn locked_and_unlocked_the_shortcut_does_nothing_with_no_selection() {
    let mut e = note_and_text();
    let before = e.undo_count();
    lock(&mut e, None);
    assert!(
        !is_locked(&e, "P") && !is_locked(&e, "T"),
        "no element is locked"
    );
    assert_eq!(e.undo_count(), before, "no new step");
}

// ------------------------------------------------------------------ no change to a locked element

/// The shape `s`, locked.
fn locked(mut s: board_core::Shape) -> board_core::Shape {
    s.locked = true;
    s
}

/// A drag of the selection's shapes or of a Base, guides off so that nothing snaps.
fn free_editor(shapes: Vec<board_core::Shape>) -> Editor {
    let mut e = editor(shapes);
    guides_off(&mut e);
    e
}

/// A locked element is selected but not changed › A drag on a locked Post-it moves nothing
#[test]
fn not_changed_a_drag_on_a_locked_post_it_moves_nothing() {
    let mut e = free_editor(vec![locked(shape(
        "P",
        "postIt",
        None,
        (0.0, 0.0, 200.0, 200.0),
    ))]);
    let steps = e.undo_count();
    drag(&mut e, (100.0, 100.0), (200.0, 100.0));
    assert_eq!(sel(&e), ["P"], "the Post-it is selected");
    assert_eq!(pos(&e, "P"), (0.0, 0.0), "the Post-it is at its place");
    assert_eq!(e.undo_count(), steps, "no new step");
}

/// A locked element is selected but not changed › A drag of a mixed selection moves the unlocked elements only
#[test]
fn not_changed_a_drag_of_a_mixed_selection_moves_the_unlocked_elements_only() {
    let mut e = free_editor(vec![
        locked(shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))),
        shape("Q", "postIt", None, (400.0, 0.0, 200.0, 200.0)),
    ]);
    click(&mut e, 100.0, 100.0);
    shift_click(&mut e, 500.0, 100.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    drag(&mut e, (500.0, 100.0), (600.0, 100.0));
    assert_eq!(
        pos(&e, "Q"),
        (500.0, 0.0),
        "the unlocked Post-it moved by 100"
    );
    assert_eq!(
        pos(&e, "P"),
        (0.0, 0.0),
        "the locked Post-it is at its place"
    );
    assert_eq!(sel(&e), ["P", "Q"], "both are still selected");
}

/// A locked element is selected but not changed › A locked member stays when its Base moves
#[test]
fn not_changed_a_locked_member_stays_when_its_base_moves() {
    let mut e = free_editor(vec![
        shape("B", "base", None, (0.0, 0.0, 600.0, 500.0)),
        locked(shape(
            "C",
            "crewGovernance",
            Some("B"),
            (100.0, 100.0, 200.0, 44.0),
        )),
    ]);
    drag(&mut e, (500.0, 400.0), (600.0, 400.0));
    assert_eq!(pos(&e, "B"), (100.0, 0.0), "the Base moved by 100");
    assert_eq!(pos(&e, "C"), (100.0, 100.0), "the Crew is at its place");
}

/// A locked element is selected but not changed › The arrow keys leave a locked element
#[test]
fn not_changed_the_arrow_keys_leave_a_locked_element() {
    let mut e = free_editor(vec![locked(shape(
        "P",
        "postIt",
        None,
        (0.0, 0.0, 200.0, 200.0),
    ))]);
    click(&mut e, 100.0, 100.0);
    let steps = e.undo_count();
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "P"), (0.0, 0.0), "the Post-it is at its place");
    assert_eq!(e.undo_count(), steps, "no new step");
}

/// A click at `t`: a press and a release 10 ms later.
fn click_at(e: &mut Editor, x: f64, y: f64, t: f64) {
    for (input, at) in [(true, t), (false, t + 10.0)] {
        let (x, y, button, mods, t) = (x, y, 0, mods(), at);
        e.handle(if input {
            Input::PointerDown {
                x,
                y,
                button,
                mods,
                t,
            }
        } else {
            Input::PointerUp {
                x,
                y,
                button,
                mods,
                t,
            }
        });
    }
}

/// The shape open for editing, read from the delta of an input the core never acts on.
fn editing(e: &mut Editor) -> Option<String> {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .editing
    .map(|id| id.0)
}

/// A locked element is selected but not changed › A locked shape has no handle
#[test]
fn not_changed_a_locked_shape_has_no_handle() {
    let mut e = free_editor(vec![locked(shape(
        "C",
        "crewCapability",
        None,
        (100.0, 100.0, 136.0, 128.0),
    ))]);
    click(&mut e, 160.0, 160.0);
    assert_eq!(sel(&e), ["C"]);
    let d = e.full_delta();
    assert!(!d.handles, "no resize handle");
    assert!(d.rotate.is_none(), "no rotation handle");
    drag(&mut e, (236.0, 228.0), (336.0, 328.0));
    let c = get(&e, "C");
    assert_eq!(
        (c.x, c.y, c.w, c.h),
        (100.0, 100.0, 136.0, 128.0),
        "nothing resized or moved"
    );
}

/// A locked element is selected but not changed › A double press opens no text of a locked Post-it
#[test]
fn not_changed_a_double_press_opens_no_text_of_a_locked_post_it() {
    let mut note = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    note.text = Some("Plan".to_owned());
    let mut e = free_editor(vec![locked(note)]);
    click_at(&mut e, 200.0, 200.0, 1000.0);
    click_at(&mut e, 200.0, 200.0, 1200.0);
    assert_eq!(editing(&mut e), None, "the double press opens nothing");
    key(&mut e, "x", mods());
    assert_eq!(editing(&mut e), None, "typing opens nothing");
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e), None, "Enter opens nothing");
    e.handle(Input::EditSelection { t: 0.0 });
    assert_eq!(editing(&mut e), None, "the edit command opens nothing");
    assert_eq!(get(&e, "P").text.as_deref(), Some("Plan"));
}

/// A locked element is selected but not changed › Delete leaves a locked element
#[test]
fn not_changed_delete_leaves_a_locked_element() {
    let mut e = free_editor(vec![
        locked(shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))),
        shape("T", "text", None, (400.0, 0.0, 200.0, 20.8)),
    ]);
    click(&mut e, 100.0, 100.0);
    shift_click(&mut e, 450.0, 10.0);
    assert_eq!(sel(&e), ["P", "T"]);
    key(&mut e, "Delete", mods());
    assert_eq!(
        ids(&e),
        ["P"],
        "the free text is deleted, the Post-it stays"
    );
    assert_eq!(sel(&e), ["P"], "the locked Post-it is still selected");
}

/// A locked element is selected but not changed › A locked element keeps its place in the paint order
#[test]
fn not_changed_a_locked_element_keeps_its_place_in_the_paint_order() {
    let mut e = free_editor(vec![
        locked(shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))),
        shape("I", "image", None, (100.0, 100.0, 200.0, 200.0)),
    ]);
    click(&mut e, 50.0, 50.0);
    assert_eq!(sel(&e), ["P"]);
    let steps = e.undo_count();
    e.handle(Input::Arrange {
        command: board_core::StackCommand::BringToFront,
        t: 0.0,
    });
    assert_eq!(ids(&e), ["P", "I"], "the Post-it is still before the image");
    assert_eq!(e.undo_count(), steps, "no new step");
}

/// A locked element is selected but not changed › A selection of locked elements gives no step to any command
#[test]
fn sweep_a_selection_of_locked_elements_gives_no_step_to_any_command() {
    use board_core::{ComposeCommand, ConnectorStyleChange, StackCommand, StyleChange};
    let mut frame = shape("F", "frame", None, (1000.0, 0.0, 400.0, 225.0));
    frame.name = Some("Intro".to_owned());
    let mut note = shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0));
    note.text = Some("Plan".to_owned());
    let mut e = free_editor(
        [
            shape("B", "base", None, (0.0, 400.0, 600.0, 500.0)),
            shape("C", "crewCapability", None, (700.0, 400.0, 136.0, 128.0)),
            note,
            connector(
                "K",
                at(300.0, 0.0),
                at(600.0, 200.0),
                board_core::Route::Straight,
            ),
            frame,
        ]
        .into_iter()
        .map(locked)
        .collect(),
    );
    key(&mut e, "a", accel());
    assert_eq!(sel(&e).len(), 5, "the five locked elements are selected");
    let shapes = e.document().shapes.clone();
    let groups = e.document().groups.clone();
    let steps = e.undo_count();
    let changes = ["P", "C", "B", "K", "F"]
        .map(|id| board_core::TextSizeChange {
            id: board_core::ShapeId::new(id),
            size: Some(40.0),
            min_height: 0.0,
        })
        .to_vec();
    let inputs = [
        Input::SetFill {
            fill: Some("#ff0000".to_owned()),
            t: 0.0,
        },
        Input::SetIconFill {
            fill: Some("#ff0000".to_owned()),
            slot: None,
            t: 0.0,
        },
        Input::SetFont {
            font: Some("lora".to_owned()),
            min_height: 0.0,
            t: 0.0,
        },
        Input::SetTextColor {
            color: Some("#ff0000".to_owned()),
            slot: None,
            t: 0.0,
        },
        Input::SetTextSize { changes, t: 0.0 },
        Input::SetVerticalAlign {
            value: board_model::VerticalAlign::Bottom,
            t: 0.0,
        },
        Input::SetShapeStyle {
            change: StyleChange::Stroke(Some("#ff0000".to_owned())),
            preview: false,
            slot: None,
            t: 0.0,
        },
        Input::SetConnectorStyle {
            change: ConnectorStyleChange::Stroke(Some("#ff0000".to_owned())),
            slot: None,
            t: 0.0,
        },
        Input::Compose {
            command: ComposeCommand::AlignLeft,
            text_mins: Vec::new(),
            t: 0.0,
        },
        Input::Compose {
            command: ComposeCommand::SameWidth,
            text_mins: Vec::new(),
            t: 0.0,
        },
        Input::GroupUnits { t: 0.0 },
        Input::UngroupUnits { t: 0.0 },
        Input::Arrange {
            command: StackCommand::BringToFront,
            t: 0.0,
        },
        Input::Arrange {
            command: StackCommand::SendToBack,
            t: 0.0,
        },
        Input::DeleteSelection { t: 0.0 },
    ];
    for input in inputs {
        let name = format!("{input:?}");
        e.handle(input);
        assert_eq!(e.document().shapes, shapes, "a record changed after {name}");
        assert_eq!(
            e.document().groups,
            groups,
            "the groups changed after {name}"
        );
        assert_eq!(e.undo_count(), steps, "a step was recorded after {name}");
    }
    key(&mut e, "Delete", mods());
    assert_eq!(e.document().shapes, shapes, "a record changed after Delete");
    assert_eq!(e.undo_count(), steps, "a step was recorded after Delete");
}

// ------------------------------------------------------------------ copies

/// Copies of a locked element are unlocked › A duplicate of a locked Post-it is unlocked
#[test]
fn copies_a_duplicate_of_a_locked_post_it_is_unlocked() {
    let mut e = free_editor(vec![locked(shape(
        "P",
        "postIt",
        None,
        (0.0, 0.0, 200.0, 200.0),
    ))]);
    click(&mut e, 100.0, 100.0);
    key(&mut e, "d", accel());
    let copy = sel(&e);
    assert_eq!(copy.len(), 1, "the copy is selected");
    assert_ne!(copy[0], "P");
    assert!(!is_locked(&e, &copy[0]), "the copy is unlocked");
    assert!(is_locked(&e, "P"), "the original is locked");
    assert_eq!(pos(&e, "P"), (0.0, 0.0), "the original is at its place");
}

/// Copies of a locked element are unlocked › A cut leaves the locked element in place
#[test]
fn copies_a_cut_leaves_the_locked_element_in_place() {
    let mut e = free_editor(vec![
        locked(shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0))),
        shape("Q", "postIt", None, (400.0, 0.0, 200.0, 200.0)),
    ]);
    click(&mut e, 100.0, 100.0);
    shift_click(&mut e, 500.0, 100.0);
    let fragment = e.copy_fragment().expect("a fragment");
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(ids(&e), ["P"], "the locked Post-it stays");
    e.handle(Input::Paste {
        fragment,
        x: 300.0,
        y: 600.0,
        t: 0.0,
    });
    assert_eq!(
        pos(&e, "P"),
        (0.0, 0.0),
        "the locked Post-it is at its place"
    );
    let pasted = sel(&e);
    assert_eq!(pasted.len(), 2, "the copies of both are pasted");
    for id in &pasted {
        assert!(!is_locked(&e, id), "the pasted {id} is unlocked");
    }
}

// ------------------------------------------------------------------ undo and redo

/// Locking and unlocking are undo steps › Undo unlocks and redo locks again
#[test]
fn undo_unlocks_and_redo_locks_again() {
    let mut e = note_and_text();
    click(&mut e, 100.0, 100.0);
    lock(&mut e, None);
    assert!(is_locked(&e, "P"));
    undo(&mut e);
    assert!(!is_locked(&e, "P"), "undo unlocks");
    assert_eq!(sel(&e), ["P"]);
    redo(&mut e);
    assert!(is_locked(&e, "P"), "redo locks again");
    undo(&mut e);
    drag(&mut e, (100.0, 100.0), (200.0, 100.0));
    assert_eq!(
        pos(&e, "P"),
        (100.0, 0.0),
        "the unlocked Post-it can be dragged"
    );
}

/// Locking and unlocking are undo steps › Locking a selection of three elements is one step
#[test]
fn undo_locking_a_selection_of_three_elements_is_one_step() {
    let mut e = free_editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (400.0, 0.0, 200.0, 20.8)),
        shape("B", "base", None, (0.0, 400.0, 600.0, 500.0)),
    ]);
    key(&mut e, "a", accel());
    lock(&mut e, None);
    assert!(["P", "T", "B"].iter().all(|id| is_locked(&e, id)));
    assert_eq!(e.undo_count(), 1, "one step");
    undo(&mut e);
    assert!(
        ["P", "T", "B"].iter().all(|id| !is_locked(&e, id)),
        "none of the three is locked"
    );
}

/// Locking and unlocking are undo steps › Undo goes back past a lock
#[test]
fn undo_goes_back_past_a_lock() {
    let mut e = note_and_text();
    drag(&mut e, (100.0, 100.0), (200.0, 100.0));
    assert_eq!(pos(&e, "P"), (100.0, 0.0));
    lock(&mut e, None);
    assert!(is_locked(&e, "P"));
    undo(&mut e);
    undo(&mut e);
    assert!(!is_locked(&e, "P"), "the Post-it is unlocked");
    assert_eq!(
        pos(&e, "P"),
        (0.0, 0.0),
        "back at its place from before the drag"
    );
}

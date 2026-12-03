//! Change `shape-patches`: the patch of a recorded step, its versioned wire format, the remote
//! apply, a remote change during a gesture, and the round trip of the parity sessions (spec
//! `board-core`, `undo-redo`, `pages`). Black-box tests on the editor.

mod common;

use board_core::{Delta, Editor, Input, Patch, PatchOp};
use board_model::{
    DocumentColor, DocumentState, Group, GroupId, PATCH_VERSION, Page, Settings, ShapeId,
};
use common::patches::*;
use common::*;

/// The JSON text of a patch, read back.
fn round_trip(patch: &Patch) -> (String, Patch) {
    let json = serde_json::to_string(patch).expect("a patch is written");
    let back: Patch = serde_json::from_str(&json).expect("a patch is read back");
    (json, back)
}

/// A patch written and read back, one operation of each variant.
fn every_variant() -> Patch {
    let page = page_id("page-1");
    let mut post_it = shape("postIt-ab-3", "postIt", None, (10.0, 20.0, 200.0, 200.0));
    post_it.text = Some("Plan".to_owned());
    Patch {
        v: PATCH_VERSION,
        author: Some("ab".to_owned()),
        base: 12,
        ops: vec![
            PatchOp::Put {
                page: page.clone(),
                shape: post_it.clone(),
                index: Some(2),
            },
            PatchOp::Put {
                page: page.clone(),
                shape: post_it,
                index: None,
            },
            PatchOp::Delete {
                page: page.clone(),
                id: ShapeId::new("postIt-ab-1"),
            },
            PatchOp::Order {
                page: page.clone(),
                id: ShapeId::new("base-ab-0"),
                index: 0,
            },
            PatchOp::Group {
                page: page.clone(),
                group: Group {
                    id: GroupId::new("group-ab-4"),
                    parent: None,
                },
            },
            PatchOp::Ungroup {
                page: page.clone(),
                id: GroupId::new("group-ab-2"),
            },
            PatchOp::PageCreate {
                page: Page {
                    id: page_id("page-ab-5"),
                    name: "Ideas".to_owned(),
                    shapes: vec![shape("base-ab-6", "base", None, (0.0, 0.0, 416.0, 400.0))],
                    groups: Vec::new(),
                    background: None,
                    background_ref: None,
                },
                index: 1,
            },
            PatchOp::PageDelete {
                id: page_id("page-ab-5"),
            },
            PatchOp::PageRename {
                id: page.clone(),
                name: "Board".to_owned(),
            },
            PatchOp::PageMove {
                id: page.clone(),
                index: 1,
            },
            PatchOp::PageBackground {
                id: page,
                color: Some("#ffffff".to_owned()),
                slot: None,
            },
            PatchOp::Slides {
                ids: vec![ShapeId::new("frame-ab-7")],
            },
            PatchOp::DocumentColors {
                colors: vec![DocumentColor {
                    slot: 1,
                    hex: "#123456".to_owned(),
                    name: Some("Brand".to_owned()),
                }],
            },
            PatchOp::Settings {
                settings: Settings {
                    grid: true,
                    ..Settings::default()
                },
            },
            PatchOp::Properties {
                properties: DocumentState {
                    title: Some("Retail".to_owned()),
                    author: None,
                    description: None,
                    language: Some("fr".to_owned()),
                },
            },
        ],
    }
}

/// A patch has a versioned wire format › A patch written and read back is the same patch
#[test]
fn versioned_wire_format_a_patch_written_and_read_back_is_the_same_patch() {
    let patch = every_variant();
    let (json, back) = round_trip(&patch);
    assert_eq!(back, patch);
    assert!(json.starts_with(r#"{"v":1,"#), "{json}");
    for tag in [
        "put",
        "delete",
        "order",
        "group",
        "ungroup",
        "pageCreate",
        "pageDelete",
        "pageRename",
        "pageMove",
        "pageBackground",
        "slides",
        "documentColors",
        "settings",
        "properties",
    ] {
        assert!(json.contains(&format!(r#""op":"{tag}""#)), "{tag}: {json}");
    }

    // The patches of a session: a Post-it created, two shapes grouped, a page created and the
    // document colours set, each written and read back.
    let mut e = editor(vec![shape(
        "A",
        "postIt",
        None,
        (100.0, 100.0, 100.0, 100.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    arm(&mut e, "postIt");
    down(&mut e, 600.0, 150.0);
    let created = e.handle(Input::PointerUp {
        x: 600.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let mut patches = vec![patch_of(&created, "create")];
    // The new Post-it opens for editing: closing it with no text records nothing.
    e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    click(&mut e, 150.0, 150.0);
    shift_click(&mut e, 600.0, 150.0);
    assert_eq!(sel(&e).len(), 2);
    let grouped = e.handle(Input::GroupUnits { t: 0.0 });
    patches.push(patch_of(&grouped, "group"));
    patches.push(patch_of(&create_page(&mut e, Some("Ideas")), "page"));
    let colors = e.handle(Input::SetDocumentColors {
        colors: vec![DocumentColor {
            slot: 1,
            hex: "#123456".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    patches.push(patch_of(&colors, "colors"));
    for patch in patches {
        assert!(!patch.ops.is_empty(), "{patch:?}");
        let (json, back) = round_trip(&patch);
        assert_eq!(back, patch);
        assert!(json.starts_with(r#"{"v":1,"#), "{json}");
    }
}

// ------------------------------------------------------------------ the patch of a step

/// Every delta of a press, a move in 20 steps and a release; Escape before the release when
/// `cancel`.
fn drag_deltas(e: &mut Editor, from: (f64, f64), to: (f64, f64), cancel: bool) -> Vec<Delta> {
    let mut deltas = vec![e.handle(Input::PointerDown {
        x: from.0,
        y: from.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    })];
    for i in 1..=20 {
        let k = f64::from(i) / 20.0;
        deltas.push(e.handle(Input::PointerMove {
            x: from.0 + (to.0 - from.0) * k,
            y: from.1 + (to.1 - from.1) * k,
            mods: mods(),
            t: 0.0,
        }));
    }
    if cancel {
        deltas.push(e.handle(Input::KeyDown {
            key: "Escape".to_owned(),
            mods: mods(),
            t: 0.0,
        }));
    }
    deltas.push(e.handle(Input::PointerUp {
        x: to.0,
        y: to.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    }));
    deltas
}

/// The ids and places of the `put` operations of a patch.
fn puts(patch: &Patch) -> Vec<(String, Option<usize>)> {
    patch
        .ops
        .iter()
        .filter_map(|op| match op {
            PatchOp::Put { shape, index, .. } => Some((shape.id.0.clone(), *index)),
            _ => None,
        })
        .collect()
}

/// A recorded step gives a patch › A drag gives one patch with the shape after
#[test]
fn recorded_step_a_drag_gives_one_patch_with_the_shape_after() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    let mut deltas = drag_deltas(&mut e, (200.0, 200.0), (400.0, 200.0), false);
    let release = deltas.pop().expect("the release");
    for (i, d) in deltas.iter().enumerate() {
        assert!(
            d.patch.is_none(),
            "input {i} before the release: {:?}",
            d.patch
        );
    }
    let patch = patch_of(&release, "release");
    assert_eq!(patch.author.as_deref(), Some("ab"));
    assert_eq!(patch.base, 0);
    assert_eq!(patch.ops.len(), 1, "{patch:?}");
    match &patch.ops[0] {
        PatchOp::Put { page, shape, .. } => {
            assert_eq!(page.0, current(&e));
            assert_eq!(shape.id.0, "P");
            assert_eq!((shape.x, shape.y), (300.0, 100.0));
        }
        op => panic!("expected a put, got {op:?}"),
    }
}

/// A recorded step gives a patch › A canceled drag gives no patch
#[test]
fn recorded_step_a_canceled_drag_gives_no_patch() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    for (i, d) in drag_deltas(&mut e, (200.0, 200.0), (400.0, 200.0), true)
        .iter()
        .enumerate()
    {
        assert!(d.patch.is_none(), "input {i}: {:?}", d.patch);
    }
    assert_eq!(pos(&e, "P"), (100.0, 100.0));
}

/// A recorded step gives a patch › A created shape carries its place in the paint order
#[test]
fn recorded_step_a_created_shape_carries_its_place_in_the_paint_order() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    arm(&mut e, "postIt");
    down(&mut e, 900.0, 600.0);
    let release = e.handle(Input::PointerUp {
        x: 900.0,
        y: 600.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let patch = patch_of(&release, "creation");
    assert_eq!(ids(&e).len(), 3);
    let new = ids(&e)[2].clone();
    assert_eq!(puts(&patch), vec![(new, Some(2))], "{patch:?}");
    assert_eq!(patch.ops.len(), 1, "{patch:?}");
}

/// A recorded step gives a patch › Moving a Base gives the Base and its members
#[test]
fn recorded_step_moving_a_base_gives_the_base_and_its_members() {
    let mut e = editor(vec![
        shape("B", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("C", "crewBar", Some("B"), (150.0, 300.0, 300.0, 44.0)),
        shape("Q", "postIt", None, (900.0, 100.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    let deltas = drag_deltas(&mut e, (308.0, 200.0), (408.0, 300.0), false);
    let patch = patch_of(deltas.last().expect("the release"), "release");
    let mut ids: Vec<String> = puts(&patch).into_iter().map(|(id, _)| id).collect();
    ids.sort();
    assert_eq!(ids, ["B", "C"], "{patch:?}");
    assert_eq!(patch.ops.len(), 2, "nothing else: {patch:?}");
    for op in &patch.ops {
        if let PatchOp::Put { shape, .. } = op {
            let (x, y) = if shape.id.0 == "B" {
                (200.0, 200.0)
            } else {
                (250.0, 400.0)
            };
            assert_eq!((shape.x, shape.y), (x, y), "{}", shape.id.0);
        }
    }
}

/// A recorded step gives a patch › A setting gives a patch and no step
#[test]
fn recorded_step_a_setting_gives_a_patch_and_no_step() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    seed(&mut e, "ab");
    let delta = e.handle(Input::SetGrid {
        enabled: true,
        t: 0.0,
    });
    let patch = patch_of(&delta, "grid");
    assert_eq!(patch.ops.len(), 1, "{patch:?}");
    match &patch.ops[0] {
        PatchOp::Settings { settings } => {
            assert!(settings.grid);
            assert_eq!(settings, &e.document().settings);
        }
        op => panic!("expected the settings, got {op:?}"),
    }
    assert!(!delta.can_undo);
    assert!(!e.can_undo());
}

/// A recorded step gives a patch › Switching the page gives no patch
#[test]
fn recorded_step_switching_the_page_gives_no_patch() {
    let mut e = two_pages();
    seed(&mut e, "ab");
    let delta = switch(&mut e, "page-5");
    assert_eq!(current(&e), "page-5");
    assert!(delta.patch.is_none(), "{:?}", delta.patch);
}

// ------------------------------------------------------------------ the remote apply

fn changed_ids(d: &Delta) -> Vec<String> {
    d.changed.iter().map(|s| s.id.0.clone()).collect()
}

/// A remote patch applies without history › A remote change of a parked page is drawn when the page is entered
#[test]
fn remote_patch_a_remote_change_of_a_parked_page_is_drawn_when_the_page_is_entered() {
    let mut e = two_pages();
    settle(&mut e);
    let note = shape("postIt-cd-0", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    let delta = remote(&mut e, vec![put("page-5", note.clone())], 1);
    assert_eq!(current(&e), "page-0");
    assert!(changed_ids(&delta).is_empty(), "{:?}", changed_ids(&delta));
    assert_eq!(ids(&e), ["A"]);
    assert!(delta.patch.is_none());
    assert!(!e.can_undo());
    let entered = switch(&mut e, "page-5");
    assert_eq!(ids(&e), ["C", "postIt-cd-0"]);
    assert!(changed_ids(&entered).contains(&"postIt-cd-0".to_owned()));
    assert_eq!(get(&e, "postIt-cd-0"), &note);
}

/// A remote patch applies without history › A remote patch applies no rule
#[test]
fn remote_patch_a_remote_patch_applies_no_rule() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("B", "base", None, (900.0, 100.0, 416.0, 400.0)),
    ]);
    assert!(e.document().settings.non_overlap);
    let over = shape("B", "base", None, (200.0, 200.0, 416.0, 400.0));
    let delta = remote(&mut e, vec![put("page-0", over.clone())], 1);
    assert_eq!(get(&e, "B"), &over);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(changed_ids(&delta).contains(&"B".to_owned()));
    assert!(!e.can_undo());
}

/// A remote patch applies without history › A remote delete leaves the selection
#[test]
fn remote_patch_a_remote_delete_leaves_the_selection() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
    ]);
    click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    let delta = remote(
        &mut e,
        vec![PatchOp::Delete {
            page: page_id("page-0"),
            id: ShapeId::new("P"),
        }],
        1,
    );
    assert_eq!(ids(&e), ["Q"]);
    assert_eq!(sel(&e), ["Q"]);
    assert_eq!(delta.removed, [ShapeId::new("P")]);
    assert!(!e.can_undo());
}

/// A remote patch applies without history › The next own patch carries the base version
#[test]
fn remote_patch_the_next_own_patch_carries_the_base_version() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    let note = shape("postIt-cd-0", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    remote(&mut e, vec![put("page-0", note)], 7);
    assert_eq!(ids(&e), ["postIt-cd-0"]);
    arm(&mut e, "postIt");
    down(&mut e, 900.0, 600.0);
    let created = e.handle(Input::PointerUp {
        x: 900.0,
        y: 600.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(patch_of(&created, "creation").base, 7);
}

/// A patch has a versioned wire format › A patch of another version is ignored
#[test]
fn remote_patch_a_patch_of_another_version_is_ignored() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    settle(&mut e);
    let before = e.document().clone();
    let note = shape("postIt-cd-0", "postIt", None, (600.0, 100.0, 200.0, 200.0));
    let delta = remote_v(&mut e, 2, vec![put("page-0", note.clone())], 1);
    assert_eq!(e.document(), &before);
    assert!(delta.patch.is_none());
    assert!(changed_ids(&delta).is_empty());
    // The control: the same put at version 1 applies.
    remote(&mut e, vec![put("page-0", note)], 1);
    assert_eq!(ids(&e), ["P", "postIt-cd-0"]);
}

// ------------------------------------------------------------------ a remote change during a gesture

/// A remote change of a shape under a gesture waits for its end › My drag is the last writer
#[test]
fn under_a_gesture_my_drag_is_the_last_writer() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    press_and_move(&mut e, (200.0, 200.0), (300.0, 200.0));
    assert_eq!(pos(&e, "P"), (200.0, 100.0));
    let elsewhere = moved(&e, "P", 900.0, 700.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    assert_eq!(pos(&e, "P"), (200.0, 100.0), "the remote move waits");
    mv(&mut e, 400.0, 200.0);
    let release = e.handle(Input::PointerUp {
        x: 400.0,
        y: 200.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(pos(&e, "P"), (300.0, 100.0));
    let patch = patch_of(&release, "release");
    match patch.ops.as_slice() {
        [PatchOp::Put { shape, .. }] => assert_eq!((shape.x, shape.y), (300.0, 100.0)),
        ops => panic!("expected one put, got {ops:?}"),
    }
}

/// A remote change of a shape under a gesture waits for its end › A remote change wins at the end of a canceled drag
#[test]
fn under_a_gesture_a_remote_change_wins_at_the_end_of_a_canceled_drag() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    guides_off(&mut e);
    press_and_move(&mut e, (200.0, 200.0), (300.0, 200.0));
    let elsewhere = moved(&e, "P", 900.0, 700.0);
    remote(&mut e, vec![put("page-0", elsewhere)], 1);
    assert_eq!(pos(&e, "P"), (200.0, 100.0), "the remote move waits");
    let escape = e.handle(Input::KeyDown {
        key: "Escape".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(pos(&e, "P"), (900.0, 700.0));
    assert!(escape.patch.is_none());
    up(&mut e, 300.0, 200.0);
    assert_eq!(pos(&e, "P"), (900.0, 700.0));
    assert!(!e.can_undo());
}

/// A remote change of a shape under a gesture waits for its end › A remote change of another shape applies during my drag
#[test]
fn under_a_gesture_a_remote_change_of_another_shape_applies_during_my_drag() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (100.0, 600.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    press_and_move(&mut e, (200.0, 200.0), (300.0, 200.0));
    let elsewhere = moved(&e, "Q", 900.0, 700.0);
    let delta = remote(&mut e, vec![put("page-0", elsewhere.clone())], 1);
    assert_eq!(pos(&e, "Q"), (900.0, 700.0));
    assert!(delta.changed.contains(&elsewhere), "{:?}", delta.changed);
    assert_eq!(pos(&e, "P"), (200.0, 100.0));
}

/// A remote change of a shape under a gesture waits for its end › A remote change of the text being edited waits for the end of the edit
#[test]
fn under_a_gesture_a_remote_change_of_the_text_being_edited_waits_for_the_end_of_the_edit() {
    let mut note = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    note.text = Some("Plan".to_owned());
    let mut e = editor(vec![note]);
    click(&mut e, 200.0, 200.0);
    let open = e.handle(Input::EditSelection { t: 0.0 });
    assert_eq!(open.editing, Some(ShapeId::new("P")));
    let mut red = get(&e, "P").clone();
    red.fill = Some("#ff0000".to_owned());
    remote(&mut e, vec![put("page-0", red.clone())], 1);
    assert_eq!(get(&e, "P").fill, None, "the remote fill waits");
    let text = get(&e, "P").text.clone().unwrap_or_default();
    let closed = e.handle(Input::CommitText {
        text,
        min_height: 0.0,
        t: 0.0,
    });
    assert_eq!(closed.editing, None);
    assert_eq!(get(&e, "P").fill.as_deref(), Some("#ff0000"));
    assert!(!e.can_undo());
}

// ------------------------------------------------------------------ undo and redo

/// Undo and redo give a patch › Undo of a creation gives a delete
#[test]
fn undo_patch_undo_of_a_creation_gives_a_delete() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    let id = create_note(&mut e, 400.0, 400.0);
    let patch = patch_of(&undo(&mut e), "undo");
    assert_eq!(
        patch.ops,
        vec![PatchOp::Delete {
            page: page_id("page-0"),
            id: ShapeId::new(&id),
        }]
    );
}

/// Undo and redo give a patch › Redo of a creation puts the shape back at its place
#[test]
fn undo_patch_redo_of_a_creation_puts_the_shape_back_at_its_place() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
    ]);
    seed(&mut e, "ab");
    let id = create_note(&mut e, 300.0, 200.0);
    undo(&mut e);
    let patch = patch_of(&redo(&mut e), "redo");
    assert_eq!(puts(&patch), vec![(id, Some(2))], "{patch:?}");
    assert_eq!(patch.ops.len(), 1);
}

/// Undo and redo give a patch › Undo of a step of another page names that page
#[test]
fn undo_patch_undo_of_a_step_of_another_page_names_that_page() {
    let mut e = two_pages();
    guides_off(&mut e);
    drag(&mut e, (250.0, 150.0), (350.0, 250.0));
    assert_eq!(pos(&e, "A"), (200.0, 200.0));
    switch(&mut e, "page-5");
    let patch = patch_of(&undo(&mut e), "undo");
    match patch.ops.as_slice() {
        [PatchOp::Put { page, shape, .. }] => {
            assert_eq!(page.0, "page-0");
            assert_eq!(shape.id.0, "A");
            assert_eq!((shape.x, shape.y), (100.0, 100.0));
        }
        ops => panic!("expected one put of A, got {ops:?}"),
    }
}

/// Undo and redo give a patch › Undo of a change of a shape another participant deleted gives no put
#[test]
fn undo_patch_undo_of_a_change_of_a_shape_another_participant_deleted_gives_no_put() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (100.0, 600.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    drag(&mut e, (200.0, 200.0), (400.0, 200.0));
    click(&mut e, 200.0, 700.0);
    remote(
        &mut e,
        vec![PatchOp::Delete {
            page: page_id("page-0"),
            id: ShapeId::new("P"),
        }],
        1,
    );
    let undone = undo(&mut e);
    assert_eq!(ids(&e), ["Q"]);
    let names_p = |op: &PatchOp| match op {
        PatchOp::Put { shape, .. } => shape.id.0 == "P",
        PatchOp::Delete { id, .. } | PatchOp::Order { id, .. } => id.0 == "P",
        _ => false,
    };
    assert!(
        undone
            .patch
            .iter()
            .flat_map(|p| &p.ops)
            .all(|op| !names_p(op)),
        "{:?}",
        undone.patch
    );
}

/// A remote patch is never an undo step › A remote patch keeps the redo stack
#[test]
fn undo_patch_a_remote_patch_keeps_the_redo_stack() {
    let mut e = editor(vec![]);
    seed(&mut e, "ab");
    let id = create_note(&mut e, 400.0, 400.0);
    undo(&mut e);
    assert!(e.can_redo());
    let other = shape("postIt-cd-0", "postIt", None, (900.0, 100.0, 200.0, 200.0));
    remote(&mut e, vec![put("page-0", other)], 1);
    assert!(e.can_redo());
    redo(&mut e);
    let mut all = ids(&e);
    all.sort();
    let mut want = vec![id, "postIt-cd-0".to_owned()];
    want.sort();
    assert_eq!(all, want);
}

// ------------------------------------------------------------------ page operations

/// Page operations travel as patch operations › A duplicated page is one operation with its content
#[test]
fn page_operations_a_duplicated_page_is_one_operation_with_its_content() {
    let group = GroupId::new("G");
    let mut p = shape("P", "postIt", None, (900.0, 100.0, 200.0, 200.0));
    p.group = Some(group.clone());
    let mut q = shape("Q", "postIt", None, (1200.0, 100.0, 200.0, 200.0));
    q.group = Some(group.clone());
    let mut e = Editor::new();
    e.seed(board_core::Document {
        shapes: vec![
            shape("B", "base", None, (100.0, 100.0, 416.0, 400.0)),
            shape("C", "crewBar", Some("B"), (150.0, 300.0, 300.0, 44.0)),
            p,
            q,
        ],
        groups: vec![Group {
            id: group,
            parent: None,
        }],
        settings: Settings::default(),
        next_id: 10,
        ..board_core::Document::default()
    });
    seed(&mut e, "ab");
    let delta = duplicate_page(&mut e, "page-0", None);
    let patch = patch_of(&delta, "duplicate");
    match patch.ops.as_slice() {
        [PatchOp::PageCreate { page, index }] => {
            assert_eq!(*index, 1);
            assert_eq!(page.id.0, page_list(&e)[1]);
            assert_eq!(page.shapes.len(), 4);
            assert_eq!(page.groups.len(), 1);
            for s in &page.shapes {
                assert!(
                    !["B", "C", "P", "Q"].contains(&s.id.0.as_str()),
                    "{}",
                    s.id.0
                );
            }
            let copy = e.document().pages_view()[1].clone();
            assert_eq!(page, &copy);
        }
        ops => panic!("expected one page creation, got {ops:?}"),
    }
}

/// Page operations travel as patch operations › A remote created page does not become current
#[test]
fn page_operations_a_remote_created_page_does_not_become_current() {
    let mut e = editor(vec![shape("B", "base", None, (100.0, 100.0, 416.0, 400.0))]);
    let note = shape("postIt-cd-1", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    let ideas = Page {
        id: page_id("page-cd-0"),
        name: "Ideas".to_owned(),
        shapes: vec![note.clone()],
        groups: Vec::new(),
        background: None,
        background_ref: None,
    };
    remote(
        &mut e,
        vec![PatchOp::PageCreate {
            page: ideas,
            index: 1,
        }],
        1,
    );
    assert_eq!(page_names(&e), ["Page 1", "Ideas"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["B"]);
    let entered = switch(&mut e, "page-cd-0");
    assert_eq!(ids(&e), ["postIt-cd-1"]);
    assert!(entered.changed.contains(&note));
}

/// Page operations travel as patch operations › A remote rename, move and background change the page list
#[test]
fn page_operations_a_remote_rename_move_and_background_change_the_page_list() {
    let mut e = paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 416.0, 400.0))],
        vec![page("page-5", "Two", Vec::new())],
        6,
    );
    rename_page(&mut e, "page-0", "One");
    remote(
        &mut e,
        vec![
            PatchOp::PageRename {
                id: page_id("page-5"),
                name: "Board".to_owned(),
            },
            PatchOp::PageMove {
                id: page_id("page-5"),
                index: 0,
            },
            PatchOp::PageBackground {
                id: page_id("page-5"),
                color: Some("#ffeecc".to_owned()),
                slot: None,
            },
        ],
        1,
    );
    assert_eq!(page_names(&e), ["Board", "One"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    let entered = switch(&mut e, "page-5");
    assert_eq!(entered.page, "page-5");
    let info = entered
        .pages
        .iter()
        .find(|p| p.id == "page-5")
        .expect("the page");
    assert_eq!(info.background.as_deref(), Some("#ffeecc"));
}

/// Page operations travel as patch operations › A remote deletion of the current page shows the previous one
#[test]
fn page_operations_a_remote_deletion_of_the_current_page_shows_the_previous_one() {
    let mut e = three_pages();
    switch(&mut e, "page-5");
    let delta = remote(
        &mut e,
        vec![PatchOp::PageDelete {
            id: page_id("page-5"),
        }],
        1,
    );
    assert_eq!(page_list(&e), ["page-0", "page-6"]);
    assert_eq!(current(&e), "page-0");
    assert_eq!(ids(&e), ["A"]);
    assert_eq!(delta.page, "page-0");
    assert!(delta.reset);
    assert!(!e.can_undo());
}

// ------------------------------------------------------------------ the round trip

/// The content of a document (design D8): its pages in order, with their names, backgrounds,
/// shapes in paint order and groups, the working lists folded into the current page; the slides,
/// the document colours, the settings, the properties and the language. The counter of ids, the
/// current page, the Export choices and the assets are not content.
#[derive(Debug, PartialEq)]
struct Content {
    pages: Vec<Page>,
    slides: Vec<ShapeId>,
    colors: Vec<DocumentColor>,
    settings: Settings,
    properties: board_core::DocumentProperties,
    language: Option<String>,
}

fn content(e: &Editor) -> Content {
    let d = e.document();
    Content {
        pages: d.pages_view(),
        slides: d.presentation.clone(),
        colors: d.document_colors.clone(),
        settings: d.settings.clone(),
        properties: d.properties(),
        language: d.language.clone(),
    }
}

/// The patches of a session rebuild its document › Each parity session rebuilds its document natively
#[test]
fn rebuilds_each_parity_session_rebuilds_its_document_natively() {
    let all = common::fixtures::fixtures();
    assert!(all.len() >= 2, "the parity fixtures, found {}", all.len());
    for f in all {
        let mut a = Editor::new();
        a.seed(f.document.clone());
        let start = content(&a);
        if let Some(camera) = f.camera {
            a.set_camera(camera);
        }
        let mut patches = Vec::new();
        for input in f.log {
            if let Some(patch) = a.handle(input).patch {
                patches.push(patch);
            }
        }
        assert_eq!(
            patches.is_empty(),
            content(&a) == start,
            "{}: a session that changes its content gives patches",
            f.name
        );
        let mut b = Editor::new();
        b.seed(f.document);
        for (seq, patch) in (1..).zip(patches) {
            let applied = b.handle(Input::RemotePatch { patch, seq, t: 0.0 });
            assert!(
                applied.patch.is_none(),
                "{}: a remote patch gives none",
                f.name
            );
        }
        assert_eq!(content(&b), content(&a), "{}: content", f.name);
    }
}

/// The content of a folded document held as data (every page holds its own content), as `content`
/// reads the editor's. Its pages are read as they are: `pages_view` would put the empty working
/// list of the top level in place of the first page's content.
fn folded_content(d: &board_model::Document) -> Content {
    Content {
        pages: d.pages.clone(),
        slides: d.presentation.clone(),
        colors: d.document_colors.clone(),
        settings: d.settings.clone(),
        properties: d.properties(),
        language: d.language.clone(),
    }
}

/// A patch applies to a document without the editor › Each parity session rebuilds its document
/// without the editor
#[test]
fn without_the_editor_each_parity_session_rebuilds_its_document_without_the_editor() {
    let all = common::fixtures::fixtures();
    assert!(all.len() >= 2, "the parity fixtures, found {}", all.len());
    for f in all {
        let mut a = Editor::new();
        a.seed(f.document.clone());
        if let Some(camera) = f.camera {
            a.set_camera(camera);
        }
        let mut patches = Vec::new();
        for input in f.log {
            if let Some(patch) = a.handle(input).patch {
                patches.push(patch);
            }
        }
        let mut held = board_model::patch::fold(f.document);
        for patch in &patches {
            board_model::patch::apply(&mut held, patch);
        }
        assert_eq!(folded_content(&held), content(&a), "{}: content", f.name);
        let unfolded = board_model::patch::unfold(held);
        assert_eq!(unfolded.current_page, 0, "{}: the first page", f.name);
        assert_eq!(
            unfolded.pages_view(),
            content(&a).pages,
            "{}: unfolded",
            f.name
        );
    }
}

/// A patch applies to a document without the editor › An operation on a missing page changes
/// nothing
#[test]
fn without_the_editor_an_operation_on_a_missing_page_changes_nothing() {
    let mut e = Editor::new();
    create(&mut e, "postIt", 0.0, 0.0);
    let id = e.document().shapes[0].id.clone();
    let mut held = board_model::patch::fold(e.document().clone());
    let before = held.clone();
    let patch = Patch {
        v: PATCH_VERSION,
        author: None,
        base: 0,
        ops: vec![PatchOp::Delete {
            page: board_model::PageId::new("missing"),
            id: id.clone(),
        }],
    };
    board_model::patch::apply(&mut held, &patch);
    assert_eq!(held, before);
    // Held as data: the page holds its own shape, nothing is left at the top level.
    assert!(held.shapes.is_empty(), "the folded document holds no working list");
    assert_eq!(held.pages[0].shapes.len(), 1, "the page holds its shape");
}

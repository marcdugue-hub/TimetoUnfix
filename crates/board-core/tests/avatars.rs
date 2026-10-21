//! `avatar-smileys`, core side: the avatar is a kind of the table (no rule names it), its face and
//! role change through inputs that make one history entry each, the toolbar commands share the
//! code of Enter and Delete, and the box of the name the page measured is part of the hit area
//! (design D1, D2, D4, D7, D10). Black-box tests on the public surface, with raw input.

mod common;

use board_core::{Avatar, Camera, Delta, Editor, Input, ShapeId};
use common::*;

const GRIN: &str = "grinning-face";

fn base_world() -> Editor {
    editor(vec![shape("A", "base", None, (100.0, 100.0, 416.0, 400.0))])
}

/// The id of the only avatar of the document.
fn avatar_id(e: &Editor) -> String {
    let found: Vec<String> = e
        .document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "avatar")
        .map(|s| s.id.0.clone())
        .collect();
    assert_eq!(found.len(), 1, "one avatar, found {found:?}");
    found[0].clone()
}

/// Creates an avatar with its tile and a click centered on `at`.
fn create_avatar(e: &mut Editor, at: (f64, f64)) -> String {
    arm(e, "avatar");
    click(e, at.0, at.1);
    avatar_id(e)
}

fn face(e: &Editor, id: &str) -> String {
    get(e, id).avatar.clone().expect("an avatar").face
}

fn lead(e: &Editor, id: &str) -> bool {
    get(e, id).avatar.clone().expect("an avatar").lead
}

fn set_face(e: &mut Editor, face: &str) -> Delta {
    e.handle(Input::SetAvatarFace {
        face: face.to_owned(),
        t: 0.0,
    })
}

fn set_lead(e: &mut Editor, lead: bool) -> Delta {
    e.handle(Input::SetAvatarLead { lead, t: 0.0 })
}

fn edit_selection(e: &mut Editor) -> Delta {
    e.handle(Input::EditSelection { t: 0.0 })
}

fn delete_selection(e: &mut Editor) -> Delta {
    e.handle(Input::DeleteSelection { t: 0.0 })
}

fn commit(e: &mut Editor, text: &str) -> Delta {
    e.handle(Input::CommitText {
        text: text.to_owned(),
        min_height: 0.0,
        t: 0.0,
    })
}

fn extent(e: &mut Editor, id: &str, text: &str, w: f64, h: f64) -> Delta {
    e.handle(Input::TextExtent {
        id: id.to_owned(),
        text: text.to_owned(),
        width: w,
        height: h,
        t: 0.0,
    })
}

/// A no-op input whose delta tells the state.
fn state(e: &mut Editor) -> Delta {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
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

/// A named avatar at (300, 300), 40 by 40, whose name box is 50 by 16 once the page reports it:
/// centered under the disc, it spans x 295..345 and y 344..360.
fn named() -> Editor {
    let mut s = shape("V", "avatar", None, (300.0, 300.0, 40.0, 40.0));
    s.avatar = Some(Avatar {
        face: GRIN.to_owned(),
        lead: false,
    });
    s.text = Some("Alice".to_owned());
    editor(vec![s])
}

// ---------------------------------------------------------------- creation

#[test]
fn creating_an_avatar_gives_the_default_face_member_role_and_no_text() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    let s = get(&e, &id);
    assert_eq!((s.w, s.h), (40.0, 40.0));
    assert_eq!(
        s.avatar,
        Some(Avatar {
            face: GRIN.to_owned(),
            lead: false
        })
    );
    assert_eq!(s.text, None);
    assert_eq!(center(&e, &id), (300.0, 300.0));
    assert_eq!(sel(&e), [id]);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn an_avatar_created_on_a_base_belongs_to_it_and_elsewhere_to_none() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    assert_eq!(get(&e, &id).parent, Some(ShapeId::new("A")));

    let mut e = base_world();
    let id = create_avatar(&mut e, (700.0, 700.0));
    assert_eq!(get(&e, &id).parent, None);
}

#[test]
fn a_shape_that_is_not_an_avatar_gets_no_avatar_data() {
    let mut e = base_world();
    arm(&mut e, "crewBar");
    click(&mut e, 300.0, 300.0);
    assert!(e.document().shapes.iter().all(|s| s.avatar.is_none()));
}

#[test]
fn an_avatar_is_painted_after_every_crew_and_before_a_post_it() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("V", "crewBar", Some("A"), (150.0, 150.0, 200.0, 44.0)),
        shape(
            "C",
            "crewCapability",
            Some("A"),
            (150.0, 250.0, 136.0, 128.0),
        ),
        shape("P", "postIt", None, (600.0, 100.0, 200.0, 200.0)),
    ]);
    let id = create_avatar(&mut e, (200.0, 270.0));
    assert_eq!(ids(&e), ["A", "V", "C", id.as_str(), "P"]);
}

#[test]
fn a_crew_created_later_stays_behind_the_avatar() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    arm(&mut e, "crewCapability");
    click(&mut e, 300.0, 300.0);
    let order = ids(&e);
    let crew = order
        .iter()
        .position(|i| i.starts_with("crewCapability"))
        .unwrap();
    let avatar = order.iter().position(|i| *i == id).unwrap();
    assert!(crew < avatar, "{order:?}");
}

// ---------------------------------------------------------------- face and role

#[test]
fn set_avatar_face_changes_the_only_selected_avatar_in_one_entry() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "alien");
    assert_eq!(face(&e, &id), "alien");
    assert_eq!(e.undo_count(), 2);
    undo(&mut e);
    assert_eq!(face(&e, &id), GRIN);
    redo(&mut e);
    assert_eq!(face(&e, &id), "alien");
    assert_eq!(e.undo_count(), 2);
}

#[test]
fn set_avatar_face_reports_the_avatar_changed() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    let delta = set_face(&mut e, "alien");
    let changed = delta
        .changed
        .iter()
        .find(|s| s.id.0 == id)
        .expect("changed");
    assert_eq!(changed.avatar.as_ref().unwrap().face, "alien");
}

#[test]
fn the_same_face_adds_no_entry() {
    let mut e = base_world();
    create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, GRIN);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn an_empty_face_is_ignored() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "");
    assert_eq!(face(&e, &id), GRIN);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn set_avatar_face_does_nothing_for_another_kind() {
    let mut e = editor(vec![shape(
        "M",
        "crewBar",
        None,
        (100.0, 100.0, 200.0, 44.0),
    )]);
    click(&mut e, 150.0, 120.0);
    assert_eq!(sel(&e), ["M"]);
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    assert_eq!(get(&e, "M").avatar, None);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn set_avatar_face_does_nothing_for_a_selection_of_two() {
    let mut e = editor(vec![
        shape("M", "crewBar", None, (100.0, 100.0, 200.0, 44.0)),
        shape("V", "avatar", None, (400.0, 100.0, 40.0, 40.0)),
    ]);
    click(&mut e, 150.0, 120.0);
    shift_click(&mut e, 420.0, 120.0);
    assert_eq!(sel(&e).len(), 2);
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn set_avatar_face_does_nothing_with_nothing_selected() {
    let mut e = base_world();
    create_avatar(&mut e, (300.0, 300.0));
    click(&mut e, 900.0, 900.0);
    assert!(sel(&e).is_empty());
    set_face(&mut e, "alien");
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn set_avatar_lead_changes_the_role_in_one_entry_and_keeps_the_face() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    assert!(lead(&e, &id));
    assert_eq!(face(&e, &id), "alien");
    assert_eq!(e.undo_count(), 3);
    undo(&mut e);
    assert!(!lead(&e, &id));
    redo(&mut e);
    assert!(lead(&e, &id));
    set_lead(&mut e, true);
    assert_eq!(e.undo_count(), 3);
    set_lead(&mut e, false);
    assert!(!lead(&e, &id));
    assert_eq!(e.undo_count(), 4);
}

#[test]
fn a_change_of_face_keeps_the_role() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_lead(&mut e, true);
    set_face(&mut e, "alien");
    assert!(lead(&e, &id));
}

#[test]
fn several_leads_are_allowed() {
    let mut e = base_world();
    let a = create_avatar(&mut e, (300.0, 300.0));
    set_lead(&mut e, true);
    arm(&mut e, "avatar");
    click(&mut e, 400.0, 300.0);
    let b = sel(&e)[0].clone();
    set_lead(&mut e, true);
    assert!(lead(&e, &a) && lead(&e, &b));
}

#[test]
fn the_size_of_an_avatar_never_changes() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    undo(&mut e);
    redo(&mut e);
    let s = get(&e, &id);
    assert_eq!((s.w, s.h), (40.0, 40.0));
}

#[test]
fn the_new_avatar_inputs_are_ignored_while_a_text_is_open() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    edit_selection(&mut e);
    assert_eq!(state(&mut e).editing, Some(ShapeId::new(&id)));
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    delete_selection(&mut e);
    assert_eq!(face(&e, &id), GRIN);
    assert!(!lead(&e, &id));
    assert_eq!(e.undo_count(), 1);
}

// ---------------------------------------------------------------- edit and delete

#[test]
fn edit_selection_opens_the_text_of_the_only_selected_shape() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    assert_eq!(edit_selection(&mut e).editing, Some(ShapeId::new(&id)));
}

#[test]
fn edit_selection_does_nothing_for_no_selection_or_two() {
    let mut e = editor(vec![
        shape("M", "crewBar", None, (100.0, 100.0, 200.0, 44.0)),
        shape("V", "avatar", None, (400.0, 100.0, 40.0, 40.0)),
    ]);
    assert_eq!(edit_selection(&mut e).editing, None);
    click(&mut e, 150.0, 120.0);
    shift_click(&mut e, 420.0, 120.0);
    assert_eq!(edit_selection(&mut e).editing, None);
}

#[test]
fn edit_selection_is_what_enter_does() {
    let mut a = base_world();
    create_avatar(&mut a, (300.0, 300.0));
    let mut b = base_world();
    create_avatar(&mut b, (300.0, 300.0));
    let by_input = edit_selection(&mut a).editing;
    key(&mut b, "Enter", mods());
    assert_eq!(state(&mut b).editing, by_input);
}

#[test]
fn delete_selection_deletes_like_the_key() {
    let mut a = base_world();
    let id = create_avatar(&mut a, (300.0, 300.0));
    let mut b = base_world();
    create_avatar(&mut b, (300.0, 300.0));
    let delta = delete_selection(&mut a);
    key(&mut b, "Delete", mods());
    assert_eq!(a.document(), b.document());
    assert!(a.document().find(&ShapeId::new(&id)).is_none());
    assert!(sel(&a).is_empty());
    assert!(delta.removed.iter().any(|r| r.0 == id));
    assert_eq!(a.undo_count(), 2);
    assert_eq!(a.undo_count(), b.undo_count());
}

#[test]
fn delete_selection_leaves_the_base_and_undo_gives_the_avatar_back() {
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 416.0, 400.0)),
        shape("M", "crewBar", Some("A"), (150.0, 150.0, 200.0, 44.0)),
    ]);
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    let before = get(&e, &id).clone();
    let order = ids(&e);
    delete_selection(&mut e);
    assert_eq!(ids(&e), ["A", "M"]);
    undo(&mut e);
    assert_eq!(get(&e, &id), &before);
    assert_eq!(ids(&e), order);
}

#[test]
fn delete_selection_with_nothing_selected_does_nothing() {
    let mut e = base_world();
    delete_selection(&mut e);
    assert_eq!(e.undo_count(), 0);
}

// ---------------------------------------------------------------- the name

#[test]
fn an_empty_or_unchanged_name_adds_no_entry() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    // Opening and leaving with nothing typed is not a change.
    edit_selection(&mut e);
    commit(&mut e, "");
    assert_eq!(get(&e, &id).text, None);
    assert_eq!(e.undo_count(), 1);
    // Writing a name is one entry.
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    assert_eq!(get(&e, &id).text.as_deref(), Some("Alice"));
    assert_eq!(e.undo_count(), 2);
    // The same name again is none.
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    assert_eq!(e.undo_count(), 2);
    // Emptying it is one, and the avatar is back to no text.
    edit_selection(&mut e);
    commit(&mut e, "");
    assert_eq!(get(&e, &id).text, None);
    assert_eq!(e.undo_count(), 3);
}

#[test]
fn one_gesture_is_one_step_for_face_role_and_name() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    set_face(&mut e, "alien");
    set_lead(&mut e, true);
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    undo(&mut e);
    assert_eq!(get(&e, &id).text, None);
    assert!(lead(&e, &id));
    undo(&mut e);
    assert!(!lead(&e, &id));
    assert_eq!(face(&e, &id), "alien");
    undo(&mut e);
    assert_eq!(face(&e, &id), GRIN);
}

// ---------------------------------------------------------------- footprint and moves (D7)

/// Two Bases 200 apart, an avatar of the left one; `out` puts it half outside the outline.
fn two_bases(avatar_at: (f64, f64), name: bool) -> Editor {
    let mut v = shape(
        "V",
        "avatar",
        Some("A"),
        (avatar_at.0, avatar_at.1, 40.0, 40.0),
    );
    v.avatar = Some(Avatar {
        face: GRIN.to_owned(),
        lead: false,
    });
    if name {
        v.text = Some("Alice".to_owned());
    }
    let mut e = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (400.0, 100.0, 200.0, 200.0)),
        v,
    ]);
    if name {
        extent(&mut e, "V", "Alice", 50.0, 16.0);
    }
    e
}

#[test]
fn an_avatar_sticking_out_of_its_base_counts_in_the_footprint() {
    // Dragging the Base A to the right stops when the footprint touches B. The avatar sticks out
    // on the right (up to x = 330), so the Base stops sooner than it does without the avatar.
    let stop_with = |name: bool| {
        let mut e = two_bases((290.0, 180.0), name);
        drag(&mut e, (200.0, 100.0), (700.0, 100.0));
        get(&e, "A").x
    };
    let mut alone = editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (400.0, 100.0, 200.0, 200.0)),
    ]);
    drag(&mut alone, (200.0, 100.0), (700.0, 100.0));
    let free_stop = get(&alone, "A").x;
    let with_avatar = stop_with(false);
    assert!(
        with_avatar < free_stop - 25.0,
        "{with_avatar} vs {free_stop}"
    );
    // The name is not part of the footprint: the stop is the same with a name.
    assert!((stop_with(true) - with_avatar).abs() < 1e-6);
}

#[test]
fn moving_an_avatar_stops_at_another_base_like_a_crew() {
    let stop = |name: bool| {
        let mut e = two_bases((150.0, 180.0), name);
        // The avatar is at y 180..220; the disc touches B's outline at its left extreme (400, 200).
        drag(&mut e, (170.0, 200.0), (700.0, 200.0));
        get(&e, "V").x
    };
    let plain = stop(false);
    assert!(plain < 400.0, "{plain}");
    assert!(plain + 40.0 > 330.0, "the avatar travelled: {plain}");
    // The disc only: the name does not make it stop earlier.
    assert!((stop(true) - plain).abs() < 1e-6);
}

// ---------------------------------------------------------------- TextExtent (D10)

#[test]
fn a_seeded_named_avatar_is_listed_for_measure_once() {
    let mut e = named();
    let first = e.full_delta();
    assert_eq!(first.measure, [ShapeId::new("V")]);
    let second = e.full_delta();
    assert!(second.measure.is_empty());
}

#[test]
fn an_avatar_with_no_name_or_another_kind_is_never_listed() {
    let mut e = base_world();
    create_avatar(&mut e, (300.0, 300.0));
    assert!(state(&mut e).measure.is_empty());
    let mut s = shape("C", "crewBar", None, (100.0, 100.0, 200.0, 44.0));
    s.text = Some("Plan".to_owned());
    let mut e = editor(vec![s]);
    assert!(e.full_delta().measure.is_empty());
}

#[test]
fn a_committed_name_lists_the_avatar_once() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    edit_selection(&mut e);
    let delta = commit(&mut e, "Alice");
    assert_eq!(delta.measure, [ShapeId::new(&id)]);
    assert!(state(&mut e).measure.is_empty());
    // The reply stops the listing and is not an undo step.
    let steps = e.undo_count();
    let doc = e.document().clone();
    let reply = extent(&mut e, &id, "Alice", 50.0, 16.0);
    assert!(reply.measure.is_empty());
    assert_eq!(e.undo_count(), steps);
    assert_eq!(e.document(), &doc);
    assert!(state(&mut e).measure.is_empty());
}

#[test]
fn a_name_changed_by_undo_and_redo_lists_the_avatar_again() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    extent(&mut e, &id, "Alice", 50.0, 16.0);
    // Undo removes the name: nothing to measure.
    key(&mut e, "z", accel());
    assert_eq!(get(&e, &id).text, None);
    assert!(state(&mut e).measure.is_empty());
    // Redo gives it back: the page measures it again.
    let delta = e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: board_core::Mods {
            shift: true,
            ..accel()
        },
        t: 0.0,
    });
    assert_eq!(delta.measure, [ShapeId::new(&id)]);
}

#[test]
fn an_undo_that_gives_a_name_back_lists_the_avatar() {
    let mut e = base_world();
    let id = create_avatar(&mut e, (300.0, 300.0));
    edit_selection(&mut e);
    commit(&mut e, "Alice");
    extent(&mut e, &id, "Alice", 50.0, 16.0);
    edit_selection(&mut e);
    commit(&mut e, "");
    assert_eq!(get(&e, &id).text, None);
    let delta = e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: accel(),
        t: 0.0,
    });
    assert_eq!(get(&e, &id).text.as_deref(), Some("Alice"));
    assert_eq!(delta.measure, [ShapeId::new(&id)]);
}

#[test]
fn opening_a_document_lists_its_named_avatars() {
    let mut s = shape("V", "avatar", None, (300.0, 300.0, 40.0, 40.0));
    s.text = Some("Alice".to_owned());
    let mut e = Editor::new();
    let delta = e.open(
        board_core::Document {
            shapes: vec![s],
            ..board_core::Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(delta.measure, [ShapeId::new("V")]);
}

// ---------------------------------------------------------------- the hit test (D4, D10)

/// A click on the name of `named()` once its extent is known: centered under the disc.
const ON_NAME: (f64, f64) = (320.0, 352.0);

#[test]
fn an_avatar_with_no_text_is_hit_on_its_disc_only() {
    let mut e = editor(vec![shape("V", "avatar", None, (300.0, 300.0, 40.0, 40.0))]);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
    click(&mut e, 320.0, 320.0);
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn a_named_avatar_with_no_extent_yet_is_hit_on_its_disc_only() {
    let mut e = named();
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
    click(&mut e, 320.0, 320.0);
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn a_named_avatar_is_hit_on_the_box_of_its_name_and_not_beside_it() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert_eq!(sel(&e), ["V"]);
    click(&mut e, 900.0, 900.0);
    assert!(sel(&e).is_empty());
    // Beside the name: 15 to the right of its box (x 295..345).
    click(&mut e, 360.0, 352.0);
    assert!(sel(&e).is_empty());
    // Under the box (y 344..360).
    click(&mut e, ON_NAME.0, 372.0);
    assert!(sel(&e).is_empty());
    // The edges of the box are inside it.
    click(&mut e, 297.0, 346.0);
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn the_box_of_the_name_is_as_wide_as_the_extent() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 20.0, 16.0);
    // A short name: 30 to the right of the middle is beside it.
    click(&mut e, 350.0, 352.0);
    assert!(sel(&e).is_empty());
    // The page measures a longer name: the same click is now on it.
    let mut e = named();
    extent(&mut e, "V", "Alice", 96.0, 16.0);
    click(&mut e, 350.0, 352.0);
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn the_selection_outline_stays_the_disc() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    let outline = &state(&mut e).selection[0];
    assert_eq!(
        (outline.x, outline.y, outline.w, outline.h),
        (300.0, 300.0, 40.0, 40.0)
    );
}

#[test]
fn an_emptied_name_is_no_longer_clickable() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    click(&mut e, 320.0, 320.0);
    edit_selection(&mut e);
    commit(&mut e, "");
    click(&mut e, 900.0, 900.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
}

#[test]
fn a_changed_text_drops_the_extent() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    click(&mut e, 320.0, 320.0);
    edit_selection(&mut e);
    commit(&mut e, "Bob");
    click(&mut e, 900.0, 900.0);
    // The extent was for "Alice": until the page measures "Bob" only the disc is hit.
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
    extent(&mut e, "V", "Bob", 30.0, 16.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn a_reply_for_another_text_an_unknown_shape_or_a_kind_that_does_not_ask_is_ignored() {
    let mut e = named();
    extent(&mut e, "V", "Somebody else", 50.0, 16.0);
    extent(&mut e, "nope", "Alice", 50.0, 16.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());

    // A label inside its box gets no extra area, whatever the page says.
    let mut c = shape("C", "crewBar", None, (100.0, 100.0, 200.0, 44.0));
    c.text = Some("Plan".to_owned());
    let mut e = editor(vec![c]);
    extent(&mut e, "C", "Plan", 400.0, 300.0);
    click(&mut e, 200.0, 250.0);
    assert!(sel(&e).is_empty());
}

#[test]
fn a_reply_with_a_size_that_is_not_a_size_is_ignored() {
    let mut e = named();
    extent(&mut e, "V", "Alice", f64::NAN, 16.0);
    extent(&mut e, "V", "Alice", 50.0, -3.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
}

#[test]
fn a_deleted_avatar_and_a_replaced_document_drop_the_extent() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    click(&mut e, 320.0, 320.0);
    delete_selection(&mut e);
    key(&mut e, "z", accel());
    // The avatar is back with its name; the page has to measure it again.
    click(&mut e, 900.0, 900.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());

    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    let mut again = shape("V", "avatar", None, (300.0, 300.0, 40.0, 40.0));
    again.text = Some("Alice".to_owned());
    e.seed(board_core::Document {
        shapes: vec![again],
        ..board_core::Document::default()
    });
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert!(sel(&e).is_empty());
}

#[test]
fn a_press_on_the_name_selects_and_a_drag_from_it_moves_the_avatar() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    drag(&mut e, ON_NAME, (ON_NAME.0 + 60.0, ON_NAME.1));
    assert_eq!(sel(&e), ["V"]);
    assert_eq!(pos(&e, "V"), (360.0, 300.0));
    assert_eq!((get(&e, "V").w, get(&e, "V").h), (40.0, 40.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_double_click_on_the_name_opens_the_field() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    for t in [1000.0, 1100.0] {
        e.handle(Input::PointerDown {
            x: ON_NAME.0,
            y: ON_NAME.1,
            button: 0,
            mods: mods(),
            t,
        });
        e.handle(Input::PointerUp {
            x: ON_NAME.0,
            y: ON_NAME.1,
            button: 0,
            mods: mods(),
            t: t + 10.0,
        });
    }
    assert_eq!(state(&mut e).editing, Some(ShapeId::new("V")));
    assert_eq!(sel(&e), ["V"]);
}

#[test]
fn a_shape_in_front_of_the_name_is_hit_first() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 50.0, 16.0);
    // A post-it created later lies in front of the avatar and its name.
    arm(&mut e, "postIt");
    click(&mut e, 320.0, 360.0);
    let post_it = sel(&e)[0].clone();
    // Leave the edit mode the post-it opened with.
    commit(&mut e, "");
    click(&mut e, 900.0, 900.0);
    click(&mut e, ON_NAME.0, ON_NAME.1);
    assert_eq!(sel(&e), [post_it]);
}

#[test]
fn the_box_of_the_name_does_not_depend_on_the_zoom() {
    let mut e = named();
    extent(&mut e, "V", "Alice", 20.0, 16.0);
    e.set_camera(Camera {
        x: 0.0,
        y: 0.0,
        zoom: 2.0,
    });
    // Beside the name: 30 document units to the right of its middle.
    let (bx, by) = e.to_screen(350.0, 352.0);
    click(&mut e, bx, by);
    assert!(sel(&e).is_empty());
    let (ox, oy) = e.to_screen(ON_NAME.0, ON_NAME.1);
    click(&mut e, ox, oy);
    assert_eq!(sel(&e), ["V"]);
}

// ---------------------------------------------------------------- a drag is running

#[test]
fn the_delta_says_while_a_drag_is_running() {
    let mut e = named();
    down(&mut e, 320.0, 320.0);
    assert!(!state(&mut e).dragging, "a press is not a drag yet");
    mv(&mut e, 380.0, 330.0);
    assert!(state(&mut e).dragging);
    mv(&mut e, 400.0, 340.0);
    assert!(state(&mut e).dragging);
    up(&mut e, 400.0, 340.0);
    assert!(!state(&mut e).dragging);
}

#[test]
fn a_canceled_drag_is_no_longer_running() {
    let mut e = named();
    down(&mut e, 320.0, 320.0);
    mv(&mut e, 380.0, 330.0);
    assert!(state(&mut e).dragging);
    key(&mut e, "Escape", mods());
    assert!(!state(&mut e).dragging);
    up(&mut e, 380.0, 330.0);
    assert!(!state(&mut e).dragging);
}

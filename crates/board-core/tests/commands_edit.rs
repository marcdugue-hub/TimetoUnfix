//! The `move`, `resize` and `delete` commands (change `agent-commands`, spec `agent-commands`).

mod common;

use board_core::{Editor, Shape};
use common::commands::apply;
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

fn boxes(e: &Editor, ids: &[&str]) -> Vec<(f64, f64, f64, f64)> {
    ids.iter()
        .map(|id| {
            let s = get(e, id);
            (s.x, s.y, s.w, s.h)
        })
        .collect()
}

/// The Bases "Acme" (holding the Crew "Payments" with the avatar "Ana") and "Beta".
fn two_bases(non_overlap: bool) -> Vec<Shape> {
    let _ = non_overlap;
    vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(shape("B", "base", None, (600.0, 0.0, 416.0, 400.0)), "Beta"),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
        labelled(
            shape("ana", "avatar", Some("PA"), (190.0, 192.0, 20.0, 20.0)),
            "Ana",
        ),
    ]
}

// ------------------------------------------------------------ Move moves an element as a drag does

/// Move moves an element as a drag does › A Base moves with its members
#[test]
fn a_base_moves_with_its_members() {
    let mut e = editor_with(two_bases(false), false, true);
    let before = boxes(&e, &["A", "PA", "ana"]);
    let o = apply(
        &mut e,
        r#"{"op":"move","target":"Acme","by":{"dx":200,"dy":0}}"#,
    );
    assert!(o.ok, "{o:?}");
    let after = boxes(&e, &["A", "PA", "ana"]);
    for (b, a) in before.iter().zip(&after) {
        assert_eq!((a.0, a.1), (b.0 + 200.0, b.1), "{b:?} -> {a:?}");
    }
    let mut changed: Vec<&str> = o.changed.iter().map(|i| i.0.as_str()).collect();
    changed.sort_unstable();
    assert_eq!(changed, ["A", "PA", "ana"]);
}

/// Move moves an element as a drag does › A moved Base stops at contact
#[test]
fn a_moved_base_stops_at_contact() {
    // The same offset by a drag, guides off: the place the non-overlap rule stops the Base at.
    let mut dragged = editor_with(two_bases(true), true, true);
    guides_off(&mut dragged);
    drag(&mut dragged, (208.0, 40.0), (608.0, 40.0));
    let by_drag = boxes(&dragged, &["A"])[0];
    assert!(by_drag.0 < 400.0, "the drag stops at contact: {by_drag:?}");
    let mut e = editor_with(two_bases(true), true, true);
    let o = apply(
        &mut e,
        r#"{"op":"move","target":"Acme","by":{"dx":400,"dy":0}}"#,
    );
    assert!(o.ok, "{o:?}");
    // The clamp finds the contact by bisection: a drag reaches it through its pointer steps, the
    // command in one segment, so the two agree within the precision of the bisection, not bit for
    // bit.
    let moved = boxes(&e, &["A"])[0];
    assert!(
        (moved.0 - by_drag.0).abs() < 1e-3,
        "{moved:?} vs {by_drag:?}"
    );
    assert_eq!(
        (moved.1, moved.2, moved.3),
        (by_drag.1, by_drag.2, by_drag.3)
    );
    assert!(o.changed.iter().any(|i| i.0 == "A"));
}

/// Move moves an element as a drag does › A Crew moves into another Base
#[test]
fn a_crew_moves_into_another_base() {
    let mut e = editor_with(two_bases(true), true, true);
    let (crew, ana) = (get(&e, "PA").clone(), get(&e, "ana").clone());
    let o = apply(
        &mut e,
        r#"{"op":"move","target":"Acme/Payments","in":"Beta"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(
        get(&e, "PA").parent.as_ref().map(|p| p.0.as_str()),
        Some("B")
    );
    assert_eq!(
        get(&e, "ana").parent.as_ref().map(|p| p.0.as_str()),
        Some("PA")
    );
    let (dx, dy) = (get(&e, "PA").x - crew.x, get(&e, "PA").y - crew.y);
    assert!(dx > 0.0, "the Crew moved into Beta");
    assert_eq!(
        (get(&e, "ana").x, get(&e, "ana").y),
        (ana.x + dx, ana.y + dy),
        "its avatar follows"
    );
}

// ------------------------------------------------------------ Resize gives an element a size

/// Resize gives an element a size › A Crew is resized
#[test]
fn a_crew_is_resized() {
    // Acme alone: in the document of two Bases, the bar of 598 would reach Beta and stop at its
    // contact, which is the member resize rule and not this scenario.
    let mut e = editor_with(
        two_bases(true)[..1]
            .iter()
            .chain(&two_bases(true)[2..])
            .cloned()
            .collect(),
        true,
        true,
    );
    let before = get(&e, "PA").clone();
    let o = apply(
        &mut e,
        r#"{"op":"resize","target":"Payments","size":{"w":598,"h":44}}"#,
    );
    assert!(o.ok, "{o:?}");
    let after = get(&e, "PA");
    assert_eq!(
        (after.x, after.y, after.w, after.h),
        (before.x, before.y, 598.0, 44.0)
    );
}

/// Resize gives an element a size › A Base resize scales its members when the rule is on
#[test]
fn a_base_resize_scales_its_members_when_the_rule_is_on() {
    let seed = || {
        vec![
            labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
            labelled(
                shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
                "Payments",
            ),
        ]
    };
    // A drag of the bottom-right handle of the selected Base to twice its width.
    let mut dragged = editor(seed());
    guides_off(&mut dragged);
    click(&mut dragged, 208.0, 40.0);
    assert_eq!(sel(&dragged), ["A"]);
    drag(&mut dragged, (416.0, 400.0), (832.0, 400.0));
    let by_handle = boxes(&dragged, &["A", "PA"]);
    assert_eq!(by_handle[0].2, 832.0, "the handle doubled the width");
    let mut e = editor(seed());
    let o = apply(
        &mut e,
        r#"{"op":"resize","target":"Acme","size":{"w":832,"h":400}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(boxes(&e, &["A", "PA"]), by_handle);
}

/// Resize gives an element a size › An avatar cannot be resized
#[test]
fn an_avatar_cannot_be_resized() {
    let mut e = editor_with(two_bases(true), true, true);
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"resize","target":"Ana","size":{"w":40,"h":40}}"#,
    );
    assert!(!o.ok, "{o:?}");
    assert_eq!(
        o.error.map(|e| e.code),
        Some(board_core::commands::ErrorCode::NotResizable)
    );
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ Delete removes an element and what it holds

/// Delete removes an element and what it holds › A Base is deleted with its members
#[test]
fn a_base_is_deleted_with_its_members() {
    let mut shapes = two_bases(true);
    shapes.push(labelled(
        shape("bo", "avatar", Some("PA"), (220.0, 192.0, 20.0, 20.0)),
        "Bo",
    ));
    let mut e = editor_with(shapes, true, true);
    let o = apply(&mut e, r#"{"op":"delete","target":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    let mut deleted: Vec<&str> = o.deleted.iter().map(|i| i.0.as_str()).collect();
    deleted.sort_unstable();
    assert_eq!(deleted, ["A", "PA", "ana", "bo"]);
    assert_eq!(ids(&e), ["B"]);
}

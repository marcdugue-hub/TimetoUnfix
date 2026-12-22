//! Spec `connectors` (change `connectors-model`): a connector follows its elements as derived data
//! settled after every input (design D6), moves its free ends only (design D7), and opens with its
//! dangling attachments made free (spec `document-file`, design D11). Black-box tests through the
//! editor, with the camera at 100 % on the origin, so a screen point is a document point.

mod common;

use std::collections::BTreeMap;

use board_core::{Anchor, Document, Editor, Input, Route, Settings};
use common::*;

/// Two rectangles A at (100, 100) and B at `b`, joined by an elbow connector `k` from the right
/// anchor of A to the `to` anchor of B, on an editor with the non-overlap rule, the guides and
/// the magnet off.
fn joined(b: (f64, f64), to: Anchor) -> Editor {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", b.0, b.1),
        elbow("k", on("A", Anchor::Right), on("B", to)),
    ]);
    guides_off(&mut e);
    e
}

/// Drags from `from` to `to` in 20 steps without releasing.
fn drag_without_release(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    down(e, from.0, from.1);
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        mv(
            e,
            from.0 + (to.0 - from.0) * t,
            from.1 + (to.1 - from.1) * t,
        );
    }
}

fn undo(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut Editor) {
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

const Z: [(f64, f64); 4] = [
    (260.0, 150.0),
    (330.0, 150.0),
    (330.0, 350.0),
    (400.0, 350.0),
];

// ------------------------------------------------------------------ following

/// A connector follows its elements live: a seeded document is routed, whatever points it holds.
#[test]
fn a_seeded_connector_is_routed() {
    let mut k = elbow("k", on("A", Anchor::Right), on("B", Anchor::Left));
    if let Some(c) = k.connector.as_mut() {
        c.points = vec![[0.0, 0.0], [10.0, 10.0]];
    }
    let e = editor_free(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 300.0), k]);
    assert_eq!(route_of(&e, "k"), Z);
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (260.0, 150.0));
    assert_eq!(point_of(&c.to), (400.0, 350.0));
    // The box of the connector is the box of its route.
    let s = get(&e, "k");
    assert_eq!((s.x, s.y, s.w, s.h), (260.0, 150.0, 140.0, 200.0));
}

/// A connector follows its elements live › A connector follows a dragged element during the drag.
#[test]
fn a_connector_follows_a_dragged_element_during_the_drag() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    drag_without_release(&mut e, (480.0, 150.0), (480.0, 250.0));
    let during = [
        (260.0, 150.0),
        (330.0, 150.0),
        (330.0, 250.0),
        (400.0, 250.0),
    ];
    assert_eq!(route_of(&e, "k"), during, "before the release");
    up(&mut e, 480.0, 250.0);
    assert_eq!(route_of(&e, "k"), during, "after the release");
}

/// A connector follows its elements live › A connector follows a resize.
#[test]
fn a_connector_follows_a_resize() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    drag_without_release(&mut e, (260.0, 150.0), (300.0, 150.0));
    assert_eq!(route_of(&e, "k"), [(300.0, 150.0), (400.0, 150.0)]);
    up(&mut e, 300.0, 150.0);
    assert_eq!(get(&e, "A").w, 200.0);
    assert_eq!(route_of(&e, "k"), [(300.0, 150.0), (400.0, 150.0)]);
    undo(&mut e);
    assert_eq!(get(&e, "A").w, 160.0);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
}

/// A connector follows its elements live › A connector follows the arrow keys.
#[test]
fn a_connector_follows_the_arrow_keys() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    click(&mut e, 480.0, 150.0);
    key(&mut e, "ArrowDown", shift());
    assert_eq!(point_of(&connector_of(&e, "k").to), (400.0, 160.0));
    undo(&mut e);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
}

/// A connector follows its elements live › The connectors between members follow their Base.
#[test]
fn the_connectors_between_members_follow_their_base() {
    let mut e = editor_free(vec![
        shape("B", "base", None, (100.0, 100.0, 600.0, 400.0)),
        shape("C1", "crewBar", Some("B"), (200.0, 250.0, 100.0, 44.0)),
        shape("C2", "crewBar", Some("B"), (450.0, 250.0, 100.0, 44.0)),
        elbow("k", on("C1", Anchor::Right), on("C2", Anchor::Left)),
    ]);
    guides_off(&mut e);
    let before = route_of(&e, "k");
    assert_eq!(before, [(300.0, 272.0), (450.0, 272.0)]);
    drag(&mut e, (400.0, 450.0), (500.0, 450.0));
    assert_eq!(pos(&e, "B"), (200.0, 100.0));
    let moved: Vec<(f64, f64)> = before.iter().map(|p| (p.0 + 100.0, p.1)).collect();
    assert_eq!(route_of(&e, "k"), moved);
    assert_eq!(get(&e, "k").parent, None);
    undo(&mut e);
    assert_eq!(pos(&e, "B"), (100.0, 100.0));
    assert_eq!(pos(&e, "C1"), (200.0, 250.0));
    assert_eq!(route_of(&e, "k"), before);
}

/// A connector follows its elements live › A free end stays where it is.
#[test]
fn a_free_end_stays_where_it_is() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        elbow("k", on("A", Anchor::Right), at(600.0, 400.0)),
    ]);
    guides_off(&mut e);
    drag(&mut e, (180.0, 150.0), (180.0, 200.0));
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (260.0, 200.0));
    assert_eq!(point_of(&c.to), (600.0, 400.0));
    let r = route_of(&e, "k");
    assert_eq!((r[0], r[r.len() - 1]), ((260.0, 200.0), (600.0, 400.0)));
}

/// The straight route is one segment › A straight connector follows a moved element.
#[test]
fn a_straight_connector_follows_a_moved_element() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 300.0),
        connector(
            "k",
            on("A", Anchor::Right),
            on("B", Anchor::Left),
            Route::Straight,
        ),
    ]);
    guides_off(&mut e);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 350.0)]);
    drag(&mut e, (480.0, 350.0), (480.0, 450.0));
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 450.0)]);
}

/// The connector is a free element of the table › A connector is never contained.
#[test]
fn a_connector_is_never_contained() {
    let mut e = editor_free(vec![
        shape("B", "base", None, (100.0, 100.0, 600.0, 400.0)),
        elbow("k", at(300.0, 300.0), at(500.0, 400.0)),
    ]);
    guides_off(&mut e);
    drag(&mut e, (150.0, 300.0), (250.0, 300.0));
    assert_eq!(pos(&e, "B"), (200.0, 100.0));
    assert_eq!(get(&e, "k").parent, None);
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (300.0, 300.0));
    assert_eq!(point_of(&c.to), (500.0, 400.0));
    assert_eq!(
        route_of(&e, "k"),
        [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
    );
}

/// Each end of a connector is free or attached at an anchor › A connector stays attached to a
/// Base drawn as a marker.
#[test]
fn a_connector_stays_attached_to_a_base_drawn_as_a_marker() {
    let mut e = editor_free(vec![
        shape("B", "base", None, (100.0, 100.0, 416.0, 400.0)),
        elbow("k", on("B", Anchor::Right), at(900.0, 300.0)),
    ]);
    assert_eq!(point_of(&connector_of(&e, "k").from), (516.0, 300.0));
    click(&mut e, 300.0, 450.0);
    assert_eq!(sel(&e), ["B"]);
    e.handle(Input::ReduceToMarker { t: 0.0 });
    let m = get(&e, "B").clone();
    assert_eq!((m.w, m.h), (64.0, 64.0));
    assert_eq!(
        point_of(&connector_of(&e, "k").from),
        (m.x + m.w, m.y + m.h / 2.0)
    );
    undo(&mut e);
    assert_eq!(point_of(&connector_of(&e, "k").from), (516.0, 300.0));
}

// ------------------------------------------------------------------ moving a connector

/// Moving a connector moves its free ends only › A connector with two free ends moves whole.
#[test]
fn a_connector_with_two_free_ends_moves_whole() {
    let mut e = editor_free(vec![elbow("k", at(300.0, 300.0), at(500.0, 400.0))]);
    guides_off(&mut e);
    drag(&mut e, (400.0, 300.0), (500.0, 300.0));
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (400.0, 300.0));
    assert_eq!(point_of(&c.to), (600.0, 400.0));
    assert_eq!(
        route_of(&e, "k"),
        [(400.0, 300.0), (600.0, 300.0), (600.0, 400.0)]
    );
    undo(&mut e);
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (300.0, 300.0));
    assert_eq!(
        route_of(&e, "k"),
        [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
    );
}

/// Moving a connector moves its free ends only › A dragged connector keeps its attached end.
#[test]
fn a_dragged_connector_keeps_its_attached_end() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        elbow("k", on("A", Anchor::Right), at(600.0, 400.0)),
    ]);
    guides_off(&mut e);
    assert_eq!(
        route_of(&e, "k"),
        [(260.0, 150.0), (600.0, 150.0), (600.0, 400.0)]
    );
    drag(&mut e, (400.0, 150.0), (400.0, 250.0));
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (260.0, 150.0));
    assert_eq!(c.from.shape.as_ref().map(|s| s.0.as_str()), Some("A"));
    assert_eq!(point_of(&c.to), (600.0, 500.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

/// Moving a connector moves its free ends only › A connector attached at both ends does not move
/// alone.
#[test]
fn a_connector_attached_at_both_ends_does_not_move_alone() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    assert_eq!(route_of(&e, "k"), Z);
    let before = e.document().shapes.clone();
    let steps = e.undo_count();
    drag(&mut e, (330.0, 250.0), (430.0, 250.0));
    assert_eq!(e.document().shapes, before);
    assert_eq!(e.undo_count(), steps, "no new step");
}

/// Moving a connector moves its free ends only › A connector moved with its two elements keeps
/// them.
#[test]
fn a_connector_moved_with_its_two_elements_keeps_them() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    drag(&mut e, (90.0, 90.0), (570.0, 410.0));
    assert_eq!(sel(&e).len(), 3, "the two rectangles and the connector");
    drag(&mut e, (180.0, 150.0), (280.0, 150.0));
    assert_eq!(pos(&e, "A"), (200.0, 100.0));
    assert_eq!(pos(&e, "B"), (500.0, 300.0));
    let moved: Vec<(f64, f64)> = Z.iter().map(|p| (p.0 + 100.0, p.1)).collect();
    assert_eq!(route_of(&e, "k"), moved);
    let c = connector_of(&e, "k");
    assert!(c.from.shape.is_some() && c.to.shape.is_some());
}

/// Moving a connector moves its free ends only › A connector is not a target of the guides.
#[test]
fn a_connector_is_not_a_target_of_the_guides() {
    let mut e = editor_free(vec![
        elbow("k", at(300.0, 300.0), at(500.0, 400.0)),
        shape("C", "crewBar", None, (800.0, 500.0, 200.0, 44.0)),
    ]);
    // The guides on (the default), the magnet off.
    assert!(e.document().settings.guides && !e.document().settings.snap);
    drag(&mut e, (900.0, 522.0), (900.0, 324.0));
    assert_eq!(pos(&e, "C"), (800.0, 302.0));
}

// ------------------------------------------------------------------ open (spec `document-file`)

/// An editor that opened a document of the shapes given, one page.
fn opened(shapes: Vec<board_core::Shape>) -> Editor {
    let mut e = Editor::new();
    e.open(
        Document {
            shapes,
            settings: Settings::default(),
            ..Document::default()
        },
        BTreeMap::new(),
    );
    e
}

/// A connector travels in the file › An attachment to a missing element opens as a free end.
#[test]
fn an_attachment_to_a_missing_element_opens_as_a_free_end() {
    let mut dangling = on("crew-9", Anchor::Left);
    dangling.x = 480.0;
    dangling.y = 300.0;
    let e = opened(vec![
        rect("A", 100.0, 100.0),
        elbow("k", on("A", Anchor::Right), dangling),
    ]);
    let c = connector_of(&e, "k");
    assert_eq!(c.to.shape, None);
    assert_eq!(c.to.anchor, None);
    assert_eq!(point_of(&c.to), (480.0, 300.0));
    assert!(c.from.shape.is_some());
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// A connector travels in the file › An attachment to a shape of another page opens as a free
/// end.
#[test]
fn an_attachment_to_a_shape_of_another_page_opens_as_a_free_end() {
    let mut there = on("C", Anchor::Top);
    there.x = 700.0;
    there.y = 600.0;
    let mut e = Editor::new();
    e.open(
        Document {
            shapes: vec![
                rect("A", 100.0, 100.0),
                elbow("k", on("A", Anchor::Right), there),
            ],
            pages: vec![
                page("page-0", "Page 1", Vec::new()),
                page(
                    "page-5",
                    "Page 2",
                    vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
                ),
            ],
            next_id: 6,
            settings: Settings::default(),
            ..Document::default()
        },
        BTreeMap::new(),
    );
    let c = connector_of(&e, "k");
    assert_eq!((c.to.shape.clone(), c.to.anchor), (None, None));
    assert_eq!(point_of(&c.to), (700.0, 600.0));
    assert_eq!(e.document().page_invariants(), Ok(()));
}

/// A connector travels in the file › An attachment to a kind that cannot be attached opens as a
/// free end.
#[test]
fn an_attachment_to_a_kind_that_cannot_be_attached_opens_as_a_free_end() {
    let mut face = on("V", Anchor::Left);
    face.x = 600.0;
    face.y = 120.0;
    let avatar = shape("V", "avatar", None, (600.0, 100.0, 40.0, 40.0));
    let e = opened(vec![
        rect("A", 100.0, 100.0),
        avatar.clone(),
        elbow("k", on("A", Anchor::Right), face),
    ]);
    let c = connector_of(&e, "k");
    assert_eq!((c.to.shape.clone(), c.to.anchor), (None, None));
    assert_eq!(point_of(&c.to), (600.0, 120.0));
    assert_eq!(get(&e, "V"), &avatar);
}

/// A connector travels in the file › The route of an opened connector is computed again.
#[test]
fn the_route_of_an_opened_connector_is_computed_again() {
    let mut k = elbow("k", on("A", Anchor::Right), on("B", Anchor::Left));
    if let Some(c) = k.connector.as_mut() {
        c.points = vec![[0.0, 0.0], [10.0, 10.0]];
    }
    let e = opened(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 300.0), k]);
    assert_eq!(route_of(&e, "k"), Z);
}

/// Every change of a connector is one undo step: opening a document computes the routes and makes
/// the dangling attachments free without a step and without marking it modified.
#[test]
fn opening_a_dangling_attachment_adds_no_step_and_leaves_the_document_unmodified() {
    let e = opened(vec![
        rect("A", 100.0, 100.0),
        elbow("k", on("A", Anchor::Right), on("crew-9", Anchor::Left)),
    ]);
    assert_eq!(connector_of(&e, "k").to.shape, None);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.can_undo());
    assert!(!e.modified());
}

/// A connector travels in the file: a `connector` field that cannot be read on a shape of the
/// kind `connector` gives two free ends at the corners of its box, top left to bottom right.
#[test]
fn a_connector_without_its_field_opens_with_two_free_ends_at_its_corners() {
    let e = opened(vec![shape(
        "k",
        "connector",
        None,
        (300.0, 300.0, 200.0, 100.0),
    )]);
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (300.0, 300.0));
    assert_eq!(point_of(&c.to), (500.0, 400.0));
    assert_eq!(c.route, Route::Elbow);
    assert_eq!(
        route_of(&e, "k"),
        [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
    );
}

// ------------------------------------------------------------------ undo and redo of following

/// A connector follows its elements live › Moving an element and its connector is one undo step.
#[test]
fn moving_an_element_and_its_connector_is_one_undo_step() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    let steps = e.undo_count();
    drag(&mut e, (480.0, 150.0), (480.0, 250.0));
    assert_eq!(e.undo_count(), steps + 1);
    let after = [
        (260.0, 150.0),
        (330.0, 150.0),
        (330.0, 250.0),
        (400.0, 250.0),
    ];
    assert_eq!(route_of(&e, "k"), after);
    undo(&mut e);
    assert_eq!(pos(&e, "B"), (400.0, 100.0));
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    redo(&mut e);
    assert_eq!(pos(&e, "B"), (400.0, 200.0));
    assert_eq!(route_of(&e, "k"), after);
}

/// Every change of a connector is one undo step › Turning an element and its connector is one
/// undo step.
#[test]
fn turning_an_element_and_its_connector_is_one_undo_step() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    click(&mut e, 480.0, 150.0);
    assert_eq!(sel(&e), ["B"]);
    let steps = e.undo_count();
    // The handle is 12 pixels outside the bottom-left corner of B, on its diagonal; a quarter turn
    // about the centre (480, 150) brings it to the top-left.
    let d = 12.0 / std::f64::consts::SQRT_2;
    let handle = (400.0 - d, 200.0 + d);
    let turned = (480.0 - (200.0 + d - 150.0), 150.0 + (400.0 - d - 480.0));
    drag(&mut e, handle, turned);
    assert_eq!(e.undo_count(), steps + 1);
    let angle = get(&e, "B").angle.unwrap_or(0.0);
    assert!((angle - 90.0).abs() < 1e-6, "{angle}");
    let end = point_of(&connector_of(&e, "k").to);
    assert!(
        (end.0 - 480.0).abs() < 0.01 && (end.1 - 70.0).abs() < 0.01,
        "{end:?}"
    );
    let turned_route = route_of(&e, "k");
    undo(&mut e);
    assert_eq!(get(&e, "B").angle, None);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    redo(&mut e);
    assert!(get(&e, "B").angle.is_some());
    assert_eq!(route_of(&e, "k"), turned_route);
}

/// A connector follows its elements live › A connector follows a resize: one undo gives back both.
#[test]
fn undoing_a_resize_gives_back_the_route() {
    let mut e = joined((400.0, 100.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    drag(&mut e, (260.0, 150.0), (300.0, 150.0));
    assert_eq!(route_of(&e, "k"), [(300.0, 150.0), (400.0, 150.0)]);
    undo(&mut e);
    assert_eq!(get(&e, "A").w, 160.0);
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    redo(&mut e);
    assert_eq!(get(&e, "A").w, 200.0);
    assert_eq!(route_of(&e, "k"), [(300.0, 150.0), (400.0, 150.0)]);
}

/// Each end of a connector is free or attached at an anchor › A connector stays attached to a
/// Base drawn as a marker: the undo gives back the anchor of the full Base, the redo the marker.
#[test]
fn undoing_a_marker_reduction_gives_back_the_full_anchor() {
    let mut e = editor_free(vec![
        shape("B", "base", None, (100.0, 100.0, 416.0, 400.0)),
        elbow("k", on("B", Anchor::Right), at(900.0, 300.0)),
    ]);
    click(&mut e, 300.0, 450.0);
    e.handle(Input::ReduceToMarker { t: 0.0 });
    let marker = point_of(&connector_of(&e, "k").from);
    undo(&mut e);
    assert_eq!(point_of(&connector_of(&e, "k").from), (516.0, 300.0));
    redo(&mut e);
    assert_eq!(point_of(&connector_of(&e, "k").from), marker);
}

/// Moving a connector moves its free ends only: the move of a connector with free ends is one
/// undo step, and the redo moves it again.
#[test]
fn moving_a_free_ended_connector_is_one_undo_step() {
    let mut e = editor_free(vec![elbow("k", at(300.0, 300.0), at(500.0, 400.0))]);
    guides_off(&mut e);
    let steps = e.undo_count();
    drag(&mut e, (400.0, 300.0), (500.0, 300.0));
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(
        route_of(&e, "k"),
        [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
    );
    redo(&mut e);
    assert_eq!(
        route_of(&e, "k"),
        [(400.0, 300.0), (600.0, 300.0), (600.0, 400.0)]
    );
    let c = connector_of(&e, "k");
    assert_eq!(
        (point_of(&c.from), point_of(&c.to)),
        ((400.0, 300.0), (600.0, 400.0))
    );
}

// ------------------------------------------------------------------ hit, rectangle, lasso
//
// Spec `board-interaction`, "A connector is selected by its line or by both of its ends".

fn with_mods(e: &mut Editor, kind: &str, x: f64, y: f64, m: board_core::Mods) {
    let input = match kind {
        "down" => Input::PointerDown {
            x,
            y,
            button: 0,
            mods: m,
            t: 0.0,
        },
        "move" => Input::PointerMove {
            x,
            y,
            mods: m,
            t: 0.0,
        },
        _ => Input::PointerUp {
            x,
            y,
            button: 0,
            mods: m,
            t: 0.0,
        },
    };
    e.handle(input);
}

/// A horizontal connector from (300, 300) to (500, 300), alone on the page.
fn flat() -> Editor {
    editor_free(vec![elbow("k", at(300.0, 300.0), at(500.0, 300.0))])
}

/// A connector from (300, 300) to (500, 400), alone on the page.
fn slanted() -> Editor {
    editor_free(vec![elbow("k", at(300.0, 300.0), at(500.0, 400.0))])
}

#[test]
fn a_click_on_the_line_selects_the_connector() {
    let mut e = flat();
    click(&mut e, 400.0, 303.0);
    assert_eq!(sel(&e), ["k"]);
}

#[test]
fn a_click_beside_the_band_takes_nothing() {
    let mut e = flat();
    click(&mut e, 400.0, 307.0);
    assert!(sel(&e).is_empty());
}

#[test]
fn the_band_does_not_follow_the_zoom() {
    let mut e = flat();
    e.set_camera(board_core::Camera {
        x: 0.0,
        y: 0.0,
        zoom: 2.0,
    });
    // The line is at y = 600 on the screen; 3 then 7 screen pixels below it, away from its
    // middle, where the selected connector shows a segment handle.
    click(&mut e, 700.0, 603.0);
    assert_eq!(sel(&e), ["k"]);
    click(&mut e, 700.0, 607.0);
    assert!(sel(&e).is_empty());
}

#[test]
fn a_click_inside_the_box_of_a_connector_away_from_its_line_reaches_the_shape_behind() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 300.0),
        shape("P", "postIt", None, (200.0, 250.0, 100.0, 100.0)),
        elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
    ]);
    assert_eq!(route_of(&e, "k"), Z);
    click(&mut e, 280.0, 300.0);
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn a_rectangle_that_holds_both_ends_takes_the_connector() {
    let mut e = slanted();
    drag(&mut e, (280.0, 280.0), (520.0, 420.0));
    assert_eq!(sel(&e), ["k"]);
}

#[test]
fn a_rectangle_that_holds_one_end_does_not_take_the_connector() {
    let mut e = slanted();
    drag(&mut e, (280.0, 280.0), (450.0, 420.0));
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

#[test]
fn a_lasso_that_holds_both_ends_takes_the_connector() {
    let mut e = slanted();
    let ctrl = board_core::Mods {
        ctrl: true,
        ..board_core::Mods::default()
    };
    with_mods(&mut e, "down", 280.0, 280.0, ctrl);
    for (x, y) in [(520.0, 280.0), (520.0, 420.0), (280.0, 420.0)] {
        with_mods(&mut e, "move", x, y, ctrl);
    }
    with_mods(&mut e, "up", 280.0, 420.0, ctrl);
    assert_eq!(sel(&e), ["k"]);
}

/// A lasso that crosses the line and holds one end only does not take the connector.
#[test]
fn a_lasso_that_holds_one_end_does_not_take_the_connector() {
    let mut e = slanted();
    let ctrl = board_core::Mods {
        ctrl: true,
        ..board_core::Mods::default()
    };
    with_mods(&mut e, "down", 280.0, 280.0, ctrl);
    for (x, y) in [(450.0, 280.0), (450.0, 420.0), (280.0, 420.0)] {
        with_mods(&mut e, "move", x, y, ctrl);
    }
    with_mods(&mut e, "up", 280.0, 420.0, ctrl);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

#[test]
fn shift_click_adds_a_connector_to_the_selection() {
    let mut e = editor_free(vec![
        shape("C", "crewBar", None, (100.0, 500.0, 200.0, 44.0)),
        elbow("k", at(300.0, 300.0), at(500.0, 300.0)),
    ]);
    click(&mut e, 200.0, 522.0);
    assert_eq!(sel(&e), ["C"]);
    shift_click(&mut e, 400.0, 302.0);
    assert_eq!(sel(&e), ["C", "k"]);
}

// ------------------------------------------------------------------ deletion
//
// Spec `shape-lifecycle`, "Deleting an element deletes the connectors attached to it".

/// Rectangles A, B and C in a row, joined by `k1` from A to B and `k2` from B to C.
fn three_joined() -> Editor {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 100.0),
        rect("C", 700.0, 100.0),
        elbow("k1", on("A", Anchor::Right), on("B", Anchor::Left)),
        elbow("k2", on("B", Anchor::Right), on("C", Anchor::Left)),
    ]);
    guides_off(&mut e);
    e
}

fn delete(e: &mut Editor) {
    key(e, "Delete", mods());
}

#[test]
fn deleting_an_element_deletes_its_connectors_in_one_step() {
    let mut e = three_joined();
    click(&mut e, 480.0, 180.0);
    assert_eq!(sel(&e), ["B"]);
    let steps = e.undo_count();
    delete(&mut e);
    assert_eq!(ids(&e), ["A", "C"]);
    assert_eq!(e.undo_count(), steps + 1);
    assert!(sel(&e).is_empty());
    assert_eq!(e.document().page_invariants(), Ok(()));
}

#[test]
fn undo_gives_back_the_element_and_its_connectors() {
    let mut e = three_joined();
    let before = e.document().shapes.clone();
    click(&mut e, 480.0, 180.0);
    delete(&mut e);
    undo(&mut e);
    assert_eq!(e.document().shapes, before);
    redo(&mut e);
    assert_eq!(ids(&e), ["A", "C"]);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

#[test]
fn deleting_a_container_deletes_the_connectors_of_its_members() {
    let mut e = editor_free(vec![
        shape("B", "base", None, (100.0, 100.0, 600.0, 400.0)),
        shape("C1", "crewBar", Some("B"), (200.0, 250.0, 100.0, 44.0)),
        shape("C2", "crewBar", Some("B"), (450.0, 250.0, 100.0, 44.0)),
        shape("P", "postIt", None, (900.0, 200.0, 200.0, 200.0)),
        elbow("k1", on("C1", Anchor::Right), on("C2", Anchor::Left)),
        elbow("k2", on("C2", Anchor::Right), on("P", Anchor::Left)),
    ]);
    click(&mut e, 400.0, 450.0);
    assert_eq!(sel(&e), ["B"]);
    let steps = e.undo_count();
    delete(&mut e);
    assert_eq!(ids(&e), ["P"]);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

#[test]
fn a_connector_is_deleted_alone() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    let rects: Vec<_> = ["A", "B"].iter().map(|id| get(&e, id).clone()).collect();
    click(&mut e, 330.0, 250.0);
    assert_eq!(sel(&e), ["k"]);
    key(&mut e, "Backspace", mods());
    assert_eq!(ids(&e), ["A", "B"]);
    assert_eq!(get(&e, "A"), &rects[0]);
    assert_eq!(get(&e, "B"), &rects[1]);
    undo(&mut e);
    let c = connector_of(&e, "k");
    assert!(c.from.shape.is_some() && c.to.shape.is_some());
    assert_eq!(route_of(&e, "k"), Z);
}

#[test]
fn a_connector_deleted_with_both_its_elements_is_deleted_once() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    drag(&mut e, (90.0, 90.0), (570.0, 410.0));
    assert_eq!(sel(&e).len(), 3);
    let steps = e.undo_count();
    delete(&mut e);
    assert!(ids(&e).is_empty());
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(ids(&e), ["A", "B", "k"]);
    let c = connector_of(&e, "k");
    assert!(c.from.shape.is_some() && c.to.shape.is_some());
}

#[test]
fn a_free_end_over_a_deleted_element_keeps_its_connector() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        shape("P", "postIt", None, (500.0, 300.0, 200.0, 200.0)),
        elbow("k", on("A", Anchor::Right), at(600.0, 400.0)),
    ]);
    click(&mut e, 650.0, 350.0);
    assert_eq!(sel(&e), ["P"]);
    delete(&mut e);
    assert_eq!(ids(&e), ["A", "k"]);
    let c = connector_of(&e, "k");
    assert_eq!(c.from.shape.as_ref().map(|s| s.0.as_str()), Some("A"));
    assert_eq!(point_of(&c.to), (600.0, 400.0));
}

// ------------------------------------------------------------------ copies and pages
//
// Spec `clipboard`, "A copied connector keeps the attachments it can"; spec `pages`, "A connector
// belongs to the page of its elements".

fn paste_at(e: &mut Editor, fragment: &board_core::Fragment, x: f64, y: f64) {
    e.handle(Input::Paste {
        fragment: fragment.clone(),
        x,
        y,
        t: 0.0,
    });
}

/// The ids that the document holds now and not in `before`, in paint order.
fn added(e: &Editor, before: &[String]) -> Vec<String> {
    ids(e)
        .into_iter()
        .filter(|id| !before.contains(id))
        .collect()
}

/// The shape an end is attached to, or `None` for a free end.
fn target(end: &board_core::End) -> Option<String> {
    end.shape.as_ref().map(|s| s.0.clone())
}

/// The connector among `ids`.
fn connector_among(e: &Editor, ids: &[String]) -> String {
    ids.iter()
        .find(|id| get(e, id).kind.as_str() == "connector")
        .cloned()
        .expect("a connector")
}

/// Selects A, B and k of `joined` by a rectangle.
fn select_all_three(e: &mut Editor) {
    drag(e, (90.0, 90.0), (570.0, 410.0));
    assert_eq!(sel(e).len(), 3);
}

#[test]
fn a_duplicate_of_two_joined_elements_and_their_connector_stays_joined() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    select_all_three(&mut e);
    let before = ids(&e);
    let original = get(&e, "k").clone();
    key(&mut e, "d", accel());
    let new = added(&e, &before);
    assert_eq!(new.len(), 3);
    let k = connector_among(&e, &new);
    let c = connector_of(&e, &k);
    let (from, to) = (target(&c.from).unwrap(), target(&c.to).unwrap());
    assert!(new.contains(&from) && new.contains(&to));
    assert_eq!(
        (c.from.anchor, c.to.anchor),
        (Some(Anchor::Right), Some(Anchor::Left))
    );
    let moved: Vec<(f64, f64)> = Z.iter().map(|p| (p.0 + 24.0, p.1 + 24.0)).collect();
    assert_eq!(route_of(&e, &k), moved);
    assert_eq!(get(&e, "k"), &original);
}

#[test]
fn a_connector_duplicated_alone_has_free_ends() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    click(&mut e, 330.0, 250.0);
    assert_eq!(sel(&e), ["k"]);
    let before = ids(&e);
    key(&mut e, "d", accel());
    let new = added(&e, &before);
    assert_eq!(new.len(), 1, "no rectangle added");
    let c = connector_of(&e, &new[0]);
    assert_eq!((target(&c.from), target(&c.to)), (None, None));
    assert_eq!(point_of(&c.from), (284.0, 174.0));
    assert_eq!(point_of(&c.to), (424.0, 374.0));
}

#[test]
fn a_copy_of_a_connector_with_one_of_its_elements_keeps_that_end() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 330.0, 250.0);
    assert_eq!(sel(&e), ["A", "k"]);
    let fragment = e.copy_fragment().expect("a copy");
    let before = ids(&e);
    paste_at(&mut e, &fragment, 1000.0, 1000.0);
    let new = added(&e, &before);
    assert_eq!(new.len(), 2);
    let a = new
        .iter()
        .find(|id| get(&e, id).kind.as_str() == "shapeRect")
        .unwrap();
    let k = connector_among(&e, &new);
    let c = connector_of(&e, &k);
    assert_eq!(target(&c.from).as_deref(), Some(a.as_str()));
    let dx = get(&e, a).x - 100.0;
    let dy = get(&e, a).y - 100.0;
    assert_eq!(point_of(&c.from), (260.0 + dx, 150.0 + dy));
    assert_eq!(target(&c.to), None);
    assert_eq!(point_of(&c.to), (400.0 + dx, 350.0 + dy));
}

#[test]
fn copying_joined_shapes_copies_no_connector() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 480.0, 350.0);
    assert_eq!(sel(&e), ["A", "B"]);
    let fragment = e.copy_fragment().expect("a copy");
    let before = ids(&e);
    paste_at(&mut e, &fragment, 1000.0, 1000.0);
    let new = added(&e, &before);
    assert_eq!(new.len(), 2);
    assert!(
        new.iter()
            .all(|id| get(&e, id).kind.as_str() == "shapeRect")
    );
}

#[test]
fn a_copy_pasted_on_another_page_keeps_its_attachments() {
    let mut e = paged_editor(
        vec![
            rect("A", 100.0, 100.0),
            rect("B", 400.0, 300.0),
            elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
        ],
        vec![page("page-5", "Page 2", Vec::new())],
        6,
    );
    guides_off(&mut e);
    select_all_three(&mut e);
    let fragment = e.copy_fragment().expect("a copy");
    let first = e.document().shapes.clone();
    switch(&mut e, "page-5");
    paste_at(&mut e, &fragment, 600.0, 400.0);
    let new = ids(&e);
    assert_eq!(new.len(), 3);
    assert!(new.iter().all(|id| !["A", "B", "k"].contains(&id.as_str())));
    let k = connector_among(&e, &new);
    let c = connector_of(&e, &k);
    let (from, to) = (target(&c.from).unwrap(), target(&c.to).unwrap());
    assert!(new.contains(&from) && new.contains(&to));
    assert_eq!(e.document().page_invariants(), Ok(()));
    switch(&mut e, "page-0");
    assert_eq!(e.document().shapes, first);
}

#[test]
fn a_cut_deletes_the_connectors_of_the_cut_shapes() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    let fragment = e.copy_fragment().expect("a copy");
    let steps = e.undo_count();
    // The cut of the page: the copy, then the deletion of the selection.
    e.handle(Input::DeleteSelection { t: 0.0 });
    assert_eq!(ids(&e), ["B"]);
    assert_eq!(e.undo_count(), steps + 1);
    let before = ids(&e);
    paste_at(&mut e, &fragment, 1000.0, 1000.0);
    let new = added(&e, &before);
    assert_eq!(new.len(), 1);
    assert_eq!(get(&e, &new[0]).kind.as_str(), "shapeRect");
}

#[test]
fn an_alt_drag_of_joined_elements_keeps_them_joined() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    select_all_three(&mut e);
    let originals: Vec<_> = ["A", "B", "k"]
        .iter()
        .map(|id| get(&e, id).clone())
        .collect();
    let before = ids(&e);
    let steps = e.undo_count();
    let alt = board_core::Mods {
        alt: true,
        ..board_core::Mods::default()
    };
    with_mods(&mut e, "down", 180.0, 150.0, alt);
    for i in 1..=10 {
        with_mods(&mut e, "move", 180.0 + 20.0 * f64::from(i), 150.0, alt);
    }
    with_mods(&mut e, "up", 380.0, 150.0, alt);
    let new = added(&e, &before);
    assert_eq!(new.len(), 3);
    let k = connector_among(&e, &new);
    let c = connector_of(&e, &k);
    let (from, to) = (target(&c.from).unwrap(), target(&c.to).unwrap());
    assert!(new.contains(&from) && new.contains(&to));
    let now: Vec<_> = ["A", "B", "k"]
        .iter()
        .map(|id| get(&e, id).clone())
        .collect();
    assert_eq!(now, originals);
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(ids(&e), before);
}

#[test]
fn an_end_that_names_no_copied_shape_is_pasted_free() {
    let mut e = editor_free(Vec::new());
    let mut k = elbow("c0", at(300.0, 300.0), at(500.0, 400.0));
    if let Some(c) = k.connector.as_mut() {
        c.to.shape = Some(board_core::ShapeId::new("c9"));
        c.to.anchor = Some(Anchor::Left);
    }
    k.x = 300.0;
    k.y = 300.0;
    k.w = 200.0;
    k.h = 100.0;
    let fragment = board_core::Fragment {
        shapes: vec![k],
        groups: Vec::new(),
    };
    // The copy is centred on (600, 600): its box of 200 by 100 moves by (200, 250).
    paste_at(&mut e, &fragment, 600.0, 600.0);
    let new = ids(&e);
    assert_eq!(new.len(), 1);
    let c = connector_of(&e, &new[0]);
    assert_eq!(target(&c.to), None);
    assert_eq!(c.to.anchor, None);
    assert_eq!(point_of(&c.to), (700.0, 650.0));
    assert_eq!(point_of(&c.from), (500.0, 550.0));
    assert_eq!(e.document().page_invariants(), Ok(()));
}

#[test]
fn duplicating_a_page_keeps_the_connectors_attached_to_the_copies() {
    let mut e = paged_editor(
        vec![
            rect("A", 100.0, 100.0),
            rect("B", 400.0, 300.0),
            elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
            elbow("f", at(300.0, 600.0), at(500.0, 700.0)),
        ],
        Vec::new(),
        6,
    );
    let first = e.document().shapes.clone();
    duplicate_page(&mut e, "page-0", None);
    let copy = ids(&e);
    assert_eq!(copy.len(), 4);
    assert!(
        copy.iter()
            .all(|id| !["A", "B", "k", "f"].contains(&id.as_str()))
    );
    let k = &copy[2];
    let c = connector_of(&e, k);
    assert_eq!(target(&c.from).as_deref(), Some(copy[0].as_str()));
    assert_eq!(target(&c.to).as_deref(), Some(copy[1].as_str()));
    let f = connector_of(&e, &copy[3]);
    assert_eq!(
        (point_of(&f.from), point_of(&f.to)),
        ((300.0, 600.0), (500.0, 700.0))
    );
    assert_eq!(e.document().page_invariants(), Ok(()));
    switch(&mut e, "page-0");
    assert_eq!(e.document().shapes, first);
}

#[test]
fn undoing_a_page_duplicate_removes_its_connectors() {
    let mut e = paged_editor(
        vec![
            rect("A", 100.0, 100.0),
            rect("B", 400.0, 300.0),
            elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
        ],
        Vec::new(),
        6,
    );
    let first = e.document().shapes.clone();
    duplicate_page(&mut e, "page-0", None);
    assert_eq!(e.document().pages.len(), 2);
    undo(&mut e);
    assert_eq!(e.document().pages.len(), 1);
    assert_eq!(e.document().shapes, first);
    assert_eq!(e.document().page_invariants(), Ok(()));
}

// ------------------------------------------------------------------ groups and composition
//
// Spec `groups`, "A connector is grouped like any shape"; spec `selection-composition`, "The
// composition commands leave the connectors aside".

/// An editor on `shapes` with one group `g` of the shapes named, the guides off.
fn grouped(shapes: Vec<board_core::Shape>, members: &[&str]) -> Editor {
    let shapes = shapes
        .into_iter()
        .map(|mut s| {
            if members.contains(&s.id.0.as_str()) {
                s.group = Some(board_core::GroupId::new("g"));
            }
            s
        })
        .collect();
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        groups: vec![board_core::Group {
            id: board_core::GroupId::new("g"),
            parent: None,
        }],
        settings: Settings {
            non_overlap: false,
            ..Settings::default()
        },
        ..Document::default()
    });
    guides_off(&mut e);
    e
}

fn compose(e: &mut Editor, command: board_core::ComposeCommand) {
    e.handle(Input::Compose {
        command,
        text_mins: Vec::new(),
        t: 0.0,
    });
}

#[test]
fn a_connector_grouped_with_its_elements_moves_with_them() {
    let mut e = grouped(
        vec![
            rect("A", 100.0, 100.0),
            rect("B", 400.0, 300.0),
            elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
        ],
        &["A", "B", "k"],
    );
    drag(&mut e, (180.0, 150.0), (260.0, 150.0));
    assert_eq!(pos(&e, "A"), (180.0, 100.0));
    assert_eq!(pos(&e, "B"), (480.0, 300.0));
    let moved: Vec<(f64, f64)> = Z.iter().map(|p| (p.0 + 80.0, p.1)).collect();
    assert_eq!(route_of(&e, "k"), moved);
    let c = connector_of(&e, "k");
    assert!(c.from.shape.is_some() && c.to.shape.is_some());
    undo(&mut e);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(route_of(&e, "k"), Z);
}

#[test]
fn a_click_on_a_grouped_connector_selects_its_group() {
    let mut e = grouped(
        vec![
            shape("C", "crewBar", None, (100.0, 500.0, 200.0, 44.0)),
            elbow("k", at(300.0, 300.0), at(500.0, 300.0)),
        ],
        &["C", "k"],
    );
    click(&mut e, 400.0, 302.0);
    let mut s = sel(&e);
    s.sort();
    assert_eq!(s, ["C", "k"]);
}

#[test]
fn an_end_attached_outside_the_group_stays_on_its_element() {
    let mut e = grouped(
        vec![
            rect("A", 100.0, 100.0),
            rect("B", 400.0, 300.0),
            elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
        ],
        &["A", "k"],
    );
    drag(&mut e, (180.0, 150.0), (180.0, 250.0));
    assert_eq!(pos(&e, "A"), (100.0, 200.0));
    assert_eq!(pos(&e, "B"), (400.0, 300.0));
    let c = connector_of(&e, "k");
    assert_eq!(point_of(&c.from), (260.0, 250.0));
    assert_eq!(point_of(&c.to), (400.0, 350.0));
    assert!(c.from.shape.is_some() && c.to.shape.is_some());
}

#[test]
fn a_connector_is_never_the_reference() {
    let mut e = editor_free(vec![
        elbow("k", at(300.0, 300.0), at(500.0, 300.0)),
        shape("CA", "crewBar", None, (100.0, 500.0, 200.0, 44.0)),
        shape("CB", "crewBar", None, (400.0, 600.0, 200.0, 44.0)),
    ]);
    click(&mut e, 400.0, 302.0);
    shift_click(&mut e, 200.0, 522.0);
    shift_click(&mut e, 500.0, 622.0);
    assert_eq!(sel(&e), ["k", "CA", "CB"]);
    compose(&mut e, board_core::ComposeCommand::AlignLeft);
    assert_eq!(pos(&e, "CA"), (100.0, 500.0));
    assert_eq!(pos(&e, "CB"), (100.0, 600.0));
    assert_eq!(route_of(&e, "k"), [(300.0, 300.0), (500.0, 300.0)]);
}

#[test]
fn an_aligned_element_takes_its_connector_along() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 480.0, 350.0);
    assert_eq!(sel(&e), ["A", "B"]);
    let steps = e.undo_count();
    compose(&mut e, board_core::ComposeCommand::AlignTop);
    assert_eq!(pos(&e, "B"), (400.0, 100.0));
    assert_eq!(point_of(&connector_of(&e, "k").to), (400.0, 150.0));
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(pos(&e, "B"), (400.0, 300.0));
    assert_eq!(route_of(&e, "k"), Z);
}

#[test]
fn same_width_does_not_resize_a_connector() {
    let mut e = editor_free(vec![
        shape("CA", "crewBar", None, (100.0, 500.0, 300.0, 44.0)),
        elbow("k", at(300.0, 300.0), at(500.0, 400.0)),
        shape("CB", "crewBar", None, (500.0, 600.0, 200.0, 44.0)),
    ]);
    let before = connector_of(&e, "k");
    click(&mut e, 250.0, 522.0);
    shift_click(&mut e, 400.0, 302.0);
    shift_click(&mut e, 600.0, 622.0);
    assert_eq!(sel(&e), ["CA", "k", "CB"]);
    compose(&mut e, board_core::ComposeCommand::SameWidth);
    assert_eq!(get(&e, "CB").w, 300.0);
    assert_eq!(connector_of(&e, "k"), before);
}

/// The composition commands leave the connectors aside: a connector selected first is never the
/// reference of Same width either, its box being its route.
#[test]
fn same_width_takes_the_first_unit_that_is_not_a_connector() {
    let mut e = editor_free(vec![
        elbow("k", at(300.0, 300.0), at(500.0, 400.0)),
        shape("CA", "crewBar", None, (100.0, 500.0, 300.0, 44.0)),
        shape("CB", "crewBar", None, (500.0, 600.0, 200.0, 44.0)),
    ]);
    click(&mut e, 400.0, 302.0);
    shift_click(&mut e, 250.0, 522.0);
    shift_click(&mut e, 600.0, 622.0);
    assert_eq!(sel(&e), ["k", "CA", "CB"]);
    compose(&mut e, board_core::ComposeCommand::SameWidth);
    assert_eq!(get(&e, "CA").w, 300.0);
    assert_eq!(get(&e, "CB").w, 300.0);
}

// ------------------------------------------------------------------ the free stack
//
// Spec `stacking-order`, "The free elements form one stack above every unFIX element" and "A
// connector takes its place in the free stack by its line".

fn arrange(e: &mut Editor, command: board_core::StackCommand) {
    e.handle(Input::Arrange { command, t: 0.0 });
}

#[test]
fn bring_forward_passes_the_free_element_the_line_crosses() {
    // A: an L from (100, 100) to (500, 500); B inside its box, away from its line; C on its line.
    let mut e = editor_free(vec![
        elbow("A", at(100.0, 100.0), at(500.0, 500.0)),
        shape("B", "postIt", None, (150.0, 250.0, 100.0, 100.0)),
        shape("C", "postIt", None, (450.0, 250.0, 100.0, 100.0)),
    ]);
    assert_eq!(
        route_of(&e, "A"),
        [(100.0, 100.0), (500.0, 100.0), (500.0, 500.0)]
    );
    click(&mut e, 300.0, 100.0);
    assert_eq!(sel(&e), ["A"]);
    arrange(&mut e, board_core::StackCommand::BringForward);
    assert_eq!(ids(&e), ["B", "C", "A"]);
}

#[test]
fn a_connector_shares_the_free_stack() {
    let mut e = editor_free(vec![
        shape("C1", "crewBar", None, (100.0, 100.0, 200.0, 44.0)),
        shape("C2", "crewBar", None, (600.0, 100.0, 200.0, 44.0)),
        elbow("k", on("C1", Anchor::Right), on("C2", Anchor::Left)),
        shape("P", "postIt", None, (380.0, 60.0, 100.0, 100.0)),
    ]);
    guides_off(&mut e);
    create(&mut e, "crewBar", 350.0, 122.0);
    let third = ids(&e)
        .into_iter()
        .find(|id| !["C1", "C2", "k", "P"].contains(&id.as_str()))
        .expect("the third bar");
    let order = ids(&e);
    let at = |id: &str| order.iter().position(|x| x == id).unwrap();
    assert!(at("k") > at("C1") && at("k") > at("C2") && at(&third) < at("k"));
    assert!(at("k") < at("P"));
    // Where the line crosses the third bar, away from the Post-it (at 380 to 480).
    let bar = get(&e, &third).clone();
    assert!(bar.x < 330.0 && bar.x + bar.w > 330.0 && bar.y < 122.0 && bar.y + bar.h > 122.0);
    click(&mut e, 330.0, 122.0);
    assert_eq!(sel(&e), ["k"]);
}

#[test]
fn a_connector_keeps_its_place_in_the_stack_when_its_route_changes() {
    let mut e = joined((400.0, 300.0), Anchor::Left);
    e.handle(Input::Arrange {
        command: board_core::StackCommand::SendToBack,
        t: 0.0,
    });
    let mut with_note = e.document().shapes.clone();
    with_note.push(shape("P", "postIt", None, (900.0, 100.0, 100.0, 100.0)));
    let mut e = editor_free(with_note);
    guides_off(&mut e);
    let before = ids(&e);
    drag(&mut e, (480.0, 350.0), (480.0, 450.0));
    assert_ne!(route_of(&e, "k"), Z);
    assert_eq!(ids(&e), before);
}

// ------------------------------------------------------------------ curve (change `connector-style`)
//
// Spec `connectors`, "The curve route leaves each anchor perpendicular to its side" (design D3).

/// Rectangles A at (100, 100) and B at `b`, joined by a curve connector `k` from the right anchor
/// of A to the `to` anchor of B.
fn curved(b: (f64, f64), to: Anchor) -> Editor {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", b.0, b.1),
        connector("k", on("A", Anchor::Right), on("B", to), Route::Curve),
    ]);
    guides_off(&mut e);
    e
}

/// The facing curve of the scenarios: from the right anchor of A to the left anchor of B at
/// (380, 260).
const S: [(f64, f64); 4] = [
    (260.0, 150.0),
    (360.0, 150.0),
    (280.0, 310.0),
    (380.0, 310.0),
];

fn assert_near(actual: &[(f64, f64)], expected: &[(f64, f64)]) {
    assert!(
        actual.len() == expected.len()
            && actual
                .iter()
                .zip(expected)
                .all(|(a, e)| (a.0 - e.0).abs() <= 0.01 && (a.1 - e.1).abs() <= 0.01),
        "route {actual:?}, expected {expected:?}"
    );
}

/// The curve route leaves each anchor perpendicular to its side › The curve leaves the anchors
/// perpendicular.
#[test]
fn the_curve_leaves_the_anchors_perpendicular() {
    let e = curved((380.0, 260.0), Anchor::Left);
    assert_eq!(route_of(&e, "k"), S);
}

/// The curve route leaves each anchor perpendicular to its side › The curve leaves a turned anchor
/// along its turned direction.
#[test]
fn the_curve_leaves_a_turned_anchor_along_its_turned_direction() {
    // A rectangle of 160 by 100 at (100, 100) turned by 30 degrees about its centre (180, 150).
    let origin = board_core::rotation::origin_about(
        board_core::Pt { x: 180.0, y: 150.0 },
        160.0,
        100.0,
        30.0,
    );
    let mut a = shape("A", "shapeRect", None, (origin.x, origin.y, 160.0, 100.0));
    a.angle = Some(30.0);
    let mut e = editor_free(vec![
        a,
        connector("k", on("A", Anchor::Top), at(405.0, 106.70), Route::Curve),
    ]);
    guides_off(&mut e);
    let r = route_of(&e, "k");
    assert_near(&r[..2], &[(205.0, 106.70), (255.0, 20.10)]);
}

/// The curve route leaves each anchor perpendicular to its side › A free end of a curve pulls
/// towards the other end.
#[test]
fn a_free_end_of_a_curve_pulls_towards_the_other_end() {
    let e = editor_free(vec![
        rect("A", 100.0, 100.0),
        connector("k", on("A", Anchor::Right), at(460.0, 300.0), Route::Curve),
    ]);
    assert_eq!(
        route_of(&e, "k"),
        [
            (260.0, 150.0),
            (385.0, 150.0),
            (360.0, 225.0),
            (460.0, 300.0)
        ]
    );
}

/// The curve route leaves each anchor perpendicular to its side › Two free ends give a straight
/// curve.
#[test]
fn two_free_ends_give_a_straight_curve() {
    let e = editor_free(vec![connector(
        "k",
        at(300.0, 300.0),
        at(500.0, 300.0),
        Route::Curve,
    )]);
    assert_eq!(
        route_of(&e, "k"),
        [
            (300.0, 300.0),
            (400.0, 300.0),
            (400.0, 300.0),
            (500.0, 300.0)
        ]
    );
}

/// The curve route leaves each anchor perpendicular to its side › The pull of the curve is clamped.
#[test]
fn the_pull_of_the_curve_is_clamped() {
    let e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 1060.0, 100.0),
        connector(
            "long",
            on("A", Anchor::Right),
            on("B", Anchor::Left),
            Route::Curve,
        ),
        connector(
            "short",
            on("A", Anchor::Right),
            at(270.0, 150.0),
            Route::Curve,
        ),
    ]);
    assert_eq!(
        route_of(&e, "long"),
        [
            (260.0, 150.0),
            (460.0, 150.0),
            (860.0, 150.0),
            (1060.0, 150.0)
        ],
        "a pull of 200, not 400"
    );
    assert_eq!(
        route_of(&e, "short"),
        [
            (260.0, 150.0),
            (280.0, 150.0),
            (250.0, 150.0),
            (270.0, 150.0)
        ],
        "a pull of 20, not 5"
    );
}

/// The curve route leaves each anchor perpendicular to its side: the route is the same each time
/// for the same input (design D3).
#[test]
fn the_curve_is_the_same_each_time() {
    let bits = |e: &Editor| -> Vec<(u64, u64)> {
        connector_of(e, "k")
            .points
            .iter()
            .map(|p| (p[0].to_bits(), p[1].to_bits()))
            .collect()
    };
    let first = curved((380.0, 260.0), Anchor::Left);
    let second = curved((380.0, 260.0), Anchor::Left);
    assert_eq!(bits(&first).len(), 4);
    assert_eq!(bits(&first), bits(&second));
}

/// The curve route leaves each anchor perpendicular to its side › The box of a curve holds the
/// curve and not its control points.
#[test]
fn the_box_of_a_curve_holds_the_curve_and_not_its_control_points() {
    let e = curved((100.0, 300.0), Anchor::Right);
    assert_eq!(
        route_of(&e, "k"),
        [
            (260.0, 150.0),
            (360.0, 150.0),
            (360.0, 350.0),
            (260.0, 350.0)
        ]
    );
    let s = get(&e, "k");
    let r = |v: f64| (v * 1000.0).round() / 1000.0;
    assert_eq!(
        (r(s.x), r(s.y), r(s.x + s.w), r(s.y + s.h)),
        (260.0, 150.0, 335.0, 350.0)
    );
}

/// The curve route leaves each anchor perpendicular to its side › A curve is hit along its length.
#[test]
fn a_curve_is_hit_along_its_length() {
    let mut e = curved((380.0, 260.0), Anchor::Left);
    click(&mut e, 307.0, 175.0);
    assert_eq!(sel(&e), ["k"], "a click on the curve");
    click(&mut e, 700.0, 600.0);
    assert!(sel(&e).is_empty());
    click(&mut e, 307.0, 212.0);
    assert!(
        sel(&e).is_empty(),
        "a click on the chord, about 11 units from the curve"
    );
}

/// The curve route leaves each anchor perpendicular to its side › A curve follows a moved element.
#[test]
fn a_curve_follows_a_moved_element() {
    let mut e = curved((380.0, 260.0), Anchor::Left);
    drag_without_release(&mut e, (460.0, 310.0), (460.0, 410.0));
    let r = route_of(&e, "k");
    assert_eq!(r[3], (380.0, 410.0), "before the release");
    assert_eq!(
        r[2].1, 410.0,
        "the second control point on the horizontal of the end"
    );
    assert!(r[2].0 < 380.0, "to the left of the end: {r:?}");
    up(&mut e, 460.0, 410.0);
    undo(&mut e);
    assert_eq!(route_of(&e, "k"), S);
}

/// The style of a connector is copied, saved and opened with it: a drag of its line, a move of its
/// element and an undo keep the heads (design D2, the literals of the settle and the move).
#[test]
fn moving_and_settling_keep_the_heads() {
    let mut k = elbow("k", on("A", Anchor::Right), at(600.0, 400.0));
    if let Some(c) = k.connector.as_mut() {
        c.start_head = Some(board_core::Head::Circle);
        c.end_head = Some(board_core::Head::None);
    }
    let mut e = editor_free(vec![rect("A", 100.0, 100.0), k]);
    guides_off(&mut e);
    let heads = |e: &Editor| {
        let c = connector_of(e, "k");
        (c.start_head, c.end_head)
    };
    let set = (Some(board_core::Head::Circle), Some(board_core::Head::None));
    assert_eq!(heads(&e), set, "after the settle of the seed");
    drag(&mut e, (400.0, 150.0), (400.0, 250.0));
    assert_eq!(point_of(&connector_of(&e, "k").to), (600.0, 500.0));
    assert_eq!(heads(&e), set, "after a drag of its line");
    drag(&mut e, (180.0, 150.0), (180.0, 250.0));
    assert_eq!(pos(&e, "A"), (100.0, 200.0));
    assert_eq!(heads(&e), set, "after a move of its element");
    undo(&mut e);
    assert_eq!(heads(&e), set, "after an undo");
}

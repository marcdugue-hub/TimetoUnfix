//! Spec `connectors` (change `connectors-draw`), with the deltas of `board-interaction`,
//! `shape-resize`, `rotation` and `selection-composition`: the connection handles of the only
//! selected connectable shape, drawing a connector from them, the snap of a dragged end, moving an
//! end by its end handle, and the one undo step of each gesture. Black-box tests through the
//! editor, with the camera at 100 % on the origin unless a test zooms, so a screen point is a
//! document point.

mod common;

use board_core::{Anchor, Delta, Document, Editor, Input, Mods, Settings};
use common::*;

/// The connection handles of a delta, `(shape, anchor, x, y)`, the point rounded to a thousandth.
fn handles_in(d: &Delta) -> Vec<(String, Anchor, f64, f64)> {
    d.connection_handles
        .iter()
        .map(|h| (h.id.0.clone(), h.anchor, round(h.x), round(h.y)))
        .collect()
}

/// The connection handles the editor offers now.
fn handles(e: &mut Editor) -> Vec<(String, Anchor, f64, f64)> {
    let d = e.full_delta();
    handles_in(&d)
}

fn round(v: f64) -> f64 {
    (v * 1000.0).round() / 1000.0
}

/// The four handles of `id` at the points given, top, right, bottom, left.
fn four(id: &str, points: [(f64, f64); 4]) -> Vec<(String, Anchor, f64, f64)> {
    [Anchor::Top, Anchor::Right, Anchor::Bottom, Anchor::Left]
        .into_iter()
        .zip(points)
        .map(|(a, (x, y))| (id.to_owned(), a, x, y))
        .collect()
}

/// The handles of the rectangle A of 160 by 100 at (100, 100), at 100 % zoom.
const A_HANDLES: [(f64, f64); 4] = [(180.0, 86.0), (274.0, 150.0), (180.0, 214.0), (86.0, 150.0)];

/// A rectangle A of 160 by 100 at (100, 100), alone on an editor with the rules, the guides and
/// the magnet off.
fn rect_a() -> Editor {
    let mut e = editor_free(vec![rect("A", 100.0, 100.0)]);
    guides_off(&mut e);
    e
}

/// A click at `t` milliseconds, so that two clicks a second apart are not a double click.
fn click_at(e: &mut Editor, x: f64, y: f64, t: f64) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: mods(),
        t,
    });
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: mods(),
        t,
    });
}

/// Selects every shape of the page (Cmd/Ctrl+A).
fn select_all(e: &mut Editor) {
    key(e, "a", accel());
}

// ------------------------------------------------------------------ the handles

/// A selected element shows four connection handles › The handles sit just outside the middles of
/// the sides.
#[test]
fn the_handles_sit_just_outside_the_middles_of_the_sides() {
    let mut e = rect_a();
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(handles(&mut e), four("A", A_HANDLES));
}

/// A selected element shows four connection handles › The handles keep their size and their
/// distance at every zoom.
#[test]
fn the_handles_keep_their_size_and_their_distance_at_every_zoom() {
    let mut e = rect_a();
    e.handle(Input::ZoomTo {
        level: 2.0,
        x: 0.0,
        y: 0.0,
        t: 0.0,
    });
    let (x, y) = e.to_screen(180.0, 150.0);
    click(&mut e, x, y);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(
        handles(&mut e),
        four(
            "A",
            [(180.0, 93.0), (267.0, 150.0), (180.0, 207.0), (93.0, 150.0)]
        )
    );
}

/// A selected element shows four connection handles › Every connectable kind shows the handles.
#[test]
fn every_connectable_kind_shows_the_handles() {
    let kinds = [
        ("baseStronglyAligned", 400.0, 300.0),
        ("turfTeamOfTeams", 400.0, 300.0),
        ("crewBar", 300.0, 44.0),
        ("forumProduct", 300.0, 200.0),
        ("shapeOval", 160.0, 100.0),
        ("shapeRect", 160.0, 100.0),
        ("shapeDiamond", 160.0, 100.0),
        ("shapeTriangle", 120.0, 104.0),
        ("image", 200.0, 150.0),
        ("postIt", 200.0, 200.0),
        ("text", 200.0, 40.0),
        ("card", 200.0, 280.0),
    ];
    for (kind, w, h) in kinds {
        let mut e = editor_free(vec![shape("s", kind, None, (100.0, 100.0, w, h))]);
        select_all(&mut e);
        assert_eq!(sel(&e), ["s"], "{kind}");
        let got = handles(&mut e);
        assert_eq!(got.len(), 4, "{kind}: {got:?}");
        assert!(got.iter().all(|h| h.0 == "s"), "{kind}: {got:?}");
    }
}

/// A selected element shows four connection handles › The small markers show no connection handle.
#[test]
fn the_small_markers_show_no_connection_handle() {
    let kinds = [
        ("base", 64.0, 64.0),
        ("avatarSmiling", 48.0, 48.0),
        ("starMaintenance", 40.0, 40.0),
        ("lifecycleBadge", 40.0, 40.0),
        ("teamSteady", 60.0, 60.0),
    ];
    for (kind, w, h) in kinds {
        let mut e = editor_free(vec![shape("s", kind, None, (100.0, 100.0, w, h))]);
        select_all(&mut e);
        assert_eq!(sel(&e), ["s"], "{kind}");
        assert_eq!(handles(&mut e), [], "{kind}");
    }
}

/// A selected element shows four connection handles › The legend and a connector show no
/// connection handle.
#[test]
fn the_legend_and_a_connector_show_no_connection_handle() {
    let mut e = editor_free(vec![shape(
        "L",
        "legend",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    select_all(&mut e);
    assert_eq!(sel(&e), ["L"]);
    assert_eq!(handles(&mut e), []);
    let mut e = editor_free(vec![elbow("k", at(300.0, 300.0), at(500.0, 400.0))]);
    select_all(&mut e);
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(handles(&mut e), []);
}

/// A selected element shows four connection handles › The handles go with a deleted element.
#[test]
fn the_handles_go_with_a_deleted_element() {
    let mut e = rect_a();
    click(&mut e, 180.0, 150.0);
    assert_eq!(handles(&mut e).len(), 4, "before the deletion");
    let d = e.handle(Input::KeyDown {
        key: "Delete".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(handles_in(&d), []);
}

/// A selected element shows four connection handles › The handles go with a Base reduced to a
/// marker.
#[test]
fn the_handles_go_with_a_base_reduced_to_a_marker() {
    let mut e = editor_free(vec![shape("B", "base", None, (100.0, 100.0, 416.0, 400.0))]);
    click(&mut e, 300.0, 450.0);
    assert_eq!(sel(&e), ["B"]);
    assert_eq!(handles(&mut e).len(), 4, "before the reduction");
    let d = e.handle(Input::ReduceToMarker { t: 0.0 });
    assert_eq!(handles_in(&d), []);
    assert_eq!(sel(&e), ["B"]);
}

/// A selected element shows four connection handles › The handles stay on their page.
#[test]
fn the_handles_stay_on_their_page() {
    let mut e = paged_editor(
        vec![rect("A", 100.0, 100.0)],
        vec![page("page-5", "Page 2", Vec::new())],
        6,
    );
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    let d = switch(&mut e, "page-5");
    assert_eq!(handles_in(&d), [], "on the second page");
    let d = switch(&mut e, "page-0");
    assert_eq!(handles_in(&d), four("A", A_HANDLES), "back on the first");
}

/// A selected element shows four connection handles › The handles hide while the text is open.
#[test]
fn the_handles_hide_while_the_text_is_open() {
    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    let d = e.handle(Input::KeyDown {
        key: "Enter".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(d.editing.as_ref().map(|i| i.0.as_str()), Some("P"));
    assert_eq!(handles_in(&d), [], "while the text is open");
    // Escape is handled by the text editor of the page, which ends the session with the text.
    let d = e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    assert_eq!(d.editing, None);
    assert_eq!(handles_in(&d).len(), 4, "after the edit mode");
}

/// A selected element shows four connection handles › The handles hide while the element is
/// dragged.
#[test]
fn the_handles_hide_while_the_element_is_dragged() {
    let mut e = rect_a();
    click(&mut e, 180.0, 150.0);
    down(&mut e, 180.0, 150.0);
    let mut during = Vec::new();
    for i in 1..=10 {
        let d = e.handle(Input::PointerMove {
            x: 180.0 + 10.0 * f64::from(i),
            y: 150.0,
            mods: mods(),
            t: 0.0,
        });
        during.extend(handles_in(&d));
    }
    assert_eq!(during, [], "during the drag");
    let d = e.handle(Input::PointerUp {
        x: 280.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(
        handles_in(&d),
        four(
            "A",
            [
                (280.0, 86.0),
                (374.0, 150.0),
                (280.0, 214.0),
                (186.0, 150.0)
            ]
        )
    );
}

/// A selected element shows four connection handles › The handles hide while a creation tool is
/// armed.
#[test]
fn the_handles_hide_while_a_creation_tool_is_armed() {
    let mut e = rect_a();
    click(&mut e, 180.0, 150.0);
    assert_eq!(handles(&mut e).len(), 4, "before the tool");
    arm(&mut e, "postIt");
    assert_eq!(handles(&mut e), []);
}

// ------------------------------------------------------------------ selection-composition

/// The connection handles are for one element alone › Two selected elements show no connection
/// handle.
#[test]
fn two_selected_elements_show_no_connection_handle() {
    let mut e = editor_free(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 100.0)]);
    click(&mut e, 180.0, 150.0);
    assert_eq!(handles(&mut e).len(), 4, "A alone");
    shift_click(&mut e, 480.0, 150.0);
    assert_eq!(sel(&e), ["A", "B"]);
    assert_eq!(handles(&mut e), []);
    click_at(&mut e, 180.0, 150.0, 1000.0);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(handles(&mut e), four("A", A_HANDLES), "A alone again");
}

/// An editor with the rectangles A and B grouped as `g`.
fn grouped_ab() -> Editor {
    let mut a = rect("A", 100.0, 100.0);
    let mut b = rect("B", 400.0, 100.0);
    a.group = Some(board_core::GroupId::new("g"));
    b.group = Some(board_core::GroupId::new("g"));
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![a, b],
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
    e
}

/// The connection handles are for one element alone › A selected group shows no connection handle.
#[test]
fn a_selected_group_shows_no_connection_handle() {
    let mut e = grouped_ab();
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A", "B"]);
    assert_eq!(handles(&mut e), []);
}

/// The connection handles are for one element alone › A shape reached inside a group shows its
/// handles.
#[test]
fn a_shape_reached_inside_a_group_shows_its_handles() {
    let mut e = grouped_ab();
    click(&mut e, 180.0, 150.0);
    click_at(&mut e, 180.0, 150.0, 1000.0);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(handles(&mut e), four("A", A_HANDLES));
}

// ------------------------------------------------------------------ rotation

/// The connection handles turn with the element › The connection handles of a turned element turn
/// with it.
#[test]
fn the_connection_handles_of_a_turned_element_turn_with_it() {
    // A rectangle of 160 by 100 at (100, 100) turned by 90 degrees about its centre (180, 150):
    // its origin is at (230, 70).
    let mut r = rect("A", 230.0, 70.0);
    r.angle = Some(90.0);
    let mut e = editor_free(vec![r]);
    select_all(&mut e);
    assert_eq!(
        handles(&mut e),
        four(
            "A",
            [
                (244.0, 150.0),
                (180.0, 244.0),
                (116.0, 150.0),
                (180.0, 56.0)
            ]
        )
    );
}

/// The connection handles turn with the element › The connection handles hide while the element
/// turns.
#[test]
fn the_connection_handles_hide_while_the_element_turns() {
    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    let (hx, hy) = rotate_handle(&mut e).expect("a rotation handle");
    down(&mut e, hx, hy);
    let mut during = Vec::new();
    // A quarter turn clockwise around the centre (200, 200), in ten steps.
    let r = ((hx - 200.0).powi(2) + (hy - 200.0).powi(2)).sqrt();
    let start = (hy - 200.0).atan2(hx - 200.0);
    let mut last = (hx, hy);
    for i in 1..=10 {
        let a = start + std::f64::consts::FRAC_PI_2 * f64::from(i) / 10.0;
        last = (200.0 + r * a.cos(), 200.0 + r * a.sin());
        let d = e.handle(Input::PointerMove {
            x: last.0,
            y: last.1,
            mods: mods(),
            t: 0.0,
        });
        during.extend(handles_in(&d));
    }
    assert_eq!(during, [], "during the turn");
    let d = e.handle(Input::PointerUp {
        x: last.0,
        y: last.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(
        (get(&e, "P").angle.unwrap_or(0.0) - 90.0).abs() < 1e-6,
        "{:?}",
        get(&e, "P").angle
    );
    // Turned by 90 degrees, the top anchor faces right: its handle is 14 outside (300, 200).
    let after = handles_in(&d);
    assert_eq!(after.len(), 4, "{after:?}");
    assert_eq!(after[0], ("P".to_owned(), Anchor::Top, 314.0, 200.0));
}

// ------------------------------------------------------------------ board-interaction

/// A press on a connection handle draws a connector › Hovering an element shows no connection
/// handle.
#[test]
fn hovering_an_element_shows_no_connection_handle() {
    let mut e = rect_a();
    let d = e.handle(Input::PointerMove {
        x: 180.0,
        y: 150.0,
        mods: Mods::default(),
        t: 0.0,
    });
    assert_eq!(sel(&e), Vec::<String>::new());
    assert_eq!(handles_in(&d), []);
}

// ------------------------------------------------------------------ drawing a connector

/// The ids of the connectors of the page, in the paint order.
fn connectors(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "connector")
        .map(|s| s.id.0.clone())
        .collect()
}

/// The only connector of the page.
fn only_connector(e: &Editor) -> String {
    let all = connectors(e);
    assert_eq!(all.len(), 1, "connectors: {all:?}");
    all[0].clone()
}

/// Presses at `from`, moves to `to` in ten steps holding `m`, and releases unless `release` is
/// false. Returns the delta of the last input.
fn draw(e: &mut Editor, from: (f64, f64), to: (f64, f64), m: Mods, release: bool) -> Delta {
    e.handle(Input::PointerDown {
        x: from.0,
        y: from.1,
        button: 0,
        mods: m,
        t: 0.0,
    });
    let mut last = Delta::default();
    for i in 1..=10 {
        let t = f64::from(i) / 10.0;
        last = e.handle(Input::PointerMove {
            x: from.0 + (to.0 - from.0) * t,
            y: from.1 + (to.1 - from.1) * t,
            mods: m,
            t: 0.0,
        });
    }
    if release {
        last = e.handle(Input::PointerUp {
            x: to.0,
            y: to.1,
            button: 0,
            mods: m,
            t: 0.0,
        });
    }
    last
}

/// The rectangle A selected alone.
fn a_selected() -> Editor {
    let mut e = rect_a();
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    e
}

/// The right connection handle of A.
const A_RIGHT: (f64, f64) = (274.0, 150.0);

/// Dragging a connection handle draws a connector › A drag to an empty point leaves a free end.
#[test]
fn a_drag_to_an_empty_point_leaves_a_free_end() {
    let mut e = a_selected();
    draw(&mut e, A_RIGHT, (500.0, 400.0), mods(), true);
    let k = only_connector(&e);
    let c = connector_of(&e, &k);
    assert_eq!(
        c.from.attachment().map(|(id, a)| (id.0.clone(), a)),
        Some(("A".to_owned(), Anchor::Right))
    );
    assert_eq!(c.to.attachment(), None);
    assert_eq!(point_of(&c.to), (500.0, 400.0));
    assert_eq!(
        route_of(&e, &k),
        [(260.0, 150.0), (500.0, 150.0), (500.0, 400.0)]
    );
}

/// Dragging a connection handle draws a connector › The route is drawn during the drag.
#[test]
fn the_route_is_drawn_during_the_drag() {
    let mut e = a_selected();
    let d = draw(&mut e, A_RIGHT, (500.0, 400.0), mods(), false);
    let k = only_connector(&e);
    assert!(
        d.changed.iter().any(|s| s.id.0 == k),
        "the connector is in the delta of the move"
    );
    assert_eq!(
        route_of(&e, &k),
        [(260.0, 150.0), (500.0, 150.0), (500.0, 400.0)]
    );
}

/// Dragging a connection handle draws a connector › A drawn connector is an elbow with the default
/// look and is selected.
#[test]
fn a_drawn_connector_is_an_elbow_with_the_default_look_and_is_selected() {
    let mut e = a_selected();
    let d = draw(&mut e, A_RIGHT, (500.0, 400.0), mods(), true);
    let k = only_connector(&e);
    let s = get(&e, &k);
    assert_eq!(connector_of(&e, &k).route, board_core::Route::Elbow);
    assert_eq!(
        (s.stroke.clone(), s.stroke_width, s.dash),
        (None, None, None)
    );
    assert_eq!(sel(&e), [k]);
    assert_eq!(handles_in(&d), []);
}

/// Dragging a connection handle draws a connector › A drawn connector goes on top of the free
/// stack.
#[test]
fn a_drawn_connector_goes_on_top_of_the_free_stack() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        shape("P", "postIt", None, (600.0, 100.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 180.0, 150.0);
    draw(&mut e, A_RIGHT, (500.0, 400.0), mods(), true);
    let k = only_connector(&e);
    assert_eq!(ids(&e).last(), Some(&k));
    assert_eq!(get(&e, &k).parent, None);
}

/// Dragging a connection handle draws a connector › The magnet does not move a free end.
#[test]
fn the_magnet_does_not_move_a_free_end() {
    let mut e = a_selected();
    e.handle(Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    draw(&mut e, A_RIGHT, (507.0, 413.0), mods(), true);
    let k = only_connector(&e);
    assert_eq!(point_of(&connector_of(&e, &k).to), (507.0, 413.0));
}

// ------------------------------------------------------------------ board-interaction

/// A press on a connection handle draws a connector › A press on a connection handle over another
/// shape draws.
#[test]
fn a_press_on_a_connection_handle_over_another_shape_draws() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        shape("P", "postIt", None, (265.0, 100.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    draw(&mut e, A_RIGHT, (374.0, 150.0), mods(), true);
    let k = only_connector(&e);
    assert_eq!(
        connector_of(&e, &k)
            .from
            .attachment()
            .map(|(id, a)| (id.0.clone(), a)),
        Some(("A".to_owned(), Anchor::Right))
    );
    assert!(!sel(&e).contains(&"P".to_owned()));
    assert_eq!(pos(&e, "P"), (265.0, 100.0));
}

/// A press on a connection handle draws a connector › A small movement on a connection handle
/// draws nothing.
#[test]
fn a_small_movement_on_a_connection_handle_draws_nothing() {
    let mut e = a_selected();
    let steps = e.undo_count();
    down(&mut e, A_RIGHT.0, A_RIGHT.1);
    mv(&mut e, A_RIGHT.0 + 3.0, A_RIGHT.1);
    up(&mut e, A_RIGHT.0 + 3.0, A_RIGHT.1);
    assert_eq!(connectors(&e), Vec::<String>::new());
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.undo_count(), steps);
}

/// A press on a connection handle draws a connector › A modifier does not change a press on a
/// connection handle.
#[test]
fn a_modifier_does_not_change_a_press_on_a_connection_handle() {
    let mut e = a_selected();
    let held = [
        Mods {
            alt: true,
            ..Mods::default()
        },
        shift(),
        Mods {
            ctrl: true,
            ..Mods::default()
        },
    ];
    for (i, m) in held.into_iter().enumerate() {
        click_at(&mut e, 180.0, 150.0, 1000.0 * (i as f64 + 1.0));
        assert_eq!(sel(&e), ["A"], "{m:?}");
        let d = draw(&mut e, A_RIGHT, (500.0, 400.0 + 50.0 * i as f64), m, false);
        assert_eq!(d.brush, None, "no rectangle or lasso with {m:?}");
        up(&mut e, 500.0, 400.0 + 50.0 * i as f64);
    }
    let all = connectors(&e);
    assert_eq!(all.len(), 3, "{all:?}");
    for k in &all {
        assert_eq!(
            connector_of(&e, k)
                .from
                .attachment()
                .map(|(id, a)| (id.0.clone(), a)),
            Some(("A".to_owned(), Anchor::Right))
        );
    }
    assert_eq!(kinds(&e).iter().filter(|k| *k == "shapeRect").count(), 1);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

/// A press on a connection handle draws a connector › Escape cancels the drawing of a connector.
#[test]
fn escape_cancels_the_drawing_of_a_connector() {
    let mut e = a_selected();
    let steps = e.undo_count();
    draw(&mut e, A_RIGHT, (374.0, 150.0), mods(), false);
    assert_eq!(connectors(&e).len(), 1, "drawn before Escape");
    key(&mut e, "Escape", mods());
    mv(&mut e, 450.0, 300.0);
    up(&mut e, 450.0, 300.0);
    assert_eq!(connectors(&e), Vec::<String>::new());
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.undo_count(), steps);
}

// ------------------------------------------------------------------ shape-resize

/// The resize handles keep their place beside the connection handles › A press on a resize handle
/// resizes and draws nothing.
#[test]
fn a_press_on_a_resize_handle_resizes_and_draws_nothing() {
    let mut e = a_selected();
    draw(&mut e, (260.0, 150.0), (300.0, 150.0), mods(), true);
    let a = get(&e, "A");
    assert_eq!((a.x, a.w), (100.0, 200.0));
    assert_eq!(connectors(&e), Vec::<String>::new());
}

/// The resize handles keep their place beside the connection handles › A press on a connection
/// handle draws and does not resize.
#[test]
fn a_press_on_a_connection_handle_draws_and_does_not_resize() {
    let mut e = a_selected();
    draw(&mut e, A_RIGHT, (374.0, 150.0), mods(), true);
    let k = only_connector(&e);
    assert_eq!(
        connector_of(&e, &k)
            .from
            .attachment()
            .map(|(id, a)| (id.0.clone(), a)),
        Some(("A".to_owned(), Anchor::Right))
    );
    let a = get(&e, "A");
    assert_eq!((a.x, a.y, a.w, a.h), (100.0, 100.0, 160.0, 100.0));
}

// ------------------------------------------------------------------ rotation

/// The connection handles turn with the element › A connector drawn from a turned element starts
/// on its turned anchor.
#[test]
fn a_connector_drawn_from_a_turned_element_starts_on_its_turned_anchor() {
    let mut r = rect("A", 230.0, 70.0);
    r.angle = Some(90.0);
    let mut e = editor_free(vec![r]);
    guides_off(&mut e);
    select_all(&mut e);
    draw(&mut e, (244.0, 150.0), (600.0, 150.0), mods(), true);
    let k = only_connector(&e);
    let c = connector_of(&e, &k);
    assert_eq!(
        c.from.attachment().map(|(id, a)| (id.0.clone(), a)),
        Some(("A".to_owned(), Anchor::Top))
    );
    assert_eq!(point_of(&c.from), (230.0, 150.0));
    assert_eq!(route_of(&e, &k), [(230.0, 150.0), (600.0, 150.0)]);
}

/// The connection handles turn with the element › A press on the rotation handle still turns.
#[test]
fn a_press_on_the_rotation_handle_still_turns() {
    let mut e = editor_free(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )]);
    click(&mut e, 200.0, 200.0);
    turn_by(&mut e, 30.0, mods(), false);
    assert!((get(&e, "P").angle.unwrap_or(0.0) - 30.0).abs() < 1e-6);
    assert_eq!(connectors(&e), Vec::<String>::new());
}

/// The connection handles turn with the element › The rotation handle wins over a connection
/// handle.
#[test]
fn the_rotation_handle_wins_over_a_connection_handle() {
    let mut e = editor_free(vec![shape("P", "postIt", None, (100.0, 100.0, 60.0, 60.0))]);
    e.handle(Input::ZoomTo {
        level: 0.1,
        x: 0.0,
        y: 0.0,
        t: 0.0,
    });
    let (cx, cy) = e.to_screen(130.0, 130.0);
    click(&mut e, cx, cy);
    assert_eq!(sel(&e), ["P"]);
    let rotate = rotate_handle(&mut e).expect("a rotation handle");
    let left = handles(&mut e)
        .into_iter()
        .find(|h| h.1 == Anchor::Left)
        .expect("a left connection handle");
    let half = ((rotate.0 + left.2) / 2.0, (rotate.1 + left.3) / 2.0);
    let (sx, sy) = e.to_screen(half.0, half.1);
    // Around the centre (130, 130), a quarter turn on the screen.
    let (scx, scy) = e.to_screen(130.0, 130.0);
    let (rx, ry) = (sx - scx, sy - scy);
    down(&mut e, sx, sy);
    for i in 1..=10 {
        let a = std::f64::consts::FRAC_PI_2 * f64::from(i) / 10.0;
        let (sin, cos) = (a.sin(), a.cos());
        mv(&mut e, scx + rx * cos - ry * sin, scy + rx * sin + ry * cos);
    }
    up(&mut e, scx - ry, scy + rx);
    assert!(get(&e, "P").angle.is_some(), "the Post-it turns");
    assert_eq!(connectors(&e), Vec::<String>::new());
}

// ------------------------------------------------------------------ the snap

/// Rectangles A at (100, 100) and B at (400, 100), 160 by 100, A selected, rules off.
fn a_and_b() -> Editor {
    let mut e = editor_free(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 100.0)]);
    guides_off(&mut e);
    click(&mut e, 180.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    e
}

/// The attachment of the end of the only connector: `(shape, anchor)` or `None` when free.
fn end_attachment(e: &Editor) -> Option<(String, Anchor)> {
    let k = only_connector(e);
    connector_of(e, &k)
        .to
        .attachment()
        .map(|(id, a)| (id.0.clone(), a))
}

/// An end snaps to the connection handle of an element › The handles under the pointer light up.
#[test]
fn the_handles_under_the_pointer_light_up() {
    let mut e = a_and_b();
    let d = draw(&mut e, A_RIGHT, (480.0, 150.0), mods(), false);
    assert_eq!(
        handles_in(&d),
        four(
            "B",
            [
                (480.0, 86.0),
                (574.0, 150.0),
                (480.0, 214.0),
                (386.0, 150.0)
            ]
        )
    );
}

/// An end snaps to the connection handle of an element › A release on the handle of another
/// element attaches the end.
#[test]
fn a_release_on_the_handle_of_another_element_attaches_the_end() {
    let mut e = a_and_b();
    draw(&mut e, A_RIGHT, (386.0, 150.0), mods(), true);
    assert_eq!(end_attachment(&e), Some(("B".to_owned(), Anchor::Left)));
    let k = only_connector(&e);
    assert_eq!(
        connector_of(&e, &k)
            .from
            .attachment()
            .map(|(id, a)| (id.0.clone(), a)),
        Some(("A".to_owned(), Anchor::Right))
    );
    assert_eq!(route_of(&e, &k), [(260.0, 150.0), (400.0, 150.0)]);
}

/// An end snaps to the connection handle of an element › A release within 16 screen pixels
/// attaches the end.
#[test]
fn a_release_within_16_screen_pixels_attaches_the_end() {
    let mut e = a_and_b();
    draw(&mut e, A_RIGHT, (386.0, 162.0), mods(), true);
    assert_eq!(end_attachment(&e), Some(("B".to_owned(), Anchor::Left)));
    let k = only_connector(&e);
    assert_eq!(point_of(&connector_of(&e, &k).to), (400.0, 150.0));
}

/// An end snaps to the connection handle of an element › A release farther than 16 screen pixels
/// leaves the end free.
#[test]
fn a_release_farther_than_16_screen_pixels_leaves_the_end_free() {
    let mut e = a_and_b();
    draw(&mut e, A_RIGHT, (386.0, 170.0), mods(), true);
    assert_eq!(end_attachment(&e), None);
    let k = only_connector(&e);
    assert_eq!(point_of(&connector_of(&e, &k).to), (386.0, 170.0));
}

/// An end snaps to the connection handle of an element › The snap distance does not follow the
/// zoom.
#[test]
fn the_snap_distance_does_not_follow_the_zoom() {
    let mut e = editor_free(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 100.0)]);
    guides_off(&mut e);
    e.handle(Input::ZoomTo {
        level: 2.0,
        x: 0.0,
        y: 0.0,
        t: 0.0,
    });
    // At 200 % the right handle of A is at (267, 150) and the left handle of B at (393, 150).
    let a_right = e.to_screen(267.0, 150.0);
    let b_left = e.to_screen(393.0, 150.0);
    let (ax, ay) = e.to_screen(180.0, 150.0);
    click(&mut e, ax, ay);
    draw(&mut e, a_right, (b_left.0, b_left.1 + 12.0), mods(), true);
    assert_eq!(end_attachment(&e), Some(("B".to_owned(), Anchor::Left)));
    click_at(&mut e, ax, ay, 1000.0);
    assert_eq!(sel(&e), ["A"]);
    draw(&mut e, a_right, (b_left.0, b_left.1 + 20.0), mods(), true);
    let all = connectors(&e);
    assert_eq!(all.len(), 2);
    let second = connector_of(&e, &all[1]);
    assert_eq!(second.to.attachment(), None);
    assert_eq!(point_of(&second.to), (393.0, 160.0));
}

/// An end snaps to the connection handle of an element › The nearest handle wins.
#[test]
fn the_nearest_handle_wins() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 100.0),
        shape("C", "shapeRect", None, (330.0, 180.0, 100.0, 60.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 180.0, 150.0);
    draw(&mut e, A_RIGHT, (384.0, 160.0), mods(), true);
    assert_eq!(end_attachment(&e), Some(("C".to_owned(), Anchor::Top)));
    let k = only_connector(&e);
    assert_eq!(point_of(&connector_of(&e, &k).to), (380.0, 180.0));
}

/// An end snaps to the connection handle of an element › A release on a handle of the same element
/// attaches the end.
#[test]
fn a_release_on_a_handle_of_the_same_element_attaches_the_end() {
    let mut e = a_and_b();
    draw(&mut e, A_RIGHT, (180.0, 214.0), mods(), true);
    assert_eq!(end_attachment(&e), Some(("A".to_owned(), Anchor::Bottom)));
}

/// An end snaps to the connection handle of an element › A Base drawn as a marker is no target.
#[test]
fn a_base_drawn_as_a_marker_is_no_target() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        shape("M", "base", None, (400.0, 100.0, 64.0, 64.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 180.0, 150.0);
    // 14 screen pixels to the right of the middle of the right side of the marker.
    let d = draw(&mut e, A_RIGHT, (478.0, 132.0), mods(), false);
    assert!(
        handles_in(&d).iter().all(|h| h.0 != "M"),
        "{:?}",
        handles_in(&d)
    );
    up(&mut e, 478.0, 132.0);
    assert_eq!(end_attachment(&e), None);
    let k = only_connector(&e);
    assert_eq!(point_of(&connector_of(&e, &k).to), (478.0, 132.0));
}

/// A press on a connection handle draws a connector › Drawing between two Bases moves no Base.
#[test]
fn drawing_between_two_bases_moves_no_base() {
    let b1 = shape(
        "B1",
        "baseStronglyAligned",
        None,
        (100.0, 100.0, 400.0, 300.0),
    );
    let b2 = shape(
        "B2",
        "baseStronglyAligned",
        None,
        (520.0, 100.0, 400.0, 300.0),
    );
    let mut e = editor_with(vec![b1.clone(), b2.clone()], true, true);
    guides_off(&mut e);
    click(&mut e, 300.0, 250.0);
    assert_eq!(sel(&e), ["B1"]);
    // From the right handle of B1 across B2 and back onto the left handle of B2.
    draw(&mut e, (514.0, 250.0), (800.0, 250.0), mods(), false);
    for i in 1..=10 {
        mv(&mut e, 800.0 - 29.4 * f64::from(i), 250.0);
    }
    up(&mut e, 506.0, 250.0);
    for b in [&b1, &b2] {
        let s = get(&e, b.id.0.as_str());
        assert_eq!((s.x, s.y, s.w, s.h), (b.x, b.y, b.w, b.h), "{}", b.id.0);
    }
    let k = only_connector(&e);
    let c = connector_of(&e, &k);
    assert_eq!(
        c.from.attachment().map(|(id, a)| (id.0.clone(), a)),
        Some(("B1".to_owned(), Anchor::Right))
    );
    assert_eq!(end_attachment(&e), Some(("B2".to_owned(), Anchor::Left)));
}

// ------------------------------------------------------------------ moving an end

/// Rectangles A at (100, 100) and B at (400, 100), joined by the elbow connector `k` from the
/// right anchor of A to the left anchor of B, with `extra` shapes, and `k` selected.
fn joined_selected(extra: Vec<board_core::Shape>) -> Editor {
    let mut shapes = vec![rect("A", 100.0, 100.0), rect("B", 400.0, 100.0)];
    shapes.extend(extra);
    shapes.push(elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)));
    let mut e = editor_free(shapes);
    guides_off(&mut e);
    click(&mut e, 330.0, 150.0);
    assert_eq!(sel(&e), ["k"]);
    e
}

/// `(shape, anchor)` of an end, or `None` when it is free.
fn att(end: &board_core::End) -> Option<(String, Anchor)> {
    end.attachment().map(|(id, a)| (id.0.clone(), a))
}

/// Dragging an end of a selected connector detaches and attaches it › Dragging an attached end
/// leaves it free.
#[test]
fn dragging_an_attached_end_leaves_it_free() {
    let mut e = joined_selected(Vec::new());
    draw(&mut e, (400.0, 150.0), (500.0, 400.0), mods(), true);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.from), Some(("A".to_owned(), Anchor::Right)));
    assert_eq!(att(&c.to), None);
    assert_eq!(point_of(&c.to), (500.0, 400.0));
    assert_eq!(
        route_of(&e, "k"),
        [(260.0, 150.0), (500.0, 150.0), (500.0, 400.0)]
    );
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(pos(&e, "B"), (400.0, 100.0));
}

/// Dragging an end of a selected connector detaches and attaches it › Dropping a free end on a
/// handle attaches it.
#[test]
fn dropping_a_free_end_on_a_handle_attaches_it() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 400.0, 100.0),
        elbow("k", on("A", Anchor::Right), at(500.0, 400.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 500.0, 300.0);
    assert_eq!(sel(&e), ["k"]);
    draw(&mut e, (500.0, 400.0), (480.0, 214.0), mods(), true);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.to), Some(("B".to_owned(), Anchor::Bottom)));
    assert_eq!(point_of(&c.to), (480.0, 200.0));
}

/// Dragging an end of a selected connector detaches and attaches it › Moving the start of a
/// connector to another element.
#[test]
fn moving_the_start_of_a_connector_to_another_element() {
    let mut e = joined_selected(vec![rect("C", 100.0, 300.0)]);
    draw(&mut e, (260.0, 150.0), (274.0, 350.0), mods(), true);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.from), Some(("C".to_owned(), Anchor::Right)));
    assert_eq!(point_of(&c.from), (260.0, 350.0));
    assert_eq!(att(&c.to), Some(("B".to_owned(), Anchor::Left)));
}

/// Dragging an end of a selected connector detaches and attaches it › A press on an end handle
/// over an element drags the end.
#[test]
fn a_press_on_an_end_handle_over_an_element_drags_the_end() {
    let mut e = joined_selected(Vec::new());
    draw(&mut e, (400.0, 150.0), (400.0, 250.0), mods(), false);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.to), None);
    assert_eq!(point_of(&c.to), (400.0, 250.0));
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(pos(&e, "B"), (400.0, 100.0));
    up(&mut e, 400.0, 250.0);
    assert_eq!(sel(&e), ["k"]);
}

/// Dragging an end of a selected connector detaches and attaches it › A press on an end handle
/// without moving changes nothing.
#[test]
fn a_press_on_an_end_handle_without_moving_changes_nothing() {
    let mut e = joined_selected(Vec::new());
    let steps = e.undo_count();
    down(&mut e, 400.0, 150.0);
    mv(&mut e, 403.0, 150.0);
    up(&mut e, 403.0, 150.0);
    assert_eq!(
        att(&connector_of(&e, "k").to),
        Some(("B".to_owned(), Anchor::Left))
    );
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(e.undo_count(), steps);
}

/// Dragging an end of a selected connector detaches and attaches it › Escape gives the end back.
#[test]
fn escape_gives_the_end_back() {
    let mut e = joined_selected(Vec::new());
    let steps = e.undo_count();
    draw(&mut e, (400.0, 150.0), (500.0, 400.0), mods(), false);
    assert_eq!(att(&connector_of(&e, "k").to), None, "free during the drag");
    key(&mut e, "Escape", mods());
    mv(&mut e, 600.0, 500.0);
    up(&mut e, 600.0, 500.0);
    assert_eq!(
        att(&connector_of(&e, "k").to),
        Some(("B".to_owned(), Anchor::Left))
    );
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    assert_eq!(e.undo_count(), steps);
}

/// Dragging an end of a selected connector detaches and attaches it › An end is not attached to the
/// anchor of the other end.
#[test]
fn an_end_is_not_attached_to_the_anchor_of_the_other_end() {
    let mut e = joined_selected(Vec::new());
    draw(&mut e, (400.0, 150.0), (274.0, 150.0), mods(), true);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.from), Some(("A".to_owned(), Anchor::Right)));
    assert_eq!(att(&c.to), None);
    assert_eq!(point_of(&c.to), (274.0, 150.0));
}

// ------------------------------------------------------------------ undo and redo

/// Drawing a connector and moving an end are one undo step each › Drawing a connector is one undo
/// step.
#[test]
fn drawing_a_connector_is_one_undo_step() {
    let mut e = a_and_b();
    let steps = e.undo_count();
    draw(&mut e, A_RIGHT, (386.0, 150.0), mods(), true);
    let k = only_connector(&e);
    let drawn = get(&e, &k).clone();
    assert_eq!(e.undo_count(), steps + 1, "one step for the gesture");
    undo(&mut e);
    assert_eq!(connectors(&e), Vec::<String>::new());
    redo(&mut e);
    assert_eq!(connectors(&e), std::slice::from_ref(&k));
    assert_eq!(get(&e, &k), &drawn);
    let c = connector_of(&e, &k);
    assert_eq!(att(&c.from), Some(("A".to_owned(), Anchor::Right)));
    assert_eq!(att(&c.to), Some(("B".to_owned(), Anchor::Left)));
    assert_eq!(route_of(&e, &k), [(260.0, 150.0), (400.0, 150.0)]);
}

/// Drawing a connector and moving an end are one undo step each › Moving an end is one undo step.
#[test]
fn moving_an_end_is_one_undo_step() {
    let mut e = joined_selected(Vec::new());
    let steps = e.undo_count();
    draw(&mut e, (400.0, 150.0), (500.0, 400.0), mods(), true);
    assert_eq!(e.undo_count(), steps + 1, "one step for the gesture");
    undo(&mut e);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.to), Some(("B".to_owned(), Anchor::Left)));
    assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 150.0)]);
    redo(&mut e);
    let c = connector_of(&e, "k");
    assert_eq!(att(&c.to), None);
    assert_eq!(point_of(&c.to), (500.0, 400.0));
    assert_eq!(
        route_of(&e, "k"),
        [(260.0, 150.0), (500.0, 150.0), (500.0, 400.0)]
    );
}

/// Drawing a connector and moving an end are one undo step each › A canceled drawing leaves no
/// step.
#[test]
fn a_canceled_drawing_leaves_no_step() {
    let mut e = rect_a();
    drag(&mut e, (180.0, 150.0), (180.0, 200.0));
    assert_eq!(pos(&e, "A"), (100.0, 150.0));
    undo(&mut e);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    let (undos, redos) = (e.undo_count(), e.redo_count());
    click_at(&mut e, 180.0, 150.0, 1000.0);
    assert_eq!(sel(&e), ["A"]);
    draw(&mut e, A_RIGHT, (374.0, 150.0), mods(), false);
    key(&mut e, "Escape", mods());
    up(&mut e, 374.0, 150.0);
    assert_eq!(connectors(&e), Vec::<String>::new());
    assert_eq!((e.undo_count(), e.redo_count()), (undos, redos));
    redo(&mut e);
    assert_eq!(pos(&e, "A"), (100.0, 150.0));
}

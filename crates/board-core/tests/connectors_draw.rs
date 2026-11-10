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

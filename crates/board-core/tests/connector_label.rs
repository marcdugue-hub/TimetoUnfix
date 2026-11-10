//! Spec `connectors`, "The label of a connector sits on its line", and `text-box`, "Dragging the
//! label of a connector slides it along its line" (change `connector-label`, design D3 to D6):
//! the point at a fraction of a route, the fraction of the nearest point, the field of a label in
//! the editor, its opening, its emptying and its slide.

mod common;

use board_core::connectors::{fraction_of, point_at};
use board_core::geometry::{Pt, pt};
use board_core::{Anchor, Editor, Input, Route};
use common::*;

fn close(a: f64, b: f64, tolerance: f64) -> bool {
    (a - b).abs() <= tolerance
}

fn assert_point(p: Pt, x: f64, y: f64, tolerance: f64) {
    assert!(
        close(p.x, x, tolerance) && close(p.y, y, tolerance),
        "{p:?} is not ({x}, {y})"
    );
}

/// The curve from the right anchor of A at (100, 100) to the left anchor of B at (400, 200), both
/// 160 by 100: from (260, 150) to (400, 250), its control points at the pull, half of the
/// distance between the ends, along the outward directions of the anchors (connector-style D3).
fn the_curve() -> Vec<[f64; 2]> {
    let pull = (140.0_f64.hypot(100.0) / 2.0).clamp(20.0, 200.0);
    vec![
        [260.0, 150.0],
        [260.0 + pull, 150.0],
        [400.0 - pull, 250.0],
        [400.0, 250.0],
    ]
}

// ------------------------------------------------------------------ the geometry (design D3)

/// The label of a connector sits on its line › The label is in the middle of the line by default.
#[test]
fn the_label_is_in_the_middle_of_the_line_by_default() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_point(point_at(Route::Elbow, &route, 0.5), 330.0, 150.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a right angle route during a
/// drag.
#[test]
fn the_label_follows_a_right_angle_route() {
    let route = [
        [260.0, 150.0],
        [330.0, 150.0],
        [330.0, 250.0],
        [400.0, 250.0],
    ];
    assert_point(point_at(Route::Elbow, &route, 0.5), 330.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a straight route.
#[test]
fn the_label_follows_a_straight_route() {
    let route = [[260.0, 150.0], [400.0, 250.0]];
    assert_point(point_at(Route::Straight, &route, 0.5), 330.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label follows a curve route.
#[test]
fn the_label_follows_a_curve_route() {
    assert_point(point_at(Route::Curve, &the_curve(), 0.5), 330.0, 200.0, 0.5);
    // Not the middle of the control polygon: a quarter lies on the curve, away from the chord.
    let quarter = point_at(Route::Curve, &the_curve(), 0.25);
    assert!(quarter.y < 200.0 && quarter.x > 260.0, "{quarter:?}");
}

/// The label of a connector sits on its line › The label keeps its fraction when the path
/// changes.
#[test]
fn the_label_keeps_its_fraction_when_the_path_changes() {
    let route = [[260.0, 150.0], [400.0, 350.0]];
    assert_point(point_at(Route::Straight, &route, 0.25), 295.0, 200.0, 1e-9);
}

/// The label of a connector sits on its line › The label stays horizontal on a slanted line.
#[test]
fn the_label_stays_horizontal_on_a_slanted_line() {
    let route = [[100.0, 100.0], [300.0, 300.0]];
    assert_point(point_at(Route::Straight, &route, 0.5), 200.0, 200.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › The label slides around a
/// corner: the fraction of the nearest point.
#[test]
fn the_label_slides_around_a_corner() {
    let route = [[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]];
    let t = fraction_of(Route::Elbow, &route, pt(500.0, 255.0));
    assert!(close(t, 345.0 / 490.0, 1e-9), "{t}");
    assert_point(point_at(Route::Elbow, &route, t), 500.0, 255.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › The label stops at the end of
/// the line.
#[test]
fn the_label_stops_at_the_end_of_the_line() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_eq!(fraction_of(Route::Elbow, &route, pt(530.0, 150.0)), 1.0);
    assert_eq!(fraction_of(Route::Elbow, &route, pt(100.0, 150.0)), 0.0);
    // A fraction outside [0, 1] is clamped.
    assert_point(point_at(Route::Elbow, &route, 7.0), 400.0, 150.0, 1e-9);
    assert_point(point_at(Route::Elbow, &route, -1.0), 260.0, 150.0, 1e-9);
}

/// Dragging the label of a connector slides it along its line › A drag across the line keeps the
/// label on it.
#[test]
fn a_point_across_the_line_gives_its_foot() {
    let route = [[260.0, 150.0], [400.0, 150.0]];
    assert_eq!(fraction_of(Route::Elbow, &route, pt(330.0, 70.0)), 0.5);
}

/// Dragging the label of a connector slides it along its line: when two points of the route are
/// as near, the one nearer to the start wins.
#[test]
fn the_start_wins_a_tie() {
    let route = [[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]];
    let t = fraction_of(Route::Elbow, &route, pt(50.0, 50.0));
    assert!(close(t, 50.0 / 300.0, 1e-12), "{t}");
}

/// The label of a connector sits on its line: a route of no length places the field on its point.
#[test]
fn a_route_of_no_length_gives_its_point() {
    let route = [[120.0, 80.0], [120.0, 80.0]];
    assert_point(point_at(Route::Straight, &route, 0.75), 120.0, 80.0, 0.0);
    let t = fraction_of(Route::Straight, &route, pt(300.0, 300.0));
    assert!((0.0..=1.0).contains(&t), "{t}");
    assert_point(point_at(Route::Straight, &route, t), 120.0, 80.0, 0.0);
    assert_point(point_at(Route::Straight, &[[5.0, 6.0]], 0.5), 5.0, 6.0, 0.0);
}

/// The geometry is deterministic (the replay compares bits).
#[test]
fn the_geometry_is_the_same_each_time() {
    let curve = the_curve();
    let a = point_at(Route::Curve, &curve, 0.3);
    let b = point_at(Route::Curve, &curve, 0.3);
    assert_eq!(
        (a.x.to_bits(), a.y.to_bits()),
        (b.x.to_bits(), b.y.to_bits())
    );
    let p = pt(371.25, 180.5);
    assert_eq!(
        fraction_of(Route::Curve, &curve, p).to_bits(),
        fraction_of(Route::Curve, &curve, p).to_bits()
    );
}

// ------------------------------------------------------------------ the editor (design D4, D6)

/// Rectangles A at (100, 100) and B at (400, 100), both 160 by 100, joined by an elbow connector
/// `k` from the right anchor of A to the left anchor of B: the route (260, 150), (400, 150).
fn joined(text: Option<&str>, label_at: Option<f64>) -> Editor {
    let mut k = elbow("k", on("A", Anchor::Right), on("B", Anchor::Left));
    k.text = text.map(str::to_owned);
    if let Some(c) = k.connector.as_mut() {
        c.label_at = label_at;
    }
    editor_free(vec![rect("A", 100.0, 100.0), rect("B", 400.0, 100.0), k])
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

/// The page reports the extent of the drawn label of `k`: 24 by 18.2, one line of "Yes".
fn measured(e: &mut Editor) {
    let text = get(e, "k").text.clone().expect("k carries a label");
    e.handle(Input::TextExtent {
        id: "k".to_owned(),
        text,
        width: 24.0,
        height: 18.2,
        t: 0.0,
    });
}

/// A connector with the label "Yes" whose extent the page has reported.
fn labelled() -> Editor {
    let mut e = joined(Some("::center:: Yes"), None);
    e.full_delta();
    measured(&mut e);
    e
}

/// A double click on a connector opens its label › A double click on the line opens an empty
/// label in the middle (core side: the connector opens, no fraction is set).
#[test]
fn a_double_click_on_the_line_opens_an_empty_label_in_the_middle() {
    let mut e = joined(None, None);
    click(&mut e, 290.0, 150.0);
    click(&mut e, 290.0, 150.0);
    assert_eq!(editing(&mut e).as_deref(), Some("k"));
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(connector_of(&e, "k").label_at, None);
    assert_eq!(connector_of(&e, "k").label_at(), 0.5);
}

/// A selected connector shows a handle on each end › A connector opens no text (the scenario
/// keeps its name: since `connector-label` a click then Enter opens the empty label).
#[test]
fn a_connector_opens_no_text() {
    let mut e = joined(None, None);
    click(&mut e, 290.0, 150.0);
    key(&mut e, "Enter", mods());
    assert_eq!(editing(&mut e).as_deref(), Some("k"));
    assert_eq!(sel(&e), ["k"]);
}

/// The label of a connector wraps at 200 units: the page measures the label (decision 0013),
/// once for its text, and a re-route asks for no new measure.
#[test]
fn a_connector_with_a_label_asks_for_its_measure() {
    let mut e = joined(Some("::center:: Yes"), None);
    let first = e.full_delta().measure;
    assert_eq!(
        first.iter().filter(|id| id.0 == "k").count(),
        1,
        "{first:?}"
    );
    measured(&mut e);
    down(&mut e, 480.0, 150.0);
    let mut asked = Vec::new();
    for i in 1..=10 {
        asked.extend(
            e.handle(Input::PointerMove {
                x: 480.0,
                y: 150.0 + 10.0 * f64::from(i),
                mods: mods(),
                t: 0.0,
            })
            .measure,
        );
    }
    asked.extend(
        e.handle(Input::PointerUp {
            x: 480.0,
            y: 250.0,
            button: 0,
            mods: mods(),
            t: 0.0,
        })
        .measure,
    );
    assert_eq!(pos(&e, "B"), (400.0, 200.0));
    assert!(!asked.iter().any(|id| id.0 == "k"), "{asked:?}");
}

/// A click on the label of a connector selects the connector › A click on the label selects the
/// connector (a point of the field away from the band of the line).
#[test]
fn a_click_on_the_label_selects_the_connector() {
    let mut e = labelled();
    let delta = e.handle(Input::PointerDown {
        x: 340.0,
        y: 157.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(sel(&e), ["k"]);
    drop(delta);
    let delta = e.handle(Input::PointerUp {
        x: 340.0,
        y: 157.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(sel(&e), ["k"]);
    assert_eq!(delta.editing, None, "a click opens nothing");
    assert_eq!(delta.text_box, None, "no text box");
    assert_eq!(connector_of(&e, "k").label_at, None);
}

/// A click on the label of a connector selects the connector › A Shift click on the label adds
/// the connector to the selection.
#[test]
fn a_shift_click_on_the_label_adds_the_connector_to_the_selection() {
    let mut e = labelled();
    click(&mut e, 180.0, 130.0);
    assert_eq!(sel(&e), ["A"]);
    shift_click(&mut e, 340.0, 157.0);
    assert_eq!(sel(&e), ["A", "k"]);
}

/// A click on the label of a connector selects the connector: until the page has measured the
/// label, its field is not hit (the line still is).
#[test]
fn the_field_is_not_hit_before_its_extent() {
    let mut e = joined(Some("::center:: Yes"), None);
    e.full_delta();
    click(&mut e, 340.0, 157.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    click(&mut e, 300.0, 150.0);
    assert_eq!(sel(&e), ["k"]);
}

/// The label of a connector sits on its line: the field follows the route, and its extent is
/// kept across the re-route.
#[test]
fn the_field_follows_the_route() {
    let mut e = labelled();
    drag(&mut e, (480.0, 150.0), (480.0, 250.0));
    assert_eq!(pos(&e, "B"), (400.0, 200.0));
    click(&mut e, 700.0, 700.0);
    assert!(sel(&e).is_empty());
    click(&mut e, 338.0, 205.0);
    assert_eq!(sel(&e), ["k"]);
    // The old place of the field is empty now.
    click(&mut e, 700.0, 700.0);
    click(&mut e, 340.0, 157.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

/// The label of a connector sits on its line: the fraction is kept by the settle of the route, by
/// a move of the connector and by an undo.
#[test]
fn a_settle_and_a_move_keep_the_fraction() {
    let mut k = connector("k", at(100.0, 100.0), at(300.0, 100.0), Route::Straight);
    k.text = Some("::center:: Yes".to_owned());
    if let Some(c) = k.connector.as_mut() {
        c.label_at = Some(0.25);
    }
    let mut e = editor_free(vec![k]);
    assert_eq!(connector_of(&e, "k").label_at, Some(0.25), "the settle");
    drag(&mut e, (200.0, 100.0), (200.0, 160.0));
    assert_eq!(route_of(&e, "k"), [(100.0, 160.0), (300.0, 160.0)]);
    assert_eq!(connector_of(&e, "k").label_at, Some(0.25), "the move");
    undo(&mut e);
    assert_eq!(route_of(&e, "k"), [(100.0, 100.0), (300.0, 100.0)]);
    assert_eq!(connector_of(&e, "k").label_at, Some(0.25), "the undo");
}

// ------------------------------------------------------------------ committing (design D6)

/// Ends the edit session with `text`.
fn commit(e: &mut Editor, text: &str) {
    e.handle(Input::CommitText {
        text: text.to_owned(),
        min_height: 0.0,
        t: 0.0,
    });
}

/// Opens the label of `k` with a click on its line and Enter.
fn open_label(e: &mut Editor) {
    click(e, 290.0, 150.0);
    key(e, "Enter", mods());
    assert_eq!(editing(e).as_deref(), Some("k"));
}

/// Editing and sliding the label of a connector are one undo step each › Editing the label is one
/// undo step.
#[test]
fn editing_the_label_is_one_undo_step() {
    let mut e = joined(None, None);
    open_label(&mut e);
    let steps = e.undo_count();
    commit(&mut e, "::center:: Yes");
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(get(&e, "k").text.as_deref(), Some("::center:: Yes"));
    undo(&mut e);
    assert_eq!(get(&e, "k").text, None);
    redo(&mut e);
    assert_eq!(get(&e, "k").text.as_deref(), Some("::center:: Yes"));
    let c = connector_of(&e, "k");
    assert!(
        c.from.shape.is_some() && c.to.shape.is_some(),
        "still attached"
    );
}

/// Emptying the label of a connector removes it › Emptying the label removes it and its cut.
#[test]
fn emptying_the_label_removes_it_and_its_cut() {
    let mut e = joined(Some("::center:: Yes"), Some(0.75));
    open_label(&mut e);
    let steps = e.undo_count();
    commit(&mut e, "");
    assert_eq!(get(&e, "k").text, None);
    assert_eq!(connector_of(&e, "k").label_at, None);
    assert_eq!(e.undo_count(), steps + 1, "one entry");
}

/// Editing and sliding the label of a connector are one undo step each › Emptying the label is one
/// undo step.
#[test]
fn emptying_the_label_is_one_undo_step() {
    let mut e = joined(Some("::center:: Yes"), Some(0.75));
    open_label(&mut e);
    commit(&mut e, "");
    undo(&mut e);
    assert_eq!(get(&e, "k").text.as_deref(), Some("::center:: Yes"));
    assert_eq!(connector_of(&e, "k").label_at, Some(0.75));
    redo(&mut e);
    assert_eq!(get(&e, "k").text, None);
    assert_eq!(connector_of(&e, "k").label_at, None);
}

/// Emptying the label of a connector removes it › An empty label left at once adds no step.
#[test]
fn an_empty_label_left_at_once_adds_no_step() {
    let mut e = joined(None, None);
    open_label(&mut e);
    let (steps, redos) = (e.undo_count(), e.redo_count());
    commit(&mut e, "");
    assert_eq!((e.undo_count(), e.redo_count()), (steps, redos));
    assert_eq!(get(&e, "k").text, None);
}

/// Emptying the label of a connector removes it › A new label after an emptied one starts in the
/// middle.
#[test]
fn a_new_label_after_an_emptied_one_starts_in_the_middle() {
    let mut e = joined(Some("::center:: Yes"), Some(0.75));
    open_label(&mut e);
    commit(&mut e, "");
    open_label(&mut e);
    commit(&mut e, "::center:: No");
    assert_eq!(get(&e, "k").text.as_deref(), Some("::center:: No"));
    assert_eq!(connector_of(&e, "k").label_at, None);
    assert_eq!(connector_of(&e, "k").label_at(), 0.5);
}

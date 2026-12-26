//! Spec `connectors` and `document-file` (change `edit-bezier-connectors`): the manual path of a
//! curve connector in the editor, its geometry, its handles and its gestures, driven by recorded
//! inputs. Documents holding a path are built as JSON, the way a file holds them.

mod common;

use std::collections::BTreeMap;

use board_core::{Document, Editor};
use common::*;
use serde_json::{Value, json};

/// Rectangles A at (100, 100) and B at (380, 260), both 160 by 100.
fn rects() -> Vec<Value> {
    vec![
        json!({"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0}),
        json!({"id": "B", "kind": "shapeRect", "x": 380.0, "y": 260.0, "w": 160.0, "h": 100.0}),
    ]
}

/// A connector `c` of the route `route` from the right anchor of A to the left anchor of B, whose
/// `connector` field also holds `extra`.
fn joined(route: &str, extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 260.0, "y": 150.0, "shape": "A", "anchor": "right"},
        "to": {"x": 380.0, "y": 310.0, "shape": "B", "anchor": "left"},
        "route": route,
        "points": []
    });
    if let (Some(c), Value::Object(more)) = (connector.as_object_mut(), extra) {
        c.extend(more);
    }
    json!({"id": "c", "kind": "connector", "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0,
           "connector": connector})
}

/// An editor that opened a document holding `shapes`, as a file opens.
fn opened(shapes: Vec<Value>) -> Editor {
    let doc: Document = serde_json::from_value(json!({
        "shapes": shapes,
        "settings": {"nonOverlap": false}
    }))
    .expect("the document reads");
    let mut e = Editor::new();
    e.open(doc, BTreeMap::new());
    e
}

/// The `connector` field of the shape `id` as the document writes it.
fn written(e: &Editor, id: &str) -> Value {
    serde_json::to_value(get(e, id)).expect("the shape writes")["connector"].clone()
}

mod the_edited_path_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited path of a connector travels in the file › A path on a straight connector is
    /// dropped.
    #[test]
    fn a_path_on_a_straight_connector_is_dropped() {
        let mut shapes = rects();
        shapes.push(joined(
            "straight",
            json!({"path": {"start": [50.0, 0.0], "end": [-50.0, 0.0], "knots": []}}),
        ));
        let e = opened(shapes);
        let c = written(&e, "c");
        assert_eq!(c["route"], "straight", "{c}");
        assert!(c.get("path").is_none(), "{c}");
        assert_eq!(route_of(&e, "c"), [(260.0, 150.0), (380.0, 310.0)]);
        assert!(!e.modified(), "the open marks nothing modified");
        assert_eq!(e.undo_count(), 0);
    }
}

/// The curve with free ends at (300, 300) and (500, 300) holding the knot (400, 200) with the
/// handles (375, 200) and (425, 200) and the end handles (350, 300) and (450, 300), as `c`.
fn free_edited(extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 300.0, "y": 300.0},
        "to": {"x": 500.0, "y": 300.0},
        "route": "curve",
        "points": [],
        "path": {
            "start": [50.0, 0.0],
            "end": [-50.0, 0.0],
            "knots": [{"x": 400.0, "y": 200.0, "in": [-25.0, 0.0], "out": [25.0, 0.0]}]
        }
    });
    if let (Some(c), Value::Object(more)) = (connector.as_object_mut(), extra) {
        c.extend(more);
    }
    json!({"id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 0.0,
           "text": "::center:: Yes", "connector": connector})
}

/// The route of the free edited curve.
const FREE_ROUTE: [(f64, f64); 7] = [
    (300.0, 300.0),
    (350.0, 300.0),
    (375.0, 200.0),
    (400.0, 200.0),
    (425.0, 200.0),
    (450.0, 300.0),
    (500.0, 300.0),
];

mod an_edited_curve_is_the_line_of_the_connector_everywhere {
    use super::*;

    /// An edited curve is the line of the connector everywhere › The box of an edited curve holds
    /// the curve.
    #[test]
    fn the_box_of_an_edited_curve_holds_the_curve() {
        let e = opened(vec![free_edited(json!({}))]);
        assert_eq!(route_of(&e, "c"), FREE_ROUTE);
        let s = get(&e, "c");
        let b = (s.x, s.y, s.x + s.w, s.y + s.h);
        for (got, want) in [b.0, b.1, b.2, b.3]
            .into_iter()
            .zip([300.0, 200.0, 500.0, 300.0])
        {
            assert!((got - want).abs() < 1e-6, "box {b:?}");
        }
    }

    /// An edited curve is the line of the connector everywhere › The label sits at its fraction of
    /// the edited curve.
    #[test]
    fn the_label_sits_at_its_fraction_of_the_edited_curve() {
        let e = opened(vec![free_edited(json!({}))]);
        assert_eq!(route_of(&e, "c"), FREE_ROUTE);
        let c = connector_of(&e, "c");
        let centre = board_core::connectors::point_at(c.route, &c.points, c.label_at());
        assert!(
            (centre.x - 400.0).abs() <= 0.5 && (centre.y - 200.0).abs() <= 0.5,
            "{centre:?}"
        );
    }

    /// An edited curve is the line of the connector everywhere › An edited curve is hit along its
    /// length and not along its chord.
    #[test]
    fn an_edited_curve_is_hit_along_its_length_and_not_along_its_chord() {
        let mut e = opened(vec![free_edited(json!({}))]);
        click(&mut e, 359.38, 250.0);
        assert_eq!(sel(&e), ["c"], "the click on the curve");
        click(&mut e, 900.0, 900.0);
        assert!(sel(&e).is_empty());
        click(&mut e, 400.0, 299.0);
        assert!(sel(&e).is_empty(), "the click on the chord");
    }
}

mod path_editing_keeps_the_automatic_curve_and_the_other_routes {
    use super::*;

    /// Path editing keeps the automatic curve and the other routes › A curve saved without a path
    /// opens as the automatic curve.
    #[test]
    fn a_curve_saved_without_a_path_opens_as_the_automatic_curve() {
        let mut shapes = rects();
        shapes.push(joined("curve", json!({})));
        let e = opened(shapes);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (360.0, 150.0),
                (280.0, 310.0),
                (380.0, 310.0)
            ]
        );
        assert!(!e.modified());
        assert_eq!(e.undo_count(), 0);
    }
}

/// The path handles the delta of a no-op input lists, as JSON (`null` when none).
fn path_handles(e: &mut Editor) -> Value {
    let delta = e.handle(board_core::Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    serde_json::to_value(&delta).expect("the delta writes")["pathHandles"].clone()
}

/// The points of the `part` (`knots` or `controls`) of path handles, rounded to a hundredth.
fn points_of(handles: &Value, part: &str) -> Vec<(f64, f64)> {
    let r = |v: &Value| (v.as_f64().unwrap_or(f64::NAN) * 100.0).round() / 100.0;
    handles[part]
        .as_array()
        .map(|list| list.iter().map(|h| (r(&h["x"]), r(&h["y"]))).collect())
        .unwrap_or_default()
}

/// The spec path on the curve from A to B: the knot (320, 230) with the handles (315, 190) and
/// (325, 270), the end handles (310, 150) and (330, 310).
fn spec_path() -> Value {
    json!({"path": {
        "start": [50.0, 0.0],
        "end": [-50.0, 0.0],
        "knots": [{"x": 320.0, "y": 230.0, "in": [-5.0, -40.0], "out": [5.0, 40.0]}]
    }})
}

/// A and B joined by the automatic curve `c`.
fn automatic_ab() -> Editor {
    let mut shapes = rects();
    shapes.push(joined("curve", json!({})));
    opened(shapes)
}

/// A and B joined by the edited curve `c` of the spec path.
fn edited_ab() -> Editor {
    let mut shapes = rects();
    shapes.push(joined("curve", spec_path()));
    opened(shapes)
}

/// A point of the automatic curve from A to B, the parameter one half, and of the edited one, its
/// knot.
const MIDDLE: (f64, f64) = (320.0, 230.0);

mod a_selected_curve_connector_shows_its_knots_and_control_handles {
    use super::*;

    /// A selected curve connector shows its knots and control handles › An automatic curve shows
    /// its two control handles.
    #[test]
    fn an_automatic_curve_shows_its_two_control_handles() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(h["id"], "c", "{h}");
        assert_eq!(points_of(&h, "controls"), [(360.0, 150.0), (280.0, 310.0)]);
        assert_eq!(points_of(&h, "knots"), []);
    }

    /// A selected curve connector shows its knots and control handles › An edited curve shows its
    /// knots and all its control handles.
    #[test]
    fn an_edited_curve_shows_its_knots_and_all_its_control_handles() {
        let mut e = edited_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(points_of(&h, "knots"), [(320.0, 230.0)], "{h}");
        assert_eq!(
            points_of(&h, "controls"),
            [
                (310.0, 150.0),
                (315.0, 190.0),
                (325.0, 270.0),
                (330.0, 310.0)
            ]
        );
    }

    /// A selected curve connector shows its knots and control handles › An elbow or a straight
    /// connector shows no path handle (after a curve that showed them): no control handle of a
    /// curve on either, no handle at all on the straight connector; the elbow shows only its point
    /// and segment handles (edit-orthogonal-connectors).
    #[test]
    fn an_elbow_or_a_straight_connector_shows_no_path_handle() {
        let mut shapes = rects();
        shapes.push(joined("curve", json!({})));
        let mut elbow = joined("elbow", json!({}));
        elbow["id"] = json!("e");
        elbow["connector"]["to"] = json!({"x": 700.0, "y": 600.0});
        elbow["connector"]["from"] = json!({"x": 600.0, "y": 500.0});
        shapes.push(elbow);
        let mut straight = joined("straight", json!({}));
        straight["id"] = json!("s");
        straight["connector"]["from"] = json!({"x": 600.0, "y": 700.0});
        straight["connector"]["to"] = json!({"x": 800.0, "y": 700.0});
        shapes.push(straight);
        let mut e = opened(shapes);
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert!(!path_handles(&mut e).is_null(), "the curve shows them");
        click(&mut e, 700.0, 550.0);
        assert_eq!(sel(&e), ["e"]);
        let elbow = path_handles(&mut e);
        assert!(
            elbow.is_null() || points_of(&elbow, "controls").is_empty(),
            "the elbow shows no control handle: {elbow}"
        );
        click(&mut e, 700.0, 700.0);
        assert_eq!(sel(&e), ["s"]);
        assert!(path_handles(&mut e).is_null(), "the straight connector");
    }

    /// A selected curve connector shows its knots and control handles › A connector selected with
    /// another shape shows no path handle.
    #[test]
    fn a_connector_selected_with_another_shape_shows_no_path_handle() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert!(!path_handles(&mut e).is_null(), "alone it shows them");
        shift_click(&mut e, 180.0, 130.0);
        assert_eq!(sel(&e), ["c", "A"]);
        assert!(path_handles(&mut e).is_null());
    }

    /// A selected curve connector shows its knots and control handles › A locked curve shows no
    /// path handle.
    #[test]
    fn a_locked_curve_shows_no_path_handle() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert!(!path_handles(&mut e).is_null(), "unlocked it shows them");
        e.handle(board_core::Input::SetLocked {
            locked: Some(true),
            t: 0.0,
        });
        assert!(get(&e, "c").locked);
        assert_eq!(sel(&e), ["c"]);
        assert!(path_handles(&mut e).is_null());
    }

    /// A selected curve connector shows its knots and control handles › The path handles hide
    /// while the label is open.
    #[test]
    fn the_path_handles_hide_while_the_label_is_open() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert!(!path_handles(&mut e).is_null(), "selected it shows them");
        click(&mut e, MIDDLE.0, MIDDLE.1);
        let delta = e.handle(board_core::Input::KeyUp {
            key: "Shift".to_owned(),
            mods: mods(),
            t: 0.0,
        });
        assert_eq!(delta.editing.map(|id| id.0).as_deref(), Some("c"));
        assert!(path_handles(&mut e).is_null());
    }
}

/// The route of the spec path.
const SPEC_ROUTE: [(f64, f64); 7] = [
    (260.0, 150.0),
    (310.0, 150.0),
    (315.0, 190.0),
    (320.0, 230.0),
    (325.0, 270.0),
    (330.0, 310.0),
    (380.0, 310.0),
];

/// A point of the first segment of the edited curve, away from its knot and its handles.
const ON_FIRST: (f64, f64) = (289.77, 156.88);

/// The edited curve from A to B, selected, with the magnet on.
fn selected_edited() -> Editor {
    let mut e = edited_ab();
    e.handle(board_core::Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    click(&mut e, ON_FIRST.0, ON_FIRST.1);
    assert_eq!(sel(&e), ["c"]);
    e
}

/// Press at `from`, move to `to` in 20 steps, no release.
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

/// Each point of `got` lies within a hundredth of the point of `want` at its place.
fn assert_near(got: &[(f64, f64)], want: &[(f64, f64)]) {
    assert_eq!(got.len(), want.len(), "{got:?}");
    for (g, w) in got.iter().zip(want) {
        assert!(
            (g.0 - w.0).abs() <= 0.01 && (g.1 - w.1).abs() <= 0.01,
            "{got:?} != {want:?}"
        );
    }
}

mod dragging_a_knot_or_a_control_handle_reshapes_the_curve {
    use super::*;

    /// Dragging a knot or a control handle reshapes the curve › Dragging a knot moves it with its
    /// handles.
    #[test]
    fn dragging_a_knot_moves_it_with_its_handles() {
        let mut e = selected_edited();
        drag(&mut e, (320.0, 230.0), (420.0, 230.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (310.0, 150.0),
                (415.0, 190.0),
                (420.0, 230.0),
                (425.0, 270.0),
                (330.0, 310.0),
                (380.0, 310.0)
            ]
        );
        let c = connector_of(&e, "c");
        assert_eq!(c.from.shape.as_ref().map(|s| s.0.as_str()), Some("A"));
        assert_eq!(c.to.shape.as_ref().map(|s| s.0.as_str()), Some("B"));
    }

    /// Dragging a knot or a control handle reshapes the curve › Dragging the control handle of an
    /// automatic curve edits it.
    #[test]
    fn dragging_the_control_handle_of_an_automatic_curve_edits_it() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        drag(&mut e, (360.0, 150.0), (360.0, 210.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (360.0, 210.0),
                (280.0, 310.0),
                (380.0, 310.0)
            ]
        );
        assert!(connector_of(&e, "c").path.is_some(), "a manual path");
    }

    /// Dragging a knot or a control handle reshapes the curve › The route follows a knot during
    /// the drag.
    #[test]
    fn the_route_follows_a_knot_during_the_drag() {
        let mut e = selected_edited();
        drag_without_release(&mut e, (320.0, 230.0), (420.0, 230.0));
        assert_eq!(route_of(&e, "c")[3], (420.0, 230.0));
    }

    /// Dragging a knot or a control handle reshapes the curve › Escape gives the curve back during
    /// a knot drag (the knot first follows the pointer).
    #[test]
    fn escape_gives_the_curve_back_during_a_knot_drag() {
        let mut e = selected_edited();
        let steps = e.undo_count();
        drag_without_release(&mut e, (320.0, 230.0), (420.0, 230.0));
        assert_eq!(route_of(&e, "c")[3], (420.0, 230.0), "during the drag");
        key(&mut e, "Escape", mods());
        up(&mut e, 420.0, 230.0);
        assert_eq!(route_of(&e, "c"), SPEC_ROUTE);
        assert_eq!(e.undo_count(), steps);
    }

    /// Dragging a knot or a control handle reshapes the curve › An end handle wins over a control
    /// handle on it.
    #[test]
    fn an_end_handle_wins_over_a_control_handle_on_it() {
        let mut shapes = rects();
        shapes.push(joined(
            "curve",
            json!({"path": {"start": [3.0, 0.0], "end": [-50.0, 0.0], "knots": []}}),
        ));
        let mut e = opened(shapes);
        // The point of the parameter one half of its one segment.
        click(&mut e, 302.375, 230.0);
        assert_eq!(sel(&e), ["c"]);
        drag(&mut e, (260.0, 150.0), (600.0, 500.0));
        let c = connector_of(&e, "c");
        assert_eq!(c.from.shape, None, "the start is detached");
        assert_eq!((c.from.x, c.from.y), (600.0, 500.0));
        assert_eq!(
            route_of(&e, "c")[1],
            (603.0, 500.0),
            "the handle kept its offset"
        );
    }

    /// Dragging a knot or a control handle reshapes the curve › A press on a knot without moving
    /// changes nothing.
    #[test]
    fn a_press_on_a_knot_without_moving_changes_nothing() {
        let mut e = selected_edited();
        let steps = e.undo_count();
        click(&mut e, 320.0, 230.0);
        assert_eq!(route_of(&e, "c"), SPEC_ROUTE);
        assert_eq!(sel(&e), ["c"]);
        assert_eq!(e.undo_count(), steps);
    }
}

mod an_interior_knot_is_a_smooth_join {
    use super::*;

    /// An interior knot is a smooth join › Dragging a handle turns the opposite handle.
    #[test]
    fn dragging_a_handle_turns_the_opposite_handle() {
        let mut e = selected_edited();
        drag(&mut e, (325.0, 270.0), (365.0, 230.0));
        assert_near(
            &route_of(&e, "c"),
            &[
                (260.0, 150.0),
                (310.0, 150.0),
                (279.69, 230.0),
                (320.0, 230.0),
                (365.0, 230.0),
                (330.0, 310.0),
                (380.0, 310.0),
            ],
        );
    }

    /// An interior knot is a smooth join › The end control handles turn nothing.
    #[test]
    fn the_end_control_handles_turn_nothing() {
        let mut e = selected_edited();
        drag(&mut e, (310.0, 150.0), (310.0, 100.0));
        let mut want = SPEC_ROUTE;
        want[1] = (310.0, 100.0);
        assert_eq!(route_of(&e, "c"), want);
    }
}

/// A click with Alt held, and Shift when `shift` is true.
fn alt_click(e: &mut Editor, x: f64, y: f64, shift: bool) {
    let m = board_core::Mods {
        alt: true,
        shift,
        ..board_core::Mods::default()
    };
    e.handle(board_core::Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
    e.handle(board_core::Input::PointerUp {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

/// The line the connector `id` draws, sampled at 64 points of each segment.
fn drawn(e: &Editor, id: &str) -> Vec<(f64, f64)> {
    let c = connector_of(e, id);
    board_core::connectors::line_points(c.route, &c.points)
        .into_iter()
        .map(|p| (p[0], p[1]))
        .collect()
}

/// The route of the connector `id`, its points as pairs.
fn route_points(e: &Editor, id: &str) -> Vec<[f64; 2]> {
    connector_of(e, id).points
}

/// Every point of `line` lies within a hundredth of a document unit of the curve of the route
/// `former` (a chain of cubic segments), read through a flattening fine enough that its own error
/// is far below the tolerance: 4096 steps per segment.
fn assert_on(line: &[(f64, f64)], former: &[[f64; 2]]) {
    let mut fine = vec![former[0]];
    for s in former.windows(4).step_by(3) {
        for k in 1..=4096 {
            let t = f64::from(k) / 4096.0;
            let u = 1.0 - t;
            let (a, b, c, d) = (u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t);
            fine.push([
                a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0],
                a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1],
            ]);
        }
    }
    for p in line {
        let d =
            board_core::connectors::distance_to_polyline(board_core::Pt { x: p.0, y: p.1 }, &fine);
        assert!(d <= 0.01, "{p:?} is {d} away from the former curve");
    }
}

mod an_alt_click_on_the_line_of_the_curve_inserts_a_knot {
    use super::*;

    /// An Alt click on the line of the curve inserts a knot › An Alt click inserts a knot without
    /// changing the curve.
    #[test]
    fn an_alt_click_inserts_a_knot_without_changing_the_curve() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        let former = route_points(&e, "c");
        alt_click(&mut e, 320.0, 230.0, false);
        assert_near(&route_of(&e, "c"), &SPEC_ROUTE);
        assert_eq!(points_of(&path_handles(&mut e), "knots"), [(320.0, 230.0)]);
        assert_on(&drawn(&e, "c"), &former);
        assert_eq!(sel(&e), ["c"]);
    }

    /// An Alt click on the line of the curve inserts a knot › A knot is inserted on the segment
    /// that was clicked.
    #[test]
    fn a_knot_is_inserted_on_the_segment_that_was_clicked() {
        let mut e = selected_edited();
        let former = route_points(&e, "c");
        alt_click(&mut e, 333.13, 285.0, false);
        let knots = points_of(&path_handles(&mut e), "knots");
        assert_near(&knots, &[(320.0, 230.0), (333.13, 285.0)]);
        assert_on(&drawn(&e, "c"), &former);
    }

    /// An Alt click on the line of the curve inserts a knot › An Alt click on an unselected
    /// connector only selects it.
    #[test]
    fn an_alt_click_on_an_unselected_connector_only_selects_it() {
        let mut e = automatic_ab();
        let route = route_of(&e, "c");
        let count = ids(&e).len();
        alt_click(&mut e, MIDDLE.0, MIDDLE.1, false);
        assert_eq!(sel(&e), ["c"]);
        assert_eq!(route_of(&e, "c"), route);
        assert_eq!(ids(&e).len(), count);
    }

    /// An Alt click on the line of the curve inserts a knot › An Alt click on a straight connector
    /// inserts nothing.
    #[test]
    fn an_alt_click_on_a_straight_connector_inserts_nothing() {
        let mut shapes = rects();
        shapes.push(joined("straight", json!({})));
        let mut e = opened(shapes);
        // The middle of the segment from (260, 150) to (380, 310).
        click(&mut e, 320.0, 230.0);
        assert_eq!(sel(&e), ["c"]);
        let steps = e.undo_count();
        alt_click(&mut e, 320.0, 230.0, false);
        assert_eq!(route_of(&e, "c"), [(260.0, 150.0), (380.0, 310.0)]);
        assert_eq!(e.undo_count(), steps);
    }

    /// An Alt click on the line of the curve inserts a knot › An Alt click on a curve selected with
    /// another shape inserts nothing.
    #[test]
    fn an_alt_click_on_a_curve_selected_with_another_shape_inserts_nothing() {
        let mut e = automatic_ab();
        click(&mut e, MIDDLE.0, MIDDLE.1);
        shift_click(&mut e, 180.0, 130.0);
        assert_eq!(sel(&e), ["c", "A"]);
        let route = route_of(&e, "c");
        alt_click(&mut e, MIDDLE.0, MIDDLE.1, false);
        assert_eq!(route_of(&e, "c"), route);
        assert_eq!(sel(&e), ["c"]);
    }
}

mod an_alt_shift_click_on_an_interior_knot_removes_it {
    use super::*;

    /// An Alt Shift click on an interior knot removes it › An Alt Shift click removes a knot.
    #[test]
    fn an_alt_shift_click_removes_a_knot() {
        let mut e = selected_edited();
        alt_click(&mut e, 320.0, 230.0, true);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (310.0, 150.0),
                (330.0, 310.0),
                (380.0, 310.0)
            ]
        );
        assert_eq!(points_of(&path_handles(&mut e), "knots"), []);
        assert!(connector_of(&e, "c").path.is_some(), "still a manual path");
    }

    /// An Alt Shift click on an interior knot removes it › An Alt Shift click on the line removes
    /// nothing.
    #[test]
    fn an_alt_shift_click_on_the_line_removes_nothing() {
        let mut e = selected_edited();
        let steps = e.undo_count();
        let count = ids(&e).len();
        alt_click(&mut e, ON_FIRST.0, ON_FIRST.1, true);
        assert_eq!(route_of(&e, "c"), SPEC_ROUTE);
        assert_eq!(ids(&e).len(), count);
        assert_eq!(e.undo_count(), steps);
    }
}

/// Each point of `route` moved by (`dx`, `dy`).
fn shifted(route: &[(f64, f64)], dx: f64, dy: f64) -> Vec<(f64, f64)> {
    route.iter().map(|p| (p.0 + dx, p.1 + dy)).collect()
}

/// The magnet and the guides off, as the scenarios of the moves say.
fn free_moves(e: &mut Editor) {
    e.handle(board_core::Input::SetSnap {
        enabled: false,
        t: 0.0,
    });
    guides_off(e);
}

mod an_edited_curve_keeps_its_attachments_as_its_shapes_move {
    use super::*;

    /// An edited curve keeps its attachments as its shapes move › An attached shape carries its end
    /// and its end handle only.
    #[test]
    fn an_attached_shape_carries_its_end_and_its_end_handle_only() {
        let mut e = edited_ab();
        free_moves(&mut e);
        assert_eq!(route_of(&e, "c"), SPEC_ROUTE);
        let want = [
            (260.0, 150.0),
            (310.0, 150.0),
            (315.0, 190.0),
            (320.0, 230.0),
            (325.0, 270.0),
            (330.0, 410.0),
            (380.0, 410.0),
        ];
        drag_without_release(&mut e, (500.0, 330.0), (500.0, 430.0));
        assert_eq!(pos(&e, "B"), (380.0, 360.0));
        assert_near(&route_of(&e, "c"), &want);
        up(&mut e, 500.0, 430.0);
        assert_near(&route_of(&e, "c"), &want);
        let c = connector_of(&e, "c");
        assert_eq!(c.to.shape.as_ref().map(|s| s.0.as_str()), Some("B"));
    }

    /// An edited curve keeps its attachments as its shapes move › A moved edited curve carries its
    /// knots.
    #[test]
    fn a_moved_edited_curve_carries_its_knots() {
        let mut e = opened(vec![free_edited(json!({}))]);
        free_moves(&mut e);
        click(&mut e, 359.38, 250.0);
        assert_eq!(sel(&e), ["c"]);
        key(&mut e, "ArrowRight", shift());
        assert_near(&route_of(&e, "c"), &shifted(&FREE_ROUTE, 10.0, 0.0));
        undo(&mut e);
        assert_near(&route_of(&e, "c"), &FREE_ROUTE);
    }

    /// An edited curve keeps its attachments as its shapes move › The knots of a curve between
    /// members follow their Base.
    #[test]
    fn the_knots_of_a_curve_between_members_follow_their_base() {
        let mut e = opened(vec![
            json!({"id": "B", "kind": "base", "x": 100.0, "y": 100.0, "w": 600.0, "h": 400.0}),
            json!({"id": "C1", "kind": "crewBar", "parent": "B",
                   "x": 200.0, "y": 250.0, "w": 100.0, "h": 44.0}),
            json!({"id": "C2", "kind": "crewBar", "parent": "B",
                   "x": 450.0, "y": 250.0, "w": 100.0, "h": 44.0}),
            json!({"id": "c", "kind": "connector", "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0,
            "connector": {
                "from": {"x": 300.0, "y": 272.0, "shape": "C1", "anchor": "right"},
                "to": {"x": 450.0, "y": 272.0, "shape": "C2", "anchor": "left"},
                "route": "curve",
                "points": [],
                "path": {
                    "start": [50.0, 0.0],
                    "end": [-50.0, 0.0],
                    "knots": [{"x": 375.0, "y": 200.0, "in": [-25.0, 0.0],
                               "out": [25.0, 0.0]}]
                }
            }}),
        ]);
        free_moves(&mut e);
        let before = route_of(&e, "c");
        assert_eq!(
            before,
            [
                (300.0, 272.0),
                (350.0, 272.0),
                (350.0, 200.0),
                (375.0, 200.0),
                (400.0, 200.0),
                (400.0, 272.0),
                (450.0, 272.0)
            ]
        );
        drag(&mut e, (400.0, 450.0), (500.0, 450.0));
        assert_eq!(pos(&e, "B"), (200.0, 100.0));
        assert_near(&route_of(&e, "c"), &shifted(&before, 100.0, 0.0));
        undo(&mut e);
        assert_eq!(pos(&e, "B"), (100.0, 100.0));
        assert_near(&route_of(&e, "c"), &before);
    }
}

/// The ids the document holds now and not in `before`, in paint order.
fn added(e: &Editor, before: &[String]) -> Vec<String> {
    ids(e)
        .into_iter()
        .filter(|id| !before.contains(id))
        .collect()
}

/// The connector among `ids`.
fn connector_among(e: &Editor, ids: &[String]) -> String {
    ids.iter()
        .find(|id| get(e, id).connector.is_some())
        .cloned()
        .expect("a connector")
}

/// The shape an end of the connector `id` is attached to, for each end.
fn targets(e: &Editor, id: &str) -> (Option<String>, Option<String>) {
    let c = connector_of(e, id);
    let t = |end: &board_core::End| end.shape.as_ref().map(|s| s.0.clone());
    (t(&c.from), t(&c.to))
}

/// A, B and the edited curve `c` between them, all three selected, the magnet and guides off.
fn all_three_selected() -> Editor {
    let mut e = edited_ab();
    free_moves(&mut e);
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["A", "B", "c"]);
    e
}

mod a_copied_connector_keeps_its_edited_path {
    use super::*;

    /// A copied connector keeps its edited path › A duplicate keeps the edited curve.
    #[test]
    fn a_duplicate_keeps_the_edited_curve() {
        let mut e = opened(vec![free_edited(json!({}))]);
        click(&mut e, 359.38, 250.0);
        assert_eq!(sel(&e), ["c"]);
        let original = get(&e, "c").clone();
        let before = ids(&e);
        key(&mut e, "d", accel());
        let new = added(&e, &before);
        assert_eq!(new.len(), 1);
        assert_near(&route_of(&e, &new[0]), &shifted(&FREE_ROUTE, 24.0, 24.0));
        assert!(connector_of(&e, &new[0]).path.is_some());
        assert_eq!(get(&e, "c"), &original);
    }

    /// A copied connector keeps its edited path › Copy and paste keep the edited curve.
    #[test]
    fn copy_and_paste_keep_the_edited_curve() {
        let mut e = all_three_selected();
        let fragment = e.copy_fragment().expect("a copy");
        let before = ids(&e);
        e.handle(board_core::Input::Paste {
            fragment,
            x: 1000.0,
            y: 1000.0,
            t: 0.0,
        });
        let new = added(&e, &before);
        assert_eq!(new.len(), 3);
        let k = connector_among(&e, &new);
        let (from, to) = targets(&e, &k);
        assert!(
            from.as_ref().is_some_and(|f| new.contains(f))
                && to.as_ref().is_some_and(|t| new.contains(t)),
            "{from:?} {to:?}"
        );
        let a = get(&e, from.as_deref().unwrap_or_default());
        let (dx, dy) = (a.x - 100.0, a.y - 100.0);
        assert!(dx != 0.0 || dy != 0.0, "the paste moved the copies");
        assert_near(&route_of(&e, &k), &shifted(&SPEC_ROUTE, dx, dy));
        let knot = &connector_of(&e, &k).path.expect("a path").knots[0];
        assert!((knot.x - (320.0 + dx)).abs() <= 0.01 && (knot.y - (230.0 + dy)).abs() <= 0.01);
    }

    /// A copied connector keeps its edited path › An Alt drag on another shape keeps the edited
    /// curve.
    #[test]
    fn an_alt_drag_on_another_shape_keeps_the_edited_curve() {
        let mut e = all_three_selected();
        let original = get(&e, "c").clone();
        let before = ids(&e);
        let alt = board_core::Mods {
            alt: true,
            ..board_core::Mods::default()
        };
        e.handle(board_core::Input::PointerDown {
            x: 180.0,
            y: 130.0,
            button: 0,
            mods: alt,
            t: 0.0,
        });
        for i in 1..=20 {
            e.handle(board_core::Input::PointerMove {
                x: 180.0 + 10.0 * f64::from(i),
                y: 130.0,
                mods: alt,
                t: 0.0,
            });
        }
        e.handle(board_core::Input::PointerUp {
            x: 380.0,
            y: 130.0,
            button: 0,
            mods: alt,
            t: 0.0,
        });
        let new = added(&e, &before);
        assert_eq!(new.len(), 3);
        let k = connector_among(&e, &new);
        let (from, to) = targets(&e, &k);
        assert!(
            from.as_ref().is_some_and(|f| new.contains(f))
                && to.as_ref().is_some_and(|t| new.contains(t)),
            "{from:?} {to:?}"
        );
        assert_near(&route_of(&e, &k), &shifted(&SPEC_ROUTE, 200.0, 0.0));
        assert_eq!(get(&e, "c"), &original);
    }
}

mod an_edited_path_travels_with_its_connector {
    use super::*;

    /// An edited path travels with its connector › A duplicated page keeps the edited curve.
    #[test]
    fn a_duplicated_page_keeps_the_edited_curve() {
        let mut e = edited_ab();
        let first = current(&e);
        duplicate_page(&mut e, &first, None);
        assert_ne!(current(&e), first, "the copy is the current page");
        let copy = ids(&e);
        assert_eq!(copy.len(), 3);
        assert!(
            copy.iter()
                .all(|id| !["A", "B", "c"].contains(&id.as_str()))
        );
        let k = connector_among(&e, &copy);
        let (from, to) = targets(&e, &k);
        assert_eq!(
            (from.as_deref(), to.as_deref()),
            (Some(copy[0].as_str()), Some(copy[1].as_str()))
        );
        assert_eq!(route_of(&e, &k), SPEC_ROUTE);
        assert!(connector_of(&e, &k).path.is_some());
    }
}

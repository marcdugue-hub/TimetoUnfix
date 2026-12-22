//! Spec `connectors` and `document-file` (change `edit-orthogonal-connectors`): the manual route of
//! a right-angle connector in the editor, its geometry, its handles and its gestures, driven by
//! recorded inputs. Documents holding waypoints are built as JSON, the way a file holds them.

mod common;

use std::collections::BTreeMap;

use board_core::{Document, Editor};
use common::*;
use serde_json::{Value, json};

/// Rectangles A at (100, 100) and B at (400, 300), both 160 by 100.
fn rects() -> Vec<Value> {
    vec![
        json!({"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0}),
        json!({"id": "B", "kind": "shapeRect", "x": 400.0, "y": 300.0, "w": 160.0, "h": 100.0}),
    ]
}

/// A connector `c` of the route `route` from the right anchor of A to the left anchor of B, whose
/// `connector` field also holds `extra`.
fn joined(route: &str, extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 260.0, "y": 150.0, "shape": "A", "anchor": "right"},
        "to": {"x": 400.0, "y": 350.0, "shape": "B", "anchor": "left"},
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

/// A and B joined by the connector `c` of `route` holding `extra`.
fn ab(route: &str, extra: Value) -> Editor {
    let mut shapes = rects();
    shapes.push(joined(route, extra));
    opened(shapes)
}

/// The `connector` field of the shape `id` as the document writes it.
fn written(e: &Editor, id: &str) -> Value {
    serde_json::to_value(get(e, id)).expect("the shape writes")["connector"].clone()
}

/// The automatic right-angle route from A to B.
const AUTO_AB: [(f64, f64); 4] = [
    (260.0, 150.0),
    (330.0, 150.0),
    (330.0, 350.0),
    (400.0, 350.0),
];

mod the_edited_right_angle_route_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited right-angle route of a connector travels in the file › Waypoints on a curve
    /// connector are dropped.
    #[test]
    fn waypoints_on_a_curve_connector_are_dropped() {
        let e = ab(
            "curve",
            json!({"waypoints": [[330.0, 150.0], [330.0, 350.0]]}),
        );
        let c = written(&e, "c");
        assert_eq!(c["route"], "curve", "{c}");
        assert!(c.get("waypoints").is_none(), "{c}");
        assert!(!e.modified(), "the open marks nothing modified");
        assert_eq!(e.undo_count(), 0);
    }

    /// The edited right-angle route of a connector travels in the file › Waypoints that are not
    /// orthogonal are dropped on opening.
    #[test]
    fn waypoints_that_are_not_orthogonal_are_dropped_on_opening() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [360.0, 350.0]]}),
        );
        let c = written(&e, "c");
        assert!(c.get("waypoints").is_none(), "{c}");
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert!(!e.modified(), "the open marks nothing modified");
        assert_eq!(e.undo_count(), 0);
    }
}

mod path_editing_keeps_the_automatic_curve_and_the_other_routes {
    use super::*;

    /// Path editing keeps the automatic curve and the other routes › A right-angle connector saved
    /// without waypoints opens as the automatic route.
    #[test]
    fn a_right_angle_connector_saved_without_waypoints_opens_as_the_automatic_route() {
        let e = ab("elbow", json!({}));
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert!(!e.modified());
        assert_eq!(e.undo_count(), 0);
    }
}

/// The right-angle connector `c` with free ends at (300, 300) and (500, 300) holding the manual
/// route (300, 300), (300, 200), (500, 200), (500, 300), with the label "Yes".
fn free_u() -> Value {
    json!({"id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 0.0,
    "text": "::center:: Yes",
    "connector": {
        "from": {"x": 300.0, "y": 300.0},
        "to": {"x": 500.0, "y": 300.0},
        "route": "elbow",
        "points": [],
        "waypoints": [[300.0, 200.0], [500.0, 200.0]]
    }})
}

/// The route of `free_u`.
const FREE_U: [(f64, f64); 4] = [
    (300.0, 300.0),
    (300.0, 200.0),
    (500.0, 200.0),
    (500.0, 300.0),
];

mod an_edited_right_angle_route_is_the_line_of_the_connector_everywhere {
    use super::*;

    /// An edited right-angle route is the line of the connector everywhere › The box of an edited
    /// right-angle route holds the route.
    #[test]
    fn the_box_of_an_edited_right_angle_route_holds_the_route() {
        let e = opened(vec![free_u()]);
        assert_eq!(route_of(&e, "c"), FREE_U);
        let s = get(&e, "c");
        let b = (s.x, s.y, s.x + s.w, s.y + s.h);
        for (got, want) in [b.0, b.1, b.2, b.3]
            .into_iter()
            .zip([300.0, 200.0, 500.0, 300.0])
        {
            assert!((got - want).abs() < 1e-6, "box {b:?}");
        }
    }

    /// An edited right-angle route is the line of the connector everywhere › The label sits at its
    /// fraction of the edited right-angle route.
    #[test]
    fn the_label_sits_at_its_fraction_of_the_edited_right_angle_route() {
        let e = opened(vec![free_u()]);
        assert_eq!(route_of(&e, "c"), FREE_U);
        let c = connector_of(&e, "c");
        let centre = board_core::connectors::point_at(c.route, &c.points, c.label_at());
        assert!(
            (centre.x - 400.0).abs() <= 0.5 && (centre.y - 200.0).abs() <= 0.5,
            "{centre:?}"
        );
    }

    /// An edited right-angle route is the line of the connector everywhere › An edited right-angle
    /// route is hit along its length and not along its chord.
    #[test]
    fn an_edited_right_angle_route_is_hit_along_its_length_and_not_along_its_chord() {
        let mut e = opened(vec![free_u()]);
        click(&mut e, 400.0, 201.0);
        assert_eq!(sel(&e), ["c"], "the click on the route");
        click(&mut e, 900.0, 900.0);
        assert!(sel(&e).is_empty());
        click(&mut e, 400.0, 299.0);
        assert!(sel(&e).is_empty(), "the click on the chord");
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

/// The points of the `part` (`knots` or `segments`) of path handles, rounded to a hundredth.
fn points_of(handles: &Value, part: &str) -> Vec<(f64, f64)> {
    let r = |v: &Value| (v.as_f64().unwrap_or(f64::NAN) * 100.0).round() / 100.0;
    handles[part]
        .as_array()
        .map(|list| list.iter().map(|h| (r(&h["x"]), r(&h["y"]))).collect())
        .unwrap_or_default()
}

/// A point of the middle segment of the route from A to B, away from its middle and its ends.
const ON_MIDDLE: (f64, f64) = (330.0, 200.0);

mod a_selected_right_angle_connector_shows_its_points_and_segment_handles {
    use super::*;

    /// A selected right-angle connector shows its points and segment handles › A press on the
    /// line away from the handles moves the selected right-angle connector.
    #[test]
    fn a_press_on_the_line_away_from_the_handles_moves_the_selected_right_angle_connector() {
        let mut e = opened(vec![json!({
            "id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 100.0,
            "connector": {"from": {"x": 300.0, "y": 300.0}, "to": {"x": 500.0, "y": 400.0},
                          "route": "elbow", "points": []}
        })]);
        e.handle(board_core::Input::SetSnap {
            enabled: false,
            t: 0.0,
        });
        assert_eq!(
            route_of(&e, "c"),
            [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
        );
        click(&mut e, 340.0, 300.0);
        assert_eq!(sel(&e), ["c"]);
        assert!(!path_handles(&mut e).is_null(), "it shows its handles");
        drag(&mut e, (340.0, 300.0), (440.0, 300.0));
        let c = connector_of(&e, "c");
        assert_eq!(
            (c.from.x, c.from.y, c.to.x, c.to.y),
            (400.0, 300.0, 600.0, 400.0)
        );
        assert_eq!(
            route_of(&e, "c"),
            [(400.0, 300.0), (600.0, 300.0), (600.0, 400.0)]
        );
        assert!(c.waypoints.is_none(), "no manual route");
    }

    /// A selected right-angle connector shows its points and segment handles › An automatic
    /// right-angle route shows its elbows and segment handles.
    #[test]
    fn an_automatic_right_angle_route_shows_its_elbows_and_segment_handles() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(h["id"], "c", "{h}");
        assert_eq!(points_of(&h, "knots"), [(330.0, 150.0), (330.0, 350.0)]);
        assert_eq!(
            points_of(&h, "segments"),
            [(295.0, 150.0), (330.0, 250.0), (365.0, 350.0)]
        );
        let horizontal: Vec<bool> = h["segments"]
            .as_array()
            .map(|l| l.iter().map(|s| s["horizontal"] == true).collect())
            .unwrap_or_default();
        assert_eq!(horizontal, [true, false, true], "{h}");
        assert_eq!(points_of(&h, "controls"), []);
    }

    /// A selected right-angle connector shows its points and segment handles › An edited
    /// right-angle route shows its inserted points.
    #[test]
    fn an_edited_right_angle_route_shows_its_inserted_points() {
        let mut e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 250.0], [330.0, 350.0]]}),
        );
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(
            points_of(&h, "knots"),
            [(330.0, 150.0), (330.0, 250.0), (330.0, 350.0)],
            "{h}"
        );
        assert_eq!(
            points_of(&h, "segments"),
            [
                (295.0, 150.0),
                (330.0, 200.0),
                (330.0, 300.0),
                (365.0, 350.0)
            ]
        );
    }

    /// A selected right-angle connector shows its points and segment handles › A right-angle
    /// connector selected with another shape shows no path handle.
    #[test]
    fn a_right_angle_connector_selected_with_another_shape_shows_no_path_handle() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        shift_click(&mut e, 180.0, 130.0);
        assert_eq!(sel(&e), ["c", "A"]);
        assert!(path_handles(&mut e).is_null());
    }

    /// A selected right-angle connector shows its points and segment handles › A locked
    /// right-angle connector shows no path handle.
    #[test]
    fn a_locked_right_angle_connector_shows_no_path_handle() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        e.handle(board_core::Input::SetLocked {
            locked: Some(true),
            t: 0.0,
        });
        assert!(get(&e, "c").locked);
        assert_eq!(sel(&e), ["c"]);
        assert!(path_handles(&mut e).is_null());
    }
}

/// The editor `e` with the magnet on and the connector `c` selected by a click at `at`.
fn selected(mut e: Editor, at: (f64, f64)) -> Editor {
    e.handle(board_core::Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    click(&mut e, at.0, at.1);
    assert_eq!(sel(&e), ["c"]);
    e
}

mod dragging_a_segment_of_a_right_angle_connector_moves_it_perpendicular_to_itself {
    use super::*;

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › A press
    /// on a segment handle without moving changes nothing.
    #[test]
    fn a_press_on_a_segment_handle_without_moving_changes_nothing() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let steps = e.undo_count();
        click(&mut e, 330.0, 250.0);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(sel(&e), ["c"]);
        assert_eq!(e.undo_count(), steps);
    }
}

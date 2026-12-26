//! Spec `document-file`, requirement "The edited right-angle route of a connector travels in the
//! file" (change `edit-orthogonal-connectors`, design D1): the manual route of a right-angle
//! connector, an optional `waypoints` of the `connector` field, written only when present and read
//! leniently.

use board_model::Shape;
use serde_json::{Value, json};

/// A right-angle connector shape from the right anchor of `shape-1` to the left anchor of
/// `shape-2`, whose `connector` field also holds `extra`.
fn elbow_with(extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 260, "y": 150, "shape": "shape-1", "anchor": "right"},
        "to": {"x": 400, "y": 350, "shape": "shape-2", "anchor": "left"},
        "route": "elbow",
        "points": [[260, 150], [330, 150], [330, 350], [400, 350]]
    });
    if let (Some(c), Value::Object(more)) = (connector.as_object_mut(), extra) {
        c.extend(more);
    }
    json!({
        "id": "connector-3", "kind": "connector", "x": 260, "y": 150, "w": 140, "h": 200,
        "connector": connector
    })
}

/// The `connector` field of the shape read from `json` and written back.
fn written_connector(json: Value) -> Value {
    let shape: Shape = serde_json::from_value(json).expect("the shape reads");
    serde_json::to_value(&shape).expect("the shape writes")["connector"].clone()
}

mod the_edited_right_angle_route_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited right-angle route of a connector travels in the file › An edited right-angle
    /// route is written with its waypoints: a `connector` read with `waypoints` writes the same
    /// `waypoints` back.
    #[test]
    fn an_edited_right_angle_route_is_written_with_its_waypoints() {
        let waypoints = json!([[330.0, 150.0], [330.0, 250.0], [330.0, 350.0]]);
        let written = written_connector(elbow_with(json!({ "waypoints": waypoints })));
        assert_eq!(written["waypoints"], waypoints, "{written}");
        assert_eq!(written["route"], "elbow");
    }

    /// The edited right-angle route of a connector travels in the file › A right-angle connector
    /// with no manual route writes no waypoints
    #[test]
    fn a_right_angle_connector_with_no_manual_route_writes_no_waypoints() {
        let written = written_connector(elbow_with(json!({})));
        assert!(written.get("waypoints").is_none(), "{written}");
        assert_eq!(written["route"], "elbow");
    }

    /// The edited right-angle route of a connector travels in the file › Waypoints that cannot be
    /// read open as the automatic route: the shape reads with no error and writes no `waypoints`.
    #[test]
    fn waypoints_that_cannot_be_read_open_as_the_automatic_route() {
        let written = written_connector(elbow_with(json!({ "waypoints": "left" })));
        assert!(written.get("waypoints").is_none(), "{written}");
        assert_eq!(written["route"], "elbow");
        assert_eq!(written["from"]["shape"], "shape-1");
    }

    /// The edited right-angle route of a connector travels in the file › Waypoints that are not
    /// orthogonal are dropped on opening (and an empty list too).
    #[test]
    fn waypoints_that_are_not_orthogonal_are_dropped_on_opening() {
        for waypoints in [json!([[330, 150], [360, 350]]), json!([])] {
            let written = written_connector(elbow_with(json!({ "waypoints": waypoints })));
            assert!(written.get("waypoints").is_none(), "{waypoints}: {written}");
            assert_eq!(written["route"], "elbow");
            assert_eq!(written["to"]["shape"], "shape-2");
        }
    }
}

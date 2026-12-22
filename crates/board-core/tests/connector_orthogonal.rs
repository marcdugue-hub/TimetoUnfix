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
const AUTO_AB: [(f64, f64); 4] = [(260.0, 150.0), (330.0, 150.0), (330.0, 350.0), (400.0, 350.0)];

mod the_edited_right_angle_route_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited right-angle route of a connector travels in the file › Waypoints on a curve
    /// connector are dropped.
    #[test]
    fn waypoints_on_a_curve_connector_are_dropped() {
        let e = ab("curve", json!({"waypoints": [[330.0, 150.0], [330.0, 350.0]]}));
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
        let e = ab("elbow", json!({"waypoints": [[330.0, 150.0], [360.0, 350.0]]}));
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

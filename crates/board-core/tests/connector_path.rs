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

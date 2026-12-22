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

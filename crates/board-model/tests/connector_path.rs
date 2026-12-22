//! Spec `document-file`, requirement "The edited path of a connector travels in the file" (change
//! `edit-bezier-connectors`, design D1): the manual path of a curve connector, an optional `path`
//! of the `connector` field, written only when present and read leniently.

use board_model::Shape;
use serde_json::{Value, json};

/// A curve connector shape from the right anchor of `shape-1` to the left anchor of `shape-2`,
/// whose `connector` field also holds `extra`.
fn curve_with(extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 260, "y": 150, "shape": "shape-1", "anchor": "right"},
        "to": {"x": 380, "y": 310, "shape": "shape-2", "anchor": "left"},
        "route": "curve",
        "points": [[260, 150], [360, 150], [280, 310], [380, 310]]
    });
    if let (Some(c), Value::Object(more)) = (connector.as_object_mut(), extra) {
        c.extend(more);
    }
    json!({
        "id": "connector-3", "kind": "connector", "x": 260, "y": 150, "w": 120, "h": 160,
        "connector": connector
    })
}

/// The `connector` field of the shape read from `json` and written back.
fn written_connector(json: Value) -> Value {
    let shape: Shape = serde_json::from_value(json).expect("the shape reads");
    serde_json::to_value(&shape).expect("the shape writes")["connector"].clone()
}

mod the_edited_path_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited path of a connector travels in the file › An edited curve is written with its
    /// path: a `connector` read with a `path` writes the same `path` back.
    #[test]
    fn an_edited_curve_is_written_with_its_path() {
        let path = json!({
            "start": [50.0, 0.0],
            "end": [-50.0, 0.0],
            "knots": [{"x": 320.0, "y": 230.0, "in": [-5.0, -40.0], "out": [5.0, 40.0]}]
        });
        let written = written_connector(curve_with(json!({ "path": path })));
        assert_eq!(written["path"], path, "{written}");
    }

    /// The edited path of a connector travels in the file › A curve with no path writes no path.
    #[test]
    fn a_curve_with_no_path_writes_no_path() {
        let written = written_connector(curve_with(json!({})));
        assert!(written.get("path").is_none(), "{written}");
        assert_eq!(written["route"], "curve");
    }

    /// The edited path of a connector travels in the file › A path that cannot be read opens as
    /// the automatic curve: the shape reads with no error and writes no `path`.
    #[test]
    fn a_path_that_cannot_be_read_opens_as_the_automatic_curve() {
        let written = written_connector(curve_with(json!({
            "path": {"start": [50, 0], "end": "left", "knots": 7}
        })));
        assert!(written.get("path").is_none(), "{written}");
        assert_eq!(written["route"], "curve");
        assert_eq!(written["from"]["shape"], "shape-1");
    }
}

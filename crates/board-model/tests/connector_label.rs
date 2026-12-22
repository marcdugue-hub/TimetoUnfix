//! Spec `document-file`, requirement "The label of a connector travels in the file" (change
//! `connector-label`, design D2): the fraction of the label along the route, an optional
//! `labelAt` of the `connector` field, written only when it is not 0.5, read leniently.

use board_model::{Anchor, Connector, End, Route, Shape, ShapeId};

/// A connector from the right anchor of `shape-1` to the left anchor of `shape-2`, the label at
/// the fraction given.
fn a_connector(label_at: Option<f64>) -> Shape {
    let mut s: Shape = serde_json::from_str(
        r#"{"id":"connector-3","kind":"connector","x":0,"y":0,"w":0,"h":0,"text":"::center:: Yes"}"#,
    )
    .expect("a connector shape reads");
    s.connector = Some(Connector {
        from: End {
            x: 260.0,
            y: 150.0,
            shape: Some(ShapeId::new("shape-1")),
            anchor: Some(Anchor::Right),
        },
        to: End {
            x: 400.0,
            y: 150.0,
            shape: Some(ShapeId::new("shape-2")),
            anchor: Some(Anchor::Left),
        },
        route: Route::Elbow,
        points: vec![[260.0, 150.0], [400.0, 150.0]],
        start_head: None,
        end_head: None,
        label_at,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    s
}

/// The `connector` field of a written shape, as JSON.
fn connector_json(s: &Shape) -> serde_json::Value {
    serde_json::to_value(s).expect("the shape writes")["connector"].clone()
}

/// The `connector` field of a shape read from `json`.
fn connector_of(json: &str) -> Connector {
    let read: Shape = serde_json::from_str(json).expect("the shape reads");
    read.connector.expect("the connector field reads")
}

/// A shape whose `connector` field holds `labelAt` written as `value`.
fn with_label_at(value: &str) -> String {
    format!(
        r#"{{"id":"connector-3","kind":"connector","x":0,"y":0,"w":0,"h":0,"text":"::center:: Yes","connector":{{"from":{{"x":260,"y":150}},"to":{{"x":400,"y":150}},"route":"straight","labelAt":{value}}}}}"#
    )
}

/// The label of a connector travels in the file › A label in the middle writes no fraction.
#[test]
fn a_label_in_the_middle_writes_no_fraction() {
    let s = a_connector(None);
    let json = connector_json(&s);
    assert!(json.get("labelAt").is_none(), "{json}");
    assert_eq!(s.connector.as_ref().unwrap().label_at(), 0.5);
}

/// The label of a connector travels in the file › A label is written with its text and its
/// fraction.
#[test]
fn a_label_is_written_with_its_fraction() {
    let s = a_connector(Some(0.25));
    let json = connector_json(&s);
    assert_eq!(json["labelAt"], serde_json::json!(0.25));
    let written = serde_json::to_string(&s).unwrap();
    assert!(written.contains(r#""labelAt":0.25"#), "{written}");
    assert_eq!(s.connector.as_ref().unwrap().label_at(), 0.25);
    let read: Shape = serde_json::from_str(&written).unwrap();
    assert_eq!(read, s);
}

/// The label of a connector travels in the file › A fraction that cannot be read opens in the
/// middle.
#[test]
fn a_fraction_that_cannot_be_read_opens_in_the_middle() {
    let c = connector_of(&with_label_at(r#""half""#));
    assert_eq!(c.label_at, None);
    assert_eq!(c.label_at(), 0.5);
    assert_eq!(c.route, Route::Straight);
    assert_eq!(connector_of(&with_label_at("7")).label_at, Some(1.0));
    assert_eq!(connector_of(&with_label_at("-3")).label_at, Some(0.0));
    assert_eq!(connector_of(&with_label_at("null")).label_at, None);
    assert_eq!(connector_of(&with_label_at("0.75")).label_at, Some(0.75));
}

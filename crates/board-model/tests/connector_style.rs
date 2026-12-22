//! Spec `document-file`, requirement "A connector travels in the file" (change `connector-style`,
//! design D2): the arrowheads of the two ends, written as words only when they differ from the
//! default of their end, read leniently, and the route word `curve`.

use board_model::{Anchor, Connector, End, Head, Route, Shape, ShapeId};

/// A connector from the right anchor of `shape-1` to a free end at (500, 400), with the heads
/// given.
fn a_connector(start_head: Option<Head>, end_head: Option<Head>) -> Shape {
    let mut s: Shape =
        serde_json::from_str(r#"{"id":"connector-3","kind":"connector","x":0,"y":0,"w":0,"h":0}"#)
            .expect("a connector shape reads");
    s.connector = Some(Connector {
        from: End {
            x: 260.0,
            y: 150.0,
            shape: Some(ShapeId::new("shape-1")),
            anchor: Some(Anchor::Right),
        },
        to: End {
            x: 500.0,
            y: 400.0,
            shape: None,
            anchor: None,
        },
        route: Route::Elbow,
        points: vec![[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]],
        start_head,
        end_head,
        label_at: None,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    s
}

/// The `connector` field of a shape read from `json`.
fn connector_of(json: &str) -> Connector {
    let read: Shape = serde_json::from_str(json).expect("the shape reads");
    read.connector.expect("the connector field reads")
}

/// A connector travels in the file › A connector with the default heads writes no head field.
#[test]
fn a_connector_with_the_default_heads_writes_no_head_field() {
    let shape = a_connector(None, None);
    let text = serde_json::to_string(&shape).unwrap();
    assert!(!text.contains("startHead"), "{text}");
    assert!(!text.contains("endHead"), "{text}");
    let c = shape.connector.as_ref().unwrap();
    assert_eq!(
        c.start_head(),
        Head::None,
        "no head at the start by default"
    );
    assert_eq!(
        c.end_head(),
        Head::Arrow,
        "an open arrow at the end by default"
    );
    assert_eq!(serde_json::from_str::<Shape>(&text).unwrap(), shape);
}

/// A connector travels in the file › The heads and the curve are written in the file: the heads as
/// words.
#[test]
fn the_heads_are_written_as_words() {
    let shape = a_connector(Some(Head::Circle), Some(Head::None));
    let text = serde_json::to_string(&shape).unwrap();
    assert!(text.contains(r#""startHead":"circle""#), "{text}");
    assert!(text.contains(r#""endHead":"none""#), "{text}");
    let back: Shape = serde_json::from_str(&text).unwrap();
    assert_eq!(back, shape);
    let c = back.connector.unwrap();
    assert_eq!(c.start_head(), Head::Circle);
    assert_eq!(c.end_head(), Head::None);
    for (head, word) in [
        (Head::None, "none"),
        (Head::Arrow, "arrow"),
        (Head::Triangle, "triangle"),
        (Head::Circle, "circle"),
        (Head::Diamond, "diamond"),
    ] {
        let text = serde_json::to_string(&a_connector(Some(head), None)).unwrap();
        assert!(text.contains(&format!(r#""startHead":"{word}""#)), "{text}");
    }
}

/// A connector travels in the file › An unknown head opens as the default.
#[test]
fn an_unknown_head_opens_as_the_default() {
    let c = connector_of(
        r#"{"id":"c","kind":"connector","x":0,"y":0,"w":10,"h":10,"connector":{"from":{"x":0,"y":0},"to":{"x":10,"y":10},"route":"elbow","points":[],"startHead":"star","endHead":7}}"#,
    );
    assert_eq!(c.start_head, None);
    assert_eq!(c.end_head, None);
    assert_eq!(c.start_head(), Head::None);
    assert_eq!(c.end_head(), Head::Arrow);
    assert_eq!(c.route, Route::Elbow, "the rest of the field is read");
}

/// A connector travels in the file › The heads and the curve are written in the file: the route
/// word `curve`, and an unknown word still reads as `elbow`.
#[test]
fn the_route_curve_reads_and_writes() {
    let mut shape = a_connector(None, None);
    shape.connector.as_mut().unwrap().route = Route::Curve;
    let text = serde_json::to_string(&shape).unwrap();
    assert!(text.contains(r#""route":"curve""#), "{text}");
    assert_eq!(serde_json::from_str::<Shape>(&text).unwrap(), shape);
    let c = connector_of(
        r#"{"id":"c","kind":"connector","x":0,"y":0,"w":10,"h":10,"connector":{"from":{"x":0,"y":0},"to":{"x":10,"y":10},"route":"curved","points":[]}}"#,
    );
    assert_eq!(c.route, Route::Elbow);
}

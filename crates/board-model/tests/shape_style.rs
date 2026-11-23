//! Spec `shape-definitions`, requirement "Every kind has one definition in the table", and spec
//! `document-file`, requirement "The style of a free shape travels in the file" (change
//! `shape-style`, design D4 and D6).

use board_model::{KindId, Shape, ShapeId, definition};

const SHAPES: [&str; 4] = ["shapeOval", "shapeRect", "shapeDiamond", "shapeTriangle"];

fn free_rect() -> Shape {
    serde_json::from_str(r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":160,"h":100}"#)
        .expect("a free rectangle reads")
}

/// Every kind has one definition in the table › A free shape keeps its default style in its definition.
#[test]
fn a_free_shape_keeps_its_default_style_in_its_definition() {
    for key in SHAPES {
        let d = definition(&KindId::new(key)).expect(key);
        assert_eq!(d.style.stroke, "#000000", "{key}");
        assert_eq!(d.style.fill, Some("#ffffff"), "{key}");
        assert_eq!(d.style.stroke_width, 3.0, "{key}");
        assert_eq!(d.style.dash, None, "{key}");
        let draw = d.draw.expect(key);
        let radius = if key == "shapeRect" { 4.0 } else { 0.0 };
        assert_eq!(draw.radius, radius, "{key}");
    }
}

/// The style of a free shape travels in the file › No fill is written only when it is true.
#[test]
fn no_fill_is_written_only_when_true() {
    let mut shape = free_rect();
    assert_eq!(shape.id, ShapeId::new("R"));
    let absent = serde_json::to_string(&shape).unwrap();
    assert!(!absent.contains("noFill"), "{absent}");
    shape.no_fill = Some(false);
    let off = serde_json::to_string(&shape).unwrap();
    assert!(!off.contains("noFill"), "{off}");
    shape.no_fill = Some(true);
    let on = serde_json::to_string(&shape).unwrap();
    assert!(on.contains(r#""noFill":true"#), "{on}");
    assert_eq!(
        serde_json::from_str::<Shape>(&on).unwrap().no_fill,
        Some(true)
    );
}

/// The style of a free shape travels in the file › A no fill that is not a boolean is ignored.
#[test]
fn a_no_fill_that_is_not_a_boolean_is_ignored() {
    let read: Result<Shape, _> = serde_json::from_str(
        r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":10,"h":10,"noFill":"yes"}"#,
    );
    let read = read.expect("the shape reads");
    assert_eq!(read.no_fill, None);
    let read: Shape = serde_json::from_str(
        r#"{"id":"R","kind":"shapeRect","x":0,"y":0,"w":10,"h":10,"noFill":false}"#,
    )
    .unwrap();
    assert_eq!(read.no_fill, None, "false reads as absent");
}

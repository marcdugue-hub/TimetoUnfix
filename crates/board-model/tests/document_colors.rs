//! Spec `document-file`, requirement "The document colors and their references travel in the file"
//! (change `document-colors`, design D1): the slots of the document colours and the references of
//! the colour fields of a shape, written only when present and read leniently.

use board_model::{ColorRefs, Document, DocumentColor, Shape};

fn post_it() -> Shape {
    serde_json::from_str(r#"{"id":"P","kind":"postIt","x":0,"y":0,"w":160,"h":160}"#)
        .expect("a Post-it reads")
}

fn color(slot: u8, hex: &str, name: Option<&str>) -> DocumentColor {
    DocumentColor {
        slot,
        hex: hex.to_owned(),
        name: name.map(str::to_owned),
    }
}

/// The document colors and their references travel in the file › The slots and the references are
/// written in document.json.
#[test]
fn the_slots_and_the_references_are_written_in_document_json() {
    let mut shape = post_it();
    shape.text_color = Some("#0a7f5c".to_owned());
    shape.color_refs = Some(ColorRefs {
        text_color: Some(1),
        ..ColorRefs::default()
    });
    let doc = Document {
        shapes: vec![shape],
        document_colors: vec![
            color(4, "#c0392b", None),
            color(1, "#0a7f5c", Some("Brand")),
        ],
        ..Document::default()
    };
    let json: serde_json::Value = serde_json::to_value(&doc).unwrap();
    assert_eq!(
        json["documentColors"],
        serde_json::json!([
            {"slot": 1, "hex": "#0a7f5c", "name": "Brand"},
            {"slot": 4, "hex": "#c0392b"}
        ]),
        "{json}"
    );
    assert_eq!(json["shapes"][0]["textColor"], "#0a7f5c");
    assert_eq!(
        json["shapes"][0]["colorRefs"],
        serde_json::json!({"textColor": 1}),
        "{json}"
    );
    // Read back, the slots and the reference are the same.
    let back: Document = serde_json::from_value(json).unwrap();
    assert_eq!(
        back.document_colors,
        vec![
            color(1, "#0a7f5c", Some("Brand")),
            color(4, "#c0392b", None)
        ]
    );
    assert_eq!(
        back.shapes[0].color_refs.and_then(|r| r.text_color),
        Some(1)
    );
}

/// The document colors and their references travel in the file › A document with no document color
/// writes no field.
#[test]
fn a_document_with_no_document_color_writes_no_field() {
    let mut shape = post_it();
    shape.stroke = Some("#bf3a39".to_owned());
    let doc = Document {
        shapes: vec![shape],
        ..Document::default()
    };
    let json = serde_json::to_string(&doc).unwrap();
    assert!(!json.contains("documentColors"), "{json}");
    assert!(!json.contains("colorRefs"), "{json}");
    // A shape whose references are all empty writes none either.
    let mut empty = post_it();
    empty.color_refs = Some(ColorRefs::default());
    let json = serde_json::to_string(&empty).unwrap();
    assert!(!json.contains("colorRefs"), "{json}");
}

/// The document colors and their references travel in the file › Unreadable document colors are
/// dropped.
#[test]
fn unreadable_document_colors_are_dropped() {
    let text = r##"{"shapes":[],"documentColors":[
        {"slot":7,"hex":"#112233"},
        {"slot":2,"hex":"blue"},
        {"slot":3,"hex":"#ABCDEF","name":5},
        {"slot":3,"hex":"#000000"},
        {"slot":1.5,"hex":"#000000"},
        "x"
    ]}"##;
    let doc: Document = serde_json::from_str(text).expect("the document still parses");
    assert_eq!(doc.document_colors, vec![color(3, "#abcdef", None)]);
    let doc: Document =
        serde_json::from_str(r#"{"shapes":[],"documentColors":"x"}"#).expect("still parses");
    assert!(doc.document_colors.is_empty());
}

/// The document colors and their references travel in the file › Unreadable document colors are
/// dropped (the references of a shape).
#[test]
fn unreadable_references_are_ignored() {
    let base = r##"{"id":"P","kind":"postIt","x":0,"y":0,"w":160,"h":160,"textColor":"#336699","##;
    for refs in [
        r#""colorRefs":3}"#,
        r#""colorRefs":{"textColor":9}}"#,
        r#""colorRefs":{"border":1}}"#,
        r#""colorRefs":{"textColor":"1"}}"#,
        r#""colorRefs":{"textColor":0}}"#,
    ] {
        let text = format!("{base}{refs}");
        let shape: Shape = serde_json::from_str(&text).unwrap_or_else(|e| panic!("{text}: {e}"));
        assert_eq!(shape.color_refs.and_then(|r| r.text_color), None, "{text}");
        let written = serde_json::to_string(&shape).unwrap();
        assert!(!written.contains("colorRefs"), "{written}");
    }
    // The members that can be read are kept beside one that cannot.
    let shape: Shape = serde_json::from_str(&format!(
        r#"{base}"colorRefs":{{"textColor":2,"stroke":9,"fill":6,"iconFill":1}}}}"#
    ))
    .unwrap();
    assert_eq!(
        shape.color_refs,
        Some(ColorRefs {
            text_color: Some(2),
            icon_fill: Some(1),
            stroke: None,
            fill: Some(6),
        })
    );
}

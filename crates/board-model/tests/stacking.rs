//! `stacking-order`, "The order of the free stack travels in the file" and "An older document
//! opens drawn the same": the optional `stack` field of `document.json` (design D9). It is read
//! leniently so that it never refuses a file, and it is written only when the document holds it.

use board_model::{Document, STACK_FORMAT};

fn read(json: &str) -> Result<Document, serde_json::Error> {
    serde_json::from_str(json)
}

#[test]
fn a_document_without_stack_reads_none() {
    let doc = read(r#"{"shapes":[]}"#).unwrap();
    assert_eq!(doc.stack, None);
    assert_eq!(Document::default().stack, None);
}

#[test]
fn a_stack_of_1_reads_some_1() {
    let doc = read(r#"{"shapes":[],"stack":1}"#).unwrap();
    assert_eq!(doc.stack, Some(STACK_FORMAT));
    assert_eq!(STACK_FORMAT, 1);
}

#[test]
fn a_stack_that_is_not_a_number_reads_as_present() {
    let doc = read(r#"{"shapes":[],"stack":"later"}"#);
    assert!(doc.is_ok(), "{doc:?}");
    assert_eq!(doc.unwrap().stack, Some(0));
    let doc = read(r#"{"shapes":[],"stack":{"a":1}}"#);
    assert_eq!(doc.map(|d| d.stack).ok(), Some(Some(0)));
}

#[test]
fn a_null_stack_reads_none() {
    let doc = read(r#"{"shapes":[],"stack":null}"#).unwrap();
    assert_eq!(doc.stack, None);
}

#[test]
fn a_document_without_stack_is_written_without_it() {
    let json = serde_json::to_value(Document::default()).unwrap();
    assert!(json.get("stack").is_none(), "{json}");
    let json = serde_json::to_value(Document {
        stack: Some(STACK_FORMAT),
        ..Document::default()
    })
    .unwrap();
    assert_eq!(json.get("stack"), Some(&serde_json::json!(1)));
}

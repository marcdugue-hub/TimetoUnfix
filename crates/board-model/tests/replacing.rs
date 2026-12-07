//! Spec `document-versions`, requirement "An owner restores a version": the restore patch of
//! `board_model::patch::replacing` turns the current document into the version's (design D6).

use board_model::Document;
use board_model::patch::{apply, replacing};
use serde_json::json;

fn shape(id: &str, x: f64) -> serde_json::Value {
    json!({ "id": id, "kind": "postIt", "x": x, "y": 0.0, "w": 120.0, "h": 120.0 })
}

fn document(value: serde_json::Value) -> Document {
    serde_json::from_value(value).expect("a document")
}

/// The current document: pages p1 (a, b grouped, c locked), p2 (d), p3 (e).
fn current() -> Document {
    let mut b = shape("b", 100.0);
    b["group"] = json!("g1");
    let mut c = shape("c", 200.0);
    c["locked"] = json!(true);
    let mut doc = document(json!({
        "shapes": [],
        "settings": { "nonOverlap": true, "grid": false },
        "pages": [
            { "id": "p1", "name": "One", "shapes": [shape("a", 0.0), b, c],
              "groups": [{ "id": "g1" }], "background": "#112233" },
            { "id": "p2", "name": "Two", "shapes": [shape("d", 0.0)] },
            { "id": "p3", "name": "Three", "shapes": [shape("e", 0.0)] },
        ],
        "presentation": ["a"],
        "documentColors": [{ "slot": 1, "hex": "#aa0000" }],
        "description": "now",
        "language": "fr",
    }));
    doc.meta.title = Some("Current".to_owned());
    doc.meta.author = Some("Me".to_owned());
    doc
}

/// The version's document: p3 first and renamed, p1 with a moved, c unlocked and a new f in a new
/// group g2, no b nor g1; p2 gone, p4 added; other slides, colours, settings and properties.
fn target() -> Document {
    let mut f = shape("f", 300.0);
    f["group"] = json!("g2");
    let mut doc = document(json!({
        "shapes": [],
        "settings": { "nonOverlap": false, "grid": true },
        "pages": [
            { "id": "p3", "name": "Three again", "shapes": [shape("e", 50.0)] },
            { "id": "p4", "name": "Four", "shapes": [shape("h", 0.0)], "groups": [] },
            { "id": "p1", "name": "One", "shapes": [shape("c", 200.0), f, shape("a", 10.0)],
              "groups": [{ "id": "g2" }] },
        ],
        "presentation": ["f", "a"],
        "documentColors": [{ "slot": 2, "hex": "#00bb00" }],
        "description": "then",
        "language": "en",
    }));
    doc.meta.title = Some("Old".to_owned());
    doc.meta.author = Some("Someone".to_owned());
    doc
}

/// An owner restores a version › The restore patch turns the current document into the version
#[test]
fn an_owner_restores_a_version_the_restore_patch_turns_the_current_document_into_the_version() {
    let (current, target) = (current(), target());
    let patch = replacing(&current, &target, 7);
    assert_eq!(patch.author, None, "the patch has no author");
    assert_eq!(patch.base, 7);
    let mut result = current.clone();
    apply(&mut result, &patch);
    let mut expected = target.clone();
    expected.meta = current.meta.clone();
    expected.description = current.description.clone();
    expected.language = current.language.clone();
    assert_eq!(result, expected);
    // The same law back, and from a one-page document to a many-page one.
    let mut back = target.clone();
    apply(&mut back, &replacing(&target, &current, 8));
    let mut expected = current.clone();
    expected.meta = target.meta.clone();
    expected.description = target.description.clone();
    expected.language = target.language.clone();
    assert_eq!(back, expected);
    let empty = board_model::patch::fold(Document::default());
    let mut filled = empty.clone();
    apply(&mut filled, &replacing(&empty, &target, 0));
    let mut expected = target.clone();
    expected.meta = empty.meta.clone();
    expected.description = None;
    expected.language = None;
    assert_eq!(filled, expected);
}

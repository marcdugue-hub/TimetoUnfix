//! Spec `document-file`, requirement "The background color of a page travels in the file"
//! (change `page-background`, design D1): two optional members of a page, `background` and
//! `backgroundRef`, written only when set and read leniently.

use board_model::{Document, Page, PageId};
use serde_json::{Value, json};

fn page(id: &str, background: Option<&str>, background_ref: Option<u8>) -> Page {
    Page {
        id: PageId::new(id),
        name: id.to_owned(),
        shapes: Vec::new(),
        groups: Vec::new(),
        background: background.map(str::to_owned),
        background_ref,
        hidden_tools: Default::default(),
    }
}

fn written(doc: &Document) -> Value {
    serde_json::to_value(doc).expect("the document is written")
}

/// The background color of a page travels in the file › The background is written in the page.
#[test]
fn the_background_is_written_in_the_page() {
    let doc = Document {
        pages: vec![
            page("page-0", Some("#d6edfe"), None),
            page("page-1", Some("#336699"), Some(2)),
        ],
        ..Document::default()
    };
    let value = written(&doc);
    let pages = value["pages"].as_array().expect("the pages are written");
    assert_eq!(pages[0]["background"], json!("#d6edfe"));
    assert!(pages[0].get("backgroundRef").is_none());
    assert_eq!(pages[1]["background"], json!("#336699"));
    assert_eq!(pages[1]["backgroundRef"], json!(2));
    assert!(value.get("background").is_none());
    assert!(value.get("backgroundRef").is_none());
}

/// The background color of a page travels in the file › The default background writes nothing.
#[test]
fn the_default_background_writes_nothing() {
    let doc = Document {
        pages: vec![page("page-0", None, None), page("page-1", None, None)],
        ..Document::default()
    };
    let value = written(&doc);
    for page in value["pages"].as_array().expect("the pages are written") {
        assert!(page.get("background").is_none(), "{page}");
        assert!(page.get("backgroundRef").is_none(), "{page}");
    }
}

fn read_page(member: Value) -> Result<Page, serde_json::Error> {
    let mut value = json!({ "id": "page-0", "name": "Page 1", "shapes": [] });
    for (key, v) in member.as_object().expect("an object") {
        value[key] = v.clone();
    }
    serde_json::from_value(value)
}

/// The background color of a page travels in the file › Unreadable backgrounds read as the
/// default.
#[test]
fn unreadable_backgrounds_read_as_the_default() {
    let blue = read_page(json!({ "background": "blue" }));
    assert_eq!(blue.ok().map(|p| p.background), Some(None));
    let number = read_page(json!({ "background": 5 }));
    assert_eq!(number.ok().map(|p| p.background), Some(None));
    let upper = read_page(json!({ "background": "#D6EDFE", "backgroundRef": 9 }))
        .expect("the page is read");
    assert_eq!(upper.background.as_deref(), Some("#d6edfe"));
    assert_eq!(upper.background_ref, None);
    let text = read_page(json!({ "backgroundRef": "x" }));
    assert_eq!(text.ok().map(|p| p.background_ref), Some(None));
}

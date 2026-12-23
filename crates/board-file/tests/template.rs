//! A page template is a one-page document file (change `server-template-catalogue`, design D3):
//! `decode_template` reads a `.ttufx` within limits on its entries and unpacked bytes, and refuses
//! a document whose number of pages is not one.

use std::collections::BTreeMap;
use std::io::{Cursor, Write};

use board_file::{Bounds, OpenError, TemplateError, decode, decode_template, encode};
use board_model::{AssetRef, Document, Page, PageId, Shape};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipWriter};

const NOW: &str = "2026-12-23T10:00:00Z";
const APP: &str = "0.0.0-test";
const PNG: &[u8] = b"\x89PNG\r\n\x1a\nnot really an image";

/// Limits that hold any file of these tests.
const WIDE: Bounds = Bounds {
    entries: 100,
    unpacked: 10_000_000,
};

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn shape(value: Value) -> Shape {
    serde_json::from_value(value).expect("a shape")
}

fn base(id: &str) -> Shape {
    shape(json!({ "id": id, "kind": "baseStronglyAligned", "x": 0, "y": 0, "w": 416, "h": 400 }))
}

fn post_it(id: &str) -> Shape {
    shape(json!({ "id": id, "kind": "postIt", "x": 10, "y": 10, "w": 120, "h": 120 }))
}

fn page(id: &str, name: &str) -> Page {
    Page {
        id: PageId::new(id),
        name: name.to_owned(),
        shapes: Vec::new(),
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }
}

/// A one-page document holding a Base and an image, and the bytes of its image.
fn one_page_with_image() -> (Document, BTreeMap<String, Vec<u8>>) {
    let asset = sha256_hex(PNG);
    let mut image =
        shape(json!({ "id": "image-2", "kind": "image", "x": 40, "y": 60, "w": 100, "h": 50 }));
    image.asset = Some(asset.clone());
    let doc = Document {
        shapes: vec![base("base-1"), image],
        pages: vec![page("page-1", "Teams")],
        next_id: 3,
        assets: vec![AssetRef {
            id: asset.clone(),
            mime: "image/png".to_owned(),
            size: PNG.len() as u64,
        }],
        ..Document::default()
    };
    (doc, BTreeMap::from([(asset, PNG.to_vec())]))
}

fn save(doc: &Document, assets: &BTreeMap<String, Vec<u8>>) -> Vec<u8> {
    encode(doc, assets, NOW, APP).expect("encodes")
}

/// A document of two pages, a Base on each.
fn two_pages() -> Vec<u8> {
    let mut second = page("page-2", "Second");
    second.shapes = vec![base("base-2")];
    let doc = Document {
        shapes: vec![base("base-1")],
        pages: vec![page("page-1", "First"), second],
        next_id: 3,
        ..Document::default()
    };
    save(&doc, &BTreeMap::new())
}

/// Builds an archive by hand, for the files the codec must read or refuse.
fn archive(entries: &[(&str, &[u8])]) -> Vec<u8> {
    let mut w = ZipWriter::new(Cursor::new(Vec::new()));
    for (name, bytes) in entries {
        let opts = SimpleFileOptions::default()
            .compression_method(CompressionMethod::Deflated)
            .last_modified_time(DateTime::default());
        w.start_file(*name, opts).unwrap();
        w.write_all(bytes).unwrap();
    }
    w.finish().unwrap().into_inner()
}

/// A hand-written file of the format version `version` whose `document.json` is `document`.
fn file_of(version: u32, document: &Value) -> Vec<u8> {
    let manifest = json!({
        "format": "ttufx",
        "formatVersion": version,
        "appVersion": APP,
        "createdAt": NOW,
        "modifiedAt": NOW,
    });
    archive(&[
        ("manifest.json", &serde_json::to_vec(&manifest).unwrap()),
        ("document.json", &serde_json::to_vec(document).unwrap()),
    ])
}

mod a_page_template_is_a_one_page_document_file {
    use super::*;

    /// A page template is a one-page document file › A one-page file reads as a template
    #[test]
    fn a_one_page_file_reads_as_a_template() {
        let (doc, assets) = one_page_with_image();
        let file = save(&doc, &assets);
        let template = decode_template(&file, WIDE).expect("a one-page template");
        assert_eq!(template.document.pages.len(), 1);
        assert_eq!(template.document.shapes.len(), 2);
        assert_eq!(template.assets.len(), 1);
        assert_eq!(Ok(template), decode(&file));
    }

    /// A page template is a one-page document file › A file of two pages is not a template
    #[test]
    fn a_file_of_two_pages_is_not_a_template() {
        let file = two_pages();
        assert_eq!(
            decode_template(&file, WIDE).map(|_| ()),
            Err(TemplateError::NotOnePage)
        );
        assert_eq!(decode(&file).expect("a document").document.pages.len(), 2);
    }

    /// A page template is a one-page document file › A version 1 file reads as a one-page template
    #[test]
    fn a_version_1_file_reads_as_a_one_page_template() {
        let file = file_of(
            1,
            &json!({
                "shapes": [{ "id": "postIt-1", "kind": "postIt", "x": 0, "y": 0, "w": 120, "h": 120 }],
                "settings": {},
                "nextId": 2,
                "assets": [],
            }),
        );
        let template = decode_template(&file, WIDE).expect("a version 1 template");
        assert_eq!(template.document.pages.len(), 1);
        assert_eq!(template.document.pages[0].name, "Page 1");
        let ids: Vec<&str> = template
            .document
            .shapes
            .iter()
            .map(|s| s.id.0.as_str())
            .collect();
        assert_eq!(ids, ["postIt-1"]);
        assert_eq!(template.document.shapes[0].kind, post_it("x").kind);
    }

    /// A page template is a one-page document file › A template is refused like a document
    #[test]
    fn a_template_is_refused_like_a_document() {
        let not_zip = b"not an archive".to_vec();
        let too_new = file_of(board_file::FORMAT_VERSION + 1, &json!({ "pages": [] }));
        let manifest = json!({
            "format": "ttufx", "formatVersion": 2, "appVersion": APP,
            "createdAt": NOW, "modifiedAt": NOW,
        });
        let (doc, assets) = one_page_with_image();
        let saved = save(&doc, &assets);
        let document_json = {
            use std::io::Read;
            let mut archive = zip::ZipArchive::new(Cursor::new(&saved)).unwrap();
            let mut entry = archive.by_name("document.json").unwrap();
            let mut out = Vec::new();
            entry.read_to_end(&mut out).unwrap();
            out
        };
        // The document declares its image, the archive does not hold it.
        let missing_asset = archive(&[
            ("manifest.json", &serde_json::to_vec(&manifest).unwrap()),
            ("document.json", &document_json),
        ]);
        for (file, expected) in [
            (&not_zip, OpenError::InvalidFile),
            (&too_new, OpenError::FileFormatTooNew),
            (&missing_asset, OpenError::InvalidFile),
        ] {
            assert_eq!(decode(file).map(|_| ()), Err(expected));
            assert_eq!(
                decode_template(file, WIDE).map(|_| ()),
                Err(TemplateError::Open(expected))
            );
        }
    }

    /// A page template is a one-page document file › A template over the limits is refused
    #[test]
    fn a_template_over_the_limits_is_refused() {
        let (doc, assets) = one_page_with_image();
        let file = save(&doc, &assets);
        let bounds = board_file::archive_bounds(&file).expect("bounds");
        let fewer_bytes = Bounds {
            entries: 100,
            unpacked: bounds.unpacked - 1,
        };
        let fewer_entries = Bounds {
            entries: bounds.entries - 1,
            unpacked: 10_000_000,
        };
        for limits in [fewer_bytes, fewer_entries] {
            assert_eq!(
                decode_template(&file, limits).map(|_| ()),
                Err(TemplateError::TooLarge),
                "{limits:?}"
            );
        }
        // Before its document is read: a two-page file over the limits is too large, not refused
        // as not one page.
        let two = two_pages();
        let bounds = board_file::archive_bounds(&two).expect("bounds");
        assert_eq!(
            decode_template(
                &two,
                Bounds {
                    entries: bounds.entries - 1,
                    unpacked: 10_000_000
                }
            )
            .map(|_| ()),
            Err(TemplateError::TooLarge)
        );
        assert!(decode_template(&file, bounds_of(&file)).is_ok());
    }

    fn bounds_of(file: &[u8]) -> Bounds {
        board_file::archive_bounds(file).expect("bounds")
    }
}

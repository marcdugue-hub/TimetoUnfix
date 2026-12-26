//! `document-file` with pages (change `pages-model`, design D2 and D3): the version 2 file form, the
//! migration of a version 1 file, the refusals, and two real archives written by the codec of the
//! format version 1 (`tests/fixtures/v1-*.ttufx`, made once before this change and never
//! regenerated).

use std::collections::BTreeMap;
use std::io::{Cursor, Read, Write};

use board_file::{OpenError, decode, decode_up_to, encode};
use board_model::{
    AssetRef, Document, ExportFormat, ExportSettings, Group, GroupId, KindId, Meta, Page, PageId,
    Settings, Shape, ShapeId, default_pages,
};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipArchive, ZipWriter};

const T1: &str = "2026-03-01T10:00:00Z";
const APP: &str = "0.1.0";

fn fixture(name: &str) -> Vec<u8> {
    let path = format!("{}/tests/fixtures/{name}", env!("CARGO_MANIFEST_DIR"));
    std::fs::read(&path).unwrap_or_else(|e| panic!("{path}: {e}"))
}

fn shape(id: &str, kind: &str, x: f64, y: f64) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new(kind),
        parent: None,
        x,
        y,
        w: 100.0,
        h: 50.0,
        angle: None,
        text: None,
        avatar: None,
        fill: None,
        icon_fill: None,
        font: None,
        text_color: None,
        vertical_align: None,
        text_box: None,
        stroke: None,
        stroke_width: None,
        dash: None,
        radius: None,
        no_fill: None,
        connector: None,
        number: None,
        asset: None,
        text_fit: false,
        color_refs: None,
        font_size: None,
        locked: false,
        name: None,
        group: None,
    }
}

fn page(id: &str, name: &str, shapes: Vec<Shape>) -> Page {
    Page {
        id: PageId::new(id),
        name: name.to_owned(),
        shapes,
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }
}

fn entry(bytes: &[u8], name: &str) -> Vec<u8> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).expect("a zip archive");
    let mut file = archive
        .by_name(name)
        .unwrap_or_else(|e| panic!("{name}: {e}"));
    let mut out = Vec::new();
    file.read_to_end(&mut out).unwrap();
    out
}

fn json(bytes: &[u8], name: &str) -> Value {
    serde_json::from_slice(&entry(bytes, name)).expect("JSON")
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
        "createdAt": T1,
        "modifiedAt": T1,
    });
    archive(&[
        ("manifest.json", &serde_json::to_vec(&manifest).unwrap()),
        ("document.json", &serde_json::to_vec(document).unwrap()),
    ])
}

fn shape_json(id: &str) -> Value {
    json!({ "id": id, "kind": "crewBar", "x": 0, "y": 0, "w": 100, "h": 44 })
}

fn save(doc: &Document) -> Vec<u8> {
    encode(doc, &BTreeMap::new(), T1, APP).expect("encodes")
}

const PNG: &[u8] = b"\x89PNG\r\n\x1a\nnot really an image";

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// A document of three pages, renamed and reordered, with a group on the second, an image on the
/// third, and every optional field of the document used. The first page is current.
fn three_pages() -> (Document, BTreeMap<String, Vec<u8>>) {
    let asset = sha256_hex(PNG);
    let mut image = shape("image-9", "image", 40.0, 60.0);
    image.asset = Some(asset.clone());
    let mut p = shape("crewBar-3", "crewBar", 0.0, 0.0);
    p.group = Some(GroupId::new("group-5"));
    let mut q = shape("crewBar-4", "crewBar", 0.0, 100.0);
    q.group = Some(GroupId::new("group-5"));
    let mut second = page("page-2", "Target", vec![p, q]);
    second.groups = vec![Group {
        id: GroupId::new("group-5"),
        parent: None,
    }];
    let doc = Document {
        shapes: vec![shape("base-1", "baseStronglyAligned", 0.0, 0.0)],
        pages: vec![
            page("page-7", "Today", Vec::new()),
            second,
            page("page-0", "Page 1", vec![image]),
        ],
        current_page: 0,
        settings: Settings {
            grid: true,
            snap: true,
            ..Settings::default()
        },
        next_id: 12,
        assets: vec![AssetRef {
            id: asset.clone(),
            mime: "image/png".to_owned(),
            size: PNG.len() as u64,
        }],
        description: Some("Three pages".to_owned()),
        language: Some("fr".to_owned()),
        export: Some(ExportSettings {
            format: ExportFormat::Png,
            scale: 2,
            background: false,
            grid: true,
        }),
        meta: Meta {
            created_at: Some(T1.to_owned()),
            author: Some("Ada".to_owned()),
            title: Some("Pages".to_owned()),
        },
        ..Document::default()
    };
    let mut assets = BTreeMap::new();
    assets.insert(asset, PNG.to_vec());
    (doc, assets)
}

/// The document as a save writes it: with the marker of the free stack (`stacking-order`, design
/// D9), whatever it held.
fn stacked(doc: &Document) -> Document {
    Document {
        stack: Some(board_model::STACK_FORMAT),
        ..doc.clone()
    }
}

// ------------------------------------------------------------------ A version 1 file opens as one page

/// A version 1 file opens as one page › A version 1 file opens as one page.
#[test]
fn a_version_1_file_opens_as_one_page() {
    let doc = decode(&fixture("v1-three-shapes-group.ttufx"))
        .unwrap()
        .document;
    assert_eq!(doc.pages, default_pages());
    assert_eq!(doc.current_page, 0);
    let ids: Vec<&str> = doc.shapes.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(ids, ["baseStronglyAligned-0", "crewBar-1", "postIt-2"]);
    assert_eq!(doc.groups.len(), 1);
    assert_eq!(doc.next_id, 4);
}

/// A version 1 file opens as one page › The migration changes nothing else.
#[test]
fn the_migration_changes_nothing_else() {
    let opened = decode(&fixture("v1-everything-else.ttufx")).unwrap();
    let doc = &opened.document;
    assert_eq!(doc.pages, default_pages());
    assert_eq!(doc.language.as_deref(), Some("fr"));
    assert_eq!(
        doc.description.as_deref(),
        Some("A board kept from version 1")
    );
    assert_eq!(doc.meta.title.as_deref(), Some("Version one"));
    assert_eq!(doc.meta.author.as_deref(), Some("Ada"));
    assert_eq!(doc.next_id, 42);
    assert!(doc.settings.grid && doc.settings.snap && !doc.settings.non_overlap);
    assert_eq!(doc.assets.len(), 1);
    assert_eq!(opened.assets.len(), 1);
    // Saved again, the file holds the same fields.
    let again = encode(doc, &opened.assets, T1, APP).unwrap();
    let back = decode(&again).unwrap();
    // The save adds the marker of the free stack, and nothing else (stacking-order, design D9).
    assert_eq!(back.document, stacked(&opened.document));
    assert_eq!(back.assets, opened.assets);
    let written = json(&again, "document.json");
    assert_eq!(written["language"], "fr");
    assert_eq!(written["nextId"], 42);
    assert_eq!(written["settings"]["grid"], true);
    assert_eq!(json(&again, "manifest.json")["title"], "Version one");
    assert_eq!(json(&again, "manifest.json")["formatVersion"], 2);
}

/// A version 1 file opens as one page › The migration is repeatable.
#[test]
fn the_migration_is_repeatable() {
    let bytes = fixture("v1-everything-else.ttufx");
    assert_eq!(decode(&bytes).unwrap(), decode(&bytes).unwrap());
}

/// A version 1 file opens as one page › A real archive of the previous version opens.
#[test]
fn a_real_archive_of_the_previous_version_opens() {
    for name in ["v1-three-shapes-group.ttufx", "v1-everything-else.ttufx"] {
        let bytes = fixture(name);
        assert_eq!(json(&bytes, "manifest.json")["formatVersion"], 1, "{name}");
        let doc = decode(&bytes).unwrap().document;
        assert_eq!(doc.pages.len(), 1, "{name}");
        assert_eq!(doc.pages[0].name, "Page 1", "{name}");
        let written = json(&bytes, "document.json")["shapes"]
            .as_array()
            .unwrap()
            .len();
        assert_eq!(doc.shapes.len(), written, "{name}");
    }
}

/// A version 1 file opens as one page › Saving a migrated file writes version 2.
#[test]
fn saving_a_migrated_file_writes_version_2() {
    let opened = decode(&fixture("v1-three-shapes-group.ttufx")).unwrap();
    let again = save(&opened.document);
    assert_eq!(json(&again, "manifest.json")["formatVersion"], 2);
    let written = json(&again, "document.json");
    assert!(written.get("shapes").is_none(), "{written}");
    assert_eq!(written["pages"][0]["name"], "Page 1");
    assert_eq!(written["pages"][0]["id"], "page-0");
    assert_eq!(written["pages"][0]["shapes"].as_array().unwrap().len(), 3);
    assert_eq!(written["pages"][0]["groups"][0]["id"], "group-3");
    assert_eq!(decode(&again).unwrap().document, stacked(&opened.document));
}

// ------------------------------------------------------------------ The pages travel in the file

/// The pages of the document travel in the file › Saving writes format version 2 with pages.
#[test]
fn saving_writes_format_version_2_with_pages() {
    let doc = Document {
        shapes: vec![shape("base-0", "baseStronglyAligned", 0.0, 0.0)],
        pages: vec![
            page("page-0", "Page 1", Vec::new()),
            page(
                "page-2",
                "Page 2",
                vec![shape("crewBar-1", "crewBar", 0.0, 0.0)],
            ),
        ],
        next_id: 3,
        ..Document::default()
    };
    let file = save(&doc);
    assert_eq!(json(&file, "manifest.json")["formatVersion"], 2);
    let written = json(&file, "document.json");
    assert!(written.get("shapes").is_none());
    assert!(written.get("groups").is_none());
    assert!(written.get("currentPage").is_none());
    let pages = written["pages"].as_array().unwrap();
    assert_eq!(pages.len(), 2);
    assert_eq!(pages[0]["shapes"][0]["id"], "base-0");
    assert_eq!(pages[1]["shapes"][0]["id"], "crewBar-1");
    assert!(pages[0].get("groups").is_none());
}

/// The pages of the document travel in the file › A new document is saved with one page.
#[test]
fn a_new_document_is_saved_with_one_page() {
    let doc = Document {
        shapes: vec![shape(
            "baseStronglyAligned-0",
            "baseStronglyAligned",
            0.0,
            0.0,
        )],
        next_id: 1,
        ..Document::default()
    };
    let written = json(&save(&doc), "document.json");
    assert_eq!(written["pages"].as_array().unwrap().len(), 1);
    assert_eq!(written["pages"][0]["name"], "Page 1");
    assert_eq!(
        written["pages"][0]["shapes"][0]["id"],
        "baseStronglyAligned-0"
    );
    assert!(written.get("shapes").is_none());
}

/// The pages of the document travel in the file › Reopening gives the same pages.
#[test]
fn reopening_gives_the_same_pages() {
    let (doc, assets) = three_pages();
    let file = encode(&doc, &assets, T1, APP).unwrap();
    let written = json(&file, "document.json");
    assert!(written.get("shapes").is_none());
    let opened = decode(&file).unwrap();
    assert_eq!(opened.document, stacked(&doc));
    assert_eq!(opened.assets, assets);
    let names: Vec<&str> = opened
        .document
        .pages
        .iter()
        .map(|p| p.name.as_str())
        .collect();
    assert_eq!(names, ["Today", "Target", "Page 1"]);
    assert_eq!(opened.document.pages[1].groups.len(), 1);
}

/// The pages of the document travel in the file › A file opens on its first page.
#[test]
fn a_file_opens_on_its_first_page() {
    let (mut doc, assets) = three_pages();
    doc.switch_to(2);
    let opened = decode(&encode(&doc, &assets, T1, APP).unwrap())
        .unwrap()
        .document;
    assert_eq!(opened.current_page, 0);
    let ids: Vec<&str> = opened.shapes.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(ids, ["base-1"]);
    assert_eq!(opened.page_invariants(), Ok(()));
}

/// The pages of the document travel in the file › The current page is not written.
#[test]
fn the_current_page_is_not_written() {
    let (doc, assets) = three_pages();
    let first = encode(&doc, &assets, T1, APP).unwrap();
    let mut other = doc.clone();
    other.switch_to(1);
    let second = encode(&other, &assets, T1, APP).unwrap();
    assert_eq!(first, second);
}

/// The pages of the document travel in the file › The settings are written once.
#[test]
fn the_settings_are_written_once() {
    let (doc, assets) = three_pages();
    let written = json(&encode(&doc, &assets, T1, APP).unwrap(), "document.json");
    assert_eq!(written["settings"]["grid"], true);
    assert!(written.get("shapes").is_none());
    for p in written["pages"].as_array().unwrap() {
        let keys: Vec<&str> = p.as_object().unwrap().keys().map(String::as_str).collect();
        assert!(
            keys.iter()
                .all(|k| ["id", "name", "shapes", "groups"].contains(k)),
            "{keys:?}"
        );
    }
}

/// The pages of the document travel in the file › Saving pages is repeatable.
#[test]
fn saving_pages_is_repeatable() {
    let (doc, assets) = three_pages();
    let first = encode(&doc, &assets, T1, APP).unwrap();
    assert_eq!(first, encode(&doc, &assets, T1, APP).unwrap());
    assert_eq!(json(&first, "manifest.json")["formatVersion"], 2);
}

/// The pages of the document travel in the file › The README describes the pages.
#[test]
fn the_readme_describes_the_pages() {
    let (doc, assets) = three_pages();
    let readme =
        String::from_utf8(entry(&encode(&doc, &assets, T1, APP).unwrap(), "README.md")).unwrap();
    assert_eq!(readme.lines().next(), Some("# TimeToUnfix document"));
    assert!(readme.contains("`pages`"), "{readme}");
}

/// An image of a page that is not the current one keeps its asset in the file.
#[test]
fn an_asset_used_on_another_page_is_written() {
    let (mut doc, assets) = three_pages();
    doc.switch_to(1);
    let opened = decode(&encode(&doc, &assets, T1, APP).unwrap()).unwrap();
    assert_eq!(opened.assets, assets);
}

/// A version 2 file written by hand opens with its pages, as written: the codec does not clean the
/// names (the editor does at the open).
#[test]
fn a_version_2_file_opens_with_its_pages() {
    let file = file_of(
        2,
        &json!({
            "pages": [
                { "id": "p-a", "name": "  Plan  ", "shapes": [shape_json("a")] },
                { "id": "p-b", "name": "", "shapes": [shape_json("b")] }
            ],
            "settings": { "nonOverlap": true },
            "nextId": 3
        }),
    );
    let doc = decode(&file).unwrap().document;
    assert_eq!(doc.current_page, 0);
    assert_eq!(doc.shapes[0].id, ShapeId::new("a"));
    assert_eq!(doc.pages[1].shapes[0].id, ShapeId::new("b"));
    assert_eq!(doc.pages[0].name, "  Plan  ");
    assert_eq!(doc.page_invariants(), Ok(()));
}

// ------------------------------------------------------------------ refusals

/// A reader of the format version 1 refuses version 2 › A version 1 reader refuses a version 2
/// file.
#[test]
fn a_version_1_reader_refuses_a_version_2_file() {
    let (doc, assets) = three_pages();
    let file = encode(&doc, &assets, T1, APP).unwrap();
    assert_eq!(json(&file, "manifest.json")["formatVersion"], 2);
    assert_eq!(decode_up_to(&file, 1), Err(OpenError::FileFormatTooNew));
    assert!(decode_up_to(&file, 2).is_ok());
}

/// Files that are refused › A version 2 document without a page is refused.
#[test]
fn a_version_2_document_without_a_page_is_refused() {
    let file = file_of(2, &json!({ "pages": [], "nextId": 0 }));
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

/// Files that are refused › A version 2 document with shapes outside its pages is refused.
#[test]
fn a_version_2_document_with_shapes_outside_its_pages_is_refused() {
    let pages = json!([{ "id": "p", "name": "A", "shapes": [shape_json("a")] }]);
    let with_shapes = file_of(
        2,
        &json!({ "pages": pages, "shapes": [shape_json("base-1")], "nextId": 0 }),
    );
    assert_eq!(decode(&with_shapes), Err(OpenError::InvalidFile));
    let with_empty = file_of(2, &json!({ "pages": pages, "shapes": [], "nextId": 0 }));
    assert_eq!(decode(&with_empty), Err(OpenError::InvalidFile));
    // The same pages without the field open: only the field outside the pages is refused.
    assert!(decode(&file_of(2, &json!({ "pages": pages, "nextId": 0 }))).is_ok());
}

/// Files that are refused › A version 2 document with groups outside its pages is refused.
#[test]
fn a_version_2_document_with_groups_outside_its_pages_is_refused() {
    let pages = json!([{ "id": "p", "name": "A", "shapes": [shape_json("a")] }]);
    let file = file_of(
        2,
        &json!({ "pages": pages, "groups": [{ "id": "g" }], "nextId": 0 }),
    );
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
    let empty = file_of(2, &json!({ "pages": pages, "groups": [], "nextId": 0 }));
    assert_eq!(decode(&empty), Err(OpenError::InvalidFile));
}

/// Files that are refused › A file with two pages of one id is refused.
#[test]
fn a_file_with_two_pages_of_one_id_is_refused() {
    let file = file_of(
        2,
        &json!({ "pages": [
            { "id": "p", "name": "A", "shapes": [shape_json("a")] },
            { "id": "p", "name": "B", "shapes": [shape_json("b")] }
        ] }),
    );
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

/// Files that are refused › A file with one shape id on two pages is refused.
#[test]
fn a_file_with_one_shape_id_on_two_pages_is_refused() {
    let file = file_of(
        2,
        &json!({ "pages": [
            { "id": "p-a", "name": "A", "shapes": [shape_json("base-1")] },
            { "id": "p-b", "name": "B", "shapes": [shape_json("base-1")] }
        ] }),
    );
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
    let groups = file_of(
        2,
        &json!({ "pages": [
            { "id": "p-a", "name": "A", "shapes": [shape_json("a")], "groups": [{ "id": "g" }] },
            { "id": "p-b", "name": "B", "shapes": [shape_json("b")], "groups": [{ "id": "g" }] }
        ] }),
    );
    assert_eq!(decode(&groups), Err(OpenError::InvalidFile));
}

/// A shape of an unknown kind or naming an undeclared asset is refused on any page.
#[test]
fn the_checks_of_the_shapes_cover_every_page() {
    let unknown = file_of(
        2,
        &json!({ "pages": [
            { "id": "p-a", "name": "A", "shapes": [shape_json("a")] },
            { "id": "p-b", "name": "B", "shapes": [{ "id": "b", "kind": "noSuchKind", "x": 0, "y": 0, "w": 1, "h": 1 }] }
        ] }),
    );
    assert_eq!(decode(&unknown), Err(OpenError::InvalidFile));
    let undeclared = file_of(
        2,
        &json!({ "pages": [
            { "id": "p-a", "name": "A", "shapes": [] },
            { "id": "p-b", "name": "B", "shapes": [{ "id": "i", "kind": "image", "x": 0, "y": 0, "w": 1, "h": 1, "asset": "abc" }] }
        ] }),
    );
    assert_eq!(decode(&undeclared), Err(OpenError::InvalidFile));
}

/// Files that are refused › A file from a newer format is refused.
#[test]
fn a_file_from_a_newer_format_is_refused() {
    let file = file_of(3, &json!({ "pages": [] }));
    assert_eq!(decode(&file), Err(OpenError::FileFormatTooNew));
}

// ------------------------------------------------ The tool set of a page travels in the file

/// Spec `document-file`, requirement "The tool set of a page travels in the file" (change
/// `page-tool-sets`, design D1): an optional member `hiddenTools` of a page, written only when a
/// column hides a family, read leniently.
mod the_tool_set_of_a_page_travels_in_the_file {
    use super::*;

    /// The `document.json` written after opening `document` and saving it again.
    fn resaved(document: &Value) -> Value {
        let opened = decode(&file_of(2, document)).expect("the file opens");
        let file = encode(&opened.document, &opened.assets, T1, APP).expect("encodes");
        json(&file, "document.json")
    }

    fn page_json(id: &str, hidden_tools: Option<Value>) -> Value {
        let mut page = json!({ "id": id, "name": id, "shapes": [shape_json(&format!("{id}-a"))] });
        if let Some(hidden) = hidden_tools {
            page["hiddenTools"] = hidden;
        }
        page
    }

    /// The tool set of a page travels in the file › The tool set is written in the page.
    #[test]
    fn the_tool_set_is_written_in_the_page() {
        let written = resaved(&json!({ "pages": [
            page_json("p-a", Some(json!({ "owner": ["presentation", "diagram"], "participants": ["common"] }))),
            page_json("p-b", None),
        ], "nextId": 0 }));
        assert_eq!(
            written["pages"][0]["hiddenTools"],
            json!({ "owner": ["diagram", "presentation"], "participants": ["common"] })
        );
        assert!(written["pages"][1].get("hiddenTools").is_none());
        assert!(written.get("hiddenTools").is_none());
    }

    /// The tool set of a page travels in the file › A page that offers every family writes nothing.
    #[test]
    fn a_page_that_offers_every_family_writes_nothing() {
        let written = resaved(&json!({ "pages": [
            page_json("p-a", Some(json!({ "owner": [], "participants": [] }))),
            page_json("p-b", Some(json!({ "owner": ["diagram"], "participants": [] }))),
        ], "nextId": 0 }));
        assert!(written["pages"][0].get("hiddenTools").is_none());
        assert_eq!(
            written["pages"][1]["hiddenTools"],
            json!({ "owner": ["diagram"] })
        );
    }

    /// The tool set of a page travels in the file › An unreadable tool set reads leniently.
    #[test]
    fn an_unreadable_tool_set_reads_leniently() {
        let written = resaved(&json!({ "pages": [
            page_json("p-a", Some(json!("all"))),
            page_json("p-b", Some(json!({ "owner": ["diagram", "laser", 3, "diagram"], "participants": "unfix" }))),
        ], "nextId": 0 }));
        assert!(written["pages"][0].get("hiddenTools").is_none());
        assert_eq!(
            written["pages"][1]["hiddenTools"],
            json!({ "owner": ["diagram"] })
        );
    }

    /// The tool set of a page travels in the file › Saving tool sets is repeatable.
    #[test]
    fn saving_tool_sets_is_repeatable() {
        let opened = decode(&file_of(
            2,
            &json!({ "pages": [
                page_json("p-a", Some(json!({ "owner": ["unfix"] }))),
                page_json("p-b", Some(json!({ "participants": ["common", "diagram"] }))),
            ], "nextId": 0 }),
        ))
        .expect("the file opens");
        let first = encode(&opened.document, &opened.assets, T1, APP).unwrap();
        let second = encode(&opened.document, &opened.assets, T1, APP).unwrap();
        assert_eq!(first, second);
        let written = json(&first, "document.json");
        assert_eq!(
            written["pages"][0]["hiddenTools"],
            json!({ "owner": ["unfix"] })
        );
        assert_eq!(
            written["pages"][1]["hiddenTools"],
            json!({ "participants": ["common", "diagram"] })
        );
    }

    /// The tool set of a page travels in the file › An older file opens with every family.
    #[test]
    fn an_older_file_opens_with_every_family() {
        let document =
            json!({ "pages": [page_json("p-a", None), page_json("p-b", None)], "nextId": 0 });
        let written = resaved(&document);
        for page in written["pages"].as_array().unwrap() {
            assert!(page.get("hiddenTools").is_none(), "{page}");
        }
        assert!(written.get("hiddenTools").is_none());
        // The pages are written with the members they had, and nothing more.
        for page in written["pages"].as_array().unwrap() {
            let keys: Vec<&str> = page
                .as_object()
                .unwrap()
                .keys()
                .map(String::as_str)
                .collect();
            assert_eq!(keys, ["id", "name", "shapes"]);
        }
    }
}

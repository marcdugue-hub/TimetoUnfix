//! `document-file`: the `.ttufx` container. Black-box tests of `encode` and `decode`, reading the
//! archives they produce with the `zip` crate as any other tool would.

use std::collections::BTreeMap;
use std::io::{Cursor, Read, Write};

use board_file::{EncodeError, FORMAT_VERSION, OpenError, decode, encode};
use board_model::{
    Anchor, AssetRef, Connector, Document, End, ExportFormat, ExportSettings, Head, KindId, Meta,
    Route, Settings, Shape, ShapeId,
};
use sha2::{Digest, Sha256};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, DateTime, ZipArchive, ZipWriter};

const T1: &str = "2026-03-01T10:00:00Z";
const T2: &str = "2026-04-02T11:30:00Z";
const APP: &str = "0.1.0";

fn shape(id: &str, kind: &str, parent: Option<&str>, x: f64, y: f64) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new(kind),
        parent: parent.map(ShapeId::new),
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

fn sample() -> Document {
    Document {
        shapes: vec![
            shape("base-0", "base", None, 10.0, 20.0),
            shape("crewBar-1", "crewBar", Some("base-0"), 15.5, 25.25),
        ],
        settings: Settings {
            non_overlap: false,
            member_non_overlap: false,
            scale_members: false,
            shadows: true,
            grid: false,
            snap: false,
            guides: true,
            frame_ratio: Default::default(),
            transition: Default::default(),
            text_sizes: Default::default(),
        },
        next_id: 2,
        ..Document::default()
    }
}

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

const PNG: &[u8] = b"\x89PNG\r\n\x1a\nnot really an image";

/// An image of the given asset.
fn image(id: &str, asset: &str, x: f64) -> Shape {
    let mut s = shape(id, "image", None, x, 5.0);
    s.asset = Some(asset.to_owned());
    s
}

/// A document that declares one PNG asset that an image uses, and its bytes. The codec writes the
/// assets that a shape names and no other (image-import, design D7).
fn with_asset() -> (Document, BTreeMap<String, Vec<u8>>, String) {
    let id = sha256_hex(PNG);
    let mut doc = sample();
    doc.shapes.push(image("image-2", &id, 300.0));
    doc.next_id = 3;
    doc.assets.push(AssetRef {
        id: id.clone(),
        mime: "image/png".to_owned(),
        size: PNG.len() as u64,
    });
    (doc, BTreeMap::from([(id.clone(), PNG.to_vec())]), id)
}

fn save(doc: &Document) -> Vec<u8> {
    encode(doc, &BTreeMap::new(), T1, APP).expect("encodes")
}

fn names(bytes: &[u8]) -> Vec<String> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).expect("a zip archive");
    (0..archive.len())
        .map(|i| archive.by_index(i).unwrap().name().unwrap().into_owned())
        .collect()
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

fn manifest(bytes: &[u8]) -> serde_json::Value {
    serde_json::from_slice(&entry(bytes, "manifest.json")).unwrap()
}

/// Builds an archive by hand, for the files the codec must refuse.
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

fn manifest_json(version: u32) -> Vec<u8> {
    serde_json::to_vec(&serde_json::json!({
        "format": "ttufx",
        "formatVersion": version,
        "appVersion": APP,
        "createdAt": T1,
        "modifiedAt": T1,
    }))
    .unwrap()
}

fn document_json(doc: &Document) -> Vec<u8> {
    serde_json::to_vec(doc).unwrap()
}

// ---------------------------------------------------------------- layout and manifest

#[test]
fn the_archive_holds_the_manifest_the_document_and_the_readme_in_that_order() {
    assert_eq!(
        names(&save(&sample())),
        ["manifest.json", "document.json", "README.md"]
    );
}

#[test]
fn assets_come_after_the_readme_in_ascending_id_order() {
    let (mut doc, mut bytes, first) = with_asset();
    let other = b"<svg xmlns='http://www.w3.org/2000/svg'/>".to_vec();
    let other_id = sha256_hex(&other);
    doc.shapes.push(image("image-3", &other_id, 400.0));
    doc.assets.push(AssetRef {
        id: other_id.clone(),
        mime: "image/svg+xml".to_owned(),
        size: other.len() as u64,
    });
    doc.assets.sort_by(|a, b| a.id.cmp(&b.id));
    bytes.insert(other_id.clone(), other);
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    let mut expected = vec![(first.clone(), "png"), (other_id.clone(), "svg")];
    expected.sort();
    let tail: Vec<String> = expected
        .into_iter()
        .map(|(id, ext)| format!("assets/{id}.{ext}"))
        .collect();
    let all = names(&file);
    assert_eq!(&all[..3], ["manifest.json", "document.json", "README.md"]);
    assert_eq!(&all[3..], tail.as_slice());
}

#[test]
fn the_manifest_records_the_format_and_the_writer() {
    let m = manifest(&save(&sample()));
    assert_eq!(m["format"], "ttufx");
    assert_eq!(m["formatVersion"], FORMAT_VERSION);
    assert_eq!(m["formatVersion"], 2);
    assert_eq!(m["appVersion"], APP);
    assert_eq!(m["createdAt"], T1);
    assert_eq!(m["modifiedAt"], T1);
}

#[test]
fn a_new_document_has_neither_author_nor_title() {
    let m = manifest(&save(&sample()));
    assert!(m.get("author").is_none());
    assert!(m.get("title").is_none());
}

#[test]
fn the_creation_time_is_kept_and_the_modification_time_is_set() {
    let first = save(&sample());
    let opened = decode(&first).unwrap();
    assert_eq!(opened.document.meta.created_at.as_deref(), Some(T1));
    let second = encode(&opened.document, &opened.assets, T2, APP).unwrap();
    let m = manifest(&second);
    assert_eq!(m["createdAt"], T1);
    assert_eq!(m["modifiedAt"], T2);
}

#[test]
fn author_and_title_are_carried_through_as_read() {
    let mut doc = sample();
    doc.meta = Meta {
        created_at: Some(T1.to_owned()),
        author: Some("Ada".to_owned()),
        title: Some("Plan".to_owned()),
    };
    let first = encode(&doc, &BTreeMap::new(), T1, APP).unwrap();
    let m = manifest(&first);
    assert_eq!(
        (m["author"].as_str(), m["title"].as_str()),
        (Some("Ada"), Some("Plan"))
    );
    let opened = decode(&first).unwrap();
    let second = encode(&opened.document, &opened.assets, T2, APP).unwrap();
    let m = manifest(&second);
    assert_eq!(
        (m["author"].as_str(), m["title"].as_str()),
        (Some("Ada"), Some("Plan"))
    );
}

#[test]
fn the_document_json_holds_no_metadata() {
    let mut doc = sample();
    doc.meta.author = Some("Ada".to_owned());
    let file = encode(&doc, &BTreeMap::new(), T1, APP).unwrap();
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    for absent in ["Ada", "author", "title", "createdAt", "meta"] {
        assert!(!text.contains(absent), "document.json holds `{absent}`");
    }
    assert!(text.contains("nextId"));
}

#[test]
fn the_readme_names_the_application() {
    let file = save(&sample());
    let readme = String::from_utf8(entry(&file, "README.md")).unwrap();
    assert_eq!(readme.lines().next(), Some("# TimeToUnfix document"));
    // The old product name, in two pieces so that no file holds it (tooling/scripts/old-name.test.ts).
    let old_name = ["unfix", "board"].join(" ");
    assert!(
        !readme.to_lowercase().contains(&old_name),
        "the README still holds the old product name"
    );
}

#[test]
fn the_readme_is_generated_and_never_read_back() {
    let file = save(&sample());
    let readme = String::from_utf8(entry(&file, "README.md")).unwrap();
    assert!(readme.contains("ttufx"));
    // Replace the README by something else: the document opens and equals the saved one.
    let tampered = archive(&[
        ("manifest.json", &entry(&file, "manifest.json")),
        ("document.json", &entry(&file, "document.json")),
        ("README.md", b"not what the application wrote"),
    ]);
    assert_eq!(decode(&tampered).unwrap(), decode(&file).unwrap());
}

// ---------------------------------------------------------------- repeatable

#[test]
fn the_same_document_at_the_same_time_gives_the_same_bytes() {
    let (doc, bytes, _) = with_asset();
    let a = encode(&doc, &bytes, T1, APP).unwrap();
    let b = encode(&doc.clone(), &bytes.clone(), T1, APP).unwrap();
    assert_eq!(a, b);
}

#[test]
fn another_time_changes_only_the_modification_time() {
    let a = manifest(&save(&sample()));
    let other = encode(&sample(), &BTreeMap::new(), T2, APP).unwrap();
    let b = manifest(&other);
    assert_ne!(a["modifiedAt"], b["modifiedAt"]);
}

#[test]
fn entries_carry_the_zip_epoch_and_the_json_is_deflated() {
    let (doc, bytes, _) = with_asset();
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    let mut archive = ZipArchive::new(Cursor::new(&file)).unwrap();
    for i in 0..archive.len() {
        let f = archive.by_index(i).unwrap();
        assert_eq!(
            f.last_modified(),
            Some(DateTime::default()),
            "{:?}",
            f.name()
        );
        let expected = if f.name().unwrap().ends_with(".png") {
            CompressionMethod::Stored
        } else {
            CompressionMethod::Deflated
        };
        assert_eq!(f.compression(), expected, "{:?}", f.name());
    }
}

// ---------------------------------------------------------------- round trip

#[test]
fn a_document_reopens_equal() {
    let doc = sample();
    let opened = decode(&save(&doc)).unwrap();
    let mut expected = doc;
    expected.meta.created_at = Some(T1.to_owned());
    // Every save writes the marker of the free stack (stacking-order, design D9).
    expected.stack = Some(board_model::STACK_FORMAT);
    assert_eq!(opened.document, expected);
    assert!(opened.assets.is_empty());
}

#[test]
fn numbers_reopen_bit_for_bit() {
    let mut doc = sample();
    let values = [
        0.1 + 0.2,
        1.0 / 3.0,
        1e-7,
        123_456_789.123_456_79,
        f64::MIN_POSITIVE,
        -0.0,
        f64::MAX / 3.0,
    ];
    doc.shapes = values
        .iter()
        .enumerate()
        .map(|(i, v)| {
            let mut s = shape(&format!("s-{i}"), "base", None, *v, -*v);
            s.w = v.abs() + 1.0;
            s.angle = Some(*v);
            s
        })
        .collect();
    let opened = decode(&save(&doc)).unwrap();
    for (a, b) in doc.shapes.iter().zip(&opened.document.shapes) {
        for (x, y) in [(a.x, b.x), (a.y, b.y), (a.w, b.w)] {
            assert_eq!(x.to_bits(), y.to_bits(), "{x} != {y}");
        }
        assert_eq!(
            a.angle.map(f64::to_bits),
            b.angle.map(f64::to_bits),
            "the angle reopens bit for bit"
        );
    }
}

/// Every kind of character a text may hold: line feeds, accents, an emoji, and the characters
/// of the text format.
const RICH: &str = "# Titre é\n- **gras** *italique* ++souligné++\n::center:: [lien](https://unfix.com) 🙂\n\\* 2 * 3\n";

fn post_it(id: &str, text: Option<&str>) -> Shape {
    let mut s = shape(id, "postIt", None, 40.5, 60.25);
    s.w = 200.0;
    s.h = 341.75;
    s.text = text.map(str::to_owned);
    s
}

fn with_texts() -> Document {
    let mut doc = sample();
    doc.shapes.push(post_it("postIt-2", Some(RICH)));
    doc.shapes.push(post_it("postIt-3", None));
    doc.next_id = 4;
    doc
}

fn document_value(bytes: &[u8]) -> serde_json::Value {
    serde_json::from_slice(&entry(bytes, "document.json")).expect("a JSON document")
}

// ---------------------------------------------------------------- connectors
//
// Spec `document-file`, "A connector travels in the file" (connectors-model, design D3).

/// A rectangle `shape-1` and an elbow connector from its right anchor to a free end at (500, 400).
fn with_connector() -> Document {
    let mut doc = sample();
    doc.shapes = vec![shape("shape-1", "shapeRect", None, 100.0, 100.0)];
    let mut c = shape("connector-2", "connector", None, 260.0, 150.0);
    c.w = 240.0;
    c.h = 250.0;
    c.connector = Some(Connector {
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
        start_head: None,
        end_head: None,
        label_at: None,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    doc.shapes.push(c);
    doc.next_id = 3;
    doc
}

#[test]
fn a_connector_is_written_with_its_ends_and_its_route() {
    let value = document_value(&save(&with_connector()));
    let shapes = value["pages"][0]["shapes"].as_array().expect("shapes");
    assert!(shapes[0].get("connector").is_none(), "{}", shapes[0]);
    let c = &shapes[1];
    assert_eq!(c["kind"], "connector");
    let from = &c["connector"]["from"];
    assert_eq!(from["shape"], "shape-1");
    assert_eq!(from["anchor"], "right");
    assert_eq!(
        (from["x"].as_f64(), from["y"].as_f64()),
        (Some(260.0), Some(150.0))
    );
    let to = &c["connector"]["to"];
    assert_eq!(
        (to["x"].as_f64(), to["y"].as_f64()),
        (Some(500.0), Some(400.0))
    );
    assert!(
        to.get("shape").is_none() && to.get("anchor").is_none(),
        "{to}"
    );
    assert_eq!(c["connector"]["route"], "elbow");
    assert_eq!(
        c["connector"]["points"],
        serde_json::json!([[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]])
    );
}

#[test]
fn a_file_without_connectors_is_written_as_before() {
    let first = save(&sample());
    let second = save(&sample());
    assert_eq!(first, second, "byte for byte");
    let text = String::from_utf8(entry(&first, "document.json")).unwrap();
    assert!(!text.contains("connector"), "{text}");
}

#[test]
fn a_connector_survives_an_encode_and_a_decode() {
    let doc = with_connector();
    let opened = decode(&save(&doc)).unwrap().document;
    assert_eq!(opened.shapes, doc.shapes);
}

// Spec `document-file`, "A connector travels in the file" (connector-style, design D2): the heads
// and the curve.

/// A connector travels in the file › The heads and the curve are written in the file.
#[test]
fn the_heads_and_the_curve_are_written_in_the_file() {
    let mut doc = with_connector();
    let c = doc.shapes[1].connector.as_mut().unwrap();
    c.route = Route::Curve;
    c.points = vec![
        [260.0, 150.0],
        [385.0, 150.0],
        [360.0, 225.0],
        [500.0, 400.0],
    ];
    c.start_head = Some(Head::Circle);
    c.end_head = Some(Head::None);
    let file = save(&doc);
    let value = document_value(&file);
    let written = &value["pages"][0]["shapes"][1]["connector"];
    assert_eq!(written["startHead"], "circle");
    assert_eq!(written["endHead"], "none");
    assert_eq!(written["route"], "curve");
    assert_eq!(written["points"].as_array().map(Vec::len), Some(4));
    let opened = decode(&file).unwrap().document;
    assert_eq!(opened.shapes, doc.shapes);
}

/// A connector travels in the file › A connector with the default heads writes no head field.
#[test]
fn a_connector_with_the_default_heads_writes_no_head_field() {
    let first = save(&with_connector());
    let second = save(&with_connector());
    assert_eq!(first, second, "byte for byte");
    let text = String::from_utf8(entry(&first, "document.json")).unwrap();
    assert!(!text.contains("startHead"), "{text}");
    assert!(!text.contains("endHead"), "{text}");
}

#[test]
fn a_text_reopens_character_for_character_with_its_size() {
    let doc = with_texts();
    let opened = decode(&save(&doc)).unwrap().document;
    let text = opened.shapes[2].text.as_deref();
    assert_eq!(text, Some(RICH));
    assert_eq!(opened.shapes[2].h.to_bits(), 341.75_f64.to_bits());
    assert_eq!(opened.shapes[3].text, None);
}

#[test]
fn a_shape_with_no_text_has_no_text_field() {
    let value = document_value(&save(&with_texts()));
    let shapes = value["pages"][0]["shapes"].as_array().expect("shapes");
    assert!(shapes[0].get("text").is_none());
    assert!(shapes[3].get("text").is_none(), "{}", shapes[3]);
    assert_eq!(shapes[2]["text"], RICH);
    assert_eq!(shapes[3]["w"], 200.0);
}

#[test]
fn no_font_size_is_written() {
    let file = save(&with_texts());
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert!(!text.contains("font"), "{text}");
    let value = document_value(&file);
    for shape in value["pages"][0]["shapes"].as_array().unwrap() {
        let keys: Vec<&str> = shape
            .as_object()
            .unwrap()
            .keys()
            .map(String::as_str)
            .collect();
        for key in keys {
            assert!(
                ["id", "kind", "parent", "x", "y", "w", "h", "angle", "text"].contains(&key),
                "unexpected field `{key}`"
            );
        }
    }
}

#[test]
fn the_readme_holds_no_text_of_a_shape() {
    let file = save(&with_texts());
    let readme = String::from_utf8(entry(&file, "README.md")).unwrap();
    assert!(!readme.contains("Titre"));
    assert!(!readme.contains("unfix.com"));
}

#[test]
fn two_saves_of_texts_at_the_same_time_are_identical() {
    let doc = with_texts();
    assert_eq!(save(&doc), save(&doc));
}

#[test]
fn a_document_written_before_text_existed_opens_with_no_text() {
    let before = br#"{"shapes":[
        {"id":"base-0","kind":"base","x":10.0,"y":20.0,"w":100.0,"h":50.0,"rotation":0.0},
        {"id":"crewBar-1","kind":"crewBar","parent":"base-0","x":15.5,"y":25.25,"w":100.0,"h":50.0,"rotation":0.0}
    ],"nextId":2}"#;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", before),
        ("README.md", b"# README"),
    ]);
    let opened = decode(&file).unwrap().document;
    assert_eq!(opened.shapes.len(), 2);
    assert!(opened.shapes.iter().all(|s| s.text.is_none()));
}

#[test]
fn the_counter_and_the_paint_order_travel() {
    let doc = sample();
    let opened = decode(&save(&doc)).unwrap();
    assert_eq!(opened.document.next_id, 2);
    let order: Vec<_> = opened
        .document
        .shapes
        .iter()
        .map(|s| s.id.0.as_str())
        .collect();
    assert_eq!(order, ["base-0", "crewBar-1"]);
    assert!(!opened.document.settings.non_overlap);
    assert!(!opened.document.settings.member_non_overlap);
}

#[test]
fn the_shadows_setting_survives_a_save_and_an_open() {
    let mut doc = sample();
    doc.settings.shadows = false;
    let opened = decode(&save(&doc)).unwrap().document;
    assert!(!opened.settings.shadows);
    // The setting is written with the shapes, in `document.json`.
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    assert_eq!(json["settings"]["shadows"], serde_json::json!(false));
}

#[test]
fn a_file_without_the_shadows_setting_opens_with_it_on() {
    let before = br#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true},"nextId":0,"assets":[]}"#;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", before),
        ("README.md", b"# README"),
    ]);
    let opened = decode(&file).unwrap().document;
    assert!(opened.settings.shadows);
}

#[test]
fn the_grid_and_snap_settings_survive_a_save_and_an_open() {
    let mut doc = sample();
    doc.settings.grid = true;
    doc.settings.snap = true;
    let opened = decode(&save(&doc)).unwrap().document;
    assert!(opened.settings.grid);
    assert!(opened.settings.snap);
    // Both settings are written with the shapes, in `document.json`.
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    assert_eq!(json["settings"]["grid"], serde_json::json!(true));
    assert_eq!(json["settings"]["snap"], serde_json::json!(true));
}

#[test]
fn a_file_without_grid_and_snap_opens_with_them_off() {
    let before = br#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true},"nextId":0,"assets":[]}"#;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", before),
        ("README.md", b"# README"),
    ]);
    let opened = decode(&file).unwrap().document;
    assert!(!opened.settings.grid);
    assert!(!opened.settings.snap);
    // The other settings keep the values the file names.
    assert!(opened.settings.shadows);
}

#[test]
fn the_guides_setting_survives_a_save_and_an_open() {
    let mut doc = sample();
    doc.settings.guides = false;
    let opened = decode(&save(&doc)).unwrap().document;
    assert!(!opened.settings.guides);
    // The setting is written with the shapes, in `document.json`.
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    assert_eq!(json["settings"]["guides"], serde_json::json!(false));
}

#[test]
fn a_file_without_guides_opens_with_them_on() {
    let before = br#"{"shapes":[],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false},"nextId":0,"assets":[]}"#;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", before),
        ("README.md", b"# README"),
    ]);
    let opened = decode(&file).unwrap().document;
    assert!(opened.settings.guides);
    // The other settings keep the values the file names.
    assert!(opened.settings.shadows);
}

// ---------------------------------------------------------------- the properties (document-properties)

fn with_description() -> Document {
    let mut doc = sample();
    doc.description = Some("La revue de **mars**".to_owned());
    doc.meta = Meta {
        created_at: Some(T1.to_owned()),
        author: Some("Alice".to_owned()),
        title: Some("Plan 2027".to_owned()),
    };
    doc
}

#[test]
fn the_description_is_written_in_document_json_and_read_back_character_for_character() {
    let doc = with_description();
    let file = save(&doc);
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(json["description"], "La revue de **mars**");
    assert_eq!(decode(&file).unwrap().document.description, doc.description);
    // The manifest carries the author and the title of the same document.
    let m = manifest(&file);
    assert_eq!(
        (m["author"].as_str(), m["title"].as_str()),
        (Some("Alice"), Some("Plan 2027"))
    );
    // No shape holds the text of the description.
    assert!(
        json["pages"][0]["shapes"]
            .as_array()
            .unwrap()
            .iter()
            .all(|s| s.get("text").is_none())
    );
}

#[test]
fn a_document_without_a_description_writes_no_field_and_the_readme_of_before() {
    let plain = save(&sample());
    let json: serde_json::Value = serde_json::from_slice(&entry(&plain, "document.json")).unwrap();
    assert!(json.get("description").is_none(), "{json}");
    let readme = String::from_utf8(entry(&plain, "README.md")).unwrap();
    assert!(!readme.contains("Description"), "{readme}");
    assert!(!readme.contains("## Description"), "{readme}");
    // Two saves of a document with no description are byte for byte identical.
    assert_eq!(plain, save(&sample()));
}

#[test]
fn the_description_is_copied_into_the_readme_as_the_stored_string() {
    let file = save(&with_description());
    let readme = String::from_utf8(entry(&file, "README.md")).unwrap();
    assert!(readme.contains("## Description"), "{readme}");
    assert!(readme.contains("La revue de **mars**"), "{readme}");
}

#[test]
fn two_saves_of_a_document_with_properties_at_the_same_time_are_identical() {
    let doc = with_description();
    assert_eq!(save(&doc), save(&doc.clone()));
}

// ---------------------------------------------------------------- the language of the document (i18n)

fn with_language() -> Document {
    let mut doc = sample();
    doc.language = Some("fr".to_owned());
    doc
}

#[test]
fn the_language_is_written_in_document_json_and_read_back() {
    let doc = with_language();
    let file = save(&doc);
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(json["language"], "fr");
    assert_eq!(decode(&file).unwrap().document.language, doc.language);
    // No shape and no word of the interface travels with it.
    assert!(
        json["pages"][0]["shapes"]
            .as_array()
            .unwrap()
            .iter()
            .all(|s| s.get("language").is_none() && s.get("text").is_none())
    );
}

#[test]
fn a_document_without_a_language_writes_no_field_and_the_bytes_of_before() {
    let plain = save(&sample());
    let json: serde_json::Value = serde_json::from_slice(&entry(&plain, "document.json")).unwrap();
    assert!(json.get("language").is_none(), "{json}");
    // The field comes after the description, so a document without one is byte for byte the
    // document of before this change.
    assert_eq!(plain, save(&sample()));
}

#[test]
fn a_language_the_application_does_not_know_is_not_a_broken_file() {
    // The codec reads the field as it is written; which codes are languages is a rule of the core,
    // which drops the value when the file opens (`board-core`).
    let json = br#"{"shapes":[],"language":"de"}"#;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", json),
        ("README.md", b"# README"),
    ]);
    assert_eq!(
        decode(&file).unwrap().document.language.as_deref(),
        Some("de")
    );
}

#[test]
fn two_saves_of_a_document_with_a_language_at_the_same_time_are_identical() {
    let doc = with_language();
    assert_eq!(save(&doc), save(&doc.clone()));
}

// ---------------------------------------------------------------- the export choices (export)

fn with_export() -> Document {
    let mut doc = sample();
    doc.export = Some(ExportSettings {
        format: ExportFormat::Png,
        scale: 4,
        background: false,
        grid: true,
    });
    doc
}

#[test]
fn the_export_choices_are_written_with_four_members_and_read_back() {
    let doc = with_export();
    let file = save(&doc);
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(
        json["export"],
        serde_json::json!({ "format": "png", "scale": 4, "background": false, "grid": true })
    );
    assert_eq!(decode(&file).unwrap().document.export, doc.export);
    // No shape holds a word of it, and the version stays the current one.
    assert!(
        json["pages"][0]["shapes"]
            .as_array()
            .unwrap()
            .iter()
            .all(|s| s.get("export").is_none())
    );
    assert_eq!(manifest(&file)["formatVersion"], 2);
}

#[test]
fn the_scale_of_an_svg_is_kept() {
    let mut doc = sample();
    doc.export = Some(ExportSettings {
        format: ExportFormat::Svg,
        scale: 2,
        background: false,
        grid: false,
    });
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    assert_eq!(json["export"]["format"], "svg");
    assert_eq!(json["export"]["scale"], 2);
    assert_eq!(json["export"]["background"], false);
    assert!(json["export"].get("grid").is_some());
}

#[test]
fn a_document_without_a_choice_writes_no_export_field_and_the_bytes_of_before() {
    let plain = save(&sample());
    let json: serde_json::Value = serde_json::from_slice(&entry(&plain, "document.json")).unwrap();
    assert!(json.get("export").is_none(), "{json}");
    assert_eq!(plain, save(&sample()));
    assert_eq!(manifest(&plain)["formatVersion"], 2);
}

#[test]
fn a_value_the_application_does_not_know_reads_as_no_choice_and_is_not_written_again() {
    for field in [
        r#"{"format":"pdf","scale":3,"background":true,"grid":false}"#,
        r#"{"format":"png","scale":3,"background":true,"grid":false}"#,
        r#"{"format":"png","scale":2,"background":true}"#,
        r#"{"format":"png","scale":2,"background":"yes","grid":false}"#,
        r#"5"#,
        r#"[]"#,
        r#"null"#,
    ] {
        let json = format!(r#"{{"shapes":[],"export":{field}}}"#);
        let file = archive(&[
            ("manifest.json", &manifest_json(1)),
            ("document.json", json.as_bytes()),
            ("README.md", b"# README"),
        ]);
        let opened = decode(&file).unwrap_or_else(|e| panic!("{field}: {e:?}"));
        assert_eq!(opened.document.export, None, "{field}");
        let again = save(&opened.document);
        let written: serde_json::Value =
            serde_json::from_slice(&entry(&again, "document.json")).unwrap();
        assert!(written.get("export").is_none(), "{field}: {written}");
    }
}

#[test]
fn two_saves_of_a_document_with_export_choices_at_the_same_time_are_identical() {
    let doc = with_export();
    assert_eq!(save(&doc), save(&doc.clone()));
}

// ---------------------------------------------------------------- assets

#[test]
fn an_asset_is_stored_under_its_identity_and_survives() {
    let (doc, bytes, id) = with_asset();
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    assert_eq!(entry(&file, &format!("assets/{id}.png")), PNG);
    let opened = decode(&file).unwrap();
    assert_eq!(opened.assets, bytes);
    assert_eq!(opened.document.assets, doc.assets);
    // Saving again keeps every asset, byte for byte.
    let again = encode(&opened.document, &opened.assets, T2, APP).unwrap();
    assert_eq!(entry(&again, &format!("assets/{id}.png")), PNG);
}

#[test]
fn a_document_with_no_asset_has_no_assets_folder() {
    assert!(
        names(&save(&sample()))
            .iter()
            .all(|n| !n.starts_with("assets/"))
    );
}

#[test]
fn an_asset_that_no_shape_names_is_not_written_or_declared() {
    // The document declares the asset and holds its bytes, but no shape uses it: an image that
    // was deleted, or whose import was undone.
    let (mut doc, bytes, _) = with_asset();
    doc.shapes.retain(|s| s.kind.as_str() != "image");
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    assert!(names(&file).iter().all(|n| !n.starts_with("assets/")));
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(json["assets"], serde_json::json!([]));
    let opened = decode(&file).unwrap();
    assert!(opened.assets.is_empty() && opened.document.assets.is_empty());
}

#[test]
fn an_unused_asset_needs_no_bytes_to_save() {
    let (mut doc, _, _) = with_asset();
    doc.shapes.retain(|s| s.kind.as_str() != "image");
    assert!(encode(&doc, &BTreeMap::new(), T1, APP).is_ok());
}

#[test]
fn two_images_of_one_asset_are_one_entry_and_one_declaration() {
    let (mut doc, bytes, id) = with_asset();
    doc.shapes.push(image("image-3", &id, 500.0));
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    let listed: Vec<String> = names(&file)
        .into_iter()
        .filter(|n| n.starts_with("assets/"))
        .collect();
    assert_eq!(listed, [format!("assets/{id}.png")]);
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(json["assets"].as_array().unwrap().len(), 1);
    let named: Vec<&str> = json["pages"][0]["shapes"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(|s| s["asset"].as_str())
        .collect();
    assert_eq!(named, [id.as_str(), id.as_str()]);
    let opened = decode(&file).unwrap();
    assert_eq!(opened.document.shapes.len(), doc.shapes.len());
}

#[test]
fn the_asset_field_is_written_for_an_image_only_and_a_save_is_repeatable() {
    let (doc, bytes, id) = with_asset();
    let file = encode(&doc, &bytes, T1, APP).unwrap();
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    for s in json["pages"][0]["shapes"].as_array().unwrap() {
        assert_eq!(s.get("asset").is_some(), s["kind"] == "image", "{s}");
    }
    let shapes = json["pages"][0]["shapes"].as_array().unwrap();
    let image = shapes.iter().find(|s| s["kind"] == "image").unwrap();
    assert_eq!(image["asset"], id.as_str());
    for absent in ["text", "fill", "avatar", "number"] {
        assert!(image.get(absent).is_none(), "{absent}");
    }
    assert_eq!(file, encode(&doc, &bytes, T1, APP).unwrap());
    assert_eq!(manifest(&file)["formatVersion"], 2);
}

#[test]
fn a_document_without_an_image_writes_no_asset_field() {
    let text = String::from_utf8(entry(&save(&sample()), "document.json")).unwrap();
    assert!(!text.contains("asset\""), "{text}");
}

#[test]
fn encoding_an_image_whose_asset_is_not_declared_fails() {
    let mut doc = sample();
    doc.shapes.push(image("image-2", "ab12", 0.0));
    assert_eq!(
        encode(&doc, &BTreeMap::new(), T1, APP),
        Err(EncodeError::MissingAsset("ab12".to_owned()))
    );
}

#[test]
fn encoding_a_declared_asset_without_bytes_fails() {
    let (doc, _, id) = with_asset();
    assert_eq!(
        encode(&doc, &BTreeMap::new(), T1, APP),
        Err(EncodeError::MissingAsset(id))
    );
}

// ---------------------------------------------------------------- refusals

#[test]
fn a_newer_format_is_refused_as_too_new() {
    let file = archive(&[
        ("manifest.json", &manifest_json(3)),
        ("document.json", &document_json(&sample())),
    ]);
    assert_eq!(decode(&file), Err(OpenError::FileFormatTooNew));
}

#[test]
fn a_newer_format_is_too_new_even_when_the_rest_is_unreadable() {
    let file = archive(&[
        ("manifest.json", &manifest_json(7)),
        ("document.json", b"{ not json"),
    ]);
    assert_eq!(decode(&file), Err(OpenError::FileFormatTooNew));
}

#[test]
fn a_file_that_is_not_an_archive_is_invalid() {
    assert_eq!(decode(b"this is plain text"), Err(OpenError::InvalidFile));
    assert_eq!(decode(b""), Err(OpenError::InvalidFile));
}

#[test]
fn a_missing_document_is_invalid() {
    let file = archive(&[("manifest.json", &manifest_json(1))]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn a_missing_manifest_is_invalid() {
    let file = archive(&[("document.json", &document_json(&sample()))]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn an_unreadable_manifest_or_document_is_invalid() {
    let bad_manifest = archive(&[
        ("manifest.json", b"{ nope"),
        ("document.json", &document_json(&sample())),
    ]);
    assert_eq!(decode(&bad_manifest), Err(OpenError::InvalidFile));
    let bad_document = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", b"[1, 2]"),
    ]);
    assert_eq!(decode(&bad_document), Err(OpenError::InvalidFile));
}

#[test]
fn another_format_name_or_no_version_is_invalid() {
    let other = serde_json::to_vec(&serde_json::json!({
        "format": "something-else", "formatVersion": 1, "appVersion": APP,
        "createdAt": T1, "modifiedAt": T1,
    }))
    .unwrap();
    let file = archive(&[
        ("manifest.json", &other),
        ("document.json", &document_json(&sample())),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
    let no_version = serde_json::to_vec(&serde_json::json!({ "format": "ttufx" })).unwrap();
    let file = archive(&[
        ("manifest.json", &no_version),
        ("document.json", &document_json(&sample())),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn a_shape_of_an_undefined_kind_is_invalid() {
    let mut doc = sample();
    doc.shapes.push(shape("x-9", "hexagon", None, 0.0, 0.0));
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn a_declared_asset_that_is_missing_is_invalid() {
    let (doc, _, _) = with_asset();
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn an_image_that_names_an_undeclared_asset_is_invalid() {
    let mut doc = sample();
    doc.shapes.push(image("image-2", &sha256_hex(PNG), 0.0));
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn an_asset_named_by_a_shape_that_is_not_an_image_is_ignored() {
    let mut doc = sample();
    doc.shapes[1].asset = Some("ab12".to_owned());
    let opened = decode(&archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]))
    .unwrap();
    assert_eq!(opened.document.shapes[1].asset, None);
}

#[test]
fn an_asset_whose_content_does_not_match_its_identity_is_invalid() {
    let (doc, _, id) = with_asset();
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
        (
            &format!("assets/{id}.png"),
            b"other bytes of the same length!!!!!!",
        ),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn an_asset_whose_size_does_not_match_its_declaration_is_invalid() {
    let (mut doc, _, id) = with_asset();
    doc.assets[0].size += 1;
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
        (&format!("assets/{id}.png"), PNG),
    ]);
    assert_eq!(decode(&file), Err(OpenError::InvalidFile));
}

#[test]
fn an_entry_that_nothing_declares_is_ignored() {
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&sample())),
        ("notes/extra.txt", b"hello"),
    ]);
    assert!(decode(&file).is_ok());
}

// ---------------------------------------------------------------- avatars

fn with_avatars() -> Document {
    let mut doc = sample();
    let mut lead = shape("avatar-2", "avatar", Some("base-0"), 30.0, 40.0);
    lead.avatar = Some(board_model::Avatar {
        face: "alien".to_owned(),
        lead: true,
    });
    lead.text = Some("Alice".to_owned());
    let mut member = shape("avatar-3", "avatar", Some("base-0"), 80.0, 40.0);
    member.avatar = Some(board_model::Avatar {
        face: "no-such-face".to_owned(),
        lead: false,
    });
    doc.shapes.extend([lead, member]);
    doc.next_id = 4;
    doc
}

#[test]
fn the_face_and_the_role_of_an_avatar_survive_a_save_and_an_open() {
    let doc = with_avatars();
    let opened = decode(&save(&doc)).unwrap();
    assert_eq!(opened.document.shapes, doc.shapes);
}

#[test]
fn an_avatar_is_written_with_its_face_and_a_role_only_for_a_lead() {
    let bytes = save(&with_avatars());
    let json: serde_json::Value = serde_json::from_slice(&entry(&bytes, "document.json")).unwrap();
    let shapes = json["pages"][0]["shapes"].as_array().unwrap();
    assert_eq!(
        shapes[2]["avatar"],
        serde_json::json!({"face": "alien", "lead": true})
    );
    assert_eq!(shapes[2]["text"], "Alice");
    // A Member writes no role, and an avatar with no name writes no text; an unknown face is kept.
    assert_eq!(
        shapes[3]["avatar"],
        serde_json::json!({"face": "no-such-face"})
    );
    assert!(shapes[3].get("text").is_none());
}

#[test]
fn no_image_is_written_for_a_face() {
    let bytes = save(&with_avatars());
    let listed = names(&bytes);
    assert!(listed.iter().all(|n| !n.ends_with(".svg")), "{listed:?}");
    assert!(
        !listed.iter().any(|n| n.starts_with("assets/")),
        "{listed:?}"
    );
}

#[test]
fn a_document_with_no_avatar_writes_no_avatar_field() {
    let bytes = save(&sample());
    let text = String::from_utf8(entry(&bytes, "document.json")).unwrap();
    assert!(!text.contains("avatar"), "{text}");
}

#[test]
fn saving_a_document_with_avatars_is_repeatable() {
    let doc = with_avatars();
    assert_eq!(save(&doc), save(&doc));
}

// ------------------------------------------------------------ groups (groups, design D10)

fn grouped() -> Document {
    let mut a = shape("crewBar-0", "crewBar", None, 10.0, 20.0);
    let mut b = shape("crewBar-1", "crewBar", None, 200.0, 20.0);
    a.group = Some(board_model::GroupId::new("group-2"));
    b.group = Some(board_model::GroupId::new("group-2"));
    let mut doc = Document {
        shapes: vec![a, b],
        next_id: 3,
        ..Document::default()
    };
    doc.groups = vec![board_model::Group {
        id: board_model::GroupId::new("group-2"),
        parent: None,
    }];
    doc
}

#[test]
fn the_groups_round_trip_exactly() {
    let doc = grouped();
    let file = encode(&doc, &BTreeMap::new(), T1, APP).expect("encodes");
    let opened = decode(&file).expect("decodes");
    // The manifest carries the creation time, which is not part of the document JSON.
    assert_eq!(opened.document.shapes, doc.shapes);
    assert_eq!(opened.document.groups, doc.groups);
    assert_eq!(opened.document.next_id, doc.next_id);
    assert_eq!(opened.document.groups[0].id.0, "group-2");
}

#[test]
fn a_document_with_no_group_writes_no_group_field() {
    let text = String::from_utf8(document_json(&sample())).unwrap();
    assert!(!text.contains("groups"), "{text}");
    assert!(!text.contains(r#""group""#), "{text}");
}

#[test]
fn the_same_document_with_groups_gives_the_same_bytes() {
    let doc = grouped();
    let first = encode(&doc, &BTreeMap::new(), T1, APP).expect("encodes");
    let second = encode(&doc, &BTreeMap::new(), T1, APP).expect("encodes");
    assert_eq!(first, second);
}

// ---------------------------------------------------------------- the disc colour

#[test]
fn an_icon_fill_survives_a_save_and_an_open() {
    let mut doc = sample();
    doc.shapes[1].icon_fill = Some("#7a487c".to_owned());
    let file = save(&doc);
    let opened = decode(&file).unwrap();
    // The creation time lives in the manifest and comes back from it.
    doc.meta.created_at = Some(T1.to_owned());
    // Every save writes the marker of the free stack (stacking-order, design D9).
    doc.stack = Some(board_model::STACK_FORMAT);
    assert_eq!(opened.document, doc);
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert!(text.contains("iconFill"), "{text}");
    assert!(text.contains("#7a487c"), "{text}");
}

#[test]
fn a_document_with_no_icon_fill_writes_no_field_and_is_repeatable() {
    let doc = sample();
    let text = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(!text.contains("iconFill"), "{text}");
    assert_eq!(save(&doc), save(&doc.clone()));
}

// ---------------------------------------------- the font and the text colour (text-style)

/// A Post-it in Caveat with the text colour Plum.
fn styled() -> Document {
    let mut doc = sample();
    doc.shapes[1].font = Some("caveat".to_owned());
    doc.shapes[1].text_color = Some("#7a487c".to_owned());
    doc
}

#[test]
fn a_font_and_a_text_color_survive_a_save_and_an_open() {
    let mut doc = styled();
    let file = save(&doc);
    let opened = decode(&file).unwrap();
    doc.meta.created_at = Some(T1.to_owned());
    // Every save writes the marker of the free stack (stacking-order, design D9).
    doc.stack = Some(board_model::STACK_FORMAT);
    assert_eq!(opened.document, doc);
    assert_eq!(opened.document.shapes[1].font.as_deref(), Some("caveat"));
    assert_eq!(
        opened.document.shapes[1].text_color.as_deref(),
        Some("#7a487c")
    );
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert!(text.contains(r#""font": "caveat""#), "{text}");
    assert!(text.contains(r##""textColor": "#7a487c""##), "{text}");
}

#[test]
fn a_document_with_no_style_is_written_as_before() {
    let doc = sample();
    let text = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(!text.contains("font"), "{text}");
    assert!(!text.contains("textColor"), "{text}");
    assert_eq!(save(&doc), save(&doc.clone()), "repeatable");
}

// ------------------------------------------- the vertical alignment (text-vertical-align)

/// A document whose Turf holds a vertical alignment and whose Crew another.
fn aligned() -> Document {
    let mut doc = sample();
    doc.shapes[0].vertical_align = Some(board_model::VerticalAlign::Bottom);
    doc.shapes[1].vertical_align = Some(board_model::VerticalAlign::Middle);
    doc
}

#[test]
fn a_vertical_alignment_survives_a_save_and_an_open() {
    let mut doc = aligned();
    let file = save(&doc);
    let opened = decode(&file).unwrap();
    doc.meta.created_at = Some(T1.to_owned());
    // Every save writes the marker of the free stack (stacking-order, design D9).
    doc.stack = Some(board_model::STACK_FORMAT);
    assert_eq!(opened.document, doc);
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert!(text.contains(r#""verticalAlign": "bottom""#), "{text}");
    assert!(text.contains(r#""verticalAlign": "middle""#), "{text}");
    assert_eq!(manifest(&file)["formatVersion"], 2);
}

#[test]
fn a_document_with_no_alignment_is_written_as_before() {
    let doc = sample();
    let text = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(!text.contains("verticalAlign"), "{text}");
    assert_eq!(save(&doc), save(&doc.clone()), "repeatable");
}

#[test]
fn saving_an_alignment_is_repeatable() {
    assert_eq!(save(&aligned()), save(&aligned()));
}

#[test]
fn a_value_the_page_does_not_know_opens_without_error_and_is_not_written_back() {
    let mut value: serde_json::Value = serde_json::from_slice(&document_json(&sample())).unwrap();
    value["shapes"][0]["verticalAlign"] = serde_json::json!("sideways");
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&file).expect("opens").document;
    assert_eq!(opened.shapes[0].vertical_align, None);
    let again = save(&opened);
    let text = String::from_utf8(entry(&again, "document.json")).unwrap();
    assert!(!text.contains("verticalAlign"), "{text}");
}

#[test]
fn a_vertical_alignment_on_a_post_it_opens_without_error() {
    let mut value: serde_json::Value = serde_json::from_slice(&document_json(&sample())).unwrap();
    value["shapes"][1]["kind"] = serde_json::json!("postIt");
    value["shapes"][1]["verticalAlign"] = serde_json::json!("bottom");
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&file).expect("opens").document;
    assert_eq!(opened.shapes[1].kind, KindId::new("postIt"));
}

// ---------------------------------------------------------------- the text box of a shape

fn text_box(x: f64, y: f64, w: f64, h: f64) -> board_model::TextBox {
    board_model::TextBox { x, y, w, h }
}

#[test]
fn a_moved_label_box_and_a_moved_name_box_survive_a_save_and_an_open_exactly() {
    let mut doc = sample();
    // A label: fractions of the box of the shape.
    doc.shapes[1].text_box = Some(text_box(0.24, 0.125, 0.52, 0.2));
    // A name: document units from the disc.
    let mut avatar = shape("avatar-2", "avatar", Some("base-0"), 30.0, 40.0);
    avatar.text = Some("Alice".to_owned());
    avatar.text_box = Some(text_box(-38.0, 24.0, 96.0, 10.4));
    doc.shapes.push(avatar);
    doc.next_id = 3;

    let opened = decode(&save(&doc)).expect("opens").document;
    assert_eq!(opened.shapes, doc.shapes);
    assert_eq!(opened.settings, doc.settings);
    assert_eq!(opened.next_id, doc.next_id);
    assert_eq!(
        opened.shapes[1].text_box,
        Some(text_box(0.24, 0.125, 0.52, 0.2))
    );
    assert_eq!(
        opened.shapes[2].text_box,
        Some(text_box(-38.0, 24.0, 96.0, 10.4))
    );
}

#[test]
fn a_document_without_a_text_box_is_written_as_before() {
    let bytes = save(&sample());
    let json: serde_json::Value = serde_json::from_slice(&entry(&bytes, "document.json")).unwrap();
    for shape in json["pages"][0]["shapes"].as_array().unwrap() {
        assert!(shape.get("textBox").is_none(), "{shape}");
    }
    // Two encodes of the same document with no box are byte for byte identical.
    assert_eq!(save(&sample()), bytes);
}

// ---------------------------------------------------------------- the number of a badge

fn badge_document(number: Option<u32>) -> Document {
    let mut doc = sample();
    let mut badge = shape(
        "lifecycleBadge-2",
        "lifecycleBadge",
        Some("base-0"),
        30.0,
        40.0,
    );
    badge.w = 28.0;
    badge.h = 28.0;
    badge.number = number;
    doc.shapes.push(badge);
    doc.next_id = 3;
    doc
}

#[test]
fn the_number_of_a_badge_travels_and_a_shape_without_one_writes_no_field() {
    let bytes = save(&badge_document(Some(7)));
    let json: serde_json::Value = serde_json::from_slice(&entry(&bytes, "document.json")).unwrap();
    let shapes = json["pages"][0]["shapes"].as_array().unwrap();
    assert_eq!(shapes[2]["kind"], "lifecycleBadge");
    assert_eq!(shapes[2]["number"], 7);
    for other in &shapes[..2] {
        assert!(other.get("number").is_none(), "{other}");
    }
    assert_eq!(manifest(&bytes)["formatVersion"], 2);
    // The number reads back, and a document with no badge writes no field.
    let opened = decode(&bytes).expect("opens").document;
    assert_eq!(opened.shapes[2].number, Some(7));
    let plain = save(&sample());
    let plain: serde_json::Value = serde_json::from_slice(&entry(&plain, "document.json")).unwrap();
    assert!(!plain.to_string().contains("number"));
}

#[test]
fn a_missing_or_invalid_number_is_read_as_none_and_never_refuses_the_file() {
    let mut value: serde_json::Value =
        serde_json::from_slice(&document_json(&badge_document(None))).unwrap();
    // Absent: the page reads it as the first stage; the model keeps none.
    let file = |value: &serde_json::Value| {
        archive(&[
            ("manifest.json", &manifest_json(1)),
            ("document.json", &serde_json::to_vec(value).unwrap()),
        ])
    };
    assert_eq!(
        decode(&file(&value)).unwrap().document.shapes[2].number,
        None
    );
    for bad in [
        serde_json::json!(0),
        serde_json::json!(-2),
        serde_json::json!(1.5),
        serde_json::json!("3"),
    ] {
        value["shapes"][2]["number"] = bad.clone();
        let opened = decode(&file(&value))
            .unwrap_or_else(|_| panic!("{bad} opens"))
            .document;
        assert_eq!(opened.shapes[2].number, None, "{bad}");
    }
    // A number on a shape that is not a badge is dropped.
    value["shapes"][2]["number"] = serde_json::json!(4);
    value["shapes"][1]["number"] = serde_json::json!(9);
    let opened = decode(&file(&value)).unwrap().document;
    assert_eq!(opened.shapes[2].number, Some(4));
    assert_eq!(opened.shapes[1].number, None);
}

// ------------------------------------------------- stacking-order: the stack field (design D9)

#[test]
fn every_save_writes_the_stack_field() {
    let doc = sample();
    assert_eq!(doc.stack, None);
    let file = save(&doc);
    let json: serde_json::Value = serde_json::from_slice(&entry(&file, "document.json")).unwrap();
    assert_eq!(json["stack"], 1, "{json}");
    assert_eq!(manifest(&file)["formatVersion"], FORMAT_VERSION);
    // Whatever the document held, the save writes the marker of this version.
    let other = Document {
        stack: Some(7),
        ..sample()
    };
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&other), "document.json")).unwrap();
    assert_eq!(json["stack"], 1, "{json}");
}

#[test]
fn the_stack_field_reads_back() {
    let file = save(&sample());
    assert_eq!(
        decode(&file).unwrap().document.stack,
        Some(board_model::STACK_FORMAT)
    );
}

// ------------------------------------------- the style of a free shape (shapes-core)
//
// Spec `document-file`, "The style of a free shape travels in the file" (shapes-core, design D4).

/// A document with a free rectangle that holds no style field.
fn free_shapes() -> Document {
    let mut doc = sample();
    doc.shapes
        .push(shape("shapeRect-2", "shapeRect", None, 300.0, 300.0));
    doc.next_id = 3;
    doc
}

#[test]
fn a_free_shape_with_no_style_writes_no_style_field() {
    let doc = free_shapes();
    let text = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    for key in ["stroke", "strokeWidth", "dash", "radius", "noFill"] {
        assert!(!text.contains(&format!("\"{key}\"")), "{key}: {text}");
    }
    assert_eq!(save(&doc), save(&doc.clone()), "repeatable");
}

/// The style of a free shape travels in the file › No fill travels in the file with the fill it
/// hides (shape-style, design D4).
#[test]
fn no_fill_travels_in_the_file_with_the_fill_it_hides() {
    let mut doc = free_shapes();
    doc.shapes[2].fill = Some("#d6edfe".to_owned());
    doc.shapes[2].no_fill = Some(true);
    let file = save(&doc);
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert!(text.contains(r#""noFill": true"#), "{text}");
    assert!(text.contains(r##""fill": "#d6edfe""##), "{text}");
    let opened = decode(&file).expect("opens").document;
    assert_eq!(opened.shapes[2].no_fill, Some(true));
    assert_eq!(opened.shapes[2].fill.as_deref(), Some("#d6edfe"));
    assert_eq!(save(&doc), save(&doc.clone()), "repeatable");
}

#[test]
fn a_style_read_from_a_file_survives_a_save() {
    let mut value: serde_json::Value =
        serde_json::from_slice(&document_json(&free_shapes())).unwrap();
    value["shapes"][2]["stroke"] = serde_json::json!("#bf3a39");
    value["shapes"][2]["fill"] = serde_json::json!("#d6edfe");
    value["shapes"][2]["strokeWidth"] = serde_json::json!(4);
    value["shapes"][2]["dash"] = serde_json::json!("dashed");
    value["shapes"][2]["radius"] = serde_json::json!(12);
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&file).expect("opens").document;
    let rect = &opened.shapes[2];
    assert_eq!(rect.stroke.as_deref(), Some("#bf3a39"));
    assert_eq!(rect.fill.as_deref(), Some("#d6edfe"));
    assert_eq!(rect.stroke_width, Some(4.0));
    assert_eq!(rect.dash, Some(board_model::Dash::Dashed));
    assert_eq!(rect.radius, Some(12.0));
    let again = save(&opened);
    assert_eq!(decode(&again).expect("opens").document.shapes[2], *rect);
    let text = String::from_utf8(entry(&again, "document.json")).unwrap();
    assert!(text.contains(r#""strokeWidth": 4.0"#), "{text}");
    assert!(text.contains(r#""dash": "dashed""#), "{text}");
}

#[test]
fn an_unknown_dash_word_is_ignored_by_the_codec() {
    let mut value: serde_json::Value =
        serde_json::from_slice(&document_json(&free_shapes())).unwrap();
    value["shapes"][2]["dash"] = serde_json::json!("wavy");
    value["shapes"][2]["stroke"] = serde_json::json!("#bf3a39");
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&file).expect("opens").document;
    assert_eq!(opened.shapes[2].dash, None);
    assert_eq!(opened.shapes[2].stroke.as_deref(), Some("#bf3a39"));
    let text = String::from_utf8(entry(&save(&opened), "document.json")).unwrap();
    assert!(!text.contains("wavy"), "{text}");
    assert!(!text.contains(r#""dash""#), "{text}");
}

// Spec `document-file`, "The label of a connector travels in the file" (connector-label, design
// D2, D11): the text and the text color in the fields of every text, the fraction in `labelAt`.

/// The label of a connector travels in the file › A label is written with its text and its
/// fraction.
#[test]
fn a_label_is_written_with_its_text_and_its_fraction() {
    let mut doc = with_connector();
    doc.shapes[1].text = Some("::center:: Yes".to_owned());
    doc.shapes[1].text_color = Some("#bf3a39".to_owned());
    doc.shapes[1].connector.as_mut().unwrap().label_at = Some(0.25);
    let file = save(&doc);
    let value = document_value(&file);
    let written = &value["pages"][0]["shapes"][1];
    assert_eq!(written["text"], "::center:: Yes");
    assert_eq!(written["textColor"], "#bf3a39");
    assert_eq!(written["connector"]["labelAt"], serde_json::json!(0.25));
    let opened = decode(&file).unwrap().document;
    assert_eq!(opened.shapes, doc.shapes);
}

/// The label of a connector travels in the file › A connector with no label writes no text.
#[test]
fn a_connector_with_no_label_writes_no_text() {
    let first = save(&with_connector());
    let second = save(&with_connector());
    assert_eq!(first, second, "byte for byte");
    let value = document_value(&first);
    let written = &value["pages"][0]["shapes"][1];
    for key in ["text", "textColor"] {
        assert!(written.get(key).is_none(), "{key}: {written}");
    }
    assert!(written["connector"].get("labelAt").is_none(), "{written}");
}

// ---------------------------------------- spec `document-file` changed by `frames`

fn a_frame(id: &str, name: Option<&str>) -> Shape {
    let mut s = shape(id, "frame", None, 0.0, 0.0);
    s.w = 1280.0;
    s.h = 720.0;
    s.name = name.map(str::to_owned);
    s
}

/// The shapes of the first page of a saved `document.json`.
fn saved_shapes(bytes: &[u8]) -> Vec<serde_json::Value> {
    let doc: serde_json::Value = serde_json::from_slice(&entry(bytes, "document.json")).unwrap();
    doc["pages"][0]["shapes"]
        .as_array()
        .cloned()
        .unwrap_or_default()
}

/// The frames and the frame ratio travel in the file › A frame writes its kind, its box and its
/// name only.
#[test]
fn a_frame_writes_its_kind_its_box_and_its_name_only() {
    let doc = Document {
        shapes: vec![a_frame("F", Some("Intro"))],
        ..Document::default()
    };
    let bytes = save(&doc);
    let shapes = saved_shapes(&bytes);
    let frame = shapes[0].as_object().expect("a frame");
    let mut keys: Vec<&str> = frame.keys().map(String::as_str).collect();
    keys.sort_unstable();
    assert_eq!(keys, ["h", "id", "kind", "name", "parent", "w", "x", "y"]);
    assert_eq!(frame["kind"], "frame");
    assert_eq!(frame["name"], "Intro");
    assert!(frame["parent"].is_null());
    let opened = decode(&bytes).expect("opens");
    assert_eq!(opened.document.shapes[0].name.as_deref(), Some("Intro"));
}

/// The frames and the frame ratio travel in the file › A 16:9 document writes no ratio.
#[test]
fn a_16_9_document_writes_no_ratio() {
    let doc = Document {
        shapes: vec![a_frame("F", Some("Intro"))],
        ..Document::default()
    };
    let json = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(!json.contains("frameRatio"), "{json}");
    let mut four = doc.clone();
    four.settings.frame_ratio = board_model::FrameRatio::Standard;
    let value: serde_json::Value =
        serde_json::from_slice(&entry(&save(&four), "document.json")).unwrap();
    assert_eq!(value["settings"]["frameRatio"], "4:3");
    let opened = decode(&save(&four)).expect("opens");
    assert_eq!(
        opened.document.settings.frame_ratio,
        board_model::FrameRatio::Standard
    );
}

/// The frames and the frame ratio travel in the file › An unknown ratio reads as 16:9.
#[test]
fn an_unknown_ratio_reads_as_16_9() {
    let doc = Document {
        shapes: vec![a_frame("F", None)],
        ..Document::default()
    };
    let mut value: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    value["settings"]["frameRatio"] = serde_json::json!("21:9");
    let bytes = archive(&[
        ("manifest.json", &manifest_json(FORMAT_VERSION)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&bytes).expect("opens with no error");
    assert_eq!(
        opened.document.settings.frame_ratio,
        board_model::FrameRatio::Wide
    );
    let json = String::from_utf8(entry(&save(&opened.document), "document.json")).unwrap();
    assert!(!json.contains("frameRatio"), "{json}");
}

/// The frames and the frame ratio travel in the file › Saving frames is repeatable.
#[test]
fn saving_frames_is_repeatable() {
    let mut doc = Document {
        shapes: vec![a_frame("F", Some("Intro")), a_frame("G", Some("Detail"))],
        ..Document::default()
    };
    doc.settings.frame_ratio = board_model::FrameRatio::Standard;
    assert_eq!(save(&doc), save(&doc));
}

// ---------------------------------------------------------------- the presentation
//
// Spec `document-file` changed by `presentation-sequence`: "The order of the slides and the
// transition travel in the file".

/// The frames "A" and "B" on the first page, "C" on the second, the sequence "C", "A", "B" and
/// the transition cut.
fn with_slides() -> Document {
    let mut c = a_frame("C", Some("C"));
    c.x = 2000.0;
    let mut doc = Document {
        shapes: vec![a_frame("A", Some("A")), a_frame("B", Some("B"))],
        pages: vec![
            board_model::Page {
                id: board_model::PageId::new("page-0"),
                name: "Page 1".to_owned(),
                shapes: Vec::new(),
                groups: Vec::new(),
                background: None,
                background_ref: None,
                hidden_tools: Default::default(),
            },
            board_model::Page {
                id: board_model::PageId::new("page-5"),
                name: "Page 2".to_owned(),
                shapes: vec![c],
                groups: Vec::new(),
                background: None,
                background_ref: None,
                hidden_tools: Default::default(),
            },
        ],
        next_id: 6,
        presentation: ["C", "A", "B"].map(ShapeId::new).to_vec(),
        ..Document::default()
    };
    doc.settings.transition = board_model::Transition::Cut;
    doc
}

/// The order of the slides and the transition travel in the file › The order is written as a list
/// of frame ids: at the top level of `document.json`, and in no page.
#[test]
fn the_presentation_is_written_at_the_top_level_and_in_no_page() {
    let bytes = save(&with_slides());
    let json = document_value(&bytes);
    assert_eq!(
        json["presentation"],
        serde_json::json!(["C", "A", "B"]),
        "{json}"
    );
    assert_eq!(json["settings"]["transition"], "cut", "{json}");
    for page in json["pages"].as_array().expect("pages") {
        assert!(page.get("presentation").is_none(), "{page}");
    }
    let opened = decode(&bytes).expect("opens");
    assert_eq!(
        opened.document.presentation,
        ["C", "A", "B"].map(ShapeId::new)
    );
    assert_eq!(
        opened.document.settings.transition,
        board_model::Transition::Cut
    );
}

/// The order of the slides and the transition travel in the file › Saving the presentation is
/// repeatable, whatever the current page.
#[test]
fn saving_the_presentation_is_repeatable_whatever_the_current_page() {
    let first = with_slides();
    let mut second = first.clone();
    second.switch_to(1);
    assert_eq!(second.current_page, 1);
    assert_eq!(save(&first), save(&first));
    assert_eq!(save(&first), save(&second));
}

/// The order of the slides and the transition travel in the file: the `README.md` of the archive
/// names the `presentation` member.
#[test]
fn the_readme_names_the_presentation() {
    let readme = String::from_utf8(entry(&save(&with_slides()), "README.md")).unwrap();
    assert!(readme.contains("`presentation`"), "{readme}");
}

// ---------------------------------------------------------------- document colors
//
// Spec `document-file`, "The document colors and their references travel in the file" (change
// `document-colors`, design D1).

/// Slots 1 "Brand" `#0a7f5c` and 4 `#c0392b`, a Post-it whose text color references slot 1 and a
/// connector whose line references slot 4.
fn with_document_colors() -> Document {
    let mut doc = with_connector();
    doc.document_colors = vec![
        board_model::DocumentColor {
            slot: 4,
            hex: "#c0392b".to_owned(),
            name: None,
        },
        board_model::DocumentColor {
            slot: 1,
            hex: "#0a7f5c".to_owned(),
            name: Some("Brand".to_owned()),
        },
    ];
    let mut note = post_it("postIt-3", Some("Plan"));
    note.text_color = Some("#0a7f5c".to_owned());
    note.color_refs = Some(board_model::ColorRefs {
        text_color: Some(1),
        ..Default::default()
    });
    doc.shapes.push(note);
    let line = doc
        .shapes
        .iter_mut()
        .find(|s| s.connector.is_some())
        .unwrap();
    line.stroke = Some("#c0392b".to_owned());
    line.color_refs = Some(board_model::ColorRefs {
        stroke: Some(4),
        ..Default::default()
    });
    doc.next_id = 4;
    doc
}

/// The document colors and their references travel in the file › The slots and the references are
/// written in document.json.
#[test]
fn document_colors_the_slots_and_the_references_are_written_in_document_json() {
    let bytes = save(&with_document_colors());
    let json = document_value(&bytes);
    assert_eq!(
        json["documentColors"],
        serde_json::json!([
            {"slot": 1, "hex": "#0a7f5c", "name": "Brand"},
            {"slot": 4, "hex": "#c0392b"}
        ]),
        "{json}"
    );
    let shapes = json["pages"][0]["shapes"].as_array().expect("shapes");
    let note = shapes.iter().find(|s| s["id"] == "postIt-3").unwrap();
    assert_eq!(note["textColor"], "#0a7f5c");
    assert_eq!(note["colorRefs"], serde_json::json!({"textColor": 1}));
    let opened = decode(&bytes).expect("opens");
    assert_eq!(opened.document.document_colors.len(), 2);
    assert_eq!(opened.document.document_colors[0].slot, 1);
    let line = opened
        .document
        .shapes
        .iter()
        .find(|s| s.connector.is_some())
        .unwrap();
    assert_eq!(line.color_refs.and_then(|r| r.stroke), Some(4));
}

/// The document colors and their references travel in the file › A reader that ignores the new
/// fields draws the same colors.
#[test]
fn document_colors_a_reader_that_ignores_the_new_fields_draws_the_same_colors() {
    let bytes = save(&with_document_colors());
    let mut json = document_value(&bytes);
    assert!(json.get("documentColors").is_some(), "{json}");
    json.as_object_mut().unwrap().remove("documentColors");
    for page in json["pages"].as_array_mut().unwrap() {
        for shape in page["shapes"].as_array_mut().unwrap() {
            shape.as_object_mut().unwrap().remove("colorRefs");
        }
    }
    let older = archive(&[
        ("manifest.json", &entry(&bytes, "manifest.json")),
        ("document.json", &serde_json::to_vec(&json).unwrap()),
    ]);
    let opened = decode(&older).expect("opens with no error");
    let note = opened
        .document
        .shapes
        .iter()
        .find(|s| s.id.0 == "postIt-3")
        .unwrap();
    assert_eq!(note.text_color.as_deref(), Some("#0a7f5c"));
    let line = opened
        .document
        .shapes
        .iter()
        .find(|s| s.connector.is_some())
        .unwrap();
    assert_eq!(line.stroke.as_deref(), Some("#c0392b"));
    assert!(opened.document.all_shapes().all(|s| s.color_refs.is_none()));
    assert!(opened.document.document_colors.is_empty());
}

/// The document colors and their references travel in the file › Saving document colors is
/// repeatable.
#[test]
fn document_colors_saving_document_colors_is_repeatable() {
    let doc = with_document_colors();
    assert_eq!(save(&doc), save(&doc));
    let mut reordered = doc.clone();
    reordered.document_colors.reverse();
    assert_eq!(save(&doc), save(&reordered));
}

// ---------------------------------------------------------------- page backgrounds
//
// Spec `document-file`, "The background color of a page travels in the file" (change
// `page-background`, design D1).

/// A document of three pages: `#d6edfe`, `#336699` following slot 2, and the default.
fn with_backgrounds() -> Document {
    let page = |id: &str, name: &str, background: Option<&str>, background_ref: Option<u8>| {
        board_model::Page {
            id: board_model::PageId::new(id),
            name: name.to_owned(),
            shapes: Vec::new(),
            groups: Vec::new(),
            background: background.map(str::to_owned),
            background_ref,
            hidden_tools: Default::default(),
        }
    };
    Document {
        pages: vec![
            page("page-0", "Page 1", Some("#d6edfe"), None),
            page("page-1", "Page 2", Some("#336699"), Some(2)),
            page("page-2", "Page 3", None, None),
        ],
        next_id: 3,
        document_colors: vec![board_model::DocumentColor {
            slot: 2,
            hex: "#336699".to_owned(),
            name: None,
        }],
        ..Document::default()
    }
}

/// The background color of a page travels in the file › The background is written in the page.
#[test]
fn the_background_is_written_in_the_page() {
    let json = document_value(&save(&with_backgrounds()));
    let pages = json["pages"].as_array().unwrap();
    assert_eq!(pages[0]["background"], "#d6edfe");
    assert!(pages[0].get("backgroundRef").is_none(), "{json}");
    assert_eq!(pages[1]["background"], "#336699");
    assert_eq!(pages[1]["backgroundRef"], 2);
    assert!(pages[2].get("background").is_none(), "{json}");
    assert!(pages[2].get("backgroundRef").is_none(), "{json}");
    assert!(json.get("background").is_none(), "{json}");
    let opened = decode(&save(&with_backgrounds())).unwrap().document;
    assert_eq!(opened.pages, with_backgrounds().pages);
}

/// The background color of a page travels in the file › An older file opens with the default
/// background.
#[test]
fn an_older_file_opens_with_the_default_background() {
    let doc = with_backgrounds();
    let mut json = document_value(&save(&doc));
    for page in json["pages"].as_array_mut().unwrap() {
        let page = page.as_object_mut().unwrap();
        page.remove("background");
        page.remove("backgroundRef");
    }
    let older = archive(&[
        ("manifest.json", &entry(&save(&doc), "manifest.json")),
        ("document.json", &serde_json::to_vec(&json).unwrap()),
    ]);
    let opened = decode(&older).expect("opens with no error").document;
    assert!(
        opened
            .pages
            .iter()
            .all(|p| p.background.is_none() && p.background_ref.is_none())
    );
}

/// The background color of a page travels in the file › Saving backgrounds is repeatable.
#[test]
fn saving_backgrounds_is_repeatable() {
    let doc = with_backgrounds();
    assert_eq!(save(&doc), save(&doc.clone()));
}

fn sized() -> Document {
    let mut doc = sample();
    let mut post_it = shape("postIt-2", "postIt", None, 300.0, 0.0);
    post_it.font_size = Some(24);
    let mut crew = shape("crewGovernance-3", "crewGovernance", None, 500.0, 0.0);
    crew.font_size = Some(30);
    let mut avatar = shape("avatar-4", "avatar", None, 700.0, 0.0);
    avatar.font_size = Some(12);
    doc.shapes.extend([post_it, crew, avatar]);
    doc.next_id = 5;
    doc
}

/// The text size of an element travels in the file › A text size survives a save and an open.
#[test]
fn a_text_size_survives_a_save_and_an_open() {
    let doc = sized();
    let opened = decode(&save(&doc)).unwrap();
    let sizes: Vec<Option<u16>> = opened.document.shapes.iter().map(|s| s.font_size).collect();
    assert_eq!(sizes, [None, None, Some(24), Some(30), Some(12)]);
    let json = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(json.contains(r#""fontSize": 24"#), "{json}");
}

/// The text size of an element travels in the file › Saving a text size is repeatable.
#[test]
fn saving_a_text_size_is_repeatable() {
    let doc = sized();
    assert_eq!(save(&doc), save(&doc.clone()));
    let opened = decode(&save(&doc)).unwrap();
    assert_eq!(save(&opened.document), save(&doc));
}

/// The text size of an element travels in the file › An older file opens with no size.
#[test]
fn an_older_file_opens_with_no_size_in_the_archive() {
    let doc = sample();
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]);
    let opened = decode(&file).unwrap();
    assert!(opened.document.shapes.iter().all(|s| s.font_size.is_none()));
    let json = String::from_utf8(entry(&save(&opened.document), "document.json")).unwrap();
    assert!(!json.contains("fontSize"), "{json}");
}

fn with_text_sizes() -> Document {
    let mut doc = sample();
    doc.settings.text_sizes.avatar_name = Some(12);
    doc.settings.text_sizes.post_it = Some(30);
    doc.settings.text_sizes.frame_name = Some(16);
    doc
}

/// The text sizes of the document travel in the file › The text sizes survive a save and an open.
#[test]
fn the_text_sizes_survive_a_save_and_an_open() {
    let doc = with_text_sizes();
    let opened = decode(&save(&doc)).unwrap().document;
    assert_eq!(opened.settings.text_sizes, doc.settings.text_sizes);
    let json: serde_json::Value =
        serde_json::from_slice(&entry(&save(&doc), "document.json")).unwrap();
    assert_eq!(
        json["settings"]["textSizes"],
        serde_json::json!({"avatarName": 12, "postIt": 30, "frameName": 16})
    );
}

/// The text sizes of the document travel in the file › Saving text sizes is repeatable.
#[test]
fn saving_text_sizes_is_repeatable() {
    let doc = with_text_sizes();
    assert_eq!(save(&doc), save(&doc.clone()));
    let opened = decode(&save(&doc)).unwrap();
    assert_eq!(save(&opened.document), save(&doc));
}

/// The text sizes of the document travel in the file › An older file opens with empty text sizes.
#[test]
fn an_older_file_opens_with_empty_text_sizes() {
    let doc = sample();
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &document_json(&doc)),
    ]);
    let opened = decode(&file).unwrap();
    assert!(opened.document.settings.text_sizes.is_empty());
    let json = String::from_utf8(entry(&save(&opened.document), "document.json")).unwrap();
    assert!(!json.contains("textSizes"), "{json}");
}

/// Ids of an older file are kept › Both forms survive a save and an open (change
/// `author-scoped-ids`): an id of the plain form and one of the seeded form, the counter, and no
/// seed in the archive.
#[test]
fn both_forms_survive_a_save_and_an_open() {
    let mut doc = sample();
    doc.shapes = vec![
        shape("base-1", "base", None, 10.0, 20.0),
        shape("base-ab-5", "base", None, 400.0, 20.0),
    ];
    doc.next_id = 6;
    let file = save(&doc);
    let opened = decode(&file).unwrap().document;
    let ids: Vec<&str> = opened.all_shapes().map(|s| s.id.0.as_str()).collect();
    assert_eq!(ids, ["base-1", "base-ab-5"]);
    assert_eq!(opened.next_id, 6);
    let again = decode(&save(&opened)).unwrap().document;
    assert_eq!(again, opened);
    for name in ["manifest.json", "document.json"] {
        let text = String::from_utf8(entry(&file, name)).unwrap();
        assert!(!text.to_lowercase().contains("seed"), "{name}: {text}");
    }
}

// ---------------------------------------------------------------- the lock of an element (shape-lock)

/// The lock of an element travels in the file › An unlocked element writes no lock field
#[test]
fn lock_an_unlocked_element_writes_no_lock_field() {
    let mut doc = with_texts();
    let text = String::from_utf8(entry(&save(&doc), "document.json")).unwrap();
    assert!(!text.contains("locked"), "{text}");
    doc.shapes[0].locked = true;
    let file = save(&doc);
    let text = String::from_utf8(entry(&file, "document.json")).unwrap();
    assert_eq!(text.matches(r#""locked": true"#).count(), 1, "{text}");
    assert!(decode(&file).unwrap().document.shapes[0].locked);
    assert_eq!(save(&doc), save(&doc.clone()), "repeatable with a lock");
}

/// The lock of an element travels in the file › A lock that is not a boolean reads as unlocked
#[test]
fn lock_a_lock_that_is_not_a_boolean_reads_as_unlocked() {
    let mut value: serde_json::Value =
        serde_json::from_slice(&document_json(&with_texts())).unwrap();
    value["shapes"][0]["locked"] = serde_json::json!("yes");
    value["shapes"][1]["locked"] = serde_json::json!(false);
    let file = archive(&[
        ("manifest.json", &manifest_json(1)),
        ("document.json", &serde_json::to_vec(&value).unwrap()),
    ]);
    let opened = decode(&file).expect("the document opens").document;
    assert!(!opened.shapes[0].locked, "\"yes\" reads as unlocked");
    assert!(!opened.shapes[1].locked, "false reads as unlocked");
}

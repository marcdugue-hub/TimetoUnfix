//! The codec function of the online export (change `online-import-export`, design D4): a document
//! given with its title and its assets is encoded without an editor session, like a saved session.

use std::collections::BTreeMap;
use std::io::{Cursor, Read};

use board_core::Editor;
use board_io::{encode_document, save_bytes};
use board_model::{AssetRef, Document, Page, PageId};

const NOW: &str = "2026-12-06T10:00:00Z";
const APP: &str = "0.0.0-test";

/// A PNG of 2 by 1 pixels, as the image reader takes it (the CRCs are not read).
fn png() -> Vec<u8> {
    fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut out = u32::try_from(data.len()).unwrap().to_be_bytes().to_vec();
        out.extend_from_slice(kind);
        out.extend_from_slice(data);
        out.extend_from_slice(&[1, 2, 3, 4]);
        out
    }
    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = 2u32.to_be_bytes().to_vec();
    ihdr.extend_from_slice(&1u32.to_be_bytes());
    ihdr.extend_from_slice(&[8, 2, 0, 0, 0]);
    out.extend(chunk(b"IHDR", &ihdr));
    out.extend(chunk(b"IDAT", &[1, 2, 3]));
    out.extend(chunk(b"IEND", &[]));
    out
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

fn entries(file: &[u8]) -> BTreeMap<String, Vec<u8>> {
    let mut archive = zip::ZipArchive::new(Cursor::new(file)).expect("an archive");
    (0..archive.len())
        .map(|i| {
            let mut entry = archive.by_index(i).expect("an entry");
            let mut bytes = Vec::new();
            entry.read_to_end(&mut bytes).expect("the bytes");
            (entry.name().expect("a name").to_string(), bytes)
        })
        .collect()
}

/// A board survives a round trip through the server › The codec encodes a given document like a saved session
#[test]
fn a_board_survives_a_round_trip_through_the_server_the_codec_encodes_a_given_document_like_a_saved_session()
 {
    let prepared = board_file::image::prepare(&png()).expect("a PNG");
    let asset = AssetRef {
        id: board_file::asset_id(&prepared.bytes),
        mime: prepared.mime.to_owned(),
        size: prepared.bytes.len() as u64,
    };
    let doc = Document {
        pages: vec![page("page-0", "Page 1"), page("page-1", "Page 2")],
        shapes: vec![
            serde_json::from_value(serde_json::json!({
                "id": "n1", "kind": "postIt", "x": 0.0, "y": 0.0, "w": 120.0, "h": 120.0,
                "locked": true
            }))
            .expect("a locked Post-it"),
            serde_json::from_value(serde_json::json!({
                "id": "i1", "kind": "image", "x": 200.0, "y": 0.0, "w": 20.0, "h": 10.0,
                "asset": asset.id
            }))
            .expect("an image"),
        ],
        assets: vec![asset.clone()],
        next_id: 2,
        ..Document::default()
    };
    let assets: BTreeMap<String, Vec<u8>> = [(asset.id.clone(), prepared.bytes.clone())]
        .into_iter()
        .collect();
    let mut editor = Editor::new();
    editor.open(doc, assets.clone());
    let saved = save_bytes(&mut editor, NOW, APP).expect("a saved session");
    let held = editor.document().clone();
    let given = encode_document(&held, "Plan", &assets, NOW, APP).expect("an encoded document");
    let opened = board_file::decode(&given);
    assert!(opened.is_ok(), "the archive reads: {opened:?}");
    assert_eq!(
        opened.expect("read").document.meta.title.as_deref(),
        Some("Plan")
    );
    let (saved, given) = (entries(&saved), entries(&given));
    for entry in [
        "document.json".to_owned(),
        format!("assets/{}.png", asset.id),
    ] {
        assert_eq!(saved.get(&entry), given.get(&entry), "{entry}");
    }
}

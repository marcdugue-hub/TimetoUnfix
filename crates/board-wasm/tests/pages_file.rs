//! The pages through the glue of the binding (`file.rs`, change `pages-model`, task 7.4): the
//! editor opens and saves files with `open_bytes` and `save_bytes`, natively, with no WASM.

use board_core::{Document, Editor, Input, KindId, Mods, Shape, ShapeId};
use board_wasm::file::{open_bytes, save_bytes};

const T1: &str = "2026-03-01T10:00:00Z";

fn shape(id: &str, kind: &str, x: f64) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new(kind),
        parent: None,
        x,
        y: 20.0,
        w: 200.0,
        h: 200.0,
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

fn click(e: &mut Editor, x: f64, y: f64) {
    for input in [
        Input::PointerDown {
            x,
            y,
            button: 0,
            mods: Mods::default(),
            t: 0.0,
        },
        Input::PointerUp {
            x,
            y,
            button: 0,
            mods: Mods::default(),
            t: 0.0,
        },
    ] {
        e.handle(input);
    }
}

fn saved(e: &mut Editor) -> Vec<u8> {
    save_bytes(e, T1, "0.1.0").expect("saves")
}

fn fixture(name: &str) -> Vec<u8> {
    let path = format!(
        "{}/../board-file/tests/fixtures/{name}",
        env!("CARGO_MANIFEST_DIR")
    );
    std::fs::read(&path).unwrap_or_else(|e| panic!("{path}: {e}"))
}

fn manifest_version(file: &[u8]) -> u64 {
    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(file)).unwrap();
    let mut text = String::new();
    std::io::Read::read_to_string(&mut archive.by_name("manifest.json").unwrap(), &mut text)
        .unwrap();
    let manifest: serde_json::Value = serde_json::from_str(&text).unwrap();
    manifest["formatVersion"].as_u64().unwrap()
}

/// A version 1 file opens as one page › Saving a migrated file writes version 2, through the glue
/// of the editor and the codec: the two real archives of the format version 1.
#[test]
fn a_version_1_archive_opens_and_saves_through_the_glue() {
    for name in ["v1-three-shapes-group.ttufx", "v1-everything-else.ttufx"] {
        let mut e = Editor::new();
        open_bytes(&mut e, &fixture(name)).expect("opens");
        assert_eq!(e.document().pages.len(), 1, "{name}");
        assert_eq!(e.document().pages[0].name, "Page 1", "{name}");
        assert!(!e.modified(), "{name}");
        assert_eq!(e.undo_count(), 0, "{name}");
        let file = saved(&mut e);
        assert_eq!(manifest_version(&file), 2, "{name}");
        let mut again = Editor::new();
        open_bytes(&mut again, &file).expect("reopens");
        assert_eq!(again.document(), e.document(), "{name}");
    }
}

/// The pages of the document travel in the file › Reopening gives the same pages, through the
/// glue: a document of two pages saved with the second current reopens on the first, and saves
/// again to the same bytes.
#[test]
fn two_pages_reopen_and_save_again_through_the_glue() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("A", "base", 100.0)],
        next_id: 3,
        ..Document::default()
    });
    e.handle(Input::CreatePage {
        name: Some("Target".to_owned()),
        t: 0.0,
    });
    click(&mut e, 0.0, 0.0);
    e.handle(Input::SetTool {
        kind: Some("crewBar".to_owned()),
        t: 0.0,
    });
    click(&mut e, 600.0, 600.0);
    assert_eq!(e.document().current_page, 1);
    let file = saved(&mut e);
    let mut fresh = Editor::new();
    open_bytes(&mut fresh, &file).expect("opens");
    assert_eq!(fresh.document().current_page, 0);
    assert_eq!(fresh.document().pages_view(), e.document().pages_view());
    assert_eq!(saved(&mut fresh), file);
}

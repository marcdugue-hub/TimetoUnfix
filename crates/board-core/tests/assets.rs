//! `document-file` / Assets travel inside the file, and a fresh session after Open. The editor
//! holds the bytes of assets outside the document; the identity of an asset is computed by the
//! caller (the codec crate owns the rule), so the editor needs no hash library.

mod common;

use std::collections::BTreeMap;

use board_core::{AssetRef, Camera, Document, Editor, Input};
use common::*;

fn world() -> Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
    ])
}

#[test]
fn add_asset_stores_the_bytes_once_and_declares_them() {
    let mut e = world();
    e.add_asset("bb", "image/png", vec![1, 2, 3]);
    e.add_asset("bb", "image/png", vec![1, 2, 3]);
    assert_eq!(e.asset("bb"), Some([1u8, 2, 3].as_slice()));
    assert_eq!(
        e.document().assets,
        [AssetRef {
            id: "bb".to_owned(),
            mime: "image/png".to_owned(),
            size: 3
        }]
    );
    assert_eq!(e.assets().len(), 1);
}

#[test]
fn declared_assets_are_sorted_by_id_whatever_the_order_of_arrival() {
    let mut e = world();
    e.add_asset("cc", "image/png", vec![3]);
    e.add_asset("aa", "image/jpeg", vec![1]);
    e.add_asset("bb", "image/svg+xml", vec![2]);
    let ids: Vec<&str> = e.document().assets.iter().map(|a| a.id.as_str()).collect();
    assert_eq!(ids, ["aa", "bb", "cc"]);
}

#[test]
fn adding_an_asset_is_not_an_undo_step_and_does_not_touch_the_shapes() {
    let mut e = world();
    let shapes = e.document().shapes.clone();
    e.add_asset("aa", "image/png", vec![1]);
    assert!(!e.can_undo());
    assert_eq!(e.document().shapes, shapes);
}

#[test]
fn an_unknown_asset_has_no_bytes() {
    assert_eq!(world().asset("nope"), None);
}

#[test]
fn seed_replaces_the_store() {
    let mut e = world();
    e.add_asset("aa", "image/png", vec![1]);
    e.seed(Document::default());
    assert!(e.assets().is_empty());
    assert!(e.document().assets.is_empty());
}

fn session() -> Editor {
    let mut e = world();
    click(&mut e, 100.0, 200.0);
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    arm(&mut e, "turf");
    e.set_camera(Camera {
        x: 40.0,
        y: 60.0,
        zoom: 2.0,
    });
    e.add_asset("aa", "image/png", vec![1]);
    e
}

fn other_document() -> (Document, BTreeMap<String, Vec<u8>>) {
    let doc = Document {
        shapes: vec![shape("Z", "turf", None, (5.0, 6.0, 7.0, 8.0))],
        next_id: 9,
        assets: vec![AssetRef {
            id: "zz".to_owned(),
            mime: "image/png".to_owned(),
            size: 2,
        }],
        ..Document::default()
    };
    (doc, BTreeMap::from([("zz".to_owned(), vec![9, 9])]))
}

/// The document as an open leaves it: with the marker of the free stack, so that it is never
/// normalised again (`stacking-order`, design D9).
fn opened(doc: Document) -> Document {
    Document {
        stack: Some(1),
        ..doc
    }
}

#[test]
fn open_replaces_the_document_and_the_store() {
    let mut e = session();
    let (doc, assets) = other_document();
    let d = e.open(doc.clone(), assets);
    assert_eq!(e.document(), &opened(doc));
    assert_eq!(e.asset("zz"), Some([9u8, 9].as_slice()));
    assert_eq!(e.asset("aa"), None);
    assert!(d.reset);
    assert_eq!(d.changed.len(), 1);
}

#[test]
fn open_starts_a_fresh_session() {
    let mut e = session();
    assert!(e.can_undo());
    assert!(!e.selection().is_empty());
    let (doc, assets) = other_document();
    let d = e.open(doc, assets);
    assert!(!e.can_undo() && !e.can_redo());
    assert!(e.selection().is_empty());
    assert_eq!(d.tool, None);
    assert_eq!(e.camera(), Camera::default());
    assert_eq!(d.camera, Camera::default());
    assert!(d.selection.is_empty());
}

#[test]
fn ids_continue_from_the_opened_counter() {
    let mut e = session();
    let (doc, assets) = other_document();
    e.open(doc, assets);
    arm(&mut e, "crewBar");
    click(&mut e, 400.0, 400.0);
    assert_eq!(ids(&e), ["Z", "crewBar-9"]);
}

#[test]
fn a_press_in_progress_does_not_survive_an_open() {
    let mut e = world();
    down(&mut e, 100.0, 200.0);
    let (doc, assets) = other_document();
    e.open(doc.clone(), assets);
    mv(&mut e, 200.0, 200.0);
    up(&mut e, 200.0, 200.0);
    assert_eq!(e.document(), &opened(doc));
    let _ = Input::SetNonOverlap {
        enabled: true,
        t: 0.0,
    };
}

#[test]
fn the_creation_time_can_be_recorded_once() {
    let mut e = world();
    assert_eq!(e.document().meta.created_at, None);
    e.record_created_at("2026-03-01T10:00:00Z");
    e.record_created_at("2026-04-01T10:00:00Z");
    assert_eq!(
        e.document().meta.created_at.as_deref(),
        Some("2026-03-01T10:00:00Z")
    );
    assert!(!e.can_undo());
}

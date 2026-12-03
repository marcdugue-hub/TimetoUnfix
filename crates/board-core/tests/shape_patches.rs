//! Change `shape-patches`: the patch of a recorded step, its versioned wire format, the remote
//! apply, a remote change during a gesture, and the round trip of the parity sessions (spec
//! `board-core`, `undo-redo`, `pages`). Black-box tests on the editor.

mod common;

use board_core::{Delta, Editor, Input, Patch, PatchOp};
use board_model::{
    DocumentColor, DocumentState, Group, GroupId, PATCH_VERSION, Page, PageId, Settings, ShapeId,
};
use common::*;

fn seed(e: &mut Editor, seed: &str) {
    e.handle(Input::SetAuthorSeed {
        seed: Some(seed.to_owned()),
        t: 0.0,
    });
}

/// The JSON text of a patch, read back.
fn round_trip(patch: &Patch) -> (String, Patch) {
    let json = serde_json::to_string(patch).expect("a patch is written");
    let back: Patch = serde_json::from_str(&json).expect("a patch is read back");
    (json, back)
}

fn page_id(id: &str) -> PageId {
    PageId::new(id)
}

/// A patch written and read back, one operation of each variant.
fn every_variant() -> Patch {
    let page = page_id("page-1");
    let mut post_it = shape("postIt-ab-3", "postIt", None, (10.0, 20.0, 200.0, 200.0));
    post_it.text = Some("Plan".to_owned());
    Patch {
        v: PATCH_VERSION,
        author: Some("ab".to_owned()),
        base: 12,
        ops: vec![
            PatchOp::Put {
                page: page.clone(),
                shape: post_it.clone(),
                index: Some(2),
            },
            PatchOp::Put {
                page: page.clone(),
                shape: post_it,
                index: None,
            },
            PatchOp::Delete {
                page: page.clone(),
                id: ShapeId::new("postIt-ab-1"),
            },
            PatchOp::Order {
                page: page.clone(),
                id: ShapeId::new("base-ab-0"),
                index: 0,
            },
            PatchOp::Group {
                page: page.clone(),
                group: Group {
                    id: GroupId::new("group-ab-4"),
                    parent: None,
                },
            },
            PatchOp::Ungroup {
                page: page.clone(),
                id: GroupId::new("group-ab-2"),
            },
            PatchOp::PageCreate {
                page: Page {
                    id: page_id("page-ab-5"),
                    name: "Ideas".to_owned(),
                    shapes: vec![shape("base-ab-6", "base", None, (0.0, 0.0, 416.0, 400.0))],
                    groups: Vec::new(),
                    background: None,
                    background_ref: None,
                },
                index: 1,
            },
            PatchOp::PageDelete {
                id: page_id("page-ab-5"),
            },
            PatchOp::PageRename {
                id: page.clone(),
                name: "Board".to_owned(),
            },
            PatchOp::PageMove {
                id: page.clone(),
                index: 1,
            },
            PatchOp::PageBackground {
                id: page,
                color: Some("#ffffff".to_owned()),
                slot: None,
            },
            PatchOp::Slides {
                ids: vec![ShapeId::new("frame-ab-7")],
            },
            PatchOp::DocumentColors {
                colors: vec![DocumentColor {
                    slot: 1,
                    hex: "#123456".to_owned(),
                    name: Some("Brand".to_owned()),
                }],
            },
            PatchOp::Settings {
                settings: Settings {
                    grid: true,
                    ..Settings::default()
                },
            },
            PatchOp::Properties {
                properties: DocumentState {
                    title: Some("Retail".to_owned()),
                    author: None,
                    description: None,
                    language: Some("fr".to_owned()),
                },
            },
        ],
    }
}

/// The patch a delta carries, or a failure naming the step.
fn patch_of(delta: &Delta, step: &str) -> Patch {
    delta
        .patch
        .clone()
        .unwrap_or_else(|| panic!("{step}: the delta carries no patch"))
}

/// A patch has a versioned wire format › A patch written and read back is the same patch
#[test]
fn versioned_wire_format_a_patch_written_and_read_back_is_the_same_patch() {
    let patch = every_variant();
    let (json, back) = round_trip(&patch);
    assert_eq!(back, patch);
    assert!(json.starts_with(r#"{"v":1,"#), "{json}");
    for tag in [
        "put",
        "delete",
        "order",
        "group",
        "ungroup",
        "pageCreate",
        "pageDelete",
        "pageRename",
        "pageMove",
        "pageBackground",
        "slides",
        "documentColors",
        "settings",
        "properties",
    ] {
        assert!(json.contains(&format!(r#""op":"{tag}""#)), "{tag}: {json}");
    }

    // The patches of a session: a Post-it created, two shapes grouped, a page created and the
    // document colours set, each written and read back.
    let mut e = editor(vec![shape(
        "A",
        "postIt",
        None,
        (100.0, 100.0, 100.0, 100.0),
    )]);
    guides_off(&mut e);
    seed(&mut e, "ab");
    arm(&mut e, "postIt");
    down(&mut e, 600.0, 150.0);
    let created = e.handle(Input::PointerUp {
        x: 600.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let mut patches = vec![patch_of(&created, "create")];
    // The new Post-it opens for editing: closing it with no text records nothing.
    e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    click(&mut e, 150.0, 150.0);
    shift_click(&mut e, 600.0, 150.0);
    assert_eq!(sel(&e).len(), 2);
    let grouped = e.handle(Input::GroupUnits { t: 0.0 });
    patches.push(patch_of(&grouped, "group"));
    patches.push(patch_of(&create_page(&mut e, Some("Ideas")), "page"));
    let colors = e.handle(Input::SetDocumentColors {
        colors: vec![DocumentColor {
            slot: 1,
            hex: "#123456".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    patches.push(patch_of(&colors, "colors"));
    for patch in patches {
        assert!(!patch.ops.is_empty(), "{patch:?}");
        let (json, back) = round_trip(&patch);
        assert_eq!(back, patch);
        assert!(json.starts_with(r#"{"v":1,"#), "{json}");
    }
}

//! A board file made from a page template (change `insert-page-template`, design D4): the
//! template's one page alone, frames and slide sequence left out, with an empty title. Each test
//! names its requirement and scenario in its doc line.

use std::collections::BTreeMap;
use std::io::{Cursor, Read};

use board_file::{TemplateError, asset_id, decode, encode};
use board_io::template_file;
use board_model::{AssetRef, Document, Page, PageId, Shape, ShapeId};

const NOW: &str = "2026-12-23T10:00:00Z";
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

/// A shape `id` of `kind` at `(x, y, w, h)`, read from JSON as a file holds it.
fn shape(id: &str, kind: &str, b: (f64, f64, f64, f64)) -> Shape {
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": kind, "x": b.0, "y": b.1, "w": b.2, "h": b.3,
    }))
    .expect("a shape")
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

/// The file of the folded pages `pages`, titled `title`, with the assets `assets` and the slide
/// sequence `slides`.
fn file(
    pages: Vec<Page>,
    title: &str,
    assets: &BTreeMap<String, Vec<u8>>,
    slides: &[&str],
) -> Vec<u8> {
    let mut doc = board_model::patch::unfold(Document {
        pages,
        next_id: 50,
        presentation: slides.iter().copied().map(ShapeId::new).collect(),
        assets: assets
            .iter()
            .map(|(id, bytes)| AssetRef {
                id: id.clone(),
                mime: "image/png".to_owned(),
                size: bytes.len() as u64,
            })
            .collect(),
        ..Document::default()
    });
    doc.meta.title = Some(title.to_owned());
    encode(&doc, assets, NOW, APP).expect("an encoded file")
}

fn entry_names(file: &[u8]) -> Vec<String> {
    let mut archive = zip::ZipArchive::new(Cursor::new(file)).expect("an archive");
    (0..archive.len())
        .map(|i| {
            let mut entry = archive.by_index(i).expect("an entry");
            let mut sink = Vec::new();
            entry.read_to_end(&mut sink).expect("the bytes");
            entry.name().expect("a name").to_string()
        })
        .collect()
}

mod a_board_file_made_from_a_template_holds_the_templates_page_alone {
    use super::*;

    /// A board file made from a template holds the template's page alone › A template with a
    /// frame gives a board file without it
    #[test]
    fn a_template_with_a_frame_gives_a_board_file_without_it() {
        let picture = png();
        let id = asset_id(&picture);
        let assets = BTreeMap::from([(id.clone(), picture)]);
        let mut intro = shape("frame-1", "frame", (0.0, 0.0, 640.0, 360.0));
        intro.name = Some("Intro".to_owned());
        let mut note = shape("postIt-2", "postIt", (40.0, 40.0, 120.0, 120.0));
        note.parent = Some(ShapeId::new("frame-1"));
        let base = shape("base-3", "baseStronglyAligned", (800.0, 0.0, 416.0, 400.0));
        let mut image = shape("image-4", "image", (900.0, 500.0, 40.0, 30.0));
        image.asset = Some(id.clone());
        let template = file(
            vec![page("page-teams", "Teams", vec![intro, note, base, image])],
            "Team start",
            &assets,
            &["frame-1"],
        );

        let made = template_file(&template, NOW, APP).expect("a board file");

        let opened = decode(&made).expect("a readable file");
        let doc = board_model::patch::fold(opened.document);
        assert_eq!(doc.pages.len(), 1);
        let teams = &doc.pages[0];
        assert_eq!(teams.name, "Teams");
        let placed: Vec<(&str, f64, f64)> = teams
            .shapes
            .iter()
            .map(|s| (s.kind.0.as_str(), s.x, s.y))
            .collect();
        assert_eq!(
            placed,
            vec![
                ("postIt", 40.0, 40.0),
                ("baseStronglyAligned", 800.0, 0.0),
                ("image", 900.0, 500.0),
            ]
        );
        assert!(teams.shapes.iter().all(|s| s.parent.is_none()));
        assert!(doc.presentation.is_empty(), "no slide sequence");
        assert_eq!(doc.meta.title, None, "an empty title");
        assert!(opened.assets.contains_key(&id));
        assert!(
            entry_names(&made)
                .iter()
                .any(|n| n.starts_with(&format!("assets/{id}")))
        );
    }

    /// A board file made from a template holds the template's page alone › A file of two pages
    /// makes no board file
    #[test]
    fn a_file_of_two_pages_makes_no_board_file() {
        let two = file(
            vec![
                page(
                    "page-a",
                    "A",
                    vec![shape("postIt-1", "postIt", (0.0, 0.0, 120.0, 120.0))],
                ),
                page("page-b", "B", Vec::new()),
            ],
            "Two",
            &BTreeMap::new(),
            &[],
        );

        assert_eq!(
            template_file(&two, NOW, APP),
            Err(TemplateError::NotOnePage)
        );
    }
}

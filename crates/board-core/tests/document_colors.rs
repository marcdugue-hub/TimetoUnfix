//! Change `document-colors`, core side: the colour setters that carry a slot of the document colours
//! (specs `shape-toolbar`, `text-style`, `shapes`, `connectors`), the Apply of the slots that
//! recolours every referencing element of every page in one step (specs `document-properties`,
//! `undo-redo`), and the references kept or dropped on paste and on open (specs `clipboard`,
//! `document-file`).

mod common;

use board_core::{Document, Editor, Input, Settings, Shape};
use board_model::{ColorRefs, DocumentColor};
use common::*;

fn slot(n: u8, hex: &str) -> DocumentColor {
    DocumentColor {
        slot: n,
        hex: hex.to_owned(),
        name: None,
    }
}

/// An editor on a document holding `shapes` and the document colours `colors`.
#[allow(clippy::needless_update)]
fn colored(shapes: Vec<Shape>, colors: Vec<DocumentColor>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        settings: Settings::default(),
        document_colors: colors,
        ..Document::default()
    });
    e
}

fn refs(e: &Editor, id: &str) -> ColorRefs {
    get(e, id).color_refs.unwrap_or_default()
}

fn turf() -> Shape {
    shape("T", "turfHouse", None, (100.0, 100.0, 400.0, 300.0))
}

/// Selects the only shape whose box holds the screen point.
fn select_at(e: &mut Editor, x: f64, y: f64, id: &str) {
    click(e, x, y);
    assert_eq!(sel(e), vec![id.to_owned()]);
}

// ------------------------------------------------------------------ the disc (shape-toolbar)

fn icon_fill(e: &mut Editor, fill: Option<&str>, slot: Option<u8>) {
    e.handle(Input::SetIconFill {
        fill: fill.map(str::to_owned),
        slot,
        t: 0.0,
    });
}

/// A document color picked for an element follows its slot › Choosing a document color colors the
/// disc.
#[test]
fn choosing_a_document_color_colors_the_disc() {
    let mut e = colored(vec![turf()], vec![slot(2, "#336699")]);
    select_at(&mut e, 300.0, 250.0, "T");
    let steps = e.undo_count();
    // The hex comes from the slot of the document, whatever the page sends beside it.
    icon_fill(&mut e, Some("#000000"), Some(2));
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "T").icon_fill, Some(2));
    assert_eq!(e.undo_count(), steps + 1);
    // An empty slot changes nothing and adds no step.
    icon_fill(&mut e, Some("#000000"), Some(5));
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
    assert_eq!(e.undo_count(), steps + 1);
}

/// A document color picked for an element follows its slot › Picking a palette color drops the
/// reference.
#[test]
fn picking_a_palette_color_drops_the_reference() {
    let mut e = colored(vec![turf()], vec![slot(2, "#336699")]);
    select_at(&mut e, 300.0, 250.0, "T");
    icon_fill(&mut e, None, Some(2));
    assert_eq!(refs(&e, "T").icon_fill, Some(2));
    icon_fill(&mut e, Some("#6c3faf"), None);
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#6c3faf"));
    assert_eq!(get(&e, "T").color_refs, None);
    // White, the default, drops it too.
    icon_fill(&mut e, None, Some(2));
    icon_fill(&mut e, None, None);
    assert_eq!(get(&e, "T").icon_fill, None);
    assert_eq!(get(&e, "T").color_refs, None);
}

/// A document color picked for an element follows its slot › Choosing the referenced slot again
/// adds no step.
#[test]
fn choosing_the_referenced_slot_again_adds_no_step() {
    let mut e = colored(vec![turf()], vec![slot(2, "#336699")]);
    select_at(&mut e, 300.0, 250.0, "T");
    icon_fill(&mut e, None, Some(2));
    assert_eq!(refs(&e, "T").icon_fill, Some(2));
    let steps = e.undo_count();
    icon_fill(&mut e, None, Some(2));
    assert_eq!(e.undo_count(), steps);
    undo(&mut e);
    assert_eq!(get(&e, "T").icon_fill, None);
    assert_eq!(get(&e, "T").color_refs, None);
}

/// A document color picked for an element follows its slot › A matching hex without a reference
/// presses no document swatch (choosing the slot then adds the reference, one step).
#[test]
fn a_matching_hex_without_a_reference_adds_the_reference() {
    let mut e = colored(vec![turf()], vec![slot(2, "#6c3faf")]);
    select_at(&mut e, 300.0, 250.0, "T");
    icon_fill(&mut e, Some("#6c3faf"), None);
    assert_eq!(get(&e, "T").color_refs, None);
    let steps = e.undo_count();
    icon_fill(&mut e, None, Some(2));
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#6c3faf"));
    assert_eq!(refs(&e, "T").icon_fill, Some(2));
    assert_eq!(e.undo_count(), steps + 1);
}

/// A document color picked for an element follows its slot › A document color that equals the
/// default is kept.
#[test]
fn a_document_color_that_equals_the_default_is_kept() {
    let mut e = colored(vec![turf()], vec![slot(1, "#ffffff")]);
    select_at(&mut e, 300.0, 250.0, "T");
    let steps = e.undo_count();
    icon_fill(&mut e, None, Some(1));
    assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#ffffff"));
    assert_eq!(refs(&e, "T").icon_fill, Some(1));
    assert_eq!(e.undo_count(), steps + 1);
}

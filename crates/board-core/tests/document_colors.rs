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

/// The shape open for editing, read from the delta of an input the core never acts on.
fn editing(e: &mut Editor) -> Option<String> {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .editing
    .map(|id| id.0)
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

// ------------------------------------------------------------------ the text color (text-style)

fn post_it() -> Shape {
    let mut s = shape("P", "postIt", None, (600.0, 100.0, 160.0, 160.0));
    s.text = Some("Plan".to_owned());
    s
}

fn text_color(e: &mut Editor, color: Option<&str>, slot: Option<u8>) {
    e.handle(Input::SetTextColor {
        color: color.map(str::to_owned),
        slot,
        t: 0.0,
    });
}

/// The text color can be a document color › Choosing a document color colors the text.
#[test]
fn choosing_a_document_color_colors_the_text() {
    let mut e = colored(vec![post_it()], vec![slot(2, "#336699")]);
    select_at(&mut e, 680.0, 180.0, "P");
    let steps = e.undo_count();
    text_color(&mut e, Some("#000000"), Some(2));
    assert_eq!(get(&e, "P").text_color.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "P").text_color, Some(2));
    assert_eq!(e.undo_count(), steps + 1);
}

/// The text color can be a document color › Choosing a document color for the text is one undo step.
#[test]
fn choosing_a_document_color_for_the_text_is_one_undo_step() {
    let mut e = colored(vec![post_it()], vec![slot(2, "#336699")]);
    select_at(&mut e, 680.0, 180.0, "P");
    text_color(&mut e, None, Some(2));
    undo(&mut e);
    assert_eq!(get(&e, "P").text_color, None);
    assert_eq!(get(&e, "P").color_refs, None);
    redo(&mut e);
    assert_eq!(get(&e, "P").text_color.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "P").text_color, Some(2));
}

/// The text color can be a document color › Automatic drops the reference of the text color.
#[test]
fn automatic_drops_the_reference_of_the_text_color() {
    let mut e = colored(vec![post_it()], vec![slot(2, "#336699")]);
    select_at(&mut e, 680.0, 180.0, "P");
    text_color(&mut e, None, Some(2));
    assert_eq!(refs(&e, "P").text_color, Some(2));
    text_color(&mut e, None, None);
    assert_eq!(get(&e, "P").text_color, None);
    assert_eq!(get(&e, "P").color_refs, None);
    // A palette swatch drops it too.
    text_color(&mut e, None, Some(2));
    text_color(&mut e, Some("#227901"), None);
    assert_eq!(get(&e, "P").text_color.as_deref(), Some("#227901"));
    assert_eq!(get(&e, "P").color_refs, None);
}

/// The text color can be a document color › A document color chosen while editing shows at once.
#[test]
fn a_document_color_chosen_while_editing_shows_at_once() {
    let mut e = colored(vec![post_it()], vec![slot(2, "#336699")]);
    select_at(&mut e, 680.0, 180.0, "P");
    e.handle(Input::EditSelection { t: 0.0 });
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
    text_color(&mut e, None, Some(2));
    assert_eq!(get(&e, "P").text_color.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "P").text_color, Some(2));
    assert_eq!(editing(&mut e).as_deref(), Some("P"));
}

// ------------------------------------------------------------------ the stroke and the fill (shapes)

fn rectangle() -> Shape {
    shape("R", "shapeRect", None, (100.0, 100.0, 160.0, 100.0))
}

fn oval() -> Shape {
    shape("O", "shapeOval", None, (400.0, 100.0, 160.0, 100.0))
}

fn shape_style(e: &mut Editor, change: board_core::StyleChange, slot: Option<u8>) {
    e.handle(Input::SetShapeStyle {
        change,
        slot,
        preview: false,
        t: 0.0,
    });
}

fn stroke(hex: Option<&str>) -> board_core::StyleChange {
    board_core::StyleChange::Stroke(hex.map(str::to_owned))
}

fn fill(hex: Option<&str>) -> board_core::StyleChange {
    board_core::StyleChange::Fill(hex.map(str::to_owned))
}

/// The stroke and the fill of a free shape can be document colors › Choosing a document color for
/// the stroke colors the outline.
#[test]
fn choosing_a_document_color_for_the_stroke_colors_the_outline() {
    let mut fill_first = rectangle();
    fill_first.fill = Some("#d6edfe".to_owned());
    let mut e = colored(vec![fill_first, oval()], vec![slot(2, "#336699")]);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 480.0, 150.0);
    assert_eq!(sel(&e), vec!["R", "O"]);
    let steps = e.undo_count();
    shape_style(&mut e, stroke(Some("#000000")), Some(2));
    for id in ["R", "O"] {
        assert_eq!(get(&e, id).stroke.as_deref(), Some("#336699"), "{id}");
        assert_eq!(refs(&e, id).stroke, Some(2), "{id}");
    }
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(sel(&e), vec!["R", "O"]);
    // The fill and its (absent) reference are untouched by the stroke choice.
    assert_eq!(get(&e, "R").fill.as_deref(), Some("#d6edfe"));
    assert_eq!(refs(&e, "R").fill, None);
}

/// The stroke and the fill of a free shape can be document colors › Choosing a document color for
/// the fill fills the shape.
#[test]
fn choosing_a_document_color_for_the_fill_fills_the_shape() {
    let mut hollow = rectangle();
    hollow.no_fill = Some(true);
    let mut e = colored(vec![hollow], vec![slot(2, "#336699")]);
    click(&mut e, 100.0, 150.0);
    assert_eq!(sel(&e), vec!["R"]);
    let steps = e.undo_count();
    shape_style(&mut e, fill(Some("#000000")), Some(2));
    assert_eq!(get(&e, "R").fill.as_deref(), Some("#336699"));
    assert_eq!(get(&e, "R").no_fill, None);
    assert_eq!(refs(&e, "R").fill, Some(2));
    assert_eq!(e.undo_count(), steps + 1);
}

/// The stroke and the fill of a free shape can be document colors › Choosing a document color for
/// the fill is one undo step.
#[test]
fn choosing_a_document_color_for_the_fill_is_one_undo_step() {
    let mut e = colored(vec![rectangle()], vec![slot(2, "#336699")]);
    click(&mut e, 180.0, 150.0);
    shape_style(&mut e, fill(None), Some(2));
    assert_eq!(refs(&e, "R").fill, Some(2));
    undo(&mut e);
    assert_eq!(get(&e, "R").fill, None);
    assert_eq!(get(&e, "R").color_refs, None);
    redo(&mut e);
    assert_eq!(get(&e, "R").fill.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "R").fill, Some(2));
}

/// The stroke and the fill of a free shape can be document colors › Black drops the reference of
/// the stroke.
#[test]
fn black_drops_the_reference_of_the_stroke() {
    let mut e = colored(vec![rectangle()], vec![slot(2, "#336699")]);
    click(&mut e, 180.0, 150.0);
    shape_style(&mut e, stroke(None), Some(2));
    assert_eq!(refs(&e, "R").stroke, Some(2));
    shape_style(&mut e, stroke(Some("#000000")), None);
    assert_eq!(get(&e, "R").stroke, None);
    assert_eq!(get(&e, "R").color_refs, None);
    // A document color equal to the default of the stroke is kept with its reference.
    let mut e = colored(vec![rectangle()], vec![slot(1, "#000000")]);
    click(&mut e, 180.0, 150.0);
    shape_style(&mut e, stroke(None), Some(1));
    assert_eq!(get(&e, "R").stroke.as_deref(), Some("#000000"));
    assert_eq!(refs(&e, "R").stroke, Some(1));
}

/// The stroke and the fill of a free shape can be document colors › No fill keeps the reference of
/// the fill.
#[test]
fn no_fill_keeps_the_reference_of_the_fill() {
    let mut e = colored(vec![rectangle()], vec![slot(2, "#336699")]);
    click(&mut e, 180.0, 150.0);
    shape_style(&mut e, fill(None), Some(2));
    shape_style(&mut e, board_core::StyleChange::NoFill(true), None);
    assert_eq!(get(&e, "R").no_fill, Some(true));
    assert_eq!(get(&e, "R").fill.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "R").fill, Some(2));
    shape_style(&mut e, board_core::StyleChange::NoFill(false), None);
    assert_eq!(refs(&e, "R").fill, Some(2));
}

/// A document color picked for an element follows its slot (choosing any other value for the same
/// field, a color of a Post-it, removes the reference of that field).
#[test]
fn a_post_it_color_drops_the_reference_of_the_fill() {
    let mut note = post_it();
    note.fill = Some("#336699".to_owned());
    note.text_color = Some("#336699".to_owned());
    note.color_refs = Some(ColorRefs {
        fill: Some(2),
        text_color: Some(2),
        ..ColorRefs::default()
    });
    let mut e = colored(vec![note], vec![slot(2, "#336699")]);
    select_at(&mut e, 680.0, 180.0, "P");
    e.handle(Input::SetFill {
        fill: Some("#ffd1dc".to_owned()),
        t: 0.0,
    });
    assert_eq!(get(&e, "P").fill.as_deref(), Some("#ffd1dc"));
    assert_eq!(refs(&e, "P").fill, None);
    // The reference of the other field is kept.
    assert_eq!(refs(&e, "P").text_color, Some(2));
}

// ------------------------------------------------------------------ the line color (connectors)

fn line(id: &str, y: f64, stroke: Option<&str>) -> Shape {
    let mut c = elbow(id, at(100.0, y), at(400.0, y));
    c.stroke = stroke.map(str::to_owned);
    c
}

fn connector_style(e: &mut Editor, change: board_core::ConnectorStyleChange, slot: Option<u8>) {
    e.handle(Input::SetConnectorStyle {
        change,
        slot,
        t: 0.0,
    });
}

fn line_stroke(hex: Option<&str>) -> board_core::ConnectorStyleChange {
    board_core::ConnectorStyleChange::Stroke(hex.map(str::to_owned))
}

/// The line color of a connector can be a document color › Choosing a document color colors the
/// line and its heads.
#[test]
fn choosing_a_document_color_colors_the_line_and_its_heads() {
    let mut e = colored(vec![line("L", 100.0, None)], vec![slot(2, "#336699")]);
    select_at(&mut e, 250.0, 100.0, "L");
    let steps = e.undo_count();
    connector_style(&mut e, line_stroke(Some("#000000")), Some(2));
    assert_eq!(get(&e, "L").stroke.as_deref(), Some("#336699"));
    assert_eq!(refs(&e, "L").stroke, Some(2));
    assert_eq!(e.undo_count(), steps + 1);
}

/// The line color of a connector can be a document color › Choosing a document color for a line is
/// one undo step.
#[test]
fn choosing_a_document_color_for_a_line_is_one_undo_step() {
    let mut e = colored(
        vec![
            line("A", 100.0, Some("#bf3a39")),
            line("B", 300.0, Some("#0470a5")),
        ],
        vec![slot(2, "#336699")],
    );
    click(&mut e, 250.0, 100.0);
    shift_click(&mut e, 250.0, 300.0);
    assert_eq!(sel(&e), vec!["A", "B"]);
    let steps = e.undo_count();
    connector_style(&mut e, line_stroke(None), Some(2));
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(get(&e, "A").stroke.as_deref(), Some("#bf3a39"));
    assert_eq!(get(&e, "B").stroke.as_deref(), Some("#0470a5"));
    assert!(get(&e, "A").color_refs.is_none() && get(&e, "B").color_refs.is_none());
    redo(&mut e);
    for id in ["A", "B"] {
        assert_eq!(get(&e, id).stroke.as_deref(), Some("#336699"), "{id}");
        assert_eq!(refs(&e, id).stroke, Some(2), "{id}");
    }
}

/// The line color of a connector can be a document color › A palette line color drops the
/// reference.
#[test]
fn a_palette_line_color_drops_the_reference() {
    let mut e = colored(vec![line("L", 100.0, None)], vec![slot(2, "#336699")]);
    select_at(&mut e, 250.0, 100.0, "L");
    connector_style(&mut e, line_stroke(None), Some(2));
    assert_eq!(refs(&e, "L").stroke, Some(2));
    connector_style(&mut e, line_stroke(Some("#227901")), None);
    assert_eq!(get(&e, "L").stroke.as_deref(), Some("#227901"));
    assert_eq!(get(&e, "L").color_refs, None);
}

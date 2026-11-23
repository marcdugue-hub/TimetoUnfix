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

// ------------------------------------------------------------------ applying the slots
// (document-properties, undo-redo)

mod apply {
    use super::*;

    fn named(n: u8, hex: &str, name: &str) -> DocumentColor {
        DocumentColor {
            name: Some(name.to_owned()),
            ..slot(n, hex)
        }
    }

    fn with_ref(mut s: Shape, field: &str, hex: &str, n: u8) -> Shape {
        let mut r = s.color_refs.unwrap_or_default();
        match field {
            "text" => {
                s.text_color = Some(hex.to_owned());
                r.text_color = Some(n);
            }
            "icon" => {
                s.icon_fill = Some(hex.to_owned());
                r.icon_fill = Some(n);
            }
            "stroke" => {
                s.stroke = Some(hex.to_owned());
                r.stroke = Some(n);
            }
            _ => {
                s.fill = Some(hex.to_owned());
                r.fill = Some(n);
            }
        }
        s.color_refs = Some(r);
        s
    }

    /// Two pages: the first (current) holds a Post-it whose text and a rectangle whose stroke
    /// reference slot 2, the second a connector whose line references slot 2; slot 2 is `#336699`.
    #[allow(clippy::needless_update)]
    fn two_pages() -> Editor {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![
                with_ref(post_it(), "text", "#336699", 2),
                with_ref(rectangle(), "stroke", "#336699", 2),
            ],
            pages: vec![
                page("page-0", "Page 1", Vec::new()),
                page(
                    "page-1",
                    "Page 2",
                    vec![with_ref(line("L", 100.0, None), "stroke", "#336699", 2)],
                ),
            ],
            next_id: 10,
            settings: Settings::default(),
            document_colors: vec![slot(2, "#336699")],
            ..Document::default()
        });
        e
    }

    fn set_colors(e: &mut Editor, colors: Vec<DocumentColor>) {
        e.handle(Input::SetDocumentColors { colors, t: 0.0 });
    }

    /// A shape of any page, current or parked.
    fn anywhere(e: &Editor, id: &str) -> Shape {
        e.document()
            .all_shapes()
            .find(|s| s.id.0 == id)
            .cloned()
            .unwrap_or_else(|| panic!("no shape {id}"))
    }

    /// Applying the document colors is one undo step that recolors the elements › Changing a slot
    /// recolors every referencing element on every page.
    #[test]
    fn changing_a_slot_recolors_every_referencing_element_on_every_page() {
        let mut e = two_pages();
        let steps = e.undo_count();
        set_colors(&mut e, vec![slot(2, "#aa3300")]);
        assert_eq!(e.document().document_colors, vec![slot(2, "#aa3300")]);
        assert_eq!(anywhere(&e, "P").text_color.as_deref(), Some("#aa3300"));
        assert_eq!(anywhere(&e, "R").stroke.as_deref(), Some("#aa3300"));
        assert_eq!(anywhere(&e, "L").stroke.as_deref(), Some("#aa3300"));
        assert_eq!(anywhere(&e, "P").color_refs.unwrap().text_color, Some(2));
        assert_eq!(anywhere(&e, "L").color_refs.unwrap().stroke, Some(2));
        assert_eq!(e.undo_count(), steps + 1);
        assert_eq!(current(&e), "page-0");
    }

    /// Applying the document colors is one undo step that recolors the elements › One undo gives back
    /// the slot and the elements.
    #[test]
    fn one_undo_gives_back_the_slot_and_the_elements() {
        let mut e = two_pages();
        set_colors(&mut e, vec![slot(2, "#aa3300")]);
        undo(&mut e);
        assert_eq!(e.document().document_colors, vec![slot(2, "#336699")]);
        for id in ["P", "R", "L"] {
            let s = anywhere(&e, id);
            let hex = s.text_color.or(s.stroke);
            assert_eq!(hex.as_deref(), Some("#336699"), "{id}");
        }
        assert_eq!(current(&e), "page-0");
        redo(&mut e);
        assert_eq!(e.document().document_colors, vec![slot(2, "#aa3300")]);
        assert_eq!(anywhere(&e, "L").stroke.as_deref(), Some("#aa3300"));
        assert_eq!(anywhere(&e, "P").text_color.as_deref(), Some("#aa3300"));
        assert_eq!(current(&e), "page-0");
    }

    /// Applying the document colors is one undo step that recolors the elements › An element with
    /// the same hex but no reference is left alone.
    #[test]
    fn an_element_with_the_same_hex_but_no_reference_is_left_alone() {
        let mut plain = rectangle();
        plain.stroke = Some("#336699".to_owned());
        let mut e = colored(vec![plain], vec![slot(2, "#336699")]);
        set_colors(&mut e, vec![slot(2, "#aa3300")]);
        assert_eq!(get(&e, "R").stroke.as_deref(), Some("#336699"));
        assert_eq!(e.document().document_colors, vec![slot(2, "#aa3300")]);
    }

    /// Applying the document colors is one undo step that recolors the elements › Clearing a slot
    /// keeps the colors and drops the references.
    #[test]
    fn clearing_a_slot_keeps_the_colors_and_drops_the_references() {
        let mut e = colored(
            vec![with_ref(turf(), "icon", "#336699", 2)],
            vec![slot(2, "#336699")],
        );
        set_colors(&mut e, Vec::new());
        assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
        assert_eq!(get(&e, "T").color_refs, None);
        assert!(e.document().document_colors.is_empty());
        set_colors(&mut e, vec![slot(2, "#aa3300")]);
        assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#336699"));
    }

    /// Applying the document colors is one undo step that recolors the elements › Renaming a slot
    /// changes no element.
    #[test]
    fn renaming_a_slot_changes_no_element() {
        let mut e = colored(
            vec![with_ref(post_it(), "text", "#336699", 2)],
            vec![named(2, "#336699", "Sky")],
        );
        let before = get(&e, "P").clone();
        let steps = e.undo_count();
        set_colors(&mut e, vec![named(2, "#336699", "Ocean")]);
        assert_eq!(e.undo_count(), steps + 1);
        assert_eq!(*get(&e, "P"), before);
        undo(&mut e);
        assert_eq!(
            e.document().document_colors,
            vec![named(2, "#336699", "Sky")]
        );
    }

    /// Applying the document colors is one undo step that recolors the elements › Apply with
    /// unchanged colors adds no step.
    #[test]
    fn apply_with_unchanged_colors_adds_no_step() {
        let mut e = colored(vec![post_it()], vec![named(2, "#336699", "Sky")]);
        select_at(&mut e, 680.0, 180.0, "P");
        text_color(&mut e, Some("#227901"), None);
        undo(&mut e);
        assert_eq!(e.redo_count(), 1);
        let steps = e.undo_count();
        set_colors(&mut e, vec![named(2, "#336699", "Sky")]);
        assert_eq!(e.undo_count(), steps);
        assert_eq!(e.redo_count(), 1);
    }

    /// An invalid hex code is refused › An invalid hex is not applied (an entry of slot 9 or of the
    /// hex `blue` sent by a log is never written).
    #[test]
    fn an_invalid_entry_is_never_written() {
        let mut e = colored(vec![post_it()], vec![slot(1, "#336699")]);
        let steps = e.undo_count();
        set_colors(
            &mut e,
            vec![slot(1, "#336699"), slot(9, "#112233"), slot(3, "blue")],
        );
        assert_eq!(e.document().document_colors, vec![slot(1, "#336699")]);
        assert_eq!(e.undo_count(), steps);
    }

    /// Choosing and changing document colors are undo steps › Undo of an Apply does not switch page.
    #[test]
    fn undo_of_an_apply_does_not_switch_page() {
        let mut e = two_pages();
        switch(&mut e, "page-1");
        set_colors(&mut e, vec![slot(2, "#aa3300")]);
        assert_eq!(anywhere(&e, "R").stroke.as_deref(), Some("#aa3300"));
        undo(&mut e);
        assert_eq!(current(&e), "page-1");
        assert_eq!(anywhere(&e, "R").stroke.as_deref(), Some("#336699"));
        assert_eq!(anywhere(&e, "L").stroke.as_deref(), Some("#336699"));
        redo(&mut e);
        assert_eq!(current(&e), "page-1");
        assert_eq!(anywhere(&e, "R").stroke.as_deref(), Some("#aa3300"));
    }

    /// Applying the document colors is one undo step that recolors the elements › Applying document
    /// colors marks the document.
    #[test]
    fn applying_document_colors_marks_the_document() {
        let mut e = colored(vec![post_it()], Vec::new());
        assert!(!e.modified());
        set_colors(&mut e, vec![slot(1, "#336699")]);
        assert!(e.modified());
        undo(&mut e);
        assert!(!e.modified());
        assert!(e.document().document_colors.is_empty());
    }
}

// ------------------------------------------------------------------ copy and paste (clipboard)

mod paste {
    use super::*;
    use board_core::Fragment;

    fn copy(e: &Editor) -> Fragment {
        e.copy_fragment().expect("a copy")
    }

    fn paste_at(e: &mut Editor, fragment: &Fragment, x: f64, y: f64) {
        e.handle(Input::Paste {
            fragment: fragment.clone(),
            x,
            y,
            t: 0.0,
        });
    }

    /// The shape added last, by paste or duplicate: the one selected after it.
    fn pasted(e: &Editor) -> Shape {
        let id = sel(e).pop().expect("a selected copy");
        get(e, &id).clone()
    }

    fn referenced_post_it(hex: &str) -> Shape {
        let mut note = post_it();
        note.text_color = Some(hex.to_owned());
        note.color_refs = Some(ColorRefs {
            text_color: Some(2),
            ..ColorRefs::default()
        });
        note
    }

    /// A copy keeps the document color references it can › The copy holds the references.
    #[test]
    fn the_copy_holds_the_references() {
        let mut e = colored(
            vec![referenced_post_it("#336699")],
            vec![slot(2, "#336699")],
        );
        select_at(&mut e, 680.0, 180.0, "P");
        let text = serde_json::to_string(&copy(&e)).unwrap();
        assert!(text.contains(r##""textColor":"#336699""##), "{text}");
        assert!(text.contains(r#""colorRefs":{"textColor":2}"#), "{text}");
        assert!(!text.contains("documentColors"), "{text}");
    }

    /// A copy keeps the document color references it can › Paste within the document keeps the
    /// reference.
    #[test]
    fn paste_within_the_document_keeps_the_reference() {
        let mut stroked = rectangle();
        stroked.stroke = Some("#336699".to_owned());
        stroked.color_refs = Some(ColorRefs {
            stroke: Some(2),
            ..ColorRefs::default()
        });
        let mut e = colored(vec![stroked], vec![slot(2, "#336699")]);
        click(&mut e, 180.0, 150.0);
        let fragment = copy(&e);
        paste_at(&mut e, &fragment, 700.0, 500.0);
        let copy = pasted(&e);
        assert_ne!(copy.id.0, "R");
        assert_eq!(copy.color_refs.and_then(|r| r.stroke), Some(2));
    }

    /// A copy keeps the document color references it can › Duplicate keeps the reference.
    #[test]
    fn duplicate_keeps_the_reference() {
        let mut disc = turf();
        disc.icon_fill = Some("#336699".to_owned());
        disc.color_refs = Some(ColorRefs {
            icon_fill: Some(2),
            ..ColorRefs::default()
        });
        let mut e = colored(vec![disc], vec![slot(2, "#336699")]);
        select_at(&mut e, 300.0, 250.0, "T");
        key(&mut e, "d", accel());
        let copy = pasted(&e);
        assert_ne!(copy.id.0, "T");
        assert_eq!(copy.icon_fill.as_deref(), Some("#336699"));
        assert_eq!(copy.color_refs.and_then(|r| r.icon_fill), Some(2));
    }

    /// A copy keeps the document color references it can › Paste into a document whose slot differs
    /// drops the reference.
    #[test]
    fn paste_into_a_document_whose_slot_differs_drops_the_reference() {
        let mut first = colored(
            vec![referenced_post_it("#336699")],
            vec![slot(2, "#336699")],
        );
        select_at(&mut first, 680.0, 180.0, "P");
        let fragment = copy(&first);
        let mut second = colored(Vec::new(), vec![slot(2, "#aa3300")]);
        paste_at(&mut second, &fragment, 300.0, 300.0);
        let copy = pasted(&second);
        assert_eq!(copy.text_color.as_deref(), Some("#336699"));
        assert_eq!(copy.color_refs, None);
        // A reference to an empty slot is dropped too.
        let mut third = colored(Vec::new(), Vec::new());
        paste_at(&mut third, &fragment, 300.0, 300.0);
        assert_eq!(pasted(&third).color_refs, None);
    }

    /// A copy keeps the document color references it can › Paste into a document with the same slot
    /// keeps the reference.
    #[test]
    fn paste_into_a_document_with_the_same_slot_keeps_the_reference() {
        let mut first = colored(
            vec![referenced_post_it("#336699")],
            vec![slot(2, "#336699")],
        );
        select_at(&mut first, 680.0, 180.0, "P");
        let fragment = copy(&first);
        let mut second = colored(Vec::new(), vec![slot(2, "#336699")]);
        paste_at(&mut second, &fragment, 300.0, 300.0);
        let copy = pasted(&second);
        assert_eq!(copy.text_color.as_deref(), Some("#336699"));
        assert_eq!(copy.color_refs.and_then(|r| r.text_color), Some(2));
    }
}

// ------------------------------------------------------------------ open (document-file)

mod open {
    use super::*;
    use std::collections::BTreeMap;

    fn opened(doc: Document) -> Editor {
        let mut e = Editor::new();
        e.open(doc, BTreeMap::new());
        e
    }

    fn read(json: &str) -> Document {
        serde_json::from_str(json).expect("the document reads")
    }

    /// The document colors and their references travel in the file › A reference that does not
    /// match its slot is dropped on open.
    #[test]
    fn a_reference_that_does_not_match_its_slot_is_dropped_on_open() {
        let doc = read(
            r##"{"shapes":[
                {"id":"P","kind":"postIt","x":600,"y":100,"w":160,"h":160,
                 "textColor":"#aa3300","colorRefs":{"textColor":2}},
                {"id":"R","kind":"shapeRect","x":100,"y":100,"w":160,"h":100,
                 "stroke":"#336699","colorRefs":{"stroke":5}},
                {"id":"O","kind":"shapeOval","x":400,"y":100,"w":160,"h":100,
                 "colorRefs":{"fill":2}},
                {"id":"K","kind":"shapeRect","x":100,"y":400,"w":160,"h":100,
                 "stroke":"#336699","fill":"#336699","colorRefs":{"stroke":2,"fill":5}}
            ],"documentColors":[{"slot":2,"hex":"#336699"}]}"##,
        );
        let e = opened(doc);
        assert_eq!(get(&e, "P").text_color.as_deref(), Some("#aa3300"));
        assert_eq!(get(&e, "P").color_refs, None);
        assert_eq!(get(&e, "R").stroke.as_deref(), Some("#336699"));
        assert_eq!(get(&e, "R").color_refs, None);
        assert_eq!(get(&e, "O").color_refs, None);
        // A matching reference is kept beside one that is dropped.
        assert_eq!(
            get(&e, "K").color_refs,
            Some(ColorRefs {
                stroke: Some(2),
                ..ColorRefs::default()
            })
        );
        assert_eq!(get(&e, "K").fill.as_deref(), Some("#336699"));
        assert_eq!(e.undo_count(), 0);
        assert!(!e.modified());
    }

    /// The document colors and their references travel in the file › A reference that does not
    /// match its slot is dropped on open (on a parked page too).
    #[test]
    fn a_reference_on_a_parked_page_is_checked_on_open() {
        let mut stale = post_it();
        stale.text_color = Some("#aa3300".to_owned());
        stale.color_refs = Some(ColorRefs {
            text_color: Some(2),
            ..ColorRefs::default()
        });
        let doc = Document {
            pages: vec![
                page("page-0", "Page 1", Vec::new()),
                page("page-1", "Page 2", vec![stale]),
            ],
            document_colors: vec![slot(2, "#336699")],
            ..Document::default()
        };
        let e = opened(doc);
        let parked = e.document().all_shapes().find(|s| s.id.0 == "P").unwrap();
        assert_eq!(parked.color_refs, None);
        assert_eq!(parked.text_color.as_deref(), Some("#aa3300"));
    }

    /// A document color picked for an element follows its slot › A document color that equals the
    /// default is kept (open keeps a white disc that references a white slot).
    #[test]
    fn a_white_disc_that_references_a_slot_is_kept() {
        let doc = read(
            r##"{"shapes":[{"id":"T","kind":"turfHouse","x":100,"y":100,"w":400,"h":300,
                "iconFill":"#ffffff","colorRefs":{"iconFill":1}}],
                "documentColors":[{"slot":1,"hex":"#ffffff"}]}"##,
        );
        let e = opened(doc);
        assert_eq!(get(&e, "T").icon_fill.as_deref(), Some("#ffffff"));
        assert_eq!(refs(&e, "T").icon_fill, Some(1));
        assert!(!e.modified());
    }

    /// The disc color of a shape travels in the file › A white read from a file is the default
    /// (guard of the existing rule beside the references, design D9).
    #[test]
    fn a_white_disc_without_reference_reads_as_the_default() {
        let doc = read(
            r##"{"shapes":[{"id":"T","kind":"turfHouse","x":100,"y":100,"w":400,"h":300,
                "iconFill":"#ffffff"}],"documentColors":[{"slot":1,"hex":"#ffffff"}]}"##,
        );
        let e = opened(doc);
        assert_eq!(get(&e, "T").icon_fill, None);
        assert_eq!(get(&e, "T").color_refs, None);
    }
}

/// A copy keeps the document color references it can (a white disc that references a white slot
/// keeps its white and its reference when pasted into a document whose slot is white: the reader
/// of the clipboard reads a stored white as the default, design D9).
#[test]
fn paste_keeps_a_referenced_white_disc() {
    let fragment: board_core::Fragment = serde_json::from_str(
        r##"{"shapes":[{"id":"c0","kind":"turfHouse","x":0,"y":0,"w":400,"h":300,
            "iconFill":"#ffffff","colorRefs":{"iconFill":1}}]}"##,
    )
    .unwrap();
    let mut e = colored(Vec::new(), vec![slot(1, "#ffffff")]);
    e.handle(Input::Paste {
        fragment,
        x: 400.0,
        y: 300.0,
        t: 0.0,
    });
    let id = sel(&e).pop().expect("the pasted Turf");
    assert_eq!(get(&e, &id).icon_fill.as_deref(), Some("#ffffff"));
    assert_eq!(refs(&e, &id).icon_fill, Some(1));
}

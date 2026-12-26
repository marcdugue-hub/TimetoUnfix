//! Change `palette-drag-drop` (design D2 and D3), the core: a palette tile dragged over the board
//! and dropped on it, through `Editor::handle` only. The drop is placed like a click placement plus
//! the alignment guides, the ghost previews it, a drag that does not end on the board records
//! nothing, and one drop is one undo step.

mod common;

use board_core::{Delta, Editor, Input};
use board_model::{HiddenTools, ToolFamily};
use common::*;

/// The pointer of a tile of `kind` dragged over the board at the screen point `(x, y)`.
fn palette_drag(e: &mut Editor, kind: &str, x: f64, y: f64) -> Delta {
    e.handle(Input::PaletteDrag {
        kind: kind.to_owned(),
        x,
        y,
        mods: mods(),
        t: 0.0,
    })
}

/// The release of a tile of `kind` over the board at the screen point `(x, y)`.
fn palette_drop(e: &mut Editor, kind: &str, x: f64, y: f64) -> Delta {
    e.handle(Input::PaletteDrop {
        kind: kind.to_owned(),
        x,
        y,
        mods: mods(),
        t: 0.0,
    })
}

/// The kinds of the shapes of the document, in paint order.
fn kinds(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .map(|s| s.kind.as_str().to_owned())
        .collect()
}

mod a_palette_tile_can_be_dragged_onto_the_board {
    use super::*;

    /// A palette tile can be dragged onto the board › A tile dropped on the board creates its
    /// element
    #[test]
    fn a_tile_dropped_on_the_board_creates_its_element() {
        let mut e = editor(vec![]);
        palette_drag(&mut e, "crewBar", 690.0, 590.0);
        palette_drop(&mut e, "crewBar", 700.0, 600.0);
        assert_eq!(e.document().shapes.len(), 1);
        let created = e.document().shapes[0].clone();
        assert_eq!(created.kind.as_str(), "crewBar");
        assert_eq!((created.w, created.h), (452.0, 44.0));
        assert_eq!(center(&e, &created.id.0), e.to_doc(700.0, 600.0));
        assert_eq!(sel(&e), [created.id.0.clone()]);
        assert_eq!(tool(&mut e), None);
    }

    /// A palette tile can be dragged onto the board › A drag keeps the armed tool
    #[test]
    fn a_drag_keeps_the_armed_tool() {
        let mut e = editor(vec![]);
        arm(&mut e, "postIt");
        palette_drag(&mut e, "crewBar", 690.0, 590.0);
        palette_drop(&mut e, "crewBar", 700.0, 600.0);
        assert_eq!(e.document().shapes.len(), 1);
        assert_eq!(kinds(&e), ["crewBar"]);
        assert_eq!(tool(&mut e).as_deref(), Some("postIt"));
    }

    /// A palette tile can be dragged onto the board › A drag from the armed tile keeps it armed
    #[test]
    fn a_drag_from_the_armed_tile_keeps_it_armed() {
        let mut e = editor(vec![]);
        arm(&mut e, "crewBar");
        palette_drag(&mut e, "crewBar", 690.0, 590.0);
        palette_drop(&mut e, "crewBar", 700.0, 600.0);
        assert_eq!(e.document().shapes.len(), 1);
        assert_eq!(kinds(&e), ["crewBar"]);
        assert_eq!(tool(&mut e).as_deref(), Some("crewBar"));
    }

    /// A palette tile can be dragged onto the board › A tile dropped on the board creates its
    /// element — a kind the page does not offer is refused
    #[test]
    fn a_tile_dropped_on_the_board_creates_its_element_a_kind_the_page_does_not_offer_is_refused() {
        let mut e = editor(vec![]);
        let mut doc = e.document().clone();
        doc.pages[0].hidden_tools = HiddenTools::new([ToolFamily::Unfix], []);
        e.seed(doc);
        palette_drop(&mut e, "crewBar", 700.0, 600.0);
        assert_eq!(e.document().shapes.len(), 0);
        assert_eq!(e.undo_count(), 0);
    }
}

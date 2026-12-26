//! Change `palette-drag-drop` (design D2 and D3), the core: a palette tile dragged over the board
//! and dropped on it, through `Editor::handle` only. The drop is placed like a click placement plus
//! the alignment guides, the ghost previews it, a drag that does not end on the board records
//! nothing, and one drop is one undo step.

mod common;

use board_core::{Camera, Delta, Editor, Input};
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

/// The drag left the board, was cancelled or released elsewhere.
fn palette_end(e: &mut Editor) -> Delta {
    e.handle(Input::PaletteDragEnd { t: 0.0 })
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
        assert_eq!(sel(&e), std::slice::from_ref(&created.id.0));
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

mod a_dropped_element_is_placed_like_a_click_placement {
    use super::*;

    /// The shape the last drop created: the one shape of the document that is not seeded.
    fn created(e: &Editor, seeded: &[&str]) -> board_core::Shape {
        let mut new = e
            .document()
            .shapes
            .iter()
            .filter(|s| !seeded.contains(&s.id.0.as_str()));
        let shape = new.next().expect("a created shape").clone();
        assert!(new.next().is_none(), "one shape created");
        shape
    }

    /// A dropped element is placed like a click placement › A drop is exact when the camera is
    /// moved and zoomed
    #[test]
    fn a_drop_is_exact_when_the_camera_is_moved_and_zoomed() {
        let mut e = editor(vec![]);
        e.set_camera(Camera {
            x: 30.0,
            y: 50.0,
            zoom: 1.5,
        });
        palette_drop(&mut e, "crewBar", 210.0, 330.0);
        let bar = created(&e, &[]);
        assert_eq!((bar.w, bar.h), (452.0, 44.0));
        let (cx, cy) = center(&e, &bar.id.0);
        assert!(
            (cx - 170.0).abs() < 1e-9 && (cy - 270.0).abs() < 1e-9,
            "{cx} {cy}"
        );
    }

    /// A dropped element is placed like a click placement › A dropped Crew lands on the grid with
    /// the magnet on
    #[test]
    fn a_dropped_crew_lands_on_the_grid_with_the_magnet_on() {
        let mut e = editor(vec![]);
        guides_off(&mut e);
        e.handle(Input::SetSnap {
            enabled: true,
            t: 0.0,
        });
        // The default box centred on (700, 600) starts at (474, 578), between two dots.
        palette_drop(&mut e, "crewBar", 700.0, 600.0);
        let bar = created(&e, &[]);
        assert_eq!((bar.x, bar.y), (480.0, 580.0));
    }

    /// A Base at (100, 100), 300 by 300, the guides off.
    fn one_base() -> Editor {
        let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
        guides_off(&mut e);
        e
    }

    /// A dropped element is placed like a click placement › A Crew dropped on a Base becomes its
    /// member
    #[test]
    fn a_crew_dropped_on_a_base_becomes_its_member() {
        let mut e = one_base();
        palette_drop(&mut e, "crewBar", 250.0, 250.0);
        let bar = created(&e, &["A"]);
        assert_eq!(bar.parent.as_ref().map(|p| p.0.as_str()), Some("A"));
    }

    /// A dropped element is placed like a click placement › An avatar dropped on a Crew takes it
    /// for parent
    #[test]
    fn an_avatar_dropped_on_a_crew_takes_it_for_parent() {
        let mut e = editor(vec![shape(
            "C",
            "crewBar",
            None,
            (100.0, 100.0, 452.0, 44.0),
        )]);
        guides_off(&mut e);
        palette_drop(&mut e, "avatar", 300.0, 122.0);
        let avatar = created(&e, &["C"]);
        assert_eq!(avatar.parent.as_ref().map(|p| p.0.as_str()), Some("C"));
        assert_eq!(
            ids(&e),
            ["C".to_owned(), avatar.id.0.clone()],
            "drawn in front of the bar"
        );
    }

    /// A dropped element is placed like a click placement › A dropped Base keeps clear of another
    /// Base
    #[test]
    fn a_dropped_base_keeps_clear_of_another_base() {
        let mut dropped = one_base();
        palette_drop(&mut dropped, "base", 300.0, 250.0);
        let base = created(&dropped, &["A"]);
        let mut clicked = one_base();
        arm(&mut clicked, "base");
        click(&mut clicked, 300.0, 250.0);
        let reference = created(&clicked, &["A"]);
        assert_eq!(
            (base.x, base.y, base.w, base.h),
            (reference.x, reference.y, reference.w, reference.h)
        );
        assert_ne!(
            center(&dropped, &base.id.0),
            (300.0, 250.0),
            "the placement moved the new Base off the first one"
        );
    }

    /// A dropped element is placed like a click placement › A Post-it dropped on a container has
    /// no parent
    #[test]
    fn a_post_it_dropped_on_a_container_has_no_parent() {
        let mut e = one_base();
        palette_drop(&mut e, "postIt", 250.0, 250.0);
        let note = created(&e, &["A"]);
        assert_eq!(note.parent, None);
        let now = e.handle(Input::KeyUp {
            key: "Shift".to_owned(),
            mods: mods(),
            t: 0.0,
        });
        assert_eq!(now.editing, Some(note.id.clone()), "its text opens");
    }

    /// A dropped element is placed like a click placement › A dropped Crew snaps to an alignment
    /// guide
    #[test]
    fn a_dropped_crew_snaps_to_an_alignment_guide() {
        // The guides on (the default), the magnet off.
        let mut e = editor(vec![shape(
            "C",
            "crewBar",
            None,
            (100.0, 100.0, 452.0, 44.0),
        )]);
        // The default box centred on (329, 300) starts at x = 103: 3 screen pixels from the bar.
        palette_drop(&mut e, "crewBar", 329.0, 300.0);
        let bar = created(&e, &["C"]);
        assert_eq!(bar.x, 100.0);
    }
}

mod a_ghost_previews_the_drop {
    use super::*;

    /// A ghost previews the drop › A ghost follows the pointer over the board
    #[test]
    fn a_ghost_follows_the_pointer_over_the_board() {
        let mut e = editor(vec![]);
        e.set_camera(Camera {
            x: 10.0,
            y: 20.0,
            zoom: 2.0,
        });
        let d = palette_drag(&mut e, "crewBar", 400.0, 300.0);
        let ghost = d.drop_ghost.expect("a ghost");
        // The document point under the pointer is (210, 170); the default box is centred on it.
        assert_eq!(ghost.kind, "crewBar");
        assert_eq!(
            (ghost.x, ghost.y, ghost.w, ghost.h),
            (-16.0, 148.0, 452.0, 44.0)
        );
        assert!(e.document().shapes.is_empty());
        assert!(sel(&e).is_empty());
        assert_eq!(e.undo_count(), 0);
    }

    /// A ghost previews the drop › The ghost shows the guide of the drop
    #[test]
    fn the_ghost_shows_the_guide_of_the_drop() {
        let mut e = editor(vec![shape(
            "C",
            "crewBar",
            None,
            (100.0, 100.0, 452.0, 44.0),
        )]);
        // The default box centred on (329, 300) starts 3 screen pixels from the bar's left edge.
        let d = palette_drag(&mut e, "crewBar", 329.0, 300.0);
        let ghost = d.drop_ghost.expect("a ghost");
        assert_eq!(ghost.x, 100.0);
        assert!(!d.guides.is_empty(), "the guide of the drop is drawn");
    }

    /// A ghost previews the drop › No ghost over the palette
    #[test]
    fn no_ghost_over_the_palette() {
        let mut e = editor(vec![shape(
            "C",
            "crewBar",
            None,
            (100.0, 100.0, 452.0, 44.0),
        )]);
        let d = palette_drag(&mut e, "crewBar", 329.0, 300.0);
        assert!(d.drop_ghost.is_some(), "a ghost over the board");
        let d = palette_end(&mut e);
        assert_eq!(d.drop_ghost, None);
        assert!(d.guides.is_empty());
    }
}

mod a_drag_that_does_not_end_on_the_board_creates_nothing {
    use super::*;

    /// A drag that does not end on the board creates nothing › Escape cancels the drag
    #[test]
    fn escape_cancels_the_drag() {
        let mut e = editor(vec![shape(
            "C",
            "crewBar",
            None,
            (100.0, 100.0, 452.0, 44.0),
        )]);
        click(&mut e, 300.0, 122.0);
        assert_eq!(sel(&e), ["C"]);
        arm(&mut e, "postIt");
        let steps = e.undo_count();
        palette_drag(&mut e, "crewBar", 600.0, 400.0);
        key(&mut e, "Escape", mods());
        up(&mut e, 600.0, 400.0);
        assert_eq!(e.document().shapes.len(), 1);
        assert_eq!(e.undo_count(), steps);
        assert_eq!(tool(&mut e).as_deref(), Some("postIt"));
        assert_eq!(sel(&e), ["C"]);
        let d = now(&mut e);
        assert_eq!(d.drop_ghost, None);
    }

    /// A drag that does not end on the board creates nothing › A release over the palette creates
    /// nothing — the end of a drag records nothing
    #[test]
    fn a_release_over_the_palette_creates_nothing_the_end_of_a_drag_records_nothing() {
        let mut e = editor(vec![]);
        let d = palette_drag(&mut e, "crewBar", 600.0, 400.0);
        assert!(d.drop_ghost.is_some(), "a ghost over the board");
        palette_end(&mut e);
        assert!(e.document().shapes.is_empty());
        assert_eq!(e.undo_count(), 0);
        assert_eq!(tool(&mut e), None);
    }

    /// The delta of a no-op input, to read the ghost of the session.
    fn now(e: &mut Editor) -> Delta {
        e.handle(Input::KeyUp {
            key: "Shift".to_owned(),
            mods: mods(),
            t: 0.0,
        })
    }
}

mod one_drop_is_one_undo_step {
    use super::*;

    /// One drop is one undo step › Undo removes the dropped element and redo brings it back
    #[test]
    fn undo_removes_the_dropped_element_and_redo_brings_it_back() {
        let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))]);
        guides_off(&mut e);
        let seeded = e.document().shapes.clone();
        let steps = e.undo_count();
        palette_drop(&mut e, "crewBar", 250.0, 250.0);
        assert_eq!(e.undo_count(), steps + 1);
        let bar = e.document().shapes[1].clone();
        assert_eq!(bar.parent.as_ref().map(|p| p.0.as_str()), Some("A"));
        e.handle(Input::Undo { t: 0.0 });
        assert_eq!(e.document().shapes, seeded);
        e.handle(Input::Redo { t: 0.0 });
        assert_eq!(e.document().shapes.len(), 2);
        let back = e.document().find(&bar.id).expect("the bar is back").clone();
        assert_eq!(back, bar, "same id, place and parent");
    }
}

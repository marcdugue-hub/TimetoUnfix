//! `stacking-order` and `shape-lifecycle`: the free elements (Post-it, free text, image, card,
//! legend) form one stack above every unFIX element; a created free element goes on top of it and
//! a created unFIX element below every free element. Black-box tests on the public surface of the
//! editor.

mod common;

use board_core::input::PlaceLayout;
use board_core::{Editor, ImageItem, Input, Shape};
use common::*;

const VIEW: (f64, f64) = (1000.0, 600.0);

const FREE: [&str; 5] = ["postIt", "text", "image", "card", "legend"];

/// An editor that holds the assets `a` and `b` (any bytes), over the shapes.
fn with_assets(shapes: Vec<Shape>) -> Editor {
    let mut e = editor(shapes);
    for id in ["a", "b"] {
        e.add_asset(id, "image/png", id.as_bytes().to_vec());
    }
    e
}

fn place(e: &mut Editor, kind: Option<&str>, at: (f64, f64)) {
    e.handle(Input::PlaceImages {
        width: VIEW.0,
        height: VIEW.1,
        at: Some(board_core::Pt { x: at.0, y: at.1 }),
        images: vec![ImageItem {
            asset: "a".to_owned(),
            w: 200.0,
            h: 200.0,
        }],
        kind: kind.map(str::to_owned),
        layout: kind.map(|_| PlaceLayout::Stack),
        t: 0.0,
    });
}

/// Ends the edit session that a created Post-it or free text opens.
fn commit(e: &mut Editor) {
    e.handle(Input::CommitText {
        text: "Plan".to_owned(),
        min_height: 0.0,
        t: 0.0,
    });
}

fn legend(e: &mut Editor) {
    e.handle(Input::ShowLegend {
        width: VIEW.0,
        height: VIEW.1,
        t: 0.0,
    });
}

fn is_free(kind: &str) -> bool {
    FREE.contains(&kind)
}

#[test]
fn a_created_post_it_goes_on_top_of_the_free_stack() {
    // The free text is the topmost free element: the Post-it still goes above it.
    let mut e = with_assets(vec![
        shape("I", "image", None, (300.0, 0.0, 200.0, 200.0)),
        shape("L", "legend", None, (600.0, 0.0, 300.0, 84.0)),
        shape("T", "text", None, (0.0, 0.0, 200.0, 20.8)),
    ]);
    create(&mut e, "postIt", 500.0, 400.0);
    assert_eq!(kinds(&e), ["image", "legend", "text", "postIt"]);
}

#[test]
fn a_crew_created_later_goes_below_every_free_element() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        shape("T", "text", None, (300.0, 0.0, 200.0, 20.8)),
    ]);
    create(&mut e, "crewBar", 500.0, 400.0);
    assert_eq!(kinds(&e), ["crewBar", "postIt", "text"]);
}

#[test]
fn a_new_free_element_goes_on_top_of_the_free_stack_whatever_its_kind() {
    let mut e = with_assets(vec![]);
    create(&mut e, "text", 500.0, 300.0);
    commit(&mut e);
    create(&mut e, "postIt", 520.0, 300.0);
    commit(&mut e);
    place(&mut e, None, (540.0, 300.0));
    assert_eq!(kinds(&e), ["text", "postIt", "image"]);
}

#[test]
fn the_free_kinds_are_drawn_above_every_unfix_element() {
    let mut e = with_assets(vec![]);
    create(&mut e, "postIt", 500.0, 300.0);
    commit(&mut e);
    create(&mut e, "text", 520.0, 300.0);
    commit(&mut e);
    legend(&mut e);
    place(&mut e, None, (540.0, 300.0));
    place(&mut e, Some("card"), (560.0, 300.0));
    create(&mut e, "baseStronglyAligned", 500.0, 300.0);
    create(&mut e, "crewBar", 500.0, 300.0);
    create(&mut e, "avatar", 500.0, 300.0);
    create(&mut e, "starMaintenance", 500.0, 300.0);
    let kinds = kinds(&e);
    assert_eq!(kinds.len(), 9, "{kinds:?}");
    let last_unfix = kinds.iter().rposition(|k| !is_free(k)).unwrap();
    let first_free = kinds.iter().position(|k| is_free(k)).unwrap();
    assert!(last_unfix < first_free, "{kinds:?}");
    // The free elements keep the order of their creation, the newest on top.
    assert_eq!(
        &kinds[4..],
        ["postIt", "text", "legend", "image", "card"],
        "{kinds:?}"
    );
}

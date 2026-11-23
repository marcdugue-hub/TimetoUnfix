//! Spec `export`, requirement "The Export button and its shortcut open the Export dialog from any
//! page" (change `export-empty-page`, design D1): the delta tells whether any page of the document
//! holds a shape other than frames, the current page or a parked one.

mod common;

use board_core::{Delta, Editor, Input, Mods, Shape};
use common::*;

/// A frame of 1280 by 720 at `(x, 0)`.
fn frame(id: &str, x: f64) -> Shape {
    let mut s = shape(id, "frame", None, (x, 0.0, 1280.0, 720.0));
    s.name = Some(id.to_owned());
    s
}

/// The delta of an input that changes nothing: a wheel of no distance.
fn still(e: &mut Editor) -> Delta {
    e.handle(Input::Wheel {
        x: 0.0,
        y: 0.0,
        dx: 0.0,
        dy: 0.0,
        mods: Mods::default(),
        t: 0.0,
    })
}

/// The Export button and its shortcut open the Export dialog from any page › An empty page keeps
/// the button enabled.
#[test]
fn an_empty_page_keeps_the_button_enabled() {
    let mut e = editor(Vec::new());
    assert!(!still(&mut e).exportable, "an empty document has nothing");
    create(&mut e, "crewBar", 400.0, 300.0);
    assert!(still(&mut e).exportable, "the Crew bar is exportable");
    let first = current(&e);
    let d = create_page(&mut e, None);
    assert_ne!(current(&e), first, "the new page is current");
    assert!(ids(&e).is_empty(), "the new page is empty");
    assert!(d.exportable, "the first page still holds the Crew bar");
    assert!(still(&mut e).exportable);
}

/// The Export button and its shortcut open the Export dialog from any page › Every page empty
/// disables the button.
#[test]
fn every_page_empty_disables_the_button() {
    let mut e = paged_editor(
        vec![frame("F1", 0.0), frame("F2", 2000.0)],
        vec![page("page-5", "Page 2", Vec::new())],
        6,
    );
    assert!(!still(&mut e).exportable, "a page of frames only");
    let d = switch(&mut e, "page-5");
    assert!(!d.exportable, "the empty page, after the switch");
    let d = switch(&mut e, "page-0");
    assert!(!d.exportable, "the page of frames, after the switch back");
    create(&mut e, "crewBar", 400.0, 1200.0);
    assert!(still(&mut e).exportable, "a Crew bar on the page of frames");
    let d = switch(&mut e, "page-5");
    assert!(d.exportable, "the Crew bar of the other page counts");
}

/// The Export button and its shortcut open the Export dialog from any page › Deleting the last
/// page that holds a shape disables the button.
#[test]
fn deleting_the_last_page_that_holds_a_shape_disables_the_button() {
    let mut e = paged_editor(
        vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
        vec![page("page-5", "B", Vec::new())],
        6,
    );
    let d = switch(&mut e, "page-5");
    assert!(d.exportable, "before the deletion");
    let d = delete_page(&mut e, "page-0");
    assert_eq!(page_list(&e), ["page-5"]);
    assert!(!d.exportable, "after the deletion");
    let d = undo(&mut e);
    assert_eq!(page_list(&e), ["page-0", "page-5"]);
    assert!(d.exportable, "after the undo");
    let d = redo(&mut e);
    assert_eq!(page_list(&e), ["page-5"]);
    assert!(!d.exportable, "after the redo");
}

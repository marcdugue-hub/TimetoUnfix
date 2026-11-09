//! Spec `shapes` (change `shapes-core`): the four free shapes. This file holds the requirements
//! "A free shape is hit on its whole filled figure" and, from spec `rotation`, "A free shape turns
//! like a note" (the hit test of a turned figure).

mod common;

use board_core::{Pt, Shape};
use common::*;

fn diamond() -> Shape {
    shape("D", "shapeDiamond", None, (300.0, 300.0, 140.0, 100.0))
}

fn triangle() -> Shape {
    shape("T", "shapeTriangle", None, (300.0, 300.0, 120.0, 104.0))
}

fn oval() -> Shape {
    shape("O", "shapeOval", None, (300.0, 300.0, 160.0, 100.0))
}

/// A free shape is hit on its whole filled figure › A click in the middle of a diamond selects it.
#[test]
fn a_click_in_the_middle_of_a_diamond_selects_it() {
    let mut e = editor(vec![diamond()]);
    click(&mut e, 370.0, 350.0);
    assert_eq!(sel(&e), vec!["D"]);
}

/// A free shape is hit on its whole filled figure › A click in the empty corner of a diamond takes
/// nothing.
#[test]
fn a_click_in_the_empty_corner_of_a_diamond_takes_nothing() {
    let mut e = editor(vec![diamond()]);
    click(&mut e, 306.0, 306.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

/// A free shape is hit on its whole filled figure › A click in the empty corner of a triangle
/// reaches the shape behind.
#[test]
fn a_click_in_the_empty_corner_of_a_triangle_reaches_the_shape_behind() {
    let bar = shape("C", "crewBar", None, (250.0, 280.0, 452.0, 44.0));
    let mut e = editor(vec![bar, triangle()]);
    click(&mut e, 306.0, 310.0);
    assert_eq!(sel(&e), vec!["C"]);
}

/// A free shape is hit on its whole filled figure › A click in the empty corner of an oval takes
/// nothing.
#[test]
fn a_click_in_the_empty_corner_of_an_oval_takes_nothing() {
    let mut e = editor(vec![oval()]);
    click(&mut e, 305.0, 305.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

/// A free shape is hit on its whole filled figure › A rectangle over the empty corner of an oval
/// leaves it out.
#[test]
fn a_rectangle_over_the_empty_corner_of_an_oval_leaves_it_out() {
    let mut e = editor(vec![oval()]);
    drag(&mut e, (280.0, 280.0), (310.0, 310.0));
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    // A rectangle that reaches the figure takes it.
    drag(&mut e, (280.0, 280.0), (340.0, 340.0));
    assert_eq!(sel(&e), vec!["O"]);
}

/// A free shape turns like a note › A turned diamond is hit by its turned figure (spec `rotation`).
#[test]
fn a_turned_diamond_is_hit_by_its_turned_figure() {
    // A diamond of 140 by 100 turned by 90 degrees about its centre (370, 350): its vertices are
    // (420, 350), (370, 420), (320, 350) and (370, 280).
    let o = board_core::rotation::origin_about(Pt { x: 370.0, y: 350.0 }, 140.0, 100.0, 90.0);
    let mut d = diamond();
    d.x = o.x;
    d.y = o.y;
    d.angle = Some(90.0);
    let mut e = editor(vec![d]);
    // Inside the turned figure, outside the box of the shape before it turned.
    click(&mut e, 370.0, 410.0);
    assert_eq!(sel(&e), vec!["D"]);
    click(&mut e, 900.0, 900.0);
    assert!(sel(&e).is_empty());
    // Inside the turned box, outside the turned figure.
    click(&mut e, 330.0, 300.0);
    assert!(sel(&e).is_empty(), "{:?}", sel(&e));
}

// -------------------------------------------------------------- the drawing by a drag
//
// Spec `shapes`, "A drag with a shape tool draws the shape"; spec `shape-lifecycle`, "Creating a
// shape with an armed tool" (a drag with the tool of a kind drawn by a drag draws it).

/// The shapes of a kind, in paint order.
fn of_kind<'a>(e: &'a board_core::Editor, kind: &str) -> Vec<&'a Shape> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == kind)
        .collect()
}

fn boxed(s: &Shape) -> (f64, f64, f64, f64) {
    (s.x, s.y, s.w, s.h)
}

#[test]
fn a_drag_with_the_tool_of_a_free_shape_draws_it() {
    let mut e = editor(vec![]);
    arm(&mut e, "shapeRect");
    drag(&mut e, (300.0, 300.0), (460.0, 400.0));
    let drawn = of_kind(&e, "shapeRect");
    assert_eq!(drawn.len(), 1);
    assert_eq!(boxed(drawn[0]), (300.0, 300.0, 160.0, 100.0));
    let id = drawn[0].id.0.clone();
    assert_eq!(sel(&e), vec![id]);
    assert_eq!(tool(&mut e), None);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn the_shape_follows_the_pointer_during_the_drag() {
    let mut e = editor(vec![]);
    arm(&mut e, "shapeDiamond");
    down(&mut e, 300.0, 300.0);
    mv(&mut e, 350.0, 340.0);
    mv(&mut e, 400.0, 380.0);
    let drawn = of_kind(&e, "shapeDiamond");
    assert_eq!(drawn.len(), 1, "the diamond is drawn before the release");
    assert_eq!(boxed(drawn[0]), (300.0, 300.0, 100.0, 80.0));
    assert_eq!(e.undo_count(), 0, "no step before the release");
}

#[test]
fn a_drag_over_a_shape_draws_over_it() {
    let mut e = editor(vec![shape(
        "C",
        "crewBar",
        None,
        (150.0, 100.0, 452.0, 44.0),
    )]);
    arm(&mut e, "shapeRect");
    drag(&mut e, (200.0, 120.0), (320.0, 200.0));
    let drawn = of_kind(&e, "shapeRect");
    assert_eq!(drawn.len(), 1);
    assert_eq!(boxed(drawn[0]), (200.0, 120.0, 120.0, 80.0));
    assert_eq!(pos(&e, "C"), (150.0, 100.0));
    assert!(!sel(&e).contains(&"C".to_owned()));
}

#[test]
fn the_drawing_is_exact_at_another_zoom() {
    let mut e = editor(vec![]);
    e.set_camera(board_core::Camera {
        x: 40.0,
        y: -30.0,
        zoom: 2.0,
    });
    arm(&mut e, "shapeRect");
    let press = e.to_doc(400.0, 300.0);
    drag(&mut e, (400.0, 300.0), (600.0, 400.0));
    let drawn = of_kind(&e, "shapeRect");
    assert_eq!(drawn.len(), 1);
    let s = drawn[0];
    assert!(
        (s.w - 100.0).abs() < 1e-9 && (s.h - 50.0).abs() < 1e-9,
        "{s:?}"
    );
    assert!(
        (s.x - press.0).abs() < 1e-9 && (s.y - press.1).abs() < 1e-9,
        "{s:?}"
    );
}

#[test]
fn the_drawn_shape_goes_on_top_of_the_free_stack() {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (300.0, 300.0, 200.0, 200.0),
    )]);
    arm(&mut e, "shapeRect");
    drag(&mut e, (350.0, 350.0), (550.0, 450.0));
    let id = of_kind(&e, "shapeRect")[0].id.0.clone();
    assert_eq!(ids(&e), vec!["P".to_owned(), id.clone()]);
    click(&mut e, 900.0, 900.0);
    click(&mut e, 400.0, 400.0);
    assert_eq!(sel(&e), vec![id]);
}

#[test]
fn the_drawn_shape_takes_the_parent_under_its_centre() {
    let mut e = editor(vec![
        shape(
            "A",
            "baseStronglyAligned",
            None,
            (100.0, 100.0, 416.0, 400.0),
        ),
        shape("C", "crewBar", Some("A"), (130.0, 250.0, 352.0, 44.0)),
    ]);
    arm(&mut e, "shapeOval");
    // The centre of the drawn box, (300, 272), lies on the Crew bar.
    drag(&mut e, (260.0, 252.0), (340.0, 292.0));
    let drawn = of_kind(&e, "shapeOval");
    assert_eq!(drawn.len(), 1);
    assert_eq!(drawn[0].parent.as_ref().map(|p| p.0.as_str()), Some("C"));
}

/// Creating a shape with an armed tool › A press that becomes a drag creates nothing (a kind that
/// is not drawn by a drag).
#[test]
fn a_press_that_becomes_a_drag_creates_nothing() {
    let mut e = editor(vec![]);
    arm(&mut e, "crewBar");
    drag(&mut e, (300.0, 300.0), (460.0, 400.0));
    assert!(e.document().shapes.is_empty());
    assert_eq!(tool(&mut e), Some("crewBar".to_owned()));
}

// -------------------------------------------------------------- Escape, undo and redo of a drawing

fn undo(e: &mut board_core::Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut board_core::Editor) {
    key(
        e,
        "z",
        board_core::Mods {
            accel: true,
            shift: true,
            ..board_core::Mods::default()
        },
    );
}

/// A drag with a shape tool draws the shape › Escape cancels the drawing: no shape, no step, the
/// tool disarmed, and the id counter as it was at the press, so that the next shape takes the id
/// it would have taken.
#[test]
fn escape_cancels_the_drawing() {
    let mut e = editor(vec![]);
    let counter = e.document().next_id;
    arm(&mut e, "shapeRect");
    down(&mut e, 300.0, 300.0);
    mv(&mut e, 360.0, 340.0);
    mv(&mut e, 400.0, 380.0);
    key(&mut e, "Escape", mods());
    mv(&mut e, 450.0, 420.0);
    up(&mut e, 450.0, 420.0);
    assert!(e.document().shapes.is_empty(), "{:?}", ids(&e));
    assert_eq!(e.undo_count(), 0);
    assert_eq!(tool(&mut e), None);
    assert_eq!(e.document().next_id, counter);
    // The next shape takes the id a first shape takes.
    let mut fresh = editor(vec![]);
    arm(&mut fresh, "shapeRect");
    click(&mut fresh, 500.0, 500.0);
    arm(&mut e, "shapeRect");
    click(&mut e, 500.0, 500.0);
    assert_eq!(ids(&e), ids(&fresh));
}

/// A drag with a shape tool draws the shape › Drawing a shape is one undo step.
#[test]
fn drawing_a_shape_is_one_undo_step() {
    let mut e = editor(vec![]);
    arm(&mut e, "shapeDiamond");
    drag(&mut e, (300.0, 300.0), (420.0, 380.0));
    assert_eq!(e.undo_count(), 1);
    let drawn = of_kind(&e, "shapeDiamond")[0].clone();
    undo(&mut e);
    assert!(of_kind(&e, "shapeDiamond").is_empty());
    redo(&mut e);
    let back = of_kind(&e, "shapeDiamond");
    assert_eq!(back.len(), 1);
    assert_eq!(*back[0], drawn);
}

// -------------------------------------------------------------- Shift and the canonical proportion
//
// Spec `shapes`, "Shift forces the canonical proportion while drawing" and "Shift forces the
// canonical proportion on a corner while resizing"; spec `rotation`, "A free shape turns like a
// note" (Shift in the frame of a turned shape).

fn press_with(e: &mut board_core::Editor, x: f64, y: f64, m: board_core::Mods) {
    e.handle(board_core::Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

fn move_with(e: &mut board_core::Editor, x: f64, y: f64, m: board_core::Mods) {
    e.handle(board_core::Input::PointerMove {
        x,
        y,
        mods: m,
        t: 0.0,
    });
}

fn release_with(e: &mut board_core::Editor, x: f64, y: f64, m: board_core::Mods) {
    e.handle(board_core::Input::PointerUp {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

/// Selects the shape `id` with a click at its centre, then drags the screen point `from` by
/// `(dx, dy)` in ten steps, Shift held.
fn shift_drag_from(e: &mut board_core::Editor, id: &str, from: (f64, f64), dx: f64, dy: f64) {
    guides_off(e);
    let (cx, cy) = center(e, id);
    click(e, cx, cy);
    assert_eq!(sel(e), vec![id.to_owned()]);
    press_with(e, from.0, from.1, shift());
    for i in 1..=10 {
        let f = f64::from(i) / 10.0;
        move_with(e, from.0 + dx * f, from.1 + dy * f, shift());
    }
    release_with(e, from.0 + dx, from.1 + dy, shift());
}

fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 0.01, "{a} != {b}");
}

#[test]
fn shift_on_a_corner_makes_an_oval_a_circle() {
    let mut e = editor(vec![oval()]);
    shift_drag_from(&mut e, "O", (460.0, 400.0), 40.0, 10.0);
    assert_eq!(boxed(get(&e, "O")), (300.0, 300.0, 200.0, 200.0));
}

#[test]
fn shift_on_a_corner_makes_a_triangle_equilateral() {
    let mut e = editor(vec![shape(
        "T",
        "shapeTriangle",
        None,
        (300.0, 300.0, 120.0, 60.0),
    )]);
    shift_drag_from(&mut e, "T", (420.0, 360.0), 80.0, 0.0);
    let t = get(&e, "T");
    assert_eq!((t.x, t.y, t.w), (300.0, 300.0, 200.0));
    close(t.h, 173.21);
}

#[test]
fn shift_pressed_during_the_drag_applies_from_then_on() {
    let mut e = editor(vec![]);
    arm(&mut e, "shapeOval");
    down(&mut e, 300.0, 300.0);
    mv(&mut e, 380.0, 330.0);
    mv(&mut e, 460.0, 360.0);
    let before = boxed(of_kind(&e, "shapeOval")[0]);
    assert_eq!(before, (300.0, 300.0, 160.0, 60.0));
    move_with(&mut e, 460.0, 360.0, shift());
    release_with(&mut e, 460.0, 360.0, shift());
    assert_eq!(
        boxed(of_kind(&e, "shapeOval")[0]),
        (300.0, 300.0, 160.0, 160.0)
    );
}

#[test]
fn shift_on_a_corner_of_a_turned_rectangle_makes_a_square_in_its_frame() {
    // A rectangle of 160 by 100 turned by 30 degrees about (500, 300).
    let (w, h) = (160.0, 100.0);
    let o = board_core::rotation::origin_about(Pt { x: 500.0, y: 300.0 }, w, h, 30.0);
    let mut r = shape("R", "shapeRect", None, (o.x, o.y, w, h));
    r.angle = Some(30.0);
    let mut e = editor(vec![r]);
    let t = 30f64.to_radians();
    let (sin, cos) = (t.sin(), t.cos());
    // The bottom right corner in the world, dragged 40 along the width of the shape and 10 along
    // its height.
    let corner = (o.x + w * cos - h * sin, o.y + w * sin + h * cos);
    let (dx, dy) = (40.0 * cos - 10.0 * sin, 40.0 * sin + 10.0 * cos);
    let from = e.to_screen(corner.0, corner.1);
    shift_drag_from(&mut e, "R", from, dx, dy);
    let s = get(&e, "R");
    close(s.w, 200.0);
    close(s.h, 200.0);
    assert_eq!(s.angle, Some(30.0));
}

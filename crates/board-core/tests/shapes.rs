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

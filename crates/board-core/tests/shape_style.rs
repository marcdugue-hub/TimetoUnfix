//! Spec `shapes` (change `shape-style`): the requirements "The style bar applies to every free shape
//! of the selection", "Every style change is one undo step", "The corner radius of a rectangle is
//! set with a slider" (the preview of the slider) and "No fill makes a free shape transparent" (the
//! outline-only hit and brush), core side.

mod common;

use board_core::{Editor, Input, Shape, StyleChange};
use board_model::Dash;
use common::*;

fn oval() -> Shape {
    shape("O", "shapeOval", None, (100.0, 100.0, 160.0, 100.0))
}

fn rect() -> Shape {
    shape("R", "shapeRect", None, (400.0, 100.0, 160.0, 100.0))
}

fn triangle() -> Shape {
    shape("T", "shapeTriangle", None, (700.0, 100.0, 120.0, 104.0))
}

fn diamond() -> Shape {
    shape("D", "shapeDiamond", None, (100.0, 400.0, 140.0, 100.0))
}

/// Sends one choice of the bar, committed.
fn style(e: &mut Editor, change: StyleChange) {
    e.handle(Input::SetShapeStyle {
        change,
        slot: None,
        preview: false,
        t: 0.0,
    });
}

/// Selects the oval, the rectangle and the triangle, in that order.
fn select_three(e: &mut Editor) {
    click(e, 180.0, 150.0);
    shift_click(e, 480.0, 150.0);
    shift_click(e, 760.0, 170.0);
    assert_eq!(sel(e), vec!["O", "R", "T"]);
}

/// The style bar applies to every free shape of the selection › A stroke color applies to every
/// selected shape.
#[test]
fn a_stroke_color_applies_to_every_selected_shape() {
    let mut e = editor(vec![oval(), rect(), triangle()]);
    select_three(&mut e);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Stroke(Some("#bf3a39".to_owned())));
    for id in ["O", "R", "T"] {
        assert_eq!(get(&e, id).stroke.as_deref(), Some("#bf3a39"), "{id}");
    }
    assert_eq!(sel(&e), vec!["O", "R", "T"]);
    assert_eq!(e.undo_count(), steps + 1);
}

/// The style bar applies to every free shape of the selection › A mixed selection changes nothing
/// (the bar is not shown for it; the core refuses it too).
#[test]
fn a_mixed_selection_changes_nothing() {
    let note = shape("P", "postIt", None, (700.0, 100.0, 120.0, 120.0));
    let mut e = editor(vec![rect(), note]);
    click(&mut e, 480.0, 150.0);
    shift_click(&mut e, 760.0, 160.0);
    assert_eq!(sel(&e), vec!["R", "P"]);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Stroke(Some("#bf3a39".to_owned())));
    style(&mut e, StyleChange::Width(5.0));
    assert_eq!(get(&e, "R").stroke, None);
    assert_eq!(get(&e, "R").stroke_width, None);
    assert_eq!(get(&e, "P").stroke, None);
    assert_eq!(e.undo_count(), steps);
}

/// The style bar applies to every free shape of the selection › The default value removes the
/// field.
#[test]
fn the_default_value_removes_the_field() {
    let mut r = rect();
    r.stroke = Some("#0470a5".to_owned());
    r.fill = Some("#d6edfe".to_owned());
    r.stroke_width = Some(5.0);
    r.dash = Some(Dash::Dashed);
    r.radius = Some(12.0);
    let mut e = editor(vec![r]);
    click(&mut e, 480.0, 150.0);
    style(&mut e, StyleChange::Stroke(Some("#000000".to_owned())));
    assert_eq!(get(&e, "R").stroke, None, "Black is the default stroke");
    style(&mut e, StyleChange::Fill(Some("#ffffff".to_owned())));
    assert_eq!(get(&e, "R").fill, None, "White is the default fill");
    style(&mut e, StyleChange::Width(3.0));
    assert_eq!(get(&e, "R").stroke_width, None, "3 is the default width");
    style(&mut e, StyleChange::Dash(Dash::Solid));
    assert_eq!(get(&e, "R").dash, None, "solid is the default dash");
    style(&mut e, StyleChange::Radius(4.0));
    assert_eq!(get(&e, "R").radius, None, "4 is the default radius");
    style(&mut e, StyleChange::NoFill(true));
    assert_eq!(get(&e, "R").no_fill, Some(true));
    style(&mut e, StyleChange::NoFill(false));
    assert_eq!(get(&e, "R").no_fill, None, "no fill off is the default");
    assert_eq!(*get(&e, "R"), rect());
}

/// The style bar applies to every free shape of the selection › Choosing the value every shape
/// holds adds no step.
#[test]
fn choosing_the_value_every_shape_holds_adds_no_step() {
    let mut a = oval();
    a.dash = Some(Dash::Dashed);
    let mut b = shape("B", "shapeOval", None, (400.0, 100.0, 160.0, 100.0));
    b.dash = Some(Dash::Dashed);
    let mut e = editor(vec![a, b]);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Dash(Dash::Dashed));
    style(&mut e, StyleChange::Stroke(None));
    style(&mut e, StyleChange::Radius(20.0));
    assert_eq!(e.undo_count(), steps);
    assert_eq!(get(&e, "O").radius, None, "an oval takes no radius");
}

/// The corner radius of a rectangle is set with a slider › The slider changes only the rectangles
/// of the selection.
#[test]
fn the_radius_changes_only_the_rectangles_of_the_selection() {
    let mut e = editor(vec![oval(), rect()]);
    click(&mut e, 180.0, 150.0);
    shift_click(&mut e, 480.0, 150.0);
    style(&mut e, StyleChange::Radius(12.0));
    assert_eq!(get(&e, "R").radius, Some(12.0));
    assert_eq!(get(&e, "O").radius, None);
}

/// The fill color is chosen among the swatches and the light tones › Choosing a fill turns no fill
/// off.
#[test]
fn choosing_a_fill_turns_no_fill_off() {
    let mut d = diamond();
    d.no_fill = Some(true);
    let mut e = editor(vec![d]);
    // The outline of the transparent diamond: its left vertex.
    click(&mut e, 101.0, 450.0);
    assert_eq!(sel(&e), vec!["D"]);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Fill(Some("#d9f2d3".to_owned())));
    assert_eq!(get(&e, "D").fill.as_deref(), Some("#d9f2d3"));
    assert_eq!(get(&e, "D").no_fill, None);
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(get(&e, "D").no_fill, Some(true));
    assert_eq!(get(&e, "D").fill, None);
}

/// The style bar applies to every free shape of the selection › One undo gives every shape its own
/// style back.
#[test]
fn one_undo_gives_every_shape_its_own_style_back() {
    let mut o = oval();
    o.stroke = Some("#bf3a39".to_owned());
    let mut t = triangle();
    t.stroke = Some("#0470a5".to_owned());
    let mut e = editor(vec![o, rect(), t]);
    select_three(&mut e);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Stroke(Some("#227901".to_owned())));
    assert_eq!(e.undo_count(), steps + 1, "one entry for three shapes");
    undo(&mut e);
    assert_eq!(get(&e, "O").stroke.as_deref(), Some("#bf3a39"));
    assert_eq!(get(&e, "R").stroke, None);
    assert_eq!(get(&e, "T").stroke.as_deref(), Some("#0470a5"));
    redo(&mut e);
    for id in ["O", "R", "T"] {
        assert_eq!(get(&e, id).stroke.as_deref(), Some("#227901"), "{id}");
    }
}

/// The style bar applies to every free shape of the selection › A selected group of free shapes
/// takes the style.
#[test]
fn a_selected_group_of_free_shapes_takes_the_style() {
    let mut e = editor(vec![rect(), diamond()]);
    click(&mut e, 480.0, 150.0);
    shift_click(&mut e, 170.0, 450.0);
    e.handle(Input::GroupUnits { t: 0.0 });
    click(&mut e, 1000.0, 1000.0);
    assert!(sel(&e).is_empty());
    // Away from the first click, so that it is not read as a double click that enters the group.
    click(&mut e, 520.0, 180.0);
    let selected = sel(&e);
    assert_eq!(selected.len(), 2, "the group is selected: {selected:?}");
    style(&mut e, StyleChange::Dash(Dash::Dotted));
    assert_eq!(get(&e, "R").dash, Some(Dash::Dotted));
    assert_eq!(get(&e, "D").dash, Some(Dash::Dotted));
    assert_eq!(sel(&e), selected);
}

/// The style bar applies to every free shape of the selection › A negative width or radius is
/// ignored.
#[test]
fn a_negative_width_or_radius_is_ignored() {
    let mut e = editor(vec![rect()]);
    click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    style(&mut e, StyleChange::Width(-1.0));
    style(&mut e, StyleChange::Width(f64::NAN));
    style(&mut e, StyleChange::Radius(-2.0));
    style(&mut e, StyleChange::Radius(f64::INFINITY));
    assert_eq!(*get(&e, "R"), rect());
    assert_eq!(e.undo_count(), steps);
}

// ------------------------------------------------------------------ the preview of the slider
//
// Spec `shapes`, "The corner radius of a rectangle is set with a slider" (design D3): a drag of the
// slider is one undo step whatever the number of values it passes through.

/// Sends a value of the slider while it is dragged.
fn preview(e: &mut Editor, radius: f64) -> board_core::Delta {
    e.handle(Input::SetShapeStyle {
        change: StyleChange::Radius(radius),
        slot: None,
        preview: true,
        t: 0.0,
    })
}

/// The corner radius of a rectangle is set with a slider › Dragging the slider rounds the corners
/// live: a preview draws the radius with no step.
#[test]
fn a_preview_draws_the_radius_with_no_step() {
    let mut e = editor(vec![rect()]);
    click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    let delta = preview(&mut e, 12.0);
    assert_eq!(get(&e, "R").radius, Some(12.0));
    let drawn = delta
        .changed
        .iter()
        .find(|s| s.id.0 == "R")
        .expect("R redrawn");
    assert_eq!(drawn.radius, Some(12.0));
    assert_eq!(e.undo_count(), steps, "a preview is no step");
}

/// The corner radius of a rectangle is set with a slider › A drag of the slider is one undo step:
/// the commit after previews is one step from the state before the first preview.
#[test]
fn the_commit_after_previews_is_one_undo_step() {
    let mut e = editor(vec![rect()]);
    click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    for r in [8.0, 12.0, 20.0] {
        preview(&mut e, r);
    }
    style(&mut e, StyleChange::Radius(20.0));
    assert_eq!(get(&e, "R").radius, Some(20.0));
    assert_eq!(e.undo_count(), steps + 1, "one step for the drag");
    undo(&mut e);
    assert_eq!(get(&e, "R").radius, None, "the default 4 again");
    redo(&mut e);
    assert_eq!(get(&e, "R").radius, Some(20.0));
}

/// The corner radius of a rectangle is set with a slider › another input finalises a pending
/// preview as one step (design D3).
#[test]
fn another_input_finalises_a_pending_preview() {
    let mut e = editor(vec![rect()]);
    click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    preview(&mut e, 12.0);
    assert_eq!(
        e.undo_count(),
        steps,
        "no step while the preview is pending"
    );
    click(&mut e, 1000.0, 1000.0);
    assert_eq!(
        e.undo_count(),
        steps + 1,
        "the preview is recorded before the click"
    );
    assert!(sel(&e).is_empty());
    undo(&mut e);
    assert_eq!(get(&e, "R").radius, None);
    // The preview is closed: a later commit is a step of its own.
    click(&mut e, 500.0, 170.0);
    style(&mut e, StyleChange::Radius(6.0));
    undo(&mut e);
    assert_eq!(get(&e, "R").radius, None);
}

/// The corner radius of a rectangle is set with a slider › a commit back to the value before the
/// previews adds no step.
#[test]
fn a_commit_back_to_the_value_before_the_previews_adds_no_step() {
    let mut e = editor(vec![rect()]);
    click(&mut e, 480.0, 150.0);
    let steps = e.undo_count();
    preview(&mut e, 8.0);
    preview(&mut e, 12.0);
    style(&mut e, StyleChange::Radius(4.0));
    assert_eq!(get(&e, "R").radius, None);
    assert_eq!(e.undo_count(), steps);
}

// ------------------------------------------------------------------ no fill
//
// Spec `shapes`, "No fill makes a free shape transparent" (design D5): a shape with no fill is hit
// by its outline only, in a band of 4 screen pixels or half of its drawn stroke, and a region
// wholly inside it leaves it out.
mod no_fill {
    use super::*;
    use board_core::{Camera, Pt};

    fn transparent(mut s: Shape) -> Shape {
        s.no_fill = Some(true);
        s
    }

    fn rect_at_300() -> Shape {
        transparent(shape("R", "shapeRect", None, (300.0, 300.0, 160.0, 100.0)))
    }

    fn oval_at_300() -> Shape {
        transparent(shape("O", "shapeOval", None, (300.0, 300.0, 160.0, 100.0)))
    }

    /// Clicks a document point at the zoom of the camera.
    fn click_doc(e: &mut Editor, x: f64, y: f64) {
        let (sx, sy) = e.to_screen(x, y);
        click(e, sx, sy);
    }

    fn zoom(e: &mut Editor, zoom: f64) {
        e.set_camera(Camera {
            x: 0.0,
            y: 0.0,
            zoom,
        });
    }

    /// No fill makes a free shape transparent › A click inside a shape with no fill reaches the
    /// shape behind.
    #[test]
    fn a_click_inside_a_shape_with_no_fill_reaches_the_shape_behind() {
        let bar = shape("C", "crewBar", None, (250.0, 330.0, 452.0, 44.0));
        let mut e = editor(vec![bar, oval_at_300()]);
        click(&mut e, 380.0, 350.0);
        assert_eq!(sel(&e), vec!["C"]);
    }

    /// No fill makes a free shape transparent › A click inside a shape with no fill on an empty
    /// board selects nothing.
    #[test]
    fn a_click_inside_a_shape_with_no_fill_on_an_empty_board_selects_nothing() {
        let mut e = editor(vec![rect_at_300()]);
        click(&mut e, 380.0, 350.0);
        assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    }

    /// No fill makes a free shape transparent › A click on the outline selects a shape with no
    /// fill.
    #[test]
    fn a_click_on_the_outline_selects_a_shape_with_no_fill() {
        let mut e = editor(vec![rect_at_300()]);
        click(&mut e, 303.0, 350.0);
        assert_eq!(sel(&e), vec!["R"]);
        click(&mut e, 1000.0, 1000.0);
        assert!(sel(&e).is_empty());
        click(&mut e, 310.0, 350.0);
        assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    }

    /// No fill makes a free shape transparent › The outline band keeps its screen width at another
    /// zoom.
    #[test]
    fn the_outline_band_keeps_its_screen_width_at_another_zoom() {
        let mut e = editor(vec![rect_at_300()]);
        zoom(&mut e, 2.0);
        // 3 screen pixels inside the left edge are 1.5 document units at 200 %.
        click_doc(&mut e, 301.5, 350.0);
        assert_eq!(sel(&e), vec!["R"]);
        click(&mut e, 2000.0, 2000.0);
        assert!(sel(&e).is_empty());
        // 7 screen pixels inside are 3.5 units: outside the band of 4 screen pixels.
        click_doc(&mut e, 303.5, 350.0);
        assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    }

    /// No fill makes a free shape transparent › a thick stroke widens the band to half of its drawn
    /// width.
    #[test]
    fn a_thick_stroke_widens_the_band() {
        let mut r = rect_at_300();
        r.stroke_width = Some(5.0);
        let mut e = editor(vec![r]);
        zoom(&mut e, 4.0);
        // Half of the drawn stroke is 2.5 units, 10 screen pixels at 400 %: 9 screen pixels in hits.
        click_doc(&mut e, 302.25, 350.0);
        assert_eq!(sel(&e), vec!["R"]);
        click(&mut e, 5000.0, 5000.0);
        assert!(sel(&e).is_empty());
        // 12 screen pixels in (3 units) misses.
        click_doc(&mut e, 303.0, 350.0);
        assert!(sel(&e).is_empty(), "{:?}", sel(&e));
    }

    /// No fill makes a free shape transparent › a turned shape with no fill is hit on its turned
    /// outline.
    #[test]
    fn a_turned_shape_with_no_fill_is_hit_on_its_turned_outline() {
        // A rectangle of 160 by 100 turned by 90 degrees about (380, 350): its turned box runs from
        // x 330 to 430 and from y 270 to 430.
        let o = board_core::rotation::origin_about(Pt { x: 380.0, y: 350.0 }, 160.0, 100.0, 90.0);
        let mut r = rect_at_300();
        r.x = o.x;
        r.y = o.y;
        r.angle = Some(90.0);
        let mut e = editor(vec![r]);
        click(&mut e, 380.0, 350.0);
        assert!(
            sel(&e).is_empty(),
            "the middle is transparent: {:?}",
            sel(&e)
        );
        click(&mut e, 332.0, 350.0);
        assert_eq!(sel(&e), vec!["R"]);
    }

    /// No fill makes a free shape transparent › A rectangle inside a shape with no fill leaves it
    /// out.
    #[test]
    fn a_rectangle_inside_a_shape_with_no_fill_leaves_it_out() {
        let mut e = editor(vec![oval_at_300()]);
        drag(&mut e, (350.0, 330.0), (410.0, 370.0));
        assert!(sel(&e).is_empty(), "{:?}", sel(&e));
        assert_eq!(get(&e, "O").x, 300.0, "the oval did not move");
        drag(&mut e, (280.0, 330.0), (410.0, 370.0));
        assert_eq!(sel(&e), vec!["O"]);
    }

    /// No fill makes a free shape transparent › a shape with a fill is still hit inside
    /// (guard of the rule of "A free shape is hit on its whole filled figure").
    #[test]
    fn a_shape_with_a_fill_is_still_hit_inside() {
        let mut e = editor(vec![shape(
            "R",
            "shapeRect",
            None,
            (300.0, 300.0, 160.0, 100.0),
        )]);
        click(&mut e, 380.0, 350.0);
        assert_eq!(sel(&e), vec!["R"]);
    }
}

//! `board-interaction` / Selecting with a rectangle, Selecting with a lasso, and Escape during
//! either. Black-box tests on the editor with raw input, as the page forwards it: the region is
//! decided by the core, the selection is live, and nothing in the document ever changes.

mod common;

use board_core::{Brush, Camera, Delta, Editor, Input, Mods, Pt};
use common::*;

fn scene() -> Editor {
    editor(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
        shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
        shape("o1", "crewBar", Some("A"), (60.0, 230.0, 280.0, 30.0)),
        shape("f1", "crewBar", None, (700.0, 500.0, 100.0, 40.0)),
        shape("f2", "crewBar", None, (900.0, 500.0, 100.0, 40.0)),
    ])
}

fn ctrl() -> Mods {
    Mods {
        ctrl: true,
        ..Mods::default()
    }
}

fn shift_ctrl() -> Mods {
    Mods {
        shift: true,
        ctrl: true,
        ..Mods::default()
    }
}

fn press(e: &mut Editor, x: f64, y: f64, m: Mods) -> Delta {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    })
}

fn move_to(e: &mut Editor, x: f64, y: f64, m: Mods) -> Delta {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: m,
        t: 0.0,
    })
}

fn release(e: &mut Editor, x: f64, y: f64, m: Mods) -> Delta {
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    })
}

fn escape(e: &mut Editor) -> Delta {
    e.handle(Input::KeyDown {
        key: "Escape".to_owned(),
        mods: Mods::default(),
        t: 0.0,
    })
}

fn sorted(e: &Editor) -> Vec<String> {
    let mut s = sel(e);
    s.sort();
    s
}

fn select_a(e: &mut Editor) {
    click(e, 100.0, 200.0);
    assert_eq!(sel(e), ["A"]);
}

fn lasso_around_f1(e: &mut Editor, release_it: bool) {
    press(e, 680.0, 480.0, ctrl());
    for (x, y) in [(680.0, 560.0), (820.0, 560.0), (820.0, 480.0)] {
        move_to(e, x, y, ctrl());
    }
    if release_it {
        release(e, 820.0, 480.0, ctrl());
    }
}

// ------------------------------------------------------------------ the rectangle

#[test]
fn a_press_on_the_background_under_four_pixels_is_a_click_that_clears_the_selection() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 800.0, 650.0, mods());
    let d = move_to(&mut e, 803.0, 650.0, mods());
    assert_eq!(d.brush, None, "no rectangle under the threshold");
    release(&mut e, 803.0, 650.0, mods());
    assert!(sel(&e).is_empty());
}

#[test]
fn past_four_pixels_a_rectangle_is_drawn_between_the_press_and_the_pointer() {
    let mut e = scene();
    press(&mut e, 800.0, 650.0, mods());
    let d = move_to(&mut e, 900.0, 710.0, mods());
    assert_eq!(
        d.brush,
        Some(Brush::Rect {
            x: 800.0,
            y: 650.0,
            w: 100.0,
            h: 60.0,
            additive: false,
            tip: Pt { x: 900.0, y: 710.0 },
        })
    );
}

#[test]
fn the_rectangle_is_drawn_whichever_way_it_is_dragged() {
    let mut e = scene();
    press(&mut e, 900.0, 710.0, mods());
    let d = move_to(&mut e, 800.0, 650.0, mods());
    assert_eq!(
        d.brush,
        Some(Brush::Rect {
            x: 800.0,
            y: 650.0,
            w: 100.0,
            h: 60.0,
            additive: false,
            tip: Pt { x: 800.0, y: 650.0 },
        })
    );
}

#[test]
fn the_rectangle_selects_the_shapes_it_crosses_and_wraps() {
    let mut e = scene();
    // Across the outlines of A and B only, at mid height.
    drag(&mut e, (250.0, 40.0), (550.0, 60.0));
    assert!(sel(&e).is_empty(), "above both Bases");
    drag(&mut e, (150.0, 90.0), (650.0, 110.0));
    assert_eq!(sorted(&e), ["A", "B"]);
    // A rectangle that contains a whole bar and a whole Base.
    drag(&mut e, (480.0, 80.0), (730.0, 320.0));
    assert_eq!(sorted(&e), ["B"]);
    drag(&mut e, (680.0, 480.0), (820.0, 560.0));
    assert_eq!(sorted(&e), ["f1"]);
}

#[test]
fn a_rectangle_inside_a_base_selects_members_and_not_the_base() {
    let mut e = scene();
    // With Shift held at the press (the inside of a Base belongs to the Base, and Shift starts a
    // rectangle anywhere), from an empty point inside the ellipse, over both bars, without
    // crossing the outline.
    press(&mut e, 140.0, 130.0, shift());
    move_to(&mut e, 260.0, 245.0, mods());
    release(&mut e, 260.0, 245.0, mods());
    assert_eq!(sorted(&e), ["m1", "o1"]);
}

#[test]
fn a_rectangle_reaches_the_overhanging_part_of_a_member() {
    let mut e = scene();
    // Outside the ellipse and outside every bar at the press, over the overhang of o1 at the end.
    drag(&mut e, (50.0, 270.0), (80.0, 245.0));
    assert_eq!(sel(&e), ["o1"]);
}

#[test]
fn the_selection_is_live_and_a_shape_leaves_it_when_the_rectangle_retreats() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, mods());
    move_to(&mut e, 820.0, 560.0, mods());
    assert_eq!(sel(&e), ["f1"], "selected before the release");
    let d = move_to(&mut e, 690.0, 490.0, mods());
    assert!(sel(&e).is_empty(), "the rectangle no longer touches it");
    assert!(d.selection.is_empty());
    move_to(&mut e, 820.0, 560.0, mods());
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn the_selection_stays_after_the_release_and_the_rectangle_goes() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, mods());
    let live = move_to(&mut e, 820.0, 560.0, mods());
    assert!(live.brush.is_some());
    let d = release(&mut e, 820.0, 560.0, mods());
    assert_eq!(sel(&e), ["f1"]);
    assert_eq!(d.brush, None);
}

#[test]
fn a_rectangle_replaces_the_selection() {
    let mut e = scene();
    select_a(&mut e);
    drag(&mut e, (680.0, 480.0), (820.0, 560.0));
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn shift_at_the_press_keeps_the_previous_selection() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 680.0, 480.0, shift());
    // Shift is read at the press only: the moves and the release carry none.
    move_to(&mut e, 820.0, 560.0, mods());
    release(&mut e, 820.0, 560.0, mods());
    assert_eq!(sorted(&e), ["A", "f1"]);
}

#[test]
fn shift_added_after_the_press_does_not_extend() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 680.0, 480.0, mods());
    move_to(&mut e, 820.0, 560.0, shift());
    release(&mut e, 820.0, 560.0, shift());
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn with_shift_the_shapes_of_before_stay_when_the_rectangle_leaves_the_others() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 680.0, 480.0, shift());
    move_to(&mut e, 820.0, 560.0, mods());
    move_to(&mut e, 690.0, 490.0, mods());
    assert_eq!(sel(&e), ["A"], "only the shapes of the rectangle left");
}

#[test]
fn a_rectangle_over_nothing_clears_the_selection() {
    let mut e = scene();
    select_a(&mut e);
    drag(&mut e, (1100.0, 700.0), (1200.0, 760.0));
    assert!(sel(&e).is_empty());
}

#[test]
fn the_threshold_and_the_rectangle_are_exact_at_two_hundred_percent() {
    let mut e = scene();
    e.set_camera(Camera {
        x: 0.0,
        y: 0.0,
        zoom: 2.0,
    });
    // 3 screen pixels are 1.5 document units: still a click.
    let screen = |x: f64, y: f64| (x * 2.0, y * 2.0);
    let (px, py) = screen(680.0, 480.0);
    press(&mut e, px, py, mods());
    let d = move_to(&mut e, px + 3.0, py, mods());
    assert_eq!(d.brush, None);
    release(&mut e, px + 3.0, py, mods());
    // 5 screen pixels start a rectangle.
    press(&mut e, px, py, mods());
    let d = move_to(&mut e, px + 5.0, py, mods());
    assert!(d.brush.is_some());
    release(&mut e, px + 5.0, py, mods());
    // A rectangle that covers f1 on the screen selects it, f2 beyond it is not selected.
    let (ex, ey) = screen(820.0, 560.0);
    drag(&mut e, (px, py), (ex, ey));
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn a_rectangle_is_drawn_in_document_coordinates_at_any_zoom() {
    let mut e = scene();
    e.set_camera(Camera {
        x: 100.0,
        y: 50.0,
        zoom: 2.0,
    });
    // Screen (20, 20) is the document point (110, 60).
    press(&mut e, 20.0, 20.0, mods());
    let d = move_to(&mut e, 120.0, 100.0, mods());
    assert_eq!(
        d.brush,
        Some(Brush::Rect {
            x: 110.0,
            y: 60.0,
            w: 50.0,
            h: 40.0,
            additive: false,
            tip: Pt { x: 160.0, y: 100.0 },
        })
    );
}

#[test]
fn selecting_with_a_rectangle_moves_nothing_and_adds_no_history() {
    let mut e = scene();
    let before = e.document().clone();
    drag(&mut e, (90.0, 90.0), (310.0, 310.0));
    drag(&mut e, (680.0, 480.0), (820.0, 560.0));
    assert_eq!(e.document(), &before);
    assert_eq!((e.undo_count(), e.redo_count()), (0, 0));
}

// ------------------------------------------------------------------ the lasso

#[test]
fn control_at_the_press_draws_a_lasso_and_no_rectangle() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, ctrl());
    move_to(&mut e, 680.0, 560.0, ctrl());
    let d = move_to(&mut e, 820.0, 560.0, ctrl());
    let Some(Brush::Lasso { points, .. }) = d.brush else {
        panic!("a lasso is drawn");
    };
    assert_eq!(points.first().map(|p| (p.x, p.y)), Some((680.0, 480.0)));
    assert_eq!(points.last().map(|p| (p.x, p.y)), Some((820.0, 560.0)));
}

#[test]
fn the_lasso_selects_the_shapes_it_encloses_and_not_the_others() {
    let mut e = scene();
    lasso_around_f1(&mut e, true);
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn the_lasso_selects_a_base_it_crosses_without_enclosing_it() {
    let mut e = scene();
    press(&mut e, 40.0, 150.0, ctrl());
    move_to(&mut e, 150.0, 90.0, ctrl());
    move_to(&mut e, 200.0, 150.0, ctrl());
    release(&mut e, 200.0, 150.0, ctrl());
    assert_eq!(sorted(&e), ["A"]);
}

#[test]
fn the_loop_decides_and_not_its_bounding_box() {
    let mut e = editor(vec![
        shape("b1", "crewBar", None, (700.0, 500.0, 50.0, 50.0)),
        shape("b2", "crewBar", None, (800.0, 560.0, 50.0, 50.0)),
    ]);
    // An L whose box also holds b2, in the notch of the L.
    let l = [
        (680.0, 480.0),
        (780.0, 480.0),
        (780.0, 520.0),
        (720.0, 520.0),
        (720.0, 680.0),
        (900.0, 680.0),
        (900.0, 700.0),
        (680.0, 700.0),
    ];
    press(&mut e, l[0].0, l[0].1, ctrl());
    for &(x, y) in &l[1..] {
        move_to(&mut e, x, y, ctrl());
    }
    release(&mut e, 680.0, 700.0, ctrl());
    assert_eq!(sel(&e), ["b1"]);
}

#[test]
fn a_lasso_inside_a_base_selects_its_members_and_not_the_base() {
    let mut e = scene();
    press(&mut e, 140.0, 130.0, ctrl());
    for (x, y) in [(260.0, 130.0), (260.0, 215.0), (140.0, 215.0)] {
        move_to(&mut e, x, y, ctrl());
    }
    release(&mut e, 140.0, 215.0, ctrl());
    assert_eq!(sel(&e), ["m1"]);
}

#[test]
fn the_lasso_is_closed_by_a_straight_line_from_the_pointer_to_the_press() {
    let mut e = editor(vec![
        shape("b1", "crewBar", None, (700.0, 500.0, 50.0, 50.0)),
        // Below the line that closes the loop, inside the box of the path.
        shape("b3", "crewBar", None, (680.0, 540.0, 30.0, 30.0)),
    ]);
    press(&mut e, 680.0, 480.0, ctrl());
    move_to(&mut e, 780.0, 480.0, ctrl());
    move_to(&mut e, 780.0, 560.0, ctrl());
    assert_eq!(sel(&e), ["b1"]);
}

#[test]
fn the_lasso_selection_is_live_and_a_lasso_replaces_the_selection() {
    let mut e = scene();
    select_a(&mut e);
    lasso_around_f1(&mut e, false);
    assert_eq!(sel(&e), ["f1"], "selected before the release, A replaced");
    release(&mut e, 820.0, 480.0, ctrl());
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn shift_and_control_at_the_press_keep_the_previous_selection_with_a_lasso() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 680.0, 480.0, shift_ctrl());
    for (x, y) in [(680.0, 560.0), (820.0, 560.0), (820.0, 480.0)] {
        move_to(&mut e, x, y, mods());
    }
    release(&mut e, 820.0, 480.0, mods());
    assert_eq!(sorted(&e), ["A", "f1"]);
}

#[test]
fn releasing_control_during_the_gesture_changes_nothing() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, ctrl());
    move_to(&mut e, 680.0, 560.0, mods());
    let d = move_to(&mut e, 820.0, 560.0, mods());
    assert!(
        matches!(d.brush, Some(Brush::Lasso { .. })),
        "{:?}",
        d.brush
    );
    move_to(&mut e, 820.0, 480.0, mods());
    release(&mut e, 820.0, 480.0, mods());
    assert_eq!(sel(&e), ["f1"]);
}

#[test]
fn control_pressed_after_the_press_does_not_turn_a_rectangle_into_a_lasso() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, mods());
    let d = move_to(&mut e, 820.0, 560.0, ctrl());
    assert!(matches!(d.brush, Some(Brush::Rect { .. })), "{:?}", d.brush);
}

#[test]
fn a_control_press_on_a_shape_starts_a_lasso() {
    let mut e = scene();
    press(&mut e, 100.0, 200.0, ctrl());
    let d = move_to(&mut e, 140.0, 200.0, ctrl());
    assert!(
        matches!(d.brush, Some(Brush::Lasso { .. })),
        "{:?}",
        d.brush
    );
    release(&mut e, 140.0, 200.0, ctrl());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn a_control_click_on_the_background_clears_the_selection() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 800.0, 650.0, ctrl());
    let d = move_to(&mut e, 803.0, 650.0, ctrl());
    assert_eq!(d.brush, None);
    release(&mut e, 803.0, 650.0, ctrl());
    assert!(sel(&e).is_empty());
}

#[test]
fn selecting_with_a_lasso_moves_nothing_and_adds_no_history() {
    let mut e = scene();
    let before = e.document().clone();
    lasso_around_f1(&mut e, true);
    assert_eq!(e.document(), &before);
    assert_eq!((e.undo_count(), e.redo_count()), (0, 0));
}

#[test]
fn a_long_slow_lasso_stays_within_the_cap_of_the_path() {
    let mut e = scene();
    press(&mut e, 600.0, 600.0, ctrl());
    let mut last = None;
    for i in 0..4_000 {
        let a = f64::from(i) * 0.05;
        last = Some(move_to(
            &mut e,
            600.0 + a.cos() * 300.0,
            600.0 + a.sin() * 300.0,
            ctrl(),
        ));
    }
    let Some(Brush::Lasso { points, .. }) = last.and_then(|d| d.brush) else {
        panic!("a lasso is drawn");
    };
    assert!(
        points.len() <= board_core::brush::MAX_POINTS + 1,
        "{}",
        points.len()
    );
}

// ------------------------------------------------------------------ Escape

#[test]
fn escape_during_a_rectangle_gives_the_selection_of_before_the_press_back() {
    let mut e = scene();
    select_a(&mut e);
    press(&mut e, 680.0, 480.0, mods());
    move_to(&mut e, 820.0, 560.0, mods());
    assert_eq!(sel(&e), ["f1"]);
    let d = escape(&mut e);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(d.brush, None);
    release(&mut e, 820.0, 560.0, mods());
    assert_eq!(sel(&e), ["A"]);
}

#[test]
fn escape_during_a_lasso_gives_the_selection_of_before_the_press_back() {
    let mut e = scene();
    select_a(&mut e);
    lasso_around_f1(&mut e, false);
    assert_eq!(sel(&e), ["f1"]);
    let d = escape(&mut e);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(d.brush, None);
    release(&mut e, 820.0, 480.0, ctrl());
    assert_eq!(sel(&e), ["A"]);
}

#[test]
fn moves_after_escape_select_nothing() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, mods());
    move_to(&mut e, 700.0, 500.0, mods());
    escape(&mut e);
    let d = move_to(&mut e, 820.0, 560.0, mods());
    assert_eq!(d.brush, None);
    assert!(sel(&e).is_empty());
    release(&mut e, 820.0, 560.0, mods());
    assert!(sel(&e).is_empty());
}

#[test]
fn a_new_press_after_an_escaped_brush_starts_a_new_gesture() {
    let mut e = scene();
    press(&mut e, 680.0, 480.0, mods());
    move_to(&mut e, 700.0, 500.0, mods());
    escape(&mut e);
    release(&mut e, 700.0, 500.0, mods());
    drag(&mut e, (680.0, 480.0), (820.0, 560.0));
    assert_eq!(sel(&e), ["f1"]);
}

//! `shape-resize`: eight handles, the modifiers, cancel, the minimum size (rich-post-it, spec
//! `shape-resize`). Black-box tests on the public surface of the editor, with raw input.

mod common;

use board_core::{Camera, Delta, Editor, Input, Mods};
use common::*;

#[derive(Clone, Copy, Debug)]
enum H {
    Tl,
    T,
    Tr,
    R,
    Br,
    B,
    Bl,
    L,
}

const ALL: [H; 8] = [H::Tl, H::T, H::Tr, H::R, H::Br, H::B, H::Bl, H::L];

/// A post-it at 100, 100, 200 by 200.
fn world() -> Editor {
    editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 200.0),
    )])
}

/// A post-it selected by a click, at zoom 1.
fn selected() -> Editor {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    e
}

/// A box as `(x, y, w, h)`.
type Box4 = (f64, f64, f64, f64);

fn box_of(e: &Editor, id: &str) -> Box4 {
    let s = get(e, id);
    (s.x, s.y, s.w, s.h)
}

/// The screen position of a handle of a box drawn at the camera of the editor.
fn handle(e: &Editor, h: H, b: Box4) -> (f64, f64) {
    let (x, y, w, hh) = b;
    let (px, py) = match h {
        H::Tl => (x, y),
        H::T => (x + w / 2.0, y),
        H::Tr => (x + w, y),
        H::R => (x + w, y + hh / 2.0),
        H::Br => (x + w, y + hh),
        H::B => (x + w / 2.0, y + hh),
        H::Bl => (x, y + hh),
        H::L => (x, y + hh / 2.0),
    };
    e.to_screen(px, py)
}

fn with(shift: bool, alt: bool) -> Mods {
    Mods {
        shift,
        alt,
        ..Mods::default()
    }
}

fn move_with(e: &mut Editor, x: f64, y: f64, m: Mods) -> Delta {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: m,
        t: 0.0,
    })
}

/// Press on a handle, move in steps by an offset in screen pixels, with modifiers, and keep the
/// button down.
fn grab_and_move(e: &mut Editor, h: H, offset: (f64, f64), m: Mods) {
    let b = box_of(e, "P");
    let (x, y) = handle(e, h, b);
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
    for i in 1..=10 {
        let t = f64::from(i) / 10.0;
        move_with(e, x + offset.0 * t, y + offset.1 * t, m);
    }
}

fn release_at(e: &mut Editor, h: H, offset: (f64, f64), b: Box4, m: Mods) {
    let (x, y) = handle(e, h, b);
    e.handle(Input::PointerUp {
        x: x + offset.0,
        y: y + offset.1,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

/// The whole gesture: press the handle, move, release.
fn resize(e: &mut Editor, h: H, offset: (f64, f64), m: Mods) {
    let before = box_of(e, "P");
    grab_and_move(e, h, offset, m);
    release_at(e, h, offset, before, m);
}

fn approx(a: Box4, b: Box4) {
    for (i, (x, y)) in [(a.0, b.0), (a.1, b.1), (a.2, b.2), (a.3, b.3)]
        .into_iter()
        .enumerate()
    {
        assert!((x - y).abs() < 1e-6, "field {i}: {a:?} vs {b:?}");
    }
}

fn zoom_to(e: &mut Editor, zoom: f64) {
    e.set_camera(Camera {
        x: 0.0,
        y: 0.0,
        zoom,
    });
}

// ---------------------------------------------------------------- Eight handles on a selected resizable shape

#[test]
fn a_selected_post_it_shows_handles_and_nothing_else_does() {
    let mut e = world();
    let d = e.handle(Input::PointerDown {
        x: 200.0,
        y: 200.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(!d.handles, "while the press is down");
    let d = e.handle(Input::PointerUp {
        x: 200.0,
        y: 200.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(d.handles);
}

#[test]
fn a_base_of_any_type_shows_handles() {
    let kinds = [
        "base",
        "baseStronglyAligned",
        "baseLooselyAligned",
        "baseFullySegregated",
    ];
    for (i, kind) in kinds.into_iter().enumerate() {
        let left = 100.0 + 300.0 * i as f64;
        let mut e = editor(vec![shape("A", kind, None, (left, 100.0, 200.0, 200.0))]);
        down(&mut e, left, 200.0);
        let d = e.handle(Input::PointerUp {
            x: left,
            y: 200.0,
            button: 0,
            mods: mods(),
            t: 0.0,
        });
        assert_eq!(sel(&e), ["A"], "{kind}");
        assert!(d.handles, "{kind}");
    }
}

#[test]
fn a_press_where_a_handle_is_on_a_base_resizes_it() {
    let mut e = editor(vec![shape("A", "base", None, (100.0, 100.0, 200.0, 200.0))]);
    // The Base opts in through its definition: once selected it offers its handles, and a press
    // on the right one resizes it instead of moving it.
    click(&mut e, 100.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    drag(&mut e, (300.0, 200.0), (350.0, 240.0));
    assert_eq!(box_of(&e, "A"), (100.0, 100.0, 250.0, 200.0));
}

#[test]
fn several_selected_shapes_show_no_handles() {
    let mut e = editor(vec![
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
        shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
    ]);
    click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    let d = e.handle(Input::KeyUp {
        key: "x".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(!d.handles);
    // A press where the corner of P would be moves nothing in size.
    drag(&mut e, (300.0, 300.0), (330.0, 340.0));
    assert_eq!(get(&e, "P").w, 200.0);
}

#[test]
fn a_drag_hides_the_handles_and_they_come_back_after() {
    let mut e = selected();
    down(&mut e, 200.0, 200.0);
    let d = e.handle(Input::PointerMove {
        x: 260.0,
        y: 240.0,
        mods: mods(),
        t: 0.0,
    });
    assert!(!d.handles);
    let d = e.handle(Input::PointerUp {
        x: 260.0,
        y: 240.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(d.handles);
}

/// The outward direction of a handle, as -1, 0 or 1 on each axis.
fn outward(h: H) -> (f64, f64) {
    match h {
        H::Tl => (-1.0, -1.0),
        H::T => (0.0, -1.0),
        H::Tr => (1.0, -1.0),
        H::R => (1.0, 0.0),
        H::Br => (1.0, 1.0),
        H::B => (0.0, 1.0),
        H::Bl => (-1.0, 1.0),
        H::L => (-1.0, 0.0),
    }
}

#[test]
fn a_press_on_each_handle_starts_a_resize_after_four_pixels_and_not_before() {
    for h in ALL {
        let mut e = selected();
        let before = box_of(&e, "P");
        let (x, y) = handle(&e, h, before);
        let (dx, dy) = outward(h);
        // Two pixels on each axis (under three for a corner): still a press.
        down(&mut e, x, y);
        mv(&mut e, x + dx * 2.0, y + dy * 2.0);
        assert_eq!(box_of(&e, "P"), before, "{h:?} after 2 pixels");
        // Then well past four: the shape changes.
        mv(&mut e, x + dx * 6.0, y + dy * 6.0);
        assert_ne!(box_of(&e, "P"), before, "{h:?} after 6 pixels");
        up(&mut e, x + dx * 6.0, y + dy * 6.0);
    }
}

#[test]
fn a_press_on_a_handle_released_before_four_pixels_changes_nothing() {
    let mut e = selected();
    let before = box_of(&e, "P");
    let steps = e.undo_count();
    let (x, y) = handle(&e, H::Br, before);
    down(&mut e, x, y);
    mv(&mut e, x + 2.0, y + 2.0);
    up(&mut e, x + 2.0, y + 2.0);
    assert_eq!(box_of(&e, "P"), before);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn a_corner_wins_over_an_edge_on_a_post_it_that_is_tiny_on_the_screen() {
    let mut e = editor(vec![shape("P", "postIt", None, (100.0, 100.0, 60.0, 60.0))]);
    zoom_to(&mut e, 0.05);
    let (cx, cy) = e.to_screen(130.0, 130.0);
    // Select it with a press at its middle (the whole surface is hit).
    click(&mut e, cx, cy);
    assert_eq!(sel(&e), ["P"]);
    // Next to the top left corner of a 3 pixel box: the top edge and the left edge handles are
    // within six pixels too.
    let (tx, ty) = e.to_screen(100.0, 100.0);
    down(&mut e, tx + 0.2, ty + 0.2);
    mv(&mut e, tx - 40.0, ty - 40.0);
    up(&mut e, tx - 40.0, ty - 40.0);
    let b = box_of(&e, "P");
    assert!(b.2 > 60.0 && b.3 > 60.0, "{b:?}: both sides must change");
}

// ---------------------------------------------------------------- Dragging a handle resizes the shape

#[test]
fn the_opposite_corner_or_edge_stays_where_it_is() {
    // (handle, offset in pixels, expected box from 100, 100, 200 by 200)
    let cases: [(H, (f64, f64), Box4); 8] = [
        (H::Br, (100.0, 60.0), (100.0, 100.0, 300.0, 260.0)),
        (H::Tl, (-30.0, -20.0), (70.0, 80.0, 230.0, 220.0)),
        (H::Tr, (50.0, -40.0), (100.0, 60.0, 250.0, 240.0)),
        (H::Bl, (-10.0, 25.0), (90.0, 100.0, 210.0, 225.0)),
        (H::T, (0.0, -40.0), (100.0, 60.0, 200.0, 240.0)),
        (H::B, (0.0, 15.0), (100.0, 100.0, 200.0, 215.0)),
        (H::L, (-30.0, 0.0), (70.0, 100.0, 230.0, 200.0)),
        (H::R, (45.0, 0.0), (100.0, 100.0, 245.0, 200.0)),
    ];
    for (h, offset, want) in cases {
        let mut e = selected();
        resize(&mut e, h, offset, mods());
        approx(box_of(&e, "P"), want);
    }
}

#[test]
fn an_edge_handle_changes_one_side_only() {
    let mut e = selected();
    // Cross movement on an edge handle is ignored.
    resize(&mut e, H::T, (60.0, -40.0), mods());
    approx(box_of(&e, "P"), (100.0, 60.0, 200.0, 240.0));
}

#[test]
fn the_size_follows_the_pointer_exactly_at_other_zooms() {
    for (zoom, grow) in [(2.0, 50.0), (0.5, 200.0)] {
        let mut e = world();
        zoom_to(&mut e, zoom);
        let (cx, cy) = e.to_screen(200.0, 200.0);
        click(&mut e, cx, cy);
        resize(&mut e, H::Br, (100.0, 100.0), mods());
        approx(box_of(&e, "P"), (100.0, 100.0, 200.0 + grow, 200.0 + grow));
    }
}

#[test]
fn a_resize_does_not_change_the_selection() {
    let mut e = selected();
    resize(&mut e, H::Br, (40.0, 40.0), mods());
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn a_resize_does_not_flip_the_shape() {
    let mut e = selected();
    resize(&mut e, H::R, (-600.0, 0.0), mods());
    approx(box_of(&e, "P"), (100.0, 100.0, 60.0, 200.0));
    let mut e = selected();
    resize(&mut e, H::Tl, (500.0, 500.0), mods());
    approx(box_of(&e, "P"), (240.0, 240.0, 60.0, 60.0));
}

#[test]
fn the_minimum_size_is_sixty_by_sixty() {
    let mut e = selected();
    resize(&mut e, H::Br, (-900.0, -900.0), mods());
    approx(box_of(&e, "P"), (100.0, 100.0, 60.0, 60.0));
}

#[test]
fn a_resized_post_it_may_overlap_anything() {
    let mut e = editor(vec![
        shape("A", "base", None, (400.0, 100.0, 200.0, 200.0)),
        shape("M", "crewBar", Some("A"), (450.0, 180.0, 100.0, 40.0)),
        shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
    ]);
    click(&mut e, 150.0, 150.0);
    resize(&mut e, H::Br, (400.0, 100.0), mods());
    approx(box_of(&e, "P"), (100.0, 100.0, 600.0, 300.0));
    assert_eq!(box_of(&e, "A"), (400.0, 100.0, 200.0, 200.0));
    assert_eq!(box_of(&e, "M"), (450.0, 180.0, 100.0, 40.0));
}

// ---------------------------------------------------------------- Modifier keys while resizing

fn wide() -> Editor {
    let mut e = editor(vec![shape(
        "P",
        "postIt",
        None,
        (100.0, 100.0, 200.0, 100.0),
    )]);
    click(&mut e, 200.0, 150.0);
    e
}

#[test]
fn shift_keeps_the_ratio_on_a_corner() {
    let mut e = wide();
    resize(&mut e, H::Br, (100.0, 10.0), with(true, false));
    let (x, y, w, h) = box_of(&e, "P");
    assert!((x - 100.0).abs() < 1e-9 && (y - 100.0).abs() < 1e-9);
    assert!((w / h - 2.0).abs() < 1e-9, "{w} by {h}");
    assert!(w > 200.0);
}

#[test]
fn alt_resizes_from_the_center() {
    let mut e = wide();
    resize(&mut e, H::R, (40.0, 0.0), with(false, true));
    approx(box_of(&e, "P"), (60.0, 100.0, 280.0, 100.0));
}

#[test]
fn shift_and_alt_together_keep_the_ratio_and_the_center() {
    let mut e = wide();
    resize(&mut e, H::Br, (60.0, 30.0), with(true, true));
    let (x, y, w, h) = box_of(&e, "P");
    assert!((w / h - 2.0).abs() < 1e-9, "{w} by {h}");
    assert!((x + w / 2.0 - 200.0).abs() < 1e-9, "center x");
    assert!((y + h / 2.0 - 150.0).abs() < 1e-9, "center y");
}

#[test]
fn shift_has_no_effect_on_an_edge() {
    let mut e = wide();
    resize(&mut e, H::B, (0.0, 50.0), with(true, false));
    approx(box_of(&e, "P"), (100.0, 100.0, 200.0, 150.0));
}

#[test]
fn a_modifier_pressed_in_the_middle_applies_from_then_on() {
    let mut e = wide();
    let before = box_of(&e, "P");
    let (x, y) = handle(&e, H::Br, before);
    down(&mut e, x, y);
    for i in 1..=5 {
        let t = f64::from(i) / 5.0;
        move_with(&mut e, x + 100.0 * t, y + 10.0 * t, mods());
    }
    // Free so far: the ratio has changed.
    let (_, _, w, h) = box_of(&e, "P");
    assert!((w / h - 2.0).abs() > 0.1);
    for i in 1..=5 {
        let t = f64::from(i) / 5.0;
        move_with(&mut e, x + 100.0 + 5.0 * t, y + 10.0, with(true, false));
    }
    up(&mut e, x + 105.0, y + 10.0);
    let (_, _, w, h) = box_of(&e, "P");
    assert!((w / h - 2.0).abs() < 1e-9, "{w} by {h}");
}

// ---------------------------------------------------------------- Escape cancels a resize

#[test]
fn escape_restores_the_size_and_the_rest_of_the_gesture_does_nothing() {
    let mut e = selected();
    let before = box_of(&e, "P");
    let steps = e.undo_count();
    grab_and_move(&mut e, H::Br, (80.0, 80.0), mods());
    assert_ne!(box_of(&e, "P"), before);
    key(&mut e, "Escape", mods());
    assert_eq!(box_of(&e, "P"), before);
    mv(&mut e, 500.0, 500.0);
    assert_eq!(box_of(&e, "P"), before);
    up(&mut e, 500.0, 500.0);
    assert_eq!(box_of(&e, "P"), before);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn a_canceled_resize_keeps_the_redo_stack() {
    let mut e = world();
    drag(&mut e, (200.0, 200.0), (260.0, 220.0));
    key(&mut e, "z", accel());
    assert_eq!(e.redo_count(), 1);
    click(&mut e, 200.0, 200.0);
    // The click above ended in a selection, not in a step, so redo is still there.
    grab_and_move(&mut e, H::Br, (50.0, 50.0), mods());
    key(&mut e, "Escape", mods());
    up(&mut e, 400.0, 400.0);
    assert_eq!(e.redo_count(), 1);
}

// ---------------------------------------------------------------- One step per gesture

#[test]
fn a_completed_resize_is_one_step_and_undo_and_redo_are_exact() {
    let mut e = selected();
    let before = box_of(&e, "P");
    let steps = e.undo_count();
    resize(&mut e, H::Tl, (-33.3, -17.7), mods());
    let after = box_of(&e, "P");
    assert_eq!(e.undo_count(), steps + 1);
    key(&mut e, "z", accel());
    assert_eq!(box_of(&e, "P"), before);
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(box_of(&e, "P"), after);
}

#[test]
fn a_resize_that_changed_nothing_records_nothing() {
    let mut e = selected();
    let steps = e.undo_count();
    // Out and back to the start.
    let b = box_of(&e, "P");
    let (x, y) = handle(&e, H::Br, b);
    down(&mut e, x, y);
    mv(&mut e, x + 60.0, y + 60.0);
    mv(&mut e, x, y);
    up(&mut e, x, y);
    assert_eq!(box_of(&e, "P"), b);
    assert_eq!(e.undo_count(), steps);
}

// ---------------------------------------------------------------- The text raises the minimum

fn measured(e: &mut Editor, width: f64, min_height: f64) {
    e.handle(Input::TextMeasured {
        id: "P".to_owned(),
        width,
        min_height,
        t: 0.0,
    });
}

#[test]
fn a_text_measure_raises_the_minimum_height_and_keeps_the_opposite_edge() {
    let mut e = selected();
    // Drag the bottom handle up: the measure says the text needs 150 at this width.
    grab_and_move(&mut e, H::B, (0.0, -150.0), mods());
    // Held at the 60 of the kind until the page says more.
    approx(box_of(&e, "P"), (100.0, 100.0, 200.0, 60.0));
    measured(&mut e, 200.0, 150.0);
    approx(box_of(&e, "P"), (100.0, 100.0, 200.0, 150.0));
    // Further movement keeps the limit.
    let (x, y) = handle(&e, H::B, (100.0, 100.0, 200.0, 150.0));
    mv(&mut e, x, y - 300.0);
    approx(box_of(&e, "P"), (100.0, 100.0, 200.0, 150.0));
    up(&mut e, x, y - 300.0);
    approx(box_of(&e, "P"), (100.0, 100.0, 200.0, 150.0));
}

#[test]
fn a_text_measure_keeps_the_bottom_edge_when_the_top_handle_is_dragged() {
    let mut e = selected();
    grab_and_move(&mut e, H::T, (0.0, 190.0), mods());
    // Dragged down by 190 the box would be 10 high: it is held at 60.
    approx(box_of(&e, "P"), (100.0, 240.0, 200.0, 60.0));
    measured(&mut e, 200.0, 180.0);
    approx(box_of(&e, "P"), (100.0, 120.0, 200.0, 180.0));
    up(&mut e, 200.0, 290.0);
}

#[test]
fn a_measure_for_another_width_is_ignored() {
    let mut e = selected();
    grab_and_move(&mut e, H::B, (0.0, -150.0), mods());
    let before = box_of(&e, "P");
    measured(&mut e, 999.0, 500.0);
    assert_eq!(box_of(&e, "P"), before);
    up(&mut e, 200.0, 250.0);
}

#[test]
fn a_measure_outside_a_resize_changes_nothing() {
    let mut e = selected();
    let before = box_of(&e, "P");
    measured(&mut e, 200.0, 500.0);
    assert_eq!(box_of(&e, "P"), before);
}

// ------------------------------------ the whole tree of a container (nested-copy-resize)

/// The Turf `T` (100, 100, 200, 100) holds the bar `B`, which holds the avatar `V` and the bar
/// `C`: the tree a resize of a container scales, at depth two.
fn turf_tree() -> Editor {
    editor(vec![
        shape("T", "turf", None, (100.0, 100.0, 200.0, 100.0)),
        shape("B", "crewBar", Some("T"), (150.0, 120.0, 80.0, 40.0)),
        shape("V", "avatar", Some("B"), (170.0, 130.0, 20.0, 20.0)),
        shape("C", "crewBar", Some("B"), (160.0, 135.0, 60.0, 40.0)),
    ])
}

/// Selects the Turf of `turf_tree` away from the shapes it holds, with the guides off so that
/// nothing but the scaling decides where the tree goes.
fn selected_turf() -> Editor {
    let mut e = turf_tree();
    guides_off(&mut e);
    click(&mut e, 280.0, 110.0);
    assert_eq!(sel(&e), ["T"]);
    e
}

/// The bottom right corner of the Turf of `turf_tree` doubles both sides: 200 by 100 becomes 300
/// by 150, so both factors are 1.5.
fn double_the_turf(e: &mut Editor) {
    drag(e, (300.0, 200.0), (400.0, 250.0));
    assert_eq!(box_of(e, "T"), (100.0, 100.0, 300.0, 150.0));
}

#[test]
fn a_descendant_two_levels_down_takes_both_factors_of_the_container() {
    let mut e = selected_turf();
    double_the_turf(&mut e);
    // The bar the bar holds follows the Turf, and the bar inside it too.
    assert_eq!(box_of(&e, "B"), (175.0, 130.0, 120.0, 60.0));
    assert_eq!(box_of(&e, "C"), (190.0, 152.5, 90.0, 60.0));
}

#[test]
fn a_descendant_that_cannot_be_resized_keeps_its_box_and_scales_its_center() {
    let mut e = selected_turf();
    double_the_turf(&mut e);
    // The avatar is still 20 by 20; its center was 80 across and 40 down from the Turf, so it is
    // at 120 across and 60 down from it.
    assert_eq!(box_of(&e, "V"), (210.0, 150.0, 20.0, 20.0));
}

#[test]
fn a_descendant_at_its_minimum_keeps_the_minimum_with_its_scaled_center() {
    // The Turf holds a wide bar; shrunk to the minimum of its kind, both factors are far below 1.
    let mut e = editor(vec![
        shape("T", "turf", None, (100.0, 100.0, 200.0, 100.0)),
        shape("M", "crewBar", Some("T"), (150.0, 120.0, 100.0, 40.0)),
    ]);
    guides_off(&mut e);
    click(&mut e, 280.0, 110.0);
    assert_eq!(sel(&e), ["T"]);
    drag(&mut e, (300.0, 200.0), (-300.0, -300.0));
    assert_eq!(box_of(&e, "T"), (100.0, 100.0, 40.0, 40.0));
    // The factors are 0.2 across and 0.4 down: the bar would be 20 by 16, so it keeps the minimum
    // of its kind and its center is the scaled one.
    assert_eq!(box_of(&e, "M"), (100.0, 96.0, 40.0, 40.0));
}

#[test]
fn a_container_resize_is_one_step_with_every_shape_it_scales() {
    let mut e = selected_turf();
    let before = ["T", "B", "C", "V"].map(|id| box_of(&e, id));
    double_the_turf(&mut e);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(["T", "B", "C", "V"].map(|id| box_of(&e, id)), before);
}

#[test]
fn escape_restores_a_container_and_its_whole_tree() {
    let mut e = selected_turf();
    let before = ["T", "B", "C", "V"].map(|id| box_of(&e, id));
    down(&mut e, 300.0, 200.0);
    for i in 1..=10 {
        let t = f64::from(i) / 10.0;
        mv(&mut e, 300.0 + 100.0 * t, 200.0 + 50.0 * t);
    }
    assert_ne!(box_of(&e, "C"), before[2]);
    key(&mut e, "Escape", mods());
    up(&mut e, 400.0, 250.0);
    assert_eq!(["T", "B", "C", "V"].map(|id| box_of(&e, id)), before);
    assert_eq!(e.undo_count(), 0, "a canceled gesture is no step");
}

#[test]
fn with_the_member_scaling_off_a_container_resize_leaves_its_tree_still() {
    let mut e = selected_turf();
    e.handle(Input::SetScaleMembers {
        enabled: false,
        t: 0.0,
    });
    let before = ["B", "C", "V"].map(|id| box_of(&e, id));
    double_the_turf(&mut e);
    assert_eq!(["B", "C", "V"].map(|id| box_of(&e, id)), before);
}

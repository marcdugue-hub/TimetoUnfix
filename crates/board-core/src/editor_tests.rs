use super::*;
use crate::geometry::{BoxSpec, EPSILON, ellipse_polygon, polygons_overlap, rect_polygon};
use crate::input::{ComposeCommand, Mods};
use board_model::{KindId, Settings};

// ---------------------------------------------------------------- fixtures

fn shape(id: &str, kind: &str, parent: Option<&str>, b: (f64, f64, f64, f64)) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new(kind),
        parent: parent.map(ShapeId::new),
        x: b.0,
        y: b.1,
        w: b.2,
        h: b.3,
        angle: None,
        text: None,
        avatar: None,
        fill: None,
        icon_fill: None,
        font: None,
        text_color: None,
        vertical_align: None,
        text_box: None,
        stroke: None,
        stroke_width: None,
        dash: None,
        radius: None,
        no_fill: None,
        connector: None,
        number: None,
        asset: None,
        text_fit: false,
        color_refs: None,
        font_size: None,
        locked: false,
        name: None,
        group: None,
    }
}

/// A at (100, 100) and B at (500, 100), both 200 x 200, so that A touches B after moving 200 to
/// the right. C is a third Base below A. Members: `m1` inside A, `o1` overhanging A on both sides.
fn world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
            shape("C", "base", None, (100.0, 400.0, 200.0, 200.0)),
            shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
            shape("o1", "crewBar", Some("A"), (60.0, 230.0, 280.0, 30.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

fn id(s: &str) -> ShapeId {
    ShapeId::new(s)
}
fn get<'a>(e: &'a Editor, s: &str) -> &'a Shape {
    e.document().find(&id(s)).unwrap()
}
fn sel(e: &Editor) -> Vec<&str> {
    e.selection().iter().map(|s| s.0.as_str()).collect()
}
fn pos(e: &Editor, s: &str) -> (f64, f64) {
    (get(e, s).x, get(e, s).y)
}
fn box4(s: &Shape) -> (f64, f64, f64, f64) {
    (s.x, s.y, s.w, s.h)
}

fn mods() -> Mods {
    Mods::default()
}
fn shift() -> Mods {
    Mods {
        shift: true,
        ..Mods::default()
    }
}
fn accel() -> Mods {
    Mods {
        accel: true,
        ..Mods::default()
    }
}
fn alt() -> Mods {
    Mods {
        alt: true,
        ..Mods::default()
    }
}
fn ctrl() -> Mods {
    Mods {
        ctrl: true,
        ..Mods::default()
    }
}
fn alt_ctrl() -> Mods {
    Mods {
        alt: true,
        ctrl: true,
        ..Mods::default()
    }
}
fn down(e: &mut Editor, x: f64, y: f64, m: Mods) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
}
fn mv(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: mods(),
        t: 0.0,
    });
}
fn up(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
}
fn click(e: &mut Editor, x: f64, y: f64) {
    down(e, x, y, mods());
    up(e, x, y);
}
fn key(e: &mut Editor, k: &str, m: Mods) {
    e.handle(Input::KeyDown {
        key: k.to_owned(),
        mods: m,
        t: 0.0,
    });
}
fn wheel(e: &mut Editor, x: f64, y: f64, dx: f64, dy: f64, m: Mods) {
    e.handle(Input::Wheel {
        x,
        y,
        dx,
        dy,
        mods: m,
        t: 0.0,
    });
}
/// Press, move in 20 steps, release.
fn drag(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    down(e, from.0, from.1, mods());
    moves(e, from, to);
    up(e, to.0, to.1);
}
fn moves(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        mv(
            e,
            from.0 + (to.0 - from.0) * t,
            from.1 + (to.1 - from.1) * t,
        );
    }
}
fn poly(s: &Shape) -> Vec<crate::geometry::Pt> {
    let b = BoxSpec {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        rotation: crate::rotation::shape_radians(s),
    };
    match s.kind.as_str() {
        "base" => ellipse_polygon(&b),
        _ => rect_polygon(&b),
    }
}
/// Footprint of a Base: its outline and every shape that belongs to it, at every depth.
fn footprint(e: &Editor, base: &str) -> Vec<Vec<crate::geometry::Pt>> {
    let doc = e.document();
    let mut polys = vec![poly(get(e, base))];
    polys.extend(
        doc.shapes
            .iter()
            .filter(|s| {
                crate::membership::base_owner(doc, s).as_ref() == Some(&id(base))
                    && s.id != id(base)
            })
            .map(poly),
    );
    polys
}
fn footprints_overlap(e: &Editor, a: &str, b: &str) -> bool {
    footprint(e, a).iter().any(|pa| {
        footprint(e, b)
            .iter()
            .any(|pb| polygons_overlap(pa, pb, EPSILON))
    })
}

/// The same world without members: only the outlines can touch.
fn bases_only() -> Editor {
    let mut e = world();
    e.doc.shapes.retain(|s| s.kind.as_str() == "base");
    e
}

/// One Base at (100, 100, 200, 200) alone on the board with a Crew inside it (`m1`), a Crew bar
/// that overhangs both sides (`o1`) and an avatar (`v1`, which cannot be resized).
fn base_with_members() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
            shape("o1", "crewBar", Some("A"), (60.0, 230.0, 280.0, 30.0)),
            shape("v1", "avatar", Some("A"), (110.0, 110.0, 20.0, 20.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Selects the Base of `base_with_members` by a press on its outline, away from its handles.
fn select_the_base(e: &mut Editor) {
    click(e, 100.0, 200.0);
    assert_eq!(sel(e), ["A"]);
}

// A left extreme is (100, 200); the interior (200, 150) is covered by no member.
const A_OUTLINE: (f64, f64) = (100.0, 200.0);

// ---------------------------------------------------------------- selecting

#[test]
fn click_on_a_base_outline_selects_it() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    up(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    assert_eq!(sel(&e), ["A"]);
}

#[test]
fn click_within_the_hit_margin_selects_and_beyond_does_not() {
    let mut e = world();
    down(&mut e, 98.0, 200.0, mods());
    up(&mut e, 98.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    // A is selected now, so its handles are offered: the probe is a point of the outline away
    // from them (at y = 150 the ellipse is at x = 113.42, and no handle is near).
    down(&mut e, 112.0, 150.0, mods());
    up(&mut e, 112.0, 150.0);
    assert_eq!(sel(&e), ["A"], "within the margin");
    down(&mut e, 107.0, 150.0, mods());
    up(&mut e, 107.0, 150.0);
    assert!(sel(&e).is_empty(), "beyond the margin");
}

#[test]
fn a_click_inside_a_base_selects_it() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    up(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    down(&mut e, 200.0, 150.0, mods());
    up(&mut e, 200.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
}

#[test]
fn a_point_of_the_box_outside_the_ellipse_is_not_in_the_base() {
    let mut e = world();
    // The corner (105, 105) lies in the box of A but far outside its ellipse.
    down(&mut e, 105.0, 105.0, mods());
    up(&mut e, 105.0, 105.0);
    assert!(sel(&e).is_empty());
}

#[test]
fn shift_click_inside_a_base_removes_it_from_the_selection() {
    let mut e = world();
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    down(&mut e, 500.0, 200.0, shift());
    up(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["A", "B"]);
    down(&mut e, 200.0, 150.0, shift());
    up(&mut e, 200.0, 150.0);
    assert_eq!(sel(&e), ["B"]);
}

#[test]
fn a_shape_behind_a_base_is_hit_only_outside_it() {
    let mut e = Editor::new();
    e.seed(Document {
        // The Turf is drawn first, so it lies behind the Base.
        shapes: vec![
            shape("T", "turf", None, (50.0, 50.0, 400.0, 400.0)),
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    // Inside the ellipse, over the Turf: the Base answers first.
    click(&mut e, 200.0, 150.0);
    assert_eq!(sel(&e), ["A"]);
    // Outside the ellipse, over the Turf: the Turf is hit.
    click(&mut e, 60.0, 60.0);
    assert_eq!(sel(&e), ["T"]);
}

#[test]
fn a_drag_from_inside_a_base_moves_it_with_its_members() {
    let mut e = world();
    drag(&mut e, (200.0, 150.0), (240.0, 150.0));
    assert_eq!(pos(&e, "A"), (140.0, 100.0));
    assert_eq!(pos(&e, "m1"), (190.0, 180.0));
    assert_eq!(pos(&e, "o1"), (100.0, 230.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn click_on_a_member_selects_the_member_only() {
    let mut e = world();
    down(&mut e, 200.0, 200.0, mods());
    up(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
}

#[test]
fn the_overhanging_part_of_a_member_is_hit() {
    let mut e = world();
    down(&mut e, 80.0, 245.0, mods());
    up(&mut e, 80.0, 245.0);
    assert_eq!(sel(&e), ["o1"]);
}

#[test]
fn click_on_empty_canvas_clears_the_selection() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    up(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    down(&mut e, 800.0, 700.0, mods());
    up(&mut e, 800.0, 700.0);
    assert!(sel(&e).is_empty());
}

#[test]
fn shift_click_extends_then_removes_from_the_selection() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    up(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    down(&mut e, 500.0, 200.0, shift());
    up(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["A", "B"]);
    down(&mut e, 100.0, 200.0, shift());
    up(&mut e, 100.0, 200.0);
    assert_eq!(sel(&e), ["B"]);
}

#[test]
fn the_delta_carries_the_selection_outline() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    let d = e.handle(Input::PointerUp {
        x: 100.0,
        y: 200.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(d.selection.len(), 1);
    assert_eq!(d.selection[0].id, id("A"));
    assert_eq!(d.selection[0].w, 200.0);
}

// ---------------------------------------------------------------- pointing before dragging

#[test]
fn a_small_movement_is_a_click() {
    let mut e = world();
    down(&mut e, 100.0, 200.0, mods());
    mv(&mut e, 103.0, 200.0);
    up(&mut e, 103.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(!e.can_undo());
}

#[test]
fn movement_past_the_threshold_moves_by_the_full_displacement() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (140.0, 200.0));
    assert_eq!(pos(&e, "A"), (140.0, 100.0));
}

#[test]
fn the_threshold_is_in_screen_pixels_at_every_zoom() {
    let mut e = world();
    // The guides are on by default: this test is about the drag threshold, not the alignment.
    guides_off(&mut e);
    e.camera = Camera {
        x: 0.0,
        y: 0.0,
        zoom: 2.0,
    };
    // Outline point (100, 200) is at screen (200, 400) at zoom 2.
    down(&mut e, 200.0, 400.0, mods());
    mv(&mut e, 203.0, 400.0);
    up(&mut e, 203.0, 400.0);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    down(&mut e, 200.0, 400.0, mods());
    mv(&mut e, 205.0, 400.0);
    up(&mut e, 205.0, 400.0);
    assert_eq!(pos(&e, "A"), (102.5, 100.0));
}

#[test]
fn pressing_an_unselected_shape_selects_it_then_drags_it() {
    let mut e = world();
    // The guides are on by default: this test is about selecting and dragging, not aligning.
    guides_off(&mut e);
    down(&mut e, 100.0, 200.0, mods());
    up(&mut e, 100.0, 200.0);
    drag(&mut e, (500.0, 200.0), (500.0, 250.0));
    assert_eq!(sel(&e), ["B"]);
    assert_eq!(pos(&e, "B"), (500.0, 150.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

// ---------------------------------------------------------------- moving

#[test]
fn members_follow_their_base() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 170.0));
    assert_eq!(pos(&e, "A"), (130.0, 70.0));
    assert_eq!(pos(&e, "m1"), (180.0, 150.0));
    assert_eq!(pos(&e, "o1"), (90.0, 200.0));
}

#[test]
fn a_member_moves_alone() {
    let mut e = world();
    drag(&mut e, (200.0, 200.0), (230.0, 210.0));
    assert_eq!(pos(&e, "m1"), (180.0, 190.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(pos(&e, "o1"), (60.0, 230.0));
}

#[test]
fn a_selection_moves_as_a_whole() {
    let mut e = world();
    down(&mut e, 100.0, 200.0, mods());
    up(&mut e, 100.0, 200.0);
    down(&mut e, 100.0, 500.0, shift());
    up(&mut e, 100.0, 500.0);
    assert_eq!(sel(&e), ["A", "C"]);
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
    assert_eq!(pos(&e, "C"), (130.0, 400.0));
    assert_eq!(pos(&e, "m1"), (180.0, 180.0));
}

// ---------------------------------------------------------------- canceling

#[test]
fn escape_restores_the_positions_and_ignores_the_rest_of_the_gesture() {
    let mut e = world();
    down(&mut e, 100.0, 200.0, mods());
    moves(&mut e, (100.0, 200.0), (200.0, 260.0));
    assert_ne!(pos(&e, "A"), (100.0, 100.0));
    key(&mut e, "Escape", mods());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(pos(&e, "m1"), (150.0, 180.0));
    mv(&mut e, 300.0, 300.0);
    up(&mut e, 300.0, 300.0);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(!e.can_undo());
}

// ---------------------------------------------------------------- camera

#[test]
fn the_wheel_pans_without_moving_shapes() {
    let mut e = world();
    wheel(&mut e, 400.0, 300.0, 0.0, 100.0, mods());
    assert_eq!(e.to_screen(100.0, 100.0), (100.0, 0.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn ctrl_and_wheel_zoom_around_the_pointer() {
    let mut e = world();
    let before = e.to_doc(300.0, 200.0);
    wheel(
        &mut e,
        300.0,
        200.0,
        0.0,
        -100.0,
        Mods {
            ctrl: true,
            ..mods()
        },
    );
    assert!(e.camera().zoom > 1.0);
    let after = e.to_doc(300.0, 200.0);
    assert!((after.0 - before.0).abs() < 1e-9 && (after.1 - before.1).abs() < 1e-9);
}

#[test]
fn zoom_to_keeps_the_point_under_the_screen_point() {
    let mut e = world();
    for level in [1.5, 0.25] {
        let before = e.to_doc(300.0, 200.0);
        e.handle(Input::ZoomTo {
            level,
            x: 300.0,
            y: 200.0,
            t: 0.0,
        });
        assert!(
            (e.camera().zoom - level).abs() < 1e-12,
            "zoom {}",
            e.camera().zoom
        );
        let after = e.to_doc(300.0, 200.0);
        assert!(
            (after.0 - before.0).abs() < 1e-9 && (after.1 - before.1).abs() < 1e-9,
            "point moved from {before:?} to {after:?}"
        );
    }
    // A level outside the bounds is clamped, and the point still stays under the screen point.
    let before = e.to_doc(300.0, 200.0);
    e.handle(Input::ZoomTo {
        level: 99.0,
        x: 300.0,
        y: 200.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 8.0);
    let after = e.to_doc(300.0, 200.0);
    assert!((after.0 - before.0).abs() < 1e-9 && (after.1 - before.1).abs() < 1e-9);
}

#[test]
fn zoom_to_is_clamped_to_the_bounds() {
    let mut e = world();
    e.handle(Input::ZoomTo {
        level: 0.001,
        x: 300.0,
        y: 200.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 0.05);
    e.handle(Input::ZoomTo {
        level: 99.0,
        x: 300.0,
        y: 200.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 8.0);
}

#[test]
fn zoom_to_changes_no_document_and_adds_no_step() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    let doc = e.document().clone();
    let selection = e.selection().to_vec();
    e.handle(Input::ZoomTo {
        level: 1.5,
        x: 300.0,
        y: 200.0,
        t: 0.0,
    });
    assert_eq!(e.document(), &doc);
    assert_eq!(e.selection(), selection.as_slice());
    assert_eq!(e.undo_count(), 1);
    assert!(!e.can_redo());
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn zoom_is_bounded() {
    let mut e = world();
    for _ in 0..80 {
        wheel(
            &mut e,
            0.0,
            0.0,
            0.0,
            100.0,
            Mods {
                ctrl: true,
                ..mods()
            },
        );
    }
    assert_eq!(e.camera().zoom, 0.05);
    for _ in 0..200 {
        wheel(
            &mut e,
            0.0,
            0.0,
            0.0,
            -100.0,
            Mods {
                ctrl: true,
                ..mods()
            },
        );
    }
    assert_eq!(e.camera().zoom, 8.0);
}

// ---------------------------------------------------------------- non-overlap

#[test]
fn a_move_stops_at_contact() {
    let mut e = bases_only();
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    let a = get(&e, "A");
    assert!((a.x - 300.0).abs() < 1e-5, "A stopped at {}", a.x);
    assert!(!footprints_overlap(&e, "A", "B"));
}

#[test]
fn the_shape_follows_the_pointer_again_after_retreating() {
    let mut e = bases_only();
    down(&mut e, 100.0, 200.0, mods());
    moves(&mut e, (100.0, 200.0), (500.0, 200.0));
    assert!((get(&e, "A").x - 300.0).abs() < 1e-5);
    moves(&mut e, (500.0, 200.0), (200.0, 200.0));
    assert!((get(&e, "A").x - 200.0).abs() < 1e-9);
    up(&mut e, 200.0, 200.0);
}

#[test]
fn the_footprint_includes_overhanging_members() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    // o1 reaches the second Base well before the outlines do.
    assert!(get(&e, "A").x < 290.0, "A stopped at {}", get(&e, "A").x);
    assert!(!footprints_overlap(&e, "A", "B"));
}

#[test]
fn a_marker_adds_nothing_to_the_footprint_of_its_base() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            // A marker overhanging the outline of A on the right, a member of A.
            shape("M", "base", Some("A"), (250.0, 150.0, 64.0, 64.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    // One footprint, the one of A, and one part: its outline (spec `base-non-overlap`,
    // `base-marker`).
    let footprints = e.footprints();
    assert_eq!(footprints.len(), 1);
    assert_eq!(footprints[0].parts.len(), 1);
    // The marker still answers the membership question: it belongs to A.
    let owner = crate::membership::base_owner(e.document(), get(&e, "M")).map(|s| s.0);
    assert_eq!(owner, Some("A".to_owned()));
}

#[test]
fn a_member_dragged_alone_stops_at_contact() {
    let mut e = world();
    drag(&mut e, (200.0, 200.0), (600.0, 200.0));
    assert!(get(&e, "m1").x < 150.0 + 400.0);
    assert!(get(&e, "m1").x > 150.0 + 200.0);
    assert!(!footprints_overlap(&e, "A", "B"));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn a_selection_stops_as_one_rigid_body() {
    let mut e = world();
    down(&mut e, 100.0, 200.0, mods());
    up(&mut e, 100.0, 200.0);
    down(&mut e, 100.0, 500.0, shift());
    up(&mut e, 100.0, 500.0);
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    let (a, c) = (get(&e, "A").x, get(&e, "C").x);
    assert!(
        a < 300.0 && (a - 100.0 - (c - 100.0)).abs() < 1e-9,
        "A {a} C {c}"
    );
}

#[test]
fn the_shape_does_not_slide_along_the_edge() {
    let mut e = world();
    // Remove the overhang so only the outlines meet.
    e.doc.shapes.retain(|s| s.id != id("o1"));
    down(&mut e, 100.0, 200.0, mods());
    moves(&mut e, (100.0, 200.0), (500.0, 200.0));
    let stuck = pos(&e, "A");
    moves(&mut e, (500.0, 200.0), (500.0, 280.0));
    assert!((pos(&e, "A").0 - stuck.0).abs() < 1e-3 && (pos(&e, "A").1 - stuck.1).abs() < 1e-3);
    up(&mut e, 500.0, 280.0);
}

#[test]
fn free_area_is_unconstrained() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (100.0, -200.0));
    assert_eq!(pos(&e, "A"), (100.0, -300.0));
}

#[test]
fn an_overlapping_pair_can_be_separated() {
    let mut e = world();
    e.doc.shapes[0].x = 400.0; // A now overlaps B.
    e.doc
        .shapes
        .retain(|s| s.id != id("m1") && s.id != id("o1"));
    assert!(footprints_overlap(&e, "A", "B"));
    drag(&mut e, (400.0, 200.0), (100.0, 200.0));
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn contact_does_not_depend_on_zoom() {
    let gap_at = |zoom: f64| {
        let mut e = world();
        e.doc.shapes.retain(|s| s.kind.as_str() == "base");
        e.camera = Camera {
            x: 0.0,
            y: 0.0,
            zoom,
        };
        let from = e.to_screen(100.0, 200.0);
        let to = e.to_screen(500.0, 200.0);
        drag(&mut e, from, to);
        get(&e, "B").x - (get(&e, "A").x + get(&e, "A").w)
    };
    assert!((gap_at(0.5) - gap_at(4.0)).abs() < 0.01);
}

#[test]
fn the_rule_can_be_switched_off_per_document() {
    let mut e = world();
    e.handle(Input::SetNonOverlap {
        enabled: false,
        t: 0.0,
    });
    assert!(!e.document().settings.non_overlap);
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    assert_eq!(pos(&e, "A"), (500.0, 100.0));
    assert!(footprints_overlap(&e, "A", "B"));
}

#[test]
fn enabling_the_rule_again_moves_nothing() {
    let mut e = world();
    e.handle(Input::SetNonOverlap {
        enabled: false,
        t: 0.0,
    });
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    e.handle(Input::SetNonOverlap {
        enabled: true,
        t: 0.0,
    });
    assert_eq!(pos(&e, "A"), (500.0, 100.0));
    assert!(e.document().settings.non_overlap);
}

// ---------------------------------------------------------------- members of a resized Base

#[test]
fn a_base_resize_scales_its_members() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    // The bottom right handle of A, 100 to the right and 50 down: the Base is 300 by 250.
    drag(&mut e, (300.0, 300.0), (400.0, 350.0));
    let a = get(&e, "A");
    assert_eq!((a.x, a.y, a.w, a.h), (100.0, 100.0, 300.0, 250.0));
    // The factors are 1.5 across and 1.25 down; every member keeps its relative place.
    let m1 = get(&e, "m1");
    assert_eq!((m1.x, m1.y, m1.w, m1.h), (175.0, 200.0, 150.0, 50.0));
    assert_eq!(m1.parent.as_ref(), Some(&id("A")), "it is still a member");
    // The overhanging bar overhangs further, on both sides and by the same factors; its height
    // would be 37.5 and stops at the minimum of its kind, keeping the scaled center.
    let o1 = get(&e, "o1");
    assert_eq!((o1.x, o1.y, o1.w, o1.h), (40.0, 261.25, 420.0, 40.0));
    assert!((o1.y + o1.h / 2.0 - 281.25).abs() < 1e-9);
    // The avatar keeps its size and its center follows.
    let v1 = get(&e, "v1");
    assert_eq!((v1.w, v1.h), (20.0, 20.0));
    assert!((v1.x + 10.0 - (100.0 + (120.0 - 100.0) * 1.5)).abs() < 1e-9);
    assert!((v1.y + 10.0 - (100.0 + (120.0 - 100.0) * 1.25)).abs() < 1e-9);
}

#[test]
fn a_base_resize_records_one_entry_for_the_base_and_its_members() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    let before: Vec<(String, f64, f64, f64, f64)> = e
        .document()
        .shapes
        .iter()
        .map(|s| (s.id.0.clone(), s.x, s.y, s.w, s.h))
        .collect();
    drag(&mut e, (300.0, 300.0), (400.0, 350.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    let after: Vec<(String, f64, f64, f64, f64)> = e
        .document()
        .shapes
        .iter()
        .map(|s| (s.id.0.clone(), s.x, s.y, s.w, s.h))
        .collect();
    assert_eq!(after, before, "one undo step gives every box back");
}

#[test]
fn escape_restores_the_members_of_a_resized_base() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    down(&mut e, 300.0, 300.0, mods());
    moves(&mut e, (300.0, 300.0), (400.0, 350.0));
    assert_ne!(pos(&e, "m1"), (150.0, 180.0));
    key(&mut e, "Escape", mods());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!((get(&e, "m1").x, get(&e, "m1").y), (150.0, 180.0));
    assert_eq!((get(&e, "o1").x, get(&e, "o1").y), (60.0, 230.0));
    assert_eq!((get(&e, "v1").x, get(&e, "v1").y), (110.0, 110.0));
    up(&mut e, 400.0, 350.0);
    assert_eq!(e.undo_count(), 0, "a canceled gesture is no step");
}

#[test]
fn the_member_scaling_setting_keeps_the_members_still() {
    let mut e = base_with_members();
    e.handle(Input::SetScaleMembers {
        enabled: false,
        t: 0.0,
    });
    assert!(!e.document().settings.scale_members);
    select_the_base(&mut e);
    drag(&mut e, (300.0, 300.0), (400.0, 350.0));
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 300.0, 250.0));
    assert_eq!(box4(get(&e, "m1")), (150.0, 180.0, 100.0, 40.0));
    assert_eq!(box4(get(&e, "o1")), (60.0, 230.0, 280.0, 30.0));
    assert_eq!(box4(get(&e, "v1")), (110.0, 110.0, 20.0, 20.0));
}

// ---------------------------------------------------------------- undo and redo

#[test]
fn one_drag_is_one_undo_step_for_the_base_and_its_members() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 170.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(pos(&e, "m1"), (150.0, 180.0));
    assert_eq!(pos(&e, "o1"), (60.0, 230.0));
}

#[test]
fn redo_restores_the_exact_stopped_position_without_the_rule() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    let stopped = pos(&e, "A");
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), stopped);
    assert!(!footprints_overlap(&e, "A", "B"));
}

#[test]
fn ctrl_y_redoes() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    key(&mut e, "z", accel());
    key(
        &mut e,
        "y",
        Mods {
            ctrl: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
}

#[test]
fn a_new_gesture_clears_redo() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    key(&mut e, "z", accel());
    assert!(e.can_redo());
    drag(&mut e, (500.0, 200.0), (500.0, 230.0));
    assert!(!e.can_redo());
}

#[test]
fn a_canceled_drag_leaves_no_step_and_keeps_redo() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    key(&mut e, "z", accel());
    down(&mut e, 500.0, 200.0, mods());
    moves(&mut e, (500.0, 200.0), (560.0, 200.0));
    key(&mut e, "Escape", mods());
    up(&mut e, 560.0, 200.0);
    assert_eq!(e.undo_count(), 0);
    assert!(e.can_redo());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
}

#[test]
fn undo_with_an_empty_history_does_nothing() {
    let mut e = world();
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn selection_camera_and_settings_are_not_undo_steps() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    down(&mut e, 500.0, 200.0, mods());
    up(&mut e, 500.0, 200.0);
    down(&mut e, 800.0, 700.0, mods());
    up(&mut e, 800.0, 700.0);
    wheel(&mut e, 0.0, 0.0, 0.0, 50.0, mods());
    wheel(
        &mut e,
        0.0,
        0.0,
        0.0,
        -100.0,
        Mods {
            ctrl: true,
            ..mods()
        },
    );
    e.handle(Input::SetNonOverlap {
        enabled: false,
        t: 0.0,
    });
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(!e.document().settings.non_overlap);
}

// ---------------------------------------------------------------- the properties (document-properties)

#[test]
fn the_properties_are_written_without_a_history_step() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    let camera = e.camera();
    let selection: Vec<String> = sel(&e).iter().map(|s| (*s).to_owned()).collect();
    e.handle(Input::SetDocumentProperties {
        title: Some("Plan 2027".to_owned()),
        author: Some("Alice".to_owned()),
        description: Some("La revue de **mars**".to_owned()),
        t: 0.0,
    });
    assert_eq!(e.document().meta.title.as_deref(), Some("Plan 2027"));
    assert_eq!(e.document().meta.author.as_deref(), Some("Alice"));
    assert_eq!(
        e.document().description.as_deref(),
        Some("La revue de **mars**")
    );
    // No step: the stacks are as they were, and nothing of the session moved.
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
    assert_eq!(
        sel(&e),
        selection.iter().map(String::as_str).collect::<Vec<_>>()
    );
    assert_eq!(e.camera(), camera);
    assert_eq!(e.document().shapes.len(), 5);
    // Undo still reverts the last change of the shapes, and the properties stay.
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(e.document().meta.title.as_deref(), Some("Plan 2027"));
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    // Redo brings the shapes back without touching the properties either.
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
    assert_eq!(e.document().meta.author.as_deref(), Some("Alice"));
}

#[test]
fn absent_properties_clear_what_the_document_held_and_push_nothing() {
    let mut e = world();
    e.handle(Input::SetDocumentProperties {
        title: Some("Plan".to_owned()),
        author: Some("Alice".to_owned()),
        description: Some("Bonjour".to_owned()),
        t: 0.0,
    });
    let undo = e.undo_count();
    e.handle(Input::SetDocumentProperties {
        title: None,
        author: None,
        description: None,
        t: 0.0,
    });
    assert_eq!(e.document().meta.title, None);
    assert_eq!(e.document().meta.author, None);
    assert_eq!(e.document().description, None);
    assert_eq!(e.undo_count(), undo);
    // The core keeps what it is given: it neither trims nor invents a value.
    e.handle(Input::SetDocumentProperties {
        title: Some("  Plan  ".to_owned()),
        author: None,
        description: None,
        t: 0.0,
    });
    assert_eq!(e.document().meta.title.as_deref(), Some("  Plan  "));
}

// ---------------------------------------------------------------- the language (i18n, document-file)

#[test]
fn the_language_is_written_without_a_history_step() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(e.undo_count(), 1);
    let camera = e.camera();
    let selection: Vec<String> = sel(&e).iter().map(|s| (*s).to_owned()).collect();
    e.handle(Input::SetDocumentLanguage {
        language: "fr".to_owned(),
        t: 0.0,
    });
    assert_eq!(e.document().language.as_deref(), Some("fr"));
    // No step: the stacks are as they were, and nothing of the session moved.
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
    assert_eq!(
        sel(&e),
        selection.iter().map(String::as_str).collect::<Vec<_>>()
    );
    assert_eq!(e.camera(), camera);
    assert_eq!(e.document().shapes.len(), 5);
    // Undo still reverts the last change of the shapes, and the language stays.
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(e.document().language.as_deref(), Some("fr"));
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    // Redo brings the shapes back without touching the language either.
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
    assert_eq!(e.document().language.as_deref(), Some("fr"));
}

#[test]
fn the_language_keeps_the_redo_stack() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    key(&mut e, "z", accel());
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    e.handle(Input::SetDocumentLanguage {
        language: "en".to_owned(),
        t: 0.0,
    });
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(pos(&e, "A"), (130.0, 100.0));
    assert_eq!(e.document().language.as_deref(), Some("en"));
}

#[test]
fn a_language_the_core_does_not_know_is_ignored() {
    let mut e = world();
    for language in ["de", "", "FR", " fr", "fr ", "en-US", "français"] {
        e.handle(Input::SetDocumentLanguage {
            language: language.to_owned(),
            t: 0.0,
        });
        assert_eq!(e.document().language, None, "{language}");
        assert_eq!((e.undo_count(), e.redo_count()), (0, 0), "{language}");
    }
    // The two codes are taken as they are, and choosing the same one again changes nothing else.
    e.handle(Input::SetDocumentLanguage {
        language: "fr".to_owned(),
        t: 0.0,
    });
    e.handle(Input::SetDocumentLanguage {
        language: "fr".to_owned(),
        t: 0.0,
    });
    assert_eq!(e.document().language.as_deref(), Some("fr"));
    e.handle(Input::SetDocumentLanguage {
        language: "en".to_owned(),
        t: 0.0,
    });
    assert_eq!(e.document().language.as_deref(), Some("en"));
    assert_eq!((e.undo_count(), e.redo_count()), (0, 0));
}

// ---------------------------------------------------------------- the export choices (export, document-file)

fn a_choice() -> crate::ExportSettings {
    crate::ExportSettings {
        format: crate::ExportFormat::Png,
        scale: 4,
        background: false,
        grid: true,
    }
}

#[test]
fn the_export_choices_are_set_and_cleared_without_a_history_step() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert_eq!(e.export_settings(), None);
    let camera = e.camera();
    let selection: Vec<String> = sel(&e).iter().map(|s| (*s).to_owned()).collect();
    let shapes = e.document().shapes.clone();
    e.handle(Input::SetExport {
        settings: Some(a_choice()),
        t: 0.0,
    });
    assert_eq!(e.export_settings(), Some(a_choice()));
    assert_eq!(e.document().export, Some(a_choice()));
    // No step, no shape, no selection and no camera moved.
    assert_eq!((e.undo_count(), e.redo_count()), (1, 0));
    assert_eq!(e.document().shapes, shapes);
    assert_eq!(
        sel(&e),
        selection.iter().map(String::as_str).collect::<Vec<_>>()
    );
    assert_eq!(e.camera(), camera);
    // Undo reverts the drag and the choice stays.
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(e.export_settings(), Some(a_choice()));
    // Clearing it is no step either.
    e.handle(Input::SetExport {
        settings: None,
        t: 0.0,
    });
    assert_eq!(e.export_settings(), None);
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
}

#[test]
fn the_export_choices_keep_the_redo_stack_and_the_modified_state() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    e.mark_saved();
    key(&mut e, "z", accel());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert!(!e.modified());
    e.handle(Input::SetExport {
        settings: Some(a_choice()),
        t: 0.0,
    });
    // Recording the choices does not mark the document as modified by itself (design D9).
    assert!(!e.modified());
    key(&mut e, "z", accel());
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
    e.handle(Input::SetExport {
        settings: Some(a_choice()),
        t: 0.0,
    });
    assert_eq!((e.undo_count(), e.redo_count()), (0, 1));
}

#[test]
fn the_export_choices_are_deterministic() {
    let run = || {
        let mut e = world();
        e.handle(Input::SetExport {
            settings: Some(a_choice()),
            t: 1.0,
        });
        serde_json::to_string(e.document()).unwrap()
    };
    assert_eq!(run(), run());
}

#[test]
fn the_export_choices_come_back_with_a_seed() {
    let mut e = Editor::new();
    e.seed(Document {
        export: Some(a_choice()),
        ..Document::default()
    });
    assert_eq!(e.export_settings(), Some(a_choice()));
}

#[test]
fn an_unknown_language_is_dropped_when_a_document_is_seeded_or_opened() {
    // A seed keeps a code it knows and drops one it does not.
    let mut e = Editor::new();
    e.seed(Document {
        language: Some("fr".to_owned()),
        ..Document::default()
    });
    assert_eq!(e.document().language.as_deref(), Some("fr"));
    e.seed(Document {
        language: Some("de".to_owned()),
        ..Document::default()
    });
    assert_eq!(e.document().language, None);
    // Opening does the same, and nothing else of the session is touched.
    let mut e = Editor::new();
    e.open(
        Document {
            language: Some("en".to_owned()),
            ..Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(e.document().language.as_deref(), Some("en"));
    let mut e = Editor::new();
    e.open(
        Document {
            language: Some("de".to_owned()),
            ..Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(e.document().language, None);
}

// ---------------------------------------------------------------- delta and replay

#[test]
fn a_seed_makes_the_next_delta_a_full_reset() {
    let mut e = world();
    let d = e.full_delta();
    assert!(d.reset);
    assert_eq!(d.changed.len(), 5);
    assert_eq!(d.order.as_ref().map(Vec::len), Some(5));
    assert!(d.non_overlap);
}

#[test]
fn a_move_changes_only_the_moved_shapes() {
    let mut e = world();
    e.full_delta();
    down(&mut e, 500.0, 200.0, mods());
    let d = e.handle(Input::PointerMove {
        x: 560.0,
        y: 200.0,
        mods: mods(),
        t: 0.0,
    });
    let ids: Vec<&str> = d.changed.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(ids, ["B"]);
    assert!(!d.reset && d.order.is_none());
}

#[test]
fn the_same_events_give_the_same_document() {
    let log = |e: &mut Editor| {
        drag(e, (100.0, 200.0), (500.0, 200.0));
        key(e, "z", accel());
        key(
            e,
            "z",
            Mods {
                accel: true,
                shift: true,
                ..mods()
            },
        );
        down(e, 500.0, 200.0, mods());
        moves(e, (500.0, 200.0), (520.0, 260.0));
        key(e, "Escape", mods());
        up(e, 520.0, 260.0);
    };
    let (mut a, mut b) = (world(), world());
    log(&mut a);
    log(&mut b);
    assert_eq!(a.document(), b.document());
    assert_eq!(
        (a.undo_count(), a.redo_count()),
        (b.undo_count(), b.redo_count())
    );
}

// ---------------------------------------------------------------- seed

#[test]
fn seed_replaces_the_document() {
    let mut e = world();
    e.seed(Document {
        shapes: vec![shape("z", "base", None, (0.0, 0.0, 10.0, 10.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    let ids: Vec<&str> = e
        .document()
        .shapes
        .iter()
        .map(|s| s.id.0.as_str())
        .collect();
    assert_eq!(ids, ["z"]);
}

#[test]
fn seed_resets_history_and_selection() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert!(e.can_undo() && !e.selection().is_empty());
    e.seed(Document::default());
    assert!(!e.can_undo() && !e.can_redo());
    assert!(e.selection().is_empty());
}

// ---------------------------------------------------------------- camera input

#[test]
fn set_camera_centers_the_given_document_point() {
    let mut e = world();
    e.handle(Input::SetCamera {
        center_x: 400.0,
        center_y: 300.0,
        zoom: 1.5,
        width: 1000.0,
        height: 600.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 1.5);
    let (x, y) = e.to_screen(400.0, 300.0);
    assert!((x - 500.0).abs() < 1e-9, "x {x}");
    assert!((y - 300.0).abs() < 1e-9, "y {y}");
}

#[test]
fn set_camera_is_clamped_to_the_bounds() {
    let mut e = world();
    e.handle(Input::SetCamera {
        center_x: 400.0,
        center_y: 300.0,
        zoom: 0.001,
        width: 1000.0,
        height: 600.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 0.05);
    let (x, y) = e.to_screen(400.0, 300.0);
    assert!((x - 500.0).abs() < 1e-9, "x {x}");
    assert!((y - 300.0).abs() < 1e-9, "y {y}");
    e.handle(Input::SetCamera {
        center_x: 400.0,
        center_y: 300.0,
        zoom: 99.0,
        width: 1000.0,
        height: 600.0,
        t: 0.0,
    });
    assert_eq!(e.camera().zoom, 8.0);
    let (x, y) = e.to_screen(400.0, 300.0);
    assert!((x - 500.0).abs() < 1e-9, "x {x}");
    assert!((y - 300.0).abs() < 1e-9, "y {y}");
    assert!(!e.can_undo());
}

// ---------------------------------------------------------------- camera fixture

#[test]
fn set_camera_places_the_camera_within_the_zoom_bounds() {
    let mut e = world();
    let d = e.set_camera(Camera {
        x: 10.0,
        y: 20.0,
        zoom: 2.0,
    });
    assert_eq!(
        e.camera(),
        Camera {
            x: 10.0,
            y: 20.0,
            zoom: 2.0
        }
    );
    assert_eq!(d.camera.zoom, 2.0);
    e.set_camera(Camera {
        x: 0.0,
        y: 0.0,
        zoom: 100.0,
    });
    assert_eq!(e.camera().zoom, 8.0);
    assert!(!e.can_undo());
}

// ---------------------------------------------------------------- history operations

/// A shape that a creation put at the end of the world, recorded the way the editor records it.
fn with_created_shape() -> Editor {
    let mut e = world();
    let created = shape("N", "crewBar", None, (600.0, 500.0, 50.0, 20.0));
    let index = e.doc.shapes.len();
    e.doc.shapes.push(created.clone());
    e.history.record(Entry {
        ops: vec![crate::history::Op::Create {
            shape: created,
            index,
        }],
    });
    e
}

#[test]
fn a_shape_removed_by_undo_leaves_the_selection() {
    let mut e = with_created_shape();
    click(&mut e, 625.0, 510.0);
    assert_eq!(sel(&e), ["N"]);
    key(&mut e, "z", accel());
    assert!(e.document().find(&id("N")).is_none());
    assert!(sel(&e).is_empty());
}

#[test]
fn undo_and_redo_select_nothing() {
    let mut e = with_created_shape();
    key(&mut e, "z", accel());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert!(e.document().find(&id("N")).is_some());
    assert!(sel(&e).is_empty());
}

#[test]
fn redo_does_not_select_what_it_brings_back() {
    let mut e = with_created_shape();
    click(&mut e, 625.0, 510.0);
    key(&mut e, "z", accel());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert!(sel(&e).is_empty());
}

// ---------------------------------------------------------------- the delta after structural changes

fn undo(e: &mut Editor) -> Delta {
    e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: accel(),
        t: 0.0,
    })
}

#[test]
fn removed_lists_the_ids_that_are_no_longer_present() {
    let mut e = with_created_shape();
    let d = undo(&mut e);
    assert_eq!(d.removed, [id("N")]);
    assert!(d.changed.iter().all(|s| s.id != id("N")));
}

#[test]
fn a_shape_deleted_and_restored_within_one_delta_is_not_removed() {
    let mut e = with_created_shape();
    e.dirty.insert(id("N"));
    let d = e.take_delta();
    assert!(d.removed.is_empty());
    assert!(d.changed.iter().any(|s| s.id == id("N")));
}

#[test]
fn order_is_reported_after_a_structural_change_and_not_after_a_move() {
    let mut e = with_created_shape();
    let d = undo(&mut e);
    let order: Vec<&str> = d
        .order
        .as_ref()
        .expect("order")
        .iter()
        .map(|s| s.0.as_str())
        .collect();
    assert_eq!(order, ["A", "B", "C", "m1", "o1"]);

    let mut e = world();
    drag(&mut e, (200.0, 200.0), (210.0, 200.0));
    let d = undo(&mut e);
    assert!(d.order.is_none());
}

#[test]
fn the_delta_reports_the_armed_tool() {
    let mut e = world();
    assert_eq!(e.take_delta().tool, None);
    let d = e.handle(Input::SetTool {
        kind: Some("crewBar".to_owned()),
        t: 0.0,
    });
    assert_eq!(d.tool.as_deref(), Some("crewBar"));
    let d = e.handle(Input::SetTool { kind: None, t: 0.0 });
    assert_eq!(d.tool, None);
}

#[test]
fn an_unknown_kind_does_not_arm_the_tool() {
    let mut e = world();
    let d = e.handle(Input::SetTool {
        kind: Some("nope".to_owned()),
        t: 0.0,
    });
    assert_eq!(d.tool, None);
}

#[test]
fn choosing_another_kind_replaces_the_tool() {
    let mut e = world();
    e.handle(Input::SetTool {
        kind: Some("crewBar".to_owned()),
        t: 0.0,
    });
    let d = e.handle(Input::SetTool {
        kind: Some("turf".to_owned()),
        t: 0.0,
    });
    assert_eq!(d.tool.as_deref(), Some("turf"));
}

// ---------------------------------------------------------------- the Base toolbar

fn set_base_kind(e: &mut Editor, kind: &str) {
    e.handle(Input::SetBaseKind {
        kind: kind.to_owned(),
        t: 0.0,
    });
}

fn ids_in_paint_order(e: &Editor) -> Vec<String> {
    e.document().shapes.iter().map(|s| s.id.0.clone()).collect()
}

/// A Base with two members, a label, a fill and a Post-it in front of everything.
fn base_world() -> Editor {
    let mut e = base_with_members();
    if let Some(a) = e.doc.find_mut(&id("A")) {
        a.text = Some("Sales".to_owned());
        a.fill = Some("#bfbfbf".to_owned());
    }
    e.doc
        .shapes
        .push(shape("P", "postIt", None, (700.0, 100.0, 120.0, 120.0)));
    e
}

#[test]
fn changing_the_base_kind_keeps_everything_but_the_kind() {
    let mut e = base_world();
    select_the_base(&mut e);
    let before = get(&e, "A").clone();
    let order = ids_in_paint_order(&e);
    let steps = e.undo_count();

    set_base_kind(&mut e, "baseFullySegregated");

    let after = get(&e, "A");
    assert_eq!(after.kind.as_str(), "baseFullySegregated");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.text, before.text);
    assert_eq!(after.fill, before.fill);
    assert_eq!(after.parent, before.parent);
    assert_eq!(sel(&e), ["A"]);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(ids_in_paint_order(&e), order);
    for member in ["m1", "o1", "v1"] {
        assert_eq!(get(&e, member).parent, Some(id("A")), "{member}");
    }
}

#[test]
fn changing_the_base_kind_to_the_current_one_records_nothing() {
    let mut e = base_world();
    select_the_base(&mut e);
    let before = e.document().clone();
    let steps = e.undo_count();

    set_base_kind(&mut e, "base");

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn changing_the_base_fill_records_one_entry() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    let steps = e.undo_count();

    set_fill(&mut e, Some("#d4d4d4"));
    assert_eq!(get(&e, "A").fill.as_deref(), Some("#d4d4d4"));
    assert_eq!(e.undo_count(), steps + 1);

    set_fill(&mut e, None);
    assert_eq!(get(&e, "A").fill, None);
    assert_eq!(e.undo_count(), steps + 2);
}

#[test]
fn changing_the_base_fill_to_the_current_one_records_nothing() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    let steps = e.undo_count();

    // No fill is the fill of a new Base, and an empty colour is read as no fill.
    set_fill(&mut e, None);
    set_fill(&mut e, Some(""));
    assert_eq!(get(&e, "A").fill, None);
    assert_eq!(e.undo_count(), steps);

    set_fill(&mut e, Some("#a6a6a6"));
    let before = e.document().clone();
    set_fill(&mut e, Some("#a6a6a6"));
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn the_kind_and_fill_inputs_ignore_another_kind_and_two_shapes() {
    let mut e = world();
    // A Crew is not a Base.
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
    let before = e.document().clone();
    set_base_kind(&mut e, "baseFullySegregated");
    set_fill(&mut e, Some("#bfbfbf"));
    assert_eq!(e.document(), &before);
    assert!(e.undo_count() == 0);

    // Two Bases selected: the toolbar is not shown, so the inputs do nothing.
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    down(&mut e, 100.0, 500.0, shift());
    up(&mut e, 100.0, 500.0);
    assert_eq!(sel(&e), ["A", "C"]);
    set_base_kind(&mut e, "baseFullySegregated");
    set_fill(&mut e, Some("#bfbfbf"));
    assert_eq!(sel(&e), ["A", "C"]);
    assert_eq!(get(&e, "A").kind.as_str(), "base");
    assert_eq!(get(&e, "A").fill, None);
    assert!(e.undo_count() == 0);
}

#[test]
fn the_kind_and_fill_inputs_are_ignored_while_a_text_is_open() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    key(&mut e, "enter", mods());
    assert_eq!(e.editing, Some(id("A")));
    let before = e.document().clone();
    let steps = e.undo_count();

    set_base_kind(&mut e, "baseFullySegregated");
    set_fill(&mut e, Some("#bfbfbf"));

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(get(&e, "A").kind.as_str(), "base");
    assert_eq!(get(&e, "A").fill, None);
}

#[test]
fn a_kind_outside_the_base_types_is_refused() {
    let mut e = base_with_members();
    select_the_base(&mut e);
    let before = e.document().clone();

    set_base_kind(&mut e, "crewBar");
    set_base_kind(&mut e, "nope");

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
}

// ---------------------------------------------------------------- the fill of a Post-it

fn set_fill(e: &mut Editor, fill: Option<&str>) {
    e.handle(Input::SetFill {
        fill: fill.map(str::to_owned),
        t: 0.0,
    });
}

/// A Post-it among the kinds that keep their own fill, one of each, apart from one another.
fn fill_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("P", "postIt", None, (700.0, 100.0, 120.0, 120.0)),
            shape("C", "crewBar", None, (100.0, 600.0, 100.0, 40.0)),
            shape("T", "turf", None, (100.0, 700.0, 200.0, 100.0)),
            shape("F", "forumMarket", None, (900.0, 700.0, 143.0, 226.0)),
            shape("V", "avatar", None, (400.0, 700.0, 20.0, 20.0)),
            shape("X", "text", None, (600.0, 700.0, 200.0, 20.8)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Selects the Post-it of `fill_world` by a press at its centre.
fn select_the_post_it(e: &mut Editor) {
    click(e, 760.0, 160.0);
    assert_eq!(sel(e), ["P"]);
}

#[test]
fn the_fill_of_a_post_it_is_one_history_entry() {
    let mut e = fill_world();
    select_the_post_it(&mut e);
    let steps = e.undo_count();

    set_fill(&mut e, Some("#ffd1dc"));
    assert_eq!(get(&e, "P").fill.as_deref(), Some("#ffd1dc"));
    assert_eq!(e.undo_count(), steps + 1);

    undo(&mut e);
    assert_eq!(get(&e, "P").fill, None);
    assert_eq!(sel(&e), ["P"]);

    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(get(&e, "P").fill.as_deref(), Some("#ffd1dc"));

    // Choosing the default of the kind takes the colour away: one more entry.
    set_fill(&mut e, None);
    assert_eq!(get(&e, "P").fill, None);
    assert_eq!(e.undo_count(), steps + 2);
}

#[test]
fn the_fill_refuses_every_kind_that_keeps_its_own() {
    let mut e = fill_world();
    // A Crew, a Turf, a Forum, an avatar and a free text keep their own colour: the fill of a
    // shape is the colour of a Post-it and of nothing else (postit-colors, design D1 and D2).
    for at in [
        (150.0, 620.0),
        (200.0, 750.0),
        (970.0, 800.0),
        (410.0, 710.0),
        (700.0, 710.0),
    ] {
        click(&mut e, at.0, at.1);
        assert_eq!(sel(&e).len(), 1, "one shape at {at:?}");
        let before = e.document().clone();
        let steps = e.undo_count();
        set_fill(&mut e, Some("#ffd1dc"));
        assert_eq!(e.document(), &before, "the fill is refused at {at:?}");
        assert_eq!(e.undo_count(), steps, "no step at {at:?}");
        click(&mut e, 50.0, 50.0);
    }
}

#[test]
fn the_fill_of_a_post_it_to_the_current_one_records_nothing() {
    let mut e = fill_world();
    select_the_post_it(&mut e);
    let steps = e.undo_count();

    // A new Post-it writes no colour, and an empty colour is read as no fill.
    set_fill(&mut e, None);
    set_fill(&mut e, Some(""));
    assert_eq!(get(&e, "P").fill, None);
    assert_eq!(e.undo_count(), steps);

    // A press on the colour the note already shows adds no step and keeps the redo stack.
    set_fill(&mut e, Some("#bfdcf5"));
    undo(&mut e);
    let before = e.document().clone();
    set_fill(&mut e, None);
    assert_eq!(e.document(), &before);
    assert_eq!(e.redo_count(), 1);
}

#[test]
fn the_fill_of_a_post_it_is_ignored_during_a_gesture() {
    let mut e = fill_world();
    select_the_post_it(&mut e);
    let steps = e.undo_count();

    down(&mut e, 760.0, 160.0, mods());
    mv(&mut e, 800.0, 160.0);
    set_fill(&mut e, Some("#ffd1dc"));
    assert_eq!(get(&e, "P").fill, None);
    up(&mut e, 800.0, 160.0);

    assert_eq!(get(&e, "P").fill, None);
    // The drag is one entry of its own.
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn the_fill_of_a_post_it_is_ignored_while_its_text_is_open() {
    let mut e = fill_world();
    select_the_post_it(&mut e);
    key(&mut e, "enter", mods());
    assert_eq!(e.editing, Some(id("P")));
    let before = e.document().clone();
    let steps = e.undo_count();

    set_fill(&mut e, Some("#ffd1dc"));

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(get(&e, "P").fill, None);
}

#[test]
fn the_fill_of_a_post_it_changes_the_colour_alone() {
    let mut e = fill_world();
    if let Some(p) = e.doc.find_mut(&id("P")) {
        p.text = Some("**Plan**".to_owned());
        p.angle = Some(30.0);
    }
    select_the_post_it(&mut e);
    let before = get(&e, "P").clone();
    let order = ids_in_paint_order(&e);

    set_fill(&mut e, Some("#ffd1dc"));

    let after = get(&e, "P");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.angle, before.angle);
    assert_eq!(after.text, before.text);
    assert_eq!(after.parent, before.parent);
    assert_eq!(after.font, before.font);
    assert_eq!(after.text_color, before.text_color);
    assert_eq!(after.fill.as_deref(), Some("#ffd1dc"));
    assert_eq!(sel(&e), ["P"]);
    assert_eq!(ids_in_paint_order(&e), order);
}

// ---------------------------------------------------------------- the Turf toolbar

fn set_turf_kind(e: &mut Editor, kind: &str) {
    e.handle(Input::SetTurfKind {
        kind: kind.to_owned(),
        t: 0.0,
    });
}

/// A Team of Teams Turf on a Base, with a label, a disc colour, a font, a text box, a member Crew
/// holding an avatar, and a Post-it in front of everything.
fn turf_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 700.0, 500.0)),
            shape(
                "T",
                "turfTeamOfTeams",
                Some("A"),
                (150.0, 200.0, 393.0, 112.0),
            ),
            shape("C", "crewBar", Some("T"), (160.0, 210.0, 200.0, 44.0)),
            shape("V", "avatar", Some("C"), (170.0, 215.0, 20.0, 20.0)),
            shape("P", "postIt", None, (900.0, 100.0, 120.0, 120.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    if let Some(t) = e.doc.find_mut(&id("T")) {
        t.text = Some("Field".to_owned());
        t.icon_fill = Some("#7a487c".to_owned());
        t.font = Some("caveat".to_owned());
        t.text_box = Some(board_model::TextBox {
            x: 0.1,
            y: 0.2,
            w: 0.5,
            h: 0.4,
        });
    }
    e
}

/// Selects the Turf of `turf_world` by a press on its band, away from its members.
fn select_the_turf(e: &mut Editor) {
    click(e, 500.0, 280.0);
    assert_eq!(sel(e), ["T"]);
}

#[test]
fn turf_kind_changes_in_place() {
    let mut e = turf_world();
    select_the_turf(&mut e);
    let before = get(&e, "T").clone();
    let order = ids_in_paint_order(&e);

    set_turf_kind(&mut e, "turfHouse");

    let after = get(&e, "T");
    assert_eq!(after.kind.as_str(), "turfHouse");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.text, before.text);
    assert_eq!(after.fill, before.fill);
    assert_eq!(after.icon_fill, before.icon_fill);
    assert_eq!(after.font, before.font);
    assert_eq!(after.text_color, before.text_color);
    assert_eq!(after.text_box, before.text_box);
    assert_eq!(after.parent, before.parent);
    assert_eq!(sel(&e), ["T"]);
    assert_eq!(ids_in_paint_order(&e), order);
    assert_eq!(get(&e, "C").parent, Some(id("T")));
    assert_eq!(get(&e, "V").parent, Some(id("C")));
}

#[test]
fn a_turf_kind_change_is_one_entry() {
    let mut e = turf_world();
    select_the_turf(&mut e);
    let steps = e.undo_count();

    set_turf_kind(&mut e, "turfBusinessUnit");
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(get(&e, "T").kind.as_str(), "turfBusinessUnit");

    undo(&mut e);
    assert_eq!(get(&e, "T").kind.as_str(), "turfTeamOfTeams");
    e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: Mods {
            shift: true,
            ..accel()
        },
        t: 0.0,
    });
    assert_eq!(get(&e, "T").kind.as_str(), "turfBusinessUnit");
}

#[test]
fn the_current_turf_type_adds_no_entry() {
    let mut e = turf_world();
    select_the_turf(&mut e);
    let before = e.document().clone();
    let steps = e.undo_count();

    set_turf_kind(&mut e, "turfTeamOfTeams");

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn a_type_button_refuses_another_family() {
    let mut e = turf_world();
    select_the_turf(&mut e);
    let before = e.document().clone();

    set_turf_kind(&mut e, "crewBar");
    set_turf_kind(&mut e, "base");
    set_turf_kind(&mut e, "nope");
    // The old `turf` is a legacy kind: no type button offers it.
    set_turf_kind(&mut e, "turf");

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_old_turf_converts() {
    let mut e = turf_world();
    if let Some(t) = e.doc.find_mut(&id("T")) {
        t.kind = KindId::new("turf");
    }
    select_the_turf(&mut e);
    let before = get(&e, "T").clone();
    let steps = e.undo_count();

    set_turf_kind(&mut e, "turfProductArea");

    let after = get(&e, "T");
    assert_eq!(after.kind.as_str(), "turfProductArea");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.text, before.text);
    assert_eq!(after.parent, before.parent);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(sel(&e), ["T"]);

    undo(&mut e);
    assert_eq!(get(&e, "T").kind.as_str(), "turf");
    assert_eq!(get(&e, "T").text, before.text);
}

#[test]
fn an_avatar_takes_the_face_and_role_of_its_kind() {
    for (kind, face, lead) in [
        ("avatar", "grinning-face", false),
        ("avatarSlightlySmiling", "slightly-smiling-face", false),
        ("avatarRobot", "robot-01", false),
        ("avatarLead", "smiling-face-with-smiling-eyes", true),
    ] {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![],
            settings: Settings::default(),
            ..Document::default()
        });
        e.handle(Input::SetTool {
            kind: Some(kind.to_owned()),
            t: 0.0,
        });
        click(&mut e, 400.0, 300.0);
        let created = e
            .document()
            .shapes
            .iter()
            .find(|s| s.kind.as_str() == kind)
            .unwrap_or_else(|| panic!("no {kind} was created"));
        let avatar = created.avatar.clone().expect("an avatar part");
        assert_eq!(avatar.face, face, "{kind}");
        assert_eq!(avatar.lead, lead, "{kind}");
        assert_eq!(created.w, 20.0, "{kind}");
        assert_eq!(created.h, 20.0, "{kind}");
        assert_eq!(e.undo_count(), 1, "{kind}");
    }
}

#[test]
fn pressing_the_armed_tool_disarms() {
    let mut e = world();
    e.handle(Input::SetTool {
        kind: Some("crewGovernance".to_owned()),
        t: 0.0,
    });
    assert_eq!(e.tool(), Some("crewGovernance"));
    let before = e.document().clone();
    let steps = e.undo_count();

    // A second press on the pressed tile leaves no tool armed and records nothing.
    let d = e.handle(Input::SetTool {
        kind: Some("crewGovernance".to_owned()),
        t: 0.0,
    });

    assert_eq!(e.tool(), None);
    assert_eq!(d.tool, None);
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    click(&mut e, 700.0, 600.0);
    assert_eq!(e.document().shapes.len(), before.shapes.len());
}

// ---------------------------------------------------------------- the free text

/// A free text at (100, 100, 200, 20.8), selected by a click inside its box.
fn free_text() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("X", "text", None, (100.0, 100.0, 200.0, 20.8))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 110.0);
    assert_eq!(sel(&e), ["X"]);
    e
}

/// The page's measure of the free text: at this width its text needs this height.
fn measured(e: &mut Editor, width: f64, min_height: f64) {
    e.handle(Input::TextMeasured {
        id: "X".to_owned(),
        width,
        min_height,
        t: 0.0,
    });
}

fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-9, "{a} is not {b}");
}

#[test]
fn a_height_handle_sets_the_fit_mode() {
    let mut e = free_text();
    // The bottom handle of the box, 100 down.
    down(&mut e, 200.0, 120.8, mods());
    moves(&mut e, (200.0, 120.8), (200.0, 220.8));
    assert!(get(&e, "X").text_fit, "the mode is set as the drag starts");
    close(get(&e, "X").h, 120.8);
    up(&mut e, 200.0, 220.8);
    assert!(get(&e, "X").text_fit);
    assert_eq!(e.undo_count(), 1, "the mode belongs to the gesture");
}

#[test]
fn a_width_handle_keeps_the_auto_mode() {
    let mut e = free_text();
    // The right handle, 100 to the left.
    down(&mut e, 300.0, 110.0, mods());
    moves(&mut e, (300.0, 110.0), (200.0, 110.0));
    assert!(!get(&e, "X").text_fit);
    close(get(&e, "X").w, 100.0);
    up(&mut e, 200.0, 110.0);
    assert!(!get(&e, "X").text_fit);
}

#[test]
fn escape_gives_the_auto_mode_back() {
    let mut e = free_text();
    down(&mut e, 200.0, 120.8, mods());
    moves(&mut e, (200.0, 120.8), (200.0, 220.8));
    assert!(get(&e, "X").text_fit);
    key(&mut e, "Escape", mods());
    assert!(!get(&e, "X").text_fit, "Escape gives the auto mode back");
    assert_eq!(box4(get(&e, "X")), (100.0, 100.0, 200.0, 20.8));
    up(&mut e, 200.0, 220.8);
    assert!(!get(&e, "X").text_fit);
    assert_eq!(e.undo_count(), 0, "a canceled gesture is no step");
}

#[test]
fn the_fit_mode_and_the_size_are_one_entry() {
    let mut e = free_text();
    drag(&mut e, (200.0, 120.8), (200.0, 220.8));
    assert!(get(&e, "X").text_fit);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "X")), (100.0, 100.0, 200.0, 20.8));
    assert!(!get(&e, "X").text_fit, "undo gives the auto mode back");
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert!(get(&e, "X").text_fit, "redo gives the fitted box back");
    close(get(&e, "X").h, 120.8);
}

#[test]
fn a_width_resize_takes_the_exact_measured_height_of_an_auto_free_text() {
    let mut e = free_text();
    down(&mut e, 300.0, 110.0, mods());
    moves(&mut e, (300.0, 110.0), (200.0, 110.0));
    // The height of the auto mode is the page's measure at the new width, down or up.
    measured(&mut e, 100.0, 62.4);
    close(get(&e, "X").w, 100.0);
    close(get(&e, "X").h, 62.4);
    assert!(!get(&e, "X").text_fit);
    up(&mut e, 200.0, 110.0);
    close(get(&e, "X").h, 62.4);
}

#[test]
fn a_commit_stores_the_exact_height_of_an_auto_free_text_but_never_shrinks_a_fitted_one() {
    let mut e = free_text();
    // The auto mode: the height is what the text needs, both larger and smaller.
    key(&mut e, "enter", mods());
    e.handle(Input::CommitText {
        text: "a b c".to_owned(),
        min_height: 62.4,
        t: 0.0,
    });
    close(get(&e, "X").h, 62.4);
    key(&mut e, "enter", mods());
    e.handle(Input::CommitText {
        text: "x".to_owned(),
        min_height: 20.8,
        t: 0.0,
    });
    close(get(&e, "X").h, 20.8);

    // The fit mode: the box keeps the height the drag gave, whatever the text needs.
    drag(&mut e, (200.0, 120.8), (200.0, 220.8));
    let fitted = get(&e, "X").h;
    assert!(get(&e, "X").text_fit);
    key(&mut e, "enter", mods());
    e.handle(Input::CommitText {
        text: "x".to_owned(),
        min_height: 20.8,
        t: 0.0,
    });
    close(get(&e, "X").h, fitted);
}

// ---------------------------------------------------------------- the order of the selection

/// Three free Crew bars whose paint order is `p1`, `p2`, `p3` while their spatial order is `p2`
/// (top), `p1`, `p3` (bottom): a brush carries no order and must read the spatial one.
fn three_bars() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("p1", "crewBar", None, (600.0, 300.0, 100.0, 40.0)),
            shape("p2", "crewBar", None, (700.0, 100.0, 100.0, 40.0)),
            shape("p3", "crewBar", None, (600.0, 500.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// A lasso through the points, with Control held at the press (as the user draws one).
fn lasso(e: &mut Editor, points: &[(f64, f64)]) {
    let (first, rest) = points.split_first().expect("a lasso needs points");
    down(
        e,
        first.0,
        first.1,
        Mods {
            ctrl: true,
            ..Mods::default()
        },
    );
    for p in rest {
        mv(e, p.0, p.1);
    }
    up(e, first.0, first.1);
}

const AROUND_P1_AND_P2: [(f64, f64); 5] = [
    (550.0, 50.0),
    (850.0, 50.0),
    (850.0, 380.0),
    (550.0, 380.0),
    (550.0, 50.0),
];

#[test]
fn a_rectangle_gives_the_shapes_a_top_edge_then_left_edge_order() {
    let mut e = three_bars();
    drag(&mut e, (550.0, 50.0), (850.0, 380.0));
    assert_eq!(sel(&e), ["p2", "p1"]);
}

#[test]
fn a_lasso_gives_the_shapes_the_same_order_as_a_rectangle() {
    let mut e = three_bars();
    lasso(&mut e, &AROUND_P1_AND_P2);
    assert_eq!(sel(&e), ["p2", "p1"]);
}

#[test]
fn a_shift_brush_appends_the_touched_shapes_in_that_order() {
    let mut e = three_bars();
    click(&mut e, 650.0, 520.0);
    assert_eq!(sel(&e), ["p3"]);
    down(&mut e, 550.0, 50.0, shift());
    moves(&mut e, (550.0, 50.0), (850.0, 380.0));
    up(&mut e, 850.0, 380.0);
    assert_eq!(sel(&e), ["p3", "p2", "p1"]);
}

#[test]
fn a_press_on_a_shape_selected_by_a_brush_keeps_the_order() {
    let mut e = three_bars();
    drag(&mut e, (550.0, 50.0), (850.0, 380.0));
    assert_eq!(sel(&e), ["p2", "p1"]);
    // The press of a click on a selected shape keeps the selection as it is; the release narrows
    // it to the pressed shape, which is the rule of board-interaction.
    down(&mut e, 650.0, 320.0, mods());
    assert_eq!(sel(&e), ["p2", "p1"]);
    up(&mut e, 650.0, 320.0);
    assert_eq!(sel(&e), ["p1"]);
}

// ---------------------------------------------------------------- the modifiers of a press

/// The brush the page draws now: `rectangle`, `lasso` or `none`.
fn drawn_brush(e: &Editor) -> &'static str {
    match e.brush_view() {
        Some(crate::delta::Brush::Rect { .. }) => "rectangle",
        Some(crate::delta::Brush::Lasso { .. }) => "lasso",
        None => "none",
    }
}

/// Presses on the background with `m`, moves 100 pixels and returns what the press started.
fn brushed(e: &mut Editor, m: Mods) -> &'static str {
    down(e, 800.0, 700.0, m);
    mv(e, 900.0, 760.0);
    let kind = drawn_brush(e);
    up(e, 900.0, 760.0);
    kind
}

#[test]
fn the_four_modifiers_of_a_region() {
    let mut e = world();
    assert_eq!(brushed(&mut e, mods()), "rectangle");
    assert_eq!(brushed(&mut e, shift()), "rectangle");
    // Alt on the background is a plain drag: a rectangle that replaces the selection.
    assert_eq!(brushed(&mut e, alt()), "rectangle");
    assert_eq!(brushed(&mut e, ctrl()), "lasso");
}

/// A Crew bar `C` at (300, 300, 300, 44) holding two avatars `v1` and `v2`.
fn bar_with_avatars() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (300.0, 300.0, 300.0, 44.0)),
            shape("v1", "avatar", Some("C"), (400.0, 302.0, 20.0, 20.0)),
            shape("v2", "avatar", Some("C"), (500.0, 302.0, 20.0, 20.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Whether the region the page draws now adds to the selection, read from its delta.
fn brush_adds(e: &Editor) -> bool {
    serde_json::to_value(e.brush_view())
        .ok()
        .is_some_and(|v| v["additive"] == true)
}

/// The shapes the document gained since `before`, in paint order.
fn added_since<'a>(e: &'a Editor, before: &[Shape]) -> Vec<&'a Shape> {
    let known: BTreeSet<&ShapeId> = before.iter().map(|s| &s.id).collect();
    e.document()
        .shapes
        .iter()
        .filter(|s| !known.contains(&s.id))
        .collect()
}

#[test]
fn shift_press_on_a_shape_starts_an_additive_rectangle() {
    let mut e = bar_with_avatars();
    click(&mut e, 320.0, 320.0);
    assert_eq!(sel(&e), ["C"]);
    // The Shift press selects nothing by itself and moves nothing, even past the threshold.
    down(&mut e, 320.0, 320.0, shift());
    assert_eq!(sel(&e), ["C"]);
    mv(&mut e, 240.0, 240.0);
    assert!(
        brush_adds(&e),
        "a Shift press on a shape draws an additive rectangle"
    );
    assert_eq!(box4(get(&e, "C")), (300.0, 300.0, 300.0, 44.0));
    assert_eq!(drawn_brush(&e), "rectangle");
    up(&mut e, 240.0, 240.0);
    assert_eq!(sel(&e), ["C"], "the pressed shape is not toggled by a drag");
}

#[test]
fn shift_click_on_a_shape_toggles_on_release() {
    let mut e = two_bars();
    click(&mut e, 150.0, 120.0);
    assert_eq!(sel(&e), ["a"]);
    down(&mut e, 450.0, 120.0, shift());
    assert_eq!(sel(&e), ["a"], "a Shift press waits for the release");
    up(&mut e, 450.0, 120.0);
    assert_eq!(sel(&e), ["a", "b"]);
    down(&mut e, 450.0, 120.0, shift());
    up(&mut e, 450.0, 120.0);
    assert_eq!(sel(&e), ["a"], "a second Shift click removes it again");
}

#[test]
fn ctrl_wins_over_alt_and_shift() {
    let mut e = bar_with_avatars();
    click(&mut e, 320.0, 320.0);
    assert_eq!(sel(&e), ["C"]);
    // Control and Shift: a lasso that adds, from the background.
    down(
        &mut e,
        800.0,
        700.0,
        Mods {
            ctrl: true,
            shift: true,
            ..Mods::default()
        },
    );
    mv(&mut e, 900.0, 760.0);
    assert_eq!(drawn_brush(&e), "lasso");
    assert_eq!(sel(&e), ["C"], "the additive lasso keeps the selection");
    up(&mut e, 900.0, 760.0);
    // Control and Alt: a lasso on a shape, never a duplicate.
    let before = e.document().shapes.clone();
    down(&mut e, 320.0, 320.0, alt_ctrl());
    mv(&mut e, 420.0, 420.0);
    assert_eq!(drawn_brush(&e), "lasso");
    assert_eq!(e.document().shapes, before, "Control wins over Alt");
    up(&mut e, 420.0, 420.0);
}

#[test]
fn alt_click_adds_no_copy() {
    let mut e = world();
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    assert_eq!(sel(&e), ["A"]);
    let before = e.document().shapes.clone();
    down(&mut e, 100.0, 245.0, alt());
    mv(&mut e, 103.0, 245.0);
    assert_eq!(drawn_brush(&e), "none");
    up(&mut e, 103.0, 245.0);
    assert_eq!(sel(&e), ["o1"], "an Alt click selects the pressed shape");
    assert_eq!(e.document().shapes, before, "no copy was inserted");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn alt_drag_duplicates_the_pressed_shape() {
    let mut e = bar_with_avatars();
    let before = e.document().shapes.clone();
    down(&mut e, 320.0, 320.0, alt());
    moves(&mut e, (320.0, 320.0), (520.0, 320.0));
    up(&mut e, 520.0, 320.0);

    let added = added_since(&e, &before);
    assert_eq!(added.len(), 3, "the bar and its two avatars are copied");
    let copy = added
        .iter()
        .find(|s| s.kind.as_str() == "crewBar")
        .expect("the bar is copied");
    close(copy.x, 500.0);
    close(copy.y, 300.0);
    let avatars: Vec<&Shape> = added
        .iter()
        .copied()
        .filter(|s| s.kind.as_str() == "avatar")
        .collect();
    assert_eq!(avatars.len(), 2);
    for avatar in avatars {
        assert_eq!(avatar.parent.as_ref(), Some(&copy.id));
    }
    for original in &before {
        assert_eq!(
            get(&e, &original.id.0),
            original,
            "the originals are intact"
        );
    }
    assert_eq!(sel(&e), [copy.id.0.as_str()], "only the copy is selected");
}

#[test]
fn alt_drag_duplicates_the_selection_when_the_shape_is_selected() {
    let mut e = two_bars();
    click(&mut e, 150.0, 120.0);
    down(&mut e, 450.0, 120.0, shift());
    up(&mut e, 450.0, 120.0);
    assert_eq!(sel(&e), ["a", "b"]);
    let before = e.document().shapes.clone();
    down(&mut e, 150.0, 120.0, alt());
    moves(&mut e, (150.0, 120.0), (250.0, 120.0));
    up(&mut e, 250.0, 120.0);

    let added = added_since(&e, &before);
    assert_eq!(added.len(), 2, "the whole selection is duplicated");
    let mut copies: Vec<(f64, f64)> = added.iter().map(|s| (s.x, s.y)).collect();
    copies.sort_by(|a, b| a.0.total_cmp(&b.0));
    assert_eq!(copies, [(200.0, 100.0), (500.0, 100.0)]);
    let copy_ids: Vec<&str> = added.iter().map(|s| s.id.0.as_str()).collect();
    assert_eq!(sel(&e), copy_ids, "only the copies are selected");
    assert_eq!(get(&e, "a"), &before[0], "the originals are intact");
}

#[test]
fn alt_drag_on_a_group_shape_copies_it_alone() {
    let mut e = grouped_doc(
        vec![
            shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("b", "crewBar", None, (400.0, 100.0, 100.0, 40.0)),
        ],
        vec![only_group("g", None)],
    );
    for id in ["a", "b"] {
        e.doc.find_mut(&ShapeId::new(id)).unwrap().group = Some(gid("g"));
    }
    let before = e.document().shapes.clone();
    down(&mut e, 150.0, 120.0, alt());
    moves(&mut e, (150.0, 120.0), (250.0, 120.0));
    up(&mut e, 250.0, 120.0);

    let added = added_since(&e, &before);
    assert_eq!(added.len(), 1, "the pressed shape alone is copied");
    assert!(added[0].group.is_none(), "the copy belongs to no group");
    assert_eq!(e.document().groups, vec![only_group("g", None)]);
    assert_eq!(group_of(&e, "a").as_deref(), Some("g"));
    assert_eq!(group_of(&e, "b").as_deref(), Some("g"));
    close(added[0].x, 200.0);
}

#[test]
fn alt_on_the_background_is_a_plain_drag() {
    let mut e = world();
    let before = e.document().shapes.clone();
    down(&mut e, 800.0, 700.0, alt());
    mv(&mut e, 900.0, 760.0);
    assert_eq!(drawn_brush(&e), "rectangle");
    assert!(!brush_adds(&e), "Alt adds nothing on the background");
    up(&mut e, 950.0, 800.0);
    assert_eq!(e.document().shapes, before);
}

#[test]
fn escape_during_a_duplicate_drag_restores_everything() {
    let mut e = bar_with_avatars();
    let document = e.document().clone();
    let selection = e.selection().to_vec();
    down(&mut e, 320.0, 320.0, alt());
    moves(&mut e, (320.0, 320.0), (520.0, 320.0));
    assert_eq!(e.document().shapes.len(), document.shapes.len() + 3);
    key(&mut e, "escape", mods());
    up(&mut e, 520.0, 320.0);
    assert_eq!(e.document(), &document, "the document comes back as it was");
    assert_eq!(e.selection(), selection, "and the selection too");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_duplicate_drag_is_one_entry() {
    let mut e = bar_with_avatars();
    let before = e.document().shapes.clone();
    down(&mut e, 320.0, 320.0, alt());
    moves(&mut e, (320.0, 320.0), (520.0, 320.0));
    up(&mut e, 520.0, 320.0);
    assert_eq!(e.undo_count(), 1, "the insertion and the move are one step");

    key(&mut e, "z", accel());
    assert_eq!(e.document().shapes, before, "undo removes the copies");
    assert_eq!(e.undo_count(), 0);

    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(
        e.document().shapes.len(),
        before.len() + 3,
        "redo gives them back"
    );
    let copy = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "crewBar" && s.id.0 != "C")
        .expect("the copy is back");
    close(copy.x, 500.0);
    close(copy.y, 300.0);
}

#[test]
fn the_brush_relays_whether_it_adds() {
    let mut e = world();
    down(&mut e, 800.0, 700.0, mods());
    let d = e.handle(Input::PointerMove {
        x: 900.0,
        y: 760.0,
        mods: mods(),
        t: 0.0,
    });
    let brush = serde_json::to_value(d.brush.expect("a rectangle is drawn")).unwrap();
    assert_eq!(brush["type"], "rect");
    assert_eq!(brush["additive"], false, "a plain rectangle replaces");
    assert_eq!(brush["tip"]["x"], 900.0, "the tip is the pointer");
    assert_eq!(brush["tip"]["y"], 760.0);
    up(&mut e, 900.0, 760.0);

    down(&mut e, 800.0, 700.0, shift());
    let d = e.handle(Input::PointerMove {
        x: 900.0,
        y: 760.0,
        mods: shift(),
        t: 0.0,
    });
    let brush = serde_json::to_value(d.brush.expect("a rectangle is drawn")).unwrap();
    assert_eq!(brush["type"], "rect");
    assert_eq!(brush["additive"], true, "a Shift rectangle adds");
    assert_eq!(brush["tip"]["x"], 900.0);
    up(&mut e, 900.0, 760.0);
}

#[test]
fn ctrl_press_on_a_shape_starts_a_lasso() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, ctrl());
    mv(&mut e, 140.0, 200.0);
    assert_eq!(drawn_brush(&e), "lasso");
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    up(&mut e, 140.0, 200.0);
}

#[test]
fn an_alt_press_on_a_handle_still_resizes() {
    let mut e = world();
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    // The bottom right handle of A is at its box corner (300, 300).
    down(&mut e, 300.0, 300.0, alt());
    mv(&mut e, 350.0, 350.0);
    assert_eq!(drawn_brush(&e), "none");
    up(&mut e, 350.0, 350.0);
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 250.0, 250.0));
}

#[test]
fn set_shadows_records_no_entry_and_changes_the_setting() {
    let mut e = world();
    let d = e.handle(Input::SetShadows {
        enabled: false,
        t: 0.0,
    });
    assert!(!e.document().settings.shadows);
    assert!(!d.shadows);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.can_undo());
    let d = e.handle(Input::SetShadows {
        enabled: true,
        t: 0.0,
    });
    assert!(e.document().settings.shadows);
    assert!(d.shadows);
    assert_eq!(e.undo_count(), 0);
}

// ---------------------------------------------------------------- the composition commands

/// Three free Crew bars of different sizes, far apart so that no footprint ever constrains them:
/// `R` (100 wide) is the reference a test selects first, `A` (200 wide) is below it and `B` (300
/// wide) to its right.
fn compose_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("R", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("A", "crewBar", None, (100.0, 300.0, 200.0, 80.0)),
            shape("B", "crewBar", None, (500.0, 100.0, 300.0, 60.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Selects `R` first, then Shift-clicks `A` and `B`: the order is the one of the clicks.
fn select_compose_world(e: &mut Editor) {
    click(e, 150.0, 120.0);
    down(e, 200.0, 340.0, shift());
    up(e, 200.0, 340.0);
    down(e, 650.0, 130.0, shift());
    up(e, 650.0, 130.0);
    assert_eq!(sel(e), ["R", "A", "B"]);
}

fn compose(e: &mut Editor, command: ComposeCommand) {
    e.handle(Input::Compose {
        command,
        text_mins: Vec::new(),
        t: 0.0,
    });
}

/// A Base `A` at (100, 100, 200, 200) with a Crew member `m1` and an avatar `v1`, and a free bar
/// `F` at (400, 600) far below it: the reference of the tests of the carried members.
fn base_with_reference() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("m1", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
            shape("v1", "avatar", Some("A"), (110.0, 110.0, 20.0, 20.0)),
            shape("F", "crewBar", None, (400.0, 600.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Selects the free bar `F` first (the reference), then the Base `A` on its outline.
fn select_base_after_reference(e: &mut Editor) {
    click(e, 450.0, 620.0);
    down(e, 100.0, 200.0, shift());
    up(e, 100.0, 200.0);
    assert_eq!(sel(e), ["F", "A"]);
}

#[test]
fn a_composition_command_records_exactly_one_entry() {
    let mut e = compose_world();
    select_compose_world(&mut e);
    assert_eq!(e.undo_count(), 0);

    compose(&mut e, ComposeCommand::SameWidth);

    assert_eq!(box4(get(&e, "R")), (100.0, 100.0, 100.0, 40.0));
    assert_eq!(box4(get(&e, "A")), (100.0, 300.0, 100.0, 80.0));
    assert_eq!(box4(get(&e, "B")), (500.0, 100.0, 100.0, 60.0));
    assert_eq!(e.undo_count(), 1);
    // The selection is untouched: the palette stays and the reference stays the reference.
    assert_eq!(sel(&e), ["R", "A", "B"]);
}

#[test]
fn undo_restores_every_changed_shape_and_redo_restores_them_exactly() {
    let mut e = compose_world();
    select_compose_world(&mut e);
    compose(&mut e, ComposeCommand::AlignLeft);
    let aligned: Vec<_> = ["R", "A", "B"].iter().map(|s| box4(get(&e, s))).collect();

    key(&mut e, "z", accel());
    assert_eq!(
        ["R", "A", "B"].map(|s| box4(get(&e, s))),
        [
            (100.0, 100.0, 100.0, 40.0),
            (100.0, 300.0, 200.0, 80.0),
            (500.0, 100.0, 300.0, 60.0)
        ]
    );
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(
        ["R", "A", "B"]
            .iter()
            .map(|s| box4(get(&e, s)))
            .collect::<Vec<_>>(),
        aligned
    );
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_composition_command_that_changes_nothing_records_no_entry_and_keeps_redo() {
    let mut e = compose_world();
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 340.0, shift());
    up(&mut e, 200.0, 340.0);
    assert_eq!(sel(&e), ["R", "A"]);

    compose(&mut e, ComposeCommand::AlignTop);
    assert_eq!(get(&e, "A").y, 100.0);
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(get(&e, "A").y, 300.0);
    assert!(e.can_redo());

    // Both are already at x = 100: nothing changes, and the redo stack is kept.
    compose(&mut e, ComposeCommand::AlignLeft);
    assert_eq!(e.undo_count(), 0);
    assert!(e.can_redo());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(get(&e, "A").y, 100.0);
}

#[test]
fn a_composition_command_is_ignored_while_a_drag_runs() {
    let mut e = compose_world();
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 340.0, shift());
    up(&mut e, 200.0, 340.0);
    assert_eq!(sel(&e), ["R", "A"]);
    down(&mut e, 150.0, 120.0, mods());
    moves(&mut e, (150.0, 120.0), (190.0, 160.0));
    let dragged = box4(get(&e, "A"));

    compose(&mut e, ComposeCommand::SameWidth);
    assert_eq!(box4(get(&e, "A")), dragged);
    assert_eq!(e.undo_count(), 0);

    up(&mut e, 190.0, 160.0);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_composition_command_is_ignored_while_a_text_is_open() {
    let mut e = compose_world();
    select_compose_world(&mut e);
    // Opening a text is session state; its guard is what keeps a command out of the undo step.
    e.editing = Some(id("R"));
    let before = e.document().clone();

    compose(&mut e, ComposeCommand::SameWidth);

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_members_of_a_selected_base_follow_it() {
    let mut e = base_with_reference();
    select_base_after_reference(&mut e);

    compose(&mut e, ComposeCommand::AlignLeft);

    // The Base takes the left edge of the reference (x = 400) and its members move by the same
    // offset: m1 stays 50 across and 80 down from the corner of the Base, and the avatar too.
    assert_eq!(box4(get(&e, "A")), (400.0, 100.0, 200.0, 200.0));
    assert_eq!(box4(get(&e, "m1")), (450.0, 180.0, 100.0, 40.0));
    assert_eq!(box4(get(&e, "v1")), (410.0, 110.0, 20.0, 20.0));
    assert_eq!(box4(get(&e, "F")), (400.0, 600.0, 100.0, 40.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn same_width_scales_the_members_of_a_base() {
    let mut e = base_with_reference();
    select_base_after_reference(&mut e);

    compose(&mut e, ComposeCommand::SameWidth);

    // A goes from 200 to 100 wide: the factor of 0.5 applies to the members, and 1 down.
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 100.0, 200.0));
    assert_eq!(box4(get(&e, "m1")), (125.0, 180.0, 50.0, 40.0));
    // The avatar cannot be resized: its size stays and its center follows the scale. Its center
    // was 20 across from the corner of the Base, so it is 10 across after the halving.
    assert_eq!(box4(get(&e, "v1")), (100.0, 110.0, 20.0, 20.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn with_member_scaling_off_a_composed_resize_keeps_the_members_still() {
    let mut e = base_with_reference();
    e.doc.settings.scale_members = false;
    select_base_after_reference(&mut e);

    compose(&mut e, ComposeCommand::SameWidth);

    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 100.0, 200.0));
    assert_eq!(box4(get(&e, "m1")), (150.0, 180.0, 100.0, 40.0));
    assert_eq!(box4(get(&e, "v1")), (110.0, 110.0, 20.0, 20.0));
}

// ---------------------------------------------------------------- groups

fn gid(id: &str) -> board_model::GroupId {
    board_model::GroupId::new(id)
}

fn group_input(e: &mut Editor) {
    e.handle(Input::GroupUnits { t: 0.0 });
}

fn ungroup_input(e: &mut Editor) {
    e.handle(Input::UngroupUnits { t: 0.0 });
}

fn group_of(e: &Editor, shape: &str) -> Option<String> {
    get(e, shape).group.as_ref().map(|g| g.0.clone())
}

fn grouped_doc(shapes: Vec<Shape>, groups: Vec<board_model::Group>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        settings: Settings::default(),
        groups,
        ..Document::default()
    });
    e
}

fn only_group(id: &str, parent: Option<&str>) -> board_model::Group {
    board_model::Group {
        id: gid(id),
        parent: parent.map(gid),
    }
}

/// Two free bars `a` and `b`, far apart.
fn two_bars() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("b", "crewBar", None, (400.0, 100.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// `o` holds the inner group `i` (`a`, `b`) and two other shapes `t` and `u`.
fn outer_with_inner() -> Editor {
    let mut shapes = vec![
        shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
        shape("b", "crewBar", None, (220.0, 100.0, 100.0, 40.0)),
        shape("t", "turf", None, (100.0, 200.0, 300.0, 100.0)),
        shape("u", "turf", None, (100.0, 340.0, 300.0, 100.0)),
    ];
    for s in &mut shapes {
        s.group = Some(gid(if s.id.0 == "a" || s.id.0 == "b" {
            "i"
        } else {
            "o"
        }));
    }
    grouped_doc(
        shapes,
        vec![only_group("o", None), only_group("i", Some("o"))],
    )
}

#[test]
fn two_units_make_one_group_and_keep_the_selection() {
    let mut e = two_bars();
    e.selection = vec![id("a"), id("b")];
    group_input(&mut e);
    assert_eq!(e.document().groups, vec![only_group("group-0", None)]);
    assert_eq!(group_of(&e, "a").as_deref(), Some("group-0"));
    assert_eq!(group_of(&e, "b").as_deref(), Some("group-0"));
    assert_eq!(sel(&e), ["a", "b"]);
    assert_eq!(e.undo_count(), 1);
    assert_eq!(e.document().next_id, 1, "the id comes from the counter");
}

#[test]
fn an_existing_group_becomes_a_child_of_the_new_one() {
    let mut e = grouped_doc(
        vec![
            shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("b", "crewBar", None, (220.0, 100.0, 100.0, 40.0)),
            shape("c", "turf", None, (100.0, 200.0, 300.0, 100.0)),
        ],
        vec![only_group("o", None)],
    );
    e.doc.shapes[0].group = Some(gid("o"));
    e.doc.shapes[1].group = Some(gid("o"));
    e.selection = vec![id("a"), id("b"), id("c")];
    group_input(&mut e);
    assert_eq!(
        e.document().groups,
        vec![
            only_group("o", Some("group-0")),
            only_group("group-0", None)
        ]
    );
    assert_eq!(group_of(&e, "c").as_deref(), Some("group-0"));
    assert_eq!(group_of(&e, "a").as_deref(), Some("o"));
}

#[test]
fn a_descended_inner_group_is_grouped_with_a_free_shape_and_leaves_its_outer_group() {
    let mut e = outer_with_inner();
    let mut f = shape("f", "turf", None, (500.0, 100.0, 100.0, 40.0));
    f.group = None;
    e.doc.shapes.push(f);
    e.selection = vec![id("a"), id("b"), id("f")];
    group_input(&mut e);
    let groups = &e.document().groups;
    let inner = groups.iter().find(|g| g.id == gid("i")).unwrap();
    assert_eq!(inner.parent, Some(gid("group-0")));
    let outer = groups.iter().find(|g| g.id == gid("o")).unwrap();
    assert_eq!(outer.parent, None);
    assert_eq!(group_of(&e, "f").as_deref(), Some("group-0"));
    assert_eq!(group_of(&e, "a").as_deref(), Some("i"));
    // The outer group keeps its two other shapes and survives.
    assert_eq!(group_of(&e, "t").as_deref(), Some("o"));
    assert_eq!(group_of(&e, "u").as_deref(), Some("o"));
    assert_eq!(sel(&e), ["a", "b", "f"]);
}

#[test]
fn grouping_fewer_than_two_units_does_nothing_and_adds_no_step() {
    let mut e = two_bars();
    e.selection = vec![id("a")];
    group_input(&mut e);
    assert!(e.document().groups.is_empty());
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn ungroup_removes_one_level_of_each_selected_group() {
    let mut e = grouped_doc(
        vec![
            shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("b", "crewBar", None, (220.0, 100.0, 100.0, 40.0)),
        ],
        vec![only_group("o", None)],
    );
    e.doc.shapes[0].group = Some(gid("o"));
    e.doc.shapes[1].group = Some(gid("o"));
    e.selection = vec![id("a"), id("b")];
    ungroup_input(&mut e);
    assert!(e.document().groups.is_empty());
    assert!(e.document().shapes.iter().all(|s| s.group.is_none()));
    assert_eq!(sel(&e), ["a", "b"]);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn ungrouping_a_descended_inner_group_keeps_the_outer_group() {
    let mut e = outer_with_inner();
    e.selection = vec![id("a"), id("b")];
    ungroup_input(&mut e);
    assert_eq!(e.document().groups, vec![only_group("o", None)]);
    assert_eq!(group_of(&e, "a").as_deref(), Some("o"));
    assert_eq!(group_of(&e, "b").as_deref(), Some("o"));
    assert_eq!(group_of(&e, "t").as_deref(), Some("o"));
    assert_eq!(sel(&e), ["a", "b"]);
}

#[test]
fn ungrouping_needs_a_whole_selected_group() {
    let mut e = outer_with_inner();
    e.selection = vec![id("a")];
    ungroup_input(&mut e);
    assert_eq!(e.undo_count(), 0);
    assert_eq!(e.document().groups.len(), 2);
}

#[test]
fn undo_and_redo_of_the_group_commands_give_the_same_ids() {
    let mut e = two_bars();
    e.selection = vec![id("a"), id("b")];
    group_input(&mut e);
    let groups = e.document().groups.clone();
    ungroup_input(&mut e);
    assert!(e.document().groups.is_empty());
    key(&mut e, "z", accel());
    assert_eq!(e.document().groups, groups);
    key(&mut e, "z", accel());
    assert!(e.document().groups.is_empty());
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(e.document().groups, groups);
}

#[test]
fn the_group_commands_do_nothing_during_a_gesture_or_with_a_text_open() {
    let mut e = two_bars();
    e.selection = vec![id("a"), id("b")];
    down(&mut e, 150.0, 120.0, mods());
    group_input(&mut e);
    assert!(e.document().groups.is_empty());
    up(&mut e, 150.0, 120.0);

    e.editing = Some(id("a"));
    group_input(&mut e);
    assert!(e.document().groups.is_empty());
}

// ---------------------------------------------------------------- composing on units

/// `g` holds the two bars `a` and `b`; `F` is a free reference bar far to their right.
fn group_and_reference() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("a", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("b", "crewBar", None, (100.0, 200.0, 100.0, 40.0)),
            shape("F", "crewBar", None, (400.0, 300.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        groups: vec![only_group("g", None)],
        ..Document::default()
    });
    for id in ["a", "b"] {
        e.doc
            .find_mut(&board_model::ShapeId::new(id))
            .unwrap()
            .group = Some(gid("g"));
    }
    e
}

fn select_reference_then_group(e: &mut Editor, members: &[&str]) {
    e.selection = std::iter::once(id("F"))
        .chain(members.iter().map(|s| id(s)))
        .collect();
}

#[test]
fn align_left_moves_every_shape_of_a_group_to_the_reference() {
    let mut e = group_and_reference();
    select_reference_then_group(&mut e, &["a", "b"]);

    compose(&mut e, ComposeCommand::AlignLeft);

    // The box of the group is 100 wide at x = 100; F is at x = 400: every shape moves by 300.
    assert_eq!(pos(&e, "a"), (400.0, 100.0));
    assert_eq!(pos(&e, "b"), (400.0, 200.0));
    assert_eq!(box4(get(&e, "a")), (400.0, 100.0, 100.0, 40.0), "no resize");
    assert_eq!(pos(&e, "F"), (400.0, 300.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn align_top_moves_every_shape_of_a_group_by_the_same_offset() {
    let mut e = group_and_reference();
    select_reference_then_group(&mut e, &["b", "a"]);

    compose(&mut e, ComposeCommand::AlignTop);

    assert_eq!(pos(&e, "a"), (100.0, 300.0));
    assert_eq!(pos(&e, "b"), (100.0, 400.0));
    assert_eq!(pos(&e, "F"), (400.0, 300.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn same_width_leaves_a_group_as_it_is() {
    let mut e = group_and_reference();
    select_reference_then_group(&mut e, &["a", "b"]);

    compose(&mut e, ComposeCommand::SameWidth);
    compose(&mut e, ComposeCommand::SameHeight);

    assert_eq!(box4(get(&e, "a")), (100.0, 100.0, 100.0, 40.0));
    assert_eq!(box4(get(&e, "b")), (100.0, 200.0, 100.0, 40.0));
    assert_eq!(e.undo_count(), 0);
}

/// `g` holds the Base `A` and the Turf `T`; `M` is a Crew bar inside `A` but outside the group.
fn group_with_base() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("T", "turf", None, (100.0, 320.0, 200.0, 100.0)),
            shape("M", "crewBar", Some("A"), (150.0, 180.0, 100.0, 40.0)),
            shape("F", "crewBar", None, (700.0, 100.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        groups: vec![only_group("g", None)],
        ..Document::default()
    });
    for id in ["A", "T"] {
        e.doc
            .find_mut(&board_model::ShapeId::new(id))
            .unwrap()
            .group = Some(gid("g"));
    }
    e
}

#[test]
fn a_base_in_a_moving_group_carries_its_member_once() {
    let mut e = group_with_base();
    e.selection = vec![id("F"), id("A"), id("T")];

    compose(&mut e, ComposeCommand::AlignLeft);

    // The box of the group is at x = 100; F is at x = 700: everything moves by 600, once.
    assert_eq!(pos(&e, "A"), (700.0, 100.0));
    assert_eq!(pos(&e, "T"), (700.0, 320.0));
    assert_eq!(pos(&e, "M"), (750.0, 180.0));
    assert_eq!(box4(get(&e, "M")), (750.0, 180.0, 100.0, 40.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn the_non_overlap_rule_stops_a_moving_group_as_one_body() {
    // `B` sits between the group and the reference; the Base `A` of the group may not reach it.
    let mut e = group_with_base();
    e.doc
        .shapes
        .push(shape("B", "base", None, (400.0, 100.0, 200.0, 200.0)));
    e.selection = vec![id("F"), id("A"), id("T")];

    compose(&mut e, ComposeCommand::AlignLeft);

    // A moves right until its outline touches the left of B at x = 400: 100 units at most.
    let (ax, _) = pos(&e, "A");
    assert!((ax - 200.0).abs() < 1.0, "A stopped at {ax}");
    // The Turf moved with the group, by the very same offset.
    let (tx, ty) = pos(&e, "T");
    assert!(
        (tx - (100.0 + (ax - 100.0))).abs() < 1e-9,
        "the Turf is rigid"
    );
    assert_eq!(ty, 320.0);
    assert_eq!(pos(&e, "M").0, ax + 50.0, "the member follows its Base");
    assert_eq!(e.undo_count(), 1);
}

// ---------------------------------------------------------------- deleting and the groups

/// The group `g` holds the two bars `a` and `b`.
fn group_of_two() -> Editor {
    let mut e = two_bars();
    e.doc.groups.push(only_group("g", None));
    for id in ["a", "b"] {
        e.doc.find_mut(&ShapeId::new(id)).unwrap().group = Some(gid("g"));
    }
    e
}

fn delete(e: &mut Editor) {
    key(e, "Delete", mods());
}

#[test]
fn deleting_a_shape_dissolves_a_group_left_with_one_child() {
    let mut e = group_of_two();
    e.selection = vec![id("a")];
    delete(&mut e);
    assert_eq!(e.document().shapes.len(), 1);
    assert!(e.document().groups.is_empty(), "the group of one is gone");
    assert_eq!(group_of(&e, "b"), None);
    assert_eq!(e.undo_count(), 1);

    key(&mut e, "z", accel());
    assert_eq!(e.document().shapes.len(), 2);
    assert_eq!(
        e.document().groups,
        vec![only_group("g", None)],
        "the same group id comes back"
    );
    assert_eq!(group_of(&e, "a").as_deref(), Some("g"));
    assert_eq!(group_of(&e, "b").as_deref(), Some("g"));

    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            ..accel()
        },
    );
    assert_eq!(e.document().shapes.len(), 1);
    assert!(e.document().groups.is_empty());
}

#[test]
fn deleting_every_shape_of_a_group_removes_its_groups() {
    let mut e = outer_with_inner();
    e.selection = vec![id("a"), id("b"), id("t"), id("u")];
    delete(&mut e);
    assert!(e.document().shapes.is_empty());
    assert!(e.document().groups.is_empty());
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn cutting_a_shape_of_a_group_dissolves_it_in_the_same_step() {
    let mut e = group_of_two();
    e.selection = vec![id("a")];
    // A cut is a copy then a delete: one history step in the page, one here.
    assert!(e.copy_fragment().is_some());
    delete(&mut e);
    assert!(e.document().groups.is_empty());
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(e.document().groups, vec![only_group("g", None)]);
}

// ---------------------------------------------------------------- the magnet (grid-snap)

/// Turns the grid and the magnet on, as the toolbar switches do.
fn magnet_on(e: &mut Editor) {
    e.handle(Input::SetGrid {
        enabled: true,
        t: 0.0,
    });
    e.handle(Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
}

fn is_dot(value: f64) -> bool {
    (value - (value / 20.0).round() * 20.0).abs() < 1e-9
}

/// Press, move in 20 steps with the given modifiers, release.
fn drag_with(e: &mut Editor, from: (f64, f64), to: (f64, f64), m: Mods) {
    down(e, from.0, from.1, m);
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        e.handle(Input::PointerMove {
            x: from.0 + (to.0 - from.0) * t,
            y: from.1 + (to.1 - from.1) * t,
            mods: m,
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: to.0,
        y: to.1,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

fn free_bar(x: f64, y: f64) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("f", "crewBar", None, (x, y, 100.0, 40.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

#[test]
fn a_snapped_move_lands_on_a_dot() {
    let mut e = free_bar(100.0, 100.0);
    magnet_on(&mut e);
    drag(&mut e, (150.0, 120.0), (163.0, 127.0));
    assert_eq!(pos(&e, "f"), (120.0, 100.0));
    assert!(is_dot(get(&e, "f").x) && is_dot(get(&e, "f").y));
}

#[test]
fn the_snap_uses_the_moved_set_box() {
    // The Base is off-grid on both axes and its member overhangs its top left: the box of the two
    // is what snaps, so the Base alone is not put on a dot.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (107.0, 107.0, 200.0, 200.0)),
            shape("o", "crewBar", Some("A"), (67.0, 97.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    drag(&mut e, (207.0, 207.0), (220.0, 214.0));
    let a = get(&e, "A");
    let o = get(&e, "o");
    assert!(is_dot(a.x.min(o.x)) && is_dot(a.y.min(o.y)), "{a:?} {o:?}");
    assert_eq!((a.x - 107.0, a.y - 107.0), (o.x - 67.0, o.y - 97.0));
    assert!(!is_dot(a.y), "the Base is not snapped on its own");
}

#[test]
fn a_selection_and_a_group_snap_as_one_block() {
    let two = || {
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![
                shape("a", "crewBar", None, (303.0, 303.0, 100.0, 40.0)),
                shape("b", "crewBar", None, (403.0, 403.0, 100.0, 40.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        });
        e
    };
    let mut selection = two();
    click(&mut selection, 353.0, 323.0);
    down(&mut selection, 403.0, 423.0, shift());
    up(&mut selection, 403.0, 423.0);
    assert_eq!(sel(&selection), ["a", "b"]);
    magnet_on(&mut selection);
    drag(&mut selection, (353.0, 323.0), (366.0, 330.0));
    assert_eq!(pos(&selection, "a"), (320.0, 320.0));
    assert_eq!(pos(&selection, "b"), (420.0, 420.0));

    let mut grouped = two();
    grouped.doc.groups.push(only_group("g", None));
    for name in ["a", "b"] {
        grouped.doc.find_mut(&id(name)).unwrap().group = Some(gid("g"));
    }
    click(&mut grouped, 353.0, 323.0);
    assert_eq!(sel(&grouped), ["a", "b"]);
    magnet_on(&mut grouped);
    drag(&mut grouped, (353.0, 323.0), (366.0, 330.0));
    assert_eq!(pos(&grouped, "a"), (320.0, 320.0));
    assert_eq!(pos(&grouped, "b"), (420.0, 420.0));
}

#[test]
fn the_magnet_yields_to_a_contact() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            // Its left edge is off the grid, so the contact is off the grid too.
            shape("B", "base", None, (505.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    drag(&mut e, (100.0, 200.0), (400.0, 200.0));
    assert!((get(&e, "A").x - 305.0).abs() < 1e-3, "{}", get(&e, "A").x);
    assert!(!is_dot(get(&e, "A").x), "the clamp wins over the magnet");
}

#[test]
fn a_snapped_resize_lands_the_dragged_edge() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    click(&mut e, 200.0, 200.0);
    drag(&mut e, (300.0, 200.0), (313.0, 200.0));
    assert_eq!(box4(get(&e, "P")), (100.0, 100.0, 220.0, 200.0));
}

#[test]
fn the_opposite_edge_stays_with_the_magnet() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    click(&mut e, 200.0, 200.0);
    drag(&mut e, (100.0, 200.0), (87.0, 200.0));
    assert_eq!(box4(get(&e, "P")), (80.0, 100.0, 220.0, 200.0));
}

#[test]
fn alt_and_shift_on_a_corner_do_not_snap() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    click(&mut e, 200.0, 200.0);
    drag_with(&mut e, (300.0, 200.0), (313.0, 200.0), alt());
    let p = get(&e, "P");
    assert_eq!(box4(p), (87.0, 100.0, 226.0, 200.0));
    assert!(!is_dot(p.x + p.w));

    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 100.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    click(&mut e, 200.0, 150.0);
    drag_with(&mut e, (300.0, 200.0), (313.0, 207.0), shift());
    let p = get(&e, "P");
    assert!((p.w / p.h - 2.0).abs() < 1e-9, "{p:?}");
    assert_eq!((p.x, p.y), (100.0, 100.0));
    assert!(!is_dot(p.x + p.w) && !is_dot(p.y + p.h));
}

#[test]
fn the_minimum_wins_over_the_magnet() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    click(&mut e, 200.0, 200.0);
    drag(&mut e, (300.0, 200.0), (-300.0, 200.0));
    assert_eq!(box4(get(&e, "P")), (100.0, 100.0, 60.0, 200.0));
}

#[test]
fn a_snapped_creation_lands_its_corner() {
    let mut e = Editor::new();
    e.seed(Document::default());
    magnet_on(&mut e);
    e.handle(Input::SetTool {
        kind: Some("crewBar".to_owned()),
        t: 0.0,
    });
    click(&mut e, 600.0, 300.0);
    let created = e.document().shapes.first().expect("one shape");
    assert_eq!(box4(created), (380.0, 280.0, 452.0, 44.0));
    assert!(is_dot(created.x) && is_dot(created.y));
}

#[test]
fn the_base_placement_wins_over_the_magnet() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("A", "base", None, (100.0, 100.0, 416.0, 400.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    magnet_on(&mut e);
    e.handle(Input::SetTool {
        kind: Some("base".to_owned()),
        t: 0.0,
    });
    click(&mut e, 400.0, 300.0);
    let created = e.document().shapes.last().expect("one shape");
    let gap = created.x - (100.0 + 416.0);
    assert!((16.0..17.0).contains(&gap), "gap {gap}");
    assert!(!is_dot(created.x), "the placement wins over the magnet");
}

#[test]
fn set_grid_and_set_snap_record_no_entry_and_change_the_settings() {
    let mut e = world();
    let steps = e.undo_count();
    let delta = e.handle(Input::SetGrid {
        enabled: true,
        t: 0.0,
    });
    assert!(e.document().settings.grid);
    assert!(delta.grid);
    assert!(!delta.snap);
    let delta = e.handle(Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    assert!(e.document().settings.snap);
    assert!(delta.snap);
    assert_eq!(e.undo_count(), steps, "a switch is never an undo step");
    let delta = e.handle(Input::SetGrid {
        enabled: false,
        t: 0.0,
    });
    assert!(!e.document().settings.grid);
    assert!(!delta.grid);
    assert!(
        e.document().settings.snap,
        "the two settings are independent"
    );
}

// ---------------------------------------------------------------- the alignment guides (alignment-guides)

use crate::delta::Camera;

/// Turns the guides off, as the toolbar switch does.
fn guides_off(e: &mut Editor) {
    e.handle(Input::SetGuides {
        enabled: false,
        t: 0.0,
    });
}

/// A free bar A at (100, 100, 100, 40) and a narrower reference B at (500, 300, 60, 40): only
/// their left edges can align.
fn guide_bars() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (500.0, 300.0, 60.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// A free bar A at (100, 100, 100, 40) and a reference B whose left edge is at 400: the right
/// edge of A lands on it after a resize.
fn resize_bars() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (400.0, 300.0, 60.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// One pointer move, returning the delta it produced (the guides live in it only).
fn mv_delta(e: &mut Editor, x: f64, y: f64) -> Delta {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: mods(),
        t: 0.0,
    })
}

fn mv_with(e: &mut Editor, x: f64, y: f64, m: Mods) -> Delta {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: m,
        t: 0.0,
    })
}

fn guide_ats(d: &Delta) -> Vec<(crate::delta::GuideAxis, f64)> {
    d.guides.iter().map(|g| (g.axis, g.at)).collect()
}

#[test]
fn a_move_snaps_its_left_edge_and_reports_one_guide() {
    use crate::delta::GuideAxis;
    let mut e = guide_bars();
    down(&mut e, 150.0, 120.0, mods());
    // The pointer would leave A's left edge 4 to the right of B's left edge.
    let d = mv_delta(&mut e, 554.0, 120.0);
    assert_eq!(pos(&e, "A"), (500.0, 100.0));
    assert_eq!(d.guides.len(), 1, "{:?}", d.guides);
    let g = &d.guides[0];
    assert_eq!(g.axis, GuideAxis::Vertical);
    assert_eq!(g.at, 500.0);
    // The span is the union of the two boxes on the cross axis, plus the margin of 8.
    assert_eq!((g.from, g.to), (92.0, 348.0));
    assert!(d.size_guides.is_empty());
}

#[test]
fn the_move_reports_every_coincident_line() {
    use crate::delta::GuideAxis;
    // A's left edge lands on one reference's left and its centre on another's, both 4 away.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("r1", "crewBar", None, (504.0, 500.0, 10.0, 10.0)),
            shape("r2", "crewBar", None, (554.0, 500.0, 10.0, 10.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    down(&mut e, 150.0, 120.0, mods());
    let d = mv_delta(&mut e, 550.0, 120.0);
    assert_eq!(get(&e, "A").x, 504.0);
    assert_eq!(
        guide_ats(&d),
        [(GuideAxis::Vertical, 504.0), (GuideAxis::Vertical, 554.0)]
    );
}

#[test]
fn the_move_uses_the_box_of_a_base_and_its_members() {
    use crate::delta::GuideAxis;
    // M overhangs the left of the Base: the box of the two is what aligns on the other Base.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("B1", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("M", "crewBar", Some("B1"), (60.0, 150.0, 100.0, 40.0)),
            shape("B2", "base", None, (500.0, 700.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    // A press inside the Base, where no member covers it.
    down(&mut e, 250.0, 180.0, mods());
    let d = mv_delta(&mut e, 694.0, 180.0);
    let b1 = get(&e, "B1");
    let m = get(&e, "M");
    assert_eq!((b1.x, m.x), (540.0, 500.0));
    assert_eq!(b1.x - 100.0, m.x - 60.0, "the set moved as one block");
    assert_eq!(guide_ats(&d), [(GuideAxis::Vertical, 500.0)]);
}

#[test]
fn a_member_is_never_a_reference_of_its_base() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("B1", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("M", "crewBar", Some("B1"), (60.0, 150.0, 100.0, 40.0)),
            shape("R", "base", None, (900.0, 700.0, 100.0, 100.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    down(&mut e, 250.0, 180.0, mods());
    let d = mv_delta(&mut e, 253.0, 180.0);
    // The moved set is alone near its own lines: the overhanging member is part of it, never a
    // reference, so nothing coincides.
    assert!(d.guides.is_empty(), "{:?}", d.guides);
}

#[test]
fn the_threshold_is_in_screen_pixels() {
    // The same 4 document units are 4 screen pixels at 100 % and 8 at 200 %.
    let mut one = guide_bars();
    down(&mut one, 150.0, 120.0, mods());
    let d = mv_delta(&mut one, 554.0, 120.0);
    assert_eq!(get(&one, "A").x, 500.0);
    assert_eq!(d.guides.len(), 1);

    let mut two = guide_bars();
    two.set_camera(Camera {
        x: 0.0,
        y: 0.0,
        zoom: 2.0,
    });
    down(&mut two, 300.0, 240.0, mods());
    // Document (554, 120) is screen (1108, 240) at 200 %.
    let d = mv_delta(&mut two, 1108.0, 240.0);
    assert_eq!(get(&two, "A").x, 504.0);
    assert!(d.guides.is_empty(), "{:?}", d.guides);
}

#[test]
fn the_clamp_wins_and_no_guide_is_reported() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            // Its left edge is off the grid and its center is on A's, so the contact is exact.
            shape("B", "base", None, (505.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    down(&mut e, 100.0, 200.0, mods());
    let d = mv_delta(&mut e, 507.0, 200.0);
    assert!((get(&e, "A").x - 305.0).abs() < 1e-3, "{}", get(&e, "A").x);
    assert!(d.guides.is_empty(), "{:?}", d.guides);
}

#[test]
fn a_resize_snaps_its_dragged_edge() {
    use crate::delta::GuideAxis;
    let mut e = resize_bars();
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, mods());
    let d = mv_delta(&mut e, 404.0, 120.0);
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 300.0, 40.0));
    assert_eq!(guide_ats(&d), [(GuideAxis::Vertical, 400.0)]);
    assert!(d.size_guides.is_empty());
}

#[test]
fn only_the_dragged_edge_is_reported() {
    use crate::delta::GuideAxis;
    // A and C share their left edge, but only A's right edge is dragged.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("C", "crewBar", None, (100.0, 500.0, 60.0, 40.0)),
            shape("B", "crewBar", None, (400.0, 300.0, 60.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, mods());
    let d = mv_delta(&mut e, 404.0, 120.0);
    assert_eq!(guide_ats(&d), [(GuideAxis::Vertical, 400.0)]);
}

#[test]
fn a_resize_matches_a_width_and_reports_two_markers() {
    use crate::delta::{GuideAxis, GuideBox};
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (500.0, 300.0, 220.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, mods());
    let d = mv_delta(&mut e, 316.0, 120.0);
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 220.0, 40.0));
    assert_eq!(d.size_guides.len(), 1, "{:?}", d.size_guides);
    let s = &d.size_guides[0];
    assert_eq!(s.axis, GuideAxis::Vertical);
    assert_eq!(s.value, 220.0);
    assert_eq!(
        s.boxes,
        [
            GuideBox {
                x: 100.0,
                y: 100.0,
                w: 220.0,
                h: 40.0
            },
            GuideBox {
                x: 500.0,
                y: 300.0,
                w: 220.0,
                h: 40.0
            }
        ]
    );
}

#[test]
fn a_resize_matches_a_height() {
    use crate::delta::GuideAxis;
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (500.0, 300.0, 100.0, 80.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 150.0, 140.0, mods());
    let d = mv_delta(&mut e, 150.0, 176.0);
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 100.0, 80.0));
    assert_eq!(d.size_guides.len(), 1, "{:?}", d.size_guides);
    let s = &d.size_guides[0];
    assert_eq!((s.axis, s.value), (GuideAxis::Horizontal, 80.0));
}

#[test]
fn the_nearer_of_an_edge_and_a_size_wins() {
    // An alignment 2 away and a size 5 away: the edge.
    let mut edge = Editor::new();
    edge.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (300.0, 300.0, 207.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut edge, 150.0, 120.0);
    down(&mut edge, 200.0, 120.0, mods());
    let d = mv_delta(&mut edge, 302.0, 120.0);
    assert_eq!(box4(get(&edge, "A")), (100.0, 100.0, 200.0, 40.0));
    assert_eq!(d.guides.len(), 1);
    assert!(d.size_guides.is_empty());

    // The swapped distances: an alignment 5 away and a size 2 away.
    let mut size = Editor::new();
    size.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (300.0, 300.0, 203.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut size, 150.0, 120.0);
    down(&mut size, 200.0, 120.0, mods());
    let d = mv_delta(&mut size, 305.0, 120.0);
    assert_eq!(box4(get(&size, "A")), (100.0, 100.0, 203.0, 40.0));
    assert!(d.guides.is_empty(), "{:?}", d.guides);
    assert_eq!(d.size_guides.len(), 1);
    assert_eq!(d.size_guides[0].value, 203.0);
}

#[test]
fn a_tie_goes_to_the_edge() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (300.0, 300.0, 208.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, mods());
    let d = mv_delta(&mut e, 304.0, 120.0);
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 200.0, 40.0));
    assert_eq!(d.guides.len(), 1, "{:?}", d.guides);
    assert!(d.size_guides.is_empty(), "{:?}", d.size_guides);
}

#[test]
fn alt_keeps_the_center_and_still_snaps() {
    let mut e = resize_bars();
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, alt());
    let d = mv_with(&mut e, 404.0, 120.0, alt());
    let a = get(&e, "A");
    assert_eq!(box4(a), (-100.0, 100.0, 500.0, 40.0));
    assert_eq!(a.x + a.w / 2.0, 150.0, "the center has not moved");
    assert_eq!(d.guides.len(), 1);
    assert_eq!(d.guides[0].at, 400.0);
    assert!(d.size_guides.is_empty());
}

#[test]
fn alt_never_matches_a_size() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (500.0, 300.0, 300.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 120.0, alt());
    let d = mv_with(&mut e, 302.0, 120.0, alt());
    assert_eq!(box4(get(&e, "A")), (-2.0, 100.0, 304.0, 40.0));
    assert!(d.size_guides.is_empty(), "{:?}", d.size_guides);
    assert!(d.guides.is_empty(), "{:?}", d.guides);
}

#[test]
fn shift_keeps_the_ratio_and_never_matches_a_size() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "crewBar", None, (100.0, 100.0, 100.0, 40.0)),
            shape("B", "crewBar", None, (800.0, 300.0, 208.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 120.0);
    down(&mut e, 200.0, 140.0, shift());
    let d = mv_with(&mut e, 320.64, 140.0, shift());
    let a = get(&e, "A");
    assert!((a.w - 204.0).abs() < 1e-9, "{a:?}");
    assert!((a.h - 81.6).abs() < 1e-9, "{a:?}");
    assert!((a.w / a.h - 2.5).abs() < 1e-9, "the ratio is kept");
    assert!(d.size_guides.is_empty(), "{:?}", d.size_guides);
}

#[test]
fn the_minimum_wins_over_a_size_match() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "crewBar", None, (500.0, 300.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 200.0);
    down(&mut e, 200.0, 300.0, mods());
    let d = mv_delta(&mut e, 200.0, 144.0);
    assert_eq!(box4(get(&e, "P")), (100.0, 100.0, 200.0, 60.0));
    assert!(d.size_guides.is_empty(), "{:?}", d.size_guides);
}

#[test]
fn set_guides_records_no_entry_and_changes_the_setting() {
    let mut e = guide_bars();
    let steps = e.undo_count();
    let delta = e.handle(Input::SetGuides {
        enabled: false,
        t: 0.0,
    });
    assert!(!e.document().settings.guides);
    assert!(!delta.guides_enabled);
    assert_eq!(e.undo_count(), steps, "a switch is never an undo step");
    assert!(!e.document().settings.snap && !e.document().settings.grid);
    let delta = e.handle(Input::SetGuides {
        enabled: true,
        t: 0.0,
    });
    assert!(delta.guides_enabled);
    assert!(e.document().settings.guides);
}

#[test]
fn no_guides_are_reported_outside_a_gesture() {
    let mut e = guide_bars();
    down(&mut e, 150.0, 120.0, mods());
    let d = mv_delta(&mut e, 554.0, 120.0);
    assert_eq!(d.guides.len(), 1);
    let released = e.handle(Input::PointerUp {
        x: 554.0,
        y: 120.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(released.guides.is_empty());

    let mut e = guide_bars();
    down(&mut e, 150.0, 120.0, mods());
    let d = mv_delta(&mut e, 554.0, 120.0);
    assert_eq!(d.guides.len(), 1);
    let canceled = e.handle(Input::KeyDown {
        key: "Escape".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(canceled.guides.is_empty(), "{:?}", canceled.guides);
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
}

#[test]
fn the_guides_switch_off_stops_the_snap() {
    let mut e = guide_bars();
    guides_off(&mut e);
    down(&mut e, 150.0, 120.0, mods());
    let d = mv_delta(&mut e, 554.0, 120.0);
    assert_eq!(pos(&e, "A"), (504.0, 100.0));
    assert!(d.guides.is_empty());
}

// ---------------------------------------------------------------- the disc colour (icon-discs)

fn set_icon_fill(e: &mut Editor, fill: Option<&str>) {
    e.handle(Input::SetIconFill {
        fill: fill.map(str::to_owned),
        slot: None,
        t: 0.0,
    });
}

#[test]
fn setting_the_icon_fill_records_one_entry() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["m1"]);
    let before = get(&e, "m1").clone();
    let order = ids_in_paint_order(&e);
    let steps = e.undo_count();

    set_icon_fill(&mut e, Some("#7a487c"));

    let after = get(&e, "m1");
    assert_eq!(after.icon_fill.as_deref(), Some("#7a487c"));
    assert_eq!(after.id, before.id);
    assert_eq!(after.kind, before.kind);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.fill, before.fill);
    assert_eq!(after.parent, before.parent);
    assert_eq!(sel(&e), ["m1"]);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(ids_in_paint_order(&e), order);
}

#[test]
fn setting_the_current_icon_fill_records_nothing() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    set_icon_fill(&mut e, Some("#7a487c"));
    let before = e.document().clone();
    let steps = e.undo_count();

    set_icon_fill(&mut e, Some("#7a487c"));

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn white_clears_the_icon_fill() {
    let mut e = world();
    click(&mut e, 200.0, 200.0);
    set_icon_fill(&mut e, Some("#7a487c"));
    assert_eq!(get(&e, "m1").icon_fill.as_deref(), Some("#7a487c"));
    let steps = e.undo_count();

    // White is the default, and an empty colour is read as white.
    set_icon_fill(&mut e, Some("#ffffff"));
    assert_eq!(get(&e, "m1").icon_fill, None);
    assert_eq!(e.undo_count(), steps + 1);
    // An empty colour on a shape that already has no colour adds no step.
    set_icon_fill(&mut e, Some(""));
    assert_eq!(get(&e, "m1").icon_fill, None);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn the_icon_fill_input_ignores_a_kind_without_a_pictogram() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("P", "postIt", None, (100.0, 100.0, 120.0, 120.0)),
            shape("T", "text", None, (300.0, 100.0, 120.0, 20.8)),
            shape("V", "avatar", None, (500.0, 100.0, 20.0, 20.0)),
        ],
        ..Document::default()
    });
    for s in ["P", "T", "V"] {
        e.selection = vec![id(s)];
        set_icon_fill(&mut e, Some("#7a487c"));
        assert_eq!(get(&e, s).icon_fill, None, "{s}");
    }
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_icon_fill_input_ignores_two_shapes_a_gesture_and_a_text() {
    let mut e = world();
    // Two shapes selected: the toolbar is not shown, so the input does nothing.
    e.selection = vec![id("m1"), id("o1")];
    set_icon_fill(&mut e, Some("#7a487c"));
    assert!(e.document().shapes.iter().all(|s| s.icon_fill.is_none()));
    assert_eq!(e.undo_count(), 0);

    // A gesture in progress: the press on the shape is still held.
    e.selection = vec![id("m1")];
    down(&mut e, 200.0, 200.0, mods());
    set_icon_fill(&mut e, Some("#7a487c"));
    assert_eq!(get(&e, "m1").icon_fill, None);
    up(&mut e, 200.0, 200.0);

    // A text open for editing.
    e.selection = vec![id("A")];
    key(&mut e, "enter", mods());
    assert_eq!(e.editing, Some(id("A")));
    set_icon_fill(&mut e, Some("#7a487c"));
    assert_eq!(get(&e, "A").icon_fill, None);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_copy_carries_the_icon_fill() {
    let mut e = base_with_members();
    e.selection = vec![id("m1")];
    set_icon_fill(&mut e, Some("#7a487c"));
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.shapes[0].icon_fill.as_deref(), Some("#7a487c"));
    let json = serde_json::to_string(&fragment).unwrap();
    assert!(json.contains(r##""iconFill":"#7a487c""##), "{json}");
}

// ---------------------------------------------- the font and the text colour (text-style)

fn set_font(e: &mut Editor, font: Option<&str>, min_height: f64) {
    e.handle(Input::SetFont {
        font: font.map(str::to_owned),
        min_height,
        t: 0.0,
    });
}

fn set_text_color(e: &mut Editor, color: Option<&str>) {
    e.handle(Input::SetTextColor {
        color: color.map(str::to_owned),
        slot: None,
        t: 0.0,
    });
}

/// A Post-it, a free text and a Governance Crew, laid out apart.
fn text_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("P", "postIt", None, (100.0, 100.0, 120.0, 120.0)),
            shape("X", "text", None, (300.0, 100.0, 200.0, 20.8)),
            shape("C", "crewGovernance", None, (100.0, 400.0, 452.0, 44.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

#[test]
fn setting_the_font_records_one_entry() {
    let mut e = text_world();
    e.selection = vec![id("P")];
    let before = get(&e, "P").clone();
    let order = ids_in_paint_order(&e);
    let steps = e.undo_count();

    set_font(&mut e, Some("caveat"), 0.0);

    let after = get(&e, "P");
    assert_eq!(after.font.as_deref(), Some("caveat"));
    assert_eq!(after.id, before.id);
    assert_eq!(after.kind, before.kind);
    assert_eq!(box4(after), box4(&before), "no measure handed over");
    assert_eq!(after.text, before.text);
    assert_eq!(sel(&e), ["P"]);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(ids_in_paint_order(&e), order);
}

#[test]
fn setting_the_current_font_records_nothing() {
    let mut e = text_world();
    e.selection = vec![id("P")];
    set_font(&mut e, Some("lora"), 0.0);
    let before = e.document().clone();
    let steps = e.undo_count();

    set_font(&mut e, Some("lora"), 0.0);

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    // The default font is "no font": choosing it clears the field, one step.
    set_font(&mut e, None, 0.0);
    assert_eq!(get(&e, "P").font, None);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn the_font_input_ignores_two_shapes_and_a_gesture() {
    let mut e = text_world();
    // Two shapes selected: no toolbar, no change.
    e.selection = vec![id("P"), id("C")];
    set_font(&mut e, Some("caveat"), 0.0);
    assert!(e.document().shapes.iter().all(|s| s.font.is_none()));
    assert_eq!(e.undo_count(), 0);

    // A gesture in progress (the press on the shape is still held).
    e.selection = vec![id("P")];
    down(&mut e, 150.0, 150.0, mods());
    set_font(&mut e, Some("caveat"), 0.0);
    assert_eq!(get(&e, "P").font, None);
    up(&mut e, 150.0, 150.0);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_font_input_is_accepted_while_a_text_is_open() {
    let mut e = text_world();
    e.selection = vec![id("P")];
    key(&mut e, "enter", mods());
    assert_eq!(e.editing, Some(id("P")));

    set_font(&mut e, Some("inter"), 0.0);
    assert_eq!(get(&e, "P").font.as_deref(), Some("inter"));
    assert_eq!(e.undo_count(), 1);
    assert_eq!(e.editing, Some(id("P")), "the session stays open");
}

#[test]
fn a_font_change_sets_the_height_of_a_growing_text() {
    let mut e = text_world();
    // The auto free text takes the measured height exactly, larger or smaller.
    e.selection = vec![id("X")];
    set_font(&mut e, Some("caveat"), 62.4);
    close(get(&e, "X").h, 62.4);
    set_font(&mut e, Some("lora"), 20.8);
    close(get(&e, "X").h, 20.8);
    // A Post-it only grows.
    e.selection = vec![id("P")];
    set_font(&mut e, Some("caveat"), 40.0);
    close(get(&e, "P").h, 120.0);
    set_font(&mut e, Some("lora"), 180.0);
    close(get(&e, "P").h, 180.0);
    // A label never changes the size of its shape.
    e.selection = vec![id("C")];
    set_font(&mut e, Some("caveat"), 400.0);
    close(get(&e, "C").h, 44.0);
}

#[test]
fn setting_the_text_color_records_one_entry() {
    let mut e = text_world();
    e.selection = vec![id("P")];
    let before = get(&e, "P").clone();
    let steps = e.undo_count();

    set_text_color(&mut e, Some("#7a487c"));

    let after = get(&e, "P");
    assert_eq!(after.text_color.as_deref(), Some("#7a487c"));
    assert_eq!(
        box4(after),
        box4(&before),
        "a colour never changes a height"
    );
    assert_eq!(after.font, before.font);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn setting_the_current_text_color_records_nothing() {
    let mut e = text_world();
    e.selection = vec![id("P")];
    set_text_color(&mut e, Some("#7a487c"));
    let before = e.document().clone();
    let steps = e.undo_count();

    set_text_color(&mut e, Some("#7a487c"));

    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    // Automatic is "no colour": choosing it clears the field, one step.
    set_text_color(&mut e, None);
    assert_eq!(get(&e, "P").text_color, None);
    assert_eq!(e.undo_count(), steps + 1);
}

#[test]
fn the_text_color_input_ignores_two_shapes_and_a_gesture() {
    let mut e = text_world();
    e.selection = vec![id("P"), id("C")];
    set_text_color(&mut e, Some("#7a487c"));
    assert!(e.document().shapes.iter().all(|s| s.text_color.is_none()));
    assert_eq!(e.undo_count(), 0);

    e.selection = vec![id("P")];
    down(&mut e, 150.0, 150.0, mods());
    set_text_color(&mut e, Some("#7a487c"));
    assert_eq!(get(&e, "P").text_color, None);
    up(&mut e, 150.0, 150.0);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_copy_carries_the_font_and_the_text_color() {
    let mut e = base_with_members();
    e.selection = vec![id("m1")];
    set_font(&mut e, Some("lora"), 0.0);
    set_text_color(&mut e, Some("#7a487c"));
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.shapes[0].font.as_deref(), Some("lora"));
    assert_eq!(fragment.shapes[0].text_color.as_deref(), Some("#7a487c"));
    let json = serde_json::to_string(&fragment).unwrap();
    assert!(json.contains(r#""font":"lora""#), "{json}");
    assert!(json.contains(r##""textColor":"#7a487c""##), "{json}");
}

#[test]
fn a_font_change_lists_a_named_avatar_for_a_new_measure() {
    let mut e = Editor::new();
    let mut v = shape("V", "avatar", None, (300.0, 300.0, 40.0, 40.0));
    v.text = Some("Alice".to_owned());
    e.seed(Document {
        shapes: vec![v],
        settings: Settings::default(),
        ..Document::default()
    });
    assert_eq!(e.full_delta().measure, [id("V")]);
    e.handle(Input::TextExtent {
        id: "V".to_owned(),
        text: "Alice".to_owned(),
        width: 50.0,
        height: 16.0,
        t: 0.0,
    });
    assert!(e.full_delta().measure.is_empty(), "measured once");

    e.selection = vec![id("V")];
    let delta = e.handle(Input::SetFont {
        font: Some("caveat".to_owned()),
        min_height: 0.0,
        t: 0.0,
    });
    assert_eq!(
        delta.measure,
        [id("V")],
        "the font changes the width measured"
    );

    // The reply stops the listing.
    let reply = e.handle(Input::TextExtent {
        id: "V".to_owned(),
        text: "Alice".to_owned(),
        width: 80.0,
        height: 16.0,
        t: 0.0,
    });
    assert!(reply.measure.is_empty());
    // A text colour never changes an extent.
    let delta = e.handle(Input::SetTextColor {
        color: Some("#7a487c".to_owned()),
        slot: None,
        t: 0.0,
    });
    assert!(delta.measure.is_empty());
}

// ---------------------------------------------------------------- the text box of a shape

/// A Governance Crew at (100, 100) holding "Ops", and a Turf at (700, 100) holding "Field".
/// The default label area of the Crew is (104, 102, 400, 40) in document units.
fn label_world() -> Editor {
    let mut e = Editor::new();
    let mut crew = shape("C", "crewGovernance", None, (100.0, 100.0, 452.0, 44.0));
    crew.text = Some("Ops".to_owned());
    let mut turf = shape("T", "turf", None, (700.0, 100.0, 393.0, 112.0));
    turf.text = Some("Field".to_owned());
    e.seed(Document {
        shapes: vec![crew, turf],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// The point inside the label area of the Crew, away from the point that selects the shape.
const C_TEXT: (f64, f64) = (300.0, 120.0);
/// The point that selects the Crew, inside its surface and inside its label area too.
const C_SELECT: (f64, f64) = (150.0, 130.0);
/// A point of the bar above the label area: pressing it moves the shape and clears the box.
const C_OUTSIDE_BOX: (f64, f64) = (200.0, 101.0);

fn reset_text_box(e: &mut Editor) {
    e.handle(Input::ResetTextBox { t: 0.0 });
}

fn text_box_of(e: &Editor, id: &str) -> Option<BoardTextBox> {
    get(e, id).text_box
}

type BoardTextBox = board_model::TextBox;

/// Selects the Crew alone, then its text box by a click on the label.
fn select_the_text_box(e: &mut Editor) {
    click(e, C_SELECT.0, C_SELECT.1);
    assert_eq!(sel(e), ["C"]);
    click(e, C_TEXT.0, C_TEXT.1);
    assert_eq!(e.text_box, Some(id("C")));
}

#[test]
fn a_click_on_the_text_of_the_selected_shape_selects_its_text_box() {
    let mut e = label_world();
    click(&mut e, C_SELECT.0, C_SELECT.1);
    let press = e.handle(Input::PointerDown {
        x: C_TEXT.0,
        y: C_TEXT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(
        press.text_box.is_none(),
        "the box is selected on the release"
    );
    let release = e.handle(Input::PointerUp {
        x: C_TEXT.0,
        y: C_TEXT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(release.text_box.is_some());
    assert_eq!(e.text_box, Some(id("C")));
    assert_eq!(sel(&e), ["C"]);
}

#[test]
fn a_click_on_the_text_of_an_unselected_shape_selects_the_shape() {
    let mut e = label_world();
    click(&mut e, C_TEXT.0, C_TEXT.1);
    assert_eq!(sel(&e), ["C"]);
    assert_eq!(e.text_box, None);
}

#[test]
fn a_shift_click_never_selects_the_text_box() {
    let mut e = label_world();
    click(&mut e, C_SELECT.0, C_SELECT.1);
    down(&mut e, 800.0, 150.0, shift());
    up(&mut e, 800.0, 150.0);
    assert_eq!(sel(&e), ["C", "T"]);
    // Shift-clicking the label of the Crew removes it from the selection.
    down(&mut e, C_TEXT.0, C_TEXT.1, shift());
    up(&mut e, C_TEXT.0, C_TEXT.1);
    assert_eq!(sel(&e), ["T"]);
    assert_eq!(e.text_box, None);
}

#[test]
fn the_text_box_selection_is_cleared_by_a_press_on_the_shape() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    let delta = e.handle(Input::PointerDown {
        x: C_OUTSIDE_BOX.0,
        y: C_OUTSIDE_BOX.1,
        button: 0,
        mods: mods(),
        t: 10.0,
    });
    assert!(
        delta.text_box.is_none(),
        "the press on the shape clears the box"
    );
    up(&mut e, C_OUTSIDE_BOX.0, C_OUTSIDE_BOX.1);
    assert_eq!(e.text_box, None);
    assert_eq!(sel(&e), ["C"]);
}

#[test]
fn the_text_box_selection_is_cleared_by_escape_and_by_a_click_on_the_canvas() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    let steps = e.undo_count();
    let delta = e.handle(Input::KeyDown {
        key: "escape".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    assert!(delta.text_box.is_none());
    assert_eq!(e.text_box, None);
    assert_eq!(sel(&e), ["C"], "the shape stays selected");
    assert_eq!(e.undo_count(), steps);

    select_the_text_box(&mut e);
    click(&mut e, 1200.0, 700.0);
    assert_eq!(e.text_box, None);
    assert!(sel(&e).is_empty());
}

#[test]
fn the_text_box_selection_is_cleared_when_the_selection_changes() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    click(&mut e, 800.0, 150.0);
    assert_eq!(sel(&e), ["T"]);
    assert_eq!(e.text_box, None);
}

#[test]
fn a_text_box_move_is_one_entry() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    let steps = e.undo_count();

    down(&mut e, C_TEXT.0, C_TEXT.1, mods());
    moves(&mut e, C_TEXT, (C_TEXT.0 + 40.0, C_TEXT.1 + 10.0));
    up(&mut e, C_TEXT.0 + 40.0, C_TEXT.1 + 10.0);

    let stored = text_box_of(&e, "C").expect("a text box");
    // The numbers are fractions of the shape: the default box is (4, 2, 400, 40).
    close(stored.x * 452.0, 44.0);
    // The box is 40 high in a bar of 44: a move down stops at 4.
    close(stored.y * 44.0, 4.0);
    close(stored.w * 452.0, 400.0);
    close(stored.h * 44.0, 40.0);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(
        e.text_box,
        Some(id("C")),
        "the box stays selected after the drag"
    );

    key(&mut e, "z", accel());
    assert_eq!(
        text_box_of(&e, "C"),
        None,
        "undo gives the default area back"
    );
    key(
        &mut e,
        "z",
        Mods {
            shift: true,
            accel: true,
            ..Mods::default()
        },
    );
    assert!(text_box_of(&e, "C").is_some(), "redo gives the box back");
}

#[test]
fn a_text_box_move_stops_at_the_edge() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    drag(&mut e, C_TEXT, (2000.0, 2000.0));
    let r = crate::textbox::resolve(get(&e, "C"));
    close(r.x + r.w, 452.0);
    close(r.y + r.h, 44.0);
    close(r.w, 400.0);
    close(r.h, 40.0);
}

#[test]
fn a_canceled_text_box_move_records_nothing_and_keeps_redo() {
    let mut e = label_world();
    // A step to undo, so that the redo stack is not empty.
    click(&mut e, C_SELECT.0, C_SELECT.1);
    drag(&mut e, (150.0, 130.0), (170.0, 130.0));
    let moved = pos(&e, "C");
    assert_eq!(moved, (120.0, 100.0));
    key(&mut e, "z", accel());
    assert!(e.can_redo());
    let steps = e.undo_count();

    // The box moves a little, then Escape gives it back and keeps the redo stack. The click that
    // gives the Crew back is far enough from the first one to be no double click.
    click(&mut e, C_SELECT.0 + 20.0, C_SELECT.1);
    click(&mut e, C_TEXT.0, C_TEXT.1);
    assert_eq!(e.text_box, Some(id("C")));
    down(&mut e, C_TEXT.0, C_TEXT.1, mods());
    moves(&mut e, C_TEXT, (C_TEXT.0 + 60.0, C_TEXT.1));
    key(&mut e, "escape", mods());
    up(&mut e, C_TEXT.0 + 60.0, C_TEXT.1);

    assert_eq!(text_box_of(&e, "C"), None);
    assert_eq!(e.undo_count(), steps);
    assert!(e.can_redo(), "Escape keeps the redo stack");
}

#[test]
fn a_text_box_resize_is_one_entry() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    let steps = e.undo_count();

    // The bottom right handle of the box at (504, 142), dragged 20 right and 5 down.
    down(&mut e, 504.0, 142.0, mods());
    moves(&mut e, (504.0, 142.0), (524.0, 147.0));
    up(&mut e, 524.0, 147.0);

    let r = crate::textbox::resolve(get(&e, "C"));
    close(r.x, 4.0);
    close(r.y, 2.0);
    close(r.w, 420.0);
    // The box is 40 high in a bar of 44: a drag down stops at 42.
    close(r.h, 42.0);
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(
        box4(get(&e, "C")),
        (100.0, 100.0, 452.0, 44.0),
        "the shape keeps its size"
    );
}

#[test]
fn a_canceled_text_box_resize_restores_the_box() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    let steps = e.undo_count();

    down(&mut e, 504.0, 142.0, mods());
    moves(&mut e, (504.0, 142.0), (560.0, 160.0));
    key(&mut e, "escape", mods());
    up(&mut e, 560.0, 160.0);

    assert_eq!(text_box_of(&e, "C"), None);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn a_post_it_and_a_free_text_have_no_text_box() {
    let mut e = text_world();
    for name in ["P", "X"] {
        e.selection = vec![id(name)];
        let s = get(&e, name).clone();
        let at = (s.x + s.w / 2.0, s.y + s.h / 2.0);
        let delta = e.handle(Input::PointerDown {
            x: at.0,
            y: at.1,
            button: 0,
            mods: mods(),
            t: 1.0,
        });
        up(&mut e, at.0, at.1);
        assert!(delta.text_box.is_none(), "{name}");
        assert_eq!(e.text_box, None, "{name}");
    }
}

#[test]
fn reset_text_box_removes_the_field_and_records_one_entry() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    drag(&mut e, C_TEXT, (C_TEXT.0 + 40.0, C_TEXT.1));
    assert!(text_box_of(&e, "C").is_some());
    let before = get(&e, "C").clone();
    let steps = e.undo_count();

    reset_text_box(&mut e);

    let after = get(&e, "C");
    assert_eq!(after.text_box, None);
    assert_eq!(after.text, before.text);
    assert_eq!(after.kind, before.kind);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(e.undo_count(), steps + 1);

    key(&mut e, "z", accel());
    assert!(text_box_of(&e, "C").is_some(), "undo gives the box back");
}

#[test]
fn reset_text_box_does_nothing_without_a_box_or_for_two_shapes() {
    let mut e = label_world();
    e.selection = vec![id("C")];
    let steps = e.undo_count();
    reset_text_box(&mut e);
    assert_eq!(e.undo_count(), steps, "no box, no step");

    e.selection = vec![id("C"), id("T")];
    if let Some(shape) = e.doc.find_mut(&id("C")) {
        shape.text_box = Some(BoardTextBox {
            x: 0.25,
            y: 0.25,
            w: 0.5,
            h: 0.5,
        });
    }
    reset_text_box(&mut e);
    assert!(text_box_of(&e, "C").is_some());
    assert_eq!(e.undo_count(), steps, "two shapes, no step");
}

#[test]
fn a_text_box_copies_with_the_shape() {
    let mut e = label_world();
    e.selection = vec![id("C")];
    if let Some(shape) = e.doc.find_mut(&id("C")) {
        shape.text_box = Some(BoardTextBox {
            x: 0.25,
            y: 0.125,
            w: 0.5,
            h: 0.25,
        });
    }
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(
        fragment.shapes[0].text_box,
        Some(BoardTextBox {
            x: 0.25,
            y: 0.125,
            w: 0.5,
            h: 0.25,
        })
    );
    let json = serde_json::to_string(&fragment).unwrap();
    assert!(json.contains("textBox"), "{json}");
}

#[test]
fn a_click_on_the_name_of_an_avatar_selects_its_text_box() {
    let mut e = Editor::new();
    let mut v = shape("V", "avatar", None, (400.0, 300.0, 20.0, 20.0));
    v.text = Some("Alice".to_owned());
    e.seed(Document {
        shapes: vec![v],
        settings: Settings::default(),
        ..Document::default()
    });
    assert_eq!(e.full_delta().measure, [id("V")]);
    e.handle(Input::TextExtent {
        id: "V".to_owned(),
        text: "Alice".to_owned(),
        width: 20.0,
        height: 10.4,
        t: 0.0,
    });
    click(&mut e, 410.0, 310.0);
    assert_eq!(sel(&e), ["V"]);
    click(&mut e, 410.0, 329.0);
    assert_eq!(sel(&e), ["V"]);
    assert_eq!(e.text_box, Some(id("V")));
}

#[test]
fn a_text_box_inside_a_group_is_selected_without_descending() {
    let mut e = Editor::new();
    let group = board_model::GroupId::new("g");
    let mut c = shape("C", "crewGovernance", None, (100.0, 100.0, 452.0, 44.0));
    c.text = Some("Ops".to_owned());
    c.group = Some(group.clone());
    let mut d = shape("D", "crewGovernance", None, (100.0, 300.0, 452.0, 44.0));
    d.text = Some("Ops".to_owned());
    d.group = Some(group.clone());
    e.seed(Document {
        shapes: vec![c, d],
        groups: vec![board_model::Group {
            id: group,
            parent: None,
        }],
        settings: Settings::default(),
        ..Document::default()
    });
    // A click selects the whole group, a second one descends to the shape alone.
    click(&mut e, 150.0, 130.0);
    assert_eq!(sel(&e), ["C", "D"]);
    click(&mut e, 160.0, 130.0);
    assert_eq!(sel(&e), ["C"]);
    // A click on the text of the only selected shape selects its box and does not go back up.
    click(&mut e, 300.0, 120.0);
    assert_eq!(e.text_box, Some(id("C")));
    assert_eq!(sel(&e), ["C"]);
}

// ------------------------------------------ the auto box of a label (text-box-autofit)

/// The measured rectangle of "Ops" in the default area of a Governance bar: 30 by 18.2 units.
const OPS_EXTENT: (f64, f64) = (30.0, 18.2);

/// Selects the Crew alone and answers the measure of its label, so that its box hugs "Ops".
fn measure_the_crew(e: &mut Editor) {
    click(e, C_SELECT.0, C_SELECT.1);
    e.handle(Input::TextExtent {
        id: "C".to_owned(),
        text: "Ops".to_owned(),
        width: OPS_EXTENT.0,
        height: OPS_EXTENT.1,
        t: 0.0,
    });
}

#[test]
fn a_label_without_a_text_box_gets_an_extent_and_a_tight_box() {
    let mut e = label_world();
    let press = e.handle(Input::PointerDown {
        x: C_SELECT.0,
        y: C_SELECT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(
        press.measure,
        [id("C")],
        "the only selected label is measured"
    );
    e.handle(Input::PointerUp {
        x: C_SELECT.0,
        y: C_SELECT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let reply = e.handle(Input::TextExtent {
        id: "C".to_owned(),
        text: "Ops".to_owned(),
        width: OPS_EXTENT.0,
        height: OPS_EXTENT.1,
        t: 0.0,
    });
    assert!(reply.measure.is_empty(), "the measure is answered once");
    assert!(reply.text_box.is_none(), "the box is not selected yet");
    // A click on the letters selects the tight box: the area is (4, 2), the letters 30 by 18.2,
    // the padding 4, so the box is (4, 2, 38, 26.2) from the origin of the bar.
    down(&mut e, 110.0, 115.0, mods());
    let release = e.handle(Input::PointerUp {
        x: 110.0,
        y: 115.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let view = release.text_box.expect("the tight box is selected");
    assert_eq!(view.id, id("C"));
    close(view.x, 4.0);
    close(view.y, 2.0);
    close(view.w, 38.0);
    close(view.h, 26.2);
    // The auto box is computed, never stored.
    assert_eq!(text_box_of(&e, "C"), None);
}

#[test]
fn the_extent_of_a_label_is_asked_only_while_it_is_the_only_selected_shape() {
    let mut e = label_world();
    let press = e.handle(Input::PointerDown {
        x: C_SELECT.0,
        y: C_SELECT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(press.measure, [id("C")]);
    e.handle(Input::PointerUp {
        x: C_SELECT.0,
        y: C_SELECT.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    e.handle(Input::TextExtent {
        id: "C".to_owned(),
        text: "Ops".to_owned(),
        width: OPS_EXTENT.0,
        height: OPS_EXTENT.1,
        t: 0.0,
    });
    // A deselected label is not measured: no box is drawn for it.
    down(&mut e, 1200.0, 700.0, mods());
    let away = e.handle(Input::PointerUp {
        x: 1200.0,
        y: 700.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!(away.measure.is_empty());
    // Two selected shapes need no tight box, so no label is measured. The click lands 10 units
    // away from the first one, so that it is not read as a double click on the label.
    click(&mut e, C_SELECT.0 + 10.0, C_SELECT.1);
    let both = e.handle(Input::PointerDown {
        x: 800.0,
        y: 150.0,
        button: 0,
        mods: shift(),
        t: 0.0,
    });
    assert!(both.measure.is_empty());
    e.handle(Input::PointerUp {
        x: 800.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    // The Turf alone, then, is measured once: the press descends on the release, so the measure
    // is asked by the release.
    e.handle(Input::PointerDown {
        x: 820.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let alone = e.handle(Input::PointerUp {
        x: 820.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert_eq!(sel(&e), ["T"]);
    assert_eq!(alone.measure, [id("T")]);
}

#[test]
fn the_extent_is_asked_again_when_the_shape_is_resized() {
    let mut e = label_world();
    measure_the_crew(&mut e);
    assert!(e.full_delta().measure.is_empty(), "measured once");
    // The key holds the width and the height: the label of a resized bar is fitted again.
    let mut last = e.handle(Input::PointerDown {
        x: 552.0,
        y: 144.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    for i in 1..=10 {
        last = e.handle(Input::PointerMove {
            x: 552.0 + 4.0 * f64::from(i),
            y: 144.0,
            mods: mods(),
            t: 0.0,
        });
    }
    assert_eq!(last.measure, [id("C")], "the width changed");
    e.handle(Input::PointerUp {
        x: 592.0,
        y: 144.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    assert!((get(&e, "C").w - 492.0).abs() < 1e-6, "the bar is wider");
}

#[test]
fn a_move_from_the_tight_box_starts_from_the_tight_box() {
    let mut e = label_world();
    measure_the_crew(&mut e);
    // A click on the letters selects the tight box, then a drag from it starts there: the stored
    // box is the tight box moved by 40, not the default area moved by 40.
    // The middle of the tight box, away from the 6-pixel zone of its handles.
    click(&mut e, 123.0, 115.0);
    assert_eq!(e.text_box, Some(id("C")));
    drag(&mut e, (123.0, 115.0), (163.0, 115.0));
    let stored = text_box_of(&e, "C").expect("a text box");
    close(stored.x * 452.0, 44.0);
    close(stored.y * 44.0, 2.0);
    close(stored.w * 452.0, 38.0);
    close(stored.h * 44.0, 26.2);
}

// ------------------------------------------ the keyboard editing commands (keyboard-edit)

/// Presses the select-all shortcut of the platform, as the page relays it.
fn select_all(e: &mut Editor) {
    key(e, "a", accel());
}

/// One Crew bar `C` at (100, 100, 100, 40) alone on the board.
fn one_bar() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("C", "crewBar", None, (100.0, 100.0, 100.0, 40.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Selects `C` of `one_bar` by a click in its middle, and checks that it is the selection.
fn select_the_bar(e: &mut Editor) {
    click(e, 150.0, 120.0);
    assert_eq!(sel(e), ["C"]);
}

#[test]
fn select_all_selects_every_shape() {
    let mut e = world();
    let doc = e.document().clone();
    let camera = e.camera();
    select_all(&mut e);
    // Every shape, in paint order, each once.
    assert_eq!(sel(&e), ["A", "B", "C", "m1", "o1"]);
    assert_eq!(e.document(), &doc, "select all moves nothing");
    assert_eq!(e.camera(), camera, "select all moves no camera");
    assert_eq!(e.tool(), None, "select all arms no tool");
}

#[test]
fn select_all_is_idempotent_and_records_nothing() {
    let mut e = world();
    select_all(&mut e);
    let doc = e.document().clone();
    select_all(&mut e);
    assert_eq!(sel(&e), ["A", "B", "C", "m1", "o1"]);
    assert_eq!(e.document(), &doc);
    assert_eq!(e.undo_count(), 0);
    assert!(!e.can_redo(), "select all keeps the redo stack");
}

#[test]
fn select_all_clears_the_text_box() {
    let mut e = label_world();
    select_the_text_box(&mut e);
    assert_eq!(e.text_box, Some(id("C")));
    select_all(&mut e);
    assert_eq!(e.text_box, None);
    assert_eq!(sel(&e), ["C", "T"]);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn select_all_during_a_gesture_changes_nothing() {
    let mut e = world();
    down(&mut e, A_OUTLINE.0, A_OUTLINE.1, mods());
    let before: Vec<String> = sel(&e).iter().map(|s| (*s).to_owned()).collect();
    select_all(&mut e);
    assert_eq!(sel(&e), before, "the press owns the session");
    up(&mut e, A_OUTLINE.0, A_OUTLINE.1);
}

#[test]
fn an_arrow_press_moves_by_one_and_ten() {
    let mut e = one_bar();
    select_the_bar(&mut e);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "C"), (101.0, 100.0));
    key(&mut e, "ArrowDown", shift());
    assert_eq!(pos(&e, "C"), (101.0, 110.0));
    key(&mut e, "ArrowLeft", mods());
    key(&mut e, "ArrowUp", mods());
    assert_eq!(pos(&e, "C"), (100.0, 109.0));
}

#[test]
fn each_arrow_press_is_one_entry() {
    let mut e = one_bar();
    select_the_bar(&mut e);
    for _ in 0..3 {
        key(&mut e, "ArrowRight", mods());
    }
    assert_eq!(pos(&e, "C"), (103.0, 100.0));
    assert_eq!(e.undo_count(), 3);
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "C"), (102.0, 100.0));
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "C"), (101.0, 100.0));
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "C"), (100.0, 100.0));
}

#[test]
fn the_arrow_keys_carry_the_subtree_once() {
    // A Crew bar (300, 300, 300, 44) holding the two avatars V1 and V2.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (300.0, 300.0, 300.0, 44.0)),
            shape("V1", "avatar", Some("C"), (400.0, 302.0, 20.0, 20.0)),
            shape("V2", "avatar", Some("C"), (500.0, 302.0, 20.0, 20.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 350.0, 320.0);
    assert_eq!(sel(&e), ["C"]);
    for _ in 0..3 {
        key(&mut e, "ArrowRight", mods());
    }
    assert_eq!(pos(&e, "C"), (303.0, 300.0));
    assert_eq!(pos(&e, "V1"), (403.0, 302.0));
    assert_eq!(pos(&e, "V2"), (503.0, 302.0));
    assert_eq!(e.undo_count(), 3);

    // A Turf T (100, 100, 200, 100) holding the bar C: selected together, they move once.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("T", "turf", None, (100.0, 100.0, 200.0, 100.0)),
            shape("C", "crewBar", Some("T"), (150.0, 120.0, 80.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 280.0, 110.0);
    assert_eq!(sel(&e), ["T"]);
    down(&mut e, 200.0, 140.0, shift());
    up(&mut e, 200.0, 140.0);
    assert_eq!(sel(&e), ["T", "C"]);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "T"), (101.0, 100.0));
    assert_eq!(pos(&e, "C"), (151.0, 120.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn an_arrow_press_stops_at_contact() {
    // A and B one document unit apart, the non-overlap rule on.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "base", None, (301.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    assert_eq!(sel(&e), ["A"]);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(
        pos(&e, "A"),
        (101.0, 100.0),
        "the first press reaches contact"
    );
    key(&mut e, "ArrowRight", mods());
    let a = get(&e, "A");
    assert!(
        (a.x - 101.0).abs() < 1e-6,
        "the second press stops at {}",
        a.x
    );
    assert!(!footprints_overlap(&e, "A", "B"));
    assert_eq!(e.undo_count(), 1, "the blocked press records nothing");
}

#[test]
fn a_blocked_arrow_press_records_nothing() {
    // A and B touch: no part of the step to the right is free.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "base", None, (300.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, A_OUTLINE.0, A_OUTLINE.1);
    // A move to undo, so that the redo stack has an entry the blocked press must keep.
    drag(&mut e, A_OUTLINE, (90.0, 200.0));
    assert_eq!(pos(&e, "A"), (90.0, 100.0));
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert!(e.can_redo());
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "A"), (100.0, 100.0));
    assert_eq!(e.undo_count(), 0);
    assert_eq!(e.redo_count(), 1, "the blocked press keeps the redo stack");
}

#[test]
fn the_magnet_gives_the_arrow_step() {
    let mut e = one_bar();
    e.handle(Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    select_the_bar(&mut e);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "C"), (120.0, 100.0));
    key(&mut e, "ArrowDown", shift());
    assert_eq!(pos(&e, "C"), (120.0, 300.0));

    // Off the grid, a press moves by the step and does not snap the result.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("C", "crewBar", None, (103.0, 103.0, 100.0, 40.0))],
        settings: Settings {
            snap: true,
            ..Settings::default()
        },
        ..Document::default()
    });
    click(&mut e, 153.0, 123.0);
    assert_eq!(sel(&e), ["C"]);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(pos(&e, "C"), (123.0, 103.0));
}

#[test]
fn an_arrow_press_with_no_selection_changes_nothing() {
    let mut e = world();
    let doc = e.document().clone();
    key(&mut e, "ArrowRight", mods());
    key(&mut e, "ArrowDown", shift());
    assert_eq!(e.document(), &doc);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_arrow_keys_recompute_the_parent() {
    // C has no parent but lies inside the Base A: a press gives it the parent its place gives,
    // as the drop of a drag does, and the change belongs to the entry of the press.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 400.0, 400.0)),
            shape("C", "crewBar", None, (200.0, 200.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 250.0, 220.0);
    assert_eq!(sel(&e), ["C"]);
    assert_eq!(get(&e, "C").parent, None);
    key(&mut e, "ArrowRight", mods());
    assert_eq!(
        get(&e, "C").parent.as_ref().map(|p| p.0.as_str()),
        Some("A")
    );
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(get(&e, "C").parent, None);
    assert_eq!(pos(&e, "C"), (200.0, 200.0));
}

// ---------------------------------------------------------------- crews stay on move

/// A Crew bar `X` (100, 100, 600, 200) holding the avatar `V` and the inner Crew bar `C` at
/// (300, 150, 200, 40), and a free bar `F` at (100, 700, 100, 40) far below. The press point
/// (150, 250) lies on `X` alone.
fn crew_over_crew() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("X", "crewBar", None, (100.0, 100.0, 600.0, 200.0)),
            shape("V", "avatar", Some("X"), (120.0, 110.0, 20.0, 20.0)),
            shape("C", "crewBar", Some("X"), (300.0, 150.0, 200.0, 40.0)),
            shape("F", "crewBar", None, (100.0, 700.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

fn parent_of<'a>(e: &'a Editor, s: &str) -> Option<&'a str> {
    get(e, s).parent.as_ref().map(|p| p.0.as_str())
}

#[test]
fn a_drag_of_a_crew_detaches_the_inner_crew_in_the_same_step() {
    let mut e = crew_over_crew();
    down(&mut e, 150.0, 250.0, mods());
    mv(&mut e, 1150.0, 250.0);
    up(&mut e, 1150.0, 250.0);
    assert_eq!(pos(&e, "X"), (1100.0, 100.0));
    assert_eq!(pos(&e, "V"), (1120.0, 110.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(parent_of(&e, "C"), None);
    assert_eq!(e.undo_count(), 1);

    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "X"), (100.0, 100.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));

    key(&mut e, "z", accel());
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn redo_of_a_drag_of_a_crew_detaches_the_inner_crew_again() {
    let mut e = crew_over_crew();
    down(&mut e, 150.0, 250.0, mods());
    mv(&mut e, 1150.0, 250.0);
    up(&mut e, 1150.0, 250.0);
    key(&mut e, "z", accel());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(pos(&e, "X"), (1100.0, 100.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(parent_of(&e, "C"), None);
}

#[test]
fn a_nudge_of_a_crew_leaves_the_inner_crew() {
    let mut e = crew_over_crew();
    click(&mut e, 150.0, 250.0);
    assert_eq!(sel(&e), ["X"]);
    for _ in 0..3 {
        key(&mut e, "ArrowRight", mods());
    }
    assert_eq!(pos(&e, "X"), (103.0, 100.0));
    assert_eq!(pos(&e, "V"), (123.0, 110.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(e.undo_count(), 3);
    // X still covers the center of C: C keeps it as parent.
    assert_eq!(parent_of(&e, "C"), Some("X"));
}

#[test]
fn a_big_nudge_of_a_crew_detaches_the_inner_crew_in_the_step_of_the_press() {
    // The center of C is (355, 170): after five presses X (50 to 350) no longer covers it.
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("X", "crewBar", None, (100.0, 100.0, 300.0, 200.0)),
            shape("C", "crewBar", Some("X"), (330.0, 150.0, 50.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 150.0, 250.0);
    for _ in 0..4 {
        key(&mut e, "ArrowLeft", shift());
    }
    assert_eq!(pos(&e, "X"), (60.0, 100.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));
    key(&mut e, "ArrowLeft", shift());
    assert_eq!(pos(&e, "X"), (50.0, 100.0));
    assert_eq!(pos(&e, "C"), (330.0, 150.0));
    assert_eq!(parent_of(&e, "C"), None);
    assert_eq!(e.undo_count(), 5);
    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "X"), (60.0, 100.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(parent_of(&e, "C"), None);
}

#[test]
fn a_zero_move_detaches_nothing_and_records_nothing() {
    let mut e = crew_over_crew();
    down(&mut e, 150.0, 250.0, mods());
    mv(&mut e, 1150.0, 250.0);
    mv(&mut e, 150.0, 250.0);
    up(&mut e, 150.0, 250.0);
    assert_eq!(pos(&e, "X"), (100.0, 100.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn escape_detaches_nothing() {
    let mut e = crew_over_crew();
    down(&mut e, 150.0, 250.0, mods());
    mv(&mut e, 1150.0, 250.0);
    key(&mut e, "Escape", mods());
    up(&mut e, 1150.0, 250.0);
    assert_eq!(pos(&e, "X"), (100.0, 100.0));
    assert_eq!(pos(&e, "V"), (120.0, 110.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn an_alignment_of_a_crew_leaves_the_inner_crew_and_detaches_it_in_one_step() {
    let mut e = crew_over_crew();
    click(&mut e, 150.0, 720.0);
    down(&mut e, 150.0, 250.0, shift());
    up(&mut e, 150.0, 250.0);
    assert_eq!(sel(&e), ["F", "X"]);
    compose(&mut e, ComposeCommand::AlignTop);
    assert_eq!(pos(&e, "X"), (100.0, 700.0));
    assert_eq!(pos(&e, "V"), (120.0, 710.0));
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
    assert_eq!(parent_of(&e, "C"), None);
    assert_eq!(e.undo_count(), 1);

    key(&mut e, "z", accel());
    assert_eq!(pos(&e, "X"), (100.0, 100.0));
    assert_eq!(parent_of(&e, "C"), Some("X"));
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(parent_of(&e, "C"), None);
    assert_eq!(pos(&e, "C"), (300.0, 150.0));
}

#[test]
fn a_crew_and_its_inner_crew_both_selected_are_aligned_on_their_own() {
    let mut e = crew_over_crew();
    click(&mut e, 150.0, 720.0);
    down(&mut e, 150.0, 250.0, shift());
    up(&mut e, 150.0, 250.0);
    down(&mut e, 350.0, 170.0, shift());
    up(&mut e, 350.0, 170.0);
    assert_eq!(sel(&e), ["F", "X", "C"]);
    compose(&mut e, ComposeCommand::AlignLeft);
    assert_eq!(pos(&e, "X"), (100.0, 100.0));
    assert_eq!(pos(&e, "C"), (100.0, 150.0));
    assert_eq!(pos(&e, "V"), (120.0, 110.0));
    // Neither is carried by the other: C keeps X as parent (X did not move).
    assert_eq!(parent_of(&e, "C"), Some("X"));
}

// ---------------------------------------------------------------- the paste cascade

/// Pastes a fragment at a screen point, as the page relays a paste.
fn paste_at(e: &mut Editor, fragment: &board_model::Fragment, x: f64, y: f64) {
    e.handle(Input::Paste {
        fragment: fragment.clone(),
        x,
        y,
        t: 0.0,
    });
}

/// The free Crew bar `F` at (700, 500, 100, 40) and the Turf `T` at (400, 600, 200, 100).
fn paste_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("F", "crewBar", None, (700.0, 500.0, 100.0, 40.0)),
            shape("T", "turf", None, (400.0, 600.0, 200.0, 100.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// The fragment of the bar `F` of `paste_world`.
fn bar_fragment(e: &mut Editor) -> board_model::Fragment {
    click(e, 750.0, 520.0);
    assert_eq!(sel(e), ["F"]);
    e.copy_fragment().expect("a copy of F")
}

/// The fragment of the Turf `T` of `paste_world`.
fn turf_fragment(e: &mut Editor) -> board_model::Fragment {
    click(e, 500.0, 650.0);
    assert_eq!(sel(e), ["T"]);
    e.copy_fragment().expect("a copy of T")
}

#[test]
fn three_pastes_at_the_same_center_cascade() {
    let mut e = paste_world();
    let fragment = bar_fragment(&mut e);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let first = sel(&e)[0].to_owned();
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let second = sel(&e)[0].to_owned();
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let third = sel(&e)[0].to_owned();
    assert_eq!(pos(&e, &first), (1250.0, 880.0));
    assert_eq!(pos(&e, &second), (1274.0, 904.0));
    assert_eq!(pos(&e, &third), (1298.0, 928.0));
    assert_eq!(sel(&e), [third], "only the last paste is selected");
    assert_eq!(e.undo_count(), 3);
}

#[test]
fn another_center_starts_the_cascade_again() {
    let mut e = paste_world();
    let fragment = bar_fragment(&mut e);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    paste_at(&mut e, &fragment, 1500.0, 900.0);
    let at_other = sel(&e)[0].to_owned();
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let back = sel(&e)[0].to_owned();
    assert_eq!(
        pos(&e, &at_other),
        (1450.0, 880.0),
        "a new centre, no offset"
    );
    assert_eq!(
        pos(&e, &back),
        (1250.0, 880.0),
        "the first centre starts again"
    );
}

#[test]
fn another_content_resets_the_cascade() {
    let mut e = paste_world();
    let bar = bar_fragment(&mut e);
    paste_at(&mut e, &bar, 1300.0, 900.0);
    paste_at(&mut e, &bar, 1300.0, 900.0);
    let second = sel(&e)[0].to_owned();
    assert_eq!(pos(&e, &second), (1274.0, 904.0), "the cascade is running");
    let turf = turf_fragment(&mut e);
    paste_at(&mut e, &turf, 1300.0, 900.0);
    let pasted_turf = sel(&e)[0].to_owned();
    assert_eq!(
        pos(&e, &pasted_turf),
        (1200.0, 850.0),
        "the Turf has no offset"
    );
    paste_at(&mut e, &bar, 1300.0, 900.0);
    let bar_again = sel(&e)[0].to_owned();
    assert_eq!(pos(&e, &bar_again), (1250.0, 880.0), "the bar starts again");
}

#[test]
fn another_command_resets_the_cascade() {
    let mut e = paste_world();
    let fragment = bar_fragment(&mut e);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let pasted = sel(&e)[0].to_owned();
    assert_eq!(pos(&e, &pasted), (1250.0, 880.0));
    // A drag of the pasted bar is another command: it changed the document.
    drag(&mut e, (1300.0, 900.0), (1400.0, 900.0));
    assert_eq!(pos(&e, &pasted), (1350.0, 880.0));
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    assert_eq!(pos(&e, sel(&e)[0]), (1250.0, 880.0));
}

#[test]
fn a_measurement_does_not_reset_the_cascade() {
    let mut e = paste_world();
    let fragment = bar_fragment(&mut e);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let pasted = sel(&e)[0].to_owned();
    // The page measures the text of a pasted shape right after the paste.
    e.handle(Input::TextExtent {
        id: pasted.clone(),
        text: "Ops".to_owned(),
        width: 40.0,
        height: 10.4,
        t: 0.0,
    });
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    assert_eq!(pos(&e, sel(&e)[0]), (1274.0, 904.0));
}

#[test]
fn a_duplicate_does_not_touch_the_cascade() {
    let mut e = paste_world();
    let fragment = bar_fragment(&mut e);
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    let pasted = sel(&e)[0].to_owned();
    // Cmd/Ctrl+D keeps its own 24-unit offset and reads no cascade.
    key(&mut e, "d", accel());
    let copy = sel(&e)[0].to_owned();
    assert_eq!(pos(&e, &copy), (1274.0, 904.0));
    assert_eq!(pos(&e, &pasted), (1250.0, 880.0));
    // It changed the document, so the next paste at the same centre starts again.
    paste_at(&mut e, &fragment, 1300.0, 900.0);
    assert_eq!(pos(&e, sel(&e)[0]), (1250.0, 880.0));
}

// ---------------------------------------------------------------- pasting a text

/// What the page relays for a pasted text: the canonical text, the height it measured and the
/// screen point.
fn paste_text_at(e: &mut Editor, text: &str, min_height: f64, x: f64, y: f64) {
    e.handle(Input::PasteText {
        text: text.to_owned(),
        min_height,
        x,
        y,
        t: 0.0,
    });
}

fn size(e: &Editor, s: &str) -> (f64, f64) {
    (get(e, s).w, get(e, s).h)
}

#[test]
fn a_pasted_text_is_a_free_text_centered_on_the_point() {
    let mut e = paste_world();
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    let pasted = sel(&e)[0].to_owned();
    assert_eq!(get(&e, &pasted).kind.as_str(), "text");
    assert_eq!(get(&e, &pasted).text.as_deref(), Some("Plan"));
    assert_eq!(size(&e, &pasted), (200.0, 20.8));
    let (x, y) = pos(&e, &pasted);
    close(x + 100.0, 1300.0);
    close(y + 10.4, 900.0);
    assert!(!get(&e, &pasted).text_fit, "the auto mode");
    assert!(e.editing.is_none(), "it is not open for editing");
}

#[test]
fn a_pasted_text_is_as_high_as_the_page_measured() {
    let mut e = paste_world();
    paste_text_at(&mut e, "a\nb\nc", 62.4, 1300.0, 900.0);
    assert_eq!(size(&e, sel(&e)[0]), (200.0, 62.4));
    paste_text_at(&mut e, "b", 5.0, 600.0, 300.0);
    assert_eq!(size(&e, sel(&e)[0]), (200.0, 20.8), "one line at least");
    paste_text_at(&mut e, "c", f64::NAN, 100.0, 100.0);
    assert_eq!(size(&e, sel(&e)[0]), (200.0, 20.8), "an unusable measure");
}

#[test]
fn a_pasted_text_takes_the_parent_its_place_gives() {
    let mut e = world();
    // Inside the ellipse of A, away from its outline and from its members.
    paste_text_at(&mut e, "Plan", 20.8, 200.0, 140.0);
    let pasted = sel(&e)[0].to_owned();
    assert_eq!(parent_of(&e, &pasted), Some("A"));
    paste_text_at(&mut e, "Hors", 20.8, 1500.0, 1500.0);
    assert_eq!(parent_of(&e, sel(&e)[0]), None);
}

#[test]
fn a_pasted_text_replaces_the_selection_and_is_one_step() {
    let mut e = paste_world();
    click(&mut e, 500.0, 650.0);
    assert_eq!(sel(&e), ["T"]);
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    assert_eq!(sel(&e).len(), 1);
    assert_ne!(sel(&e), ["T"]);
    assert_eq!(e.undo_count(), 1);
    let pasted = sel(&e)[0].to_owned();
    undo(&mut e);
    assert!(e.document().find(&id(&pasted)).is_none());
    assert_eq!(e.undo_count(), 0);
    assert!(sel(&e).is_empty());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    let back = get(&e, &pasted);
    assert_eq!(back.text.as_deref(), Some("Plan"));
    assert_eq!((back.x, back.y), (1200.0, 889.6));
}

#[test]
fn a_pasted_text_is_in_front_of_a_post_it() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    paste_text_at(&mut e, "Plan", 20.8, 200.0, 200.0);
    let order: Vec<&str> = e
        .document()
        .shapes
        .iter()
        .map(|s| s.kind.as_str())
        .collect();
    assert_eq!(order, ["postIt", "text"]);
}

#[test]
fn a_pasted_text_is_ignored_while_a_text_is_open() {
    let mut e = free_text();
    e.open_for_editing(&id("X"));
    assert!(e.editing.is_some());
    paste_text_at(&mut e, "Plan", 20.8, 600.0, 600.0);
    assert_eq!(e.document().shapes.len(), 1);
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_pasted_text_is_ignored_while_a_gesture_runs() {
    let mut e = paste_world();
    down(&mut e, 750.0, 520.0, mods());
    mv(&mut e, 760.0, 530.0);
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    assert_eq!(e.document().shapes.len(), 2);
    up(&mut e, 760.0, 530.0);
    assert_eq!(e.undo_count(), 1, "only the drag");
}

#[test]
fn pasting_the_same_text_again_cascades() {
    let mut e = paste_world();
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    let first = sel(&e)[0].to_owned();
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    let second = sel(&e)[0].to_owned();
    paste_text_at(&mut e, "Autre", 20.8, 1300.0, 900.0);
    let other = sel(&e)[0].to_owned();
    let (fx, fy) = pos(&e, &first);
    assert_eq!(pos(&e, &second), (fx + 24.0, fy + 24.0));
    assert_eq!(pos(&e, &other), (fx, fy), "another text starts again");
}

#[test]
fn a_pasted_text_resets_the_cascade_of_shapes() {
    let mut e = paste_world();
    let bar = bar_fragment(&mut e);
    paste_at(&mut e, &bar, 1300.0, 900.0);
    paste_at(&mut e, &bar, 1300.0, 900.0);
    assert_eq!(
        pos(&e, sel(&e)[0]),
        (1274.0, 904.0),
        "the cascade is running"
    );
    paste_text_at(&mut e, "Plan", 20.8, 1300.0, 900.0);
    paste_at(&mut e, &bar, 1300.0, 900.0);
    assert_eq!(pos(&e, sel(&e)[0]), (1250.0, 880.0), "no offset");
}

#[test]
fn a_replay_of_the_logged_text_pastes_gives_the_same_document() {
    let inputs = vec![
        Input::PasteText {
            text: "Un\nDeux".to_owned(),
            min_height: 41.6,
            x: 1300.0,
            y: 900.0,
            t: 0.0,
        },
        Input::PasteText {
            text: "Un\nDeux".to_owned(),
            min_height: 41.6,
            x: 1300.0,
            y: 900.0,
            t: 1.0,
        },
    ];
    let mut live = paste_world();
    for input in &inputs {
        live.handle(input.clone());
    }
    let logged: Vec<Input> =
        serde_json::from_str(&serde_json::to_string(&inputs).unwrap()).unwrap();
    let mut replayed = paste_world();
    for input in logged {
        replayed.handle(input);
    }
    assert_eq!(live.document(), replayed.document());
    assert_eq!(live.document().shapes.len(), 4);
}

// ---------------------------------------------------------------- rotation

/// A press at a document point at a time, for the double click of the handle.
fn down_at(e: &mut Editor, x: f64, y: f64, m: Mods, t: f64) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t,
    });
}

/// A Post-it of 200 by 200 at (100, 100) alone on the board, selected by a click on its centre.
fn selected_post_it() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    e
}

/// The centre of the rotation handle of `P`, in document coordinates.
fn handle_of(e: &Editor) -> (f64, f64) {
    let p = crate::rotation::handle_point(get(e, "P"), e.camera().zoom);
    (p.x, p.y)
}

/// The point `degrees` clockwise around `centre` from `from`, keeping its distance.
fn around(centre: (f64, f64), from: (f64, f64), degrees: f64) -> (f64, f64) {
    let start = crate::rotation::angle_of(pt(centre.0, centre.1), pt(from.0, from.1));
    let t = crate::rotation::radians(start + degrees);
    let r = ((from.0 - centre.0).powi(2) + (from.1 - centre.1).powi(2)).sqrt();
    (centre.0 + r * t.cos(), centre.1 + r * t.sin())
}

fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} != {b}");
}

fn centre_of(e: &Editor, id: &str) -> (f64, f64) {
    let c = crate::rotation::centre(get(e, id));
    (c.x, c.y)
}

/// Drags the rotation handle of `P` so that the shape turns by `degrees`.
fn turn(e: &mut Editor, degrees: f64) {
    let centre = centre_of(e, "P");
    let h = handle_of(e);
    let to = around(centre, h, degrees);
    down(e, h.0, h.1, mods());
    moves(e, h, to);
    up(e, to.0, to.1);
}

#[test]
fn a_press_on_the_handle_turns_the_shape_and_keeps_the_centre() {
    let mut e = selected_post_it();
    let centre = centre_of(&e, "P");
    turn(&mut e, 30.0);
    let s = get(&e, "P");
    near(s.angle.expect("a turned shape"), 30.0);
    near(s.w, 200.0);
    near(s.h, 200.0);
    let after = centre_of(&e, "P");
    near(after.0, centre.0);
    near(after.1, centre.1);
    assert_eq!(sel(&e), ["P"]);
    // The drawn outline is the turned one: its bounding box is wider than the box.
    let b = crate::geometry::polygon_bounds(&shape_polygon(s));
    assert!(b.max_x - b.min_x > 200.0 + 1.0);
}

#[test]
fn the_angle_is_one_history_entry() {
    let mut e = selected_post_it();
    turn(&mut e, 30.0);
    assert_eq!(e.undo_count(), 1);
    let turned = get(&e, "P").clone();
    key(&mut e, "z", accel());
    assert_eq!(get(&e, "P").angle, None);
    near(get(&e, "P").x, 100.0);
    near(get(&e, "P").y, 100.0);
    assert_eq!(sel(&e), ["P"], "undo keeps the selection");
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    let after = get(&e, "P");
    near(
        after.angle.expect("the angle is back"),
        turned.angle.unwrap(),
    );
    near(after.x, turned.x);
    near(after.y, turned.y);
}

#[test]
fn escape_gives_the_angle_back_with_no_entry() {
    let mut e = selected_post_it();
    let centre = centre_of(&e, "P");
    let h = handle_of(&e);
    let to = around(centre, h, 30.0);
    down(&mut e, h.0, h.1, mods());
    moves(&mut e, h, to);
    assert!(get(&e, "P").angle.is_some(), "the gesture turned it");
    key(&mut e, "Escape", mods());
    assert_eq!(get(&e, "P").angle, None);
    near(get(&e, "P").x, 100.0);
    near(get(&e, "P").y, 100.0);
    mv(&mut e, to.0, to.1);
    up(&mut e, to.0, to.1);
    assert_eq!(get(&e, "P").angle, None);
    assert!(!e.can_undo());
    assert_eq!(sel(&e), ["P"]);
}

#[test]
fn a_double_click_on_the_handle_resets_the_angle() {
    let mut e = Editor::new();
    let flat = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    let (x, y) = crate::rotation::turned(&flat, 30.0);
    let mut turned_shape = flat.clone();
    (turned_shape.x, turned_shape.y, turned_shape.angle) = (x, y, Some(30.0));
    e.seed(Document {
        shapes: vec![turned_shape],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["P"]);
    let centre = centre_of(&e, "P");
    let h = handle_of(&e);
    // The first press released on the spot is a click, which adds no step.
    down_at(&mut e, h.0, h.1, mods(), 0.0);
    up(&mut e, h.0, h.1);
    assert_eq!(get(&e, "P").angle, Some(30.0));
    assert!(!e.can_undo());
    // The second press within 450 ms and 4 pixels resets the angle, as one step.
    down_at(&mut e, h.0, h.1, mods(), 100.0);
    up(&mut e, h.0, h.1);
    assert_eq!(get(&e, "P").angle, None);
    assert_eq!(e.undo_count(), 1);
    let after = centre_of(&e, "P");
    near(after.0, centre.0);
    near(after.1, centre.1);
    // A double click on a shape already upright adds no step at all.
    down_at(&mut e, h.0, h.1, mods(), 200.0);
    up(&mut e, h.0, h.1);
    down_at(&mut e, h.0, h.1, mods(), 300.0);
    up(&mut e, h.0, h.1);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn no_handle_and_no_gesture_for_a_kind_that_does_not_rotate() {
    let mut e = Editor::new();
    let mut bar = shape("C", "crewBar", None, (100.0, 100.0, 200.0, 40.0));
    bar.angle = Some(30.0);
    e.seed(Document {
        shapes: vec![bar],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 120.0);
    assert_eq!(sel(&e), ["C"]);
    let delta = e.full_delta();
    assert!(delta.rotate.is_none(), "no handle for a Crew");
    assert_eq!(delta.selection[0].angle, 0.0, "the outline is upright");
    // The angle stays as written, and the shape is drawn upright: its polygon is the box.
    let b = crate::geometry::polygon_bounds(&shape_polygon(get(&e, "C")));
    near(b.min_x, 100.0);
    near(b.min_y, 100.0);
    near(b.max_x, 300.0);
    near(b.max_y, 140.0);
    // A press where the handle would be starts nothing that turns it.
    let h = crate::rotation::handle_point(get(&e, "C"), e.camera().zoom);
    down(&mut e, h.x, h.y, mods());
    mv(&mut e, h.x + 40.0, h.y);
    up(&mut e, h.x + 40.0, h.y);
    assert_eq!(get(&e, "C").angle, Some(30.0));
}

#[test]
fn the_handle_is_not_offered_while_the_text_is_open_or_for_two_shapes() {
    let mut e = selected_post_it();
    assert!(e.full_delta().rotate.is_some());
    // Open the text: the editor takes the pointer, and the handle goes.
    key(&mut e, "enter", mods());
    assert!(e.full_delta().rotate.is_none());
    // The page ends the edit session: the core only learns the text and the fact that it closed.
    e.handle(Input::CommitText {
        text: String::new(),
        min_height: 0.0,
        t: 0.0,
    });
    assert!(e.full_delta().rotate.is_some());
    // Two shapes selected: no handle.
    if let Some(slot) = e.doc.find_mut(&ShapeId::new("P")) {
        slot.text = None;
    }
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0)),
            shape("Q", "postIt", None, (400.0, 100.0, 200.0, 200.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 200.0, 200.0);
    down(&mut e, 500.0, 200.0, shift());
    up(&mut e, 500.0, 200.0);
    assert_eq!(sel(&e), ["P", "Q"]);
    assert!(e.full_delta().rotate.is_none());
}

#[test]
fn a_rotation_changes_no_parent_and_no_paint_order() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 400.0, 400.0)),
            shape("P", "postIt", Some("A"), (200.0, 200.0, 200.0, 200.0)),
            shape("Q", "crewBar", Some("A"), (120.0, 120.0, 100.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 300.0, 300.0);
    assert_eq!(sel(&e), ["P"]);
    let order: Vec<ShapeId> = e.doc.shapes.iter().map(|s| s.id.clone()).collect();
    let parent = get(&e, "P").parent.clone();
    let a = box4(get(&e, "A"));
    let q = box4(get(&e, "Q"));
    turn(&mut e, 40.0);
    assert_eq!(get(&e, "P").parent, parent, "the parent is untouched");
    let after: Vec<ShapeId> = e.doc.shapes.iter().map(|s| s.id.clone()).collect();
    assert_eq!(after, order, "the paint order is untouched");
    assert_eq!(box4(get(&e, "A")), a, "the Base has not moved");
    assert_eq!(box4(get(&e, "Q")), q, "the other member has not moved");
}

#[test]
fn an_angle_read_outside_one_turn_is_normalized_when_opened() {
    let mut note = shape("P", "postIt", None, (100.0, 100.0, 200.0, 200.0));
    note.angle = Some(-30.0);
    let mut crew = shape("C", "crewBar", None, (500.0, 100.0, 200.0, 40.0));
    crew.angle = Some(400.0);
    let mut e = Editor::new();
    e.open(
        Document {
            shapes: vec![note, crew],
            settings: Settings::default(),
            ..Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert_eq!(get(&e, "P").angle, Some(330.0), "brought into [0, 360)");
    assert_eq!(
        get(&e, "C").angle,
        Some(400.0),
        "a kind that does not rotate keeps its value as written"
    );
}

// ---------------------------------------------------------------- modified since the last save

fn set_grid(e: &mut Editor, enabled: bool) {
    e.handle(Input::SetGrid { enabled, t: 0.0 });
}

fn set_title(e: &mut Editor, title: Option<&str>) {
    e.handle(Input::SetDocumentProperties {
        title: title.map(str::to_owned),
        author: None,
        description: None,
        t: 0.0,
    });
}

fn set_language(e: &mut Editor, language: &str) {
    e.handle(Input::SetDocumentLanguage {
        language: language.to_owned(),
        t: 0.0,
    });
}

#[test]
fn a_seed_and_an_open_leave_the_document_unmodified() {
    let e = world();
    assert!(!e.modified(), "a seeded document equals a just-opened file");
    let mut opened = Editor::new();
    opened.open(
        Document {
            shapes: vec![shape("A", "base", None, (100.0, 100.0, 200.0, 200.0))],
            settings: Settings::default(),
            ..Document::default()
        },
        std::collections::BTreeMap::new(),
    );
    assert!(!opened.modified());
}

#[test]
fn a_step_modifies_the_document_and_mark_saved_clears_it() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert!(e.modified());
    e.mark_saved();
    assert!(!e.modified());
}

#[test]
fn a_setting_a_property_and_the_language_modify_the_document() {
    let mut e = world();
    set_grid(&mut e, true);
    assert!(e.modified(), "a setting is not a step but it is a change");
    e.mark_saved();
    set_title(&mut e, Some("Plan 2027"));
    assert!(e.modified(), "a property is a change");
    e.mark_saved();
    set_language(&mut e, "fr");
    assert!(e.modified(), "the language is a change");
}

#[test]
fn a_setting_brought_back_to_its_saved_value_leaves_no_marker() {
    let mut e = world();
    set_grid(&mut e, true);
    set_grid(&mut e, false);
    assert!(!e.modified());
}

#[test]
fn a_property_brought_back_to_its_saved_value_leaves_no_marker() {
    let mut e = world();
    set_title(&mut e, Some("Plan 2027"));
    set_title(&mut e, None);
    assert!(!e.modified());
}

#[test]
fn the_language_brought_back_to_its_saved_value_leaves_no_marker() {
    let mut e = world();
    set_language(&mut e, "fr");
    set_language(&mut e, "en");
    // The saved document records no language: `en` is a change against nothing.
    assert!(e.modified());
    e.mark_saved();
    set_language(&mut e, "fr");
    assert!(e.modified());
    set_language(&mut e, "en");
    assert!(!e.modified(), "back to the language the last save left");
}

#[test]
fn an_undo_back_to_the_saved_state_leaves_the_document_unmodified() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    e.mark_saved();
    drag(&mut e, (130.0, 200.0), (160.0, 200.0));
    assert!(e.modified());
    key(&mut e, "z", accel());
    assert!(!e.modified(), "the undo went back to the saved depth");
}

#[test]
fn an_undo_past_the_saved_state_modifies_again_and_a_redo_clears_it() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    e.mark_saved();
    drag(&mut e, (130.0, 200.0), (160.0, 200.0));
    key(&mut e, "z", accel());
    assert!(!e.modified());
    key(&mut e, "z", accel());
    assert!(
        e.modified(),
        "one step before the save is not the saved state"
    );
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert!(!e.modified(), "the redo goes back to the saved state");
}

#[test]
fn a_step_recorded_after_undoing_below_the_saved_state_keeps_the_document_modified() {
    let mut e = world();
    drag(&mut e, (100.0, 200.0), (130.0, 200.0));
    drag(&mut e, (130.0, 200.0), (160.0, 200.0));
    e.mark_saved();
    key(&mut e, "z", accel());
    key(&mut e, "z", accel());
    assert!(e.modified());
    drag(&mut e, (100.0, 200.0), (120.0, 200.0));
    drag(&mut e, (120.0, 200.0), (140.0, 200.0));
    assert!(
        e.modified(),
        "the saved state left the history when the redo stack was cleared"
    );
}

#[test]
fn every_delta_reports_the_modified_state() {
    let mut e = world();
    let d = e.full_delta();
    assert!(!d.modified);
    let d = drag_delta(&mut e, (100.0, 200.0), (130.0, 200.0));
    assert!(d.modified);
    e.mark_saved();
    let d = e.take_delta();
    assert!(!d.modified);
}

fn drag_delta(e: &mut Editor, from: (f64, f64), to: (f64, f64)) -> Delta {
    down(e, from.0, from.1, mods());
    moves(e, from, to);
    up(e, to.0, to.1);
    e.take_delta()
}

// ---------------------------------------------------------------- the snap of a marker (marker-round)

/// An empty Base `E` at (100, 100, 416, 400) and a marker-sized reference `R` far to its right.
fn empty_base() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("E", "base", None, (100.0, 100.0, 416.0, 400.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    // The left extreme of the outline.
    click(&mut e, 100.0, 300.0);
    assert_eq!(sel(&e), ["E"]);
    e
}

#[test]
fn a_resize_to_a_marker_is_one_step_with_the_snap() {
    let mut e = empty_base();
    // The bottom right handle goes to (150, 150): the box shown is 50 by 50 at (100, 100).
    drag(&mut e, (516.0, 500.0), (150.0, 150.0));
    // The snap puts 64 by 64 around the center (125, 125).
    assert_eq!(box4(get(&e, "E")), (93.0, 93.0, 64.0, 64.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "E")), (100.0, 100.0, 416.0, 400.0));
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(box4(get(&e, "E")), (93.0, 93.0, 64.0, 64.0));
}

#[test]
fn the_box_during_the_drag_is_the_live_box_and_not_the_snapped_one() {
    let mut e = empty_base();
    down(&mut e, 516.0, 500.0, mods());
    moves(&mut e, (516.0, 500.0), (150.0, 150.0));
    assert_eq!(box4(get(&e, "E")), (100.0, 100.0, 50.0, 50.0));
    up(&mut e, 150.0, 150.0);
    assert_eq!(box4(get(&e, "E")), (93.0, 93.0, 64.0, 64.0));
}

#[test]
fn an_escape_snaps_nothing() {
    let mut e = empty_base();
    down(&mut e, 516.0, 500.0, mods());
    moves(&mut e, (516.0, 500.0), (150.0, 150.0));
    key(&mut e, "Escape", mods());
    up(&mut e, 150.0, 150.0);
    assert_eq!(box4(get(&e, "E")), (100.0, 100.0, 416.0, 400.0));
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_marker_resized_again_to_the_same_box_adds_no_step() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("M", "base", None, (100.0, 100.0, 64.0, 64.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 100.0, 132.0);
    assert_eq!(sel(&e), ["M"]);
    down(&mut e, 164.0, 164.0, mods());
    moves(&mut e, (164.0, 164.0), (200.0, 200.0));
    moves(&mut e, (200.0, 200.0), (164.0, 164.0));
    up(&mut e, 164.0, 164.0);
    assert_eq!(box4(get(&e, "M")), (100.0, 100.0, 64.0, 64.0));
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_marker_resized_again_ends_64_by_64_around_the_center_of_the_live_box() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("M", "base", None, (100.0, 100.0, 64.0, 64.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 100.0, 132.0);
    // To 90 by 80: the center is (145, 140).
    drag(&mut e, (164.0, 164.0), (190.0, 180.0));
    assert_eq!(box4(get(&e, "M")), (113.0, 108.0, 64.0, 64.0));
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "M")), (100.0, 100.0, 64.0, 64.0));
}

#[test]
fn a_marker_grown_past_the_threshold_on_both_sides_becomes_a_base() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("M", "base", None, (100.0, 100.0, 64.0, 64.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 100.0, 132.0);
    drag(&mut e, (164.0, 164.0), (220.0, 210.0));
    assert_eq!(box4(get(&e, "M")), (100.0, 100.0, 120.0, 110.0));
}

#[test]
fn a_composition_command_that_makes_a_marker_snaps_in_its_step() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("R", "base", None, (700.0, 100.0, 80.0, 400.0)),
            shape("E", "base", None, (100.0, 100.0, 416.0, 400.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 700.0, 300.0);
    down(&mut e, 100.0, 300.0, shift());
    up(&mut e, 100.0, 300.0);
    assert_eq!(sel(&e), ["R", "E"]);
    compose(&mut e, ComposeCommand::SameWidth);
    // The command gave the Base the 80 by 400 box at the same left edge: center (140, 300).
    assert_eq!(box4(get(&e, "E")), (108.0, 268.0, 64.0, 64.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "E")), (100.0, 100.0, 416.0, 400.0));
}

#[test]
fn the_delta_of_the_release_carries_the_snapped_box() {
    let mut e = empty_base();
    down(&mut e, 516.0, 500.0, mods());
    moves(&mut e, (516.0, 500.0), (150.0, 150.0));
    let d = e.handle(Input::PointerUp {
        x: 150.0,
        y: 150.0,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let shown = d.changed.iter().find(|s| s.id == id("E")).unwrap();
    assert_eq!(box4(shown), (93.0, 93.0, 64.0, 64.0));
}

#[test]
fn the_delta_of_a_composition_carries_the_snapped_box() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("R", "base", None, (700.0, 100.0, 80.0, 400.0)),
            shape("E", "base", None, (100.0, 100.0, 416.0, 400.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 700.0, 300.0);
    down(&mut e, 100.0, 300.0, shift());
    up(&mut e, 100.0, 300.0);
    let d = e.handle(Input::Compose {
        command: ComposeCommand::SameWidth,
        text_mins: Vec::new(),
        t: 0.0,
    });
    let shown = d.changed.iter().find(|s| s.id == id("E")).unwrap();
    assert_eq!(box4(shown), (108.0, 268.0, 64.0, 64.0));
}

// ---------------------------------------------------------------- the Investment Horizon stars

fn set_star_kind(e: &mut Editor, kind: &str) {
    e.handle(Input::SetStarKind {
        kind: kind.to_owned(),
        t: 0.0,
    });
}

/// A Crew bar `C` (100, 100, 452, 44) holding a Maintenance star `S` (200, 108, 28, 28).
fn star_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (100.0, 100.0, 452.0, 44.0)),
            shape(
                "S",
                "starMaintenance",
                Some("C"),
                (200.0, 108.0, 28.0, 28.0),
            ),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

#[test]
fn a_star_adds_nothing_to_the_footprint_of_its_base() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
            // A star overhanging the outline of A on the right, a member of A.
            shape(
                "S",
                "starMaintenance",
                Some("A"),
                (280.0, 190.0, 28.0, 28.0),
            ),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    let footprints = e.footprints();
    assert_eq!(footprints.len(), 2);
    assert_eq!(footprints[0].parts.len(), 1, "the star adds no part");
    // The star still belongs to A, so it follows it.
    let owner = crate::membership::base_owner(e.document(), get(&e, "S")).map(|s| s.0);
    assert_eq!(owner, Some("A".to_owned()));
    // The Base stops when its outline touches B, as if the star were not there.
    drag(&mut e, (100.0, 200.0), (500.0, 200.0));
    let a = get(&e, "A").x;
    assert!((a - 300.0).abs() < 1e-6, "A stopped at {a}");
    assert_eq!(get(&e, "S").x, 280.0 + (a - 100.0));
}

#[test]
fn a_star_moved_alone_over_another_base_is_never_stopped() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("B", "base", None, (500.0, 100.0, 200.0, 200.0)),
            shape(
                "S",
                "starMaintenance",
                Some("A"),
                (190.0, 190.0, 28.0, 28.0),
            ),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    drag(&mut e, (204.0, 204.0), (600.0, 204.0));
    // The guides may nudge the other axis; the move itself is never stopped by B.
    assert_eq!(get(&e, "S").x, 190.0 + 396.0);
    assert_eq!(get(&e, "S").parent.as_ref(), Some(&id("B")));
}

#[test]
fn the_star_kind_command_changes_the_kind_in_place_as_one_step() {
    let mut e = star_world();
    click(&mut e, 214.0, 122.0);
    assert_eq!(sel(&e), ["S"]);
    let before = get(&e, "S").clone();
    set_star_kind(&mut e, "starDisruption");
    let after = get(&e, "S");
    assert_eq!(after.kind.as_str(), "starDisruption");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.parent, before.parent);
    assert_eq!(e.undo_count(), 1);
    // The current kind adds no step.
    set_star_kind(&mut e, "starDisruption");
    assert_eq!(e.undo_count(), 1);
    // Another family, an unknown key and a legacy request are refused.
    set_star_kind(&mut e, "crewBar");
    set_star_kind(&mut e, "avatar");
    set_star_kind(&mut e, "nope");
    assert_eq!(get(&e, "S").kind.as_str(), "starDisruption");
    assert_eq!(e.undo_count(), 1);
    // Undo and redo give the kinds back, with the same id.
    key(&mut e, "z", accel());
    assert_eq!(get(&e, "S").kind.as_str(), "starMaintenance");
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(get(&e, "S").kind.as_str(), "starDisruption");
    // The four kinds are reachable.
    for kind in ["starImprovement", "starExtension", "starMaintenance"] {
        set_star_kind(&mut e, kind);
        assert_eq!(get(&e, "S").kind.as_str(), kind);
    }
}

#[test]
fn the_star_kind_command_does_nothing_for_another_selection() {
    let mut e = star_world();
    // A Crew bar is selected: it never becomes a star.
    click(&mut e, 400.0, 122.0);
    assert_eq!(sel(&e), ["C"]);
    set_star_kind(&mut e, "starExtension");
    assert_eq!(get(&e, "C").kind.as_str(), "crewBar");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_star_resizes_as_a_square_and_a_base_leaves_its_size() {
    let mut e = star_world();
    click(&mut e, 214.0, 122.0);
    // The bottom right handle, 40 to the right and 10 down: the side follows the diagonal (the
    // guides may nudge the pointer, so the side is only compared to the square it must be).
    drag(&mut e, (228.0, 136.0), (268.0, 146.0));
    let s = get(&e, "S");
    assert!(s.w > 40.0 && (s.w - s.h).abs() < 1e-9, "{s:?}");
    assert_eq!((s.x, s.y), (200.0, 108.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "S")), (200.0, 108.0, 28.0, 28.0));
}

#[test]
fn a_star_keeps_its_size_when_its_base_is_resized() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape(
                "S",
                "starMaintenance",
                Some("A"),
                (140.0, 140.0, 28.0, 28.0),
            ),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 100.0, 200.0);
    drag(&mut e, (300.0, 300.0), (400.0, 350.0));
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 300.0, 250.0));
    let s = get(&e, "S");
    assert_eq!((s.w, s.h), (28.0, 28.0));
    assert_eq!(s.parent.as_ref(), Some(&id("A")));
    // Its centre follows the scale: (154, 154) from the origin of the Base, by 1.5 and 1.25.
    assert!((s.x + 14.0 - (100.0 + 54.0 * 1.5)).abs() < 1e-9, "{s:?}");
    assert!((s.y + 14.0 - (100.0 + 54.0 * 1.25)).abs() < 1e-9, "{s:?}");
}

#[test]
fn the_size_commands_leave_a_star_as_they_leave_an_avatar() {
    let mut e = star_world();
    // The bar is the reference, the star is Shift-clicked after it.
    click(&mut e, 400.0, 122.0);
    down(&mut e, 214.0, 122.0, shift());
    up(&mut e, 214.0, 122.0);
    assert_eq!(sel(&e), ["C", "S"]);
    for command in [ComposeCommand::SameWidth, ComposeCommand::SameHeight] {
        compose(&mut e, command);
        assert_eq!(box4(get(&e, "S")), (200.0, 108.0, 28.0, 28.0));
        assert_eq!(box4(get(&e, "C")), (100.0, 100.0, 452.0, 44.0));
    }
    assert_eq!(e.undo_count(), 0);
}

// ---------------------------------------------------------------- the Teaming Options

fn set_team_kind(e: &mut Editor, kind: &str) {
    e.handle(Input::SetTeamKind {
        kind: kind.to_owned(),
        t: 0.0,
    });
}

/// A Crew bar `C` (100, 100, 452, 44) holding a Steady Team `T` (200, 108, 56, 28).
fn team_world() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (100.0, 100.0, 452.0, 44.0)),
            shape("T", "teamSteady", Some("C"), (200.0, 108.0, 56.0, 28.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

#[test]
fn a_team_keeps_its_size_when_its_base_is_scaled() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("T", "teamSteady", Some("A"), (140.0, 140.0, 56.0, 28.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 100.0, 200.0);
    drag(&mut e, (300.0, 300.0), (400.0, 350.0));
    assert_eq!(box4(get(&e, "A")), (100.0, 100.0, 300.0, 250.0));
    let t = get(&e, "T");
    assert_eq!((t.w, t.h), (56.0, 28.0));
    assert_eq!(t.parent.as_ref(), Some(&id("A")));
    // Its centre follows the scale: (68, 54) from the origin of the Base, by 1.5 and 1.25.
    assert!((t.x + 28.0 - (100.0 + 68.0 * 1.5)).abs() < 1e-9, "{t:?}");
    assert!((t.y + 14.0 - (100.0 + 54.0 * 1.25)).abs() < 1e-9, "{t:?}");
}

#[test]
fn the_team_kind_command_changes_the_kind_in_place_as_one_step() {
    let mut e = team_world();
    click(&mut e, 228.0, 122.0);
    assert_eq!(sel(&e), ["T"]);
    let before = get(&e, "T").clone();
    set_team_kind(&mut e, "teamLiquid");
    let after = get(&e, "T");
    assert_eq!(after.kind.as_str(), "teamLiquid");
    assert_eq!(after.id, before.id);
    assert_eq!(box4(after), box4(&before));
    assert_eq!(after.parent, before.parent);
    assert_eq!(e.undo_count(), 1);
    // The current kind adds no step.
    set_team_kind(&mut e, "teamLiquid");
    assert_eq!(e.undo_count(), 1);
    // Another family, an unknown key and a star are refused.
    set_team_kind(&mut e, "crewBar");
    set_team_kind(&mut e, "starMaintenance");
    set_team_kind(&mut e, "lifecycleBadge");
    set_team_kind(&mut e, "nope");
    assert_eq!(get(&e, "T").kind.as_str(), "teamLiquid");
    assert_eq!(e.undo_count(), 1);
    // Undo and redo give the kinds back, with the same id.
    key(&mut e, "z", accel());
    assert_eq!(get(&e, "T").kind.as_str(), "teamSteady");
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..mods()
        },
    );
    assert_eq!(get(&e, "T").kind.as_str(), "teamLiquid");
    // The four kinds are reachable from each other.
    for kind in ["teamDynamic", "teamMission", "teamSteady", "teamLiquid"] {
        set_team_kind(&mut e, kind);
        assert_eq!(get(&e, "T").kind.as_str(), kind);
    }
}

#[test]
fn the_team_kind_command_does_nothing_for_another_selection() {
    let mut e = team_world();
    // A Crew bar is selected: it never becomes a team.
    click(&mut e, 400.0, 122.0);
    assert_eq!(sel(&e), ["C"]);
    set_team_kind(&mut e, "teamMission");
    assert_eq!(get(&e, "C").kind.as_str(), "crewBar");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn the_team_command_refuses_a_star_and_the_star_command_a_team() {
    let mut e = star_world();
    click(&mut e, 214.0, 122.0);
    assert_eq!(sel(&e), ["S"]);
    set_team_kind(&mut e, "teamMission");
    assert_eq!(get(&e, "S").kind.as_str(), "starMaintenance");
    assert_eq!(e.undo_count(), 0);
    let mut e = team_world();
    click(&mut e, 228.0, 122.0);
    set_star_kind(&mut e, "starExtension");
    assert_eq!(get(&e, "T").kind.as_str(), "teamSteady");
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_team_resizes_at_two_to_one() {
    let mut e = team_world();
    click(&mut e, 228.0, 122.0);
    // The bottom right handle, 40 to the right and 10 down: the width follows the diagonal (the
    // guides may nudge the pointer, so the ratio is the only thing compared).
    drag(&mut e, (256.0, 136.0), (296.0, 146.0));
    let t = get(&e, "T");
    assert!(t.w > 56.0 && (t.w - 2.0 * t.h).abs() < 1e-9, "{t:?}");
    assert_eq!((t.x, t.y), (200.0, 108.0));
    assert_eq!(e.undo_count(), 1);
    key(&mut e, "z", accel());
    assert_eq!(box4(get(&e, "T")), (200.0, 108.0, 56.0, 28.0));
}

#[test]
fn the_size_commands_leave_a_team_as_they_leave_a_star() {
    let mut e = team_world();
    click(&mut e, 400.0, 122.0);
    down(&mut e, 228.0, 122.0, shift());
    up(&mut e, 228.0, 122.0);
    assert_eq!(sel(&e), ["C", "T"]);
    for command in [ComposeCommand::SameWidth, ComposeCommand::SameHeight] {
        compose(&mut e, command);
        assert_eq!(box4(get(&e, "T")), (200.0, 108.0, 56.0, 28.0));
        assert_eq!(box4(get(&e, "C")), (100.0, 100.0, 452.0, 44.0));
    }
    assert_eq!(e.undo_count(), 0);
}

// ---------------------------------------------------------------- the lifecycle badges

/// Creates a badge with the tile, as the page does: arm the tool, click the canvas. Returns its id.
fn make_badge(e: &mut Editor, x: f64, y: f64) -> ShapeId {
    e.handle(Input::SetTool {
        kind: Some("lifecycleBadge".to_owned()),
        t: 0.0,
    });
    click(e, x, y);
    e.selection()[0].clone()
}

fn set_number(e: &mut Editor, shape: &ShapeId, number: u32) {
    e.handle(Input::SetBadgeNumber {
        id: shape.clone(),
        number,
        t: 0.0,
    });
}

fn number_of(e: &Editor, shape: &ShapeId) -> Option<u32> {
    e.document().find(shape).and_then(|s| s.number)
}

#[test]
fn a_new_badge_is_one_when_there_is_none() {
    let mut e = Editor::new();
    let first = make_badge(&mut e, 400.0, 300.0);
    assert_eq!(number_of(&e, &first), Some(1));
    let shape = e.document().find(&first).unwrap();
    assert_eq!((shape.w, shape.h), (28.0, 28.0));
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_new_badge_is_the_largest_number_plus_one() {
    let mut e = Editor::new();
    let first = make_badge(&mut e, 400.0, 300.0);
    set_number(&mut e, &first, 7);
    let second = make_badge(&mut e, 500.0, 300.0);
    assert_eq!(number_of(&e, &second), Some(8));
    // The largest number counts wherever it is, and a smaller one added later changes nothing.
    set_number(&mut e, &second, 2);
    let third = make_badge(&mut e, 600.0, 300.0);
    assert_eq!(number_of(&e, &third), Some(8));
}

#[test]
fn a_badge_without_a_number_counts_as_the_first_stage() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("B", "lifecycleBadge", None, (0.0, 0.0, 28.0, 28.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    let next = make_badge(&mut e, 400.0, 300.0);
    assert_eq!(number_of(&e, &next), Some(2));
}

#[test]
fn deleting_the_last_badge_frees_its_number() {
    let mut e = Editor::new();
    make_badge(&mut e, 400.0, 300.0);
    let second = make_badge(&mut e, 500.0, 300.0);
    assert_eq!(number_of(&e, &second), Some(2));
    key(&mut e, "Delete", mods());
    assert!(e.document().find(&second).is_none());
    let again = make_badge(&mut e, 500.0, 300.0);
    assert_eq!(number_of(&e, &again), Some(2));
}

#[test]
fn deleting_in_the_middle_renumbers_nothing() {
    let mut e = Editor::new();
    let one = make_badge(&mut e, 400.0, 300.0);
    let two = make_badge(&mut e, 500.0, 300.0);
    let three = make_badge(&mut e, 600.0, 300.0);
    click(&mut e, 400.0, 300.0);
    assert_eq!(sel(&e), [one.0.as_str()]);
    key(&mut e, "Delete", mods());
    assert_eq!(number_of(&e, &two), Some(2));
    assert_eq!(number_of(&e, &three), Some(3));
    let next = make_badge(&mut e, 700.0, 300.0);
    assert_eq!(number_of(&e, &next), Some(4));
}

#[test]
fn undoing_the_creation_frees_the_number() {
    let mut e = Editor::new();
    make_badge(&mut e, 400.0, 300.0);
    make_badge(&mut e, 500.0, 300.0);
    key(&mut e, "z", accel());
    let next = make_badge(&mut e, 500.0, 300.0);
    assert_eq!(number_of(&e, &next), Some(2));
}

#[test]
fn set_number_keeps_id_position_size_and_parent() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("T", "turf", None, (100.0, 100.0, 393.0, 112.0)),
            shape("B", "lifecycleBadge", Some("T"), (200.0, 120.0, 40.0, 40.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    let b = id("B");
    let before = e.document().clone();
    set_number(&mut e, &b, 5);
    let after = get(&e, "B");
    assert_eq!(after.number, Some(5));
    assert_eq!(box4(after), (200.0, 120.0, 40.0, 40.0));
    assert_eq!(after.parent, Some(id("T")));
    // Same place in the paint order, nothing else changed.
    let order: Vec<&str> = e
        .document()
        .shapes
        .iter()
        .map(|s| s.id.0.as_str())
        .collect();
    assert_eq!(order, ["T", "B"]);
    assert_eq!(e.document().shapes[0], before.shapes[0]);
}

#[test]
fn set_number_is_one_history_entry_and_none_for_the_same_number() {
    let mut e = Editor::new();
    let b = make_badge(&mut e, 400.0, 300.0);
    let steps = e.undo_count();
    set_number(&mut e, &b, 4);
    assert_eq!(e.undo_count(), steps + 1);
    set_number(&mut e, &b, 4);
    assert_eq!(e.undo_count(), steps + 1, "the same number adds no step");
    key(&mut e, "z", accel());
    assert_eq!(number_of(&e, &b), Some(1));
    key(&mut e, "z", accel());
    assert!(e.document().find(&b).is_none());
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    key(
        &mut e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
    assert_eq!(number_of(&e, &b), Some(4));
}

#[test]
fn set_number_refuses_zero_and_other_kinds() {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (100.0, 100.0, 452.0, 44.0)),
            shape("S", "starMaintenance", None, (100.0, 300.0, 28.0, 28.0)),
        ],
        settings: Settings::default(),
        ..Document::default()
    });
    let b = make_badge(&mut e, 400.0, 500.0);
    let before = e.document().clone();
    let steps = e.undo_count();
    set_number(&mut e, &b, 0);
    set_number(&mut e, &id("C"), 3);
    set_number(&mut e, &id("S"), 3);
    set_number(&mut e, &id("nobody"), 3);
    assert_eq!(e.document(), &before);
    assert_eq!(e.undo_count(), steps);
    assert_eq!(number_of(&e, &b), Some(1));
}

#[test]
fn a_number_is_not_limited_to_ten() {
    let mut e = Editor::new();
    let b = make_badge(&mut e, 400.0, 300.0);
    set_number(&mut e, &b, 1234);
    assert_eq!(number_of(&e, &b), Some(1234));
    let next = make_badge(&mut e, 500.0, 300.0);
    assert_eq!(number_of(&e, &next), Some(1235));
}

#[test]
fn a_copy_keeps_the_number() {
    let mut e = Editor::new();
    let b = make_badge(&mut e, 400.0, 300.0);
    set_number(&mut e, &b, 6);
    let fragment = e.copy_fragment().expect("a copy");
    assert_eq!(fragment.shapes[0].number, Some(6));
    key(&mut e, "d", accel());
    let copy = e.selection()[0].clone();
    assert_ne!(copy, b);
    assert_eq!(
        number_of(&e, &copy),
        Some(6),
        "a duplicate keeps the number"
    );
    assert_eq!(number_of(&e, &b), Some(6));
}

#[test]
fn a_pasted_badge_is_not_renumbered() {
    let mut e = Editor::new();
    let one = make_badge(&mut e, 400.0, 300.0);
    let two = make_badge(&mut e, 500.0, 300.0);
    click(&mut e, 400.0, 300.0);
    assert_eq!(sel(&e), [one.0.as_str()]);
    let fragment = e.copy_fragment().expect("a copy");
    paste_at(&mut e, &fragment, 700.0, 400.0);
    let pasted = e.selection()[0].clone();
    assert_eq!(number_of(&e, &pasted), Some(1));
    assert_eq!(number_of(&e, &one), Some(1));
    assert_eq!(number_of(&e, &two), Some(2));
    // The next number counts every badge, the pasted one included.
    set_number(&mut e, &pasted, 9);
    let next = make_badge(&mut e, 800.0, 300.0);
    assert_eq!(number_of(&e, &next), Some(10));
}

#[test]
fn the_star_type_command_never_turns_a_star_into_a_badge_or_back() {
    let mut e = star_world();
    click(&mut e, 214.0, 122.0);
    assert_eq!(sel(&e), ["S"]);
    set_star_kind(&mut e, "lifecycleBadge");
    assert_eq!(get(&e, "S").kind.as_str(), "starMaintenance");
    assert_eq!(e.undo_count(), 0);
    // A selected badge keeps its kind when a star type is asked for.
    let badge = make_badge(&mut e, 700.0, 400.0);
    let steps = e.undo_count();
    set_star_kind(&mut e, "starExtension");
    assert_eq!(
        e.document().find(&badge).unwrap().kind.as_str(),
        "lifecycleBadge"
    );
    assert_eq!(e.undo_count(), steps);
}

// ---------------------------------------------------------------- Escape clears the selection

fn one_post_it_selected() -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes: vec![shape("P", "postIt", None, (100.0, 100.0, 160.0, 160.0))],
        settings: Settings::default(),
        ..Document::default()
    });
    click(&mut e, 180.0, 180.0);
    assert_eq!(sel(&e), ["P"]);
    e.take_delta();
    e
}

fn escape(e: &mut Editor) -> Delta {
    e.handle(Input::KeyDown {
        key: "Escape".to_owned(),
        mods: mods(),
        t: 0.0,
    })
}

/// Escape clears the selection › Escape clears the selection
#[test]
fn escape_clears_the_selection() {
    let mut e = one_post_it_selected();
    let steps = e.undo_count();
    let redo = e.can_redo();

    let d = escape(&mut e);

    assert!(sel(&e).is_empty());
    assert!(
        d.selection.is_empty(),
        "the delta carries the empty selection"
    );
    assert_eq!(e.undo_count(), steps);
    assert_eq!(e.can_redo(), redo);
}

/// Escape clears the selection › Escape disarms an armed tool before it clears the selection
#[test]
fn escape_disarms_an_armed_tool_before_it_clears_the_selection() {
    let mut e = one_post_it_selected();
    e.handle(Input::SetTool {
        kind: Some("crewGovernance".to_owned()),
        t: 0.0,
    });
    assert_eq!(e.tool(), Some("crewGovernance"));

    escape(&mut e);
    assert_eq!(e.tool(), None);
    assert_eq!(sel(&e), ["P"], "the first Escape only disarms the tool");

    escape(&mut e);
    assert!(sel(&e).is_empty());
}

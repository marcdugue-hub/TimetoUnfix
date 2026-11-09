//! `image-import`: placing images, their paint order and parent, copy and paste, and the resize
//! that keeps the ratio of the picture. Black-box tests on the public surface of the editor.

mod common;

use board_core::placement::{Layout, fit_longer_side};
use board_core::{Document, Editor, ImageItem, Input, KindId, Mods, Pt, Shape};
use common::*;

const VIEW: (f64, f64) = (1000.0, 600.0);

fn item(asset: &str, w: f64, h: f64) -> ImageItem {
    ImageItem {
        asset: asset.to_owned(),
        w,
        h,
    }
}

/// An editor that holds the assets `a` and `b` (any bytes), over the shapes.
fn with_assets(shapes: Vec<Shape>) -> Editor {
    let mut e = editor(shapes);
    for id in ["a", "b"] {
        e.add_asset(id, "image/png", id.as_bytes().to_vec());
    }
    e
}

fn place(e: &mut Editor, images: Vec<ImageItem>, at: Option<Pt>) {
    e.handle(Input::PlaceImages {
        width: VIEW.0,
        height: VIEW.1,
        at,
        images,
        kind: None,
        layout: None,
        t: 0.0,
    });
}

fn images(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "image")
        .map(|s| s.id.0.clone())
        .collect()
}

fn undo(e: &mut Editor) {
    key(e, "z", accel());
}

fn redo(e: &mut Editor) {
    key(
        e,
        "z",
        Mods {
            accel: true,
            shift: true,
            ..Mods::default()
        },
    );
}

fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-9, "{a} != {b}");
}

/// The screen position of the center of a shape.
fn screen_center(e: &Editor, id: &str) -> (f64, f64) {
    let (x, y) = center(e, id);
    e.to_screen(x, y)
}

// ------------------------------------------------------------ fit_longer_side

#[test]
fn a_large_picture_is_reduced_so_that_its_longer_side_is_400() {
    assert_eq!(fit_longer_side(800.0, 400.0, 400.0), (400.0, 200.0));
    assert_eq!(fit_longer_side(300.0, 1200.0, 400.0), (100.0, 400.0));
    assert_eq!(fit_longer_side(401.0, 401.0, 400.0), (400.0, 400.0));
}

#[test]
fn a_small_picture_is_not_enlarged() {
    assert_eq!(fit_longer_side(40.0, 20.0, 400.0), (40.0, 20.0));
    assert_eq!(fit_longer_side(400.0, 10.0, 400.0), (400.0, 10.0));
}

#[test]
fn a_reduced_side_never_goes_below_one() {
    let (w, h) = fit_longer_side(40_000.0, 10.0, 400.0);
    assert_eq!(w, 400.0);
    assert_eq!(h, 1.0);
}

// ---------------------------------------------------------------- placement

#[test]
fn the_first_image_is_centered_on_the_center_of_the_view_at_its_natural_size() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 200.0, 100.0)], None);
    let id = images(&e).pop().expect("an image");
    let s = get(&e, &id);
    assert_eq!((s.w, s.h), (200.0, 100.0));
    assert_eq!(s.asset.as_deref(), Some("a"));
    let (sx, sy) = screen_center(&e, &id);
    close(sx, VIEW.0 / 2.0);
    close(sy, VIEW.1 / 2.0);
    assert_eq!(sel(&e), [id]);
}

#[test]
fn the_center_of_the_view_follows_the_camera() {
    let mut e = with_assets(vec![]);
    e.handle(Input::Wheel {
        x: 300.0,
        y: 200.0,
        dx: 120.0,
        dy: 80.0,
        mods: mods(),
        t: 0.0,
    });
    e.handle(Input::ZoomTo {
        level: 0.5,
        x: 500.0,
        y: 300.0,
        t: 0.0,
    });
    place(&mut e, vec![item("a", 200.0, 100.0)], None);
    let id = images(&e).pop().unwrap();
    let (sx, sy) = screen_center(&e, &id);
    close(sx, VIEW.0 / 2.0);
    close(sy, VIEW.1 / 2.0);
}

#[test]
fn an_image_is_reduced_to_a_longer_side_of_400() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 800.0, 400.0)], None);
    place(&mut e, vec![item("b", 300.0, 1200.0)], None);
    let ids = images(&e);
    assert_eq!((get(&e, &ids[0]).w, get(&e, &ids[0]).h), (400.0, 200.0));
    assert_eq!((get(&e, &ids[1]).w, get(&e, &ids[1]).h), (100.0, 400.0));
}

#[test]
fn several_images_follow_one_another_24_units_right_and_down() {
    let mut e = with_assets(vec![]);
    place(
        &mut e,
        vec![
            item("a", 200.0, 100.0),
            item("b", 100.0, 100.0),
            item("a", 50.0, 50.0),
        ],
        None,
    );
    let ids = images(&e);
    assert_eq!(ids.len(), 3);
    let c: Vec<(f64, f64)> = ids.iter().map(|id| center(&e, id)).collect();
    close(c[1].0 - c[0].0, 24.0);
    close(c[1].1 - c[0].1, 24.0);
    close(c[2].0 - c[1].0, 24.0);
    close(c[2].1 - c[1].1, 24.0);
    let (sx, sy) = screen_center(&e, &ids[0]);
    close(sx, VIEW.0 / 2.0);
    close(sy, VIEW.1 / 2.0);
    assert_eq!(sel(&e), ids);
}

#[test]
fn a_point_given_is_the_center_of_the_first_image() {
    let mut e = with_assets(vec![]);
    place(
        &mut e,
        vec![item("a", 200.0, 100.0), item("b", 40.0, 40.0)],
        Some(Pt { x: 320.0, y: 410.0 }),
    );
    let ids = images(&e);
    let (sx, sy) = screen_center(&e, &ids[0]);
    close(sx, 320.0);
    close(sy, 410.0);
    let (bx, by) = screen_center(&e, &ids[1]);
    close(bx, 344.0);
    close(by, 434.0);
}

#[test]
fn a_grid_is_centered_on_the_anchor() {
    let mut e = with_assets(vec![]);
    let items = vec![
        item("a", 100.0, 50.0),
        item("a", 100.0, 50.0),
        item("b", 100.0, 50.0),
        item("b", 100.0, 50.0),
        item("a", 100.0, 50.0),
    ];
    let placed = e.place_images(
        &KindId::new("image"),
        &items,
        Pt { x: 500.0, y: 500.0 },
        Layout::Grid {
            columns: 2,
            gap: 10.0,
        },
    );
    assert_eq!(placed.len(), 5);
    // Two columns of 100 and a gap of 10 make 210 wide; three rows of 50 and two gaps, 170 high.
    let c: Vec<(f64, f64)> = placed.iter().map(|id| center(&e, &id.0)).collect();
    close(c[0].0, 500.0 - 55.0);
    close(c[1].0, 500.0 + 55.0);
    close(c[0].1, 500.0 - 60.0);
    close(c[2].1, 500.0);
    close(c[4].1, 500.0 + 60.0);
    // The last row holds one image, at the left.
    close(c[4].0, 500.0 - 55.0);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn an_image_whose_asset_is_unknown_is_skipped() {
    let mut e = with_assets(vec![]);
    place(
        &mut e,
        vec![
            item("missing", 100.0, 100.0),
            item("a", 100.0, 100.0),
            item("b", 100.0, 100.0),
        ],
        None,
    );
    let ids = images(&e);
    assert_eq!(ids.len(), 2);
    // The cascade counts the images placed, not the items given.
    let (c0, c1) = (center(&e, &ids[0]), center(&e, &ids[1]));
    close(c1.0 - c0.0, 24.0);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn nothing_placed_records_no_step_and_keeps_the_selection_and_the_redo_stack() {
    let mut e = with_assets(vec![shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0))]);
    click(&mut e, 100.0, 20.0);
    assert_eq!(sel(&e), ["C"]);
    key(&mut e, "Delete", mods());
    undo(&mut e);
    click(&mut e, 100.0, 20.0);
    assert_eq!(sel(&e), ["C"]);
    key(&mut e, "Delete", mods());
    undo(&mut e);
    click(&mut e, 100.0, 20.0);
    let before = (e.undo_count(), e.redo_count());
    place(&mut e, vec![item("missing", 10.0, 10.0)], None);
    place(&mut e, vec![], None);
    place(
        &mut e,
        vec![item("a", 0.0, 10.0), item("a", f64::NAN, 5.0)],
        None,
    );
    assert_eq!((e.undo_count(), e.redo_count()), before);
    assert!(images(&e).is_empty());
    assert_eq!(sel(&e), ["C"]);
}

// ------------------------------------------------- paint order, parent, undo

#[test]
fn an_image_goes_in_front_of_the_crews_and_avatars_and_in_front_of_the_post_it() {
    let mut e = with_assets(vec![
        shape("B", "baseStronglyAligned", None, (0.0, 0.0, 800.0, 700.0)),
        shape("C", "crewBar", Some("B"), (100.0, 100.0, 300.0, 44.0)),
        shape("V", "avatar", Some("C"), (120.0, 105.0, 32.0, 32.0)),
        shape("P", "postIt", None, (900.0, 0.0, 120.0, 120.0)),
    ]);
    place(
        &mut e,
        vec![item("a", 100.0, 100.0), item("b", 50.0, 50.0)],
        None,
    );
    let order = ids(&e);
    assert_eq!(order.len(), 6);
    assert_eq!(&order[..3], ["B", "C", "V"]);
    // The image goes on top of the free stack, in front of the Post-it (stacking-order).
    assert_eq!(order[3], "P");
    assert_eq!(kinds(&e)[4..6], ["image", "image"]);
    // A shape created later that ranks lower stays behind the images.
    arm(&mut e, "crewCapability");
    click(&mut e, 900.0, 650.0);
    let kinds = kinds(&e);
    let cap = kinds.iter().position(|k| k == "crewCapability").unwrap();
    let first = kinds.iter().position(|k| k == "image").unwrap();
    assert!(cap < first, "{kinds:?}");
}

#[test]
fn an_image_takes_the_container_under_its_center_as_its_parent() {
    // The center of the view is at (500, 300) on screen, which is (500, 300) in the document at
    // the start camera.
    let mut e = with_assets(vec![
        shape("T", "turf", None, (400.0, 250.0, 200.0, 100.0)),
        shape("W", "turf", None, (530.0, 250.0, 200.0, 100.0)),
    ]);
    let (cx, cy) = (500.0, 300.0);
    let (dx, dy) = e.to_screen(0.0, 0.0);
    // The camera maps the document to the screen by a translation at zoom 1.
    assert!((dx, dy) == (0.0, 0.0) || e.camera().zoom == 1.0);
    place(
        &mut e,
        vec![item("a", 40.0, 40.0), item("b", 40.0, 40.0)],
        None,
    );
    let ids = images(&e);
    let (a, b) = (get(&e, &ids[0]), get(&e, &ids[1]));
    let (c0, c1) = (center(&e, &ids[0]), center(&e, &ids[1]));
    close(c0.0, cx - dx);
    close(c0.1, cy - dy);
    assert_eq!(a.parent.as_ref().map(|p| p.0.as_str()), Some("T"));
    // The second center is 24 units to the right: still over T, which ends at 600.
    assert!(c1.0 > c0.0);
    assert_eq!(b.parent.as_ref().map(|p| p.0.as_str()), Some("T"));
}

#[test]
fn the_second_image_takes_its_own_parent_from_its_own_center() {
    let mut e = with_assets(vec![shape("T", "turf", None, (300.0, 250.0, 210.0, 100.0))]);
    // The Turf ends 10 units right of the center of the view.
    place(
        &mut e,
        vec![item("a", 40.0, 40.0), item("b", 40.0, 40.0)],
        None,
    );
    let ids = images(&e);
    assert_eq!(
        get(&e, &ids[0]).parent.as_ref().map(|p| p.0.as_str()),
        Some("T")
    );
    assert_eq!(get(&e, &ids[1]).parent, None);
}

#[test]
fn an_image_is_never_a_parent() {
    let mut e = with_assets(vec![shape("T", "turf", None, (300.0, 200.0, 400.0, 300.0))]);
    place(&mut e, vec![item("a", 200.0, 200.0)], None);
    arm(&mut e, "avatar");
    click(&mut e, 500.0, 300.0);
    let avatar = kinds(&e).iter().position(|k| k == "avatar").unwrap();
    let id = e.document().shapes[avatar].id.0.clone();
    assert_eq!(
        get(&e, &id).parent.as_ref().map(|p| p.0.as_str()),
        Some("T")
    );
}

#[test]
fn the_import_is_one_undo_step_and_redo_brings_back_the_same_shapes() {
    let mut e = with_assets(vec![shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0))]);
    place(
        &mut e,
        vec![
            item("a", 200.0, 100.0),
            item("b", 100.0, 100.0),
            item("a", 50.0, 50.0),
        ],
        None,
    );
    let ids_before = ids(&e);
    let shapes_before = e.document().shapes.clone();
    assert_eq!(e.undo_count(), 1);
    undo(&mut e);
    assert!(images(&e).is_empty());
    assert!(sel(&e).is_empty());
    assert_eq!(e.undo_count(), 0);
    redo(&mut e);
    assert_eq!(ids(&e), ids_before);
    assert_eq!(e.document().shapes, shapes_before);
    // Undo and redo never select anything: the same rule as for any inserted shape.
    assert!(sel(&e).is_empty());
}

#[test]
fn an_undone_image_leaves_its_asset_in_the_session() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 10.0, 10.0)], None);
    undo(&mut e);
    assert!(e.asset("a").is_some());
}

#[test]
fn a_new_import_after_an_undo_clears_the_redo_stack() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 10.0, 10.0)], None);
    undo(&mut e);
    assert_eq!(e.redo_count(), 1);
    place(&mut e, vec![item("b", 10.0, 10.0)], None);
    assert_eq!(e.redo_count(), 0);
}

#[test]
fn deleting_a_turf_deletes_its_image_and_one_undo_brings_both_back() {
    let mut e = with_assets(vec![shape("T", "turf", None, (300.0, 200.0, 400.0, 300.0))]);
    place(&mut e, vec![item("a", 100.0, 100.0)], None);
    click(&mut e, 320.0, 220.0);
    assert_eq!(sel(&e), ["T"]);
    key(&mut e, "Delete", mods());
    assert!(ids(&e).is_empty());
    undo(&mut e);
    assert_eq!(ids(&e).len(), 2);
}

// ------------------------------------------------------- copy, paste, duplicate

fn fragment_of(e: &mut Editor, id: &str) -> board_core::Fragment {
    let ids_selected = [id.to_owned()];
    // Select by clicking the center of the shape.
    let (x, y) = center(e, &ids_selected[0]);
    let (sx, sy) = e.to_screen(x, y);
    click(e, sx, sy);
    e.copy_fragment().expect("a fragment")
}

fn paste(e: &mut Editor, fragment: board_core::Fragment, x: f64, y: f64) {
    e.handle(Input::Paste {
        fragment,
        x,
        y,
        t: 0.0,
    });
}

#[test]
fn a_pasted_image_names_the_same_asset_and_adds_no_asset() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 200.0, 100.0)], None);
    let id = images(&e).pop().unwrap();
    let fragment = fragment_of(&mut e, &id);
    assert_eq!(fragment.shapes[0].asset.as_deref(), Some("a"));
    let assets_before = e.document().assets.len();
    paste(&mut e, fragment, 700.0, 450.0);
    let all = images(&e);
    assert_eq!(all.len(), 2);
    let copy = get(&e, &all[1]);
    assert_eq!((copy.w, copy.h), (200.0, 100.0));
    assert_eq!(copy.asset.as_deref(), Some("a"));
    assert_eq!(e.document().assets.len(), assets_before);
    assert_eq!(sel(&e), [all[1].clone()]);
}

#[test]
fn a_duplicated_image_is_a_shape_of_its_own() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 200.0, 100.0)], None);
    key(&mut e, "d", accel());
    let all = images(&e);
    assert_eq!(all.len(), 2);
    assert_eq!(sel(&e), [all[1].clone()]);
    assert_eq!(get(&e, &all[1]).asset.as_deref(), Some("a"));
}

#[test]
fn an_image_whose_asset_the_session_lacks_is_dropped_silently() {
    let mut source = with_assets(vec![]);
    place(&mut source, vec![item("a", 200.0, 100.0)], None);
    let id = images(&source).pop().unwrap();
    let fragment = fragment_of(&mut source, &id);

    // Another window: its document has no such asset.
    let mut other = editor(vec![shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0))]);
    click(&mut other, 100.0, 20.0);
    key(&mut other, "Delete", mods());
    undo(&mut other);
    click(&mut other, 100.0, 20.0);
    let before = (
        other.document().shapes.clone(),
        other.undo_count(),
        other.redo_count(),
        sel(&other),
    );
    paste(&mut other, fragment, 500.0, 300.0);
    assert_eq!(
        (
            other.document().shapes.clone(),
            other.undo_count(),
            other.redo_count(),
            sel(&other)
        ),
        before
    );
}

#[test]
fn the_other_shapes_of_a_fragment_are_still_pasted() {
    let mut source = with_assets(vec![shape("C", "crewBar", None, (0.0, 0.0, 400.0, 44.0))]);
    place(&mut source, vec![item("a", 200.0, 100.0)], None);
    let id = images(&source).pop().unwrap();
    let (ix, iy) = center(&source, &id);
    click(&mut source, 100.0, 20.0);
    let (sx, sy) = source.to_screen(ix, iy);
    shift_click(&mut source, sx, sy);
    let fragment = source.copy_fragment().unwrap();
    assert_eq!(fragment.shapes.len(), 2);

    let mut other = editor(vec![]);
    paste(&mut other, fragment, 500.0, 300.0);
    assert_eq!(kinds(&other), ["crewBar"]);
    assert_eq!(other.undo_count(), 1);
    undo(&mut other);
    assert!(ids(&other).is_empty());
}

#[test]
fn an_image_is_pasted_into_a_session_that_holds_the_same_asset() {
    let mut source = with_assets(vec![]);
    place(&mut source, vec![item("a", 200.0, 100.0)], None);
    let id = images(&source).pop().unwrap();
    let fragment = fragment_of(&mut source, &id);
    let mut other = with_assets(vec![]);
    paste(&mut other, fragment, 500.0, 300.0);
    assert_eq!(images(&other).len(), 1);
}

#[test]
fn a_pasted_image_belongs_to_the_turf_under_its_center() {
    let mut e = with_assets(vec![shape("T", "turf", None, (800.0, 700.0, 400.0, 300.0))]);
    place(&mut e, vec![item("a", 100.0, 100.0)], None);
    let id = images(&e).pop().unwrap();
    let fragment = fragment_of(&mut e, &id);
    let (sx, sy) = e.to_screen(1000.0, 850.0);
    paste(&mut e, fragment, sx, sy);
    let copy = images(&e).pop().unwrap();
    assert_eq!(
        get(&e, &copy).parent.as_ref().map(|p| p.0.as_str()),
        Some("T")
    );
}

#[test]
fn a_copied_image_can_be_pasted_after_it_was_deleted() {
    let mut e = with_assets(vec![]);
    place(&mut e, vec![item("a", 200.0, 100.0)], None);
    let id = images(&e).pop().unwrap();
    let fragment = fragment_of(&mut e, &id);
    key(&mut e, "Delete", mods());
    assert!(images(&e).is_empty());
    paste(&mut e, fragment, 500.0, 300.0);
    assert_eq!(images(&e).len(), 1);
}

// ------------------------------------------------------------------- resize

#[derive(Clone, Copy)]
enum H {
    Br,
    R,
    B,
}

type Box4 = (f64, f64, f64, f64);

fn box_of(e: &Editor, id: &str) -> Box4 {
    let s = get(e, id);
    (s.x, s.y, s.w, s.h)
}

fn handle(e: &Editor, h: H, b: Box4) -> (f64, f64) {
    let (x, y, w, hh) = b;
    let (px, py) = match h {
        H::Br => (x + w, y + hh),
        H::R => (x + w, y + hh / 2.0),
        H::B => (x + w / 2.0, y + hh),
    };
    e.to_screen(px, py)
}

/// An image of `w` by `h` at 100, 100 on an empty board, selected.
fn image_world(w: f64, h: f64) -> Editor {
    let mut e = editor(vec![]);
    e.add_asset("a", "image/png", b"a".to_vec());
    let mut image = shape("I", "image", None, (100.0, 100.0, w, h));
    image.asset = Some("a".to_owned());
    e.seed(Document {
        shapes: vec![image],
        ..Document::default()
    });
    e.add_asset("a", "image/png", b"a".to_vec());
    click(&mut e, 100.0 + w / 2.0, 100.0 + h / 2.0);
    assert_eq!(sel(&e), ["I"]);
    e
}

fn drag_handle(e: &mut Editor, h: H, dx: f64, dy: f64, m: Mods) {
    let b = box_of(e, "I");
    let (x, y) = handle(e, h, b);
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
    for i in 1..=10 {
        let f = f64::from(i) / 10.0;
        e.handle(Input::PointerMove {
            x: x + dx * f,
            y: y + dy * f,
            mods: m,
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: x + dx,
        y: y + dy,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

#[test]
fn a_corner_handle_keeps_the_ratio_of_the_picture() {
    let mut e = image_world(200.0, 100.0);
    drag_handle(&mut e, H::Br, 40.0, 10.0, mods());
    let (x, y, w, h) = box_of(&e, "I");
    assert_eq!((x, y), (100.0, 100.0));
    assert!(w > 200.0);
    close(w / h, 2.0);
}

#[test]
fn a_side_handle_grows_the_other_axis_about_its_center() {
    let mut e = image_world(200.0, 100.0);
    drag_handle(&mut e, H::R, 20.0, 0.0, mods());
    let (x, y, w, h) = box_of(&e, "I");
    close(w, 220.0);
    close(h, 110.0);
    close(x, 100.0);
    close(y + h / 2.0, 150.0);
}

#[test]
fn a_bottom_handle_grows_the_width_about_the_horizontal_center() {
    let mut e = image_world(200.0, 100.0);
    drag_handle(&mut e, H::B, 0.0, 10.0, mods());
    let (x, y, w, h) = box_of(&e, "I");
    close(w, 220.0);
    close(h, 110.0);
    close(y, 100.0);
    close(x + w / 2.0, 200.0);
}

#[test]
fn shift_changes_nothing() {
    let mut a = image_world(200.0, 100.0);
    drag_handle(&mut a, H::Br, 37.0, 11.0, with_shift(true));
    let mut b = image_world(200.0, 100.0);
    drag_handle(&mut b, H::Br, 37.0, 11.0, mods());
    assert_eq!(box_of(&a, "I"), box_of(&b, "I"));
}

fn with_shift(shift: bool) -> Mods {
    Mods {
        shift,
        ..Mods::default()
    }
}

#[test]
fn alt_resizes_about_the_center_and_keeps_the_ratio() {
    let mut e = image_world(200.0, 100.0);
    drag_handle(
        &mut e,
        H::Br,
        40.0,
        0.0,
        Mods {
            alt: true,
            ..Mods::default()
        },
    );
    let (x, y, w, h) = box_of(&e, "I");
    close(x + w / 2.0, 200.0);
    close(y + h / 2.0, 150.0);
    close(w / h, 2.0);
    assert!(w > 200.0);
}

#[test]
fn an_image_stops_at_24_on_its_shorter_side() {
    let mut e = image_world(200.0, 100.0);
    drag_handle(&mut e, H::Br, -400.0, -400.0, mods());
    let (x, y, w, h) = box_of(&e, "I");
    close(w, 48.0);
    close(h, 24.0);
    assert_eq!((x, y), (100.0, 100.0));
}

#[test]
fn a_square_image_stops_at_24_by_24() {
    let mut e = image_world(100.0, 100.0);
    drag_handle(&mut e, H::Br, -400.0, -400.0, mods());
    let (_, _, w, h) = box_of(&e, "I");
    close(w, 24.0);
    close(h, 24.0);
}

#[test]
fn resizing_an_image_is_one_undo_step() {
    let mut e = image_world(200.0, 100.0);
    let before = box_of(&e, "I");
    let steps = e.undo_count();
    drag_handle(&mut e, H::Br, 60.0, 30.0, mods());
    let after = box_of(&e, "I");
    assert_ne!(after, before);
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(box_of(&e, "I"), before);
    redo(&mut e);
    assert_eq!(box_of(&e, "I"), after);
}

#[test]
fn escape_cancels_the_resize_of_an_image() {
    let mut e = image_world(200.0, 100.0);
    let before = box_of(&e, "I");
    let steps = e.undo_count();
    let (x, y) = handle(&e, H::Br, before);
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    mv(&mut e, x + 30.0, y + 30.0);
    mv(&mut e, x + 60.0, y + 60.0);
    key(&mut e, "Escape", mods());
    assert_eq!(box_of(&e, "I"), before);
    assert_eq!(e.undo_count(), steps);
}

#[test]
fn a_size_command_leaves_an_image_as_it_is() {
    let mut e = editor(vec![shape(
        "C",
        "crewBar",
        None,
        (500.0, 20.0, 300.0, 44.0),
    )]);
    e.add_asset("a", "image/png", b"a".to_vec());
    let mut image = shape("I", "image", None, (100.0, 100.0, 200.0, 100.0));
    image.asset = Some("a".to_owned());
    e.seed(Document {
        shapes: vec![
            shape("C", "crewBar", None, (500.0, 20.0, 300.0, 44.0)),
            image,
        ],
        ..Document::default()
    });
    click(&mut e, 600.0, 40.0);
    shift_click(&mut e, 200.0, 150.0);
    e.handle(Input::Compose {
        command: board_core::ComposeCommand::SameWidth,
        t: 0.0,
        text_mins: vec![],
    });
    assert_eq!(box_of(&e, "I"), (100.0, 100.0, 200.0, 100.0));
    assert_eq!(box_of(&e, "C"), (500.0, 20.0, 300.0, 44.0));
}

#[test]
fn an_image_keeps_its_size_when_its_base_is_resized() {
    let mut e = editor(vec![]);
    let mut image = shape("I", "image", Some("B"), (350.0, 330.0, 200.0, 100.0));
    image.asset = Some("a".to_owned());
    e.seed(Document {
        shapes: vec![
            shape("B", "base", None, (100.0, 100.0, 600.0, 576.0)),
            image,
        ],
        ..Document::default()
    });
    click(&mut e, 400.0, 105.0);
    assert_eq!(sel(&e), ["B"]);
    let b = box_of(&e, "B");
    let (x, y) = e.to_screen(b.0 + b.2, b.1 + b.3);
    down(&mut e, x, y);
    for i in 1..=10 {
        mv(&mut e, x + 40.0 * f64::from(i), y + 40.0 * f64::from(i));
    }
    up(&mut e, x + 400.0, y + 400.0);
    assert!(box_of(&e, "B").2 > 600.0);
    let (_, _, w, h) = box_of(&e, "I");
    assert_eq!((w, h), (200.0, 100.0));
    assert_eq!(
        get(&e, "I").parent.as_ref().map(|p| p.0.as_str()),
        Some("B")
    );
}

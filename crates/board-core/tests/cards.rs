//! `unfix-cards`: placing cards with the one function that places images (design D1, D3, D4). A
//! card is a row of the table: the box is the picture plus the banner strip, a click is stacked
//! and a deck is laid out in a grid. Black-box tests on the public surface of the editor.

mod common;

use board_core::input::PlaceLayout;
use board_core::{Editor, ImageItem, Input, Mods, Shape};
use common::*;

const VIEW: (f64, f64) = (1000.0, 600.0);
/// The center of the view in the document at the start camera.
const C: (f64, f64) = (500.0, 300.0);

fn item(asset: &str) -> ImageItem {
    ImageItem {
        asset: asset.to_owned(),
        w: 740.0,
        h: 740.0,
    }
}

/// An editor that holds the assets `a`, `b` and the numbered `c0`..`c9` (any bytes).
fn with_assets(shapes: Vec<Shape>) -> Editor {
    let mut e = editor(shapes);
    for id in [
        "a", "b", "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9",
    ] {
        e.add_asset(id, "image/png", id.as_bytes().to_vec());
    }
    e
}

fn place(e: &mut Editor, kind: Option<&str>, layout: Option<PlaceLayout>, images: Vec<ImageItem>) {
    e.handle(Input::PlaceImages {
        width: VIEW.0,
        height: VIEW.1,
        at: None,
        images,
        kind: kind.map(str::to_owned),
        layout,
        t: 0.0,
    });
}

fn card(e: &mut Editor, asset: &str) {
    place(e, Some("card"), Some(PlaceLayout::Stack), vec![item(asset)]);
}

fn deck(e: &mut Editor, count: usize) {
    let images = (0..count).map(|i| item(&format!("c{i}"))).collect();
    place(e, Some("card"), Some(PlaceLayout::Grid), images);
}

fn of_kind(e: &Editor, kind: &str) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == kind)
        .map(|s| s.id.0.clone())
        .collect()
}

fn close(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-9, "{a} != {b}");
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

#[test]
fn a_card_is_200_wide_and_214_high_and_centered_on_the_view() {
    let mut e = with_assets(vec![]);
    card(&mut e, "a");
    let id = of_kind(&e, "card").pop().expect("a card");
    let s = get(&e, &id);
    close(s.w, 200.0);
    close(s.h, 214.0);
    assert_eq!(s.asset.as_deref(), Some("a"));
    let (cx, cy) = center(&e, &id);
    close(cx, C.0);
    close(cy, C.1);
    assert_eq!(sel(&e), [id]);
    assert_eq!(e.undo_count(), 1);
}

#[test]
fn a_card_of_another_size_is_reduced_to_a_picture_of_200() {
    let mut e = with_assets(vec![]);
    place(
        &mut e,
        Some("card"),
        Some(PlaceLayout::Stack),
        vec![ImageItem {
            asset: "a".to_owned(),
            w: 1480.0,
            h: 740.0,
        }],
    );
    let s = get(&e, &of_kind(&e, "card")[0]);
    close(s.w, 200.0);
    close(s.h, 100.0 * 1.07);
}

#[test]
fn three_cards_are_stacked_24_units_right_and_down() {
    let mut e = with_assets(vec![]);
    for asset in ["a", "a", "b"] {
        card(&mut e, asset);
    }
    let ids = of_kind(&e, "card");
    assert_eq!(ids.len(), 3);
    for (i, id) in ids.iter().enumerate() {
        let (cx, cy) = center(&e, id);
        close(cx, C.0 + 24.0 * i as f64);
        close(cy, C.1 + 24.0 * i as f64);
    }
    assert_eq!(sel(&e), [ids[2].clone()]);
    assert_eq!(e.undo_count(), 3);
}

#[test]
fn a_card_that_was_moved_leaves_its_place_free() {
    let mut e = with_assets(vec![]);
    card(&mut e, "a");
    let first = of_kind(&e, "card")[0].clone();
    // Drag the card 300 pixels to the right.
    let (sx, sy) = e.to_screen(C.0, C.1);
    drag(&mut e, (sx, sy), (sx + 300.0, sy));
    assert!(center(&e, &first).0 > C.0 + 200.0);
    card(&mut e, "b");
    let second = of_kind(&e, "card")[1].clone();
    let (cx, cy) = center(&e, &second);
    close(cx, C.0);
    close(cy, C.1);
}

#[test]
fn the_stack_skips_only_the_places_taken_by_a_card() {
    // An image and a Crew at the center do not push the first card away.
    let mut e = with_assets(vec![shape(
        "C",
        "crewBar",
        None,
        (400.0, 280.0, 200.0, 44.0),
    )]);
    place(
        &mut e,
        None,
        None,
        vec![ImageItem {
            asset: "a".to_owned(),
            w: 100.0,
            h: 100.0,
        }],
    );
    card(&mut e, "b");
    let (cx, cy) = center(&e, &of_kind(&e, "card")[0]);
    close(cx, C.0);
    close(cy, C.1);
}

#[test]
fn the_stack_is_not_applied_to_the_images() {
    let mut e = with_assets(vec![]);
    for _ in 0..2 {
        place(
            &mut e,
            Some("image"),
            Some(PlaceLayout::Stack),
            vec![ImageItem {
                asset: "a".to_owned(),
                w: 100.0,
                h: 100.0,
            }],
        );
    }
    let ids = of_kind(&e, "image");
    assert_eq!(ids.len(), 2);
    assert_eq!(center(&e, &ids[0]), center(&e, &ids[1]));
}

#[test]
fn a_card_does_not_push_an_image_and_an_image_does_not_push_a_card() {
    let mut e = with_assets(vec![]);
    card(&mut e, "a");
    card(&mut e, "a");
    place(
        &mut e,
        None,
        None,
        vec![ImageItem {
            asset: "b".to_owned(),
            w: 100.0,
            h: 100.0,
        }],
    );
    let image = of_kind(&e, "image")[0].clone();
    let (cx, cy) = center(&e, &image);
    close(cx, C.0);
    close(cy, C.1);
}

#[test]
fn a_deck_of_eight_is_two_rows_of_four_centered_on_the_view() {
    let mut e = with_assets(vec![]);
    deck(&mut e, 8);
    let ids = of_kind(&e, "card");
    assert_eq!(ids.len(), 8);
    // Four cells of 200 and three gaps of 24 are 872 wide; two cells of 214 and a gap, 452 high.
    for (i, id) in ids.iter().enumerate() {
        let (row, column) = (i / 4, i % 4);
        let s = get(&e, id);
        close(s.w, 200.0);
        close(s.h, 214.0);
        close(s.x, C.0 - 436.0 + column as f64 * 224.0);
        close(s.y, C.1 - 226.0 + row as f64 * 238.0);
    }
    assert_eq!(sel(&e), ids);
}

#[test]
fn a_last_row_that_is_not_full_starts_at_the_first_column() {
    let mut e = with_assets(vec![]);
    deck(&mut e, 5);
    let ids = of_kind(&e, "card");
    let (first, fifth) = (get(&e, &ids[0]), get(&e, &ids[4]));
    close(fifth.x, first.x);
    close(fifth.y, first.y + 238.0);
    // The box that holds the five is centered on the center of the view.
    let shapes: Vec<&Shape> = ids.iter().map(|id| get(&e, id)).collect();
    let left = shapes.iter().map(|s| s.x).fold(f64::INFINITY, f64::min);
    let right = shapes
        .iter()
        .map(|s| s.x + s.w)
        .fold(f64::NEG_INFINITY, f64::max);
    let top = shapes.iter().map(|s| s.y).fold(f64::INFINITY, f64::min);
    let bottom = shapes
        .iter()
        .map(|s| s.y + s.h)
        .fold(f64::NEG_INFINITY, f64::max);
    close((left + right) / 2.0, C.0);
    close((top + bottom) / 2.0, C.1);
}

#[test]
fn a_deck_is_not_stacked_on_a_former_deck() {
    let mut e = with_assets(vec![]);
    deck(&mut e, 4);
    let before: Vec<(f64, f64)> = of_kind(&e, "card").iter().map(|i| pos(&e, i)).collect();
    deck(&mut e, 4);
    let after: Vec<(f64, f64)> = of_kind(&e, "card")[4..]
        .iter()
        .map(|i| pos(&e, i))
        .collect();
    assert_eq!(before, after);
}

#[test]
fn a_deck_is_one_undo_step_and_redo_brings_it_back() {
    let mut e = with_assets(vec![shape("C", "crewBar", None, (0.0, 0.0, 100.0, 44.0))]);
    // Ids are never reused, so the counter is left out: the shapes are what undo restores.
    let before = e.document().shapes.clone();
    deck(&mut e, 8);
    assert_eq!(e.undo_count(), 1);
    let placed = e.document().shapes.clone();
    undo(&mut e);
    assert_eq!(e.document().shapes, before);
    redo(&mut e);
    assert_eq!(e.document().shapes, placed);
}

#[test]
fn a_card_is_one_undo_step() {
    let mut e = with_assets(vec![]);
    for _ in 0..3 {
        card(&mut e, "a");
    }
    undo(&mut e);
    assert_eq!(of_kind(&e, "card").len(), 2);
    redo(&mut e);
    assert_eq!(of_kind(&e, "card").len(), 3);
}

#[test]
fn an_unknown_kind_or_a_kind_without_a_picture_places_nothing() {
    let mut e = with_assets(vec![]);
    for kind in ["nope", "crewBar", "postIt"] {
        place(&mut e, Some(kind), None, vec![item("a")]);
    }
    assert!(e.document().shapes.is_empty());
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_missing_asset_places_no_card() {
    let mut e = with_assets(vec![]);
    card(&mut e, "missing");
    deck(&mut e, 0);
    place(
        &mut e,
        Some("card"),
        Some(PlaceLayout::Grid),
        vec![item("missing")],
    );
    assert!(e.document().shapes.is_empty());
    assert_eq!(e.undo_count(), 0);
}

#[test]
fn a_card_goes_in_front_of_the_crews_and_in_front_of_the_post_it() {
    let mut e = with_assets(vec![
        shape("C", "crewBar", None, (0.0, 0.0, 300.0, 44.0)),
        shape("P", "postIt", None, (900.0, 0.0, 120.0, 120.0)),
    ]);
    card(&mut e, "a");
    // A new card goes on top of the free stack (stacking-order).
    assert_eq!(kinds(&e), ["crewBar", "postIt", "card"]);
}

#[test]
fn a_card_takes_the_container_under_its_center_as_its_parent() {
    let mut e = with_assets(vec![shape("T", "turf", None, (300.0, 200.0, 400.0, 200.0))]);
    card(&mut e, "a");
    let s = get(&e, &of_kind(&e, "card")[0]);
    assert_eq!(s.parent.as_ref().map(|p| p.0.as_str()), Some("T"));
}

#[test]
fn a_log_without_kind_and_layout_places_images_as_before() {
    let json = r#"{"type":"placeImages","width":1000,"height":600,"images":[{"asset":"a","w":100,"h":50}],"t":0}"#;
    let input: Input = serde_json::from_str(json).unwrap();
    let mut e = with_assets(vec![]);
    e.handle(input);
    let ids = of_kind(&e, "image");
    assert_eq!(ids.len(), 1);
    let s = get(&e, &ids[0]);
    assert_eq!((s.w, s.h), (100.0, 50.0));
}

#[test]
fn a_log_with_a_kind_and_a_layout_replays() {
    let json = r#"{"type":"placeImages","width":1000,"height":600,"images":[{"asset":"a","w":740,"h":740}],"kind":"card","layout":"stack","t":0}"#;
    let input: Input = serde_json::from_str(json).unwrap();
    let mut e = with_assets(vec![]);
    e.handle(input.clone());
    e.handle(input);
    assert_eq!(of_kind(&e, "card").len(), 2);
}

// ------------------------------------------------------------ rotation (image-shadow-rotation)
//
// Spec `rotation`, "An image and a card turn like a note": a card gets every behavior of the
// rotation of a Post-it; its box keeps 200 to 214.

/// A default card (200 by 214) centred on (500, 300), turned by `angle` when one is given, with
/// asset `a`, over the shapes given.
fn turned_card(angle: Option<f64>, others: Vec<Shape>) -> Editor {
    let (w, h) = (200.0, 214.0);
    let o = board_core::rotation::origin_about(
        board_core::Pt { x: 500.0, y: 300.0 },
        w,
        h,
        angle.unwrap_or(0.0),
    );
    let mut card = shape("K", "card", None, (o.x, o.y, w, h));
    card.asset = Some("a".to_owned());
    card.angle = angle;
    let mut shapes = others;
    shapes.push(card);
    let mut e = with_assets(shapes);
    guides_off(&mut e);
    e
}

fn select_card(e: &mut Editor) {
    let (x, y) = e.to_screen(500.0, 300.0);
    click(e, x, y);
    assert_eq!(sel(e), ["K"]);
}

#[test]
fn shift_snaps_the_angle_of_a_card() {
    let mut e = turned_card(None, vec![]);
    select_card(&mut e);
    turn_by(&mut e, 37.0, shift(), false);
    assert_eq!(get(&e, "K").angle, Some(30.0));
}

#[test]
fn turning_a_card_is_one_undo_step() {
    let mut e = turned_card(None, vec![]);
    select_card(&mut e);
    let before = get(&e, "K").clone();
    let steps = e.undo_count();
    turn_by(&mut e, 45.0, shift(), false);
    let after = get(&e, "K").clone();
    assert_eq!(after.angle, Some(45.0));
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(get(&e, "K"), &before);
    redo(&mut e);
    assert_eq!(get(&e, "K"), &after);
}

#[test]
fn a_turned_card_dropped_on_a_turf_belongs_to_it() {
    let turf = shape("T", "turfTeamOfTeams", None, (800.0, 100.0, 400.0, 400.0));
    let mut e = turned_card(Some(30.0), vec![turf]);
    // Drag the card by its centre so that its centre lies on the Turf.
    let (x, y) = e.to_screen(500.0, 300.0);
    drag(&mut e, (x, y), (x + 500.0, y));
    let s = get(&e, "K");
    assert_eq!(s.parent.as_ref().map(|p| p.0.as_str()), Some("T"));
    assert_eq!(s.angle, Some(30.0));
}

#[test]
fn a_resize_of_a_turned_card_keeps_200_to_214() {
    let mut e = turned_card(Some(30.0), vec![]);
    select_card(&mut e);
    let s = get(&e, "K").clone();
    let t = 30f64.to_radians();
    let (sin, cos) = (t.sin(), t.cos());
    // The bottom right corner in the world, dragged along the diagonal of the card in its frame.
    let corner = (s.x + s.w * cos - s.h * sin, s.y + s.w * sin + s.h * cos);
    let (lx, ly) = (100.0, 107.0);
    let (dx, dy) = (lx * cos - ly * sin, lx * sin + ly * cos);
    let (x, y) = e.to_screen(corner.0, corner.1);
    drag(&mut e, (x, y), (x + dx, y + dy));
    let r = get(&e, "K");
    assert!(r.w > 200.0, "the card grew: {} by {}", r.w, r.h);
    close(r.w / r.h, 200.0 / 214.0);
    close(r.x, s.x);
    close(r.y, s.y);
    assert_eq!(r.angle, Some(30.0));
}

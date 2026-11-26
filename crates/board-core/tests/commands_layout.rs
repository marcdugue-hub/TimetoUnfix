//! `createMany` (change `agent-commands-board`, spec `agent-commands`, "Create many lays several
//! elements out in one command").

mod common;

use board_core::Shape;
use board_core::commands::ErrorCode;
use common::commands::apply;
use common::*;

fn frame(id: &str, name: &str, b: (f64, f64, f64, f64)) -> Shape {
    let mut s = shape(id, "frame", None, b);
    s.name = Some(name.to_owned());
    s
}

/// `n` items of `kind`, as JSON.
fn items(kind: &str, n: usize) -> String {
    vec![format!(r#"{{"kind":"{kind}"}}"#); n].join(",")
}

/// Create many lays several elements out in one command › Twelve Post-its in three columns inside a frame
#[test]
fn twelve_post_its_in_three_columns_inside_a_frame() {
    let mut e = editor(vec![frame("F", "Ideas", (0.0, 0.0, 1920.0, 1080.0))]);
    let o = apply(
        &mut e,
        &format!(
            r#"{{"op":"createMany","in":"Ideas","layout":{{"type":"grid","columns":3,"gap":20}},"items":[{}]}}"#,
            items("postIt", 12)
        ),
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 12);
    for (k, id) in o.created.iter().enumerate() {
        let s = get(&e, &id.0);
        assert_eq!(s.kind.as_str(), "postIt");
        let (col, row) = ((k % 3) as f64, (k / 3) as f64);
        assert_eq!(
            (s.x, s.y),
            (20.0 + 220.0 * col, 20.0 + 220.0 * row),
            "item {k}"
        );
        assert!(
            s.x + s.w <= 1920.0 && s.y + s.h <= 1080.0,
            "item {k} inside"
        );
    }
}

/// Create many lays several elements out in one command › Shapes laid out in a row next to an element
#[test]
fn shapes_laid_out_in_a_row_next_to_an_element() {
    let mut s = rect("R", 0.0, 0.0);
    s.text = Some("Start".to_owned());
    let mut e = editor(vec![s]);
    let o = apply(
        &mut e,
        r#"{"op":"createMany","nextTo":"Start","layout":{"type":"row"},"items":[{"kind":"shapeOval"},{"kind":"shapeDiamond"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(pos(&e, &o.created[0].0), (180.0, 0.0));
    assert_eq!(pos(&e, &o.created[1].0), (360.0, 0.0));
}

/// Create many lays several elements out in one command › A column is aligned on its left
#[test]
fn a_column_is_aligned_on_its_left() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"createMany","at":{"x":0,"y":0},"layout":{"type":"column","gap":10},"items":[{"kind":"postIt"},{"kind":"shapeRect"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    let kind = |i: usize| get(&e, &o.created[i].0).kind.as_str().to_owned();
    let post_it = (0..2).find(|&i| kind(i) == "postIt").expect("a Post-it");
    let rect = (0..2)
        .find(|&i| kind(i) == "shapeRect")
        .expect("a rectangle");
    assert_eq!(pos(&e, &o.created[post_it].0), (0.0, 0.0));
    assert_eq!(pos(&e, &o.created[rect].0), (0.0, 210.0));
}

/// Create many lays several elements out in one command › A grid without columns is as square as it can be
#[test]
fn a_grid_without_columns_is_as_square_as_it_can_be() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        &format!(
            r#"{{"op":"createMany","at":{{"x":0,"y":0}},"items":[{}]}}"#,
            items("postIt", 5)
        ),
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 5);
    assert_eq!(pos(&e, &o.created[2].0), (440.0, 0.0), "three columns");
    assert_eq!(pos(&e, &o.created[3].0), (0.0, 220.0));
}

/// Create many lays several elements out in one command › A layout that does not fit its frame is refused
#[test]
fn a_layout_that_does_not_fit_its_frame_is_refused() {
    let mut e = editor(vec![frame("F", "Ideas", (0.0, 0.0, 1920.0, 1080.0))]);
    let before = e.document().clone();
    let o = apply(
        &mut e,
        &format!(
            r#"{{"op":"createMany","in":"Ideas","layout":{{"type":"row","gap":20}},"items":[{}]}}"#,
            items("postIt", 12)
        ),
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotInside);
    assert_eq!(error.pointer, "/items/9");
    assert_eq!(e.document().next_id, before.next_id);
    assert_eq!(e.document(), &before, "no Post-it");
}

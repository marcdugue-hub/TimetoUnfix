//! Spec `connectors` and `document-file` (change `edit-orthogonal-connectors`): the manual route of
//! a right-angle connector in the editor, its geometry, its handles and its gestures, driven by
//! recorded inputs. Documents holding waypoints are built as JSON, the way a file holds them.

mod common;

use std::collections::BTreeMap;

use board_core::{Document, Editor};
use common::*;
use serde_json::{Value, json};

/// Rectangles A at (100, 100) and B at (400, 300), both 160 by 100.
fn rects() -> Vec<Value> {
    vec![
        json!({"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0}),
        json!({"id": "B", "kind": "shapeRect", "x": 400.0, "y": 300.0, "w": 160.0, "h": 100.0}),
    ]
}

/// A connector `c` of the route `route` from the right anchor of A to the left anchor of B, whose
/// `connector` field also holds `extra`.
fn joined(route: &str, extra: Value) -> Value {
    let mut connector = json!({
        "from": {"x": 260.0, "y": 150.0, "shape": "A", "anchor": "right"},
        "to": {"x": 400.0, "y": 350.0, "shape": "B", "anchor": "left"},
        "route": route,
        "points": []
    });
    if let (Some(c), Value::Object(more)) = (connector.as_object_mut(), extra) {
        c.extend(more);
    }
    json!({"id": "c", "kind": "connector", "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0,
           "connector": connector})
}

/// An editor that opened a document holding `shapes`, as a file opens.
fn opened(shapes: Vec<Value>) -> Editor {
    let doc: Document = serde_json::from_value(json!({
        "shapes": shapes,
        "settings": {"nonOverlap": false}
    }))
    .expect("the document reads");
    let mut e = Editor::new();
    e.open(doc, BTreeMap::new());
    e
}

/// A and B joined by the connector `c` of `route` holding `extra`.
fn ab(route: &str, extra: Value) -> Editor {
    let mut shapes = rects();
    shapes.push(joined(route, extra));
    opened(shapes)
}

/// The `connector` field of the shape `id` as the document writes it.
fn written(e: &Editor, id: &str) -> Value {
    serde_json::to_value(get(e, id)).expect("the shape writes")["connector"].clone()
}

/// The automatic right-angle route from A to B.
const AUTO_AB: [(f64, f64); 4] = [
    (260.0, 150.0),
    (330.0, 150.0),
    (330.0, 350.0),
    (400.0, 350.0),
];

mod the_edited_right_angle_route_of_a_connector_travels_in_the_file {
    use super::*;

    /// The edited right-angle route of a connector travels in the file › Waypoints on a curve
    /// connector are dropped.
    #[test]
    fn waypoints_on_a_curve_connector_are_dropped() {
        let e = ab(
            "curve",
            json!({"waypoints": [[330.0, 150.0], [330.0, 350.0]]}),
        );
        let c = written(&e, "c");
        assert_eq!(c["route"], "curve", "{c}");
        assert!(c.get("waypoints").is_none(), "{c}");
        assert!(!e.modified(), "the open marks nothing modified");
        assert_eq!(e.undo_count(), 0);
    }

    /// The edited right-angle route of a connector travels in the file › Waypoints that are not
    /// orthogonal are dropped on opening.
    #[test]
    fn waypoints_that_are_not_orthogonal_are_dropped_on_opening() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [360.0, 350.0]]}),
        );
        let c = written(&e, "c");
        assert!(c.get("waypoints").is_none(), "{c}");
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert!(!e.modified(), "the open marks nothing modified");
        assert_eq!(e.undo_count(), 0);
    }
}

mod path_editing_keeps_the_automatic_curve_and_the_other_routes {
    use super::*;

    /// Path editing keeps the automatic curve and the other routes › A right-angle connector saved
    /// without waypoints opens as the automatic route.
    #[test]
    fn a_right_angle_connector_saved_without_waypoints_opens_as_the_automatic_route() {
        let e = ab("elbow", json!({}));
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert!(!e.modified());
        assert_eq!(e.undo_count(), 0);
    }
}

/// The right-angle connector `c` with free ends at (300, 300) and (500, 300) holding the manual
/// route (300, 300), (300, 200), (500, 200), (500, 300), with the label "Yes".
fn free_u() -> Value {
    json!({"id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 0.0,
    "text": "::center:: Yes",
    "connector": {
        "from": {"x": 300.0, "y": 300.0},
        "to": {"x": 500.0, "y": 300.0},
        "route": "elbow",
        "points": [],
        "waypoints": [[300.0, 200.0], [500.0, 200.0]]
    }})
}

/// The route of `free_u`.
const FREE_U: [(f64, f64); 4] = [
    (300.0, 300.0),
    (300.0, 200.0),
    (500.0, 200.0),
    (500.0, 300.0),
];

mod an_edited_right_angle_route_is_the_line_of_the_connector_everywhere {
    use super::*;

    /// An edited right-angle route is the line of the connector everywhere › The box of an edited
    /// right-angle route holds the route.
    #[test]
    fn the_box_of_an_edited_right_angle_route_holds_the_route() {
        let e = opened(vec![free_u()]);
        assert_eq!(route_of(&e, "c"), FREE_U);
        let s = get(&e, "c");
        let b = (s.x, s.y, s.x + s.w, s.y + s.h);
        for (got, want) in [b.0, b.1, b.2, b.3]
            .into_iter()
            .zip([300.0, 200.0, 500.0, 300.0])
        {
            assert!((got - want).abs() < 1e-6, "box {b:?}");
        }
    }

    /// An edited right-angle route is the line of the connector everywhere › The label sits at its
    /// fraction of the edited right-angle route.
    #[test]
    fn the_label_sits_at_its_fraction_of_the_edited_right_angle_route() {
        let e = opened(vec![free_u()]);
        assert_eq!(route_of(&e, "c"), FREE_U);
        let c = connector_of(&e, "c");
        let centre = board_core::connectors::point_at(c.route, &c.points, c.label_at());
        assert!(
            (centre.x - 400.0).abs() <= 0.5 && (centre.y - 200.0).abs() <= 0.5,
            "{centre:?}"
        );
    }

    /// An edited right-angle route is the line of the connector everywhere › An edited right-angle
    /// route is hit along its length and not along its chord.
    #[test]
    fn an_edited_right_angle_route_is_hit_along_its_length_and_not_along_its_chord() {
        let mut e = opened(vec![free_u()]);
        click(&mut e, 400.0, 201.0);
        assert_eq!(sel(&e), ["c"], "the click on the route");
        click(&mut e, 900.0, 900.0);
        assert!(sel(&e).is_empty());
        click(&mut e, 400.0, 299.0);
        assert!(sel(&e).is_empty(), "the click on the chord");
    }
}

/// The path handles the delta of a no-op input lists, as JSON (`null` when none).
fn path_handles(e: &mut Editor) -> Value {
    let delta = e.handle(board_core::Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    });
    serde_json::to_value(&delta).expect("the delta writes")["pathHandles"].clone()
}

/// The points of the `part` (`knots` or `segments`) of path handles, rounded to a hundredth.
fn points_of(handles: &Value, part: &str) -> Vec<(f64, f64)> {
    let r = |v: &Value| (v.as_f64().unwrap_or(f64::NAN) * 100.0).round() / 100.0;
    handles[part]
        .as_array()
        .map(|list| list.iter().map(|h| (r(&h["x"]), r(&h["y"]))).collect())
        .unwrap_or_default()
}

/// A point of the middle segment of the route from A to B, away from its middle and its ends.
const ON_MIDDLE: (f64, f64) = (330.0, 200.0);

mod a_selected_right_angle_connector_shows_its_points_and_segment_handles {
    use super::*;

    /// A selected right-angle connector shows its points and segment handles › The label wins
    /// over the segment handle it covers: the handle of the middle segment is drawn outside the
    /// cut of the label (the field grown by 4) before and after the label slides, and a press on
    /// the label slides it without changing the route.
    #[test]
    fn the_label_wins_over_the_segment_handle_it_covers() {
        let mut shapes = rects();
        let mut c = joined("elbow", json!({}));
        c["text"] = json!("::center:: Yes");
        shapes.push(c);
        let mut e = opened(shapes);
        e.full_delta();
        let text = get(&e, "c").text.clone().expect("c carries a label");
        e.handle(board_core::Input::TextExtent {
            id: "c".to_owned(),
            text,
            width: 24.0,
            height: 18.2,
            t: 0.0,
        });
        let mut e = selected(e, (330.0, 180.0));
        // The handle of the middle segment lies on it and outside the cut around `centre`.
        let outside = |e: &mut Editor, centre: f64| {
            let h = path_handles(e);
            let middle = h["segments"]
                .as_array()
                .and_then(|l| l.iter().find(|g| g["index"] == 1).cloned())
                .unwrap_or(Value::Null);
            let (x, y) = (
                middle["x"].as_f64().unwrap_or(f64::NAN),
                middle["y"].as_f64().unwrap_or(f64::NAN),
            );
            assert!(
                (x - 330.0).abs() < 1e-6 && (150.0..=350.0).contains(&y),
                "{h}"
            );
            assert!((y - centre).abs() > 18.2 / 2.0 + 4.0, "in the cut: {h}");
        };
        outside(&mut e, 250.0);
        drag(&mut e, (330.0, 250.0), (330.0, 310.0));
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        let at = connector_of(&e, "c").label_at();
        assert!(
            (at - 230.0 / 340.0).abs() < 1e-6,
            "the label slid down: {at}"
        );
        outside(&mut e, 310.0);
    }

    /// A selected right-angle connector shows its points and segment handles › A press on the
    /// line away from the handles moves the selected right-angle connector.
    #[test]
    fn a_press_on_the_line_away_from_the_handles_moves_the_selected_right_angle_connector() {
        let mut e = opened(vec![json!({
            "id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 100.0,
            "connector": {"from": {"x": 300.0, "y": 300.0}, "to": {"x": 500.0, "y": 400.0},
                          "route": "elbow", "points": []}
        })]);
        e.handle(board_core::Input::SetSnap {
            enabled: false,
            t: 0.0,
        });
        assert_eq!(
            route_of(&e, "c"),
            [(300.0, 300.0), (500.0, 300.0), (500.0, 400.0)]
        );
        click(&mut e, 340.0, 300.0);
        assert_eq!(sel(&e), ["c"]);
        assert!(!path_handles(&mut e).is_null(), "it shows its handles");
        drag(&mut e, (340.0, 300.0), (440.0, 300.0));
        let c = connector_of(&e, "c");
        assert_eq!(
            (c.from.x, c.from.y, c.to.x, c.to.y),
            (400.0, 300.0, 600.0, 400.0)
        );
        assert_eq!(
            route_of(&e, "c"),
            [(400.0, 300.0), (600.0, 300.0), (600.0, 400.0)]
        );
        assert!(c.waypoints.is_none(), "no manual route");
    }

    /// A selected right-angle connector shows its points and segment handles › An automatic
    /// right-angle route shows its elbows and segment handles.
    #[test]
    fn an_automatic_right_angle_route_shows_its_elbows_and_segment_handles() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(h["id"], "c", "{h}");
        assert_eq!(points_of(&h, "knots"), [(330.0, 150.0), (330.0, 350.0)]);
        assert_eq!(
            points_of(&h, "segments"),
            [(295.0, 150.0), (330.0, 250.0), (365.0, 350.0)]
        );
        let horizontal: Vec<bool> = h["segments"]
            .as_array()
            .map(|l| l.iter().map(|s| s["horizontal"] == true).collect())
            .unwrap_or_default();
        assert_eq!(horizontal, [true, false, true], "{h}");
        assert_eq!(points_of(&h, "controls"), []);
    }

    /// A selected right-angle connector shows its points and segment handles › An edited
    /// right-angle route shows its inserted points.
    #[test]
    fn an_edited_right_angle_route_shows_its_inserted_points() {
        let mut e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 250.0], [330.0, 350.0]]}),
        );
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        let h = path_handles(&mut e);
        assert_eq!(
            points_of(&h, "knots"),
            [(330.0, 150.0), (330.0, 250.0), (330.0, 350.0)],
            "{h}"
        );
        assert_eq!(
            points_of(&h, "segments"),
            [
                (295.0, 150.0),
                (330.0, 200.0),
                (330.0, 300.0),
                (365.0, 350.0)
            ]
        );
    }

    /// A selected right-angle connector shows its points and segment handles › A right-angle
    /// connector selected with another shape shows no path handle.
    #[test]
    fn a_right_angle_connector_selected_with_another_shape_shows_no_path_handle() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        assert_eq!(sel(&e), ["c"]);
        shift_click(&mut e, 180.0, 130.0);
        assert_eq!(sel(&e), ["c", "A"]);
        assert!(path_handles(&mut e).is_null());
    }

    /// A selected right-angle connector shows its points and segment handles › A locked
    /// right-angle connector shows no path handle.
    #[test]
    fn a_locked_right_angle_connector_shows_no_path_handle() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        e.handle(board_core::Input::SetLocked {
            locked: Some(true),
            t: 0.0,
        });
        assert!(get(&e, "c").locked);
        assert_eq!(sel(&e), ["c"]);
        assert!(path_handles(&mut e).is_null());
    }
}

/// The editor `e` with the magnet on and the connector `c` selected by a click at `at`.
fn selected(mut e: Editor, at: (f64, f64)) -> Editor {
    e.handle(board_core::Input::SetSnap {
        enabled: true,
        t: 0.0,
    });
    click(&mut e, at.0, at.1);
    assert_eq!(sel(&e), ["c"]);
    e
}

/// Press at `from`, move to `to` in 20 steps, no release.
fn drag_without_release(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    down(e, from.0, from.1);
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        mv(
            e,
            from.0 + (to.0 - from.0) * t,
            from.1 + (to.1 - from.1) * t,
        );
    }
}

/// The attachments of the connector `c`, as `shape:anchor` words.
fn attachments(e: &Editor) -> (Option<String>, Option<String>) {
    let c = connector_of(e, "c");
    let word = |end: &board_core::End| {
        end.attachment()
            .map(|(id, anchor)| format!("{}:{anchor:?}", id.0))
    };
    (word(&c.from), word(&c.to))
}

mod dragging_a_segment_of_a_right_angle_connector_moves_it_perpendicular_to_itself {
    use super::*;

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › Dragging
    /// the middle segment moves it sideways.
    #[test]
    fn dragging_the_middle_segment_moves_it_sideways() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        drag(&mut e, (330.0, 250.0), (370.0, 280.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (370.0, 150.0),
                (370.0, 350.0),
                (400.0, 350.0)
            ]
        );
        assert_eq!(
            attachments(&e),
            (Some("A:Right".to_owned()), Some("B:Left".to_owned()))
        );
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › A segment
    /// that meets an attached end gets a stub and a corner.
    #[test]
    fn a_segment_that_meets_an_attached_end_gets_a_stub_and_a_corner() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        drag(&mut e, (365.0, 350.0), (365.0, 380.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 380.0),
                (380.0, 380.0),
                (380.0, 350.0),
                (400.0, 350.0)
            ]
        );
        assert_eq!(attachments(&e).1, Some("B:Left".to_owned()));
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › Dragging
    /// the one segment of an aligned connector makes a detour.
    #[test]
    fn dragging_the_one_segment_of_an_aligned_connector_makes_a_detour() {
        let mut shapes = vec![
            json!({"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0}),
            json!({"id": "B", "kind": "shapeRect", "x": 400.0, "y": 100.0, "w": 160.0, "h": 100.0}),
        ];
        let mut c = joined("elbow", json!({}));
        c["connector"]["to"] = json!({"x": 400.0, "y": 150.0, "shape": "B", "anchor": "left"});
        shapes.push(c);
        let mut e = selected(opened(shapes), (300.0, 150.0));
        assert_eq!(route_of(&e, "c"), [(260.0, 150.0), (400.0, 150.0)]);
        drag(&mut e, (330.0, 150.0), (330.0, 200.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (280.0, 150.0),
                (280.0, 200.0),
                (380.0, 200.0),
                (380.0, 150.0),
                (400.0, 150.0)
            ]
        );
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › A free end
    /// turns where it is.
    #[test]
    fn a_free_end_turns_where_it_is() {
        let e = opened(vec![json!({
            "id": "c", "kind": "connector", "x": 300.0, "y": 300.0, "w": 200.0, "h": 100.0,
            "connector": {"from": {"x": 300.0, "y": 300.0}, "to": {"x": 500.0, "y": 400.0},
                          "route": "elbow", "points": []}
        })]);
        let mut e = selected(e, (340.0, 300.0));
        drag(&mut e, (400.0, 300.0), (400.0, 350.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (300.0, 300.0),
                (300.0, 350.0),
                (500.0, 350.0),
                (500.0, 400.0)
            ]
        );
        let c = connector_of(&e, "c");
        assert_eq!((c.from.x, c.from.y), (300.0, 300.0));
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › The route
    /// follows a segment during the drag.
    #[test]
    fn the_route_follows_a_segment_during_the_drag() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        drag_without_release(&mut e, (330.0, 250.0), (370.0, 250.0));
        let route = route_of(&e, "c");
        assert!(route.contains(&(370.0, 150.0)), "{route:?}");
        assert!(route.contains(&(370.0, 350.0)), "{route:?}");
        up(&mut e, 370.0, 250.0);
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › Escape
    /// gives the route back during a segment drag (the segment first follows the pointer).
    #[test]
    fn escape_gives_the_route_back_during_a_segment_drag() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let steps = e.undo_count();
        drag_without_release(&mut e, (330.0, 250.0), (370.0, 250.0));
        assert!(
            route_of(&e, "c").contains(&(370.0, 150.0)),
            "during the drag"
        );
        key(&mut e, "Escape", mods());
        up(&mut e, 370.0, 250.0);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(e.undo_count(), steps);
    }

    /// Dragging a segment of a right-angle connector moves it perpendicular to itself › A press
    /// on a segment handle without moving changes nothing.
    #[test]
    fn a_press_on_a_segment_handle_without_moving_changes_nothing() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let steps = e.undo_count();
        click(&mut e, 330.0, 250.0);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(sel(&e), ["c"]);
        assert_eq!(e.undo_count(), steps);
    }
}

mod dragging_a_point_of_a_right_angle_connector_keeps_the_route_orthogonal {
    use super::*;

    /// Dragging a point of a right-angle connector keeps the route orthogonal › Dragging an elbow
    /// moves its two segments.
    #[test]
    fn dragging_an_elbow_moves_its_two_segments() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        drag(&mut e, (330.0, 350.0), (360.0, 380.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (360.0, 150.0),
                (360.0, 380.0),
                (380.0, 380.0),
                (380.0, 350.0),
                (400.0, 350.0)
            ]
        );
        assert_eq!(
            attachments(&e),
            (Some("A:Right".to_owned()), Some("B:Left".to_owned()))
        );
    }

    /// Dragging a point of a right-angle connector keeps the route orthogonal › Moving an inserted
    /// point makes an orthogonal detour.
    #[test]
    fn moving_an_inserted_point_makes_an_orthogonal_detour() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 250.0], [330.0, 350.0]]}),
        );
        let mut e = selected(e, (330.0, 180.0));
        drag(&mut e, (330.0, 250.0), (300.0, 280.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 280.0),
                (300.0, 280.0),
                (300.0, 350.0),
                (400.0, 350.0)
            ]
        );
        let h = path_handles(&mut e);
        assert!(points_of(&h, "knots").contains(&(300.0, 280.0)), "{h}");
    }

    /// Dragging a point of a right-angle connector keeps the route orthogonal › Escape gives the
    /// route back during a point drag (the point first follows the pointer).
    #[test]
    fn escape_gives_the_route_back_during_a_point_drag() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let steps = e.undo_count();
        drag_without_release(&mut e, (330.0, 350.0), (330.0, 380.0));
        assert!(
            route_of(&e, "c").contains(&(330.0, 380.0)),
            "during the drag"
        );
        key(&mut e, "Escape", mods());
        up(&mut e, 330.0, 380.0);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(e.undo_count(), steps);
    }
}

/// A click with Alt held, and Shift when `shift` is true.
fn alt_click(e: &mut Editor, x: f64, y: f64, shift: bool) {
    let m = board_core::Mods {
        alt: true,
        shift,
        ..board_core::Mods::default()
    };
    e.handle(board_core::Input::PointerDown {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
    e.handle(board_core::Input::PointerUp {
        x,
        y,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

mod an_alt_click_on_a_segment_of_a_right_angle_connector_inserts_a_point {
    use super::*;

    /// An Alt click on a segment of a right-angle connector inserts a point › An Alt click inserts
    /// a point without changing the route.
    #[test]
    fn an_alt_click_inserts_a_point_without_changing_the_route() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        alt_click(&mut e, 332.0, 220.0, false);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 220.0),
                (330.0, 350.0),
                (400.0, 350.0)
            ]
        );
        let h = path_handles(&mut e);
        assert!(points_of(&h, "knots").contains(&(330.0, 220.0)), "{h}");
        assert_eq!(sel(&e), ["c"]);
    }

    /// An Alt click on a segment of a right-angle connector inserts a point › An Alt click on a
    /// segment handle inserts a point.
    #[test]
    fn an_alt_click_on_a_segment_handle_inserts_a_point() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let h = path_handles(&mut e);
        assert!(points_of(&h, "segments").contains(&(330.0, 250.0)), "{h}");
        alt_click(&mut e, 330.0, 250.0, false);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 250.0),
                (330.0, 350.0),
                (400.0, 350.0)
            ]
        );
        let h = path_handles(&mut e);
        assert!(points_of(&h, "knots").contains(&(330.0, 250.0)), "{h}");
    }

    /// An Alt click on a segment of a right-angle connector inserts a point › An Alt click on an
    /// unselected right-angle connector only selects it.
    #[test]
    fn an_alt_click_on_an_unselected_right_angle_connector_only_selects_it() {
        let mut e = ab("elbow", json!({}));
        alt_click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1, false);
        assert_eq!(sel(&e), ["c"]);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(e.document().shapes.len(), 3);
    }

    /// An Alt click on a segment of a right-angle connector inserts a point › An Alt click on a
    /// right-angle connector selected with another shape inserts nothing.
    #[test]
    fn an_alt_click_on_a_right_angle_connector_selected_with_another_shape_inserts_nothing() {
        let mut e = ab("elbow", json!({}));
        click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1);
        shift_click(&mut e, 180.0, 130.0);
        assert_eq!(sel(&e), ["c", "A"]);
        alt_click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1, false);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(sel(&e), ["c"]);
    }
}

mod an_alt_shift_click_on_a_point_of_a_right_angle_connector_removes_it {
    use super::*;

    /// An Alt Shift click on a point of a right-angle connector removes it › Removing an inserted
    /// point gives the former route back.
    #[test]
    fn removing_an_inserted_point_gives_the_former_route_back() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 220.0], [330.0, 350.0]]}),
        );
        let mut e = selected(e, (330.0, 180.0));
        alt_click(&mut e, 330.0, 220.0, true);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
    }

    /// An Alt Shift click on a point of a right-angle connector removes it › Removing a moved point
    /// joins its neighbours orthogonally.
    #[test]
    fn removing_a_moved_point_joins_its_neighbours_orthogonally() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 280.0], [300.0, 280.0], [300.0, 350.0]]}),
        );
        let mut e = selected(e, (330.0, 180.0));
        alt_click(&mut e, 300.0, 280.0, true);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
    }

    /// An Alt Shift click on a point of a right-angle connector removes it › Removing a point keeps
    /// the points the user inserted.
    #[test]
    fn removing_a_point_keeps_the_points_the_user_inserted() {
        let e = ab(
            "elbow",
            json!({"waypoints": [[330.0, 150.0], [330.0, 200.0], [330.0, 300.0], [330.0, 350.0]]}),
        );
        let mut e = selected(e, (330.0, 180.0));
        alt_click(&mut e, 330.0, 200.0, true);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (330.0, 150.0),
                (330.0, 300.0),
                (330.0, 350.0),
                (400.0, 350.0)
            ]
        );
        let h = path_handles(&mut e);
        assert!(points_of(&h, "knots").contains(&(330.0, 300.0)), "{h}");
    }

    /// An Alt Shift click on a point of a right-angle connector removes it › Removing an elbow next
    /// to an attached end keeps its direction.
    #[test]
    fn removing_an_elbow_next_to_an_attached_end_keeps_its_direction() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        alt_click(&mut e, 330.0, 150.0, true);
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (280.0, 150.0),
                (280.0, 350.0),
                (400.0, 350.0)
            ]
        );
        assert_eq!(attachments(&e).0, Some("A:Right".to_owned()));
    }

    /// An Alt Shift click on a point of a right-angle connector removes it › An Alt Shift click on
    /// the line of a right-angle connector removes nothing.
    #[test]
    fn an_alt_shift_click_on_the_line_of_a_right_angle_connector_removes_nothing() {
        let mut e = selected(ab("elbow", json!({})), ON_MIDDLE);
        let steps = e.undo_count();
        alt_click(&mut e, ON_MIDDLE.0, ON_MIDDLE.1, true);
        assert_eq!(route_of(&e, "c"), AUTO_AB);
        assert_eq!(e.document().shapes.len(), 3);
        assert_eq!(e.undo_count(), steps);
    }
}

/// The magnet and the guides off, as the scenarios of the moves say.
fn free_moves(e: &mut Editor) {
    e.handle(board_core::Input::SetSnap {
        enabled: false,
        t: 0.0,
    });
    guides_off(e);
}

/// `route` moved by (`dx`, `dy`).
fn shifted(route: &[(f64, f64)], dx: f64, dy: f64) -> Vec<(f64, f64)> {
    route.iter().map(|p| (p.0 + dx, p.1 + dy)).collect()
}

/// The manual route of the scenarios of the attachments: (370, 150), (370, 350) between A and B.
fn edited_ab() -> Editor {
    ab(
        "elbow",
        json!({"waypoints": [[370.0, 150.0], [370.0, 350.0]]}),
    )
}

const EDITED_AB: [(f64, f64); 4] = [
    (260.0, 150.0),
    (370.0, 150.0),
    (370.0, 350.0),
    (400.0, 350.0),
];

mod an_edited_right_angle_route_keeps_its_attachments_as_its_shapes_move {
    use super::*;

    /// An edited right-angle route keeps its attachments as its shapes move › An attached shape
    /// carries its end and the point next to it.
    #[test]
    fn an_attached_shape_carries_its_end_and_the_point_next_to_it() {
        let mut e = edited_ab();
        free_moves(&mut e);
        assert_eq!(route_of(&e, "c"), EDITED_AB);
        let want = [
            (260.0, 150.0),
            (370.0, 150.0),
            (370.0, 450.0),
            (400.0, 450.0),
        ];
        drag_without_release(&mut e, (500.0, 380.0), (500.0, 480.0));
        assert_eq!(pos(&e, "B"), (400.0, 400.0));
        assert_eq!(route_of(&e, "c"), want, "during the drag");
        up(&mut e, 500.0, 480.0);
        assert_eq!(route_of(&e, "c"), want, "after the release");
        assert_eq!(attachments(&e).1, Some("B:Left".to_owned()));
    }

    /// An edited right-angle route keeps its attachments as its shapes move › A point inserted
    /// next to an attached end keeps the route at right angles when the shape moves.
    #[test]
    fn a_point_inserted_next_to_an_attached_end_keeps_the_route_at_right_angles_when_the_shape_moves()
     {
        let mut e = ab(
            "elbow",
            json!({"waypoints": [[300.0, 150.0], [330.0, 150.0], [330.0, 350.0]]}),
        );
        free_moves(&mut e);
        drag(&mut e, (180.0, 130.0), (180.0, 160.0));
        assert_eq!(pos(&e, "A"), (100.0, 130.0));
        let route = route_of(&e, "c");
        assert!(
            route
                .windows(2)
                .all(|w| w[0].0 == w[1].0 || w[0].1 == w[1].1),
            "every segment is horizontal or vertical: {route:?}"
        );
        assert_eq!(
            route,
            [
                (260.0, 180.0),
                (300.0, 180.0),
                (330.0, 180.0),
                (330.0, 350.0),
                (400.0, 350.0)
            ]
        );
        assert_eq!(attachments(&e).0, Some("A:Right".to_owned()));
    }

    /// An edited right-angle route keeps its attachments as its shapes move › An end moved to
    /// another anchor keeps leaving along its direction.
    #[test]
    fn an_end_moved_to_another_anchor_keeps_leaving_along_its_direction() {
        let mut e = selected(edited_ab(), (300.0, 150.0));
        drag(&mut e, (400.0, 350.0), (480.0, 300.0));
        assert_eq!(
            route_of(&e, "c"),
            [
                (260.0, 150.0),
                (370.0, 150.0),
                (370.0, 280.0),
                (480.0, 280.0),
                (480.0, 300.0)
            ]
        );
        assert_eq!(attachments(&e).1, Some("B:Top".to_owned()));
    }

    /// An edited right-angle route keeps its attachments as its shapes move › A moved edited
    /// right-angle route carries its points.
    #[test]
    fn a_moved_edited_right_angle_route_carries_its_points() {
        let mut e = opened(vec![free_u()]);
        free_moves(&mut e);
        click(&mut e, 300.0, 270.0);
        assert_eq!(sel(&e), ["c"]);
        key(&mut e, "ArrowRight", shift());
        assert_eq!(route_of(&e, "c"), shifted(&FREE_U, 10.0, 0.0));
        undo(&mut e);
        assert_eq!(route_of(&e, "c"), FREE_U);
    }

    /// An edited right-angle route keeps its attachments as its shapes move › The points of a
    /// right-angle route between members follow their Base.
    #[test]
    fn the_points_of_a_right_angle_route_between_members_follow_their_base() {
        let mut e = opened(vec![
            json!({"id": "B", "kind": "base", "x": 100.0, "y": 100.0, "w": 600.0, "h": 400.0}),
            json!({"id": "C1", "kind": "crewBar", "parent": "B",
                   "x": 200.0, "y": 250.0, "w": 100.0, "h": 44.0}),
            json!({"id": "C2", "kind": "crewBar", "parent": "B",
                   "x": 450.0, "y": 250.0, "w": 100.0, "h": 44.0}),
            json!({"id": "c", "kind": "connector", "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0,
            "connector": {
                "from": {"x": 300.0, "y": 272.0, "shape": "C1", "anchor": "right"},
                "to": {"x": 450.0, "y": 272.0, "shape": "C2", "anchor": "left"},
                "route": "elbow",
                "points": [],
                "waypoints": [[375.0, 272.0]]
            }}),
        ]);
        free_moves(&mut e);
        let before = route_of(&e, "c");
        assert_eq!(before, [(300.0, 272.0), (375.0, 272.0), (450.0, 272.0)]);
        drag(&mut e, (400.0, 450.0), (500.0, 450.0));
        assert_eq!(pos(&e, "B"), (200.0, 100.0));
        assert_eq!(route_of(&e, "c"), shifted(&before, 100.0, 0.0));
        undo(&mut e);
        assert_eq!(pos(&e, "B"), (100.0, 100.0));
        assert_eq!(route_of(&e, "c"), before);
    }
}

/// The ids the document holds now and not in `before`, in paint order.
fn added(e: &Editor, before: &[String]) -> Vec<String> {
    ids(e)
        .into_iter()
        .filter(|id| !before.contains(id))
        .collect()
}

/// The connector among `ids`.
fn connector_among(e: &Editor, ids: &[String]) -> String {
    ids.iter()
        .find(|id| get(e, id).connector.is_some())
        .cloned()
        .expect("a connector")
}

/// The shape an end of the connector `id` is attached to, for each end.
fn targets(e: &Editor, id: &str) -> (Option<String>, Option<String>) {
    let c = connector_of(e, id);
    let t = |end: &board_core::End| end.shape.as_ref().map(|s| s.0.clone());
    (t(&c.from), t(&c.to))
}

/// The route between A and B with the inserted point (330, 220).
const INSERTED_AB: [(f64, f64); 5] = [
    (260.0, 150.0),
    (330.0, 150.0),
    (330.0, 220.0),
    (330.0, 350.0),
    (400.0, 350.0),
];

/// A, B and the edited right-angle connector `c` holding the inserted point (330, 220).
fn inserted_ab() -> Editor {
    let e = ab(
        "elbow",
        json!({"waypoints": [[330.0, 150.0], [330.0, 220.0], [330.0, 350.0]]}),
    );
    assert_eq!(route_of(&e, "c"), INSERTED_AB);
    e
}

/// `inserted_ab` with all three selected, the magnet and guides off.
fn all_three_selected() -> Editor {
    let mut e = inserted_ab();
    free_moves(&mut e);
    key(&mut e, "a", accel());
    assert_eq!(sel(&e), ["A", "B", "c"]);
    e
}

mod a_copied_connector_keeps_its_edited_right_angle_route {
    use super::*;

    /// A copied connector keeps its edited right-angle route › A duplicate keeps the edited
    /// right-angle route.
    #[test]
    fn a_duplicate_keeps_the_edited_right_angle_route() {
        let mut e = opened(vec![free_u()]);
        click(&mut e, 300.0, 270.0);
        assert_eq!(sel(&e), ["c"]);
        let original = get(&e, "c").clone();
        let before = ids(&e);
        key(&mut e, "d", accel());
        let new = added(&e, &before);
        assert_eq!(new.len(), 1);
        assert_eq!(route_of(&e, &new[0]), shifted(&FREE_U, 24.0, 24.0));
        assert!(connector_of(&e, &new[0]).waypoints.is_some());
        assert_eq!(get(&e, "c"), &original);
    }

    /// A copied connector keeps its edited right-angle route › Copy and paste keep the edited
    /// right-angle route.
    #[test]
    fn copy_and_paste_keep_the_edited_right_angle_route() {
        let mut e = all_three_selected();
        let fragment = e.copy_fragment().expect("a copy");
        let text = serde_json::to_string(&fragment).expect("the copy writes");
        assert!(text.contains("\"waypoints\""), "{text}");
        let before = ids(&e);
        e.handle(board_core::Input::Paste {
            fragment,
            x: 1000.0,
            y: 1000.0,
            t: 0.0,
        });
        let new = added(&e, &before);
        assert_eq!(new.len(), 3);
        let k = connector_among(&e, &new);
        let (from, to) = targets(&e, &k);
        assert!(
            from.as_ref().is_some_and(|f| new.contains(f))
                && to.as_ref().is_some_and(|t| new.contains(t)),
            "{from:?} {to:?}"
        );
        let a = get(&e, from.as_deref().unwrap_or_default());
        let (dx, dy) = (a.x - 100.0, a.y - 100.0);
        assert!(dx != 0.0 || dy != 0.0, "the paste moved the copies");
        let w = connector_of(&e, &k).waypoints.expect("waypoints");
        assert!(w.contains(&[330.0 + dx, 220.0 + dy]), "{w:?}");
        assert_eq!(route_of(&e, &k), shifted(&INSERTED_AB, dx, dy));
    }

    /// A copied connector keeps its edited right-angle route › An Alt drag on another shape keeps
    /// the edited right-angle route.
    #[test]
    fn an_alt_drag_on_another_shape_keeps_the_edited_right_angle_route() {
        let mut e = all_three_selected();
        let original = get(&e, "c").clone();
        let before = ids(&e);
        let alt = board_core::Mods {
            alt: true,
            ..board_core::Mods::default()
        };
        e.handle(board_core::Input::PointerDown {
            x: 180.0,
            y: 130.0,
            button: 0,
            mods: alt,
            t: 0.0,
        });
        for i in 1..=20 {
            e.handle(board_core::Input::PointerMove {
                x: 180.0 + 10.0 * f64::from(i),
                y: 130.0,
                mods: alt,
                t: 0.0,
            });
        }
        e.handle(board_core::Input::PointerUp {
            x: 380.0,
            y: 130.0,
            button: 0,
            mods: alt,
            t: 0.0,
        });
        let new = added(&e, &before);
        assert_eq!(new.len(), 3);
        let k = connector_among(&e, &new);
        let (from, to) = targets(&e, &k);
        assert!(
            from.as_ref().is_some_and(|f| new.contains(f))
                && to.as_ref().is_some_and(|t| new.contains(t)),
            "{from:?} {to:?}"
        );
        assert_eq!(route_of(&e, &k), shifted(&INSERTED_AB, 200.0, 0.0));
        assert_eq!(get(&e, "c"), &original);
    }
}

mod an_edited_right_angle_route_travels_with_its_connector {
    use super::*;

    /// An edited right-angle route travels with its connector › A duplicated page keeps the edited
    /// right-angle route.
    #[test]
    fn a_duplicated_page_keeps_the_edited_right_angle_route() {
        let mut e = inserted_ab();
        let first = current(&e);
        duplicate_page(&mut e, &first, None);
        assert_ne!(current(&e), first, "the copy is the current page");
        let copy = ids(&e);
        assert_eq!(copy.len(), 3);
        assert!(
            copy.iter()
                .all(|id| !["A", "B", "c"].contains(&id.as_str()))
        );
        let k = connector_among(&e, &copy);
        let (from, to) = targets(&e, &k);
        assert_eq!(
            (from.as_deref(), to.as_deref()),
            (Some(copy[0].as_str()), Some(copy[1].as_str()))
        );
        assert_eq!(route_of(&e, &k), INSERTED_AB);
        assert!(connector_of(&e, &k).waypoints.is_some());
    }
}

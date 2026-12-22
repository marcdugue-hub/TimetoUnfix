//! Spec `connectors` (change `connector-style`): the requirements "The connector style bar applies
//! to every connector of the selection" and "Every connector style choice is one undo step", core
//! side (design D4): one command for every choice of the bar, applied to every selected connector
//! as one history entry, a value equal to the default removing the field.

mod common;

use board_core::{
    Anchor, ConnectorStyleChange, Document, Editor, Head, Input, Route, Settings, Shape,
};
use board_model::Dash;
use common::*;

/// A connector `id` with two free ends, from (100, y) to (300, y): a horizontal line.
fn line(id: &str, y: f64) -> Shape {
    elbow(id, at(100.0, y), at(300.0, y))
}

/// Sends one choice of the connector style bar.
fn style(e: &mut Editor, change: ConnectorStyleChange) {
    e.handle(Input::SetConnectorStyle {
        change,
        slot: None,
        t: 0.0,
    });
}

fn stroke(value: &str) -> ConnectorStyleChange {
    ConnectorStyleChange::Stroke(Some(value.to_owned()))
}

/// The connector style bar applies to every connector of the selection › A line color applies to
/// every selected connector.
#[test]
fn a_line_color_applies_to_every_selected_connector() {
    let mut e = editor_free(vec![line("a", 100.0), line("b", 200.0), line("c", 300.0)]);
    click(&mut e, 200.0, 100.0);
    shift_click(&mut e, 200.0, 200.0);
    shift_click(&mut e, 200.0, 300.0);
    assert_eq!(sel(&e), ["a", "b", "c"]);
    let steps = e.undo_count();
    style(&mut e, stroke("#bf3a39"));
    for id in ["a", "b", "c"] {
        assert_eq!(get(&e, id).stroke.as_deref(), Some("#bf3a39"), "{id}");
    }
    assert_eq!(sel(&e), ["a", "b", "c"], "the selection is kept");
    assert_eq!(e.undo_count(), steps + 1, "one step for the three");
}

/// The connector style bar applies to every connector of the selection: a connector and a shape
/// that is not a connector take nothing (the bar is not shown for them; the core refuses it too).
#[test]
fn a_mixed_selection_changes_nothing() {
    let mut e = editor_free(vec![line("a", 100.0), rect("R", 100.0, 400.0)]);
    click(&mut e, 200.0, 100.0);
    shift_click(&mut e, 180.0, 450.0);
    assert_eq!(sel(&e), ["a", "R"]);
    let steps = e.undo_count();
    style(&mut e, stroke("#bf3a39"));
    style(&mut e, ConnectorStyleChange::EndHead(Head::Circle));
    style(&mut e, ConnectorStyleChange::Route(Route::Curve));
    assert_eq!(get(&e, "a").stroke, None);
    assert_eq!(get(&e, "R").stroke, None);
    let c = connector_of(&e, "a");
    assert_eq!((c.end_head, c.route), (None, Route::Elbow));
    assert_eq!(e.undo_count(), steps);
}

/// The connector style bar applies to every connector of the selection: a choice that gives a
/// field the default of the connector removes the field (Black, solid, no start head, the open
/// arrow at the end).
#[test]
fn the_default_value_removes_the_field() {
    let plain = line("a", 100.0);
    let mut styled = plain.clone();
    styled.stroke = Some("#0470a5".to_owned());
    styled.dash = Some(Dash::Dashed);
    if let Some(c) = styled.connector.as_mut() {
        c.start_head = Some(Head::Circle);
        c.end_head = Some(Head::None);
    }
    let mut e = editor_free(vec![styled]);
    let settled = editor_free(vec![plain]);
    click(&mut e, 200.0, 100.0);
    style(&mut e, stroke("#000000"));
    assert_eq!(get(&e, "a").stroke, None, "Black is the default line color");
    style(&mut e, ConnectorStyleChange::Dash(Dash::Solid));
    assert_eq!(get(&e, "a").dash, None, "solid is the default dash");
    style(&mut e, ConnectorStyleChange::StartHead(Head::None));
    assert_eq!(connector_of(&e, "a").start_head, None, "none at the start");
    style(&mut e, ConnectorStyleChange::EndHead(Head::Arrow));
    assert_eq!(
        connector_of(&e, "a").end_head,
        None,
        "the open arrow at the end"
    );
    assert_eq!(*get(&e, "a"), *get(&settled, "a"));
}

/// Each end of a connector takes an arrowhead › None leaves the end bare: the bare end is written,
/// since it is not the default of the end.
#[test]
fn none_at_the_end_is_written() {
    let mut e = editor_free(vec![line("a", 100.0)]);
    click(&mut e, 200.0, 100.0);
    style(&mut e, ConnectorStyleChange::EndHead(Head::None));
    assert_eq!(connector_of(&e, "a").end_head, Some(Head::None));
    style(&mut e, ConnectorStyleChange::StartHead(Head::Triangle));
    assert_eq!(connector_of(&e, "a").start_head, Some(Head::Triangle));
    assert_eq!(
        connector_of(&e, "a").end_head,
        Some(Head::None),
        "the other end"
    );
}

/// The connector style bar applies to every connector of the selection › Choosing the head every
/// connector holds adds no step.
#[test]
fn choosing_the_head_every_connector_holds_adds_no_step() {
    let diamond = |id: &str, y: f64| {
        let mut s = line(id, y);
        if let Some(c) = s.connector.as_mut() {
            c.end_head = Some(Head::Diamond);
        }
        s
    };
    let mut e = editor_free(vec![diamond("a", 100.0), diamond("b", 200.0)]);
    click(&mut e, 200.0, 100.0);
    shift_click(&mut e, 200.0, 200.0);
    let steps = e.undo_count();
    style(&mut e, ConnectorStyleChange::EndHead(Head::Diamond));
    style(&mut e, ConnectorStyleChange::Route(Route::Elbow));
    style(&mut e, stroke("#000000"));
    assert_eq!(
        e.undo_count(),
        steps,
        "no step for the values every connector holds"
    );
}

/// The connector style bar applies to every connector of the selection › One undo gives every
/// connector its own style back.
#[test]
fn one_undo_gives_every_connector_its_own_style_back() {
    let mut red = line("a", 100.0);
    red.stroke = Some("#bf3a39".to_owned());
    let mut blue = line("b", 200.0);
    blue.stroke = Some("#0470a5".to_owned());
    let mut e = editor_free(vec![red, blue]);
    click(&mut e, 200.0, 100.0);
    shift_click(&mut e, 200.0, 200.0);
    let steps = e.undo_count();
    style(&mut e, stroke("#227901"));
    assert_eq!(e.undo_count(), steps + 1);
    undo(&mut e);
    assert_eq!(get(&e, "a").stroke.as_deref(), Some("#bf3a39"));
    assert_eq!(get(&e, "b").stroke.as_deref(), Some("#0470a5"));
    redo(&mut e);
    assert_eq!(get(&e, "a").stroke.as_deref(), Some("#227901"));
    assert_eq!(get(&e, "b").stroke.as_deref(), Some("#227901"));
}

/// The connector style bar applies to every connector of the selection › A selected group of
/// connectors takes the style.
#[test]
fn a_selected_group_of_connectors_takes_the_style() {
    let shapes = [line("a", 100.0), line("b", 200.0)]
        .into_iter()
        .map(|mut s| {
            s.group = Some(board_core::GroupId::new("g"));
            s
        })
        .collect();
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        groups: vec![board_core::Group {
            id: board_core::GroupId::new("g"),
            parent: None,
        }],
        settings: Settings {
            non_overlap: false,
            ..Settings::default()
        },
        ..Document::default()
    });
    click(&mut e, 200.0, 100.0);
    let mut s = sel(&e);
    s.sort();
    assert_eq!(s, ["a", "b"], "the click selects the group");
    style(&mut e, ConnectorStyleChange::Route(Route::Curve));
    assert_eq!(connector_of(&e, "a").route, Route::Curve);
    assert_eq!(connector_of(&e, "b").route, Route::Curve);
    let mut s = sel(&e);
    s.sort();
    assert_eq!(s, ["a", "b"], "the group is still selected");
}

/// Every connector style choice is one undo step › Choosing a path is one undo step: the route is
/// computed again in the same entry, its points and its box.
#[test]
fn choosing_a_path_routes_the_connector_again() {
    let mut e = editor_free(vec![
        rect("A", 100.0, 100.0),
        rect("B", 380.0, 260.0),
        elbow("k", on("A", Anchor::Right), on("B", Anchor::Left)),
    ]);
    let elbow_points = [
        (260.0, 150.0),
        (320.0, 150.0),
        (320.0, 310.0),
        (380.0, 310.0),
    ];
    let curve_points = [
        (260.0, 150.0),
        (360.0, 150.0),
        (280.0, 310.0),
        (380.0, 310.0),
    ];
    assert_eq!(route_of(&e, "k"), elbow_points);
    click(&mut e, 290.0, 150.0);
    assert_eq!(sel(&e), ["k"]);
    let steps = e.undo_count();
    style(&mut e, ConnectorStyleChange::Route(Route::Curve));
    assert_eq!(e.undo_count(), steps + 1);
    assert_eq!(connector_of(&e, "k").route, Route::Curve);
    assert_eq!(route_of(&e, "k"), curve_points);
    let c = connector_of(&e, "k");
    assert!(
        c.from.shape.is_some() && c.to.shape.is_some(),
        "still attached"
    );
    undo(&mut e);
    assert_eq!(connector_of(&e, "k").route, Route::Elbow);
    assert_eq!(route_of(&e, "k"), elbow_points);
    redo(&mut e);
    assert_eq!(connector_of(&e, "k").route, Route::Curve);
    assert_eq!(route_of(&e, "k"), curve_points);
    let s = get(&e, "k");
    assert!(s.x >= 260.0 && s.x + s.w <= 380.0, "the box of the curve");
}

/// The connector style bar applies to every connector of the selection: no choice while a gesture
/// runs (the bar is hidden then; the core refuses it too).
#[test]
fn nothing_happens_during_a_gesture() {
    let mut e = editor_free(vec![line("a", 100.0)]);
    guides_off(&mut e);
    click(&mut e, 200.0, 100.0);
    let steps = e.undo_count();
    down(&mut e, 200.0, 100.0);
    mv(&mut e, 220.0, 140.0);
    mv(&mut e, 240.0, 180.0);
    style(&mut e, stroke("#bf3a39"));
    style(&mut e, ConnectorStyleChange::Route(Route::Straight));
    assert_eq!(get(&e, "a").stroke, None);
    assert_eq!(connector_of(&e, "a").route, Route::Elbow);
    up(&mut e, 240.0, 180.0);
    assert_eq!(e.undo_count(), steps + 1, "the drag only");
    assert_eq!(get(&e, "a").stroke, None);
}

/// Rectangles A at (100, 100) and B at (380, 260) joined by the curve `k` from the right anchor of
/// A to the left anchor of B holding the manual path of the specs (the knot (320, 230)), with the
/// label "Yes" at `label_at` when given; opened as a file opens it, `k` selected.
fn edited_curve(label_at: Option<f64>) -> Editor {
    let mut connector = serde_json::json!({
        "from": {"x": 260.0, "y": 150.0, "shape": "A", "anchor": "right"},
        "to": {"x": 380.0, "y": 310.0, "shape": "B", "anchor": "left"},
        "route": "curve",
        "points": [],
        "path": {
            "start": [50.0, 0.0],
            "end": [-50.0, 0.0],
            "knots": [{"x": 320.0, "y": 230.0, "in": [-5.0, -40.0], "out": [5.0, 40.0]}]
        }
    });
    let mut k = serde_json::json!({"id": "k", "kind": "connector", "x": 0.0, "y": 0.0,
                                   "w": 0.0, "h": 0.0});
    if let Some(at) = label_at {
        connector["labelAt"] = serde_json::json!(at);
        k["text"] = serde_json::json!("::center:: Yes");
    }
    k["connector"] = connector;
    let doc: Document = serde_json::from_value(serde_json::json!({
        "shapes": [
            {"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0},
            {"id": "B", "kind": "shapeRect", "x": 380.0, "y": 260.0, "w": 160.0, "h": 100.0},
            k
        ],
        "settings": {"nonOverlap": false}
    }))
    .expect("the document reads");
    let mut e = Editor::new();
    e.open(doc, std::collections::BTreeMap::new());
    // A point of the first segment of the edited curve, away from its knot and its handles.
    click(&mut e, 289.77, 156.88);
    assert_eq!(sel(&e), ["k"]);
    e
}

/// The automatic curve from the right anchor of A to the left anchor of B.
const AUTOMATIC: [(f64, f64); 4] = [
    (260.0, 150.0),
    (360.0, 150.0),
    (280.0, 310.0),
    (380.0, 310.0),
];

mod choosing_a_path_drops_the_manual_path {
    use super::*;

    /// Choosing a path drops the manual path › Choosing straight drops the manual path.
    #[test]
    fn choosing_straight_drops_the_manual_path() {
        let mut e = edited_curve(None);
        assert_eq!(route_of(&e, "k").len(), 7);
        style(&mut e, ConnectorStyleChange::Route(Route::Straight));
        assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (380.0, 310.0)]);
        let written = serde_json::to_value(get(&e, "k")).expect("the shape writes");
        assert_eq!(written["connector"]["route"], "straight");
        assert!(
            written["connector"].get("path").is_none(),
            "{}",
            written["connector"]
        );
    }

    /// Choosing a path drops the manual path › Back to curve gives the automatic curve.
    #[test]
    fn back_to_curve_gives_the_automatic_curve() {
        let mut e = edited_curve(None);
        style(&mut e, ConnectorStyleChange::Route(Route::Straight));
        style(&mut e, ConnectorStyleChange::Route(Route::Curve));
        assert_eq!(route_of(&e, "k"), AUTOMATIC);
        assert!(connector_of(&e, "k").path.is_none());
    }

    /// Choosing a path drops the manual path › The label keeps its fraction when the path is
    /// dropped.
    #[test]
    fn the_label_keeps_its_fraction_when_the_path_is_dropped() {
        let mut e = edited_curve(Some(0.25));
        style(&mut e, ConnectorStyleChange::Route(Route::Straight));
        let c = connector_of(&e, "k");
        assert_eq!(c.label_at, Some(0.25));
        let centre = board_core::connectors::point_at(c.route, &c.points, c.label_at());
        assert!(
            (centre.x - 290.0).abs() <= 0.5 && (centre.y - 190.0).abs() <= 0.5,
            "{centre:?}"
        );
    }

    /// Choosing a path drops the manual path › Choosing curve for an edited curve changes nothing.
    #[test]
    fn choosing_curve_for_an_edited_curve_changes_nothing() {
        let mut e = edited_curve(None);
        let route = route_of(&e, "k");
        let path = connector_of(&e, "k").path;
        assert!(path.is_some());
        let steps = e.undo_count();
        style(&mut e, ConnectorStyleChange::Route(Route::Curve));
        assert_eq!(route_of(&e, "k"), route);
        assert_eq!(connector_of(&e, "k").path, path);
        assert_eq!(e.undo_count(), steps);
    }

    /// Choosing a path drops the manual path › Choosing straight drops the manual right-angle
    /// route.
    #[test]
    fn choosing_straight_drops_the_manual_right_angle_route() {
        let mut e = edited_elbow();
        assert_eq!(route_of(&e, "k"), EDITED_ELBOW);
        style(&mut e, ConnectorStyleChange::Route(Route::Straight));
        assert_eq!(route_of(&e, "k"), [(260.0, 150.0), (400.0, 350.0)]);
        let written = serde_json::to_value(get(&e, "k")).expect("the shape writes");
        assert_eq!(written["connector"]["route"], "straight");
        assert!(
            written["connector"].get("waypoints").is_none(),
            "{}",
            written["connector"]
        );
    }

    /// Choosing a path drops the manual path › Back to right angle gives the automatic right-angle
    /// route.
    #[test]
    fn back_to_right_angle_gives_the_automatic_right_angle_route() {
        let mut e = edited_elbow();
        style(&mut e, ConnectorStyleChange::Route(Route::Straight));
        style(&mut e, ConnectorStyleChange::Route(Route::Elbow));
        assert_eq!(route_of(&e, "k"), AUTOMATIC_ELBOW);
        assert!(connector_of(&e, "k").waypoints.is_none());
    }

    /// Choosing a path drops the manual path › Choosing right angle for an edited right-angle
    /// route changes nothing.
    #[test]
    fn choosing_right_angle_for_an_edited_right_angle_route_changes_nothing() {
        let mut e = edited_elbow();
        assert_eq!(route_of(&e, "k"), EDITED_ELBOW);
        let waypoints = connector_of(&e, "k").waypoints;
        assert!(waypoints.is_some());
        let steps = e.undo_count();
        style(&mut e, ConnectorStyleChange::Route(Route::Elbow));
        assert_eq!(route_of(&e, "k"), EDITED_ELBOW);
        assert_eq!(connector_of(&e, "k").waypoints, waypoints);
        assert_eq!(e.undo_count(), steps);
    }
}

/// Rectangles A at (100, 100) and B at (400, 300) joined by the right-angle connector `k` from the
/// right anchor of A to the left anchor of B holding the manual route (260, 150), (370, 150),
/// (370, 350), (400, 350) (change `edit-orthogonal-connectors`), drawn red and dashed with the
/// label "Yes" at the fraction 0.25; opened as a file opens it, `k` selected.
fn edited_elbow() -> Editor {
    let doc: Document = serde_json::from_value(serde_json::json!({
        "shapes": [
            {"id": "A", "kind": "shapeRect", "x": 100.0, "y": 100.0, "w": 160.0, "h": 100.0},
            {"id": "B", "kind": "shapeRect", "x": 400.0, "y": 300.0, "w": 160.0, "h": 100.0},
            {"id": "k", "kind": "connector", "x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0,
             "text": "::center:: Yes", "stroke": "#bf3a39", "dash": "dashed",
             "connector": {
                "from": {"x": 260.0, "y": 150.0, "shape": "A", "anchor": "right"},
                "to": {"x": 400.0, "y": 350.0, "shape": "B", "anchor": "left"},
                "route": "elbow",
                "points": [],
                "labelAt": 0.25,
                "waypoints": [[370.0, 150.0], [370.0, 350.0]]
             }}
        ],
        "settings": {"nonOverlap": false}
    }))
    .expect("the document reads");
    let mut e = Editor::new();
    e.open(doc, std::collections::BTreeMap::new());
    // A point of the middle segment, away from its handle and the label.
    click(&mut e, 370.0, 320.0);
    assert_eq!(sel(&e), ["k"]);
    e
}

/// The manual right-angle route of `edited_elbow`.
const EDITED_ELBOW: [(f64, f64); 4] = [
    (260.0, 150.0),
    (370.0, 150.0),
    (370.0, 350.0),
    (400.0, 350.0),
];

/// The automatic right-angle route from the right anchor of A to the left anchor of B at (400, 300).
const AUTOMATIC_ELBOW: [(f64, f64); 4] = [
    (260.0, 150.0),
    (330.0, 150.0),
    (330.0, 350.0),
    (400.0, 350.0),
];

mod reset_path_gives_the_automatic_curve_back {
    use super::*;

    /// Reset path gives the automatic curve back › Reset path gives the automatic right-angle
    /// route back.
    #[test]
    fn reset_path_gives_the_automatic_right_angle_route_back() {
        let mut e = edited_elbow();
        assert_eq!(route_of(&e, "k"), EDITED_ELBOW);
        let steps = e.undo_count();
        e.handle(Input::ResetPath { t: 0.0 });
        assert_eq!(route_of(&e, "k"), AUTOMATIC_ELBOW);
        let k = get(&e, "k");
        let c = connector_of(&e, "k");
        assert!(c.waypoints.is_none());
        assert_eq!(c.route, Route::Elbow);
        assert_eq!(c.label_at, Some(0.25));
        assert_eq!(k.stroke.as_deref(), Some("#bf3a39"));
        assert_eq!(k.dash, Some(Dash::Dashed));
        assert_eq!(sel(&e), ["k"]);
        assert_eq!(e.undo_count(), steps + 1);
    }
}

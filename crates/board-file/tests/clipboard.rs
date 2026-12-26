//! `clipboard`: the text a copy puts on the system clipboard. Black-box tests of `clipboard::write`
//! and `clipboard::read`. A clipboard is untrusted input: anything that is not a whole, valid copy
//! of this application is refused as a whole.

use board_file::clipboard;
use board_model::{
    Anchor, Avatar, Connector, End, Fragment, Group, GroupId, KindId, Route, Shape, ShapeId,
};
use serde_json::{Value, json};

fn shape(id: &str, kind: &str, parent: Option<&str>, x: f64, y: f64) -> Shape {
    Shape {
        id: ShapeId::new(id),
        kind: KindId::new(kind),
        parent: parent.map(ShapeId::new),
        x,
        y,
        w: 100.0,
        h: 50.0,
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

fn sample() -> Fragment {
    let mut member = shape("crewBar-1", "crewBar", Some("base-0"), 15.5, 25.25);
    member.angle = Some(0.1 + 0.2);
    member.text = Some("# Titre\n::center:: **gras** \u{1F600}".to_owned());
    let mut person = shape("avatar-2", "avatar", None, 300.0, 40.0);
    person.avatar = Some(Avatar {
        face: "alien".to_owned(),
        lead: true,
    });
    Fragment {
        shapes: vec![shape("base-0", "base", None, 10.0, 20.0), member, person],
        groups: Vec::new(),
    }
}

fn json_of(text: &str) -> Value {
    serde_json::from_str(text).expect("the clipboard text is JSON")
}

/// A well-formed text around a list of shapes, written by hand.
fn text_with(shapes: Value) -> String {
    json!({"ttufx": "clipboard", "version": 1, "shapes": shapes}).to_string()
}

fn raw_shape(id: &str, kind: &str) -> Value {
    json!({"id": id, "kind": kind, "x": 0.0, "y": 0.0, "w": 10.0, "h": 10.0})
}

#[test]
fn a_fragment_written_and_read_back_is_equal_bit_for_bit() {
    let fragment = sample();
    let back = clipboard::read(&clipboard::write(&fragment)).expect("a valid copy");
    assert_eq!(back, fragment);
    assert_eq!(
        back.shapes[1].angle.map(f64::to_bits),
        Some((0.1_f64 + 0.2).to_bits())
    );
    assert_eq!(back.shapes[1].x.to_bits(), 15.5_f64.to_bits());
    assert_eq!(back.shapes[1].parent, Some(ShapeId::new("base-0")));
    assert_eq!(back.shapes[2].avatar, fragment.shapes[2].avatar);
    assert_eq!(back.shapes[1].text, fragment.shapes[1].text);
}

#[test]
fn the_text_holds_the_mark_and_version_one() {
    let value = json_of(&clipboard::write(&sample()));
    assert_eq!(value["ttufx"], "clipboard");
    assert_eq!(value["version"], 1);
    assert_eq!(value["shapes"].as_array().map(Vec::len), Some(3));
}

#[test]
fn the_text_holds_no_document_id_and_no_setting() {
    let text = clipboard::write(&sample());
    let value = json_of(&text);
    let keys: Vec<&str> = value
        .as_object()
        .expect("an object")
        .keys()
        .map(String::as_str)
        .collect();
    assert_eq!(keys.len(), 3, "{keys:?}");
    for absent in ["settings", "nextId", "assets", "nonOverlap", "history"] {
        assert!(!text.contains(absent), "{text} holds {absent}");
    }
}

#[test]
fn the_same_fragment_gives_the_same_bytes_twice() {
    assert_eq!(clipboard::write(&sample()), clipboard::write(&sample()));
}

#[test]
fn an_empty_fragment_is_a_valid_copy() {
    let empty = Fragment {
        shapes: vec![],
        groups: Vec::new(),
    };
    assert_eq!(clipboard::read(&clipboard::write(&empty)), Some(empty));
}

#[test]
fn a_wrong_or_missing_mark_is_refused() {
    let wrong = json!({"ttufx": "document", "version": 1, "shapes": []}).to_string();
    let missing = json!({"version": 1, "shapes": []}).to_string();
    let other = json!({"app": "someone-else", "version": 1, "shapes": []}).to_string();
    for text in [wrong, missing, other] {
        assert_eq!(clipboard::read(&text), None, "{text}");
    }
}

#[test]
fn a_version_other_than_one_is_refused() {
    for version in [json!(0), json!(2), json!("1"), json!(null)] {
        let text = json!({"ttufx": "clipboard", "version": version, "shapes": []}).to_string();
        assert_eq!(clipboard::read(&text), None, "{text}");
    }
    let no_version = json!({"ttufx": "clipboard", "shapes": []}).to_string();
    assert_eq!(clipboard::read(&no_version), None);
}

#[test]
fn a_kind_with_no_definition_refuses_the_whole_text() {
    let text = text_with(json!([
        raw_shape("a", "base"),
        raw_shape("b", "noSuchKind")
    ]));
    assert_eq!(clipboard::read(&text), None);
}

#[test]
fn a_number_that_is_not_finite_refuses_the_whole_text() {
    let beyond = r#"{"ttufx":"clipboard","version":1,"shapes":[{"id":"a","kind":"base","x":1e999,"y":0,"w":10,"h":10}]}"#;
    let not_a_number = r#"{"ttufx":"clipboard","version":1,"shapes":[{"id":"a","kind":"base","x":NaN,"y":0,"w":10,"h":10}]}"#;
    let as_string = text_with(json!([
        {"id": "a", "kind": "base", "x": "12", "y": 0.0, "w": 10.0, "h": 10.0}
    ]));
    for text in [beyond, not_a_number, as_string.as_str()] {
        assert_eq!(clipboard::read(text), None, "{text}");
    }
}

#[test]
fn two_shapes_with_one_id_refuse_the_whole_text() {
    let text = text_with(json!([raw_shape("a", "base"), raw_shape("a", "crewBar")]));
    assert_eq!(clipboard::read(&text), None);
}

#[test]
fn more_than_ten_thousand_shapes_are_refused() {
    let many = |n: usize| {
        let shapes: Vec<Value> = (0..n)
            .map(|i| raw_shape(&format!("s{i}"), "crewBar"))
            .collect();
        text_with(Value::Array(shapes))
    };
    assert_eq!(
        clipboard::read(&many(10_000)).map(|f| f.shapes.len()),
        Some(10_000)
    );
    assert_eq!(clipboard::read(&many(10_001)), None);
}

#[test]
fn a_text_that_is_not_json_is_refused() {
    for text in [
        "hello",
        "",
        "{",
        "[1, 2]",
        "null",
        "{\"ttufx\":\"clipboard\"",
    ] {
        assert_eq!(clipboard::read(text), None, "{text:?}");
    }
}

#[test]
fn a_shape_with_a_missing_field_refuses_the_whole_text() {
    let text = text_with(json!([{"id": "a", "kind": "base", "x": 0.0}]));
    assert_eq!(clipboard::read(&text), None);
}

#[test]
fn a_parent_outside_the_fragment_is_dropped() {
    let mut member = raw_shape("m", "crewBar");
    member["parent"] = json!("base-elsewhere");
    let back = clipboard::read(&text_with(json!([member]))).expect("a valid copy");
    assert_eq!(back.shapes[0].parent, None);
}

#[test]
fn a_parent_inside_the_fragment_is_kept() {
    let mut member = raw_shape("m", "crewBar");
    member["parent"] = json!("b");
    let back =
        clipboard::read(&text_with(json!([raw_shape("b", "base"), member]))).expect("a valid copy");
    assert_eq!(back.shapes[1].parent, Some(ShapeId::new("b")));
}

// ------------------------------------------------------------ groups of a copy

fn grouped_fragment() -> Fragment {
    let mut a = shape("c0", "crewBar", None, 0.0, 0.0);
    let mut b = shape("c1", "crewBar", None, 120.0, 0.0);
    a.group = Some(GroupId::new("g0"));
    b.group = Some(GroupId::new("g0"));
    Fragment {
        shapes: vec![a, b],
        groups: vec![Group {
            id: GroupId::new("g0"),
            parent: None,
        }],
    }
}

#[test]
fn a_copy_of_a_group_holds_its_group() {
    let fragment = grouped_fragment();
    let back = clipboard::read(&clipboard::write(&fragment)).expect("a valid copy");
    assert_eq!(back, fragment);
    let value = json_of(&clipboard::write(&fragment));
    assert_eq!(value["groups"][0]["id"], "g0");
    assert_eq!(value["shapes"][0]["group"], "g0");
}

#[test]
fn a_copy_of_a_plain_shape_writes_no_groups_field() {
    let text = clipboard::write(&sample());
    assert!(!text.contains("groups"), "{text}");
    assert!(!text.contains(r#""group""#), "{text}");
}

#[test]
fn a_shape_pointing_to_a_group_the_copy_does_not_hold_loses_it() {
    let text = json!({
        "ttufx": "clipboard",
        "version": 1,
        "shapes": [{"id": "c0", "kind": "crewBar", "x": 0.0, "y": 0.0, "w": 10.0, "h": 10.0, "group": "gone"}],
    })
    .to_string();
    let back = clipboard::read(&text).expect("a valid copy");
    assert_eq!(back.shapes[0].group, None);
}

#[test]
fn a_malformed_group_refuses_the_whole_text() {
    let duplicate = json!({
        "ttufx": "clipboard",
        "version": 1,
        "shapes": [raw_shape("c0", "crewBar")],
        "groups": [{"id": "g0"}, {"id": "g0"}],
    })
    .to_string();
    let not_an_array = json!({
        "ttufx": "clipboard",
        "version": 1,
        "shapes": [raw_shape("c0", "crewBar")],
        "groups": "g0",
    })
    .to_string();
    let no_parent = json!({
        "ttufx": "clipboard",
        "version": 1,
        "shapes": [raw_shape("c0", "crewBar")],
        "groups": [{"parent": null}],
    })
    .to_string();
    for text in [duplicate, not_an_array, no_parent] {
        assert_eq!(clipboard::read(&text), None, "{text}");
    }
}

#[test]
fn a_copy_written_before_the_angle_reads_upright() {
    // An older build wrote `rotation: 0` in every shape: the field left the model, so a copy of
    // that build pastes upright without an error (`rotation`, design D10).
    let text = text_with(json!([{
        "id": "c0", "kind": "postIt", "x": 10.0, "y": 20.0, "w": 200.0, "h": 200.0,
        "rotation": 0.0
    }]));
    let back = clipboard::read(&text).expect("a valid copy");
    assert_eq!(back.shapes[0].angle, None);
    let written = clipboard::write(&back);
    assert!(!written.contains("rotation"), "{written}");
    assert!(!written.contains("angle"), "{written}");
}

#[test]
fn an_angle_travels_whole_and_a_non_finite_one_is_refused() {
    let mut note = shape("c0", "postIt", None, 10.0, 20.0);
    note.angle = Some(30.0);
    let fragment = Fragment {
        shapes: vec![note.clone()],
        groups: Vec::new(),
    };
    let back = clipboard::read(&clipboard::write(&fragment)).expect("a valid copy");
    assert_eq!(back.shapes[0].angle, Some(30.0));
    // A number that is not finite cannot be drawn: the whole text is refused, as for a box.
    // `serde_json` reads a number beyond the range of `f64` as an infinity, which the codec
    // refuses like a box that is not finite.
    let text = r#"{"ttufx":"clipboard","version":1,"shapes":[{"id":"c0","kind":"postIt","x":10.0,"y":20.0,"w":100.0,"h":50.0,"angle":1e400}]}"#;
    assert_eq!(clipboard::read(text), None);
}

#[test]
fn an_asset_named_by_a_shape_that_is_not_an_image_is_ignored() {
    let mut crew = shape("c0", "crewBar", None, 0.0, 0.0);
    crew.asset = Some("ab12".to_owned());
    let mut image = shape("c1", "image", None, 0.0, 0.0);
    image.asset = Some("cd34".to_owned());
    let text = clipboard::write(&Fragment {
        shapes: vec![crew, image],
        groups: vec![],
    });
    let read = clipboard::read(&text).expect("a fragment");
    assert_eq!(read.shapes[0].asset, None);
    assert_eq!(read.shapes[1].asset.as_deref(), Some("cd34"));
}

// ------------------------------------------------ the vertical alignment (text-vertical-align)

#[test]
fn the_copy_holds_the_vertical_alignment() {
    let mut turf = shape("turf-1", "turfTeamOfTeams", None, 10.0, 20.0);
    turf.vertical_align = Some(board_model::VerticalAlign::Bottom);
    let fragment = Fragment {
        shapes: vec![turf],
        groups: Vec::new(),
    };
    let text = clipboard::write(&fragment);
    assert_eq!(json_of(&text)["shapes"][0]["verticalAlign"], "bottom");
    let back = clipboard::read(&text).expect("a valid copy");
    assert_eq!(
        back.shapes[0].vertical_align,
        Some(board_model::VerticalAlign::Bottom)
    );
}

#[test]
fn a_shape_with_the_default_copies_as_the_default() {
    let text = clipboard::write(&sample());
    assert!(!text.contains("verticalAlign"), "{text}");
    let back = clipboard::read(&text).expect("a valid copy");
    assert!(back.shapes.iter().all(|s| s.vertical_align.is_none()));
}

/// Spec `clipboard`, "A copied connector keeps the attachments it can": an end names its shape by
/// the id local to the copy; an end that names a shape the copy does not hold is read as a free
/// end at its point, and the copy is not refused for it.
#[test]
fn a_copied_connector_names_its_ends_by_local_ids() {
    let end = |x: f64, y: f64, shape: Option<&str>| End {
        x,
        y,
        shape: shape.map(ShapeId::new),
        anchor: shape.map(|_| Anchor::Right),
    };
    let mut k = shape("c1", "connector", None, 260.0, 150.0);
    k.connector = Some(Connector {
        from: end(260.0, 150.0, Some("c0")),
        to: end(500.0, 400.0, Some("c9")),
        route: Route::Elbow,
        points: vec![[260.0, 150.0], [500.0, 150.0], [500.0, 400.0]],
        start_head: None,
        end_head: None,
        label_at: None,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    let fragment = Fragment {
        shapes: vec![shape("c0", "shapeRect", None, 100.0, 100.0), k],
        groups: Vec::new(),
    };
    let text = clipboard::write(&fragment);
    assert!(text.contains(r#""shape":"c0""#), "{text}");
    let back = clipboard::read(&text).expect("a valid copy");
    let c = back.shapes[1].connector.clone().expect("a connector");
    assert_eq!(c.from.shape, Some(ShapeId::new("c0")));
    assert_eq!(c.from.anchor, Some(Anchor::Right));
    assert_eq!((c.to.shape.clone(), c.to.anchor), (None, None));
    assert_eq!((c.to.x, c.to.y), (500.0, 400.0));
}

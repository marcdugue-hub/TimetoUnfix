//! The `create` command: where it puts what it makes, inside a container or at the top level, the
//! subtrees it builds and the texts it writes (change `agent-commands`, spec `agent-commands`).

mod common;

use board_core::commands::ErrorCode;
use common::commands::{apply, id};
use common::*;

/// The box of a shape: x, y, w, h.
fn bounds(e: &board_core::Editor, id: &str) -> (f64, f64, f64, f64) {
    let s = get(e, id);
    (s.x, s.y, s.w, s.h)
}

// ------------------------------------------------------------ Create places an element where the rules put it

/// Create places an element where the rules put it › A Base is created at the default size of its kind
#[test]
fn a_base_is_created_at_the_default_size_of_its_kind() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
    assert!(o.ok, "{o:?}");
    let base = id(&o, 0);
    assert_eq!(bounds(&e, &base), (0.0, 0.0, 416.0, 400.0));
    assert_eq!(get(&e, &base).parent, None);
}

/// Create places an element where the rules put it › A second Base stands to the right of the first
#[test]
fn a_second_base_stands_to_the_right_of_the_first() {
    let mut e = editor(vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"baseLooselyAligned","label":"Beta"}"#,
    );
    assert!(o.ok, "{o:?}");
    let beta = id(&o, 0);
    let (x, y, w, h) = bounds(&e, &beta);
    assert_eq!(
        (x, y),
        (456.0, 0.0),
        "40 units right of the first, same top"
    );
    assert_eq!((w, h), (416.0, 400.0));
    assert!(x > 416.0, "the two do not overlap");
}

/// Create places an element where the rules put it › A kind outside the vocabulary of this version is refused
#[test]
fn a_kind_outside_the_vocabulary_of_this_version_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(&mut e, r#"{"op":"create","kind":"turf"}"#);
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::UnsupportedKind);
    for accepted in [
        "base",
        "crewPlatform",
        "forumMarket",
        "avatar",
        "legend",
        "card",
        "postIt",
    ] {
        assert!(
            error.message.contains(accepted),
            "{accepted} in {}",
            error.message
        );
    }
    assert!(e.document().shapes.is_empty());
    assert_eq!(e.document().next_id, 0);
}

// ------------------------------------------------------------ Create accepts coordinates and a size

/// Create accepts coordinates and a size › A Base created with coordinates is where they say
#[test]
fn a_base_created_with_coordinates_is_where_they_say() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","at":{"x":1000,"y":200},"size":{"w":600,"h":580}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(bounds(&e, &id(&o, 0)), (1000.0, 200.0, 600.0, 580.0));
}

/// Create accepts coordinates and a size › A Base created onto another one is placed beside it
#[test]
fn a_base_created_onto_another_one_is_placed_beside_it() {
    let seed = || vec![shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))];
    // A click of the Base tool at the centre the coordinates give: the place the rule finds.
    let mut clicked = editor(seed());
    guides_off(&mut clicked);
    create(&mut clicked, "base", 100.0 + 208.0, 100.0 + 200.0);
    let by_click = clicked
        .document()
        .shapes
        .iter()
        .find(|s| s.id.0 != "A")
        .map(|s| (s.x, s.y, s.w, s.h))
        .expect("the clicked Base");
    let mut e = editor(seed());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","at":{"x":100,"y":100}}"#,
    );
    assert!(o.ok, "{o:?}");
    let placed = bounds(&e, &id(&o, 0));
    assert_eq!(placed, by_click, "the place a click at that centre gives");
    assert_ne!(
        (placed.0, placed.1),
        (100.0, 100.0),
        "moved beside the first"
    );
}

/// Create accepts coordinates and a size › A size under the minimum of the kind is refused
#[test]
fn a_size_under_the_minimum_of_the_kind_is_refused() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewBar","size":{"w":0,"h":44}}"#,
    );
    assert!(!o.ok);
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!(error.pointer, "/size/w");
    assert_eq!(error.min, Some(40.0));
    assert!(e.document().shapes.is_empty());
}

// ------------------------------------------------------------ Create puts an element inside a container

/// A shape with a plain text.
fn labelled(mut s: board_core::Shape, text: &str) -> board_core::Shape {
    s.text = Some(text.to_owned());
    s
}

/// True when the centre of the shape `id` lies inside the ellipse of the Base `base`.
fn centre_in_base(e: &board_core::Editor, id: &str, base: &str) -> bool {
    let (cx, cy) = center(e, id);
    let b = get(e, base);
    let (rx, ry) = (b.w / 2.0, b.h / 2.0);
    let (dx, dy) = ((cx - b.x - rx) / rx, (cy - b.y - ry) / ry);
    dx * dx + dy * dy <= 1.0
}

/// True when two boxes overlap.
fn overlap(a: (f64, f64, f64, f64), b: (f64, f64, f64, f64)) -> bool {
    a.0 < b.0 + b.2 && b.0 < a.0 + a.2 && a.1 < b.1 + b.3 && b.1 < a.1 + a.3
}

fn acme() -> board_core::Shape {
    labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme")
}

/// Create puts an element inside a container › A Crew created in a Base is its member
#[test]
fn a_crew_created_in_a_base_is_its_member() {
    let mut e = editor(vec![acme()]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewPlatform","label":"Payments","in":"Acme"}"#,
    );
    assert!(o.ok, "{o:?}");
    let crew = id(&o, 0);
    assert_eq!(
        get(&e, &crew).parent.as_ref().map(|p| p.0.as_str()),
        Some("A")
    );
    assert!(centre_in_base(&e, &crew, "A"));
}

/// Create puts an element inside a container › Two Crews created in a Base do not overlap
#[test]
fn two_crews_created_in_a_base_do_not_overlap() {
    let mut e = editor(vec![acme()]);
    let first = apply(&mut e, r#"{"op":"create","kind":"crewBar","in":"Acme"}"#);
    let second = apply(&mut e, r#"{"op":"create","kind":"crewBar","in":"Acme"}"#);
    assert!(first.ok && second.ok, "{first:?} {second:?}");
    let (a, b) = (id(&first, 0), id(&second, 0));
    for crew in [&a, &b] {
        assert_eq!(
            get(&e, crew).parent.as_ref().map(|p| p.0.as_str()),
            Some("A")
        );
    }
    assert!(
        !overlap(bounds(&e, &a), bounds(&e, &b)),
        "{:?} {:?}",
        bounds(&e, &a),
        bounds(&e, &b)
    );
}

/// Create puts an element inside a container › An avatar created in a Crew is its member
#[test]
fn an_avatar_created_in_a_crew_is_its_member() {
    let mut e = editor(vec![
        acme(),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
    ]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"avatarLead","label":"Ana","in":"Acme/Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    let ana = id(&o, 0);
    assert_eq!(
        get(&e, &ana).parent.as_ref().map(|p| p.0.as_str()),
        Some("PA")
    );
    assert!(get(&e, &ana).avatar.as_ref().is_some_and(|a| a.lead));
}

/// Create puts an element inside a container › Coordinates inside a container are relative to it
#[test]
fn coordinates_inside_a_container_are_relative_to_it() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (500.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewBar","in":"Acme","at":{"x":0,"y":100}}"#,
    );
    assert!(o.ok, "{o:?}");
    let crew = id(&o, 0);
    assert_eq!(pos(&e, &crew), (500.0, 100.0));
    assert_eq!(
        get(&e, &crew).parent.as_ref().map(|p| p.0.as_str()),
        Some("A")
    );
}

/// Create puts an element inside a container › Coordinates outside the container are refused
#[test]
fn coordinates_outside_the_container_are_refused() {
    let mut e = editor(vec![acme()]);
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewBar","in":"Acme","at":{"x":2000,"y":2000}}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotInside);
    assert_eq!(error.pointer, "/at");
    assert_eq!(e.document(), &before);
}

/// Create puts an element inside a container › A Base created in a Base is a marker
#[test]
fn a_base_created_in_a_base_is_a_marker() {
    let mut e = editor(vec![acme()]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Mobile","in":"Acme"}"#,
    );
    assert!(o.ok, "{o:?}");
    let mobile = id(&o, 0);
    let (_, _, w, h) = bounds(&e, &mobile);
    assert_eq!((w, h), (64.0, 64.0));
    assert_eq!(
        get(&e, &mobile).parent.as_ref().map(|p| p.0.as_str()),
        Some("A")
    );
}

/// A failed command changes nothing and says why › A Crew in a Post-it is refused
#[test]
fn a_crew_in_a_post_it_is_refused() {
    let mut e = editor(vec![labelled(
        shape("P", "postIt", None, (0.0, 0.0, 200.0, 200.0)),
        "Ideas",
    )]);
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"create","kind":"crewBar","in":"Ideas"}"#);
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotAContainer);
    assert_eq!(error.pointer, "/in");
    assert!(
        error.message.contains("Post-it") || error.message.contains("postIt"),
        "{}",
        error.message
    );
    assert!(
        error.message.contains("contains nothing"),
        "{}",
        error.message
    );
    assert_eq!(e.document(), &before);
}

// ------------------------------------------------------------ Create builds a subtree in one command

/// Create builds a subtree in one command › A Crew is created with five members
#[test]
fn a_crew_is_created_with_five_members() {
    let mut e = editor(vec![acme()]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewPlatform","label":"Payments","in":"Acme","members":5}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 6, "{o:?}");
    let crew = id(&o, 0);
    assert_eq!(
        get(&e, &crew).kind.as_str(),
        "crewPlatform",
        "the Crew first"
    );
    let avatars: Vec<String> = o.created[1..].iter().map(|i| i.0.clone()).collect();
    for a in &avatars {
        assert_eq!(
            get(&e, a).parent.as_ref().map(|p| p.0.as_str()),
            Some(crew.as_str())
        );
        assert!(get(&e, a).avatar.is_some(), "{a} is an avatar");
    }
    for (i, a) in avatars.iter().enumerate() {
        for b in &avatars[i + 1..] {
            assert!(!overlap(bounds(&e, a), bounds(&e, b)), "{a} overlaps {b}");
        }
    }
}

/// Create builds a subtree in one command › Members are created with their names and their lead
#[test]
fn members_are_created_with_their_names_and_their_lead() {
    let mut e = editor(vec![acme()]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewBar","label":"Checkout","in":"Acme","members":[{"label":"Ana","lead":true},{"label":"Bo"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 3, "{o:?}");
    let crew = id(&o, 0);
    let people: Vec<(String, bool, String)> = o.created[1..]
        .iter()
        .map(|i| {
            let s = get(&e, &i.0);
            assert_eq!(s.parent.as_ref().map(|p| p.0.as_str()), Some(crew.as_str()));
            (
                common::commands::plain(&e, &i.0),
                s.avatar.as_ref().is_some_and(|a| a.lead),
                s.kind.0.clone(),
            )
        })
        .collect();
    assert!(
        people.iter().any(|(n, lead, _)| n == "Ana" && *lead),
        "{people:?}"
    );
    assert!(
        people.iter().any(|(n, lead, _)| n == "Bo" && !*lead),
        "{people:?}"
    );
}

/// Create builds a subtree in one command › A Base is created with two Crews
#[test]
fn a_base_is_created_with_two_crews() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout"},{"kind":"crewPlatform","label":"Payments"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 3);
    let base = id(&o, 0);
    assert_eq!(get(&e, &base).kind.as_str(), "base", "the Base first");
    for crew in &o.created[1..] {
        assert_eq!(get(&e, &crew.0).parent.as_ref(), Some(&o.created[0]));
    }
}

// ------------------------------------------------------------ The texts of a command accept Markdown

/// The texts of a command accept Markdown › A plain label is stored as typed
#[test]
fn a_plain_label_is_stored_as_typed() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme *Corp*"}"#,
    );
    assert!(o.ok, "{o:?}");
    let text = board_core::richtext::read(get(&e, &id(&o, 0)).text.as_deref().unwrap_or(""));
    assert_eq!(text.paragraphs.len(), 1);
    let runs = &text.paragraphs[0].runs;
    assert_eq!(runs.len(), 1, "{runs:?}");
    assert_eq!(runs[0].text, "Acme *Corp*");
    assert!(!runs[0].italic && !runs[0].bold, "no formatting");
}

/// The texts of a command accept Markdown › A Markdown text is formatted
#[test]
fn a_markdown_text_is_formatted() {
    let mut e = editor(vec![acme()]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"crewPlatform","in":"Acme","text":"**Payments**\nCards and wallets","format":"markdown"}"#,
    );
    assert!(o.ok, "{o:?}");
    let text = board_core::richtext::read(get(&e, &id(&o, 0)).text.as_deref().unwrap_or(""));
    assert_eq!(text.paragraphs.len(), 2, "{text:?}");
    let first = &text.paragraphs[0].runs;
    assert_eq!(
        first.iter().map(|r| r.text.as_str()).collect::<String>(),
        "Payments"
    );
    assert!(first.iter().all(|r| r.bold), "{first:?}");
    let second = &text.paragraphs[1].runs;
    assert_eq!(
        second.iter().map(|r| r.text.as_str()).collect::<String>(),
        "Cards and wallets"
    );
    assert!(second.iter().all(|r| !r.bold));
}

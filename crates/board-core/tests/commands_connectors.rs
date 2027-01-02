//! Connectors made by commands (change `agent-commands-board`, spec `agent-commands`, "A connector
//! joins two elements"). Connectors are outside the unFIX norm (V9 of `docs/business_needs/unfix/02-lire-le-schema.md`:
//! no arrows nor connectors between the elements, the relation is given by position and nesting):
//! they belong to the workshop vocabulary, and the Crews here are only things to join.

mod common;

use board_core::commands::ErrorCode;
use board_core::{Anchor, Editor, Route};
use common::commands::{apply, id, plain};
use common::*;

/// The Base "Acme" holding the Value Stream Crew "Checkout" above the Platform Crew "Payments",
/// both created by commands with no coordinates, "Checkout" holding the avatar "Ana". Returns the
/// editor and the ids of "Checkout" and "Payments".
fn crews() -> (Editor, String, String) {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Checkout","members":[{"label":"Ana"}]},{"kind":"crewPlatform","label":"Payments"}]}"#,
    );
    assert!(o.ok, "{o:?}");
    // `created` is in paint order, where the avatar lies above the Crews: find each by its kind.
    let of_kind = |kind: &str| {
        o.created
            .iter()
            .find(|c| get(&e, &c.0).kind.as_str() == kind)
            .map(|c| c.0.clone())
            .expect(kind)
    };
    let checkout = of_kind("crewBar");
    let payments = of_kind("crewPlatform");
    assert!(
        get(&e, &checkout).y < get(&e, &payments).y,
        "Checkout above"
    );
    (e, checkout, payments)
}

/// The connector a command created, the only one of the page.
fn the_connector(e: &Editor) -> String {
    let all: Vec<String> = e
        .document()
        .shapes
        .iter()
        .filter(|s| s.connector.is_some())
        .map(|s| s.id.0.clone())
        .collect();
    assert_eq!(all.len(), 1, "{all:?}");
    all[0].clone()
}

/// A connector joins two elements › A connector joins two Crews with a label
#[test]
fn a_connector_joins_two_crews_with_a_label() {
    let (mut e, checkout, payments) = crews();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","to":"Payments","label":"pays"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 1);
    let c = the_connector(&e);
    assert_eq!(c, id(&o, 0));
    let k = connector_of(&e, &c);
    assert_eq!(k.from.shape.as_ref().map(|s| s.0.clone()), Some(checkout));
    assert_eq!(k.from.anchor, Some(Anchor::Bottom));
    assert_eq!(k.to.shape.as_ref().map(|s| s.0.clone()), Some(payments));
    assert_eq!(k.to.anchor, Some(Anchor::Top));
    assert_eq!(plain(&e, &c), "pays");
    assert_eq!(k.route, Route::Elbow);
    assert_eq!(
        (k.start_head, k.end_head),
        (None, None),
        "the default heads"
    );
    assert!(!k.points.is_empty(), "the route is computed");
}

/// A connector joins two elements › A connector is created with its style
#[test]
fn a_connector_is_created_with_its_style() {
    let (mut e, _, _) = crews();
    e.handle(board_core::Input::SetDocumentColors {
        colors: vec![board_core::DocumentColor {
            slot: 1,
            hex: "#336699".to_owned(),
            name: None,
        }],
        t: 0.0,
    });
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","to":"Payments","route":"straight","endHead":"triangle","dash":"dashed","stroke":{"slot":1}}"#,
    );
    assert!(o.ok, "{o:?}");
    let c = the_connector(&e);
    let k = connector_of(&e, &c);
    assert_eq!(k.route, Route::Straight);
    assert_eq!(k.end_head, Some(board_model::Head::Triangle));
    let s = get(&e, &c);
    assert_eq!(s.dash, Some(board_model::Dash::Dashed));
    assert_eq!(s.stroke.as_deref(), Some("#336699"));
    assert_eq!(s.color_refs.and_then(|r| r.stroke), Some(1));
}

/// A connector joins two elements › A connector with a free end
#[test]
fn a_connector_with_a_free_end() {
    let (mut e, checkout, _) = crews();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","fromAnchor":"right","to":{"x":900,"y":40}}"#,
    );
    assert!(o.ok, "{o:?}");
    let k = connector_of(&e, &the_connector(&e));
    assert_eq!(k.from.shape.as_ref().map(|s| s.0.clone()), Some(checkout));
    assert_eq!(k.from.anchor, Some(Anchor::Right));
    assert_eq!(k.to.shape, None);
    assert_eq!(point_of(&k.to), (900.0, 40.0));
}

/// A connector joins two elements › A connector to an unknown element is refused
#[test]
fn a_connector_to_an_unknown_element_is_refused() {
    let (mut e, _, _) = crews();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","to":"Nowhere"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotFound);
    assert_eq!(error.pointer, "/to");
    assert_eq!(e.document(), &before, "no connector is created");
}

/// A connector joins two elements › A connector to an avatar is refused
#[test]
fn a_connector_to_an_avatar_is_refused() {
    let (mut e, _, _) = crews();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout","to":"Ana"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::NotConnectable);
    assert_eq!(error.pointer, "/to");
    assert_eq!(e.document(), &before);
}

/// A connector joins two elements › A connector without its ends is refused
#[test]
fn a_connector_without_its_ends_is_refused() {
    let (mut e, _, _) = crews();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"connector","from":"Checkout"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::InvalidValue);
    assert_eq!(error.pointer, "/to");
    assert_eq!(e.document(), &before);
}

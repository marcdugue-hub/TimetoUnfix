//! The unFIX vocabulary that `create` accepts (change `agent-commands`, spec `agent-commands`, "The
//! unFIX vocabulary can be created"). The meaning of the kinds is in `docs/business_needs/unfix/02-lire-le-schema.md`,
//! `docs/business_needs/unfix/03-crews.md`, `docs/business_needs/unfix/04-forums.md`, `docs/business_needs/unfix/05-base-turf-gouvernance.md` and
//! `docs/business_needs/unfix/07-annotations-du-schema.md`; the Base marker is B4 of `docs/business_needs/unfix/17-regles-implicites.md`.

mod common;

use board_core::commands::ErrorCode;
use board_core::{Editor, Shape};
use common::commands::{apply, id};
use common::*;

fn labelled(mut s: Shape, text: &str) -> Shape {
    s.text = Some(text.to_owned());
    s
}

/// The Base "Acme" holding the Platform Crew "Payments".
fn acme_with_payments() -> Editor {
    editor(vec![
        labelled(shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)), "Acme"),
        labelled(
            shape("PA", "crewPlatform", Some("A"), (20.0, 180.0, 376.0, 44.0)),
            "Payments",
        ),
    ])
}

fn parent(e: &Editor, id: &str) -> Option<String> {
    get(e, id).parent.as_ref().map(|p| p.0.clone())
}

/// The unFIX vocabulary can be created › Every Crew type can be created
///
/// The seven Crew types of `docs/business_needs/unfix/03-crews.md`.
#[test]
fn every_crew_type_can_be_created() {
    for kind in [
        "crewBar",
        "crewGovernance",
        "crewPlatform",
        "crewFacilitation",
        "crewExperience",
        "crewPartnership",
        "crewCapability",
    ] {
        let mut e = editor(vec![labelled(
            shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
            "Acme",
        )]);
        let o = apply(
            &mut e,
            &format!(r#"{{"op":"create","kind":"{kind}","in":"Acme"}}"#),
        );
        assert!(o.ok, "{kind}: {o:?}");
        let crew = get(&e, &id(&o, 0)).clone();
        assert_eq!(crew.kind.as_str(), kind);
        let def = board_core::definition(&crew.kind).expect("a definition");
        assert_eq!(
            (crew.w, crew.h),
            (def.default_size.w, def.default_size.h),
            "{kind}"
        );
    }
}

/// The unFIX vocabulary can be created › Every Forum type can be created
///
/// The ten Forum types of `docs/business_needs/unfix/04-forums.md`.
#[test]
fn every_forum_type_can_be_created() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    for kind in [
        "forumBusinessModel",
        "forumChannel",
        "forumCustomerJourney",
        "forumFunctional",
        "forumMarket",
        "forumOrganizational",
        "forumProduct",
        "forumRegional",
        "forumSeasonal",
        "forumTechnological",
    ] {
        let o = apply(
            &mut e,
            &format!(r#"{{"op":"create","kind":"{kind}","in":"Acme"}}"#),
        );
        assert!(o.ok, "{kind}: {o:?}");
        assert_eq!(get(&e, &id(&o, 0)).kind.as_str(), kind);
    }
}

/// The unFIX vocabulary can be created › A Turf type can be created in a Base
///
/// The four Turf types of `docs/business_needs/unfix/05-base-turf-gouvernance.md`.
#[test]
fn a_turf_type_can_be_created_in_a_base() {
    let mut e = editor(vec![labelled(
        shape("A", "base", None, (0.0, 0.0, 416.0, 400.0)),
        "Acme",
    )]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"turfProductArea","label":"Retail","in":"Acme"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(parent(&e, &id(&o, 0)).as_deref(), Some("A"));
}

/// The unFIX vocabulary can be created › An avatar takes a face
///
/// The image of an avatar is free (H1, `docs/business_needs/unfix/17-regles-implicites.md`).
#[test]
fn an_avatar_takes_a_face() {
    let mut e = acme_with_payments();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"avatar","label":"Ana","face":"cowboy-hat-face","in":"Acme/Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    let avatar = get(&e, &id(&o, 0)).avatar.clone().expect("avatar data");
    assert_eq!(avatar.face, "cowboy-hat-face");
    assert!(!avatar.lead, "a member");
}

/// The unFIX vocabulary can be created › A star is created in a Crew
///
/// A1 and A2, `docs/business_needs/unfix/02-lire-le-schema.md`.
#[test]
fn a_star_is_created_in_a_crew() {
    let mut e = acme_with_payments();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"starDisruption","in":"Acme/Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(parent(&e, &id(&o, 0)).as_deref(), Some("PA"));
}

/// The unFIX vocabulary can be created › A lifecycle badge takes its number
///
/// A3, `docs/business_needs/unfix/02-lire-le-schema.md`; the stages in `docs/business_needs/unfix/07-annotations-du-schema.md`.
#[test]
fn a_lifecycle_badge_takes_its_number() {
    let mut e = acme_with_payments();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"lifecycleBadge","number":4,"in":"Acme/Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(get(&e, &id(&o, 0)).number, Some(4));
}

/// The unFIX vocabulary can be created › A badge number of zero is refused
#[test]
fn a_badge_number_of_zero_is_refused() {
    let mut e = acme_with_payments();
    let before = e.document().clone();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"lifecycleBadge","number":0,"in":"Acme/Payments"}"#,
    );
    assert!(!o.ok, "{o:?}");
    let error = o.error.expect("an error");
    assert_eq!(error.code, ErrorCode::OutOfBounds);
    assert_eq!(error.pointer, "/number");
    assert_eq!(error.min, Some(1.0));
    assert_eq!(e.document(), &before);
}

/// The unFIX vocabulary can be created › A Teaming Option is created
///
/// The Teaming Options, `docs/business_needs/unfix/07-annotations-du-schema.md`.
#[test]
fn a_teaming_option_is_created() {
    let mut e = acme_with_payments();
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"teamLiquid","in":"Acme/Payments"}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(parent(&e, &id(&o, 0)).as_deref(), Some("PA"));
}

/// The unFIX vocabulary can be created › A Base marker is created at the top level
///
/// B4, `docs/business_needs/unfix/17-regles-implicites.md`.
#[test]
fn a_base_marker_is_created_at_the_top_level() {
    let mut e = editor(Vec::new());
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"base","label":"Mobile","marker":true}"#,
    );
    assert!(o.ok, "{o:?}");
    let marker = get(&e, &id(&o, 0));
    assert_eq!((marker.w, marker.h), (64.0, 64.0));
    assert_eq!(marker.parent, None);
}

/// The unFIX vocabulary can be created › The legend is created once
#[test]
fn the_legend_is_created_once() {
    let mut e = acme_with_payments();
    let first = apply(&mut e, r#"{"op":"create","kind":"legend"}"#);
    assert!(first.ok, "{first:?}");
    let legend = id(&first, 0);
    let before = e.document().clone();
    let second = apply(&mut e, r#"{"op":"create","kind":"legend"}"#);
    assert!(!second.ok, "{second:?}");
    let error = second.error.expect("an error");
    assert_eq!(error.code, ErrorCode::Unique);
    assert!(
        error.candidates.iter().any(|c| c.id == legend) || error.message.contains(&legend),
        "{error:?}"
    );
    assert_eq!(e.document(), &before);
}

/// The unFIX vocabulary can be created › A card without its picture is refused
#[test]
fn a_card_without_its_picture_is_refused() {
    let mut e = acme_with_payments();
    let before = e.document().clone();
    let o = apply(&mut e, r#"{"op":"create","kind":"card"}"#);
    assert!(!o.ok, "{o:?}");
    assert_eq!(o.error.map(|e| e.code), Some(ErrorCode::MissingPicture));
    assert_eq!(e.document(), &before);
}

/// The unFIX vocabulary can be created › A card without its picture is refused (its counterpart:
/// a card whose picture the session holds is created at the fitted size of its picture).
#[test]
fn a_card_with_its_picture_is_created() {
    let mut e = acme_with_payments();
    e.add_asset("abc", "image/png", vec![1, 2, 3]);
    let o = apply(
        &mut e,
        r#"{"op":"create","kind":"card","picture":{"asset":"abc","w":400,"h":400}}"#,
    );
    assert!(o.ok, "{o:?}");
    assert_eq!(o.created.len(), 1);
    let card = get(&e, &id(&o, 0));
    assert_eq!(card.kind.as_str(), "card");
    assert_eq!(card.asset.as_deref(), Some("abc"));
    assert_eq!((card.w, (card.h * 1000.0).round() / 1000.0), (200.0, 214.0));
}

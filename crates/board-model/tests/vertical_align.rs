//! Spec `shape-definitions`, requirement "A definition says whether the text of a kind offers a
//! vertical alignment" (change `text-vertical-align`, design D1).

use board_model::definitions::DEFINITIONS;
use board_model::{Family, VerticalAlign};

/// A definition says whether the text of a kind offers a vertical alignment › The label kinds opt
/// in with top.
#[test]
fn the_label_kinds_opt_in_with_top() {
    let mut counts = [0usize; 4];
    for d in DEFINITIONS {
        let slot = match d.family {
            Family::Base => 0,
            Family::Turf => 1,
            Family::Crew => 2,
            Family::Forum => 3,
            _ => continue,
        };
        counts[slot] += 1;
        let text = d
            .text
            .unwrap_or_else(|| panic!("{} carries a label", d.key));
        assert_eq!(text.vertical_align, Some(VerticalAlign::Top), "{}", d.key);
    }
    // The four Base types, the four Turf types and the old Turf kind, the seven Crews and the ten
    // Forums.
    assert_eq!(counts, [4, 5, 7, 10]);
}

/// A definition says whether the text of a kind offers a vertical alignment › The kinds whose
/// height follows their text do not opt in.
#[test]
fn the_kinds_whose_height_follows_their_text_do_not_opt_in() {
    for d in DEFINITIONS
        .iter()
        .filter(|d| d.key == "postIt" || d.key == "text" || d.avatar.is_some())
    {
        let text = d.text.unwrap_or_else(|| panic!("{} carries a text", d.key));
        assert_eq!(text.vertical_align, None, "{}", d.key);
    }
    // The name below the ring of a marker is the name of an avatar: no choice either.
    let base = DEFINITIONS.iter().find(|d| d.key == "base").unwrap();
    assert_eq!(base.marker.unwrap().text.vertical_align, None);
}

/// A definition says whether the text of a kind offers a vertical alignment › A kind that carries
/// no text offers none.
#[test]
fn a_kind_that_carries_no_text_offers_none() {
    let keys = [
        "starMaintenance",
        "starImprovement",
        "starExtension",
        "starDisruption",
        "image",
        "card",
        "legend",
    ];
    for key in keys {
        let d = DEFINITIONS
            .iter()
            .find(|d| d.key == key)
            .unwrap_or_else(|| panic!("{key} exists"));
        assert!(d.text.is_none_or(|t| t.vertical_align.is_none()), "{key}");
    }
    // The lifecycle badge and the teaming stamps: whatever their keys, no family outside the four
    // label families and no note offers the choice.
    for d in DEFINITIONS.iter().filter(|d| {
        !matches!(
            d.family,
            Family::Base | Family::Turf | Family::Crew | Family::Forum
        )
    }) {
        assert!(
            d.text.is_none_or(|t| t.vertical_align.is_none()),
            "{}",
            d.key
        );
    }
}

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
    // label families and no note offers the choice. The free shapes of `shapes-core` carry a label
    // that offers it (spec `shape-definitions` changed: "The free shapes opt in with middle").
    for d in DEFINITIONS.iter().filter(|d| {
        !matches!(
            d.family,
            Family::Base | Family::Turf | Family::Crew | Family::Forum | Family::Shape
        )
    }) {
        assert!(
            d.text.is_none_or(|t| t.vertical_align.is_none()),
            "{}",
            d.key
        );
    }
}

/// A definition says whether the text of a kind offers a vertical alignment › The free shapes opt
/// in with middle.
#[test]
fn the_free_shapes_opt_in_with_middle() {
    for key in ["shapeOval", "shapeRect", "shapeDiamond", "shapeTriangle"] {
        let d = DEFINITIONS
            .iter()
            .find(|d| d.key == key)
            .unwrap_or_else(|| panic!("{key} exists"));
        let text = d.text.unwrap_or_else(|| panic!("{key} carries a label"));
        assert_eq!(text.vertical_align, Some(VerticalAlign::Middle), "{key}");
    }
}

// ---------------------------------------------------------------- the field of a shape

mod field {
    use board_model::{Document, KindId, Shape, ShapeId, VerticalAlign};

    fn turf() -> Shape {
        Shape {
            id: ShapeId::new("a"),
            kind: KindId::new("turfTeamOfTeams"),
            parent: None,
            x: 0.0,
            y: 0.0,
            w: 10.0,
            h: 10.0,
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

    fn read(word: &str) -> Shape {
        serde_json::from_str(&format!(
            r#"{{"id":"a","kind":"turfTeamOfTeams","x":0,"y":0,"w":10,"h":10,"verticalAlign":{word}}}"#
        ))
        .unwrap()
    }

    /// The vertical alignment of a label travels in the file › A vertical alignment survives a
    /// save and an open (model level: written as `verticalAlign`, only when set).
    #[test]
    fn a_vertical_align_is_written_only_when_set() {
        let mut written = turf();
        written.vertical_align = Some(VerticalAlign::Bottom);
        let json = serde_json::to_string(&written).unwrap();
        assert!(json.contains(r#""verticalAlign":"bottom""#), "{json}");
        let json = serde_json::to_string(&turf()).unwrap();
        assert!(!json.contains("verticalAlign"), "{json}");
    }

    /// … › Every value is read back (word for word).
    #[test]
    fn every_value_reads_back_word_for_word() {
        for (word, value) in [
            ("top", VerticalAlign::Top),
            ("middle", VerticalAlign::Middle),
            ("bottom", VerticalAlign::Bottom),
        ] {
            let back = read(&format!("\"{word}\""));
            assert_eq!(back.vertical_align, Some(value), "{word}");
            let json = serde_json::to_string(&back).unwrap();
            assert!(
                json.contains(&format!(r#""verticalAlign":"{word}""#)),
                "{json}"
            );
        }
    }

    /// … › A value the page does not know is ignored.
    #[test]
    fn a_value_the_page_does_not_know_is_ignored_and_not_written_back() {
        for word in ["\"sideways\"", "7", "null", "{\"a\":1}", "\"TOP\""] {
            let back = read(word);
            assert_eq!(back.vertical_align, None, "{word}");
            let json = serde_json::to_string(&back).unwrap();
            assert!(!json.contains("verticalAlign"), "{word}: {json}");
        }
    }

    /// … › A document with no alignment is written as before.
    #[test]
    fn a_document_without_an_alignment_reads_and_writes_unchanged() {
        let text = r#"{"shapes":[{"id":"a","kind":"turf","parent":null,"x":0.0,"y":0.0,"w":10.0,"h":10.0}],"settings":{"nonOverlap":true,"memberNonOverlap":true,"scaleMembers":true,"shadows":true,"grid":false,"snap":false,"guides":true},"nextId":0,"assets":[]}"#;
        let doc: Document = serde_json::from_str(text).unwrap();
        assert_eq!(doc.shapes[0].vertical_align, None);
        assert_eq!(serde_json::to_string(&doc).unwrap(), text);
    }
}

//! Spec `document-file`, requirement "The text sizes of the document travel in the file" (change
//! `text-size-defaults`, design D2).

use board_model::{Settings, TextFamily, TextSizes};

const FAMILIES: [TextFamily; 11] = [
    TextFamily::AvatarName,
    TextFamily::MarkerName,
    TextFamily::BaseTitle,
    TextFamily::CrewTitle,
    TextFamily::ForumTitle,
    TextFamily::PostIt,
    TextFamily::FreeText,
    TextFamily::ShapeLabel,
    TextFamily::ConnectorLabel,
    TextFamily::FrameName,
    TextFamily::Legend,
];

fn read(text_sizes: &str) -> Settings {
    serde_json::from_str(&format!(
        r#"{{"nonOverlap":true,"grid":true,"textSizes":{text_sizes}}}"#
    ))
    .unwrap_or_else(|e| panic!("{text_sizes}: {e}"))
}

/// The text sizes of the document travel in the file › A document without text sizes writes no
/// member.
#[test]
fn a_document_without_text_sizes_writes_no_member() {
    let written = serde_json::to_string(&Settings::default()).unwrap();
    assert!(!written.contains("textSizes"), "{written}");
}

/// The text sizes of the document travel in the file › Only the families with a size are written:
/// the members come in the fixed order, whatever the order in which they were set.
#[test]
fn only_the_families_with_a_size_are_written() {
    let mut settings = Settings::default();
    settings.text_sizes.set(TextFamily::Legend, Some(10));
    settings.text_sizes.set(TextFamily::AvatarName, Some(12));
    let written = serde_json::to_string(&settings).unwrap();
    assert!(
        written.contains(r#""textSizes":{"avatarName":12,"legend":10}"#),
        "{written}"
    );
}

/// The text sizes of the document travel in the file › Text sizes out of the bounds are brought
/// back on open.
#[test]
fn text_sizes_out_of_the_bounds_are_brought_back_on_open() {
    let settings =
        read(r#"{"postIt":500,"crewTitle":2,"forumTitle":12.6,"legend":"big","unknown":20}"#);
    let sizes = settings.text_sizes;
    assert_eq!(sizes.post_it, Some(200));
    assert_eq!(sizes.crew_title, Some(6));
    assert_eq!(sizes.forum_title, Some(13));
    assert_eq!(sizes.legend, None);
    assert_eq!(sizes.avatar_name, None);
    // The other settings still read.
    assert!(settings.grid);
    // A `textSizes` that is not an object reads as no size.
    for value in ["3", r#""big""#, "[12]", "null"] {
        assert_eq!(read(value).text_sizes, TextSizes::default(), "{value}");
    }
}

/// The text sizes of the document travel in the file › An older file opens with empty text sizes.
#[test]
fn an_older_file_opens_with_empty_text_sizes() {
    let settings: Settings = serde_json::from_str(r#"{"nonOverlap":true}"#).unwrap();
    for family in FAMILIES {
        assert_eq!(settings.text_sizes.get(family), None, "{family:?}");
    }
}

/// The text sizes of the document travel in the file › The text sizes survive a save and an open:
/// each of the eleven families keeps its own size.
#[test]
fn each_family_holds_its_own_size() {
    let mut sizes = TextSizes::default();
    for (i, family) in FAMILIES.into_iter().enumerate() {
        sizes.set(family, Some(10 + i as u16));
    }
    for (i, family) in FAMILIES.into_iter().enumerate() {
        assert_eq!(sizes.get(family), Some(10 + i as u16), "{family:?}");
    }
    let settings = Settings {
        text_sizes: sizes,
        ..Settings::default()
    };
    let written = serde_json::to_string(&settings).unwrap();
    assert!(
        written.contains(
            r#""textSizes":{"avatarName":10,"markerName":11,"baseTitle":12,"crewTitle":13,"forumTitle":14,"postIt":15,"freeText":16,"shapeLabel":17,"connectorLabel":18,"frameName":19,"legend":20}"#
        ),
        "{written}"
    );
    let back: Settings = serde_json::from_str(&written).unwrap();
    assert_eq!(back.text_sizes, sizes);
    sizes.set(TextFamily::Legend, None);
    assert_eq!(sizes.get(TextFamily::Legend), None);
}

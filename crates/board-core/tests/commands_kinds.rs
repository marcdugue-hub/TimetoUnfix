//! `kinds` (change `agent-commands`, spec `agent-commands`, "Kinds lists the vocabulary of the
//! definitions table").

use board_core::Definitions;
use board_core::commands::kinds::kinds;

/// Kinds lists the vocabulary of the definitions table › Kinds lists every kind of the table
#[test]
fn kinds_lists_every_kind_of_the_table() {
    let table: Vec<&str> = Definitions::all().kinds.iter().map(|d| d.key).collect();
    let listed = kinds();
    let keys: Vec<&str> = listed.iter().map(|k| k.kind.as_str()).collect();
    assert_eq!(keys, table, "one entry per row, in the order of the table");
    for k in &listed {
        assert!(
            !k.names.en.is_empty() && !k.names.fr.is_empty(),
            "{} has its names",
            k.kind
        );
    }
}

/// Kinds lists the vocabulary of the definitions table › A Crew lists the containers it may be created in
#[test]
fn a_crew_lists_the_containers_it_may_be_created_in() {
    let listed = kinds();
    let crew = listed
        .iter()
        .find(|k| k.kind == "crewPlatform")
        .expect("crewPlatform");
    assert!(crew.creatable);
    assert_eq!((crew.default_size.w, crew.default_size.h), (452.0, 44.0));
    for parent in [
        "base",
        "baseLooselyAligned",
        "turfHouse",
        "crewBar",
        "forumMarket",
    ] {
        assert!(
            crew.parents.iter().any(|p| p == parent),
            "{parent} in {:?}",
            crew.parents
        );
    }
    assert!(
        !crew.parents.iter().any(|p| p == "postIt" || p == "turf"),
        "{:?}",
        crew.parents
    );
    let post_it = listed.iter().find(|k| k.kind == "postIt").expect("postIt");
    assert!(post_it.creatable);
    let turf = listed.iter().find(|k| k.kind == "turf").expect("turf");
    assert!(turf.legacy && !turf.creatable);
}

/// Kinds lists the vocabulary of the definitions table › Every kind that is not legacy is accepted
#[test]
fn every_kind_that_is_not_legacy_is_accepted() {
    let listed = kinds();
    for k in &listed {
        assert_eq!(k.creatable, !k.legacy, "{}", k.kind);
    }
    let connector = listed
        .iter()
        .find(|k| k.kind == "connector")
        .expect("connector");
    for member in ["from", "to", "route", "startHead", "endHead"] {
        assert!(
            connector.members.iter().any(|m| m == member),
            "{member} in {:?}",
            connector.members
        );
    }
}

/// Kinds lists the vocabulary of the definitions table › The palette of the Post-it is that of the interface
#[test]
fn the_palette_of_the_post_it_is_that_of_the_interface() {
    let listed = kinds();
    let post_it = listed.iter().find(|k| k.kind == "postIt").expect("postIt");
    let palette: Vec<(&str, Option<&str>)> = post_it
        .palette
        .iter()
        .map(|c| (c.name.as_str(), c.hex.as_deref()))
        .collect();
    assert_eq!(
        palette,
        vec![
            ("yellow", None),
            ("pink", Some("#ffd1dc")),
            ("green", Some("#c7e9b8")),
            ("blue", Some("#bfdcf5")),
            ("orange", Some("#ffd8a8")),
            ("grey", Some("#dcdcdc")),
        ]
    );
    let crew = listed
        .iter()
        .find(|k| k.kind == "crewPlatform")
        .expect("crewPlatform");
    assert!(crew.palette.is_empty(), "a Crew has no palette");
}

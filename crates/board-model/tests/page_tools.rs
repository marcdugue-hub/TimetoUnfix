//! Spec `pages`, requirements "Each page has a tool set of four families in two columns" and
//! "Page operations travel as patch operations" (change `page-tool-sets`, design D1 and D7): the
//! tool family of each definition, and the tool set as a patch operation.

use board_model::definitions::DEFINITIONS;
use board_model::{Family, ToolFamily};
use serde_json::{Value, json};

/// The name of the tool family of `family`, as it is written.
fn tool_family(family: Family) -> Value {
    serde_json::to_value(ToolFamily::of(family)).expect("a tool family is written")
}

mod each_page_has_a_tool_set_of_four_families_in_two_columns {
    use super::*;

    /// Each page has a tool set of four families in two columns › Every tile belongs to one family
    #[test]
    fn every_tile_belongs_to_one_family() {
        for def in DEFINITIONS {
            let expected = match def.family {
                Family::Base
                | Family::Turf
                | Family::Crew
                | Family::Forum
                | Family::Person
                | Family::Annotation
                | Family::Teaming => json!("unfix"),
                Family::Note => json!("common"),
                // The connector is drawn from the connection handles, a Diagram affordance.
                Family::Shape | Family::Connector => json!("diagram"),
                Family::Frame => json!("presentation"),
            };
            assert_eq!(tool_family(def.family), expected, "{}", def.key);
        }
        let of = |key: &str| {
            let def = DEFINITIONS.iter().find(|d| d.key == key).expect(key);
            tool_family(def.family)
        };
        assert_eq!(of("postIt"), json!("common"));
        assert_eq!(of("text"), json!("common"));
        assert_eq!(of("frame"), json!("presentation"));
        assert_eq!(of("crewCapability"), json!("unfix"));
    }
}

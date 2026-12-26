//! Spec `pages`, requirements "Each page has a tool set of four families in two columns" and
//! "Page operations travel as patch operations" (change `page-tool-sets`, design D1 and D7): the
//! tool family of each definition, and the tool set as a patch operation.

use board_model::definitions::DEFINITIONS;
use board_model::patch::{apply, replacing};
use board_model::{Document, Family, PATCH_VERSION, Patch, ToolFamily};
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

/// A folded document of the pages `page-0` and `page-1`, each holding one Post-it.
fn two_pages() -> Document {
    serde_json::from_value(json!({
        "shapes": [],
        "pages": [
            { "id": "page-0", "name": "Today",
              "shapes": [{ "id": "a", "kind": "postIt", "x": 0.0, "y": 0.0, "w": 120.0, "h": 120.0 }] },
            { "id": "page-1", "name": "Target",
              "shapes": [{ "id": "b", "kind": "postIt", "x": 0.0, "y": 0.0, "w": 120.0, "h": 120.0 }] },
        ],
    }))
    .expect("a document")
}

/// A patch holding the operations `ops`, read from JSON.
fn patch_of(ops: Value) -> Patch {
    serde_json::from_value(json!({ "v": PATCH_VERSION, "base": 0, "ops": ops }))
        .expect("a patch is read")
}

/// The written tool set of the page `index` of `doc`, or `Null` when it hides nothing.
fn hidden_tools(doc: &Document, index: usize) -> Value {
    serde_json::to_value(&doc.pages[index]).expect("a page is written")["hiddenTools"].clone()
}

mod page_operations_travel_as_patch_operations {
    use super::*;

    /// Page operations travel as patch operations › A change of the tool set is one operation
    /// naming the page
    #[test]
    fn a_change_of_the_tool_set_is_one_operation_naming_the_page() {
        let mut doc = two_pages();
        let before = doc.clone();
        apply(
            &mut doc,
            &patch_of(
                json!([{ "op": "pageTools", "id": "page-1", "hidden": { "participants": ["diagram"] } }]),
            ),
        );
        assert_eq!(
            hidden_tools(&doc, 1),
            json!({ "participants": ["diagram"] })
        );
        assert_eq!(hidden_tools(&doc, 0), Value::Null);
        assert_eq!(doc.pages[0], before.pages[0]);
        assert_eq!(doc.pages[1].shapes, before.pages[1].shapes);
        // A change of the tool set of a page the document does not hold changes nothing.
        let after = doc.clone();
        apply(
            &mut doc,
            &patch_of(
                json!([{ "op": "pageTools", "id": "page-9", "hidden": { "owner": ["unfix"] } }]),
            ),
        );
        assert_eq!(doc, after);
    }

    /// Page operations travel as patch operations › A version restore brings back the tool sets
    #[test]
    fn a_version_restore_brings_back_the_tool_sets() {
        let current = two_pages();
        let mut target_value = serde_json::to_value(two_pages()).unwrap();
        target_value["pages"][0]["hiddenTools"] = json!({ "owner": ["diagram"] });
        let target: Document = serde_json::from_value(target_value).unwrap();
        // And back: a page that hides something in the current document hides nothing after.
        let mut restored = current.clone();
        apply(&mut restored, &replacing(&current, &target, 0));
        assert_eq!(hidden_tools(&restored, 0), json!({ "owner": ["diagram"] }));
        assert_eq!(hidden_tools(&restored, 1), Value::Null);
        let mut back = target.clone();
        apply(&mut back, &replacing(&target, &current, 0));
        assert_eq!(hidden_tools(&back, 0), Value::Null);
    }
}

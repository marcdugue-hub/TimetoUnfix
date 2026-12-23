//! Change `page-tool-sets` (design D2 and D3), the core: the tool set of a page as one undo step
//! that belongs to its page, inherited by a created page and copied by a duplicate, carried by
//! patches; the column of the session, the offered families, the disarm of the armed tool and the
//! connection handles. Inputs written after these tests are built from JSON and results are read
//! through `serde_json::to_value`, so that the tests compile before their implementation.

mod common;

use board_core::{Delta, Editor, Input, PatchOp};
use board_model::{HiddenTools, PageId, ToolFamily};
use common::patches::*;
use common::*;
use serde_json::{Value, json};

/// Presses the switch of `family` in `column` of the Tools dialog of `page`: `shown` on or off.
fn set_tools(e: &mut Editor, page: &str, column: &str, family: &str, shown: bool) -> Delta {
    let input: Input = serde_json::from_value(json!({
        "type": "setPageTools", "page": page, "column": column, "family": family,
        "shown": shown, "t": 0.0
    }))
    .expect("a setPageTools input");
    e.handle(input)
}

/// The written tool set of the page `id` of the document, `Null` when it hides nothing.
fn hidden(e: &Editor, id: &str) -> Value {
    let page = e
        .document()
        .pages
        .iter()
        .find(|p| p.id.0 == id)
        .unwrap_or_else(|| panic!("no page {id}"));
    serde_json::to_value(page).expect("a page is written")["hiddenTools"].clone()
}

/// The tool set the delta lists for the page `id`, `Null` when it hides nothing.
fn listed(d: &Delta, id: &str) -> Value {
    let value = serde_json::to_value(d).expect("a delta is written");
    value["pages"]
        .as_array()
        .and_then(|pages| pages.iter().find(|p| p["id"] == id))
        .unwrap_or_else(|| panic!("no page {id} in the delta"))["hiddenTools"]
        .clone()
}

/// The two pages of `two_pages`, `page-0` holding `first` and `page-5` holding `second`.
fn two_pages_with(first: HiddenTools, second: HiddenTools) -> Editor {
    let mut other = page(
        "page-5",
        "Page 2",
        vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
    );
    other.hidden_tools = second;
    let mut e = paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![other],
        6,
    );
    let mut doc = e.document().clone();
    doc.pages[0].hidden_tools = first;
    e.seed(doc);
    e
}

fn hides(owner: &[ToolFamily], participants: &[ToolFamily]) -> HiddenTools {
    HiddenTools::new(owner.iter().copied(), participants.iter().copied())
}

/// The families the delta offers, as written.
fn tools(d: &Delta) -> Value {
    serde_json::to_value(d).expect("a delta is written")["tools"].clone()
}

/// A delta of a no-op input, to read the session state.
fn now(e: &mut Editor) -> Delta {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
}

/// An editor on one page holding `shapes`, its tool set hiding `owner` in the Owner column, the
/// rules and the guides off.
fn hiding(shapes: Vec<board_core::Shape>, owner: &[ToolFamily]) -> Editor {
    let mut e = editor_free(shapes);
    guides_off(&mut e);
    let mut doc = e.document().clone();
    doc.pages[0].hidden_tools = hides(owner, &[]);
    e.seed(doc);
    guides_off(&mut e);
    e
}

/// Sets the column of the session (`owner`, `participants`, or none for no family).
fn set_column(e: &mut Editor, column: Option<&str>) -> Delta {
    let input: Input = serde_json::from_value(json!({
        "type": "setToolColumn", "column": column, "t": 0.0
    }))
    .expect("a setToolColumn input");
    e.handle(input)
}

use ToolFamily::{Common, Diagram, Presentation, Unfix};

mod changing_the_tool_set_of_a_page_is_one_undo_step {
    use super::*;

    /// Changing the tool set of a page is one undo step › Undo and redo of a switch of the Tools
    /// dialog
    #[test]
    fn undo_and_redo_of_a_switch_of_the_tools_dialog() {
        let mut e = two_pages();
        let d = set_tools(&mut e, "page-0", "owner", "diagram", false);
        assert_eq!(hidden(&e, "page-0"), json!({ "owner": ["diagram"] }));
        assert_eq!(listed(&d, "page-0"), json!({ "owner": ["diagram"] }));
        assert_eq!(e.undo_count(), 1);
        let d = undo(&mut e);
        assert_eq!(hidden(&e, "page-0"), Value::Null);
        assert_eq!(listed(&d, "page-0"), Value::Null);
        let d = redo(&mut e);
        assert_eq!(hidden(&e, "page-0"), json!({ "owner": ["diagram"] }));
        assert_eq!(listed(&d, "page-0"), json!({ "owner": ["diagram"] }));
    }

    /// Changing the tool set of a page is one undo step › Two presses are two steps
    #[test]
    fn two_presses_are_two_steps() {
        let mut e = two_pages();
        set_tools(&mut e, "page-0", "owner", "diagram", false);
        set_tools(&mut e, "page-0", "owner", "unfix", false);
        assert_eq!(
            hidden(&e, "page-0"),
            json!({ "owner": ["unfix", "diagram"] })
        );
        assert_eq!(e.undo_count(), 2);
        undo(&mut e);
        assert_eq!(hidden(&e, "page-0"), json!({ "owner": ["diagram"] }));
    }

    /// Changing the tool set of a page is one undo step › Undo of a tool set of another page makes
    /// that page current
    #[test]
    fn undo_of_a_tool_set_of_another_page_makes_that_page_current() {
        let mut e = two_pages();
        set_tools(&mut e, "page-5", "owner", "diagram", false);
        assert_eq!(current(&e), "page-0");
        let d = undo(&mut e);
        assert_eq!(current(&e), "page-5");
        assert_eq!(d.page, "page-5");
        assert_eq!(hidden(&e, "page-5"), Value::Null);
        let d = redo(&mut e);
        assert_eq!(current(&e), "page-5");
        assert_eq!(listed(&d, "page-5"), json!({ "owner": ["diagram"] }));
        // A redo from the first page switches to the page of the step too.
        undo(&mut e);
        switch(&mut e, "page-0");
        redo(&mut e);
        assert_eq!(current(&e), "page-5");
        assert_eq!(e.document().page_invariants(), Ok(()));
    }

    /// Changing the tool set of a page is one undo step › Undo of a created page removes its
    /// inherited tool set
    #[test]
    fn undo_of_a_created_page_removes_its_inherited_tool_set() {
        let mut e = two_pages_with(hides(&[Diagram], &[]), HiddenTools::default());
        create_page(&mut e, None);
        let created = current(&e);
        let steps = e.undo_count();
        undo(&mut e);
        assert_eq!(page_list(&e), ["page-0", "page-5"]);
        assert_eq!(e.undo_count(), steps - 1);
        assert_eq!(hidden(&e, "page-0"), json!({ "owner": ["diagram"] }));
        redo(&mut e);
        assert_eq!(current(&e), created);
        assert_eq!(hidden(&e, &created), json!({ "owner": ["diagram"] }));
    }

    /// Changing the tool set of a page is one undo step › A change that changes nothing adds no
    /// step
    #[test]
    fn a_change_that_changes_nothing_adds_no_step() {
        let mut e = two_pages_with(HiddenTools::default(), hides(&[], &[Common]));
        e.mark_saved();
        rename_page(&mut e, "page-0", "Today");
        undo(&mut e);
        assert_eq!(e.redo_count(), 1);
        assert!(!e.modified());
        set_tools(&mut e, "page-0", "owner", "diagram", true);
        set_tools(&mut e, "page-5", "participants", "common", false);
        assert_eq!(e.undo_count(), 0);
        assert_eq!(e.redo_count(), 1, "the redo stack is kept");
        assert!(!e.modified());
        // An unknown page changes nothing either.
        set_tools(&mut e, "page-77", "owner", "diagram", false);
        assert_eq!(e.undo_count(), 0);
        // And a change records its step.
        set_tools(&mut e, "page-0", "owner", "diagram", false);
        assert_eq!(e.undo_count(), 1);
    }

    /// Changing the tool set of a page is one undo step › Undo skips a tool set another owner
    /// changed since
    #[test]
    fn undo_skips_a_tool_set_another_owner_changed_since() {
        let mut e = two_pages();
        seed(&mut e, "ab");
        set_tools(&mut e, "page-0", "owner", "diagram", false);
        remote(
            &mut e,
            vec![PatchOp::PageTools {
                id: PageId::new("page-0"),
                hidden: hides(&[Diagram], &[Common]),
            }],
            1,
        );
        let undone = undo(&mut e);
        assert!(undone.patch.is_none(), "{:?}", undone.patch);
        assert_eq!(
            hidden(&e, "page-0"),
            json!({ "owner": ["diagram"], "participants": ["common"] })
        );
        assert!(!e.can_undo());
    }
}

mod each_page_has_a_tool_set_of_four_families_in_two_columns {
    use super::*;

    /// Each page has a tool set of four families in two columns › A created page takes the tool
    /// set of the current page
    #[test]
    fn a_created_page_takes_the_tool_set_of_the_current_page() {
        let mut e = two_pages_with(hides(&[Diagram], &[Common]), hides(&[Unfix], &[]));
        let d = create_page(&mut e, None);
        let created = current(&e);
        assert_ne!(created, "page-0");
        let both = json!({ "owner": ["diagram"], "participants": ["common"] });
        assert_eq!(hidden(&e, &created), both);
        assert_eq!(listed(&d, &created), both);
        assert_eq!(hidden(&e, "page-0"), both);
    }

    /// Each page has a tool set of four families in two columns › A duplicated page keeps the tool
    /// set of its original
    #[test]
    fn a_duplicated_page_keeps_the_tool_set_of_its_original() {
        let mut e = two_pages_with(HiddenTools::default(), hides(&[Presentation], &[Unfix]));
        let d = duplicate_page(&mut e, "page-5", Some("Page 2 copy"));
        let copy = current(&e);
        assert_ne!(copy, "page-5");
        let both = json!({ "owner": ["presentation"], "participants": ["unfix"] });
        assert_eq!(hidden(&e, &copy), both);
        assert_eq!(listed(&d, &copy), both);
        assert_eq!(hidden(&e, "page-0"), Value::Null);
    }

    /// Each page has a tool set of four families in two columns › Hiding a family changes no element
    #[test]
    fn hiding_a_family_changes_no_element() {
        let mut e = editor(vec![
            shape("B", "base", None, (100.0, 100.0, 400.0, 300.0)),
            shape("P", "postIt", None, (700.0, 100.0, 120.0, 120.0)),
            shape("R", "rectangle", None, (900.0, 100.0, 160.0, 100.0)),
            shape("F", "frame", None, (100.0, 600.0, 320.0, 180.0)),
        ]);
        let before = e.document().clone();
        for family in ["unfix", "common", "diagram", "presentation"] {
            set_tools(&mut e, "page-0", "owner", family, false);
        }
        assert_eq!(
            hidden(&e, "page-0"),
            json!({ "owner": ["unfix", "common", "diagram", "presentation"] })
        );
        assert_eq!(e.document().shapes, before.shapes);
        assert_eq!(e.document().groups, before.groups);
        assert_eq!(e.document().presentation, before.presentation);
    }

    /// Each page has a tool set of four families in two columns › Hiding a family in the Owner
    /// column changes the palette of a local document
    #[test]
    fn hiding_a_family_in_the_owner_column_changes_the_palette_of_a_local_document() {
        let mut e = two_pages();
        assert_eq!(
            tools(&now(&mut e)),
            json!(["unfix", "common", "diagram", "presentation"])
        );
        let d = set_tools(&mut e, "page-0", "owner", "unfix", false);
        assert_eq!(tools(&d), json!(["common", "diagram", "presentation"]));
    }

    /// Each page has a tool set of four families in two columns › The Participants column does not
    /// change a local document
    #[test]
    fn the_participants_column_does_not_change_a_local_document() {
        let mut e = two_pages();
        let mut d = now(&mut e);
        for family in ["unfix", "common", "diagram", "presentation"] {
            d = set_tools(&mut e, "page-0", "participants", family, false);
        }
        assert_eq!(
            tools(&d),
            json!(["unfix", "common", "diagram", "presentation"])
        );
    }

    /// Each page has a tool set of four families in two columns › All four families can be hidden
    #[test]
    fn all_four_families_can_be_hidden() {
        let mut e = two_pages();
        let mut d = now(&mut e);
        for family in ["unfix", "common", "diagram", "presentation"] {
            d = set_tools(&mut e, "page-0", "owner", family, false);
        }
        assert_eq!(tools(&d), json!([]));
        // The other page still offers every family.
        let d = switch(&mut e, "page-5");
        assert_eq!(
            tools(&d),
            json!(["unfix", "common", "diagram", "presentation"])
        );
    }
}

mod page_operations_travel_as_patch_operations {
    use super::*;

    /// Page operations travel as patch operations › A change of the tool set is one operation
    /// naming the page
    #[test]
    fn a_change_of_the_tool_set_is_one_operation_naming_the_page() {
        let mut e = two_pages();
        seed(&mut e, "ab");
        settle(&mut e);
        let d = set_tools(&mut e, "page-5", "participants", "diagram", false);
        let patch = patch_of(&d, "the switch");
        assert_eq!(
            serde_json::to_value(&patch.ops).unwrap(),
            json!([{ "op": "pageTools", "id": "page-5", "hidden": { "participants": ["diagram"] } }])
        );
        assert_eq!(current(&e), "page-0");
        let undone = patch_of(&undo(&mut e), "the undo");
        assert_eq!(
            serde_json::to_value(&undone.ops).unwrap(),
            json!([{ "op": "pageTools", "id": "page-5", "hidden": {} }])
        );
    }

    /// Page operations travel as patch operations › A remote change of the tool set of the current
    /// page applies at once
    #[test]
    fn a_remote_change_of_the_tool_set_of_the_current_page_applies_at_once() {
        let mut e = two_pages();
        seed(&mut e, "ab");
        let d = remote(
            &mut e,
            vec![PatchOp::PageTools {
                id: PageId::new("page-0"),
                hidden: hides(&[Diagram], &[]),
            }],
            1,
        );
        assert_eq!(listed(&d, "page-0"), json!({ "owner": ["diagram"] }));
        assert_eq!(hidden(&e, "page-0"), json!({ "owner": ["diagram"] }));
        assert_eq!(current(&e), "page-0");
        assert!(d.patch.is_none());
        assert_eq!(e.undo_count(), 0);
    }
}

mod hiding_a_family_disarms_its_armed_tool {
    use super::*;

    /// Hiding a family disarms its armed tool › Hiding the family of the armed tool disarms it
    #[test]
    fn hiding_the_family_of_the_armed_tool_disarms_it() {
        let mut e = hiding(Vec::new(), &[]);
        arm(&mut e, "shapeRect");
        assert_eq!(tool(&mut e).as_deref(), Some("shapeRect"));
        let d = set_tools(&mut e, "page-0", "owner", "diagram", false);
        assert_eq!(d.tool, None);
        click(&mut e, 600.0, 400.0);
        assert!(ids(&e).is_empty(), "{:?}", ids(&e));
        assert_eq!(e.undo_count(), 1);
    }

    /// Hiding a family disarms its armed tool › Hiding another family keeps the tool armed
    #[test]
    fn hiding_another_family_keeps_the_tool_armed() {
        let mut e = hiding(Vec::new(), &[]);
        arm(&mut e, "postIt");
        let d = set_tools(&mut e, "page-0", "owner", "diagram", false);
        assert_eq!(d.tool.as_deref(), Some("postIt"));
        assert_eq!(tools(&d), json!(["unfix", "common", "presentation"]));
        click(&mut e, 600.0, 400.0);
        assert_eq!(kinds(&e), ["postIt"]);
    }

    /// Hiding a family disarms its armed tool › An undo that hides the family of the armed tool
    /// disarms it (and its redo twin)
    #[test]
    fn an_undo_that_hides_the_family_of_the_armed_tool_disarms_it() {
        let mut e = hiding(Vec::new(), &[]);
        set_tools(&mut e, "page-0", "owner", "diagram", false);
        set_tools(&mut e, "page-0", "owner", "diagram", true);
        arm(&mut e, "shapeRect");
        assert_eq!(tool(&mut e).as_deref(), Some("shapeRect"));
        let d = undo(&mut e);
        assert_eq!(d.tool, None);
        assert_eq!(tools(&d), json!(["unfix", "common", "presentation"]));
        click(&mut e, 600.0, 400.0);
        assert!(ids(&e).is_empty(), "{:?}", ids(&e));
        // The redo twin: a redo that hides the family disarms the tool too.
        let mut e = hiding(Vec::new(), &[]);
        set_tools(&mut e, "page-0", "owner", "diagram", false);
        undo(&mut e);
        arm(&mut e, "shapeRect");
        assert_eq!(tool(&mut e).as_deref(), Some("shapeRect"));
        let d = redo(&mut e);
        assert_eq!(d.tool, None);
    }

    /// Hiding a family disarms its armed tool › A tool of a hidden family cannot be armed
    #[test]
    fn a_tool_of_a_hidden_family_cannot_be_armed() {
        let mut e = hiding(Vec::new(), &[Diagram]);
        arm(&mut e, "shapeRect");
        assert_eq!(tool(&mut e), None);
        arm(&mut e, "postIt");
        assert_eq!(tool(&mut e).as_deref(), Some("postIt"));
    }
}

mod a_reader_is_offered_no_creation_tool {
    use super::*;

    /// A reader is offered no creation tool › A reader sees no creation tool
    #[test]
    fn a_reader_sees_no_creation_tool() {
        let mut e = hiding(vec![rect("A", 100.0, 100.0)], &[]);
        let d = set_column(&mut e, None);
        assert_eq!(tools(&d), json!([]));
        click(&mut e, 180.0, 150.0);
        let d = now(&mut e);
        assert_eq!(sel(&e), ["A"]);
        assert_eq!(tools(&d), json!([]));
        assert!(
            d.connection_handles.is_empty(),
            "{:?}",
            d.connection_handles
        );
    }
}

mod a_guest_is_offered_the_participants_column_of_its_page {
    use super::*;

    /// A guest is offered the Participants column of its page › The armed tool of a guest is
    /// disarmed by the owner
    #[test]
    fn the_armed_tool_of_a_guest_is_disarmed_by_the_owner() {
        let mut e = hiding(Vec::new(), &[]);
        seed(&mut e, "gu");
        set_column(&mut e, Some("participants"));
        arm(&mut e, "shapeRect");
        assert_eq!(tool(&mut e).as_deref(), Some("shapeRect"));
        let d = remote(
            &mut e,
            vec![PatchOp::PageTools {
                id: PageId::new("page-0"),
                hidden: hides(&[], &[Diagram]),
            }],
            1,
        );
        assert_eq!(d.tool, None);
        assert_eq!(tools(&d), json!(["unfix", "common", "presentation"]));
        click(&mut e, 600.0, 400.0);
        assert!(ids(&e).is_empty(), "{:?}", ids(&e));
    }
}

mod switching_the_current_page {
    use super::*;

    /// Switching the current page › Switching to a page that hides the family of the armed tool
    /// disarms it
    #[test]
    fn switching_to_a_page_that_hides_the_family_of_the_armed_tool_disarms_it() {
        let mut e = two_pages_with(HiddenTools::default(), hides(&[Unfix], &[]));
        arm(&mut e, "crewBar");
        assert_eq!(tool(&mut e).as_deref(), Some("crewBar"));
        let d = switch(&mut e, "page-5");
        assert_eq!(current(&e), "page-5");
        assert_eq!(d.tool, None);
        let before = ids(&e);
        click(&mut e, 1500.0, 1200.0);
        assert_eq!(ids(&e), before);
    }
}

mod hiding_the_diagram_family_hides_the_connection_handles {
    use super::*;
    use board_core::{Anchor, Mods};

    /// Presses at `from`, moves to `to` in ten steps and releases.
    fn drag_steps(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
        let m: Mods = mods();
        e.handle(Input::PointerDown {
            x: from.0,
            y: from.1,
            button: 0,
            mods: m,
            t: 0.0,
        });
        for i in 1..=10 {
            let t = f64::from(i) / 10.0;
            e.handle(Input::PointerMove {
                x: from.0 + (to.0 - from.0) * t,
                y: from.1 + (to.1 - from.1) * t,
                mods: m,
                t: 0.0,
            });
        }
        e.handle(Input::PointerUp {
            x: to.0,
            y: to.1,
            button: 0,
            mods: m,
            t: 0.0,
        });
    }

    /// Hiding the Diagram family hides the connection handles › No connection handle without the
    /// Diagram family
    #[test]
    fn no_connection_handle_without_the_diagram_family() {
        let mut e = hiding(vec![rect("A", 100.0, 100.0)], &[Diagram]);
        click(&mut e, 180.0, 150.0);
        let d = now(&mut e);
        assert_eq!(sel(&e), ["A"]);
        assert!(
            d.connection_handles.is_empty(),
            "{:?}",
            d.connection_handles
        );
        assert!(d.handles, "the resize handles are drawn");
    }

    /// Hiding the Diagram family hides the connection handles › A drag from the place of a handle
    /// draws no connector
    #[test]
    fn a_drag_from_the_place_of_a_handle_draws_no_connector() {
        let mut e = hiding(vec![rect("A", 100.0, 100.0)], &[Diagram]);
        click(&mut e, 180.0, 150.0);
        assert_eq!(sel(&e), ["A"]);
        drag_steps(&mut e, (274.0, 150.0), (500.0, 400.0));
        assert_eq!(kinds(&e), ["shapeRect"]);
    }

    /// Hiding the Diagram family hides the connection handles › An existing connector stays
    /// editable without the Diagram family
    #[test]
    fn an_existing_connector_stays_editable_without_the_diagram_family() {
        let mut e = hiding(
            vec![
                rect("A", 100.0, 100.0),
                rect("B", 400.0, 100.0),
                elbow("k", on("A", Anchor::Right), at(500.0, 400.0)),
            ],
            &[Diagram],
        );
        click(&mut e, 500.0, 300.0);
        assert_eq!(sel(&e), ["k"]);
        drag_steps(&mut e, (500.0, 400.0), (600.0, 400.0));
        let c = connector_of(&e, "k");
        assert_eq!(point_of(&c.to), (600.0, 400.0));
        assert_eq!(
            c.from.attachment().map(|(id, _)| id.0.clone()),
            Some("A".to_owned())
        );
        let d = now(&mut e);
        assert_eq!(tools(&d), json!(["unfix", "common", "presentation"]));
    }
}

mod existing_elements_stay_editable_whatever_the_tool_set {
    use super::*;

    /// Existing elements stay editable whatever the tool set › A Crew bar stays editable with unFIX
    /// hidden
    #[test]
    fn a_crew_bar_stays_editable_with_unfix_hidden() {
        let mut e = hiding(
            vec![shape("C", "crewBar", None, (100.0, 100.0, 300.0, 44.0))],
            &[Unfix],
        );
        click(&mut e, 250.0, 122.0);
        assert_eq!(sel(&e), ["C"]);
        key(&mut e, "Enter", mods());
        assert_eq!(now(&mut e).editing.map(|id| id.0), Some("C".to_owned()));
        e.handle(Input::CommitText {
            text: "Payments".to_owned(),
            min_height: 0.0,
            t: 0.0,
        });
        assert_eq!(get(&e, "C").text.as_deref(), Some("Payments"));
    }

    /// Existing elements stay editable whatever the tool set › A rectangle of a hidden family is
    /// duplicated
    #[test]
    fn a_rectangle_of_a_hidden_family_is_duplicated() {
        let mut e = hiding(vec![rect("A", 100.0, 100.0)], &[Diagram]);
        click(&mut e, 180.0, 150.0);
        assert_eq!(sel(&e), ["A"]);
        key(&mut e, "d", accel());
        assert_eq!(kinds(&e), ["shapeRect", "shapeRect"]);
    }
}

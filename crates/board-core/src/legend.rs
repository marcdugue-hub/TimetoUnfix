//! The legend: the rows it lists and the size they give it (spec `legend`, design D3 and D4).
//!
//! Everything here is a pure function of the shapes of a document. A row is a key and numbers and
//! never a text: the model holds no interface text, the page names the rows in the language of the
//! document. Nothing about a row is recorded anywhere.

use std::collections::BTreeSet;

use board_model::definitions::DEFINITIONS;
use board_model::{Document, LegendHeading, LegendLayout, Shape, definition};
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::membership::is_marker;

/// The key of the row of the Lead avatar marker.
pub const LEAD_ROW: &str = "lead";
/// The key of the row of the Base marker.
pub const BASE_MARKER_ROW: &str = "baseMarker";
/// The key in the dictionaries of the name of the Lead row and of the Base marker row.
const LEAD_NAME: &str = "legend.lead";
const BASE_MARKER_NAME: &str = "legend.baseMarker";
/// The key of the name of a lifecycle stage above the last one, which has no stage name.
const STAGE_ABOVE_NAME: &str = "badge.nameAbove";

/// One row of the legend: the symbol it stands for and the key of its name.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct LegendRow {
    /// A key of the row, different for every row of a legend: the key of the kind, `lifecycleBadge`
    /// with the number for a stage, `lead` and `baseMarker`.
    pub id: String,
    /// The kind the miniature is drawn with. Absent for the Lead row and the Base marker row.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub kind: Option<String>,
    /// The number of a lifecycle stage row.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", tsify(optional))]
    pub number: Option<u32>,
    /// The key of the name in the interface dictionaries. For a stage row it is the key of the
    /// stage name, or `badge.nameAbove` above the tenth stage.
    pub name_key: String,
}

/// The layout numbers of the legend, from the table of definitions: the first kind that states
/// them. `None` only if the table holds no automatic-size kind.
pub fn layout() -> Option<LegendLayout> {
    DEFINITIONS.iter().find_map(|d| d.layout)
}

/// The rows of the legend for a document: one row for each symbol it actually uses, in the order
/// of the headings, then the order of the table inside a heading (the increasing number for the
/// stages), then the Lead row and the Base marker row. A function of the shapes alone: the same
/// shapes in another paint order, with another parent or another group give the same rows.
pub fn rows(doc: &Document) -> Vec<LegendRow> {
    let mut used: BTreeSet<(LegendHeading, usize, u32)> = BTreeSet::new();
    let mut lead = false;
    let mut marker = false;
    for shape in &doc.shapes {
        let Some(def) = definition(&shape.kind) else {
            continue;
        };
        // A Base drawn as a marker is listed as a marker only.
        if is_marker(shape) {
            marker = true;
            continue;
        }
        // The Lead role is read from the avatar, not from its kind: the role is what is drawn.
        if shape.avatar.as_ref().is_some_and(|a| a.lead) {
            lead = true;
            continue;
        }
        let Some(heading) = def.legend_heading else {
            continue;
        };
        let at = DEFINITIONS
            .iter()
            .position(|d| d.key == def.key)
            .unwrap_or_default();
        let number = if def.numbered {
            Shape::number_or_first(shape)
        } else {
            0
        };
        used.insert((heading, at, number));
    }
    let mut out: Vec<LegendRow> = used
        .into_iter()
        .map(|(_, at, number)| {
            let def = &DEFINITIONS[at];
            if def.numbered {
                LegendRow {
                    id: format!("{}:{number}", def.key),
                    kind: Some(def.key.to_owned()),
                    number: Some(number),
                    name_key: board_model::STAGES
                        .iter()
                        .find(|s| s.number == number)
                        .map_or(STAGE_ABOVE_NAME, |s| s.name_key)
                        .to_owned(),
                }
            } else {
                LegendRow {
                    id: def.key.to_owned(),
                    kind: Some(def.key.to_owned()),
                    number: None,
                    name_key: def.name_key.to_owned(),
                }
            }
        })
        .collect();
    if lead {
        out.push(LegendRow {
            id: LEAD_ROW.to_owned(),
            kind: None,
            number: None,
            name_key: LEAD_NAME.to_owned(),
        });
    }
    if marker {
        out.push(LegendRow {
            id: BASE_MARKER_ROW.to_owned(),
            kind: None,
            number: None,
            name_key: BASE_MARKER_NAME.to_owned(),
        });
    }
    out
}

/// The height of a legend that lists `rows` rows (the empty line counts as one).
pub fn height_for(layout: &LegendLayout, rows: usize) -> f64 {
    layout.height(rows)
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::{Avatar, KindId, ShapeId};

    fn shape(id: &str, kind: &str) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: None,
            x: 0.0,
            y: 0.0,
            w: 100.0,
            h: 100.0,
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
            text_fit: false,
            color_refs: None,
            font_size: None,
            locked: false,
            name: None,
            group: None,
            number: None,
            asset: None,
        }
    }

    fn badge(id: &str, number: u32) -> Shape {
        Shape {
            number: Some(number),
            ..shape(id, "lifecycleBadge")
        }
    }

    fn doc(shapes: Vec<Shape>) -> Document {
        Document {
            shapes,
            ..Document::default()
        }
    }

    fn ids(shapes: Vec<Shape>) -> Vec<String> {
        rows(&doc(shapes)).into_iter().map(|r| r.id).collect()
    }

    #[test]
    fn an_empty_document_lists_nothing() {
        assert!(rows(&doc(vec![])).is_empty());
    }

    #[test]
    fn the_headings_come_in_a_fixed_order() {
        // Created in the reverse order of the headings on purpose.
        let mut marker = shape("m", "baseStronglyAligned");
        marker.w = 64.0;
        marker.h = 64.0;
        let lead = Shape {
            avatar: Some(Avatar {
                face: "grinning-face".to_owned(),
                lead: true,
            }),
            ..shape("l", "avatarLead")
        };
        let got = ids(vec![
            shape("t", "teamSteady"),
            badge("b", 1),
            shape("s", "starMaintenance"),
            shape("f", "forumMarket"),
            shape("c", "crewPlatform"),
            shape("u", "turfHouse"),
            shape("a", "baseFullySegregated"),
            lead,
            marker,
        ]);
        assert_eq!(
            got,
            [
                "baseFullySegregated",
                "turfHouse",
                "crewPlatform",
                "forumMarket",
                "starMaintenance",
                "lifecycleBadge:1",
                "teamSteady",
                "lead",
                "baseMarker",
            ]
        );
    }

    #[test]
    fn inside_a_heading_the_order_is_the_order_of_the_table() {
        let got = ids(vec![
            shape("a", "crewPlatform"),
            shape("b", "crewBar"),
            shape("c", "crewGovernance"),
        ]);
        assert_eq!(got, ["crewBar", "crewGovernance", "crewPlatform"]);
    }

    #[test]
    fn two_shapes_of_a_kind_give_one_row() {
        let got = ids(vec![
            shape("a", "crewGovernance"),
            shape("b", "crewGovernance"),
        ]);
        assert_eq!(got, ["crewGovernance"]);
    }

    #[test]
    fn one_row_per_lifecycle_number_in_increasing_order() {
        let rows = rows(&doc(vec![
            badge("a", 3),
            badge("b", 3),
            badge("c", 1),
            badge("d", 12),
        ]));
        let numbers: Vec<Option<u32>> = rows.iter().map(|r| r.number).collect();
        assert_eq!(numbers, [Some(1), Some(3), Some(12)]);
        let names: Vec<&str> = rows.iter().map(|r| r.name_key.as_str()).collect();
        assert_eq!(names, ["stage.1", "stage.3", "badge.nameAbove"]);
        assert!(
            rows.iter()
                .all(|r| r.kind.as_deref() == Some("lifecycleBadge"))
        );
    }

    #[test]
    fn a_badge_without_a_number_counts_as_the_first_stage() {
        assert_eq!(
            ids(vec![shape("a", "lifecycleBadge")]),
            ["lifecycleBadge:1"]
        );
    }

    #[test]
    fn a_base_drawn_as_a_marker_adds_the_marker_row_and_no_type_row() {
        let mut marker = shape("m", "baseStronglyAligned");
        marker.w = 64.0;
        marker.h = 64.0;
        assert_eq!(ids(vec![marker]), ["baseMarker"]);
    }

    #[test]
    fn a_marker_next_to_a_base_adds_both_rows() {
        let base = shape("b", "baseStronglyAligned");
        let mut marker = shape("m", "baseLooselyAligned");
        marker.w = 64.0;
        marker.h = 64.0;
        assert_eq!(
            ids(vec![base, marker]),
            ["baseStronglyAligned", "baseMarker"]
        );
    }

    #[test]
    fn the_lead_row_comes_from_the_role_of_the_avatar() {
        let member = Shape {
            avatar: Some(Avatar {
                face: "grinning-face".to_owned(),
                lead: false,
            }),
            ..shape("a", "avatar")
        };
        assert!(ids(vec![member.clone()]).is_empty());
        let lead = Shape {
            avatar: Some(Avatar {
                face: "grinning-face".to_owned(),
                lead: true,
            }),
            ..member
        };
        let rows = rows(&doc(vec![lead]));
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].id, "lead");
        assert_eq!(rows[0].kind, None);
        assert_eq!(rows[0].name_key, "legend.lead");
    }

    #[test]
    fn notes_texts_and_member_avatars_are_not_listed() {
        let member = Shape {
            avatar: Some(Avatar {
                face: "smiling-face".to_owned(),
                lead: false,
            }),
            ..shape("m", "avatarSmiling")
        };
        assert!(
            ids(vec![
                shape("p", "postIt"),
                shape("t", "text"),
                member,
                shape("l", "legend"),
            ])
            .is_empty()
        );
    }

    #[test]
    fn the_old_turf_kind_is_listed_under_its_own_name() {
        let rows = rows(&doc(vec![shape("t", "turf"), shape("u", "turfHouse")]));
        let ids: Vec<&str> = rows.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(ids, ["turf", "turfHouse"]);
        assert_eq!(rows[0].name_key, "kind.turf");
    }

    #[test]
    fn the_legend_does_not_list_itself() {
        assert!(ids(vec![shape("l", "legend"), shape("m", "legend")]).is_empty());
    }

    #[test]
    fn a_kind_with_no_definition_is_skipped() {
        assert!(ids(vec![shape("x", "nothing")]).is_empty());
    }

    #[test]
    fn rows_are_a_function_of_the_shapes_alone() {
        let a = shape("a", "crewGovernance");
        let b = Shape {
            parent: Some(ShapeId::new("z")),
            group: None,
            ..shape("b", "forumMarket")
        };
        let c = badge("c", 2);
        let one = rows(&doc(vec![a.clone(), b.clone(), c.clone()]));
        let other = rows(&doc(vec![c.clone(), a.clone(), b]));
        assert_eq!(one, other);
        let moved = Shape {
            parent: None,
            x: 900.0,
            ..a
        };
        let again = rows(&doc(vec![moved, shape("b", "forumMarket"), c]));
        assert_eq!(one, again);
    }

    #[test]
    fn the_height_follows_the_rows() {
        let layout = layout().expect("the legend states a layout");
        assert_eq!(height_for(&layout, 0), 84.0);
        assert_eq!(height_for(&layout, 3), 140.0);
        assert_eq!(height_for(&layout, 4), 168.0);
    }
}

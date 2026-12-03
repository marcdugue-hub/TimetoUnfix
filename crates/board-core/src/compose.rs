//! The arithmetic of the eight composition commands (selection-composition, design D3): which
//! shapes take part, which one is the reference, and the box every other shape takes.
//!
//! Pure, like `resize.rs`: it reads a snapshot of the document and knows nothing about the editor,
//! the history, the gesture state or the non-overlap rule, which the editor applies around it.

use std::collections::BTreeSet;

use board_model::{Document, Shape, ShapeId, definition};

use crate::groups::{self, Unit};
use crate::input::{ComposeCommand, TextMin};
use crate::membership::{carried_descendants, contains, minimum_size};
use crate::resize::Rect;

/// One unit of the composition, with the shapes it holds, its box before the command and the box
/// it takes (`groups`, design D5). Every shape of a unit moves by the same offset or, for the two
/// size commands, is left as it is.
#[derive(Debug, Clone, PartialEq)]
pub struct TargetUnit {
    pub unit: Unit,
    pub ids: Vec<ShapeId>,
    pub before: Rect,
    pub after: Rect,
}

/// What one command does: the unit it works from, its box, and the target of every other unit of
/// the selection, in the order of the selection. The reference is never among the targets, so it
/// can neither move nor resize, by construction.
#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub reference: Unit,
    pub reference_ids: Vec<ShapeId>,
    pub reference_box: Rect,
    pub targets: Vec<TargetUnit>,
}

/// The box of a shape as the composition arithmetic takes it.
pub fn box_of(s: &Shape) -> Rect {
    Rect {
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
    }
}

/// The box that holds every shape of a unit, as the union of the boxes of its shapes.
fn box_of_ids(doc: &Document, ids: &[ShapeId]) -> Option<Rect> {
    let boxes: Vec<Rect> = ids
        .iter()
        .filter_map(|id| doc.find(id))
        .map(box_of)
        .collect();
    let first = *boxes.first()?;
    let (mut left, mut top) = (first.x, first.y);
    let (mut right, mut bottom) = (first.x + first.w, first.y + first.h);
    for b in boxes.iter().skip(1) {
        left = left.min(b.x);
        top = top.min(b.y);
        right = right.max(b.x + b.w);
        bottom = bottom.max(b.y + b.h);
    }
    Some(Rect {
        x: left,
        y: top,
        w: right - left,
        h: bottom - top,
    })
}

/// Everything a selected shape carries when it moves, below it: those shapes are carried by
/// their container and never aligned or resized on their own, so they are neither a reference
/// nor a target (design D5; nested-containment, design D4). A Crew or a Forum does not carry the
/// Crews and Forums it holds: one of them that is selected is a unit of its own, like any selected
/// shape that is not carried through a Base or a Turf (crews-stay-on-move, design D6).
fn carried(doc: &Document, selection: &[ShapeId]) -> BTreeSet<ShapeId> {
    let mut ids = BTreeSet::new();
    for id in selection {
        let Some(s) = doc.find(id) else {
            continue;
        };
        if contains(s) {
            ids.extend(carried_descendants(doc, &s.id));
        }
    }
    ids
}

/// The plan of a command, or `None` when the selection holds no unit the document knows, or holds
/// only carried members: with no reference there is nothing to align to.
pub fn plan(
    doc: &Document,
    selection: &[ShapeId],
    command: ComposeCommand,
    text_mins: &[TextMin],
) -> Option<Plan> {
    let carried = carried(doc, selection);
    // A connector is never the reference, never aligned and never resized: its box is its route,
    // which follows its ends (connectors-model, design D14).
    let units: Vec<Unit> = groups::units(doc, selection)
        .into_iter()
        .filter(|unit| match unit {
            Unit::Shape(id) => !doc
                .find(id)
                .is_some_and(crate::editor::connectors_edit::is_line),
            Unit::Group(_) => true,
        })
        .collect();
    // The reference is the first unit of the selection that is not a carried member (design D5).
    let reference = units
        .iter()
        .find(|unit| match unit {
            Unit::Shape(id) => !carried.contains(id) && doc.find(id).is_some(),
            Unit::Group(_) => true,
        })?
        .clone();
    let reference_ids = groups::ids_of(doc, &reference);
    let reference_box = box_of_ids(doc, &reference_ids)?;
    let mut targets = Vec::new();
    for unit in &units {
        if unit == &reference {
            continue;
        }
        let ids = groups::ids_of(doc, unit);
        let Some(before) = box_of_ids(doc, &ids) else {
            continue;
        };
        // A carried member is moved by its Base, never on its own.
        if ids.len() == 1 && carried.contains(&ids[0]) {
            continue;
        }
        // A kind the command cannot resize (the avatar) and a group, which has no resize, are
        // left out of the plan for the two size commands.
        let Some(after) = target_box(doc, &reference_box, unit, &ids, before, command, text_mins)
        else {
            continue;
        };
        targets.push(TargetUnit {
            unit: unit.clone(),
            ids,
            before,
            after,
        });
    }
    Some(Plan {
        reference,
        reference_ids,
        reference_box,
        targets,
    })
}

/// The box a unit takes against the reference box for `command`, or `None` when the command cannot
/// change it: the two size commands need one resizable shape, so they skip a group and a kind
/// with no `resize` part. The six alignments move the unit box by one offset.
fn target_box(
    doc: &Document,
    reference: &Rect,
    unit: &Unit,
    ids: &[ShapeId],
    b: Rect,
    command: ComposeCommand,
    text_mins: &[TextMin],
) -> Option<Rect> {
    if !matches!(
        command,
        ComposeCommand::SameWidth | ComposeCommand::SameHeight
    ) {
        return Some(match command {
            ComposeCommand::AlignLeft => Rect {
                x: reference.x,
                ..b
            },
            ComposeCommand::AlignCenter => Rect {
                x: reference.x + (reference.w - b.w) / 2.0,
                ..b
            },
            ComposeCommand::AlignRight => Rect {
                x: reference.x + reference.w - b.w,
                ..b
            },
            ComposeCommand::AlignTop => Rect {
                y: reference.y,
                ..b
            },
            ComposeCommand::AlignMiddle => Rect {
                y: reference.y + (reference.h - b.h) / 2.0,
                ..b
            },
            ComposeCommand::AlignBottom => Rect {
                y: reference.y + reference.h - b.h,
                ..b
            },
            ComposeCommand::SameWidth | ComposeCommand::SameHeight => b,
        });
    }
    let Unit::Shape(id) = unit else {
        return None;
    };
    let shape = doc.find(id)?;
    // A kind whose box keeps a ratio (the star, the team stamp, the image) is left as an avatar is: no size
    // command changes the ratio (investment-stars, design D3; teaming-options, design D3).
    definition(&shape.kind)
        .and_then(|d| d.resize)
        .filter(|spec| spec.keep_ratio.is_none() && !spec.keep_own_ratio)?;
    // A Base that holds a shape stops at the threshold of its marker, as a handle does (spec
    // `base-marker`, design D4).
    let (min_w, min_h) = minimum_size(doc, shape);
    debug_assert_eq!(ids, std::slice::from_ref(id));
    Some(match command {
        ComposeCommand::SameWidth => Rect {
            w: reference.w.max(min_w),
            ..b
        },
        ComposeCommand::SameHeight => Rect {
            h: reference.h.max(min_h).max(text_min(shape, text_mins)),
            ..b
        },
        _ => b,
    })
}

/// The height the text of a shape needs at its current width, among the measures the page sent:
/// a measure for another shape or another width is ignored, and a kind whose text never grows its
/// shape needs nothing.
fn text_min(shape: &Shape, text_mins: &[TextMin]) -> f64 {
    let grows = definition(&shape.kind)
        .and_then(|d| d.text)
        .is_some_and(|t| t.grow);
    if !grows {
        return 0.0;
    }
    text_mins
        .iter()
        .find(|m| m.id == shape.id.0 && (m.width - shape.w).abs() < 1e-6)
        .map_or(0.0, |m| m.min_height.max(0.0))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::input::ComposeCommand;
    use board_model::{KindId, Settings};

    fn shape(id: &str, kind: &str, parent: Option<&str>, b: (f64, f64, f64, f64)) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: parent.map(ShapeId::new),
            x: b.0,
            y: b.1,
            w: b.2,
            h: b.3,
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

    fn doc(shapes: Vec<Shape>) -> Document {
        Document {
            shapes,
            settings: Settings::default(),
            ..Document::default()
        }
    }

    fn sel(ids: &[&str]) -> Vec<ShapeId> {
        ids.iter().map(|s| ShapeId::new(s)).collect()
    }

    fn after(plan: &Plan, id: &str) -> Rect {
        plan.targets
            .iter()
            .find(|t| t.ids.contains(&ShapeId::new(id)))
            .unwrap_or_else(|| panic!("{id} takes no part in the plan: {:?}", plan.targets))
            .after
    }

    fn ids(plan: &Plan) -> Vec<&str> {
        plan.targets
            .iter()
            .flat_map(|t| t.ids.iter())
            .map(|id| id.0.as_str())
            .collect()
    }

    /// Two free Crew bars: the reference at (100, 100, 200, 100) and the other at (400, 300, 80, 40).
    fn two_bars() -> Document {
        doc(vec![
            shape("R", "crewBar", None, (100.0, 100.0, 200.0, 100.0)),
            shape("O", "crewBar", None, (400.0, 300.0, 80.0, 40.0)),
        ])
    }

    #[test]
    fn the_reference_is_the_first_selected_shape() {
        let d = two_bars();
        let plan = plan(&d, &sel(&["O", "R"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(plan.reference, Unit::Shape(ShapeId::new("O")));
        // The reference is never a target: it can neither move nor resize.
        assert_eq!(ids(&plan), ["R"]);
        assert_eq!(
            after(&plan, "R"),
            Rect {
                x: 100.0,
                y: 100.0,
                w: 80.0,
                h: 100.0
            }
        );
    }

    #[test]
    fn a_carried_member_is_skipped_and_cannot_be_the_reference() {
        // A holds M; F is free. M is selected first but its Base is selected too.
        let d = doc(vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("M", "crewBar", Some("A"), (150.0, 150.0, 100.0, 40.0)),
            shape("F", "crewBar", None, (500.0, 100.0, 300.0, 40.0)),
        ]);
        let plan = plan(&d, &sel(&["M", "A", "F"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(plan.reference, Unit::Shape(ShapeId::new("A")));
        assert_eq!(ids(&plan), ["F"]);
        assert_eq!(after(&plan, "F").w, 200.0);
    }

    #[test]
    fn a_member_alone_is_a_shape_of_its_own() {
        let d = doc(vec![
            shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
            shape("M", "crewBar", Some("A"), (150.0, 150.0, 100.0, 40.0)),
            shape("F", "crewBar", None, (500.0, 100.0, 300.0, 40.0)),
        ]);
        let plan = plan(&d, &sel(&["M", "F"]), ComposeCommand::AlignLeft, &[]).unwrap();
        assert_eq!(plan.reference, Unit::Shape(ShapeId::new("M")));
        assert_eq!(after(&plan, "F").x, 150.0);
        assert_eq!(
            after(&plan, "F"),
            Rect {
                x: 150.0,
                y: 100.0,
                w: 300.0,
                h: 40.0
            }
        );
    }

    #[test]
    fn the_target_box_of_each_of_the_eight_commands() {
        let d = two_bars();
        let s = sel(&["R", "O"]);
        // Same width, same height: the side of the reference, anchored at the top-left corner.
        let p = plan(&d, &s, ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 300.0,
                w: 200.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::SameHeight, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 300.0,
                w: 80.0,
                h: 100.0
            }
        );
        // The six alignments: one edge or center on the reference, the size and the other
        // coordinate untouched.
        let p = plan(&d, &s, ComposeCommand::AlignLeft, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 100.0,
                y: 300.0,
                w: 80.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::AlignCenter, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 160.0,
                y: 300.0,
                w: 80.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::AlignRight, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 220.0,
                y: 300.0,
                w: 80.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::AlignTop, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 100.0,
                w: 80.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::AlignMiddle, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 130.0,
                w: 80.0,
                h: 40.0
            }
        );
        let p = plan(&d, &s, ComposeCommand::AlignBottom, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 160.0,
                w: 80.0,
                h: 40.0
            }
        );
    }

    #[test]
    fn a_size_is_floored_at_the_minimum_of_its_kind() {
        // The reference is 20 wide, under the 40 minimum of a Crew: the other bar takes 40.
        let d = doc(vec![
            shape("R", "crewBar", None, (100.0, 100.0, 20.0, 20.0)),
            shape("O", "crewBar", None, (400.0, 300.0, 200.0, 200.0)),
        ]);
        let p = plan(&d, &sel(&["R", "O"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(
            after(&p, "O"),
            Rect {
                x: 400.0,
                y: 300.0,
                w: 40.0,
                h: 200.0
            }
        );
        let plan = plan(&d, &sel(&["R", "O"]), ComposeCommand::SameHeight, &[]).unwrap();
        assert_eq!(
            after(&plan, "O"),
            Rect {
                x: 400.0,
                y: 300.0,
                w: 200.0,
                h: 40.0
            }
        );
    }

    #[test]
    fn an_avatar_is_skipped_by_the_two_size_commands() {
        let d = doc(vec![
            shape("R", "crewBar", None, (100.0, 100.0, 200.0, 100.0)),
            shape("V", "avatar", None, (400.0, 300.0, 20.0, 20.0)),
        ]);
        let s = sel(&["R", "V"]);
        for command in [ComposeCommand::SameWidth, ComposeCommand::SameHeight] {
            assert!(plan(&d, &s, command, &[]).unwrap().targets.is_empty());
        }
        // An alignment still moves it: it has a place even when it has no size.
        let plan = plan(&d, &s, ComposeCommand::AlignLeft, &[]).unwrap();
        assert_eq!(after(&plan, "V").x, 100.0);
        assert_eq!(after(&plan, "V").w, 20.0);
    }

    #[test]
    fn a_post_it_keeps_the_height_its_text_needs() {
        // The reference bar is 44 high; the text of the Post-it needs 300 at its width of 200.
        let d = doc(vec![
            shape("R", "crewBar", None, (100.0, 100.0, 400.0, 44.0)),
            shape("P", "postIt", None, (600.0, 100.0, 200.0, 200.0)),
        ]);
        let text_min = TextMin {
            id: "P".to_owned(),
            width: 200.0,
            min_height: 300.0,
        };
        let p = plan(
            &d,
            &sel(&["R", "P"]),
            ComposeCommand::SameHeight,
            &[text_min],
        )
        .unwrap();
        assert_eq!(
            after(&p, "P"),
            Rect {
                x: 600.0,
                y: 100.0,
                w: 200.0,
                h: 300.0
            }
        );
        // A measure for another width is ignored: the minimum of the kind (60) wins over 44.
        let stale = TextMin {
            id: "P".to_owned(),
            width: 300.0,
            min_height: 300.0,
        };
        let stale_plan = plan(&d, &sel(&["R", "P"]), ComposeCommand::SameHeight, &[stale]).unwrap();
        assert_eq!(after(&stale_plan, "P").h, 60.0);
        // An alignment does not need the measure and never resizes.
        let p = plan(&d, &sel(&["R", "P"]), ComposeCommand::AlignTop, &[]).unwrap();
        assert_eq!(after(&p, "P").h, 200.0);
    }

    #[test]
    fn the_targets_follow_the_order_of_the_selection() {
        let d = doc(vec![
            shape("R", "crewBar", None, (100.0, 100.0, 200.0, 100.0)),
            shape("A", "crewBar", None, (400.0, 100.0, 80.0, 40.0)),
            shape("B", "crewBar", None, (700.0, 100.0, 80.0, 40.0)),
        ]);
        let plan = plan(&d, &sel(&["R", "B", "A"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(ids(&plan), ["B", "A"]);
    }

    fn grouped_doc() -> Document {
        let mut d = doc(vec![
            Shape {
                group: Some(board_model::GroupId::new("g")),
                ..shape("a", "crewBar", None, (100.0, 100.0, 300.0, 40.0))
            },
            Shape {
                group: Some(board_model::GroupId::new("g")),
                ..shape("b", "crewBar", None, (100.0, 200.0, 100.0, 40.0))
            },
            shape("O", "crewBar", None, (500.0, 300.0, 80.0, 40.0)),
        ]);
        d.groups = vec![board_model::Group {
            id: board_model::GroupId::new("g"),
            parent: None,
        }];
        d
    }

    #[test]
    fn a_group_is_one_target_by_the_box_of_its_shapes() {
        let d = grouped_doc();
        let plan = plan(&d, &sel(&["a", "b", "O"]), ComposeCommand::AlignLeft, &[]).unwrap();
        assert_eq!(plan.reference, Unit::Group(board_model::GroupId::new("g")));
        assert_eq!(
            plan.reference_box,
            Rect {
                x: 100.0,
                y: 100.0,
                w: 300.0,
                h: 140.0
            }
        );
        assert_eq!(plan.targets.len(), 1);
        assert_eq!(plan.targets[0].ids, sel(&["O"]));
        assert_eq!(after(&plan, "O").x, 100.0);
    }

    #[test]
    fn a_group_is_skipped_by_the_two_size_commands() {
        let d = grouped_doc();
        let p = plan(&d, &sel(&["O", "a", "b"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(p.reference, Unit::Shape(ShapeId::new("O")));
        assert!(p.targets.is_empty(), "a group has no resize");
        let p = plan(&d, &sel(&["O", "a", "b"]), ComposeCommand::SameHeight, &[]).unwrap();
        assert!(p.targets.is_empty());
    }

    #[test]
    fn a_group_can_be_the_reference_by_its_box() {
        let d = grouped_doc();
        let plan = plan(&d, &sel(&["a", "b", "O"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(plan.reference_box.w, 300.0);
        assert_eq!(after(&plan, "O").w, 300.0);
        assert_eq!(after(&plan, "O").h, 40.0);
    }

    #[test]
    fn an_alignment_gives_one_offset_from_the_box_of_a_group() {
        let d = grouped_doc();
        let plan = plan(&d, &sel(&["O", "a", "b"]), ComposeCommand::AlignTop, &[]).unwrap();
        let target = &plan.targets[0];
        assert_eq!(target.ids, sel(&["a", "b"]));
        assert_eq!(target.before.y, 100.0);
        assert_eq!(target.after.y, 300.0);
        assert_eq!(target.after.h, target.before.h);
    }

    #[test]
    fn a_selection_with_no_eligible_reference_gives_no_plan() {
        let d = two_bars();
        assert!(plan(&d, &[], ComposeCommand::SameWidth, &[]).is_none());
        // A selection of ids the document does not hold has no reference either.
        assert!(plan(&d, &sel(&["nope"]), ComposeCommand::SameWidth, &[]).is_none());
        // One shape alone has nothing to align.
        let plan = plan(&d, &sel(&["R"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(plan.reference, Unit::Shape(ShapeId::new("R")));
        assert!(plan.targets.is_empty());
    }
}

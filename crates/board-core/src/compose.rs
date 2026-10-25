//! The arithmetic of the eight composition commands (selection-composition, design D3): which
//! shapes take part, which one is the reference, and the box every other shape takes.
//!
//! Pure, like `resize.rs`: it reads a snapshot of the document and knows nothing about the editor,
//! the history, the gesture state or the non-overlap rule, which the editor applies around it.

use std::collections::BTreeSet;

use board_model::{Document, Role, Shape, ShapeId, definition};

use crate::input::{ComposeCommand, TextMin};
use crate::membership::{members_of, role_of};
use crate::resize::Rect;

/// The box a shape of the selection takes when the command runs, and the box it had before. The
/// editor applies the difference, one shape at a time, and makes the one history entry.
#[derive(Debug, Clone, PartialEq)]
pub struct Target {
    pub id: ShapeId,
    pub before: Rect,
    pub after: Rect,
}

/// What one command does: the shape it works from, and the target box of every other shape that
/// takes part, in the order of the selection. The reference is never among the targets, so it can
/// neither move nor resize, by construction.
#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub reference: ShapeId,
    pub targets: Vec<Target>,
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

/// The members of every selected container: they are carried by their Base and never aligned or
/// resized on their own, so they are neither a reference nor a target (design D5).
fn carried(doc: &Document, selection: &[ShapeId]) -> BTreeSet<ShapeId> {
    let mut ids = BTreeSet::new();
    for id in selection {
        let Some(s) = doc.find(id) else {
            continue;
        };
        if role_of(s) == Role::Container {
            ids.extend(members_of(doc, &s.id).map(|m| m.id.clone()));
        }
    }
    ids
}

/// The plan of a command, or `None` when the selection holds no shape the document knows, or
/// holds only carried members: with no reference there is nothing to align to.
pub fn plan(
    doc: &Document,
    selection: &[ShapeId],
    command: ComposeCommand,
    text_mins: &[TextMin],
) -> Option<Plan> {
    let carried = carried(doc, selection);
    let reference = selection
        .iter()
        .filter(|id| !carried.contains(*id))
        .find_map(|id| doc.find(id))?;
    let mut targets = Vec::new();
    for id in selection {
        if id == &reference.id || carried.contains(id) {
            continue;
        }
        let Some(shape) = doc.find(id) else {
            continue;
        };
        // A kind the command cannot resize (the avatar) is left out of the plan entirely.
        let Some(after) = target_of(reference, shape, command, text_mins) else {
            continue;
        };
        targets.push(Target {
            id: id.clone(),
            before: box_of(shape),
            after,
        });
    }
    Some(Plan {
        reference: reference.id.clone(),
        targets,
    })
}

/// The box `shape` takes against `reference` for `command`, or `None` when the command cannot
/// change it: the two size commands skip a kind with no `resize` part.
///
/// A size is floored at the minimum of the kind and, for a kind whose text grows its shape, at
/// the height the page measured at the width the command leaves untouched (design D4).
fn target_of(
    reference: &Shape,
    shape: &Shape,
    command: ComposeCommand,
    text_mins: &[TextMin],
) -> Option<Rect> {
    let b = box_of(shape);
    let spec = definition(&shape.kind).and_then(|d| d.resize);
    Some(match command {
        ComposeCommand::SameWidth => Rect {
            w: reference.w.max(spec?.min_w),
            ..b
        },
        ComposeCommand::SameHeight => Rect {
            h: reference.h.max(spec?.min_h).max(text_min(shape, text_mins)),
            ..b
        },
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
            rotation: 0.0,
            text: None,
            avatar: None,
            fill: None,
            text_fit: false,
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
            .find(|t| t.id == ShapeId::new(id))
            .unwrap_or_else(|| panic!("{id} takes no part in the plan: {:?}", plan.targets))
            .after
    }

    fn ids(plan: &Plan) -> Vec<&str> {
        plan.targets.iter().map(|t| t.id.0.as_str()).collect()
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
        assert_eq!(plan.reference, ShapeId::new("O"));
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
        assert_eq!(plan.reference, ShapeId::new("A"));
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
        assert_eq!(plan.reference, ShapeId::new("M"));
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

    #[test]
    fn a_selection_with_no_eligible_reference_gives_no_plan() {
        let d = two_bars();
        assert!(plan(&d, &[], ComposeCommand::SameWidth, &[]).is_none());
        // A selection of ids the document does not hold has no reference either.
        assert!(plan(&d, &sel(&["nope"]), ComposeCommand::SameWidth, &[]).is_none());
        // One shape alone has nothing to align.
        let plan = plan(&d, &sel(&["R"]), ComposeCommand::SameWidth, &[]).unwrap();
        assert_eq!(plan.reference, ShapeId::new("R"));
        assert!(plan.targets.is_empty());
    }
}

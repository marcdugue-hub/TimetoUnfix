//! The free stack of `stacking-order`: the free elements (the kinds whose rank is the rank of the
//! free stack) are drawn after every unFIX element, in the order the user gives them with four
//! commands (design D3).
//!
//! Pure, like `compose.rs`: it reads a document and knows nothing about the editor, the history,
//! the gesture state or the page.

use board_model::{Document, Shape, ShapeId};
use serde::{Deserialize, Serialize};
#[cfg(feature = "ts")]
use tsify::Tsify;

use crate::editor::shape_polygon;
use crate::geometry::{Pt, polygons_overlap, pt};
use crate::input::StackCommand;
use crate::membership::is_free;

/// The index of the first free element of the page, or the number of shapes when it holds none.
/// Every free element comes after it (the invariant of design D3).
pub fn free_start(doc: &Document) -> usize {
    doc.shapes
        .iter()
        .position(is_free)
        .unwrap_or(doc.shapes.len())
}

/// True when the outlines of the two shapes as drawn, with their rotation, share an area: shapes
/// that only touch do not overlap (spec `stacking-order`). A connector is its line
/// (connectors-model, design D13): it overlaps a shape when a segment of its route crosses the
/// inside of the outline of the shape or lies in it, and another connector when two of their
/// segments meet.
fn overlap(a: &Shape, b: &Shape) -> bool {
    match (route_of(a), route_of(b)) {
        (Some(p), Some(q)) => segments(&p).any(|(a0, a1)| {
            segments(&q).any(|(b0, b1)| crate::connectors::segments_meet(a0, a1, b0, b1))
        }),
        (Some(line), None) => line_over(&line, b),
        (None, Some(line)) => line_over(&line, a),
        (None, None) => polygons_overlap(&shape_polygon(a), &shape_polygon(b), 0.0),
    }
}

/// The points of the route of a connector, or `None` for any other shape.
fn route_of(s: &Shape) -> Option<Vec<Pt>> {
    if !crate::editor::connectors_edit::is_line(s) {
        return None;
    }
    let c = s.connector.as_ref()?;
    Some(c.points.iter().map(|p| pt(p[0], p[1])).collect())
}

fn segments(points: &[Pt]) -> impl Iterator<Item = (Pt, Pt)> + '_ {
    points.windows(2).map(|s| (s[0], s[1]))
}

/// True when a segment of the line crosses the inside of the outline of the shape.
fn line_over(line: &[Pt], s: &Shape) -> bool {
    let poly = shape_polygon(s);
    segments(line).any(|(a, b)| crate::connectors::crosses_inside(a, b, &poly))
}

/// The new order of the free zone of the page after `command` on the free elements of
/// `selection`, or `None` when the command changes nothing. A selected group is the selection of
/// all its shapes, so its free elements are in `selection` already. The unFIX elements of the
/// selection are left out: they never move.
pub fn plan(doc: &Document, selection: &[ShapeId], command: StackCommand) -> Option<Vec<ShapeId>> {
    let zone: Vec<&Shape> = doc.shapes[free_start(doc)..]
        .iter()
        .filter(|s| is_free(s))
        .collect();
    let selected: Vec<bool> = zone.iter().map(|s| selection.contains(&s.id)).collect();
    if !selected.contains(&true) {
        return None;
    }
    let mut next: Vec<usize> = (0..zone.len()).collect();
    match command {
        StackCommand::BringToFront | StackCommand::SendToBack => {
            let (chosen, others): (Vec<usize>, Vec<usize>) =
                next.iter().partition(|i| selected[**i]);
            next = if command == StackCommand::BringToFront {
                [others, chosen].concat()
            } else {
                [chosen, others].concat()
            };
        }
        StackCommand::BringForward => {
            // From the topmost selected element down; each looks up to the next selected element
            // above it (not included) for the nearest unselected one it overlaps.
            for at in (0..next.len()).rev() {
                if !selected[next[at]] {
                    continue;
                }
                let mut to = None;
                for above in at + 1..next.len() {
                    if selected[next[above]] {
                        break;
                    }
                    if overlap(zone[next[at]], zone[next[above]]) {
                        to = Some(above);
                        break;
                    }
                }
                if let Some(to) = to {
                    let moved = next.remove(at);
                    next.insert(to, moved);
                }
            }
        }
        StackCommand::SendBackward => {
            // From the bottommost selected element up; each looks down to the next selected
            // element below it (not included) or the bottom of the free stack.
            for at in 0..next.len() {
                if !selected[next[at]] {
                    continue;
                }
                let mut to = None;
                for below in (0..at).rev() {
                    if selected[next[below]] {
                        break;
                    }
                    if overlap(zone[next[at]], zone[next[below]]) {
                        to = Some(below);
                        break;
                    }
                }
                if let Some(to) = to {
                    let moved = next.remove(at);
                    next.insert(to, moved);
                }
            }
        }
    }
    if next.iter().enumerate().all(|(i, j)| i == *j) {
        return None;
    }
    Some(next.into_iter().map(|i| zone[i].id.clone()).collect())
}

/// Which of the four commands would change the order for the selection (`stacking-order`,
/// design D6): the context menu disables the others.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(Tsify))]
#[serde(rename_all = "camelCase")]
pub struct StackCommands {
    pub bring_to_front: bool,
    pub bring_forward: bool,
    pub send_backward: bool,
    pub send_to_back: bool,
}

/// The availability of the four commands for `selection`.
pub fn available(doc: &Document, selection: &[ShapeId]) -> StackCommands {
    let can = |command| plan(doc, selection, command).is_some();
    StackCommands {
        bring_to_front: can(StackCommand::BringToFront),
        bring_forward: can(StackCommand::BringForward),
        send_backward: can(StackCommand::SendBackward),
        send_to_back: can(StackCommand::SendToBack),
    }
}

/// The normalisation of an opened page (design D9): the free elements after the unFIX elements,
/// each zone in the order of the file; with `legacy`, a file written before the free stack, the
/// free elements stable-sorted by the rank their kind had before.
pub fn normalise(doc: &mut Document, legacy: bool) {
    // The frames first, behind every other shape, whatever the file lists (frames, design D9).
    let (frames, rest): (Vec<Shape>, Vec<Shape>) = std::mem::take(&mut doc.shapes)
        .into_iter()
        .partition(|s| board_model::definition(&s.kind).is_some_and(|d| d.frame.is_some()));
    let (unfix, mut free): (Vec<Shape>, Vec<Shape>) = rest.into_iter().partition(|s| !is_free(s));
    if legacy {
        // `sort_by_key` is stable: each kind keeps the relative order of the file.
        free.sort_by_key(|s| board_model::definition(&s.kind).map_or(0, |d| d.legacy_layer));
    }
    doc.shapes = frames;
    doc.shapes.extend(unfix);
    doc.shapes.extend(free);
}

/// Spec `stacking-order`: "Bring to front and send to back move the selection to an end of the
/// free stack", "Bring forward and send backward pass the next overlapping free element" and "The
/// commands act on the free elements of the selection only".
#[cfg(test)]
mod tests {
    use super::*;
    use StackCommand::*;
    use board_model::{GroupId, KindId, Settings, Shape};

    fn shape(id: &str, kind: &str, b: (f64, f64, f64, f64)) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new(kind),
            parent: None,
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

    fn note(id: &str, x: f64, y: f64) -> Shape {
        shape(id, "postIt", (x, y, 100.0, 100.0))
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

    fn order(ids: &[&str]) -> Option<Vec<ShapeId>> {
        Some(sel(ids))
    }

    /// A connector through `points`, its box the box of the points (connectors-model, D13).
    fn line(id: &str, points: &[(f64, f64)]) -> Shape {
        let xs = points.iter().map(|p| p.0);
        let ys = points.iter().map(|p| p.1);
        let (x0, x1) = (
            xs.clone().fold(f64::INFINITY, f64::min),
            xs.fold(f64::NEG_INFINITY, f64::max),
        );
        let (y0, y1) = (
            ys.clone().fold(f64::INFINITY, f64::min),
            ys.fold(f64::NEG_INFINITY, f64::max),
        );
        let first = points[0];
        let last = points[points.len() - 1];
        let end = |p: (f64, f64)| board_model::End {
            x: p.0,
            y: p.1,
            shape: None,
            anchor: None,
        };
        let mut s = shape(id, "connector", (x0, y0, x1 - x0, y1 - y0));
        s.connector = Some(board_model::Connector {
            from: end(first),
            to: end(last),
            route: board_model::Route::Elbow,
            points: points.iter().map(|p| [p.0, p.1]).collect(),
            start_head: None,
            end_head: None,
            label_at: None,
            path: None,
            waypoints: None,
        });
        s
    }

    /// Spec `stacking-order`, "A connector takes its place in the free stack by its line": a
    /// connector overlaps a shape that its line crosses.
    #[test]
    fn a_connector_overlaps_a_shape_its_line_crosses() {
        let k = line("k", &[(0.0, 50.0), (300.0, 50.0)]);
        assert!(overlap(&k, &note("P", 100.0, 0.0)));
        assert!(overlap(&note("P", 100.0, 0.0), &k));
        // A line that lies inside the shape overlaps it too.
        let inside = line("i", &[(120.0, 20.0), (180.0, 20.0), (180.0, 80.0)]);
        assert!(overlap(&inside, &note("P", 100.0, 0.0)));
    }

    /// A line that only passes near a shape, its box over the shape, does not overlap it.
    #[test]
    fn a_connector_does_not_overlap_a_shape_its_line_passes_near() {
        // An L from (0, 0) to (300, 300): its box holds the Post-it at (100, 100), its line does not.
        let k = line("k", &[(0.0, 0.0), (300.0, 0.0), (300.0, 300.0)]);
        assert!(!overlap(&k, &note("P", 100.0, 100.0)));
        assert!(!overlap(&note("P", 100.0, 100.0), &k));
    }

    /// Two connectors overlap when their lines cross, not when only their boxes do.
    #[test]
    fn two_crossing_connectors_overlap() {
        let a = line("a", &[(0.0, 50.0), (300.0, 50.0)]);
        let b = line("b", &[(150.0, 0.0), (150.0, 300.0)]);
        assert!(overlap(&a, &b));
        let c = line("c", &[(0.0, 0.0), (300.0, 0.0), (300.0, 300.0)]);
        let d = line("d", &[(0.0, 100.0), (0.0, 300.0), (200.0, 300.0)]);
        assert!(!overlap(&c, &d));
    }

    /// Four Post-its that overlap one another, in the order A, B, C, D.
    fn four_overlapping() -> Vec<Shape> {
        vec![
            note("A", 0.0, 0.0),
            note("B", 10.0, 10.0),
            note("C", 20.0, 20.0),
            note("D", 30.0, 30.0),
        ]
    }

    #[test]
    fn bring_to_front_puts_the_selected_free_elements_on_top() {
        let d = doc(four_overlapping());
        assert_eq!(
            plan(&d, &sel(&["A", "C"]), BringToFront),
            order(&["B", "D", "A", "C"])
        );
        // The relative order of the selection is kept whatever the order of the selection.
        assert_eq!(
            plan(&d, &sel(&["C", "A"]), BringToFront),
            order(&["B", "D", "A", "C"])
        );
    }

    #[test]
    fn send_to_back_puts_the_selected_free_elements_at_the_bottom_of_the_free_stack() {
        let mut shapes = vec![shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0))];
        shapes.extend(four_overlapping());
        let d = doc(shapes);
        assert_eq!(
            plan(&d, &sel(&["B", "D"]), SendToBack),
            order(&["B", "D", "A", "C"])
        );
    }

    #[test]
    fn bring_to_front_on_the_topmost_free_element_changes_nothing() {
        let d = doc(four_overlapping());
        assert_eq!(plan(&d, &sel(&["D"]), BringToFront), None);
        assert_eq!(plan(&d, &sel(&["C", "D"]), BringToFront), None);
        assert_eq!(plan(&d, &sel(&["A"]), SendToBack), None);
        // Not at the top: it moves.
        assert_eq!(
            plan(&d, &sel(&["C"]), BringToFront),
            order(&["A", "B", "D", "C"])
        );
    }

    #[test]
    fn bring_forward_passes_the_next_free_element_that_overlaps() {
        // B does not overlap A, C does.
        let d = doc(vec![
            note("A", 0.0, 0.0),
            note("B", 500.0, 0.0),
            note("C", 50.0, 50.0),
        ]);
        assert_eq!(
            plan(&d, &sel(&["A"]), BringForward),
            order(&["B", "C", "A"])
        );
    }

    #[test]
    fn bring_forward_with_nothing_overlapping_above_changes_nothing() {
        let d = doc(vec![note("A", 0.0, 0.0), note("B", 500.0, 0.0)]);
        assert_eq!(plan(&d, &sel(&["A"]), BringForward), None);
        // The end commands do not look at the overlap.
        assert_eq!(plan(&d, &sel(&["A"]), BringToFront), order(&["B", "A"]));
    }

    #[test]
    fn send_backward_passes_the_next_free_element_that_overlaps() {
        // B does not overlap C, A does.
        let d = doc(vec![
            note("A", 50.0, 50.0),
            note("B", 500.0, 0.0),
            note("C", 0.0, 0.0),
        ]);
        assert_eq!(
            plan(&d, &sel(&["C"]), SendBackward),
            order(&["C", "A", "B"])
        );
    }

    #[test]
    fn send_backward_never_goes_below_an_unfix_element() {
        let d = doc(vec![
            shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            note("A", 0.0, 0.0),
            note("B", 50.0, 20.0),
        ]);
        assert_eq!(plan(&d, &sel(&["A"]), SendBackward), None);
        // B overlaps A: it passes A, and stops there, above the Crew bar.
        assert_eq!(plan(&d, &sel(&["B"]), SendBackward), order(&["B", "A"]));
    }

    #[test]
    fn bring_forward_keeps_the_order_of_a_multi_selection() {
        // C overlaps A and B, D overlaps neither.
        let d = doc(vec![
            note("A", 0.0, 0.0),
            note("B", 60.0, 0.0),
            note("C", 30.0, 50.0),
            note("D", 500.0, 0.0),
        ]);
        assert_eq!(
            plan(&d, &sel(&["A", "B"]), BringForward),
            order(&["C", "A", "B", "D"])
        );
    }

    #[test]
    fn send_backward_keeps_the_order_of_a_multi_selection() {
        // B overlaps C and D, A overlaps neither.
        let d = doc(vec![
            note("A", 500.0, 0.0),
            note("B", 30.0, 50.0),
            note("C", 0.0, 0.0),
            note("D", 60.0, 0.0),
        ]);
        assert_eq!(
            plan(&d, &sel(&["C", "D"]), SendBackward),
            order(&["A", "C", "D", "B"])
        );
    }

    #[test]
    fn a_rotated_post_it_overlaps_by_its_drawn_outline() {
        // The free text B lies right of the unturned box of A (x <= 200) but within the corner of
        // A turned by 45 degrees (|x - 100| + |y - 100| <= 141).
        let text = shape("B", "text", (205.0, 90.0, 60.0, 20.8));
        // The origin of a turned shape is its turned top left corner: the box of A turns about
        // its centre (100, 100).
        let origin =
            crate::rotation::origin_about(crate::geometry::pt(100.0, 100.0), 200.0, 200.0, 45.0);
        let mut turned = shape("A", "postIt", (origin.x, origin.y, 200.0, 200.0));
        turned.angle = Some(45.0);
        let d = doc(vec![turned.clone(), text.clone()]);
        assert_eq!(plan(&d, &sel(&["A"]), BringForward), order(&["B", "A"]));
        let unturned = Shape {
            x: 0.0,
            y: 0.0,
            angle: None,
            ..turned
        };
        let d = doc(vec![unturned, text]);
        assert_eq!(plan(&d, &sel(&["A"]), BringForward), None);
    }

    #[test]
    fn a_mixed_selection_reorders_its_free_elements_only() {
        let d = doc(vec![
            shape("V", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            shape("P", "crewPlatform", (0.0, 100.0, 452.0, 44.0)),
            note("A", 0.0, 0.0),
            note("B", 10.0, 10.0),
        ]);
        assert_eq!(plan(&d, &sel(&["V", "B"]), SendToBack), order(&["B", "A"]));
    }

    #[test]
    fn an_unfix_element_cannot_be_reordered() {
        let d = doc(vec![
            shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            shape("L", "crewBar", (10.0, 10.0, 452.0, 44.0)),
            note("P", 0.0, 0.0),
            note("Q", 10.0, 10.0),
        ]);
        for command in [BringToFront, BringForward, SendBackward, SendToBack] {
            assert_eq!(plan(&d, &sel(&["K"]), command), None, "{command:?}");
        }
        assert_eq!(plan(&d, &sel(&[]), BringToFront), None);
        // The Post-it beside it in the selection is reordered.
        assert_eq!(
            plan(&d, &sel(&["K", "P"]), BringToFront),
            order(&["Q", "P"])
        );
    }

    #[test]
    fn a_selected_group_reorders_its_free_elements() {
        let group = Some(GroupId::new("g1"));
        let mut post_it = note("P", 0.0, 0.0);
        post_it.group = group.clone();
        let mut crew = shape("K", "crewBar", (0.0, 200.0, 452.0, 44.0));
        crew.group = group;
        let mut d = doc(vec![
            crew,
            post_it,
            shape("T", "text", (10.0, 10.0, 200.0, 20.8)),
        ]);
        d.groups = vec![board_model::Group {
            id: GroupId::new("g1"),
            parent: None,
        }];
        // A selected group is the selection of all its shapes.
        assert_eq!(
            plan(&d, &sel(&["K", "P"]), BringToFront),
            order(&["T", "P"])
        );
    }

    #[test]
    fn touching_shapes_do_not_overlap() {
        let d = doc(vec![note("A", 0.0, 0.0), note("B", 100.0, 0.0)]);
        assert_eq!(plan(&d, &sel(&["A"]), BringForward), None);
        let d = doc(vec![note("A", 0.0, 0.0), note("B", 99.0, 0.0)]);
        assert_eq!(plan(&d, &sel(&["A"]), BringForward), order(&["B", "A"]));
    }

    // ------------------------------------- "An item of the context menu is disabled when it would
    // do nothing"

    fn all(value: bool) -> StackCommands {
        StackCommands {
            bring_to_front: value,
            bring_forward: value,
            send_backward: value,
            send_to_back: value,
        }
    }

    #[test]
    fn every_command_is_unavailable_for_a_selection_with_no_free_element() {
        let d = doc(vec![
            shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            note("A", 0.0, 0.0),
            note("B", 10.0, 10.0),
            note("C", 20.0, 20.0),
        ]);
        assert_eq!(available(&d, &sel(&["K"])), all(false));
        // The middle one of three overlapping Post-its can go every way.
        assert_eq!(available(&d, &sel(&["B"])), all(true));
    }

    #[test]
    fn front_and_forward_are_unavailable_on_the_topmost_free_element() {
        let d = doc(vec![note("A", 0.0, 0.0), note("B", 10.0, 10.0)]);
        assert_eq!(
            available(&d, &sel(&["B"])),
            StackCommands {
                bring_to_front: false,
                bring_forward: false,
                send_backward: true,
                send_to_back: true,
            }
        );
    }

    #[test]
    fn the_step_commands_are_unavailable_when_nothing_overlaps() {
        let d = doc(vec![
            note("A", 0.0, 0.0),
            note("B", 200.0, 0.0),
            note("C", 400.0, 0.0),
        ]);
        assert_eq!(
            available(&d, &sel(&["B"])),
            StackCommands {
                bring_to_front: true,
                bring_forward: false,
                send_backward: false,
                send_to_back: true,
            }
        );
    }

    #[test]
    fn nothing_is_available_without_a_selection() {
        let d = doc(four_overlapping());
        assert_eq!(available(&d, &[]), all(false));
        assert_eq!(available(&d, &sel(&["B"])), all(true));
    }

    // ------------------------------------------- "An older document opens drawn the same"

    fn ids(d: &Document) -> Vec<&str> {
        d.shapes.iter().map(|s| s.id.0.as_str()).collect()
    }

    #[test]
    fn normalise_partitions_the_free_elements_after_the_unfix_elements() {
        let mut d = doc(vec![
            note("P", 0.0, 0.0),
            shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            shape("T", "text", (0.0, 0.0, 200.0, 20.8)),
            shape("L", "crewPlatform", (0.0, 100.0, 452.0, 44.0)),
        ]);
        normalise(&mut d, false);
        assert_eq!(ids(&d), ["K", "L", "P", "T"]);
    }

    #[test]
    fn normalise_sorts_the_free_elements_by_their_former_rank_only_for_an_older_document() {
        let shapes = vec![
            shape("K", "crewBar", (0.0, 0.0, 452.0, 44.0)),
            shape("T", "text", (0.0, 0.0, 200.0, 20.8)),
            shape("I1", "image", (0.0, 0.0, 200.0, 200.0)),
            note("P", 0.0, 0.0),
            shape("I2", "image", (0.0, 0.0, 200.0, 200.0)),
            shape("C", "card", (0.0, 0.0, 200.0, 214.0)),
        ];
        let mut older = doc(shapes.clone());
        normalise(&mut older, true);
        // Images and cards (90) first, in the order of the file, then the Post-it, then the text.
        assert_eq!(ids(&older), ["K", "I1", "I2", "C", "P", "T"]);
        let mut current = doc(shapes);
        normalise(&mut current, false);
        assert_eq!(ids(&current), ["K", "T", "I1", "P", "I2", "C"]);
    }
}

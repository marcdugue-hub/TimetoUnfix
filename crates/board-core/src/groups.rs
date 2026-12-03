//! The rules of the groups: the chain of a shape, the shapes below a group, the unit and the
//! level of a selection, and the normalization that keeps every group at two children (design
//! D2 and D3).
//!
//! Pure, like `compose.rs`: it reads a document and knows nothing about the editor, the history,
//! the gesture state or the palette.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Group, GroupId, ShapeId};

/// A unit of the selection: a group (a selected group, outermost or descended inner) or a shape
/// when it belongs to no wholly selected group.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub enum Unit {
    Shape(ShapeId),
    Group(GroupId),
}

/// The groups a shape belongs to, from the outermost to the innermost; empty when it is in none.
/// A group pointer that names no group of the document stops the chain, so the arithmetic never
/// loops on faulty data.
pub fn chain(doc: &Document, shape: &ShapeId) -> Vec<GroupId> {
    let mut chain = Vec::new();
    let Some(found) = doc.find(shape) else {
        return chain;
    };
    let mut current = found.group.clone();
    while let Some(id) = current {
        let Some(group) = doc.groups.iter().find(|g| g.id == id) else {
            break;
        };
        if chain.contains(&id) {
            break;
        }
        chain.push(id.clone());
        current = group.parent.clone();
    }
    chain.reverse();
    chain
}

/// Every shape below a group, its subgroups included.
pub fn shapes_of(doc: &Document, group: &GroupId) -> BTreeSet<ShapeId> {
    doc.shapes
        .iter()
        .filter(|s| s.group.as_ref().is_some_and(|g| is_below(doc, g, group)))
        .map(|s| s.id.clone())
        .collect()
}

/// True when `group` is `ancestor` or one of its descendants.
fn is_below(doc: &Document, group: &GroupId, ancestor: &GroupId) -> bool {
    let mut current = Some(group.clone());
    let mut seen = BTreeSet::new();
    while let Some(id) = current {
        if &id == ancestor {
            return true;
        }
        if !seen.insert(id.clone()) {
            return false;
        }
        current = doc
            .groups
            .iter()
            .find(|g| g.id == id)
            .and_then(|g| g.parent.clone());
    }
    false
}

/// The outermost group of a shape.
pub fn outermost(doc: &Document, shape: &ShapeId) -> Option<GroupId> {
    chain(doc, shape).into_iter().next()
}

/// The largest group of the chain of `shape` whose every shape is selected: the unit group. It is
/// the outermost group of a plain click, an inner group once the click went down to it, and nothing
/// when the selection holds part of a group only (design D2).
pub fn unit_group(doc: &Document, selection: &[ShapeId], shape: &ShapeId) -> Option<GroupId> {
    let selected: BTreeSet<&ShapeId> = selection.iter().collect();
    chain(doc, shape).into_iter().find(|group| {
        let below = shapes_of(doc, group);
        !below.is_empty() && below.iter().all(|id| selected.contains(id))
    })
}

/// The unit of a shape in a selection: its unit group, or the shape itself when no group of its
/// chain is wholly selected.
pub fn unit(doc: &Document, selection: &[ShapeId], shape: &ShapeId) -> Unit {
    match unit_group(doc, selection, shape) {
        Some(group) => Unit::Group(group),
        None => Unit::Shape(shape.clone()),
    }
}

/// The units of a selection, in selection order, deduplicated.
pub fn units(doc: &Document, selection: &[ShapeId]) -> Vec<Unit> {
    let mut found = Vec::new();
    for id in selection {
        if doc.find(id).is_none() {
            continue;
        }
        let unit = unit(doc, selection, id);
        if !found.contains(&unit) {
            found.push(unit);
        }
    }
    found
}

/// The selected groups: the unit group of every selected shape, deduplicated, in selection order.
/// An outermost group or the inner group a click went down to, never both and never its own
/// children (design D2).
pub fn selected_groups(doc: &Document, selection: &[ShapeId]) -> Vec<GroupId> {
    let mut found = Vec::new();
    for id in selection {
        if doc.find(id).is_none() {
            continue;
        }
        if let Some(group) = unit_group(doc, selection, id)
            && !found.contains(&group)
        {
            found.push(group);
        }
    }
    found
}

/// The unit a shape belongs to when it is taken as a whole: its outermost group, or the shape
/// itself when it is in none. Used by a click and by a region selection.
pub fn unit_of_outermost(doc: &Document, shape: &ShapeId) -> Unit {
    match outermost(doc, shape) {
        Some(group) => Unit::Group(group),
        None => Unit::Shape(shape.clone()),
    }
}

/// The shapes of a unit, in paint order.
pub fn ids_of(doc: &Document, unit: &Unit) -> Vec<ShapeId> {
    match unit {
        Unit::Group(group) => shapes_in_order(doc, group),
        Unit::Shape(id) => vec![id.clone()],
    }
}

/// The box that holds every shape of a unit, as `(x, y, w, h)`, or nothing when the document
/// holds no shape of it.
pub fn unit_bounds(doc: &Document, unit: &Unit) -> Option<(f64, f64, f64, f64)> {
    let ids = ids_of(doc, unit);
    let shapes: Vec<&board_model::Shape> =
        doc.shapes.iter().filter(|s| ids.contains(&s.id)).collect();
    // Every shape counts for the axis-aligned box of its turned outline (spec `rotation`, design
    // D7): the box of a shape that carries no angle.
    let bounds = shapes
        .iter()
        .map(|s| crate::editor::turned_bounds(s))
        .reduce(crate::guides::union)?;
    Some((
        bounds.min_x,
        bounds.min_y,
        bounds.max_x - bounds.min_x,
        bounds.max_y - bounds.min_y,
    ))
}

/// The ids of the shapes below a group, in paint order: the selection a click on the group gives.
pub fn shapes_in_order(doc: &Document, group: &GroupId) -> Vec<ShapeId> {
    doc.shapes
        .iter()
        .filter(|s| s.group.as_ref().is_some_and(|g| is_below(doc, g, group)))
        .map(|s| s.id.clone())
        .collect()
}

/// The selection a click on `shape` gives (design D2, the level rule). Let `C` be the chain of the
/// shape and `S` the selection: when `S` is exactly the shapes of one group `gi` of `C`, the click
/// goes down one level — the shapes of `g(i+1)`, or the shape alone at the last level; otherwise it
/// selects the whole outermost group, or the shape alone when it is in none.
pub fn click_selection(doc: &Document, selection: &[ShapeId], shape: &ShapeId) -> Vec<ShapeId> {
    let chain = chain(doc, shape);
    let selected: BTreeSet<&ShapeId> = selection.iter().collect();
    for (i, group) in chain.iter().enumerate() {
        let below = shapes_of(doc, group);
        if below.len() == selected.len() && below.iter().all(|id| selected.contains(id)) {
            return match chain.get(i + 1) {
                Some(inner) => shapes_in_order(doc, inner),
                None => vec![shape.clone()],
            };
        }
    }
    match chain.first() {
        Some(outer) => shapes_in_order(doc, outer),
        None => vec![shape.clone()],
    }
}

/// Normalizes the groups of a document and says whether it changed something (design D3): a shape
/// whose group is unknown loses it, a group whose parent is unknown becomes a root, a cycle of
/// parents is cut, and a group left with fewer than two children is dissolved, its children taking
/// its place. Idempotent; no shape moves and the paint order is untouched.
pub fn normalize(doc: &mut Document) -> bool {
    let mut changed = false;
    let known: BTreeSet<GroupId> = doc.groups.iter().map(|g| g.id.clone()).collect();
    for shape in &mut doc.shapes {
        if shape.group.as_ref().is_some_and(|g| !known.contains(g)) {
            shape.group = None;
            changed = true;
        }
    }
    for group in &mut doc.groups {
        if group.parent.as_ref().is_some_and(|p| !known.contains(p)) {
            group.parent = None;
            changed = true;
        }
    }
    changed |= cut_cycles(doc);
    loop {
        let counts = child_counts(doc);
        let short = doc
            .groups
            .iter()
            .find(|g| counts.get(&g.id).copied().unwrap_or(0) < 2)
            .map(|g| g.id.clone());
        let Some(id) = short else { break };
        changed |= remove_group(doc, &id);
    }
    changed
}

/// Cuts every cycle of parents: walking the groups in document order, the first group whose parent
/// chain comes back to it loses its parent.
fn cut_cycles(doc: &mut Document) -> bool {
    let mut cut = Vec::new();
    for (index, group) in doc.groups.iter().enumerate() {
        let mut current = group.parent.clone();
        let mut seen = BTreeSet::new();
        while let Some(id) = current {
            if id == group.id || !seen.insert(id.clone()) {
                cut.push(index);
                break;
            }
            current = doc
                .groups
                .iter()
                .find(|g| g.id == id)
                .and_then(|g| g.parent.clone());
        }
    }
    for index in &cut {
        doc.groups[*index].parent = None;
    }
    !cut.is_empty()
}

/// The direct children of every group: the shapes that point to it and the groups whose parent it
/// is.
fn child_counts(doc: &Document) -> BTreeMap<GroupId, usize> {
    let mut counts: BTreeMap<GroupId, usize> =
        doc.groups.iter().map(|g| (g.id.clone(), 0)).collect();
    for shape in &doc.shapes {
        if let Some(group) = &shape.group {
            *counts.entry(group.clone()).or_default() += 1;
        }
    }
    for group in &doc.groups {
        if let Some(parent) = &group.parent {
            *counts.entry(parent.clone()).or_default() += 1;
        }
    }
    counts
}

/// Removes one group and gives each of its direct children the place of the group: a shape gets
/// the group of the removed group, a child group its parent. One level only; normalization makes
/// the rest of the repair.
pub fn remove_group(doc: &mut Document, id: &GroupId) -> bool {
    let Some(index) = doc.groups.iter().position(|g| &g.id == id) else {
        return false;
    };
    let removed: Group = doc.groups.remove(index);
    for shape in &mut doc.shapes {
        if shape.group.as_ref() == Some(id) {
            shape.group = removed.parent.clone();
        }
    }
    for group in &mut doc.groups {
        if group.parent.as_ref() == Some(id) {
            group.parent = removed.parent.clone();
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use board_model::{KindId, Settings, Shape};

    fn shape(id: &str, group: Option<&str>) -> Shape {
        Shape {
            id: ShapeId::new(id),
            kind: KindId::new("crewBar"),
            parent: None,
            x: 0.0,
            y: 0.0,
            w: 100.0,
            h: 40.0,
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
            group: group.map(GroupId::new),
        }
    }

    fn group(id: &str, parent: Option<&str>) -> Group {
        Group {
            id: GroupId::new(id),
            parent: parent.map(GroupId::new),
        }
    }

    fn doc(shapes: Vec<Shape>, groups: Vec<Group>) -> Document {
        Document {
            shapes,
            settings: Settings::default(),
            groups,
            ..Document::default()
        }
    }

    fn sel(ids: &[&str]) -> Vec<ShapeId> {
        ids.iter().map(|s| ShapeId::new(s)).collect()
    }

    fn id(id: &str) -> GroupId {
        GroupId::new(id)
    }

    /// `o` (outer) holds `i` (inner) and a Turf; `i` holds two bars `a` and `b`.
    fn nested() -> Document {
        doc(
            vec![
                shape("a", Some("i")),
                shape("b", Some("i")),
                shape("t", Some("o")),
            ],
            vec![group("o", None), group("i", Some("o"))],
        )
    }

    // ------------------------------------------------------------ the chain and the shapes

    #[test]
    fn a_shape_in_no_group_has_an_empty_chain() {
        let d = doc(vec![shape("a", None)], vec![]);
        assert!(chain(&d, &ShapeId::new("a")).is_empty());
        assert_eq!(outermost(&d, &ShapeId::new("a")), None);
    }

    #[test]
    fn the_chain_goes_from_the_outermost_to_the_innermost() {
        let d = nested();
        assert_eq!(chain(&d, &ShapeId::new("a")), vec![id("o"), id("i")]);
        assert_eq!(chain(&d, &ShapeId::new("t")), vec![id("o")]);
        assert_eq!(outermost(&d, &ShapeId::new("a")), Some(id("o")));
    }

    #[test]
    fn the_shapes_of_a_group_include_its_subgroups() {
        let d = nested();
        let all = shapes_of(&d, &id("o"));
        assert_eq!(all, sel(&["a", "b", "t"]).into_iter().collect());
        let inner = shapes_of(&d, &id("i"));
        assert_eq!(inner, sel(&["a", "b"]).into_iter().collect());
        let in_order = shapes_in_order(&d, &id("o"));
        assert_eq!(in_order, sel(&["a", "b", "t"]));
    }

    // ------------------------------------------------------------ the unit

    #[test]
    fn the_unit_group_is_the_largest_wholly_selected_group() {
        let d = nested();
        let all = sel(&["a", "b", "t"]);
        assert_eq!(unit_group(&d, &all, &ShapeId::new("a")), Some(id("o")));
        let inner = sel(&["a", "b"]);
        assert_eq!(unit_group(&d, &inner, &ShapeId::new("a")), Some(id("i")));
        let alone = sel(&["a"]);
        assert_eq!(unit_group(&d, &alone, &ShapeId::new("a")), None);
    }

    #[test]
    fn a_unit_is_its_group_or_the_shape_alone() {
        let d = nested();
        let all = sel(&["a", "b", "t"]);
        assert_eq!(unit(&d, &all, &ShapeId::new("t")), Unit::Group(id("o")));
        assert_eq!(
            unit(&d, &sel(&["a"]), &ShapeId::new("a")),
            Unit::Shape(ShapeId::new("a"))
        );
    }

    #[test]
    fn the_units_are_deduplicated_in_selection_order() {
        let d = nested();
        let all = sel(&["t", "a", "b"]);
        assert_eq!(units(&d, &all), vec![Unit::Group(id("o"))]);
        assert_eq!(
            units(&d, &sel(&["t"])),
            vec![Unit::Shape(ShapeId::new("t"))]
        );
    }

    #[test]
    fn only_the_innermost_wholly_selected_group_is_a_selected_group() {
        let d = nested();
        let all = sel(&["a", "b", "t"]);
        assert_eq!(selected_groups(&d, &all), vec![id("o")]);
        let inner = sel(&["a", "b"]);
        assert_eq!(selected_groups(&d, &inner), vec![id("i")]);
        assert!(selected_groups(&d, &sel(&["a"])).is_empty());
    }

    // ------------------------------------------------------------ the level of a click

    #[test]
    fn a_plain_click_selects_the_whole_outermost_group() {
        let d = nested();
        assert_eq!(
            click_selection(&d, &[], &ShapeId::new("a")),
            sel(&["a", "b", "t"])
        );
        // A selection that is not exactly one group of the chain falls back to the outermost.
        assert_eq!(
            click_selection(&d, &sel(&["a"]), &ShapeId::new("b")),
            sel(&["a", "b", "t"])
        );
        // A multi-selection that happens to hold the whole group too.
        assert_eq!(
            click_selection(&d, &sel(&["a", "b", "t", "x"]), &ShapeId::new("a")),
            sel(&["a", "b", "t"])
        );
    }

    #[test]
    fn a_click_inside_a_selected_group_goes_down_one_level() {
        let d = nested();
        let all = sel(&["a", "b", "t"]);
        assert_eq!(
            click_selection(&d, &all, &ShapeId::new("a")),
            sel(&["a", "b"])
        );
        let inner = sel(&["a", "b"]);
        assert_eq!(click_selection(&d, &inner, &ShapeId::new("a")), sel(&["a"]));
    }

    #[test]
    fn a_shape_in_no_group_is_selected_alone() {
        let d = doc(vec![shape("a", None)], vec![]);
        assert_eq!(click_selection(&d, &[], &ShapeId::new("a")), sel(&["a"]));
    }

    // ------------------------------------------------------------ normalization

    #[test]
    fn a_shape_pointing_to_an_unknown_group_loses_it() {
        let mut d = doc(vec![shape("a", Some("nope"))], vec![]);
        assert!(normalize(&mut d));
        assert_eq!(d.shapes[0].group, None);
        assert!(d.groups.is_empty());
        assert!(!normalize(&mut d), "idempotent");
    }

    #[test]
    fn an_unknown_parent_makes_a_root() {
        let mut d = doc(
            vec![shape("a", Some("g")), shape("b", Some("g"))],
            vec![group("g", Some("gone"))],
        );
        assert!(normalize(&mut d));
        assert_eq!(d.groups[0].parent, None);
        assert_eq!(d.shapes[0].group, Some(id("g")));
    }

    #[test]
    fn a_cycle_of_two_groups_is_cut() {
        let mut d = doc(
            vec![
                shape("a", Some("g0")),
                shape("b", Some("g1")),
                shape("c", Some("g1")),
            ],
            vec![group("g0", Some("g1")), group("g1", Some("g0"))],
        );
        assert!(normalize(&mut d));
        let parents: Vec<Option<GroupId>> = d.groups.iter().map(|g| g.parent.clone()).collect();
        assert!(
            parents.iter().filter(|p| p.is_some()).count() < 2,
            "a cycle is cut: {parents:?}"
        );
        for g in &d.groups {
            let mut current = g.parent.clone();
            let mut seen = BTreeSet::new();
            while let Some(id) = current {
                assert!(seen.insert(id.clone()), "no group is its own ancestor");
                current = d
                    .groups
                    .iter()
                    .find(|x| x.id == id)
                    .and_then(|x| x.parent.clone());
            }
        }
    }

    #[test]
    fn a_cycle_of_three_groups_is_cut() {
        let mut d = doc(
            vec![
                shape("a", Some("g0")),
                shape("b", Some("g1")),
                shape("c", Some("g2")),
            ],
            vec![
                group("g0", Some("g1")),
                group("g1", Some("g2")),
                group("g2", Some("g0")),
            ],
        );
        assert!(normalize(&mut d));
        for g in &d.groups {
            let mut current = g.parent.clone();
            let mut seen = BTreeSet::from([g.id.clone()]);
            while let Some(id) = current {
                assert!(seen.insert(id.clone()), "no group is its own ancestor");
                current = d
                    .groups
                    .iter()
                    .find(|x| x.id == id)
                    .and_then(|x| x.parent.clone());
            }
        }
    }

    #[test]
    fn a_group_of_one_child_is_dissolved_and_its_child_promoted() {
        let mut d = doc(
            vec![
                shape("a", Some("i")),
                shape("b", Some("i")),
                shape("c", Some("i")),
                shape("x", Some("o")),
            ],
            vec![group("o", None), group("i", Some("o"))],
        );
        // `o` holds `i` and `x`; remove `x` so that `o` falls to one child.
        d.shapes.retain(|s| s.id != ShapeId::new("x"));
        assert!(normalize(&mut d));
        assert_eq!(d.groups, vec![group("i", None)]);
        assert!(d.shapes.iter().all(|s| s.group == Some(id("i"))));
    }

    #[test]
    fn an_empty_group_is_removed() {
        let mut d = doc(vec![shape("a", None)], vec![group("o", None)]);
        assert!(normalize(&mut d));
        assert!(d.groups.is_empty());
    }

    #[test]
    fn normalization_cascades_through_two_groups() {
        let mut d = doc(
            vec![
                shape("a", Some("i")),
                shape("b", Some("i")),
                shape("x", Some("o")),
            ],
            vec![group("o", None), group("i", Some("o"))],
        );
        // `o` holds `i` and `x`; deleting `x` leaves `o` with one child, which promotes `i`.
        d.shapes.retain(|s| s.id != ShapeId::new("x"));
        assert!(normalize(&mut d));
        assert_eq!(d.groups, vec![group("i", None)]);
        assert!(!normalize(&mut d), "idempotent");
        assert_eq!(d.groups, vec![group("i", None)]);
    }

    #[test]
    fn normalization_moves_no_shape_and_keeps_the_paint_order() {
        let mut d = nested();
        let before: Vec<(ShapeId, f64, f64)> =
            d.shapes.iter().map(|s| (s.id.clone(), s.x, s.y)).collect();
        normalize(&mut d);
        let after: Vec<(ShapeId, f64, f64)> =
            d.shapes.iter().map(|s| (s.id.clone(), s.x, s.y)).collect();
        assert_eq!(before, after);
    }
}

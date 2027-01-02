//! The containment tree: who contains whom, and which Base a shape belongs to. It interprets the
//! data of the model, so it lives in the behavior layer and not in `board-model` (foundations,
//! design D1; nested-containment, design D2).
//!
//! The tree lives in `Shape.parent` alone: the definition of a kind says whether it may contain
//! and whether it may be contained, and the parent always comes earlier in the paint order, so the
//! graph is acyclic by construction and a descendant is always later than its ancestor.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Family, HitArea, Role, Shape, ShapeId, TextSpec, definition};

use crate::editor::shape_polygon;
use crate::geometry::{Pt, point_in_convex};

/// The layer rank of the avatars (`docs/business_needs/unfix/02-lire-le-schema.md`, L8): where a marker is drawn, in
/// front of the Bases, because it plays the role of a member (spec `base-marker`).
const AVATAR_LAYER: u8 = 80;

/// The role of a shape, from its definition. A kind with no definition is a data error that the
/// entry points refuse; it is treated as free here so that the rules never panic.
pub fn role_of(shape: &Shape) -> Role {
    definition(&shape.kind).map_or(
        Role {
            contains: false,
            contained: false,
            hit: HitArea::Surface,
            peer: false,
            footprint: true,
        },
        |d| d.role,
    )
}

/// The marker part of the definition of the shape, when the kind has one.
fn marker_spec(shape: &Shape) -> Option<board_model::MarkerSpec> {
    definition(&shape.kind).and_then(|d| d.marker)
}

/// True when a shape of a kind with a marker part has its box under the threshold of its kind: a
/// Base that belongs to another Base (spec `base-marker`, design D1). The mode is read from the
/// box and never stored.
pub fn is_marker(shape: &Shape) -> bool {
    marker_spec(shape).is_some_and(|m| shape.w < m.threshold || shape.h < m.threshold)
}

/// The role a shape plays: the one of its definition, or a member's for a marker, which contains
/// nothing, is contained like an avatar and leaves the footprint (design D2). Every rule reads this
/// one, never the key of a kind.
pub fn effective_role(shape: &Shape) -> Role {
    if is_marker(shape) {
        Role {
            contains: false,
            contained: true,
            hit: HitArea::Outline,
            peer: false,
            // A marker adds nothing to the footprint of the Base it belongs to (base-marker).
            footprint: false,
        }
    } else {
        role_of(shape)
    }
}

/// The rank a shape takes in the paint order: the one of its definition, or the avatars' for a
/// marker, so that a marker is drawn in front of the Bases (design D2).
pub fn effective_layer(shape: &Shape) -> u8 {
    if is_marker(shape) {
        AVATAR_LAYER
    } else {
        definition(&shape.kind).map_or(0, |d| d.layer)
    }
}

/// True when the shape is a free element of `stacking-order`: its effective layer is the rank of
/// the free stack, so a marker (the avatars' rank) is an unFIX element (design D1).
pub fn is_free(shape: &Shape) -> bool {
    effective_layer(shape) == board_model::definitions::FREE_LAYER
}

/// The text part a shape is drawn and measured with: the label of its kind, or the name below the
/// ring of a marker (spec `base-marker`, design D5).
pub fn text_spec(shape: &Shape) -> Option<TextSpec> {
    if let Some(marker) = marker_spec(shape)
        && is_marker(shape)
    {
        return Some(marker.text);
    }
    definition(&shape.kind).and_then(|d| d.text)
}

/// True when the shapes drawn inside the shape, in front of it, are contained by it.
pub fn contains(shape: &Shape) -> bool {
    effective_role(shape).contains
}

/// True when the shape may be given a parent. The Post-it cannot: it follows nobody.
pub fn contained(shape: &Shape) -> bool {
    effective_role(shape).contained
}

/// True when the shape is a Base: the only kind hit by its closed outline, with a footprint of its
/// own. The family, not `contains`, says it: a Turf contains too and is no Base. A marker is not a
/// Base for any rule: it owns no footprint and may overlap any Base (spec `base-non-overlap`).
pub fn is_base(shape: &Shape) -> bool {
    definition(&shape.kind).is_some_and(|d| d.family == Family::Base) && !is_marker(shape)
}

/// True when the shape adds its box to the footprint of the Base it belongs to (B2): every shape
/// but a marker and a kind whose definition says it leaves the footprint, the Investment Horizon
/// stars (spec `base-non-overlap`; investment-stars, design D4). One test for both cases.
pub fn in_footprint(shape: &Shape) -> bool {
    effective_role(shape).footprint
}

/// The parent a shape at `center` takes: the last shape of the paint order that lies before
/// `index`, whose definition contains, and whose outline holds the center. Never the shape itself
/// (it is not before its own index) nor one of its descendants (they come after it).
pub fn parent_for(doc: &Document, index: usize, center: Pt) -> Option<ShapeId> {
    doc.shapes
        .iter()
        .take(index.min(doc.shapes.len()))
        .rfind(|s| contains(s) && point_in_convex(center, &shape_polygon(s)))
        .map(|s| s.id.clone())
}

/// The shapes whose parent is `id`, at any kind, in paint order.
pub fn children_of<'a>(doc: &'a Document, id: &'a ShapeId) -> impl Iterator<Item = &'a Shape> + 'a {
    doc.shapes
        .iter()
        .filter(move |s| s.parent.as_ref() == Some(id))
}

/// The shapes a shape contains, at every depth, in paint order.
pub fn descendants_of<'a>(doc: &'a Document, id: &ShapeId) -> impl Iterator<Item = &'a Shape> + 'a {
    let root = id.clone();
    let index = index_of(doc);
    let children = children_index(doc, &index);
    let mut found: Vec<usize> = Vec::new();
    let mut seen: BTreeSet<usize> = BTreeSet::new();
    if let Some(&start) = index.get(&root) {
        let mut stack = vec![start];
        while let Some(at) = stack.pop() {
            for &child in children.get(&at).map(Vec::as_slice).unwrap_or_default() {
                // A parent always comes earlier in the paint order, so a cycle can only come from
                // a hand-edited file; the visited set keeps this walk finite anyway.
                if seen.insert(child) {
                    found.push(child);
                    stack.push(child);
                }
            }
        }
        found.sort_unstable();
    }
    // The ids are those of the document, and every index is in it: the filter cannot drop one.
    found.into_iter().filter_map(move |i| doc.shapes.get(i))
}

/// The union of `ids` and of everything those shapes contain, in paint order.
pub fn closure(doc: &Document, ids: &BTreeSet<ShapeId>) -> BTreeSet<ShapeId> {
    let mut out: BTreeSet<ShapeId> = BTreeSet::new();
    for id in ids {
        if doc.find(id).is_some() {
            out.insert(id.clone());
        }
        out.extend(descendants_of(doc, id).map(|s| s.id.clone()));
    }
    out
}

/// What a moved shape carries and what it leaves in place (crews-stay-on-move, design D2): its
/// descendants from the top, where a Crew or a Forum cuts every Crew and Forum below it, with the
/// whole subtree of each. A Turf, a Base and the others cut nothing. The cut is by the root, at any
/// depth: below a Turf that a Forum holds, a Crew still stays.
struct Walk {
    /// Every descendant the root carries.
    carried: BTreeSet<ShapeId>,
    /// The tops of the cut subtrees: the Crews and Forums left in place, whose parent is carried.
    cut: BTreeSet<ShapeId>,
}

fn walk(doc: &Document, root: &ShapeId) -> Walk {
    let mut out = Walk {
        carried: BTreeSet::new(),
        cut: BTreeSet::new(),
    };
    let index = index_of(doc);
    let Some(&start) = index.get(root) else {
        return out;
    };
    let children = children_index(doc, &index);
    let root_is_peer = effective_role(&doc.shapes[start]).peer;
    let mut seen: BTreeSet<usize> = BTreeSet::from([start]);
    let mut stack = vec![start];
    while let Some(at) = stack.pop() {
        for &child in children.get(&at).map(Vec::as_slice).unwrap_or_default() {
            // The visited set keeps the walk finite on a hand-edited file with a cycle.
            if !seen.insert(child) {
                continue;
            }
            let shape = &doc.shapes[child];
            if root_is_peer && effective_role(shape).peer {
                out.cut.insert(shape.id.clone());
            } else {
                out.carried.insert(shape.id.clone());
                stack.push(child);
            }
        }
    }
    out
}

/// The shapes a moved shape carries, below it: its descendants, except the Crews and Forums that
/// a Crew or a Forum leaves in place and everything those hold.
pub fn carried_descendants(doc: &Document, root: &ShapeId) -> BTreeSet<ShapeId> {
    walk(doc, root).carried
}

/// The shapes that move when `roots` move: the roots that exist (a selected shape always moves)
/// and what each carries, the union over every root (crews-stay-on-move, design D2). A Base or a
/// Turf root carries its whole subtree, so a Crew selected with its Base is carried by the Base.
pub fn carried_by(doc: &Document, roots: &BTreeSet<ShapeId>) -> BTreeSet<ShapeId> {
    let mut out: BTreeSet<ShapeId> = BTreeSet::new();
    for root in roots {
        if doc.find(root).is_some() {
            out.insert(root.clone());
            out.extend(walk(doc, root).carried);
        }
    }
    out
}

/// The Crews and Forums that a move of `roots` leaves in place: the tops of the subtrees the roots
/// cut, that no root carries and that are not moved themselves (design D3). Their parent is a
/// shape that moved, so it is the only stale parent of the move.
pub fn left_behind(doc: &Document, roots: &BTreeSet<ShapeId>) -> BTreeSet<ShapeId> {
    let moved = carried_by(doc, roots);
    roots
        .iter()
        .flat_map(|root| walk(doc, root).cut)
        .filter(|id| !moved.contains(id))
        .collect()
}

/// Recomputes the parent of every shape that can be contained from the place it holds, from the
/// bottom of the paint order to the top: the rule of "Membership of a created shape". Called once
/// when a document is opened, in memory only (nested-containment, design D3.4). A parent that
/// names an unknown shape, or that does not follow the rule, is simply replaced.
pub fn recompute_parents(doc: &mut Document) {
    for index in 0..doc.shapes.len() {
        let shape = &doc.shapes[index];
        let parent = if contained(shape) {
            let center = Pt {
                x: shape.x + shape.w / 2.0,
                y: shape.y + shape.h / 2.0,
            };
            parent_for(doc, index, center)
        } else {
            None
        };
        doc.shapes[index].parent = parent;
    }
}

/// The Base a shape belongs to: the shape itself when it is a Base, the nearest Base ancestor
/// otherwise, none when it has no Base ancestor. A marker is no Base: it belongs to the Base above
/// it like a member, and a marker with no Base above it owns nothing.
pub fn base_owner(doc: &Document, shape: &Shape) -> Option<ShapeId> {
    let mut current = shape;
    let mut steps = 0;
    loop {
        if is_base(current) {
            return Some(current.id.clone());
        }
        let parent = current.parent.as_ref()?;
        current = doc.find(parent)?;
        // A hand-edited file could hold a cycle of parents; the paint order bounds its length.
        steps += 1;
        if steps > doc.shapes.len() {
            return None;
        }
    }
}

/// The minimum size of a shape in document units: the minimum of its kind, raised to the threshold
/// of its marker when it is a Base that holds at least one shape — a member, a Turf, a Crew or any
/// shape it contains, at any depth — so that a Base that carries a shape never becomes a marker
/// and no shape ever leaves it that way (spec `base-marker`, design D4).
pub fn minimum_size(doc: &Document, shape: &Shape) -> (f64, f64) {
    let Some(spec) = definition(&shape.kind).and_then(|d| d.resize) else {
        return (0.0, 0.0);
    };
    let threshold = definition(&shape.kind)
        .filter(|d| d.family == Family::Base)
        .and_then(|d| d.marker)
        .filter(|_| descendants_of(doc, &shape.id).next().is_some())
        .map_or(0.0, |m| m.threshold);
    (spec.min_w.max(threshold), spec.min_h.max(threshold))
}

/// The index a shape of `layer` takes in the paint order, among the shapes of `doc` other than
/// `skip`: in front of every shape whose effective layer is the same or lower, behind every higher
/// — the rule of the creation of a shape, read on the effective layer (design D3).
pub fn layer_index(doc: &Document, skip: Option<&ShapeId>, layer: u8) -> usize {
    let mut index = 0;
    let mut found = 0;
    for shape in &doc.shapes {
        if skip == Some(&shape.id) {
            continue;
        }
        if effective_layer(shape) <= layer {
            found = index + 1;
        }
        index += 1;
    }
    found
}

/// Moves a shape to the place its effective layer gives it, and returns the move in the paint order
/// as the indexes of the array before and after, or `None` when it is already there.
pub fn place_by_effective_layer(doc: &mut Document, id: &ShapeId) -> Option<(usize, usize)> {
    let from = doc.shapes.iter().position(|s| &s.id == id)?;
    let layer = effective_layer(&doc.shapes[from]);
    let to = layer_index(doc, Some(id), layer);
    if to == from {
        return None;
    }
    let shape = doc.shapes.remove(from);
    doc.shapes.insert(to.min(doc.shapes.len()), shape);
    Some((from, to))
}

/// The place in the paint order and the parent a shape takes when its mode changed (design D3): the
/// index of its effective layer and the topmost container below its centre. Returns the move in the
/// paint order, when it changed.
pub fn settle_mode(doc: &mut Document, id: &ShapeId) -> Option<(usize, usize)> {
    let moved = place_by_effective_layer(doc, id);
    let index = doc.shapes.iter().position(|s| &s.id == id)?;
    let shape = &doc.shapes[index];
    let center = Pt {
        x: shape.x + shape.w / 2.0,
        y: shape.y + shape.h / 2.0,
    };
    let parent = if contained(shape) {
        parent_for(doc, index, center)
    } else {
        None
    };
    doc.shapes[index].parent = parent;
    moved
}

/// Sets a marker to the size of its definition around the center of its box, and returns true
/// when the box changed. A marker at rest is always a circle of `MarkerSpec.size`; the live box of
/// a gesture may be an oval, and this is called when the gesture ends and when a file is opened
/// (spec `base-marker`, "A marker is always a circle of 64 by 64"; design D1). A shape that is not
/// a marker, or that has no marker part, is left alone.
pub fn snap_marker(doc: &mut Document, id: &ShapeId) -> bool {
    let Some(shape) = doc.find_mut(id) else {
        return false;
    };
    let Some(spec) = marker_spec(shape) else {
        return false;
    };
    if !is_marker(shape) || (shape.w == spec.size && shape.h == spec.size) {
        return false;
    }
    let cx = shape.x + shape.w / 2.0;
    let cy = shape.y + shape.h / 2.0;
    shape.w = spec.size;
    shape.h = spec.size;
    shape.x = cx - spec.size / 2.0;
    shape.y = cy - spec.size / 2.0;
    true
}

/// Snaps every marker of the document to its size, in memory only: the normalization of a file
/// written before the rule, or by hand (spec `document-file`, design D4).
pub fn normalize_markers(doc: &mut Document) {
    let ids: Vec<ShapeId> = doc.shapes.iter().map(|s| s.id.clone()).collect();
    for id in ids {
        snap_marker(doc, &id);
    }
}

/// Puts every marker at the place of its effective layer, in memory only, before the parents are
/// recomputed (design D3.3): a document written by hand or by another version draws its markers in
/// front of the Bases like any other. A document without a marker keeps its paint order exactly.
pub fn normalize_marker_places(doc: &mut Document) {
    let ids: Vec<ShapeId> = doc.shapes.iter().map(|s| s.id.clone()).collect();
    for id in ids {
        if doc.find(&id).is_some_and(is_marker) {
            place_by_effective_layer(doc, &id);
        }
    }
}

/// The shapes of every id, by id, as indexes into the paint order.
fn index_of(doc: &Document) -> BTreeMap<ShapeId, usize> {
    doc.shapes
        .iter()
        .enumerate()
        .map(|(i, s)| (s.id.clone(), i))
        .collect()
}

/// The children of every index of the paint order, as indexes.
fn children_index(doc: &Document, index: &BTreeMap<ShapeId, usize>) -> BTreeMap<usize, Vec<usize>> {
    let mut children: BTreeMap<usize, Vec<usize>> = BTreeMap::new();
    for (i, shape) in doc.shapes.iter().enumerate() {
        if let Some(at) = shape.parent.as_ref().and_then(|p| index.get(p)) {
            children.entry(*at).or_default().push(i);
        }
    }
    children
}

#[cfg(test)]
mod tests {
    use super::*;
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

    /// A Base A (0, 0, 400, 400) holding the Turf T (20, 20, 200, 100), which holds the Crew bar C
    /// (40, 40, 100, 40), which holds the avatar V (60, 60, 20, 20). The Post-it P is on them all.
    fn tree() -> Document {
        Document {
            shapes: vec![
                shape("A", "base", None, (0.0, 0.0, 400.0, 400.0)),
                shape("T", "turf", Some("A"), (20.0, 20.0, 200.0, 100.0)),
                shape("C", "crewBar", Some("T"), (40.0, 40.0, 100.0, 40.0)),
                shape("V", "avatar", Some("C"), (60.0, 60.0, 20.0, 20.0)),
                shape("P", "postIt", None, (50.0, 50.0, 20.0, 20.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        }
    }

    fn id(s: &str) -> ShapeId {
        ShapeId::new(s)
    }

    fn found(iter: impl Iterator<Item = ShapeId>) -> Vec<String> {
        iter.map(|s| s.0).collect()
    }

    #[test]
    fn the_parent_is_the_topmost_container_below_the_center() {
        let doc = tree();
        // Inside the Turf and the Crew: the Crew is drawn last, so it wins.
        assert_eq!(parent_for(&doc, 3, Pt { x: 70.0, y: 70.0 }), Some(id("C")));
        // Inside the Turf only: the Crew bar is drawn after it and is not there.
        assert_eq!(
            parent_for(&doc, 3, Pt { x: 200.0, y: 110.0 }),
            Some(id("T"))
        );
        // On the Base only.
        assert_eq!(
            parent_for(&doc, 4, Pt { x: 330.0, y: 330.0 }),
            Some(id("A"))
        );
        // Outside every container.
        assert_eq!(parent_for(&doc, 4, Pt { x: 900.0, y: 900.0 }), None);
    }

    #[test]
    fn the_parent_is_never_the_shape_itself_nor_one_of_its_descendants() {
        let doc = tree();
        // The Turf's own center lies inside the Turf and inside the Base; only the Base is before
        // it, so the Turf never takes itself as parent.
        assert_eq!(parent_for(&doc, 1, Pt { x: 120.0, y: 70.0 }), Some(id("A")));
        // A Base at its own center has no container before it.
        assert_eq!(parent_for(&doc, 0, Pt { x: 200.0, y: 200.0 }), None);
    }

    #[test]
    fn the_children_of_a_shape_are_its_direct_children_in_paint_order() {
        let doc = tree();
        let t = id("T");
        assert_eq!(found(children_of(&doc, &t).map(|s| s.id.clone())), ["C"]);
        let a = id("A");
        assert_eq!(found(children_of(&doc, &a).map(|s| s.id.clone())), ["T"]);
    }

    #[test]
    fn the_descendants_of_a_shape_walk_every_depth_in_paint_order() {
        let doc = tree();
        let descendants = descendants_of(&doc, &id("A"));
        assert_eq!(found(descendants.map(|s| s.id.clone())), ["T", "C", "V"]);
        let descendants = descendants_of(&doc, &id("V"));
        assert_eq!(
            found(descendants.map(|s| s.id.clone())),
            Vec::<String>::new()
        );
        assert_eq!(descendants_of(&doc, &id("nope")).count(), 0);
    }

    #[test]
    fn the_closure_of_a_selection_is_the_selection_and_everything_it_contains() {
        let doc = tree();
        let selection: BTreeSet<ShapeId> = [id("A"), id("P")].into_iter().collect();
        let all = closure(&doc, &selection);
        // A set is in id order; the paint order is the one of `descendants_of`.
        assert_eq!(found(all.iter().cloned()), ["A", "C", "P", "T", "V"]);
        // An id the document does not hold is dropped.
        let missing: BTreeSet<ShapeId> = [id("nope")].into_iter().collect();
        assert!(closure(&doc, &missing).is_empty());
    }

    #[test]
    fn the_base_a_shape_belongs_to_is_itself_nearest_ancestor_or_none() {
        let doc = tree();
        let owner = |name: &str| base_owner(&doc, doc.find(&id(name)).unwrap()).map(|s| s.0);
        assert_eq!(owner("A"), Some("A".to_owned()));
        assert_eq!(owner("T"), Some("A".to_owned()));
        assert_eq!(owner("C"), Some("A".to_owned()));
        assert_eq!(owner("V"), Some("A".to_owned()));
        assert_eq!(owner("P"), None);
        // A Base inside a Base is its own owner: it owns a footprint of its own. It must reach the
        // threshold of its kind: an 80 by 80 Base would be a marker, which belongs to the Base
        // above it (spec `base-marker`).
        let mut nested = tree();
        nested
            .shapes
            .push(shape("B", "base", Some("A"), (300.0, 300.0, 200.0, 200.0)));
        let b = base_owner(&nested, nested.find(&id("B")).unwrap()).map(|s| s.0);
        assert_eq!(b, Some("B".to_owned()));
    }

    #[test]
    fn only_a_container_contains_and_only_the_post_it_cannot_be_contained() {
        let doc = tree();
        let turf = doc.find(&id("T")).unwrap();
        assert!(contains(turf) && contained(turf));
        let avatar = doc.find(&id("V")).unwrap();
        assert!(!contains(avatar) && contained(avatar));
        let post_it = doc.find(&id("P")).unwrap();
        assert!(!contains(post_it) && !contained(post_it));
    }

    // ------------------------------------------------- the carried set (crews-stay-on-move)

    fn set(ids: &[&str]) -> BTreeSet<ShapeId> {
        ids.iter().map(|s| id(s)).collect()
    }

    fn names(set: &BTreeSet<ShapeId>) -> Vec<String> {
        set.iter().map(|s| s.0.clone()).collect()
    }

    /// The Crew bar X holds the free text F, the avatar V and the inner Crew bar C; C holds the
    /// avatar W and the inner Crew bar D, which holds the avatar U.
    fn crews() -> Document {
        Document {
            shapes: vec![
                shape("X", "crewBar", None, (0.0, 0.0, 600.0, 200.0)),
                shape("F", "text", Some("X"), (10.0, 10.0, 40.0, 20.0)),
                shape("V", "avatar", Some("X"), (60.0, 10.0, 20.0, 20.0)),
                shape("C", "crewBar", Some("X"), (100.0, 50.0, 400.0, 120.0)),
                shape("W", "avatar", Some("C"), (110.0, 60.0, 20.0, 20.0)),
                shape("D", "crewBar", Some("C"), (200.0, 90.0, 200.0, 60.0)),
                shape("U", "avatar", Some("D"), (210.0, 100.0, 20.0, 20.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        }
    }

    #[test]
    fn a_crew_does_not_carry_its_inner_crew() {
        let doc = crews();
        let moved = carried_by(&doc, &set(&["X"]));
        assert_eq!(names(&moved), ["F", "V", "X"]);
        // What the inner Crew holds stays with it.
        assert!(!moved.contains(&id("W")) && !moved.contains(&id("U")));
    }

    #[test]
    fn a_forum_does_not_carry_its_inner_forum_nor_its_inner_crew() {
        let doc = Document {
            shapes: vec![
                shape("O", "forumMarket", None, (0.0, 0.0, 600.0, 400.0)),
                shape("V", "avatar", Some("O"), (10.0, 10.0, 20.0, 20.0)),
                shape("I", "forumRegional", Some("O"), (50.0, 50.0, 200.0, 200.0)),
                shape("C", "crewBar", Some("O"), (300.0, 50.0, 200.0, 40.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert_eq!(names(&carried_by(&doc, &set(&["O"]))), ["O", "V"]);
        // And a Crew does not carry a Forum.
        let doc = Document {
            shapes: vec![
                shape("C", "crewBar", None, (0.0, 0.0, 600.0, 400.0)),
                shape("I", "forumRegional", Some("C"), (50.0, 50.0, 200.0, 200.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert_eq!(names(&carried_by(&doc, &set(&["C"]))), ["C"]);
    }

    #[test]
    fn what_an_inner_crew_holds_is_not_carried() {
        let doc = crews();
        let moved = carried_by(&doc, &set(&["X"]));
        for held in ["W", "D", "U"] {
            assert!(!moved.contains(&id(held)), "{held}");
        }
    }

    #[test]
    fn a_forum_carries_its_turf_but_not_the_crew_below_the_turf() {
        let doc = Document {
            shapes: vec![
                shape("O", "forumMarket", None, (0.0, 0.0, 600.0, 400.0)),
                shape("T", "turf", Some("O"), (20.0, 20.0, 400.0, 200.0)),
                shape("V", "avatar", Some("T"), (30.0, 30.0, 20.0, 20.0)),
                shape("C", "crewBar", Some("T"), (60.0, 60.0, 200.0, 40.0)),
                shape("W", "avatar", Some("C"), (70.0, 65.0, 20.0, 20.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert_eq!(names(&carried_by(&doc, &set(&["O"]))), ["O", "T", "V"]);
    }

    #[test]
    fn a_turf_carries_its_crews_and_their_inner_crews() {
        let mut doc = crews();
        doc.shapes
            .insert(0, shape("T", "turf", None, (0.0, 0.0, 700.0, 300.0)));
        doc.shapes[1].parent = Some(id("T"));
        let moved = carried_by(&doc, &set(&["T"]));
        assert_eq!(
            names(&moved),
            ["C", "D", "F", "T", "U", "V", "W", "X"],
            "the Turf carries the whole subtree"
        );
    }

    #[test]
    fn a_base_carries_its_whole_subtree() {
        let mut doc = crews();
        doc.shapes
            .insert(0, shape("A", "base", None, (0.0, 0.0, 700.0, 300.0)));
        doc.shapes[1].parent = Some(id("A"));
        doc.shapes
            .push(shape("O", "forumMarket", Some("A"), (0.0, 0.0, 50.0, 50.0)));
        doc.shapes.push(shape(
            "I",
            "forumRegional",
            Some("O"),
            (0.0, 0.0, 20.0, 20.0),
        ));
        let moved = carried_by(&doc, &set(&["A"]));
        assert_eq!(moved, closure(&doc, &set(&["A"])));
        assert_eq!(moved.len(), 10);
    }

    #[test]
    fn a_selected_inner_crew_is_a_root_and_carries_its_own_avatars() {
        let doc = crews();
        let moved = carried_by(&doc, &set(&["X", "C"]));
        // C is moved explicitly and carries W, but cuts D: D and U stay.
        assert_eq!(names(&moved), ["C", "F", "V", "W", "X"]);
    }

    #[test]
    fn a_base_and_its_crew_selected_carry_the_inner_crew() {
        let mut doc = crews();
        doc.shapes
            .insert(0, shape("A", "base", None, (0.0, 0.0, 700.0, 300.0)));
        doc.shapes[1].parent = Some(id("A"));
        let moved = carried_by(&doc, &set(&["A", "X"]));
        assert_eq!(moved, closure(&doc, &set(&["A"])));
    }

    #[test]
    fn the_left_behind_shapes_are_the_cut_crews_and_forums_that_are_not_moved() {
        let doc = crews();
        // Only the top of a cut subtree is left behind: D keeps C as its parent.
        assert_eq!(names(&left_behind(&doc, &set(&["X"]))), ["C"]);
        // C selected too: it moves, and D is left behind by it.
        assert_eq!(names(&left_behind(&doc, &set(&["X", "C"]))), ["D"]);
        // A Base carries the Crews: nothing is left behind.
        let mut under = crews();
        under
            .shapes
            .insert(0, shape("A", "base", None, (0.0, 0.0, 700.0, 300.0)));
        under.shapes[1].parent = Some(id("A"));
        assert!(left_behind(&under, &set(&["A"])).is_empty());
        assert!(left_behind(&under, &set(&["A", "X"])).is_empty());
        // Moving the avatar V alone leaves nothing behind.
        assert!(left_behind(&doc, &set(&["V"])).is_empty());
        // The strict descendants a root carries.
        assert_eq!(names(&carried_descendants(&doc, &id("X"))), ["F", "V"]);
    }

    // ------------------------------------------------------------ the marker (base-marker)

    #[test]
    fn a_marker_is_a_box_under_the_threshold() {
        // A Base under 96 on either side is a marker; 96 on both sides is a Base (spec `base-marker`).
        let marker = |w: f64, h: f64| is_marker(&shape("M", "base", None, (0.0, 0.0, w, h)));
        assert!(marker(95.9, 200.0), "one side under the threshold");
        assert!(marker(200.0, 95.9));
        assert!(!marker(96.0, 96.0), "96 on both sides is a Base");
        assert!(!marker(416.0, 400.0));
        assert!(marker(40.0, 40.0), "the minimum size of a Base is a marker");
        assert!(marker(200.0, 90.0));
        // Only a kind whose definition states a marker part has one.
        assert!(!is_marker(&shape(
            "C",
            "crewBar",
            None,
            (0.0, 0.0, 20.0, 20.0)
        )));
        assert!(!is_marker(&shape(
            "T",
            "turf",
            None,
            (0.0, 0.0, 20.0, 20.0)
        )));
    }

    #[test]
    fn the_effective_role_of_a_marker_contains_nothing_and_is_contained() {
        let small = shape("M", "base", None, (0.0, 0.0, 64.0, 64.0));
        let role = effective_role(&small);
        assert!(!role.contains, "a marker is not a container");
        assert!(role.contained, "a marker is contained like a member");
        assert_eq!(role.hit, HitArea::Outline);
        assert!(!contains(&small) && contained(&small));
        // A Base of the full size keeps the role of its definition.
        let big = shape("A", "base", None, (0.0, 0.0, 416.0, 400.0));
        assert!(contains(&big) && contained(&big));
        assert_eq!(effective_role(&big), role_of(&big));
    }

    #[test]
    fn the_effective_layer_of_a_marker_is_the_one_of_the_avatars() {
        let marker = shape("M", "base", None, (0.0, 0.0, 64.0, 64.0));
        let avatar = shape("V", "avatar", None, (0.0, 0.0, 20.0, 20.0));
        assert_eq!(effective_layer(&marker), effective_layer(&avatar));
        assert_eq!(effective_layer(&marker), 80);
        let base = shape("A", "base", None, (0.0, 0.0, 416.0, 400.0));
        assert_eq!(effective_layer(&base), 20);
    }

    #[test]
    fn parent_for_never_takes_a_marker_as_parent() {
        // A marker drawn before a Crew bar: the bar's centre lies on the marker, and the marker
        // contains nothing, so the Crew takes the Base under both of them.
        let doc = Document {
            shapes: vec![
                shape("A", "base", None, (0.0, 0.0, 400.0, 400.0)),
                shape("M", "base", None, (100.0, 100.0, 64.0, 64.0)),
                shape("C", "crewBar", Some("A"), (110.0, 110.0, 40.0, 40.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        // The index of C is 2, and the marker (index 1) holds its centre.
        assert_eq!(
            parent_for(&doc, 2, Pt { x: 130.0, y: 130.0 }),
            Some(id("A"))
        );
    }

    // ------------------------------------------------------------ the stars (investment-stars)

    #[test]
    fn a_star_adds_nothing_to_the_footprint_of_its_base() {
        // The footprint flag is read from the definition: a star leaves it, a Crew and an avatar do
        // not, and a marker leaves it by its mode. A star still belongs to its Base.
        let star = shape(
            "S",
            "starMaintenance",
            Some("A"),
            (390.0, 150.0, 28.0, 28.0),
        );
        assert!(!effective_role(&star).footprint);
        assert!(effective_role(&shape("C", "crewBar", None, (0.0, 0.0, 452.0, 44.0))).footprint);
        assert!(effective_role(&shape("V", "avatar", None, (0.0, 0.0, 20.0, 20.0))).footprint);
        assert!(!effective_role(&shape("M", "base", None, (0.0, 0.0, 64.0, 64.0))).footprint);
        assert!(effective_role(&shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))).footprint);
        let doc = Document {
            shapes: vec![shape("A", "base", None, (0.0, 0.0, 400.0, 400.0)), star],
            settings: Settings::default(),
            ..Document::default()
        };
        let owner = base_owner(&doc, doc.find(&id("S")).unwrap()).map(|s| s.0);
        assert_eq!(owner, Some("A".to_owned()));
    }

    #[test]
    fn a_star_is_contained_and_contains_nothing() {
        for kind in [
            "starMaintenance",
            "starImprovement",
            "starExtension",
            "starDisruption",
        ] {
            let star = shape("S", kind, None, (0.0, 0.0, 28.0, 28.0));
            assert!(!contains(&star), "{kind}");
            assert!(contained(&star), "{kind}");
            assert_eq!(effective_role(&star).hit, HitArea::Surface, "{kind}");
            assert_eq!(effective_layer(&star), 80, "{kind}");
        }
    }

    #[test]
    fn parent_for_never_takes_a_star_as_parent() {
        // A star drawn before an avatar whose centre lies on the star: the avatar takes the Crew
        // under both of them, never the star.
        let doc = Document {
            shapes: vec![
                shape("C", "crewBar", None, (0.0, 0.0, 452.0, 44.0)),
                shape("S", "starMaintenance", Some("C"), (100.0, 8.0, 28.0, 28.0)),
                shape("V", "avatar", Some("C"), (104.0, 12.0, 20.0, 20.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert_eq!(parent_for(&doc, 2, Pt { x: 114.0, y: 22.0 }), Some(id("C")));
    }

    // ------------------------------------------------------------ the teams (teaming-options)

    #[test]
    fn a_team_adds_nothing_to_the_footprint_of_its_base() {
        // The footprint flag is read from the definition: a team stamp leaves it as a star does,
        // and it still belongs to its Base.
        let team = shape("T", "teamSteady", Some("A"), (390.0, 150.0, 56.0, 28.0));
        assert!(!effective_role(&team).footprint);
        let doc = Document {
            shapes: vec![shape("A", "base", None, (0.0, 0.0, 400.0, 400.0)), team],
            settings: Settings::default(),
            ..Document::default()
        };
        let owner = base_owner(&doc, doc.find(&id("T")).unwrap()).map(|s| s.0);
        assert_eq!(owner, Some("A".to_owned()));
    }

    #[test]
    fn a_team_is_contained_and_contains_nothing() {
        for kind in ["teamSteady", "teamDynamic", "teamMission", "teamLiquid"] {
            let team = shape("T", kind, None, (0.0, 0.0, 56.0, 28.0));
            assert!(!contains(&team), "{kind}");
            assert!(contained(&team), "{kind}");
            assert_eq!(effective_role(&team).hit, HitArea::Surface, "{kind}");
            assert_eq!(effective_layer(&team), 80, "{kind}");
        }
        // A shape drawn after a team whose centre lies on it takes the Crew under both.
        let doc = Document {
            shapes: vec![
                shape("C", "crewBar", None, (0.0, 0.0, 452.0, 44.0)),
                shape("T", "teamSteady", Some("C"), (100.0, 8.0, 56.0, 28.0)),
                shape("V", "avatar", Some("C"), (120.0, 12.0, 20.0, 20.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert_eq!(parent_for(&doc, 2, Pt { x: 130.0, y: 22.0 }), Some(id("C")));
    }

    #[test]
    fn is_base_is_false_for_a_marker() {
        assert!(!is_base(&shape("M", "base", None, (0.0, 0.0, 64.0, 64.0))));
        assert!(is_base(&shape("A", "base", None, (0.0, 0.0, 416.0, 400.0))));
        assert!(!is_base(&shape("T", "turf", None, (0.0, 0.0, 40.0, 40.0))));
    }

    #[test]
    fn base_owner_still_finds_the_base_of_a_marker() {
        // A marker inside the Base A belongs to A, as any member does; a marker alone owns nothing,
        // which is what keeps it out of every footprint (spec `base-non-overlap`).
        let doc = Document {
            shapes: vec![
                shape("A", "base", None, (0.0, 0.0, 400.0, 400.0)),
                shape("M", "base", Some("A"), (100.0, 100.0, 64.0, 64.0)),
                shape("L", "base", None, (500.0, 0.0, 64.0, 64.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        let owner = |name: &str| base_owner(&doc, doc.find(&id(name)).unwrap()).map(|s| s.0);
        assert_eq!(owner("M"), Some("A".to_owned()));
        assert_eq!(owner("L"), None);
    }

    // ------------------------------------------------------------ the snap (marker-round)

    fn box_of(doc: &Document, name: &str) -> (f64, f64, f64, f64) {
        let s = doc.find(&id(name)).unwrap();
        (s.x, s.y, s.w, s.h)
    }

    #[test]
    fn snap_marker_sets_the_size_of_the_definition_around_the_center() {
        let mut doc = Document {
            shapes: vec![
                shape("M", "base", None, (100.0, 100.0, 80.0, 60.0)),
                shape("N", "base", None, (500.0, 500.0, 60.0, 50.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        // Center (140, 130): the 64 by 64 box has its top left corner at (108, 98).
        assert!(snap_marker(&mut doc, &id("M")));
        assert_eq!(box_of(&doc, "M"), (108.0, 98.0, 64.0, 64.0));
        // Center (530, 525): corner at (498, 493).
        assert!(snap_marker(&mut doc, &id("N")));
        assert_eq!(box_of(&doc, "N"), (498.0, 493.0, 64.0, 64.0));
    }

    #[test]
    fn snap_marker_leaves_a_64_by_64_marker_and_a_base_alone() {
        let mut doc = Document {
            shapes: vec![
                shape("M", "base", None, (100.0, 100.0, 64.0, 64.0)),
                shape("A", "base", None, (300.0, 300.0, 96.0, 96.0)),
                shape("T", "turf", None, (0.0, 0.0, 40.0, 40.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        assert!(!snap_marker(&mut doc, &id("M")));
        assert_eq!(box_of(&doc, "M"), (100.0, 100.0, 64.0, 64.0));
        assert!(!snap_marker(&mut doc, &id("A")));
        assert_eq!(box_of(&doc, "A"), (300.0, 300.0, 96.0, 96.0));
        // A kind with no marker part has no size to snap to.
        assert!(!snap_marker(&mut doc, &id("T")));
        assert_eq!(box_of(&doc, "T"), (0.0, 0.0, 40.0, 40.0));
        assert!(!snap_marker(&mut doc, &id("nope")));
    }

    #[test]
    fn snap_marker_reads_the_size_from_the_definition() {
        let size = definition(&KindId::new("base"))
            .and_then(|d| d.marker)
            .unwrap()
            .size;
        let mut doc = Document {
            shapes: vec![shape("M", "base", None, (0.0, 0.0, 50.0, 70.0))],
            settings: Settings::default(),
            ..Document::default()
        };
        snap_marker(&mut doc, &id("M"));
        let m = doc.find(&id("M")).unwrap();
        assert_eq!((m.w, m.h), (size, size));
    }

    #[test]
    fn normalize_markers_snaps_every_marker_of_a_document_and_nothing_else() {
        let mut doc = Document {
            shapes: vec![
                shape("S", "base", None, (100.0, 100.0, 40.0, 40.0)),
                shape("O", "base", None, (300.0, 100.0, 80.0, 60.0)),
                shape("B", "base", None, (500.0, 100.0, 96.0, 96.0)),
                shape("C", "crewBar", None, (700.0, 100.0, 30.0, 30.0)),
            ],
            settings: Settings::default(),
            ..Document::default()
        };
        normalize_markers(&mut doc);
        assert_eq!(box_of(&doc, "S"), (88.0, 88.0, 64.0, 64.0));
        assert_eq!(box_of(&doc, "O"), (308.0, 98.0, 64.0, 64.0));
        assert_eq!(box_of(&doc, "B"), (500.0, 100.0, 96.0, 96.0));
        assert_eq!(box_of(&doc, "C"), (700.0, 100.0, 30.0, 30.0));
    }
}

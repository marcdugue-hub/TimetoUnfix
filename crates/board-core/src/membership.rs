//! The containment tree: who contains whom, and which Base a shape belongs to. It interprets the
//! data of the model, so it lives in the behavior layer and not in `board-model` (foundations,
//! design D1; nested-containment, design D2).
//!
//! The tree lives in `Shape.parent` alone: the definition of a kind says whether it may contain
//! and whether it may be contained, and the parent always comes earlier in the paint order, so the
//! graph is acyclic by construction and a descendant is always later than its ancestor.

use std::collections::{BTreeMap, BTreeSet};

use board_model::{Document, Family, HitArea, Role, Shape, ShapeId, definition};

use crate::editor::shape_polygon;
use crate::geometry::{Pt, point_in_convex};

/// The role of a shape, from its definition. A kind with no definition is a data error that the
/// entry points refuse; it is treated as free here so that the rules never panic.
pub fn role_of(shape: &Shape) -> Role {
    definition(&shape.kind).map_or(
        Role {
            contains: false,
            contained: false,
            hit: HitArea::Surface,
        },
        |d| d.role,
    )
}

/// True when the shapes drawn inside the shape, in front of it, are contained by it.
pub fn contains(shape: &Shape) -> bool {
    role_of(shape).contains
}

/// True when the shape may be given a parent. The Post-it cannot: it follows nobody.
pub fn contained(shape: &Shape) -> bool {
    role_of(shape).contained
}

/// True when the shape is a Base: the only kind hit by its closed outline, with a footprint of its
/// own. The family, not `contains`, says it: a Turf contains too and is no Base.
pub fn is_base(shape: &Shape) -> bool {
    definition(&shape.kind).is_some_and(|d| d.family == Family::Base)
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
/// otherwise, none when it has no Base ancestor.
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
            rotation: 0.0,
            text: None,
            avatar: None,
            fill: None,
            icon_fill: None,
            font: None,
            text_color: None,
            text_box: None,
            text_fit: false,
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
        // A Base inside a Base is its own owner: it owns a footprint of its own.
        let mut nested = tree();
        nested
            .shapes
            .push(shape("B", "base", Some("A"), (300.0, 300.0, 80.0, 80.0)));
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
}

//! The view of a guest or a reader of a link (change `guest-links`, design D4): the document and
//! the patches as a participant who sees only the shared pages receives them. Pure functions over
//! the folded document.

use std::collections::BTreeSet;

use board_model::{Document, GroupId, Page, PageId, Patch, PatchOp, Shape, ShapeId};

/// True when the page `id` is seen by a participant who sees the pages `shared`.
fn seen(shared: Option<&[String]>, id: &PageId) -> bool {
    shared.is_none_or(|pages| pages.contains(&id.0))
}

/// The ids of the shapes of the pages of `doc` that `shared` sees.
fn seen_shapes(doc: &Document, shared: Option<&[String]>) -> BTreeSet<ShapeId> {
    doc.pages
        .iter()
        .filter(|p| seen(shared, &p.id))
        .flat_map(|p| p.shapes.iter().map(|s| s.id.clone()))
        .collect()
}

/// The place of page `id` among the pages of `doc` that `shared` sees: the number of seen pages
/// before it.
fn seen_index(doc: &Document, shared: Option<&[String]>, id: &PageId) -> usize {
    doc.pages
        .iter()
        .take_while(|p| &p.id != id)
        .filter(|p| seen(shared, &p.id))
        .count()
}

/// The wire document of a participant who sees the pages `shared` (all when `None`) of the
/// folded `doc`; `lent`, the page lent to it for a presentation and the presented frame, is sent
/// masked (change `slide-page-masking`, design D1).
#[cfg(test)]
pub(crate) fn view_document(
    doc: &Document,
    shared: Option<&[String]>,
    lent: Option<(&str, &str)>,
) -> Document {
    board_model::patch::unfold(view_folded(doc, shared, lent))
}

/// The view of `view_document`, still folded: every page holds its own shapes, the lent page its
/// mask (design D2: the masked page the follower was sent is read from it).
pub(crate) fn view_folded(
    doc: &Document,
    shared: Option<&[String]>,
    lent: Option<(&str, &str)>,
) -> Document {
    if shared.is_none() {
        return doc.clone();
    }
    let mut view = doc.clone();
    view.pages.retain(|p| seen(shared, &p.id));
    if let Some((lent, frame)) = lent {
        for page in view.pages.iter_mut().filter(|p| p.id.0 == lent) {
            *page = mask(page, frame);
        }
    }
    // The sequence and the assets follow the masked pages (design D1).
    let shapes = seen_shapes(&view, shared);
    view.presentation.retain(|id| shapes.contains(id));
    let named = crate::store::named_assets(&view);
    view.assets.retain(|a| named.contains(&a.id));
    view
}

/// The part of `patch` a participant who sees the pages `shared` (all when `None`) receives,
/// `doc_after` the folded document once `patch` applied. Visibility is the list `shared`, never a
/// lookup in the document, so that a page deletion filters the same before and after it applies.
pub(crate) fn view_patch(patch: &Patch, shared: Option<&[String]>, doc_after: &Document) -> Patch {
    if shared.is_none() {
        return patch.clone();
    }
    let shapes = seen_shapes(doc_after, shared);
    let ops = patch
        .ops
        .iter()
        .filter_map(|op| match op {
            PatchOp::Put { page, .. }
            | PatchOp::Delete { page, .. }
            | PatchOp::Order { page, .. }
            | PatchOp::Group { page, .. }
            | PatchOp::Ungroup { page, .. } => seen(shared, page).then(|| op.clone()),
            PatchOp::PageDelete { id }
            | PatchOp::PageRename { id, .. }
            | PatchOp::PageBackground { id, .. }
            | PatchOp::PageTools { id, .. } => seen(shared, id).then(|| op.clone()),
            PatchOp::PageCreate { page, .. } => {
                seen(shared, &page.id).then(|| PatchOp::PageCreate {
                    page: page.clone(),
                    index: seen_index(doc_after, shared, &page.id),
                })
            }
            PatchOp::PageMove { id, .. } => seen(shared, id).then(|| PatchOp::PageMove {
                id: id.clone(),
                index: seen_index(doc_after, shared, id),
            }),
            PatchOp::Slides { ids } => Some(PatchOp::Slides {
                ids: ids
                    .iter()
                    .filter(|id| shapes.contains(id))
                    .cloned()
                    .collect(),
            }),
            PatchOp::DocumentColors { .. }
            | PatchOp::Settings { .. }
            | PatchOp::Properties { .. } => Some(op.clone()),
        })
        .collect();
    Patch {
        ops,
        ..patch.clone()
    }
}

/// The part of `patch` a follower who sees the pages `shared` receives while the page and frame
/// `lent` are lent to it, `masked` the masked page it was last sent (change `slide-page-masking`,
/// design D2): the operations on the lent page are replaced by the difference between `masked`
/// and the mask of the page after the patch, which becomes `masked`.
pub(crate) fn view_lent_patch(
    patch: &Patch,
    shared: &[String],
    doc_after: &Document,
    lent: (&str, &str),
    masked: &mut Option<Page>,
) -> Patch {
    let (lent_page, frame) = lent;
    let on = |page: &PageId| page.0 == lent_page;
    let mut touched = false;
    let ops = patch
        .ops
        .iter()
        .filter(|op| {
            let lent_op = match op {
                PatchOp::Put { page, .. }
                | PatchOp::Delete { page, .. }
                | PatchOp::Order { page, .. }
                | PatchOp::Group { page, .. }
                | PatchOp::Ungroup { page, .. } => on(page),
                PatchOp::PageRename { id, .. }
                | PatchOp::PageBackground { id, .. }
                | PatchOp::PageTools { id, .. } => on(id),
                _ => false,
            };
            touched |= lent_op;
            !lent_op
        })
        .cloned()
        .collect();
    let mut view = view_patch(
        &Patch {
            ops,
            ..patch.clone()
        },
        Some(shared),
        doc_after,
    );
    // A creation of the lent page (an undo of its deletion, a restored version) is sent masked,
    // its deletion leaves an empty mask (design D2).
    for op in &mut view.ops {
        match op {
            PatchOp::PageCreate { page, .. } if on(&page.id) => {
                *page = mask(page, frame);
                *masked = Some(page.clone());
            }
            PatchOp::PageDelete { id } if on(id) => {
                *masked = masked.take().map(|m| Page {
                    shapes: Vec::new(),
                    groups: Vec::new(),
                    ..m
                });
            }
            // The sequence names only the frames of the shared pages and of the new mask.
            PatchOp::Slides { ids } => {
                let sent: BTreeSet<&ShapeId> = doc_after
                    .pages
                    .iter()
                    .filter(|p| !on(&p.id) && shared.contains(&p.id.0))
                    .flat_map(|p| p.shapes.iter().map(|s| &s.id))
                    .collect();
                let lent_mask = doc_after
                    .pages
                    .iter()
                    .find(|p| on(&p.id))
                    .map(|p| mask(p, frame));
                ids.retain(|id| {
                    sent.contains(id)
                        || lent_mask
                            .as_ref()
                            .is_some_and(|m| m.shapes.iter().any(|s| &s.id == id))
                });
            }
            _ => {}
        }
    }
    if touched && let Some(page) = doc_after.pages.iter().find(|p| p.id.0 == lent_page) {
        let new = mask(page, frame);
        let old = masked.take().unwrap_or_else(|| Page {
            shapes: Vec::new(),
            groups: Vec::new(),
            ..new.clone()
        });
        view.ops.extend(diff(&old, &new));
        *masked = Some(new);
    }
    view
}

/// The operations that turn the masked page `old` into the masked page `new` of the same id
/// (design D2).
pub(crate) fn diff(old: &Page, new: &Page) -> Vec<PatchOp> {
    let page = &new.id;
    let mut ops = Vec::new();
    for shape in &old.shapes {
        if new.shapes.iter().all(|s| s.id != shape.id) {
            ops.push(PatchOp::Delete {
                page: page.clone(),
                id: shape.id.clone(),
            });
        }
    }
    // The order the follower holds, followed as the operations apply: the kept shapes in their
    // old order, then each new shape inserted at its index.
    let mut order: Vec<&ShapeId> = old
        .shapes
        .iter()
        .map(|s| &s.id)
        .filter(|id| new.shapes.iter().any(|s| &s.id == *id))
        .collect();
    for (index, shape) in new.shapes.iter().enumerate() {
        match old.shapes.iter().find(|s| s.id == shape.id) {
            Some(before) if before == shape => {}
            Some(_) => ops.push(PatchOp::Put {
                page: page.clone(),
                shape: shape.clone(),
                index: None,
            }),
            None => {
                order.insert(index.min(order.len()), &shape.id);
                ops.push(PatchOp::Put {
                    page: page.clone(),
                    shape: shape.clone(),
                    index: Some(index),
                });
            }
        }
    }
    // Indices count the sent shapes only (design D1). A page holding an id twice (a page creation
    // does not refuse it) leaves `order` shorter than `new`: never indexed, an id moved to the end
    // at most, and only ids of `new` are named.
    for (index, shape) in new.shapes.iter().enumerate() {
        if order.get(index) != Some(&&shape.id) {
            if let Some(at) = order.iter().position(|id| *id == &shape.id) {
                let id = order.remove(at);
                order.insert(index.min(order.len()), id);
            }
            ops.push(PatchOp::Order {
                page: page.clone(),
                id: shape.id.clone(),
                index,
            });
        }
    }
    for group in &old.groups {
        if new.groups.iter().all(|g| g.id != group.id) {
            ops.push(PatchOp::Ungroup {
                page: page.clone(),
                id: group.id.clone(),
            });
        }
    }
    for group in &new.groups {
        if !old.groups.contains(group) {
            ops.push(PatchOp::Group {
                page: page.clone(),
                group: group.clone(),
            });
        }
    }
    if (&old.background, old.background_ref) != (&new.background, new.background_ref) {
        ops.push(PatchOp::PageBackground {
            id: page.clone(),
            color: new.background.clone(),
            slot: new.background_ref,
        });
    }
    if old.hidden_tools != new.hidden_tools {
        ops.push(PatchOp::PageTools {
            id: page.clone(),
            hidden: new.hidden_tools.clone(),
        });
    }
    ops
}

/// The axis-aligned box `(x0, y0, x1, y1)` of shape `s` (design D1): its turned corners about
/// `(x, y)` for a kind that rotates, its upright box otherwise (an angle on another kind is never
/// drawn).
fn bounds(s: &Shape) -> (f64, f64, f64, f64) {
    let rotatable = board_model::definitions::definition(&s.kind).is_some_and(|d| d.rotatable);
    let angle = match s.angle {
        Some(angle) if rotatable && angle != 0.0 => angle.to_radians(),
        _ => return (s.x, s.y, s.x + s.w, s.y + s.h),
    };
    let (sin, cos) = angle.sin_cos();
    let corners = [(0.0, 0.0), (s.w, 0.0), (0.0, s.h), (s.w, s.h)]
        .map(|(u, v)| (s.x + u * cos - v * sin, s.y + u * sin + v * cos));
    corners.iter().fold(
        (
            f64::INFINITY,
            f64::INFINITY,
            f64::NEG_INFINITY,
            f64::NEG_INFINITY,
        ),
        |(x0, y0, x1, y1), &(x, y)| (x0.min(x), y0.min(y), x1.max(x), y1.max(y)),
    )
}

/// True when the box `s` reaches the box `f`: not entirely outside it, touching its edge at most
/// (design D1).
fn reaches(s: (f64, f64, f64, f64), f: (f64, f64, f64, f64)) -> bool {
    !(s.2 <= f.0 || s.0 >= f.2 || s.3 <= f.1 || s.1 >= f.3)
}

/// The page `page` masked to its frame `frame` (change `slide-page-masking`, design D1): no name,
/// and only the frame and the shapes whose box reaches the frame's box, in their order; no shape
/// when the page no longer holds the frame.
pub(crate) fn mask(page: &Page, frame: &str) -> Page {
    let frame_box = page.shapes.iter().find(|s| s.id.0 == frame).map(bounds);
    let mut shapes: Vec<Shape> = match frame_box {
        None => Vec::new(),
        Some(f) => page
            .shapes
            .iter()
            .filter(|s| s.id.0 == frame || reaches(bounds(s), f))
            .cloned()
            .collect(),
    };
    // No field of a sent shape names a shape not sent: its parent goes, a connector end attached
    // to it becomes a free end at its stored point.
    let sent: BTreeSet<ShapeId> = shapes.iter().map(|s| s.id.clone()).collect();
    for shape in &mut shapes {
        if shape.parent.as_ref().is_some_and(|p| !sent.contains(p)) {
            shape.parent = None;
        }
        if let Some(connector) = &mut shape.connector {
            for end in [&mut connector.from, &mut connector.to] {
                if end.shape.as_ref().is_some_and(|s| !sent.contains(s)) {
                    end.shape = None;
                    end.anchor = None;
                }
            }
        }
    }
    // The groups of the sent shapes and their ancestors only.
    let mut groups: BTreeSet<&GroupId> = shapes.iter().filter_map(|s| s.group.as_ref()).collect();
    loop {
        let parents: Vec<&GroupId> = page
            .groups
            .iter()
            .filter(|g| groups.contains(&g.id))
            .filter_map(|g| g.parent.as_ref())
            .filter(|p| !groups.contains(p))
            .collect();
        if parents.is_empty() {
            break;
        }
        groups.extend(parents);
    }
    Page {
        name: String::new(),
        groups: page
            .groups
            .iter()
            .filter(|g| groups.contains(&g.id))
            .cloned()
            .collect(),
        shapes,
        ..page.clone()
    }
}

#[cfg(test)]
mod tests {
    use super::{diff, mask, view_document, view_lent_patch, view_patch};
    use board_model::{AssetRef, Document, Page, PageId, Patch, PatchOp, Settings, Shape, ShapeId};
    use serde_json::json;

    fn shape(id: &str, kind: &str) -> Shape {
        serde_json::from_value(json!({
            "id": id, "kind": kind, "x": 0.0, "y": 0.0, "w": 100.0, "h": 100.0
        }))
        .expect("a shape")
    }

    fn image(id: &str, asset: &str) -> Shape {
        serde_json::from_value(json!({
            "id": id, "kind": "image", "x": 0.0, "y": 0.0, "w": 10.0, "h": 10.0, "asset": asset
        }))
        .expect("an image")
    }

    fn page(id: &str, shapes: Vec<Shape>) -> Page {
        Page {
            id: PageId::new(id),
            name: format!("name of {id}"),
            shapes,
            groups: Vec::new(),
            background: None,
            background_ref: None,
            hidden_tools: Default::default(),
        }
    }

    fn asset(id: &str) -> AssetRef {
        AssetRef {
            id: id.to_owned(),
            mime: "image/png".to_owned(),
            size: 1,
        }
    }

    /// A folded document of three pages `p1`, `p2`, `p3`, each holding a Post-it `n<i>` and a
    /// frame `f<i>` in the presentation; `p2` also holds an image of asset `a2`, `p3` of `a3`.
    fn three_pages() -> Document {
        let mut doc = board_model::patch::fold(Document::default());
        doc.pages = vec![
            page("p1", vec![shape("n1", "postIt"), shape("f1", "frame")]),
            page(
                "p2",
                vec![
                    shape("n2", "postIt"),
                    shape("f2", "frame"),
                    image("i2", "a2"),
                ],
            ),
            page(
                "p3",
                vec![
                    shape("n3", "postIt"),
                    shape("f3", "frame"),
                    image("i3", "a3"),
                ],
            ),
        ];
        doc.presentation = ["f1", "f2", "f3"].iter().map(|f| ShapeId::new(f)).collect();
        doc.assets = vec![asset("a2"), asset("a3")];
        doc
    }

    fn shared(ids: &[&str]) -> Vec<String> {
        ids.iter().map(|s| (*s).to_owned()).collect()
    }

    fn patch(ops: Vec<PatchOp>) -> Patch {
        Patch {
            v: board_model::PATCH_VERSION,
            author: None,
            base: 0,
            ops,
        }
    }

    fn page_ids(doc: &Document) -> Vec<String> {
        doc.pages.iter().map(|p| p.id.0.clone()).collect()
    }

    fn slides(doc: &Document) -> Vec<String> {
        doc.presentation.iter().map(|s| s.0.clone()).collect()
    }

    #[test]
    fn view_document_keeps_the_shared_pages_only() {
        let view = view_document(&three_pages(), Some(&shared(&["p2"])), None);
        assert_eq!(page_ids(&view), ["p2"]);
        let ids: Vec<&str> = view.shapes.iter().map(|s| s.id.0.as_str()).collect();
        assert_eq!(ids, ["n2", "f2", "i2"], "the shapes of p2, unfolded");
        let text = serde_json::to_string(&view).expect("JSON");
        for hidden in ["p1", "p3", "n1", "n3", "f1", "f3", "a3"] {
            assert!(
                !text.contains(&format!("\"{hidden}\"")),
                "the view holds {hidden}"
            );
        }
    }

    #[test]
    fn view_document_filters_the_presentation_and_the_assets() {
        let view = view_document(&three_pages(), Some(&shared(&["p1", "p3"])), None);
        assert_eq!(page_ids(&view), ["p1", "p3"]);
        assert_eq!(slides(&view), ["f1", "f3"]);
        let assets: Vec<&str> = view.assets.iter().map(|a| a.id.as_str()).collect();
        assert_eq!(assets, ["a3"]);
    }

    #[test]
    fn view_document_of_none_keeps_every_page() {
        let view = view_document(&three_pages(), None, None);
        assert_eq!(page_ids(&view), ["p1", "p2", "p3"]);
        assert_eq!(slides(&view), ["f1", "f2", "f3"]);
    }

    #[test]
    fn view_patch_drops_the_operations_of_other_pages() {
        let doc = three_pages();
        let ops = vec![
            PatchOp::Put {
                page: PageId::new("p1"),
                shape: shape("x1", "postIt"),
                index: None,
            },
            PatchOp::Put {
                page: PageId::new("p2"),
                shape: shape("x2", "postIt"),
                index: None,
            },
            PatchOp::Delete {
                page: PageId::new("p1"),
                id: ShapeId::new("n1"),
            },
            PatchOp::PageRename {
                id: PageId::new("p1"),
                name: "Hidden".to_owned(),
            },
            PatchOp::PageRename {
                id: PageId::new("p2"),
                name: "Seen".to_owned(),
            },
            PatchOp::PageBackground {
                id: PageId::new("p3"),
                color: None,
                slot: None,
            },
            PatchOp::PageDelete {
                id: PageId::new("p3"),
            },
            PatchOp::Settings {
                settings: Settings::default(),
            },
        ];
        let view = view_patch(&patch(ops.clone()), Some(&shared(&["p2"])), &doc);
        assert_eq!(
            view.ops,
            vec![ops[1].clone(), ops[4].clone(), ops[7].clone()]
        );
    }

    #[test]
    fn view_patch_drops_a_page_create_of_a_page_not_shared() {
        let mut doc = three_pages();
        doc.pages.insert(1, page("p4", Vec::new()));
        let op = PatchOp::PageCreate {
            page: page("p4", Vec::new()),
            index: 1,
        };
        let view = view_patch(&patch(vec![op]), Some(&shared(&["p2"])), &doc);
        assert!(view.ops.is_empty(), "{:?}", view.ops);
    }

    #[test]
    fn view_patch_keeps_a_page_create_of_a_shared_page_counted_among_the_shared_pages() {
        // p3 deleted then created again at its place 2 of the whole document: the second of the
        // guest's pages p1, p3.
        let doc = three_pages();
        let op = PatchOp::PageCreate {
            page: page("p3", vec![shape("n3", "postIt")]),
            index: 2,
        };
        let view = view_patch(&patch(vec![op]), Some(&shared(&["p1", "p3"])), &doc);
        assert_eq!(
            view.ops,
            vec![PatchOp::PageCreate {
                page: page("p3", vec![shape("n3", "postIt")]),
                index: 1,
            }]
        );
    }

    #[test]
    fn view_patch_counts_a_page_move_among_the_shared_pages() {
        // p3 moved to the first place: p3, p1, p2.
        let mut doc = three_pages();
        let moved = doc.pages.remove(2);
        doc.pages.insert(0, moved);
        let ops = vec![
            PatchOp::PageMove {
                id: PageId::new("p3"),
                index: 0,
            },
            PatchOp::PageMove {
                id: PageId::new("p2"),
                index: 2,
            },
        ];
        let view = view_patch(&patch(ops), Some(&shared(&["p1", "p3"])), &doc);
        assert_eq!(
            view.ops,
            vec![PatchOp::PageMove {
                id: PageId::new("p3"),
                index: 0,
            }]
        );
        // p1 moved after p2 in the whole document (p2, p1, p3 → place 1): first of p1, p3.
        let mut doc = three_pages();
        doc.pages.swap(0, 1);
        let op = PatchOp::PageMove {
            id: PageId::new("p1"),
            index: 1,
        };
        let view = view_patch(&patch(vec![op]), Some(&shared(&["p1", "p3"])), &doc);
        assert_eq!(
            view.ops,
            vec![PatchOp::PageMove {
                id: PageId::new("p1"),
                index: 0,
            }]
        );
    }

    #[test]
    fn view_patch_filters_the_slides() {
        let doc = three_pages();
        let op = PatchOp::Slides {
            ids: ["f3", "f1", "f2"].iter().map(|f| ShapeId::new(f)).collect(),
        };
        let view = view_patch(&patch(vec![op]), Some(&shared(&["p1", "p3"])), &doc);
        assert_eq!(
            view.ops,
            vec![PatchOp::Slides {
                ids: vec![ShapeId::new("f3"), ShapeId::new("f1")],
            }]
        );
    }

    #[test]
    fn view_patch_of_none_keeps_every_operation() {
        let doc = three_pages();
        let ops = vec![PatchOp::PageRename {
            id: PageId::new("p1"),
            name: "Hidden".to_owned(),
        }];
        assert_eq!(view_patch(&patch(ops.clone()), None, &doc).ops, ops);
    }

    // ---------------------------------------------------------- the mask (slide-page-masking, D1)

    fn boxed(id: &str, kind: &str, x: f64, y: f64, w: f64, h: f64) -> Shape {
        serde_json::from_value(json!({
            "id": id, "kind": kind, "x": x, "y": y, "w": w, "h": h
        }))
        .expect("a shape")
    }

    /// The frame "f" at (0, 0) of 320 by 180, then `shapes`, on the page "p".
    fn framed(shapes: Vec<Shape>) -> Page {
        let mut all = vec![boxed("f", "frame", 0.0, 0.0, 320.0, 180.0)];
        all.extend(shapes);
        page("p", all)
    }

    fn ids(page: &Page) -> Vec<&str> {
        page.shapes.iter().map(|s| s.id.0.as_str()).collect()
    }

    #[test]
    fn mask_a_shape_touching_the_edge_is_outside() {
        let page = framed(vec![
            boxed("right", "postIt", 320.0, 10.0, 50.0, 50.0),
            boxed("left", "postIt", -50.0, 10.0, 50.0, 50.0),
            boxed("top", "postIt", 10.0, -50.0, 50.0, 50.0),
            boxed("bottom", "postIt", 10.0, 180.0, 50.0, 50.0),
            boxed("inside", "postIt", 10.0, 10.0, 50.0, 50.0),
        ]);
        assert_eq!(ids(&mask(&page, "f")), ["f", "inside"]);
    }

    #[test]
    fn mask_a_line_of_zero_height_inside_is_inside() {
        let page = framed(vec![boxed("line", "connector", 10.0, 50.0, 100.0, 0.0)]);
        assert_eq!(ids(&mask(&page, "f")), ["f", "line"]);
    }

    #[test]
    fn mask_the_turned_box_of_a_rotatable_kind_counts() {
        // Upright at 330..430 (outside); turned by 90 degrees about (330, 10): 230..330.
        let mut turned = boxed("turned", "postIt", 330.0, 10.0, 100.0, 100.0);
        turned.angle = Some(90.0);
        let page = framed(vec![turned]);
        assert_eq!(ids(&mask(&page, "f")), ["f", "turned"]);
    }

    #[test]
    fn mask_an_angle_on_a_kind_that_does_not_rotate_is_ignored() {
        let mut frame = boxed("other", "frame", 330.0, 10.0, 100.0, 100.0);
        frame.angle = Some(90.0);
        let page = framed(vec![frame]);
        assert_eq!(ids(&mask(&page, "f")), ["f"]);
    }

    #[test]
    fn mask_the_frame_is_always_kept() {
        let page = page(
            "p",
            vec![
                boxed("f", "frame", 0.0, 0.0, 0.0, 0.0),
                boxed("n", "postIt", 500.0, 500.0, 10.0, 10.0),
            ],
        );
        assert_eq!(ids(&mask(&page, "f")), ["f"]);
    }

    #[test]
    fn mask_an_absent_frame_keeps_no_shape() {
        let page = framed(vec![boxed("n", "postIt", 10.0, 10.0, 10.0, 10.0)]);
        let masked = mask(&page, "gone");
        assert_eq!(ids(&masked), Vec::<&str>::new());
        assert_eq!(masked.name, "");
        assert_eq!(masked.id, PageId::new("p"));
    }

    #[test]
    fn mask_a_parent_not_sent_is_removed() {
        let mut child = boxed("child", "postIt", 10.0, 10.0, 50.0, 50.0);
        child.parent = Some(ShapeId::new("away"));
        let mut kept = boxed("kept", "postIt", 100.0, 10.0, 50.0, 50.0);
        kept.parent = Some(ShapeId::new("f"));
        let page = framed(vec![
            child,
            kept,
            boxed("away", "postIt", 900.0, 900.0, 50.0, 50.0),
        ]);
        let masked = mask(&page, "f");
        assert_eq!(ids(&masked), ["f", "child", "kept"]);
        assert_eq!(masked.shapes[1].parent, None);
        assert_eq!(masked.shapes[2].parent, Some(ShapeId::new("f")));
    }

    #[test]
    fn view_document_masks_the_lent_page_and_its_assets() {
        // p2 lent for its frame f2 at (0, 0) of 100 by 100: the image i2 inside, i9 outside.
        let mut doc = three_pages();
        doc.pages[1].shapes = vec![
            shape("f2", "frame"),
            image("i2", "a2"),
            serde_json::from_value(json!({
                "id": "i9", "kind": "image", "x": 500.0, "y": 500.0, "w": 10.0, "h": 10.0,
                "asset": "a9"
            }))
            .expect("an image"),
        ];
        doc.assets.push(asset("a9"));
        let view = view_document(&doc, Some(&shared(&["p1", "p2"])), Some(("p2", "f2")));
        assert_eq!(page_ids(&view), ["p1", "p2"]);
        assert_eq!(view.pages[1].name, "");
        let assets: Vec<&str> = view.assets.iter().map(|a| a.id.as_str()).collect();
        assert_eq!(assets, ["a2"]);
        let text = serde_json::to_string(&view).expect("JSON");
        assert!(!text.contains("a9") && !text.contains("i9"), "{text}");
    }

    // ---------------------------------------------------------- the diff (slide-page-masking, D2)

    /// The page `old` once the operations `ops` applied, as the follower applies them.
    fn applied(old: &Page, ops: Vec<PatchOp>) -> Page {
        let mut doc = board_model::patch::fold(Document::default());
        doc.pages = vec![old.clone(), page("other", Vec::new())];
        board_model::patch::apply(&mut doc, &patch(ops));
        doc.pages.remove(0)
    }

    fn group(id: &str, parent: Option<&str>) -> board_model::Group {
        board_model::Group {
            id: board_model::GroupId::new(id),
            parent: parent.map(board_model::GroupId::new),
        }
    }

    fn sorted_groups(page: &Page) -> Vec<board_model::Group> {
        let mut groups = page.groups.clone();
        groups.sort_by(|a, b| a.id.0.cmp(&b.id.0));
        groups
    }

    #[test]
    fn diff_orders_the_kept_shapes_among_the_sent_shapes() {
        let old = page(
            "p",
            vec![
                shape("f", "frame"),
                shape("a", "postIt"),
                shape("b", "postIt"),
            ],
        );
        let new = page(
            "p",
            vec![
                shape("b", "postIt"),
                shape("c", "postIt"),
                shape("f", "frame"),
                shape("a", "postIt"),
            ],
        );
        let ops = diff(&old, &new);
        assert!(
            ops.iter().any(|op| matches!(op, PatchOp::Order { .. })),
            "{ops:?}"
        );
        assert_eq!(applied(&old, ops).shapes, new.shapes);
    }

    #[test]
    fn diff_groups_and_ungroups() {
        let mut old = page("p", vec![shape("a", "postIt")]);
        old.groups = vec![group("g1", None), group("g2", None)];
        let mut new = old.clone();
        new.groups = vec![group("g1", Some("g3")), group("g3", None)];
        let ops = diff(&old, &new);
        assert!(
            ops.contains(&PatchOp::Ungroup {
                page: PageId::new("p"),
                id: board_model::GroupId::new("g2"),
            }),
            "{ops:?}"
        );
        assert_eq!(sorted_groups(&applied(&old, ops)), sorted_groups(&new));
    }

    #[test]
    fn diff_gives_the_new_background() {
        let old = page("p", vec![shape("a", "postIt")]);
        let mut new = old.clone();
        new.background = Some("#112233".to_owned());
        new.background_ref = Some(2);
        let ops = diff(&old, &new);
        assert_eq!(
            ops,
            vec![PatchOp::PageBackground {
                id: PageId::new("p"),
                color: Some("#112233".to_owned()),
                slot: Some(2),
            }]
        );
        assert_eq!(diff(&new, &new), Vec::<PatchOp>::new());
    }

    #[test]
    fn diff_puts_a_kept_shape_whose_masked_form_changed() {
        // The connector's end attached again once its shape entered the slide, and a parent
        // given back.
        let free: Shape = serde_json::from_value(json!({
            "id": "c", "kind": "connector", "x": 0.0, "y": 0.0, "w": 10.0, "h": 10.0,
            "connector": {
                "from": { "x": 0.0, "y": 0.0 },
                "to": { "x": 10.0, "y": 10.0 }
            }
        }))
        .expect("a connector");
        let mut attached = free.clone();
        let end = &mut attached.connector.as_mut().expect("a connector").to;
        end.shape = Some(ShapeId::new("n"));
        end.anchor = Some(board_model::Anchor::Left);
        let mut child = shape("k", "postIt");
        let old = page("p", vec![free, child.clone()]);
        child.parent = Some(ShapeId::new("n"));
        let new = page("p", vec![attached, child, shape("n", "postIt")]);
        let ops = diff(&old, &new);
        assert_eq!(applied(&old, ops).shapes, new.shapes);
    }
    /// A lent slide page holds only what the slide shows › A shape moved into the slide reaches
    /// the follower (regression: a page holding two shapes of the same id, which a page creation
    /// can bring, never panics the diff and never names a hidden shape).
    #[test]
    fn diff_of_a_page_with_two_shapes_of_the_same_id_never_panics() {
        let mut doc = three_pages();
        doc.pages[1] = framed(vec![
            boxed("x", "postIt", 900.0, 900.0, 50.0, 50.0),
            boxed("x", "postIt", 10.0, 10.0, 50.0, 50.0),
            boxed("hidden", "postIt", 700.0, 700.0, 50.0, 50.0),
        ]);
        doc.pages[1].id = PageId::new("p2");
        let mut masked = Some(mask(&doc.pages[1], "f"));
        // The first x is put into the frame: the page now holds both x inside it.
        let put = patch(vec![PatchOp::Put {
            page: PageId::new("p2"),
            shape: boxed("x", "postIt", 20.0, 20.0, 50.0, 50.0),
            index: None,
        }]);
        board_model::patch::apply(&mut doc, &put);
        let view = view_lent_patch(&put, &shared(&["p2"]), &doc, ("p2", "f"), &mut masked);
        let text = serde_json::to_string(&view).expect("JSON");
        assert!(!text.contains("hidden"), "{text}");
        assert_eq!(masked.map(|m| ids(&m).len()), Some(3), "f and both x");
        // Both pages of the diff hold the same id twice, the new one more often.
        let old = page("p", vec![shape("x", "postIt")]);
        let new = page("p", vec![shape("x", "postIt"), shape("x", "postIt")]);
        let ops = diff(&old, &new);
        assert!(
            ops.iter().all(|op| match op {
                PatchOp::Order { id, .. }
                | PatchOp::Put {
                    shape: Shape { id, .. },
                    ..
                } => id.0 == "x",
                _ => true,
            }),
            "{ops:?}"
        );
    }
}

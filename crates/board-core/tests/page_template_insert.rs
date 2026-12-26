//! Spec `pages`, requirement "Inserting a template page" (change `insert-page-template`, design
//! D2): a template taken into the session and appended as a page under new ids. Each test names
//! its requirement and scenario in its doc line.

mod common;

use board_core::{ColorRefs, Delta, Document, DocumentColor, Editor, Input, PatchOp, Shape};
use board_model::{Group, GroupId, Page, TextFamily};
use common::patches::*;
use common::*;

/// A one-page template document whose page `name` holds `shapes` and `groups`.
fn template(name: &str, shapes: Vec<Shape>, groups: Vec<Group>) -> Document {
    let mut p = page("page-t", name, shapes);
    p.groups = groups;
    board_model::patch::unfold(Document {
        pages: vec![p],
        next_id: 50,
        ..Document::default()
    })
}

/// An editor on the one page "Today" holding `shapes`, with the author seed `ab`.
fn today(shapes: Vec<Shape>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        pages: vec![page("page-0", "Today", Vec::new())],
        next_id: 10,
        ..Document::default()
    });
    seed(&mut e, "ab");
    e
}

/// Takes `doc` in as the pending template and inserts it.
fn insert(e: &mut Editor, doc: Document) -> Delta {
    e.take_template_page(doc);
    e.handle(Input::InsertTemplatePage { t: 0.0 })
}

/// The page at `index` with its content.
fn page_at(e: &Editor, index: usize) -> Page {
    e.document()
        .pages_view()
        .into_iter()
        .nth(index)
        .expect("a page")
}

mod inserting_a_template_page {
    use super::*;

    /// Inserting a template page › An inserted page is appended under new ids
    #[test]
    fn an_inserted_page_is_appended_under_new_ids() {
        let mut a = shape("postIt-4", "postIt", None, (600.0, 0.0, 120.0, 120.0));
        a.group = Some(GroupId::new("group-3"));
        let mut b = shape("postIt-5", "postIt", None, (800.0, 0.0, 120.0, 120.0));
        b.group = Some(GroupId::new("group-3"));
        let wire = connector(
            "connector-6",
            on("postIt-4", board_core::Anchor::Right),
            on("postIt-5", board_core::Anchor::Left),
            board_core::Route::Straight,
        );
        let teams = template(
            "Teams",
            vec![
                shape("base-1", "base", None, (0.0, 0.0, 416.0, 400.0)),
                shape(
                    "crew-2",
                    "crewBar",
                    Some("base-1"),
                    (20.0, 100.0, 300.0, 44.0),
                ),
                a,
                b,
                wire,
            ],
            vec![Group {
                id: GroupId::new("group-3"),
                parent: None,
            }],
        );
        let mut e = today(Vec::new());

        insert(&mut e, teams.clone());
        insert(&mut e, teams);

        assert_eq!(page_names(&e), ["Today", "Teams", "Teams"]);
        assert_eq!(e.document().current_page, 2);
        assert!(e.selection().is_empty(), "nothing selected");
        let template_ids = [
            "base-1",
            "crew-2",
            "postIt-4",
            "postIt-5",
            "connector-6",
            "group-3",
        ];
        let mut seen: Vec<String> = Vec::new();
        for index in [1, 2] {
            let p = page_at(&e, index);
            assert!(p.id.0.starts_with("page-ab-"), "{}", p.id.0);
            let kinds: Vec<&str> = p.shapes.iter().map(|s| s.kind.0.as_str()).collect();
            assert_eq!(kinds, ["base", "crewBar", "postIt", "postIt", "connector"]);
            let base = &p.shapes[0];
            assert!(base.id.0.starts_with("base-ab-"), "{}", base.id.0);
            assert_eq!(p.shapes[1].parent.as_ref(), Some(&base.id));
            assert_eq!(p.groups.len(), 1);
            let group = &p.groups[0].id;
            assert!(group.0.starts_with("group-ab-"), "{}", group.0);
            assert_eq!(p.shapes[2].group.as_ref(), Some(group));
            assert_eq!(p.shapes[3].group.as_ref(), Some(group));
            let ends = p.shapes[4].connector.as_ref().expect("a connector");
            assert_eq!(ends.from.shape.as_ref(), Some(&p.shapes[2].id));
            assert_eq!(ends.to.shape.as_ref(), Some(&p.shapes[3].id));
            let ids = std::iter::once(p.id.0.clone())
                .chain(p.shapes.iter().map(|s| s.id.0.clone()))
                .chain(p.groups.iter().map(|g| g.id.0.clone()));
            for id in ids {
                assert!(!template_ids.contains(&id.as_str()), "{id} is new");
                assert!(!seen.contains(&id), "{id} is not shared");
                seen.push(id);
            }
        }
        assert_eq!(e.document().page_invariants(), Ok(()));
    }

    /// Inserting a template page › Frames of a template are left out and the slides of the board
    /// stay
    #[test]
    fn frames_of_a_template_are_left_out_and_the_slides_of_the_board_stay() {
        let mut a = shape("frame-a", "frame", None, (0.0, 0.0, 640.0, 360.0));
        a.name = Some("A".to_owned());
        let mut e = Editor::new();
        e.seed(Document {
            shapes: vec![a],
            pages: vec![page("page-0", "Today", Vec::new())],
            presentation: vec![board_core::ShapeId::new("frame-a")],
            next_id: 10,
            ..Document::default()
        });
        let mut intro = shape("frame-1", "frame", None, (0.0, 0.0, 640.0, 360.0));
        intro.name = Some("Intro".to_owned());
        let mut doc = template(
            "Teams",
            vec![
                intro,
                shape(
                    "postIt-2",
                    "postIt",
                    Some("frame-1"),
                    (40.0, 40.0, 120.0, 120.0),
                ),
                shape("base-3", "base", None, (800.0, 0.0, 416.0, 400.0)),
            ],
            Vec::new(),
        );
        doc.presentation = vec![board_core::ShapeId::new("frame-1")];

        insert(&mut e, doc);

        let p = page_at(&e, 1);
        let placed: Vec<(&str, f64, f64)> = p
            .shapes
            .iter()
            .map(|s| (s.kind.0.as_str(), s.x, s.y))
            .collect();
        assert_eq!(placed, [("postIt", 40.0, 40.0), ("base", 800.0, 0.0)]);
        assert_eq!(
            e.document().presentation,
            vec![board_core::ShapeId::new("frame-a")]
        );
    }

    /// Inserting a template page › An inserted page keeps the look of its template
    #[test]
    fn an_inserted_page_keeps_the_look_of_its_template() {
        let mut note = shape("postIt-1", "postIt", None, (0.0, 0.0, 120.0, 120.0));
        note.color_refs = Some(ColorRefs {
            fill: Some(2),
            ..ColorRefs::default()
        });
        let mut doc = template("Crews", vec![note], Vec::new());
        doc.document_colors = vec![DocumentColor {
            slot: 2,
            hex: "#123456".to_owned(),
            name: None,
        }];
        doc.settings.text_sizes.set(TextFamily::PostIt, Some(24));
        let mut e = Editor::new();
        let mut board = Document {
            pages: vec![page("page-0", "Today", Vec::new())],
            next_id: 10,
            document_colors: vec![DocumentColor {
                slot: 2,
                hex: "#ff0000".to_owned(),
                name: None,
            }],
            ..Document::default()
        };
        board.settings.text_sizes.set(TextFamily::PostIt, Some(12));
        e.seed(board);

        insert(&mut e, doc);

        let p = page_at(&e, 1);
        assert_eq!(p.shapes.len(), 1);
        let inserted = &p.shapes[0];
        assert_eq!(inserted.fill.as_deref(), Some("#123456"));
        assert_eq!(inserted.color_refs, None, "no reference to a slot");
        assert_eq!(inserted.font_size, Some(24));
    }

    /// Inserting a template page › An inserted page is one patch operation
    #[test]
    fn an_inserted_page_is_one_patch_operation() {
        let mut e = today(Vec::new());
        let doc = template(
            "Teams",
            vec![
                shape("base-1", "base", None, (0.0, 0.0, 416.0, 400.0)),
                shape("postIt-2", "postIt", None, (600.0, 0.0, 120.0, 120.0)),
            ],
            Vec::new(),
        );

        let delta = insert(&mut e, doc);

        let patch = patch_of(&delta, "insert");
        assert_eq!(patch.ops.len(), 1, "{:?}", patch.ops);
        let PatchOp::PageCreate { page, index } = &patch.ops[0] else {
            panic!("a page creation: {:?}", patch.ops[0]);
        };
        assert_eq!(*index, 1);
        let ids: Vec<&str> = page.shapes.iter().map(|s| s.id.0.as_str()).collect();
        assert_eq!(ids, page_ids(&e, &page.id.0));
        assert_eq!(ids.len(), 2);
        assert!(!ids.contains(&"base-1") && !ids.contains(&"postIt-2"));
        assert_eq!(e.undo_count(), 1);
    }
}

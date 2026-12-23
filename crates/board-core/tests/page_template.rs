//! The snapshot of a page as a template and the frames of the template editor (change
//! `personal-page-templates`, design D8 and D9), at the level of the core: the document that
//! `page_template` gives, read through `pages_view` so that the test holds whatever page is
//! current, and a session that does not allow frames. Each test names its requirement and
//! scenario in its doc line.

mod common;

use board_core::template::page_template;
use board_core::{AssetRef, ColorRefs, Document, DocumentColor, Input, Shape, ShapeId};
use board_model::{Group, GroupId, HiddenTools, Page, PageId, TextFamily, TextSizes, ToolFamily};
use common::*;

/// A Post-it `id` at `(x, y)`.
fn post_it(id: &str, x: f64, y: f64) -> Shape {
    shape(id, "postIt", None, (x, y, 120.0, 120.0))
}

/// An image `id` at `(x, y)` showing `asset`.
fn image(id: &str, x: f64, y: f64, asset: &str) -> Shape {
    let mut s = shape(id, "image", None, (x, y, 40.0, 30.0));
    s.asset = Some(asset.to_owned());
    s
}

/// A frame `id` named `name` at `(x, y)`.
fn frame(id: &str, name: &str, x: f64, y: f64) -> Shape {
    let mut s = shape(id, "frame", None, (x, y, 640.0, 360.0));
    s.name = Some(name.to_owned());
    s
}

fn asset(id: &str) -> AssetRef {
    AssetRef {
        id: id.to_owned(),
        mime: "image/png".to_owned(),
        size: 10,
    }
}

/// A page `id` named `name` holding `shapes` and `groups`.
fn page_of(id: &str, name: &str, shapes: Vec<Shape>, groups: Vec<Group>) -> Page {
    let mut p = page(id, name, shapes);
    p.groups = groups;
    p
}

/// A document of the folded pages `pages`, the first current.
fn doc_of(pages: Vec<Page>) -> Document {
    board_model::patch::unfold(Document {
        pages,
        next_id: 50,
        ..Document::default()
    })
}

/// The only page of `doc`, with its content.
fn only_page(doc: &Document) -> Page {
    let pages = doc.pages_view();
    assert_eq!(pages.len(), 1, "one page: {pages:?}");
    pages.into_iter().next().expect("a page")
}

/// The shape `id` of `page`.
fn find<'a>(page: &'a Page, id: &str) -> &'a Shape {
    page.shapes
        .iter()
        .find(|s| s.id.0 == id)
        .unwrap_or_else(|| panic!("{id} is on the page"))
}

/// The ids of the shapes of `page`, in paint order.
fn shape_ids(page: &Page) -> Vec<&str> {
    page.shapes.iter().map(|s| s.id.0.as_str()).collect()
}

mod a_page_exported_as_a_template_is_a_self_contained_one_page_file {
    use super::*;

    /// A page exported as a template is a self-contained one-page file › The exported file holds
    /// the page and the images it shows
    #[test]
    fn the_exported_file_holds_the_page_and_the_images_it_shows() {
        let group = GroupId::new("g1");
        let mut a = post_it("postIt-2", 500.0, 0.0);
        a.group = Some(group.clone());
        let mut b = post_it("postIt-3", 700.0, 0.0);
        b.group = Some(group.clone());
        let mut wire = connector(
            "connector-4",
            on("postIt-2", board_core::Anchor::Right),
            on("postIt-3", board_core::Anchor::Left),
            board_core::Route::Straight,
        );
        if let Some(c) = wire.connector.as_mut() {
            (c.from.x, c.from.y, c.to.x, c.to.y) = (620.0, 60.0, 700.0, 60.0);
        }
        let crews = page_of(
            "page-crews",
            "Crews",
            vec![
                shape(
                    "base-1",
                    "baseStronglyAligned",
                    None,
                    (0.0, 0.0, 416.0, 400.0),
                ),
                a,
                b,
                wire,
                image("image-5", 900.0, 0.0, "first"),
            ],
            vec![Group {
                id: group.clone(),
                parent: None,
            }],
        );
        let other = page_of(
            "page-other",
            "Other",
            vec![image("image-9", 0.0, 0.0, "second")],
            Vec::new(),
        );
        // "Other" is current: the page exported is a parked one.
        let mut doc = doc_of(vec![other, crews.clone()]);
        doc.assets = vec![asset("first"), asset("second")];
        let template = page_template(&doc, &PageId::new("page-crews"));
        let page = only_page(&template);
        assert_eq!(page.id.0, "page-crews");
        assert_eq!(page.name, "Crews");
        assert_eq!(
            shape_ids(&page),
            ["base-1", "postIt-2", "postIt-3", "connector-4", "image-5"]
        );
        for source in &crews.shapes {
            let kept = find(&page, &source.id.0);
            assert_eq!(
                (kept.x, kept.y, kept.w, kept.h),
                (source.x, source.y, source.w, source.h)
            );
        }
        assert_eq!(find(&page, "postIt-2").group, Some(group.clone()));
        assert_eq!(find(&page, "postIt-3").group, Some(group.clone()));
        assert_eq!(page.groups.len(), 1, "{:?}", page.groups);
        let c = find(&page, "connector-4")
            .connector
            .clone()
            .expect("a connector");
        assert_eq!(c.from.shape, Some(ShapeId::new("postIt-2")));
        assert_eq!(c.to.shape, Some(ShapeId::new("postIt-3")));
        assert_eq!(template.assets, vec![asset("first")]);
        assert_eq!(template.meta.title.as_deref(), Some("Crews"));
    }

    /// A page exported as a template is a self-contained one-page file › Frames are left out and
    /// the rest keeps its place
    #[test]
    fn frames_are_left_out_and_the_rest_keeps_its_place() {
        let inside = post_it("postIt-2", 40.0, 40.0);
        let base = shape(
            "base-3",
            "baseStronglyAligned",
            None,
            (900.0, 0.0, 416.0, 400.0),
        );
        let mut wire = connector(
            "connector-4",
            on("frame-1", board_core::Anchor::Right),
            on("base-3", board_core::Anchor::Left),
            board_core::Route::Straight,
        );
        if let Some(c) = wire.connector.as_mut() {
            (c.from.x, c.from.y, c.to.x, c.to.y) = (640.0, 180.0, 900.0, 200.0);
        }
        let crews = page_of(
            "page-crews",
            "Crews",
            vec![
                frame("frame-1", "Intro", 0.0, 0.0),
                inside.clone(),
                base.clone(),
                wire,
            ],
            Vec::new(),
        );
        let mut doc = doc_of(vec![crews]);
        doc.presentation = vec![ShapeId::new("frame-1")];
        let template = page_template(&doc, &PageId::new("page-crews"));
        let page = only_page(&template);
        assert_eq!(shape_ids(&page), ["postIt-2", "base-3", "connector-4"]);
        assert_eq!(
            (find(&page, "postIt-2").x, find(&page, "postIt-2").y),
            (40.0, 40.0)
        );
        assert_eq!(
            (find(&page, "base-3").x, find(&page, "base-3").y),
            (900.0, 0.0)
        );
        let c = find(&page, "connector-4")
            .connector
            .clone()
            .expect("a connector");
        assert_eq!(
            (c.from.shape.clone(), c.from.anchor, c.from.x, c.from.y),
            (None, None, 640.0, 180.0),
            "the end on the frame is left free at its point"
        );
        assert_eq!(c.to.shape, Some(ShapeId::new("base-3")));
        assert!(template.presentation.is_empty(), "no slide sequence");
    }

    /// The document of the colour and text-size scenarios: slot 2 `#123456`, a Post-it text size
    /// of 24, and a page "Crews" whose Post-it fill and background follow slot 2.
    fn styled() -> Document {
        let mut note = post_it("postIt-1", 0.0, 0.0);
        note.fill = Some("#123456".to_owned());
        note.color_refs = Some(ColorRefs {
            fill: Some(2),
            ..ColorRefs::default()
        });
        let mut crews = page_of("page-crews", "Crews", vec![note], Vec::new());
        crews.background = Some("#123456".to_owned());
        crews.background_ref = Some(2);
        let mut doc = doc_of(vec![crews]);
        doc.document_colors = vec![DocumentColor {
            slot: 2,
            hex: "#123456".to_owned(),
            name: None,
        }];
        doc.settings.text_sizes.set(TextFamily::PostIt, Some(24));
        doc
    }

    /// A page exported as a template is a self-contained one-page file › Document colours and
    /// text sizes are written out
    #[test]
    fn document_colours_and_text_sizes_are_written_out() {
        let template = page_template(&styled(), &PageId::new("page-crews"));
        let page = only_page(&template);
        let note = find(&page, "postIt-1");
        assert_eq!(note.fill.as_deref(), Some("#123456"));
        assert_eq!(note.color_refs, None, "no reference to a slot");
        assert_eq!(note.font_size, Some(24));
        assert_eq!(page.background.as_deref(), Some("#123456"));
        assert_eq!(page.background_ref, None);
        assert!(template.document_colors.is_empty(), "no document colours");
        assert_eq!(template.settings.text_sizes, TextSizes::default());
    }

    /// A page exported as a template is a self-contained one-page file › The tool set travels
    /// with the page
    #[test]
    fn the_tool_set_travels_with_the_page() {
        let mut crews = page_of("page-crews", "Crews", Vec::new(), Vec::new());
        crews.hidden_tools = HiddenTools::new([ToolFamily::Diagram], []);
        let other = page_of("page-other", "Other", Vec::new(), Vec::new());
        let template = page_template(&doc_of(vec![other, crews]), &PageId::new("page-crews"));
        assert_eq!(
            only_page(&template).hidden_tools,
            HiddenTools::new([ToolFamily::Diagram], [])
        );
    }

    /// A page exported as a template is a self-contained one-page file › An exported template
    /// keeps its look in another document
    #[test]
    fn an_exported_template_keeps_its_look_in_another_document() {
        let template = page_template(&styled(), &PageId::new("page-crews"));
        let mut e = editor(Vec::new());
        e.open(template, Default::default());
        let mut sizes = TextSizes::default();
        sizes.set(TextFamily::PostIt, Some(12));
        e.handle(Input::ApplyDocumentStyle {
            colors: Some(vec![DocumentColor {
                slot: 2,
                hex: "#ff0000".to_owned(),
                name: None,
            }]),
            text_sizes: Some(sizes),
            heights: Vec::new(),
            t: 0.0,
        });
        let note = get(&e, "postIt-1");
        assert_eq!(note.fill.as_deref(), Some("#123456"));
        assert_eq!(note.font_size, Some(24));
        assert_eq!(
            e.document().settings.text_sizes.get(TextFamily::PostIt),
            Some(12)
        );
    }
}

mod the_template_editor_keeps_one_page_and_no_frame {
    use super::*;

    /// A clipboard holding a frame and a Post-it inside it, as a copy writes it.
    fn frame_and_post_it() -> board_model::Fragment {
        board_model::Fragment {
            shapes: vec![frame("c0", "Intro", 0.0, 0.0), post_it("c1", 40.0, 40.0)],
            groups: Vec::new(),
        }
    }

    /// Pastes `fragment` at the screen point `(400, 300)`.
    fn paste(e: &mut board_core::Editor, fragment: &board_model::Fragment) {
        e.handle(Input::Paste {
            fragment: fragment.clone(),
            x: 400.0,
            y: 300.0,
            t: 0.0,
        });
    }

    /// The template editor keeps one page and no frame › A pasted frame is left out in the
    /// template editor
    #[test]
    fn a_pasted_frame_is_left_out_in_the_template_editor() {
        // Where an ordinary session puts the Post-it of the same paste.
        let mut board = editor(Vec::new());
        paste(&mut board, &frame_and_post_it());
        assert_eq!(kinds(&board), ["frame", "postIt"]);
        let placed = board.document().shapes[1].clone();
        let mut e = editor(Vec::new());
        e.set_frames_allowed(false);
        paste(&mut e, &frame_and_post_it());
        assert_eq!(kinds(&e), ["postIt"], "the Post-it and no frame");
        let note = &e.document().shapes[0];
        assert_eq!((note.x, note.y), (placed.x, placed.y), "at its place");
        assert!(e.document().presentation.is_empty(), "no slide");
        assert_eq!(e.undo_count(), 1, "one step");
        key(&mut e, "z", accel());
        assert!(kinds(&e).is_empty(), "one undo removes the paste");
        key(
            &mut e,
            "z",
            board_core::Mods {
                shift: true,
                ..accel()
            },
        );
        assert_eq!(kinds(&e), ["postIt"], "the redo puts it back");
    }
}

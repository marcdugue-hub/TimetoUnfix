//! Shared helpers of the black-box tests: documents, raw input and reading the editor state.
#![allow(dead_code)]

use board_core::{
    Anchor, Connector, Document, Editor, End, Input, KindId, Mods, Route, Settings, Shape, ShapeId,
};

pub fn shape(id: &str, kind: &str, parent: Option<&str>, b: (f64, f64, f64, f64)) -> Shape {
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

// `..Default` keeps the tests compiling when the document gains fields with defaults.
#[allow(clippy::needless_update)]
pub fn editor(shapes: Vec<Shape>) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Turns the alignment guides off, as the toolbar switch does. A test that is about something
/// else than the guides states that the alignment must not shift its gesture (`alignment-guides`,
/// design D8).
pub fn guides_off(e: &mut Editor) {
    e.handle(Input::SetGuides {
        enabled: false,
        t: 0.0,
    });
}

pub fn mods() -> Mods {
    Mods::default()
}

pub fn shift() -> Mods {
    Mods {
        shift: true,
        ..Mods::default()
    }
}

pub fn accel() -> Mods {
    Mods {
        accel: true,
        ..Mods::default()
    }
}

pub fn down(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
}

pub fn mv(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerMove {
        x,
        y,
        mods: mods(),
        t: 0.0,
    });
}

pub fn up(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
}

pub fn key(e: &mut Editor, k: &str, m: Mods) {
    e.handle(Input::KeyDown {
        key: k.to_owned(),
        mods: m,
        t: 0.0,
    });
}

pub fn click(e: &mut Editor, x: f64, y: f64) {
    down(e, x, y);
    up(e, x, y);
}

/// Press, move in 20 steps, release.
pub fn drag(e: &mut Editor, from: (f64, f64), to: (f64, f64)) {
    down(e, from.0, from.1);
    for i in 1..=20 {
        let t = f64::from(i) / 20.0;
        mv(
            e,
            from.0 + (to.0 - from.0) * t,
            from.1 + (to.1 - from.1) * t,
        );
    }
    up(e, to.0, to.1);
}

pub fn get<'a>(e: &'a Editor, id: &str) -> &'a Shape {
    e.document().find(&ShapeId::new(id)).expect(id)
}

pub fn pos(e: &Editor, id: &str) -> (f64, f64) {
    (get(e, id).x, get(e, id).y)
}

pub fn sel(e: &Editor) -> Vec<String> {
    e.selection().iter().map(|s| s.0.clone()).collect()
}

pub fn ids(e: &Editor) -> Vec<String> {
    e.document().shapes.iter().map(|s| s.id.0.clone()).collect()
}

pub fn arm(e: &mut Editor, kind: &str) {
    e.handle(Input::SetTool {
        kind: Some(kind.to_owned()),
        t: 0.0,
    });
}

/// The kind of the armed tool, read from the delta of a no-op input.
pub fn tool(e: &mut Editor) -> Option<String> {
    e.handle(Input::KeyUp {
        key: "Shift".to_owned(),
        mods: mods(),
        t: 0.0,
    })
    .tool
}

/// The center of a shape, in document coordinates.
pub fn center(e: &Editor, id: &str) -> (f64, f64) {
    let s = get(e, id);
    (s.x + s.w / 2.0, s.y + s.h / 2.0)
}

/// An editor with the Base non-overlap rule switched off (the member resize rule stays on).
#[allow(clippy::needless_update)]
pub fn editor_free(shapes: Vec<Shape>) -> Editor {
    editor_with(shapes, false, true)
}

/// An editor with the two document settings given: the Base non-overlap rule and the member
/// resize rule. The member scaling rule stays on.
#[allow(clippy::needless_update)]
pub fn editor_with(shapes: Vec<Shape>, non_overlap: bool, member_non_overlap: bool) -> Editor {
    let mut e = Editor::new();
    e.seed(Document {
        shapes,
        settings: Settings {
            non_overlap,
            member_non_overlap,
            ..Settings::default()
        },
        ..Document::default()
    });
    e
}

pub fn kinds(e: &Editor) -> Vec<String> {
    e.document()
        .shapes
        .iter()
        .map(|s| s.kind.as_str().to_owned())
        .collect()
}

/// A click with Shift held.
pub fn shift_click(e: &mut Editor, x: f64, y: f64) {
    e.handle(Input::PointerDown {
        x,
        y,
        button: 0,
        mods: shift(),
        t: 0.0,
    });
    e.handle(Input::PointerUp {
        x,
        y,
        button: 0,
        mods: shift(),
        t: 0.0,
    });
}

// ------------------------------------------------------------------ pages (change `pages-model`)

/// A page of a document with its content.
pub fn page(id: &str, name: &str, shapes: Vec<Shape>) -> board_model::Page {
    board_model::Page {
        id: board_model::PageId::new(id),
        name: name.to_owned(),
        shapes,
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }
}

/// An editor on a document of several pages, the first current: `first` is its content, every
/// other page is parked with its own. The counter of ids is `next_id`.
#[allow(clippy::needless_update)]
pub fn paged_editor(first: Vec<Shape>, others: Vec<board_model::Page>, next_id: u64) -> Editor {
    let mut pages = vec![page("page-0", "Page 1", Vec::new())];
    pages.extend(others);
    let mut e = Editor::new();
    e.seed(Document {
        shapes: first,
        pages,
        next_id,
        settings: Settings::default(),
        ..Document::default()
    });
    e
}

/// Arms the tool of `kind` and clicks at the screen point: a shape of that kind is created there.
pub fn create(e: &mut Editor, kind: &str, x: f64, y: f64) {
    arm(e, kind);
    click(e, x, y);
}

/// Every id the document holds: shapes and groups of every page, and the pages.
pub fn every_id(e: &Editor) -> Vec<String> {
    let d = e.document();
    d.all_shapes()
        .map(|s| s.id.0.clone())
        .chain(d.all_groups().map(|g| g.id.0.clone()))
        .chain(d.pages.iter().map(|p| p.id.0.clone()))
        .collect()
}

/// Makes the page `id` current, as the page sends it.
pub fn switch(e: &mut Editor, id: &str) -> board_core::Delta {
    e.handle(Input::SwitchPage {
        id: id.to_owned(),
        t: 0.0,
    })
}

/// The id of the current page.
pub fn current(e: &Editor) -> String {
    let d = e.document();
    d.pages[d.current_page].id.0.clone()
}

/// The ids of the shapes of the page `id`, wherever it is (current or parked).
pub fn page_ids(e: &Editor, id: &str) -> Vec<String> {
    e.document()
        .pages_view()
        .into_iter()
        .find(|p| p.id.0 == id)
        .map(|p| p.shapes.iter().map(|s| s.id.0.clone()).collect())
        .unwrap_or_default()
}

/// Turns the wheel with Control held at a screen point: a zoom about that point.
pub fn zoom_at(e: &mut Editor, x: f64, y: f64, dy: f64) {
    e.handle(Input::Wheel {
        x,
        y,
        dx: 0.0,
        dy,
        mods: Mods {
            ctrl: true,
            ..Mods::default()
        },
        t: 0.0,
    });
}

/// Turns the wheel with no modifier: a pan.
pub fn pan(e: &mut Editor, dx: f64, dy: f64) {
    e.handle(Input::Wheel {
        x: 0.0,
        y: 0.0,
        dx,
        dy,
        mods: Mods::default(),
        t: 0.0,
    });
}

/// A document of two pages: the first (`page-0`, current) holds the Base `A`, the second
/// (`page-5`, parked) holds the Crew bar `C`. The counter is at 6.
pub fn two_pages() -> Editor {
    paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![page(
            "page-5",
            "Page 2",
            vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
        )],
        6,
    )
}

/// Creates a page, with the name given or none.
pub fn create_page(e: &mut Editor, name: Option<&str>) -> board_core::Delta {
    e.handle(Input::CreatePage {
        name: name.map(str::to_owned),
        t: 0.0,
    })
}

/// The names of the pages, in order.
pub fn page_names(e: &Editor) -> Vec<String> {
    e.document().pages.iter().map(|p| p.name.clone()).collect()
}

/// The ids of the pages, in order.
pub fn page_list(e: &Editor) -> Vec<String> {
    e.document().pages.iter().map(|p| p.id.0.clone()).collect()
}

/// Renames the page `id`.
pub fn rename_page(e: &mut Editor, id: &str, name: &str) -> board_core::Delta {
    e.handle(Input::RenamePage {
        id: id.to_owned(),
        name: name.to_owned(),
        t: 0.0,
    })
}

/// A document of three pages "Page 1" (`page-0`, current, the Base `A`), "Page 2" (`page-5`,
/// the Crew bar `C`) and "Page 3" (`page-6`, the Crew bar `D`). The counter is at 7.
pub fn three_pages() -> Editor {
    paged_editor(
        vec![shape("A", "base", None, (100.0, 100.0, 300.0, 300.0))],
        vec![
            page(
                "page-5",
                "Page 2",
                vec![shape("C", "crewBar", None, (600.0, 600.0, 300.0, 44.0))],
            ),
            page(
                "page-6",
                "Page 3",
                vec![shape("D", "crewBar", None, (600.0, 900.0, 300.0, 44.0))],
            ),
        ],
        7,
    )
}

/// Moves the page `id` to the position `index`.
pub fn reorder_page(e: &mut Editor, id: &str, index: usize) -> board_core::Delta {
    e.handle(Input::ReorderPage {
        id: id.to_owned(),
        index,
        t: 0.0,
    })
}

/// Deletes the page `id`.
pub fn delete_page(e: &mut Editor, id: &str) -> board_core::Delta {
    e.handle(Input::DeletePage {
        id: id.to_owned(),
        t: 0.0,
    })
}

/// Duplicates the page `id`, with the name given or none.
pub fn duplicate_page(e: &mut Editor, id: &str, name: Option<&str>) -> board_core::Delta {
    e.handle(Input::DuplicatePage {
        id: id.to_owned(),
        name: name.map(str::to_owned),
        t: 0.0,
    })
}

/// Presses the undo shortcut.
pub fn undo(e: &mut Editor) -> board_core::Delta {
    e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: accel(),
        t: 0.0,
    })
}

/// Presses the redo shortcut.
pub fn redo(e: &mut Editor) -> board_core::Delta {
    e.handle(Input::KeyDown {
        key: "z".to_owned(),
        mods: Mods {
            shift: true,
            ..accel()
        },
        t: 0.0,
    })
}

/// The centre of the rotation handle the editor offers now, in document coordinates, or `None`.
pub fn rotate_handle(e: &mut Editor) -> Option<(f64, f64)> {
    e.full_delta().rotate.map(|h| (h.x, h.y))
}

/// The world centre of the drawn box of a shape (its turned box for a kind that rotates).
pub fn turned_centre(e: &Editor, id: &str) -> (f64, f64) {
    let c = board_core::rotation::centre(get(e, id));
    (c.x, c.y)
}

/// Presses the rotation handle of the only selected shape and drags the pointer `degrees`
/// clockwise around the centre of the shape, in ten steps, holding `m` (Shift snaps). With
/// `escape`, Escape is pressed before the release. Panics when no handle is offered.
pub fn turn_by(e: &mut Editor, degrees: f64, m: Mods, escape: bool) {
    let (hx, hy) = rotate_handle(e).expect("a rotation handle");
    let id = e.selection()[0].0.clone();
    let (cx, cy) = turned_centre(e, &id);
    let r = ((hx - cx).powi(2) + (hy - cy).powi(2)).sqrt();
    let start = (hy - cy).atan2(hx - cx);
    let doc_at = |deg: f64| {
        let a = start + deg.to_radians();
        (cx + r * a.cos(), cy + r * a.sin())
    };
    let at = |e: &Editor, deg: f64| {
        let (x, y) = doc_at(deg);
        e.to_screen(x, y)
    };
    let (px, py) = at(e, 0.0);
    e.handle(Input::PointerDown {
        x: px,
        y: py,
        button: 0,
        mods: m,
        t: 0.0,
    });
    let mut last = (px, py);
    for i in 1..=10 {
        last = at(e, degrees * f64::from(i) / 10.0);
        e.handle(Input::PointerMove {
            x: last.0,
            y: last.1,
            mods: m,
            t: 0.0,
        });
    }
    if escape {
        key(e, "Escape", mods());
    }
    e.handle(Input::PointerUp {
        x: last.0,
        y: last.1,
        button: 0,
        mods: m,
        t: 0.0,
    });
}

// ------------------------------------------------------------------ connectors (change `connectors-model`)

/// A free rectangle of the Shapes group, 160 by 100, at `(x, y)`.
pub fn rect(id: &str, x: f64, y: f64) -> Shape {
    shape(id, "shapeRect", None, (x, y, 160.0, 100.0))
}

/// A free end at a point of the page.
pub fn at(x: f64, y: f64) -> End {
    End {
        x,
        y,
        shape: None,
        anchor: None,
    }
}

/// An end attached to `anchor` of the shape `id`. Its point is left for the core to compute.
pub fn on(id: &str, anchor: Anchor) -> End {
    End {
        x: 0.0,
        y: 0.0,
        shape: Some(ShapeId::new(id)),
        anchor: Some(anchor),
    }
}

/// A connector between two ends, with no route: the core computes it (design D6). Its box is the
/// box of the free points it holds.
pub fn connector(id: &str, from: End, to: End, route: Route) -> Shape {
    let free: Vec<(f64, f64)> = [&from, &to]
        .into_iter()
        .filter(|e| e.shape.is_none())
        .map(|e| (e.x, e.y))
        .collect();
    let min_x = free.iter().map(|p| p.0).fold(f64::INFINITY, f64::min);
    let min_y = free.iter().map(|p| p.1).fold(f64::INFINITY, f64::min);
    let max_x = free.iter().map(|p| p.0).fold(f64::NEG_INFINITY, f64::max);
    let max_y = free.iter().map(|p| p.1).fold(f64::NEG_INFINITY, f64::max);
    let b = if free.is_empty() {
        (0.0, 0.0, 0.0, 0.0)
    } else {
        (min_x, min_y, max_x - min_x, max_y - min_y)
    };
    let mut s = shape(id, "connector", None, b);
    s.connector = Some(Connector {
        from,
        to,
        route,
        points: Vec::new(),
        start_head: None,
        end_head: None,
        label_at: None,
        // Every field a later change adds takes its default (`path` of edit-bezier-connectors).
        ..serde_json::from_str::<Connector>(r#"{"from":{"x":0,"y":0},"to":{"x":0,"y":0}}"#)
            .expect("a connector")
    });
    s
}

/// An elbow connector between two ends.
pub fn elbow(id: &str, from: End, to: End) -> Shape {
    connector(id, from, to, Route::Elbow)
}

/// The data of the connector `id`.
pub fn connector_of(e: &Editor, id: &str) -> Connector {
    get(e, id)
        .connector
        .clone()
        .unwrap_or_else(|| panic!("{id} holds no connector"))
}

/// The route of the connector `id`, its points rounded to a thousandth.
pub fn route_of(e: &Editor, id: &str) -> Vec<(f64, f64)> {
    connector_of(e, id)
        .points
        .iter()
        .map(|p| (round(p[0]), round(p[1])))
        .collect()
}

/// The point of an end, rounded to a thousandth.
pub fn point_of(end: &End) -> (f64, f64) {
    (round(end.x), round(end.y))
}

fn round(v: f64) -> f64 {
    (v * 1000.0).round() / 1000.0
}
pub mod commands;
pub mod fixtures;
pub mod patches;

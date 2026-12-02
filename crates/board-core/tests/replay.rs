//! `board-core` / Deterministic gesture replay / Replay runs without a browser.
//!
//! Each fixture was recorded from a real session in the browser by `e2e/replay-fixtures.spec.ts`:
//! the starting document, the raw input events, and the document, history and selection the page
//! ended with. Replaying the events here, with no browser and no page, must give exactly the same
//! state: the same `f64` bits, not a tolerance. The Playwright side replays the same files in
//! Chromium, so one set of fixtures proves parity across native, WASM and the browser.

use std::path::PathBuf;

use board_core::{Camera, Document, Editor, HistoryCounts, Input};
use serde::Deserialize;

#[derive(Deserialize)]
struct Expected {
    document: Document,
    history: HistoryCounts,
    selection: Vec<String>,
    camera: Camera,
}

#[derive(Deserialize)]
struct Fixture {
    name: String,
    document: Document,
    camera: Option<Camera>,
    log: Vec<Input>,
    expected: Expected,
}

fn fixtures() -> Vec<Fixture> {
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures");
    let mut paths: Vec<PathBuf> = std::fs::read_dir(&dir)
        .expect("fixtures directory")
        .map(|e| e.expect("entry").path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    paths.sort();
    paths
        .iter()
        .map(|p| {
            let text = std::fs::read_to_string(p).expect("readable fixture");
            serde_json::from_str(&text).unwrap_or_else(|e| panic!("{}: {e}", p.display()))
        })
        .collect()
}

/// Replays a fixture on a fresh editor and compares it with what the browser ended with.
fn assert_replays(f: Fixture) {
    let mut editor = Editor::new();
    editor.seed(f.document);
    if let Some(camera) = f.camera {
        editor.set_camera(camera);
    }
    for input in f.log {
        editor.handle(input);
    }
    assert_eq!(
        editor.document(),
        &f.expected.document,
        "{}: document",
        f.name
    );
    assert_eq!(
        HistoryCounts {
            undo: editor.undo_count(),
            redo: editor.redo_count()
        },
        f.expected.history,
        "{}: history",
        f.name
    );
    let selection: Vec<String> = editor.selection().iter().map(|s| s.0.clone()).collect();
    assert_eq!(selection, f.expected.selection, "{}: selection", f.name);
    assert_eq!(editor.camera(), f.expected.camera, "{}: camera", f.name);
}

#[test]
fn replay_runs_without_a_browser() {
    let all = fixtures();
    assert!(
        all.len() >= 2,
        "expected the recorded fixtures, found {}",
        all.len()
    );
    for f in all {
        assert_replays(f);
    }
}

/// `board-core` / Deterministic gesture replay / Replay covers creation and deletion.
#[test]
fn replay_covers_creation_and_deletion() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "creation-and-deletion")
        .expect("the creation-and-deletion fixture, recorded by e2e/replay-fixtures.spec.ts");
    let tools = f
        .log
        .iter()
        .filter(|i| matches!(i, Input::SetTool { kind: Some(_), .. }))
        .count();
    assert!(
        tools >= 4,
        "the session arms a tool for each creation, found {tools}"
    );
    assert!(
        f.log
            .iter()
            .any(|i| matches!(i, Input::KeyDown { key, .. } if key == "Delete")),
        "the session deletes"
    );
    assert!(
        f.expected.document.next_id >= 4,
        "the counter of ids is part of what is replayed"
    );
    assert_replays(f);
}

/// `board-core` / Text edits and resizes replay identically / Replay with text needs no browser.
#[test]
fn replay_with_text_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "post-it-text")
        .expect("the post-it-text fixture, recorded by e2e/replay-fixtures.spec.ts");
    // The measures the page made are data in the log, so no layout engine is needed here.
    assert!(
        f.log.iter().any(|i| matches!(i, Input::CommitText { .. })),
        "the session edits a text"
    );
    assert!(
        f.log
            .iter()
            .any(|i| matches!(i, Input::TextMeasured { .. })),
        "the session resizes a post-it that holds a text, with the measure as data"
    );
    assert!(
        f.expected
            .document
            .shapes
            .iter()
            .any(|s| s.text.as_deref() == Some("Plan")),
        "the text is part of what is replayed"
    );
    assert_replays(f);
}

/// `board-core` / Avatars replay identically / Replay of the avatars needs no browser.
#[test]
fn replay_of_the_avatars_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "avatars")
        .expect("the avatars fixture, recorded by e2e/replay-fixtures.spec.ts");
    // The size of the name is data in the log, so no layout engine is needed here, and the click
    // on the name is hit-tested from it.
    assert!(
        f.log.iter().any(|i| matches!(i, Input::TextExtent { .. })),
        "the page reported the drawn size of the name"
    );
    for (what, found) in [
        (
            "face",
            f.log
                .iter()
                .any(|i| matches!(i, Input::SetAvatarFace { .. })),
        ),
        (
            "role",
            f.log
                .iter()
                .any(|i| matches!(i, Input::SetAvatarLead { .. })),
        ),
        (
            "edit",
            f.log
                .iter()
                .any(|i| matches!(i, Input::EditSelection { .. })),
        ),
        (
            "delete",
            f.log
                .iter()
                .any(|i| matches!(i, Input::DeleteSelection { .. })),
        ),
    ] {
        assert!(found, "the session changes the {what} with a command");
    }
    assert!(
        f.expected.document.shapes.iter().any(|s| s
            .avatar
            .as_ref()
            .is_some_and(|a| a.lead && a.face == "alien")),
        "the avatar is part of what is replayed"
    );
    assert_replays(f);
}

/// `board-core` / Stacking commands replay identically / Replay reproduces a session that reorders
/// the free stack, and needs no browser.
#[test]
fn replay_reproduces_a_session_that_reorders_the_free_stack() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "stacking")
        .expect("the stacking fixture, recorded by e2e/replay-fixtures.spec.ts");
    assert!(
        f.log
            .iter()
            .any(|i| matches!(i, Input::ContextPress { .. })),
        "the session right clicks a shape"
    );
    let commands = f
        .log
        .iter()
        .filter(|i| matches!(i, Input::Arrange { .. }))
        .count();
    assert_eq!(commands, 4, "the four commands of the free stack");
    assert_replays(f);
}

/// `connectors` / A session with connectors replays without a browser / Replay of the connectors
/// needs no browser: the routes of the recorded document are reproduced bit for bit.
#[test]
fn replay_reproduces_the_connectors_session() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "connectors")
        .expect("the connectors fixture, recorded by e2e/replay-fixtures.spec.ts");
    let routes = f
        .expected
        .document
        .shapes
        .iter()
        .filter_map(|s| s.connector.as_ref())
        .filter(|c| c.points.len() >= 2)
        .count();
    assert_eq!(routes, 2, "the two connectors left, with their routes");
    assert_replays(f);
}

/// `connectors` / A session that draws connectors replays without a browser / Replay of a drawing
/// session needs no browser: the drawn connectors, their ends and routes, the selection and the ids
/// of the recorded session are reproduced bit for bit (change `connectors-draw`).
#[test]
fn replay_of_a_drawing_session_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "connectors-draw")
        .expect("the connectors-draw fixture, recorded by e2e/replay-fixtures.spec.ts");
    let routes = f
        .expected
        .document
        .shapes
        .iter()
        .filter_map(|s| s.connector.as_ref())
        .filter(|c| c.points.len() >= 2)
        .count();
    assert_eq!(routes, 2, "the two drawn connectors, with their routes");
    assert_replays(f);
}

/// `frames` / A session with frames replays without a browser / Replay of a frames session needs
/// no browser: the frames, their names, the ratio and the ids of the recorded session are
/// reproduced bit for bit (change `frames`).
#[test]
fn replay_of_a_frames_session_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "frames")
        .expect("the frames fixture, recorded by e2e/replay-fixtures.spec.ts");
    let frames = f
        .expected
        .document
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "frame")
        .count();
    assert_eq!(frames, 2, "the two frames of the session");
    assert_replays(f);
}

/// `presentation` / A session with slides replays without a browser / Replay reproduces a session
/// with slides: the sequence and the transition of the recorded session are reproduced bit for bit
/// (change `presentation-sequence`).
#[test]
fn replay_reproduces_a_session_with_slides() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "presentation")
        .expect("the presentation fixture, recorded by e2e/replay-fixtures.spec.ts");
    assert!(
        f.expected.document.presentation.len() >= 3,
        "the session ends with slides"
    );
    assert_eq!(
        f.expected.document.settings.transition,
        board_model::Transition::Cut
    );
    assert_replays(f);
}

/// `presentation` / A session with slides replays without a browser / Replay of a slides session
/// needs no browser: the log holds the reorders, the rename, the transition and the operations on
/// the pages.
#[test]
fn replay_of_a_slides_session_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "presentation")
        .expect("the presentation fixture, recorded by e2e/replay-fixtures.spec.ts");
    let has = |pred: fn(&Input) -> bool| f.log.iter().any(pred);
    assert!(
        has(|i| matches!(i, Input::ReorderSlide { .. })),
        "a reorder"
    );
    assert!(has(|i| matches!(i, Input::RenameFrame { .. })), "a rename");
    assert!(
        has(|i| matches!(i, Input::SetTransition { .. })),
        "the transition"
    );
    assert!(
        has(|i| matches!(i, Input::DuplicatePage { .. })),
        "a duplicate"
    );
    assert!(has(|i| matches!(i, Input::DeletePage { .. })), "a deletion");
    assert_replays(f);
}

/// `board-core` / Commands replay identically / Replay with commands needs no browser.
#[test]
fn replay_with_commands_needs_no_browser() {
    let f = fixtures()
        .into_iter()
        .find(|f| f.name == "commands")
        .expect("the commands fixture, recorded by e2e/replay-fixtures.spec.ts");
    let commands = f
        .log
        .iter()
        .filter(|i| matches!(i, Input::Command { .. }))
        .count();
    assert!(
        commands >= 4,
        "the session applies commands, a failed one included, found {commands}"
    );
    assert_replays(f);
}

/// New ids carry the author seed of the session › A session with a seed replays identically.
///
/// The recorded inputs of a session given the seed `ab` (JSON, as the page records them): it
/// creates two Post-its and a Base, groups the Post-its and creates a page. Replayed twice with no
/// browser, it gives the same ids, counter and history, and the ids carry the seed.
#[test]
fn a_session_with_a_seed_replays_identically() {
    let m = r#"{"shift":false,"alt":false,"ctrl":false,"meta":false}"#;
    // Clicks a second apart, so that no two make a double click.
    let click = |x: f64, y: f64, t: u32| {
        format!(
            r#"{{"type":"pointerDown","x":{x},"y":{y},"button":0,"mods":{m},"t":{t}}},
               {{"type":"pointerUp","x":{x},"y":{y},"button":0,"mods":{m},"t":{t}}}"#
        )
    };
    let shift = r#"{"shift":true,"alt":false,"ctrl":false,"meta":false}"#;
    let log = format!(
        r#"[
        {{"type":"setAuthorSeed","seed":"ab","t":0}},
        {{"type":"setTool","kind":"postIt","t":0}}, {c1},
        {{"type":"commitText","text":"","minHeight":0,"t":0}},
        {{"type":"setTool","kind":"postIt","t":0}}, {c2},
        {{"type":"commitText","text":"","minHeight":0,"t":0}},
        {{"type":"setTool","kind":"base","t":0}}, {c3},
        {{"type":"keyDown","key":"Escape","mods":{m},"t":0}},
        {c4},
        {{"type":"pointerDown","x":700,"y":300,"button":0,"mods":{shift},"t":5000}},
        {{"type":"pointerUp","x":700,"y":300,"button":0,"mods":{shift},"t":5000}},
        {{"type":"groupUnits","t":0}},
        {{"type":"createPage","t":0}}
        ]"#,
        c1 = click(300.0, 300.0, 0),
        c2 = click(700.0, 300.0, 1000),
        c3 = click(500.0, 1200.0, 2000),
        c4 = click(300.0, 300.0, 4000),
    );
    let inputs: Vec<Input> = serde_json::from_str(&log).expect("the recorded inputs");
    let run = || {
        let mut editor = Editor::new();
        editor.seed(Document::default());
        for input in inputs.clone() {
            editor.handle(input);
        }
        (
            editor.document().clone(),
            editor.undo_count(),
            editor.redo_count(),
        )
    };
    let (first, undo, redo) = run();
    let ids: Vec<String> = first
        .all_shapes()
        .map(|s| s.id.0.clone())
        .chain(first.all_groups().map(|g| g.id.0.clone()))
        .chain(first.pages.iter().map(|p| p.id.0.clone()))
        .collect();
    for (prefix, count) in [("postIt-ab-", 2), ("base-ab-", 1), ("group-ab-", 1)] {
        assert_eq!(
            ids.iter().filter(|id| id.starts_with(prefix)).count(),
            count,
            "{prefix}: {ids:?}"
        );
    }
    assert!(
        ids.iter().any(|id| id.starts_with("page-ab-")),
        "the new page: {ids:?}"
    );
    let (second, undo2, redo2) = run();
    assert_eq!(first, second);
    assert_eq!(first.next_id, second.next_id);
    assert_eq!((undo, redo), (undo2, redo2));
    assert_eq!(undo, 5, "three creations, the group and the page");
}

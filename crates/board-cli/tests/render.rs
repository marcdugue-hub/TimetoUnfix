//! `ttufx render` (spec `agent-cli`, change `agent-render`): its usage, the resolution of its
//! target before the app starts, its output checks, and how it finds and starts the app.

mod common;

use common::{TempDir, run_env, run_in, valid};
#[cfg(unix)]
use common::{png, standin, unbase64};
use serde_json::{Value, json};

/// A folder holding a document written by `ttufx new`, `plan.ttufx`.
fn planned(name: &str) -> TempDir {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    dir
}

/// Render takes one target, a format and an output › A render needs one target
#[test]
fn a_render_needs_one_target() {
    let dir = planned("one-target");
    for args in [
        &["render", "plan.ttufx", "--out", "plan.png"][..],
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--presentation",
            "--out",
            "plan.png",
        ][..],
    ] {
        let out = run_in(dir.path(), args, None);
        assert_eq!(out.code, 2, "{args:?}: {out:?}");
        assert!(
            out.stderr.contains("Usage: ttufx render"),
            "{args:?}: the usage of render is not shown: {out:?}"
        );
        assert!(!dir.join("plan.png").exists(), "{args:?}: plan.png written");
    }
}

/// Render takes one target, a format and an output › A render needs an output
#[test]
fn a_render_needs_an_output() {
    let dir = planned("an-output");
    let out = run_in(dir.path(), &["render", "plan.ttufx", "--page", "1"], None);
    assert_eq!(out.code, 2, "{out:?}");
    assert!(out.stderr.contains("--out"), "{out:?}");
    assert!(
        out.stderr.contains("Usage: ttufx render"),
        "the usage of render is not shown: {out:?}"
    );
}

/// Render takes one target, a format and an output › An unknown format or scale is a usage error
#[test]
fn an_unknown_format_or_scale_is_a_usage_error() {
    let dir = planned("format-scale");
    for (args, output) in [
        (
            &[
                "render",
                "plan.ttufx",
                "--page",
                "1",
                "--format",
                "jpg",
                "--out",
                "plan.jpg",
            ][..],
            "plan.jpg",
        ),
        (
            &[
                "render",
                "plan.ttufx",
                "--page",
                "1",
                "--format",
                "png",
                "--scale",
                "5",
                "--out",
                "plan.png",
            ][..],
            "plan.png",
        ),
    ] {
        let out = run_in(dir.path(), args, None);
        assert_eq!(out.code, 2, "{args:?}: {out:?}");
        assert!(
            out.stderr.contains("Usage: ttufx render"),
            "{args:?}: the usage of render is not shown: {out:?}"
        );
        assert!(!dir.join(output).exists(), "{args:?}: {output} written");
    }
}

/// A folder holding `plan.ttufx`, written by `ttufx new` and then `ttufx apply` of `commands`
/// (the command language of `agent-commands`).
fn document(name: &str, commands: &[Value]) -> TempDir {
    let dir = planned(name);
    if !commands.is_empty() {
        dir.write(
            "commands.json",
            &Value::Array(valid(commands).to_vec()).to_string(),
        );
        let out = run_in(dir.path(), &["apply", "plan.ttufx", "commands.json"], None);
        assert_eq!(out.code, 0, "{out:?}");
        std::fs::remove_file(dir.join("commands.json")).expect("the commands are removed");
    }
    dir
}

/// The ids of the elements of `kind` on every page of `plan.ttufx`, in page order.
fn ids_of(dir: &TempDir, kind: &str) -> Vec<String> {
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    fn walk(elements: &[Value], kind: &str, ids: &mut Vec<String>) {
        for e in elements {
            if e["kind"] == kind {
                ids.push(e["id"].as_str().expect("an id").to_owned());
            }
            walk(e["children"].as_array().expect("children"), kind, ids);
        }
    }
    let mut ids = Vec::new();
    for page in out.json()["pages"].as_array().expect("pages") {
        walk(
            page["elements"].as_array().expect("elements"),
            kind,
            &mut ids,
        );
    }
    ids
}

/// Runs a render of `plan.ttufx` with `args`, `--app nowhere --json`, and checks that it failed
/// with `exit` and `code` before it looked for the app; returns the message of the error.
fn refused(dir: &TempDir, args: &[&str], exit: i32, code: &str) -> String {
    let mut all = vec!["render", "plan.ttufx"];
    all.extend_from_slice(args);
    all.extend_from_slice(&["--out", "out.png", "--app", "nowhere", "--json"]);
    let out = run_in(dir.path(), &all, None);
    assert_eq!(out.code, exit, "{all:?}: {out:?}");
    let json = out.json();
    assert_ne!(
        json["error"]["code"], "appNotFound",
        "{all:?}: the app was looked for before the target: {out:?}"
    );
    assert_eq!(json["error"]["code"], code, "{all:?}: {out:?}");
    assert!(!dir.join("out.png").exists(), "{all:?}: out.png written");
    json["error"]["message"]
        .as_str()
        .expect("a message")
        .to_owned()
}

fn frame(name: &str) -> Value {
    json!({"op": "create", "kind": "frame", "label": name})
}

fn post_it(text: &str) -> Value {
    json!({"op": "create", "kind": "postIt", "text": text})
}

fn new_page(name: &str) -> Value {
    json!({"op": "createPage", "name": name})
}

/// Render resolves its target in the document before it starts the app › A missing file is
/// reported before the app
#[test]
fn a_missing_file_is_reported_before_the_app() {
    let dir = TempDir::new("missing-file");
    let out = run_in(
        dir.path(),
        &[
            "render",
            "missing.ttufx",
            "--page",
            "1",
            "--out",
            "out.png",
            "--app",
            "nowhere",
            "--json",
        ],
        None,
    );
    assert_eq!(out.code, 3, "{out:?}");
    let json = out.json();
    assert_eq!(json["error"]["code"], "unreadableFile", "{out:?}");
    assert!(
        json["error"]["message"]
            .as_str()
            .is_some_and(|m| m.contains("missing.ttufx")),
        "{out:?}"
    );
    assert!(dir.names().is_empty(), "files written: {:?}", dir.names());
}

/// Render resolves its target in the document before it starts the app › An unknown frame is
/// reported with the frames of the document
#[test]
fn an_unknown_frame_is_reported_with_the_frames_of_the_document() {
    let dir = document(
        "unknown-frame",
        &[frame("Intro"), new_page("Second"), frame("Detail")],
    );
    let message = refused(&dir, &["--frame", "Outro"], 1, "unknownFrame");
    for name in ["Outro", "Intro", "Detail"] {
        assert!(message.contains(name), "{name} not named: {message}");
    }
}

/// Render resolves its target in the document before it starts the app › An unknown page is
/// reported with the pages of the document
#[test]
fn an_unknown_page_is_reported_with_the_pages_of_the_document() {
    let dir = document(
        "unknown-page",
        &[
            json!({"op": "setPage", "name": "Today"}),
            post_it("Now"),
            new_page("Target"),
            post_it("Later"),
        ],
    );
    for page in ["Later", "3"] {
        let message = refused(&dir, &["--page", page], 1, "unknownPage");
        for name in ["Today", "Target"] {
            assert!(
                message.contains(name),
                "--page {page}: {name} not named: {message}"
            );
        }
    }
}

/// Render resolves its target in the document before it starts the app › A frame name held twice
/// is ambiguous
#[test]
fn a_frame_name_held_twice_is_ambiguous() {
    let dir = document(
        "ambiguous-frame",
        &[frame("Intro"), new_page("Second"), frame("Intro")],
    );
    let frames = ids_of(&dir, "frame");
    assert_eq!(frames.len(), 2, "{frames:?}");
    let message = refused(&dir, &["--frame", "Intro"], 1, "ambiguousFrame");
    for id in &frames {
        assert!(message.contains(id.as_str()), "{id} not named: {message}");
    }
}

/// Render resolves its target in the document before it starts the app › Unknown or scattered
/// elements are refused
#[test]
fn unknown_or_scattered_elements_are_refused() {
    let dir = document(
        "scattered",
        &[post_it("One"), new_page("Second"), post_it("Two")],
    );
    let message = refused(&dir, &["--selection-of", "nope"], 1, "unknownElement");
    assert!(message.contains("nope"), "the id is not named: {message}");
    let notes = ids_of(&dir, "postIt");
    assert_eq!(notes.len(), 2, "{notes:?}");
    refused(
        &dir,
        &["--selection-of", &notes.join(",")],
        1,
        "elementsOnSeveralPages",
    );
}

/// Render resolves its target in the document before it starts the app › Nothing to draw is
/// refused
#[test]
fn nothing_to_draw_is_refused() {
    let dir = document(
        "nothing-to-draw",
        &[post_it("One"), new_page("Second"), frame("Only")],
    );
    refused(&dir, &["--page", "2"], 1, "nothingToExport");
    let dir = document("no-slide", &[post_it("One")]);
    refused(&dir, &["--presentation"], 1, "noSlide");
}

/// Render writes its output and nothing else › An output in a missing folder is refused
#[test]
fn an_output_in_a_missing_folder_is_refused() {
    let dir = document("missing-folder", &[post_it("One")]);
    let out = run_in(
        dir.path(),
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--out",
            "nowhere/page.png",
            "--app",
            "nowhere",
            "--json",
        ],
        None,
    );
    assert_eq!(out.code, 3, "{out:?}");
    assert_eq!(out.json()["error"]["code"], "unwritableOutput", "{out:?}");
    assert!(
        !dir.join("nowhere").exists(),
        "the folder nowhere was created"
    );
}

/// Render finds the app that draws › No app is found
#[test]
fn no_app_is_found() {
    let dir = document("no-app", &[post_it("One")]);
    let out = run_env(
        dir.path(),
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--out",
            "out.png",
            "--json",
        ],
        &[("TTUFX_APP", None)],
    );
    assert_eq!(out.code, 4, "{out:?}");
    let json = out.json();
    assert_eq!(json["error"]["code"], "appNotFound", "{out:?}");
    let message = json["error"]["message"].as_str().expect("a message");
    assert!(
        message.contains("--app") && message.contains("TTUFX_APP"),
        "{message}"
    );
    assert!(!dir.join("out.png").exists(), "out.png written");
}

/// The arguments the stand-in app in `folder` was started with, or none when it was not.
#[cfg(unix)]
fn calls(folder: &std::path::Path) -> Option<Vec<String>> {
    let text = std::fs::read_to_string(folder.join("calls.txt")).ok()?;
    Some(text.lines().map(str::to_owned).collect())
}

/// Render finds the app that draws › --app wins over TTUFX_APP
#[cfg(unix)]
#[test]
fn app_wins_over_ttufx_app() {
    let dir = document("app-wins", &[post_it("One")]);
    let a = standin(&dir.join("a"));
    let b = standin(&dir.join("b"));
    let source = dir.join("tiny.png");
    std::fs::write(&source, png(3, 2)).expect("a PNG");
    let out_path = dir.join("out.png");
    let env = [
        ("TTUFX_APP", Some(b.to_str().expect("a path"))),
        ("STANDIN_FROM", Some(source.to_str().expect("a path"))),
        ("STANDIN_TO", Some(out_path.to_str().expect("a path"))),
    ];
    let out = run_env(
        dir.path(),
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--out",
            "out.png",
            "--app",
            a.to_str().expect("a path"),
            "--json",
        ],
        &env,
    );
    assert_eq!(out.code, 0, "{out:?}");
    assert!(calls(&dir.join("a")).is_some(), "--app was not started");
    assert!(calls(&dir.join("b")).is_none(), "TTUFX_APP was started");
    std::fs::remove_file(dir.join("a/calls.txt")).expect("the calls of a");
    let out = run_env(
        dir.path(),
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--out",
            "out.png",
            "--json",
        ],
        &env,
    );
    assert_eq!(out.code, 0, "{out:?}");
    assert!(calls(&dir.join("b")).is_some(), "TTUFX_APP was not started");
    assert!(
        calls(&dir.join("a")).is_none(),
        "the app of --app was started"
    );
}

/// Render finds the app that draws › An app that fails is reported
#[cfg(unix)]
#[test]
fn an_app_that_fails_is_reported() {
    let dir = document("app-fails", &[post_it("One")]);
    let app = standin(&dir.join("standin"));
    let out = run_env(
        dir.path(),
        &[
            "render",
            "plan.ttufx",
            "--page",
            "1",
            "--out",
            "out.png",
            "--app",
            app.to_str().expect("a path"),
            "--json",
        ],
        &[("STANDIN_STATUS", Some("1"))],
    );
    assert_eq!(out.code, 4, "{out:?}");
    assert_eq!(out.json()["error"]["code"], "appFailed", "{out:?}");
    assert!(!dir.join("out.png").exists(), "out.png written");
}

/// A guard of design D2: the request of the render mode names the resolved ids and absolute
/// paths, and leaves the scale and the Background to the page unless the run sets them.
#[cfg(unix)]
#[test]
fn the_request_names_resolved_ids_and_absolute_paths() {
    let dir = document("request", &[frame("Intro"), post_it("One")]);
    let frame_id = ids_of(&dir, "frame").remove(0);
    let app = standin(&dir.join("standin"));
    let request = |extra: &[&str]| -> Value {
        let mut args = vec![
            "render",
            "plan.ttufx",
            "--frame",
            "Intro",
            "--format",
            "svg",
            "--out",
            "frame.svg",
            "--app",
            app.to_str().expect("a path"),
            "--json",
        ];
        args.extend_from_slice(extra);
        // The stand-in writes nothing: the run fails after the app was started, as it must.
        let out = run_env(dir.path(), &args, &[("STANDIN_STATUS", Some("70"))]);
        assert_eq!(out.code, 4, "{out:?}");
        let calls = calls(&dir.join("standin")).expect("the stand-in was started");
        let encoded = calls
            .iter()
            .find_map(|a| a.strip_prefix("--render="))
            .unwrap_or_else(|| panic!("no --render= argument: {calls:?}"));
        serde_json::from_slice(&unbase64(encoded)).expect("the request is JSON")
    };
    let plain = request(&[]);
    assert_eq!(plain["version"], 1, "{plain}");
    assert_eq!(
        plain["file"],
        dir.join("plan.ttufx").to_str().expect("a path"),
        "{plain}"
    );
    assert_eq!(
        plain["out"],
        dir.join("frame.svg").to_str().expect("a path"),
        "{plain}"
    );
    assert_eq!(plain["target"], json!({"frame": frame_id}), "{plain}");
    assert_eq!(plain["format"], "svg", "{plain}");
    assert!(plain.get("scale").is_none(), "{plain}");
    assert!(plain.get("background").is_none(), "{plain}");
    let set = request(&["--no-background", "--scale", "3"]);
    assert_eq!(set["background"], false, "{set}");
    assert_eq!(set["scale"], 3, "{set}");
}

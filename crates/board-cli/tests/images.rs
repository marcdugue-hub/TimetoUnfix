//! Apply takes an image by its path or by its bytes; The command line refuses the official cards
//! (spec `agent-cli`, design D7 and D8).

mod common;

use common::{TempDir, archive_names, base64, bytes, png, run_in, valid};
use serde_json::{Value, json};

fn planned(name: &str) -> TempDir {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    dir
}

/// Applies `commands` written in `input/commands.json` of `dir`, with `--json`.
fn apply(dir: &TempDir, commands: &[Value]) -> common::Output {
    std::fs::create_dir_all(dir.join("input")).expect("the input folder");
    std::fs::write(
        dir.join("input/commands.json"),
        // Every command of these tests is a command of the language (the card too).
        Value::Array(valid(commands).to_vec()).to_string(),
    )
    .expect("the commands");
    run_in(
        dir.path(),
        &["apply", "plan.ttufx", "input/commands.json", "--json"],
        None,
    )
}

/// The one image of `plan.ttufx`: its bounds and its asset.
fn the_image(dir: &TempDir) -> (Value, Value) {
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let description = out.json();
    let elements = description["pages"][0]["elements"]
        .as_array()
        .expect("elements")
        .clone();
    assert_eq!(elements.len(), 1, "{description}");
    assert_eq!(elements[0]["kind"], "image");
    (elements[0]["bounds"].clone(), elements[0]["asset"].clone())
}

fn assets(dir: &TempDir) -> Vec<String> {
    archive_names(&dir.join("plan.ttufx"))
        .into_iter()
        .filter(|n| n.starts_with("assets/"))
        .collect()
}

/// Apply takes an image by its path or by its bytes › An image from a path and from its bytes give
/// the same asset
#[test]
fn an_image_from_a_path_and_from_its_bytes_give_the_same_asset() {
    let logo = png(4, 2);
    let by_path = planned("image-path");
    std::fs::create_dir_all(by_path.join("input")).expect("the input folder");
    std::fs::write(by_path.join("input/logo.png"), &logo).expect("the logo");
    // The path is read from the folder of the commands file, not the working directory.
    let out = apply(
        &by_path,
        &[json!({"op": "create", "kind": "image", "image": {"path": "logo.png"}})],
    );
    assert_eq!(out.code, 0, "{out:?}");

    let by_bytes = planned("image-bytes");
    let out = apply(
        &by_bytes,
        &[json!({
            "op": "create",
            "kind": "image",
            "image": {"name": "logo.png", "data": base64(&logo)}
        })],
    );
    assert_eq!(out.code, 0, "{out:?}");

    let (path_bounds, path_asset) = the_image(&by_path);
    let (bytes_bounds, bytes_asset) = the_image(&by_bytes);
    assert_eq!(path_bounds["w"], bytes_bounds["w"]);
    assert_eq!(path_bounds["h"], bytes_bounds["h"]);
    assert!(path_asset.is_string(), "{path_asset}");
    assert_eq!(path_asset, bytes_asset);
    let entries = assets(&by_path);
    assert_eq!(entries.len(), 1, "{entries:?}");
    assert_eq!(entries, assets(&by_bytes));
}

/// Apply takes an image by its path or by its bytes › An image path that cannot be read is refused
#[test]
fn an_image_path_that_cannot_be_read_is_refused() {
    let dir = planned("image-missing");
    let before = bytes(&dir.join("plan.ttufx"));
    let out = apply(
        &dir,
        &[json!({"op": "create", "kind": "image", "image": {"path": "nothing.png"}})],
    );
    assert_eq!(out.code, 1, "{out:?}");
    let error = &out.json()["failed"]["error"];
    assert_eq!(error["code"], "invalidValue", "{error}");
    assert_eq!(error["pointer"], "/image/path", "{error}");
    assert!(
        error["message"]
            .as_str()
            .is_some_and(|m| m.contains("nothing.png")),
        "{error}"
    );
    assert_eq!(bytes(&dir.join("plan.ttufx")), before, "the file changed");
}

/// Apply takes an image by its path or by its bytes › An image path to a file that is not an image
/// is refused
#[test]
fn an_image_path_to_a_file_that_is_not_an_image_is_refused() {
    let dir = planned("image-text");
    let before = bytes(&dir.join("plan.ttufx"));
    std::fs::create_dir_all(dir.join("input")).expect("the input folder");
    std::fs::write(dir.join("input/notes.txt"), "just some notes").expect("the notes");
    let out = apply(
        &dir,
        &[json!({"op": "create", "kind": "image", "image": {"path": "notes.txt"}})],
    );
    assert_eq!(out.code, 1, "{out:?}");
    let error = &out.json()["failed"]["error"];
    assert_eq!(error["code"], "invalidImage", "{error}");
    assert_eq!(error["pointer"], "/image/data", "{error}");
    assert_eq!(bytes(&dir.join("plan.ttufx")), before, "the file changed");
}

/// The command line refuses the official cards › A card is refused by the command line
#[test]
fn a_card_is_refused_by_the_command_line() {
    let dir = planned("card");
    let before = bytes(&dir.join("plan.ttufx"));
    let out = apply(
        &dir,
        &[
            json!({"op": "create", "kind": "base", "label": "Acme"}),
            json!({
                "op": "create",
                "kind": "card",
                "in": "Acme",
                "card": {"deck": "crew-types", "file": "001-value-stream-crew.png"}
            }),
        ],
    );
    assert_eq!(out.code, 1, "{out:?}");
    let output = out.json();
    assert_eq!(output["failed"]["index"], 1, "{output}");
    let error = &output["failed"]["error"];
    assert_eq!(error["code"], "unsupportedKind", "{error}");
    assert_eq!(error["pointer"], "/card", "{error}");
    assert!(
        error["message"].as_str().is_some_and(|m| m.contains("app")),
        "{error}"
    );
    // Refused before any command is applied: no result.
    assert_eq!(output["results"], json!([]), "{output}");
    assert_eq!(bytes(&dir.join("plan.ttufx")), before, "the file changed");
}

//! Model, behavior and view stay apart (foundations, design D1). The compiler enforces the
//! direction of the dependencies between crates; this test reads the manifests and the sources
//! to enforce what the compiler cannot: which external libraries each layer may use.
//!
//! | Crate         | May depend on                                                      |
//! |---------------|--------------------------------------------------------------------|
//! | `board-model` | `serde`; `tsify`, `wasm-bindgen` (generated types only)            |
//! | `board-file`  | `board-model`, `zip`, `flate2`, `sha2`, `quick-xml`, `serde`, `serde_json` |
//! | `board-core`  | `board-model`, `serde`, `libm`; `tsify`, `wasm-bindgen` (types)    |
//! | `board-wasm`  | the other `board-*` crates and the binding tools                   |

use std::fs;
use std::path::{Path, PathBuf};

fn crates_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("crates directory")
        .to_path_buf()
}

/// Crates that must exist, with the dependencies their `[dependencies]` table may name.
const REQUIRED: &[(&str, &[&str])] = &[
    ("board-model", &["serde", "tsify", "wasm-bindgen"]),
    (
        "board-file",
        &[
            "board-model",
            "zip",
            // The pure Rust backend of the compressor, named for the wasm32 build.
            "flate2",
            "sha2",
            // The reader of the SVG sanitizer (image-import, design D3).
            "quick-xml",
            "serde",
            "serde_json",
        ],
    ),
    (
        "board-core",
        &["board-model", "serde", "libm", "tsify", "wasm-bindgen"],
    ),
    (
        "board-wasm",
        &[
            "board-core",
            "board-file",
            "board-model",
            // Derives for the types that only exist at the boundary.
            "serde",
            "tsify",
            "wasm-bindgen",
        ],
    ),
];

/// The names in the `[dependencies]` table of a manifest (dev-dependencies are tools of tests).
fn dependencies(manifest: &str) -> Vec<String> {
    let mut in_table = false;
    let mut names = Vec::new();
    for line in manifest.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            in_table = line == "[dependencies]";
            continue;
        }
        if in_table
            && !line.starts_with('#')
            && let Some((name, _)) = line.split_once('=')
        {
            names.push(name.trim().to_owned());
        }
    }
    names
}

fn read(path: &Path) -> String {
    fs::read_to_string(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

fn sources(dir: &Path) -> Vec<(String, String)> {
    let mut out = Vec::new();
    for entry in fs::read_dir(dir.join("src")).expect("src directory") {
        let path = entry.expect("entry").path();
        if path.extension().is_some_and(|x| x == "rs") {
            out.push((path.display().to_string(), read(&path)));
        }
    }
    out
}

fn check(name: &str, allowed: &[&str]) {
    let dir = crates_dir().join(name);
    for dep in dependencies(&read(&dir.join("Cargo.toml"))) {
        assert!(
            allowed.contains(&dep.as_str()),
            "{name} depends on `{dep}`, which its layer does not allow (allowed: {allowed:?})"
        );
    }
}

#[test]
fn every_crate_depends_only_on_what_its_layer_allows() {
    for (name, allowed) in REQUIRED {
        check(name, allowed);
    }
}

#[test]
fn the_model_has_no_math_library() {
    let dir = crates_dir().join("board-model");
    assert!(
        !read(&dir.join("Cargo.toml")).contains("libm"),
        "board-model names libm in its manifest"
    );
    for (path, source) in sources(&dir) {
        assert!(!source.contains("libm"), "{path} uses libm");
    }
}

#[test]
fn the_model_holds_no_behavior_of_the_other_layers() {
    for (path, source) in sources(&crates_dir().join("board-model")) {
        for banned in [
            "board_core",
            "board_file",
            "zip::",
            "sha2::",
            "serde_json::",
        ] {
            // Unit tests of the model may read JSON.
            let code = source.split("#[cfg(test)]").next().unwrap_or(&source);
            assert!(!code.contains(banned), "{path} uses `{banned}`");
        }
    }
}

#[test]
fn the_editor_cannot_reach_the_file_libraries() {
    for (path, source) in sources(&crates_dir().join("board-core")) {
        for banned in ["board_file", "zip::", "sha2::"] {
            assert!(!source.contains(banned), "{path} uses `{banned}`");
        }
    }
}

#[test]
fn the_codec_cannot_reach_the_editor() {
    let dir = crates_dir().join("board-file");
    for (path, source) in sources(&dir) {
        assert!(!source.contains("board_core"), "{path} uses board_core");
    }
}

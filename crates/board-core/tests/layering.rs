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
//! | `board-io`    | `board-core`, `board-file`, `board-model` (the glue of the shells)  |
//! | `board-cli`   | `board-core`, `board-file`, `board-model`, `board-io`, `serde`, `serde_json` |
//! | `board-server` | `board-model`, `board-file`, `axum`, `tokio`, `serde`, `serde_json`, `toml`, `rusqlite`, `zstd`, `tower-http`, `fs4`, `getrandom`, `openidconnect`, `sha2`, `hmac`, `base64` (never `board-core`) |
//! | `board-load`  | `tokio`, `tokio-tungstenite`, `futures-util`, `serde`, `serde_json`   |
//! | `board-oidc-fake` | `axum`, `tokio`, `serde`, `serde_json`, `rsa`, `jsonwebtoken`, `base64`, `getrandom` (dev only, no crate of the workspace) |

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
            "board-io",
            // Derives for the types that only exist at the boundary.
            "serde",
            "tsify",
            "wasm-bindgen",
        ],
    ),
    // The glue between the editor and the codec that the shells share (agent-cli, design D2).
    ("board-io", &["board-core", "board-file", "board-model"]),
    // The command line `ttufx` (agent-cli, design D1), a shell like the binding.
    (
        "board-cli",
        &[
            "board-core",
            "board-file",
            "board-model",
            "board-io",
            "serde",
            "serde_json",
        ],
    ),
    // The server of the online mode (sync-server, design D1): the documents, the patches and the
    // shape table of `board-model`, the codec for later imports and exports, never the editor.
    (
        "board-server",
        &[
            "board-model",
            "board-file",
            "axum",
            "tokio",
            "serde",
            "serde_json",
            "toml",
            "rusqlite",
            "zstd",
            "tower-http",
            "fs4",
            // The upload keys of the images (change `online-images`, design D2).
            "getrandom",
            // The sign-in of the owners (change `owner-auth`, design D1, D4, D5): OpenID Connect,
            // the salted hash of the addresses and the hash of the session tokens.
            "openidconnect",
            "sha2",
            "hmac",
            "base64",
        ],
    ),
    // The headless load tool of the relay (collab-spike, design D9).
    (
        "board-load",
        &[
            "tokio",
            "tokio-tungstenite",
            "futures-util",
            "serde",
            "serde_json",
        ],
    ),
    // The fake OpenID Connect provider of the tests (owner-auth, design D9): dev only, no crate
    // of the workspace.
    (
        "board-oidc-fake",
        &[
            "axum",
            "tokio",
            "serde",
            "serde_json",
            "rsa",
            "jsonwebtoken",
            "base64",
            "getrandom",
        ],
    ),
];

/// The names in the `[dependencies]` table of a manifest (dev-dependencies are tools of tests).
fn dependencies(manifest: &str) -> Vec<String> {
    let root = manifest
        .parse::<toml::Table>()
        .expect("valid Cargo manifest");
    let targets = root.get("target").and_then(toml::Value::as_table);
    std::iter::once(&root)
        .chain(
            targets
                .into_iter()
                .flat_map(|t| t.values())
                .filter_map(toml::Value::as_table),
        )
        .filter_map(|t| t.get("dependencies")?.as_table())
        .flat_map(|deps| deps.iter())
        .map(|(name, spec)| {
            spec.get("package")
                .and_then(toml::Value::as_str)
                .unwrap_or(name)
                .to_owned()
        })
        .collect()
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

/// The editor never reaches the file codec › The editor still cannot reach the codec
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

/// The crates of the workspace that `required` does not list.
fn unlisted(members: &[&str], required: &[(&str, &[&str])]) -> Vec<String> {
    members
        .iter()
        .filter(|m| !required.iter().any(|(name, _)| name == *m))
        .map(|m| (*m).to_owned())
        .collect()
}

/// The crate names of the `members` of the root `Cargo.toml` (`crates/<name>`).
fn members() -> Vec<String> {
    let root = read(&crates_dir().parent().expect("root").join("Cargo.toml"));
    let start = root.find("members").expect("members of the workspace");
    let list = &root[start..];
    let list = &list[list.find('[').expect("[") + 1..list.find(']').expect("]")];
    list.split(',')
        .map(|m| m.trim().trim_matches('"'))
        .filter(|m| !m.is_empty())
        .map(|m| m.rsplit('/').next().unwrap_or(m).to_owned())
        .collect()
}

/// The editor never reaches the file codec › The command line may use the editor and the codec
#[test]
fn the_command_line_may_use_the_editor_and_the_codec() {
    let manifest = crates_dir().join("board-cli").join("Cargo.toml");
    assert!(manifest.exists(), "{} does not exist", manifest.display());
    let names = dependencies(&read(&manifest));
    for dep in ["board-core", "board-file"] {
        assert!(
            names.iter().any(|n| n == dep),
            "board-cli does not name `{dep}`"
        );
    }
    let allowed = REQUIRED
        .iter()
        .find(|(name, _)| *name == "board-cli")
        .map(|(_, allowed)| *allowed)
        .expect("a row for board-cli");
    check("board-cli", allowed);
}

/// The editor never reaches the file codec › A crate the test does not know is refused
#[test]
fn a_crate_the_test_does_not_know_is_refused() {
    assert_eq!(
        unlisted(&["board-model", "board-nothing"], REQUIRED),
        vec!["board-nothing".to_owned()]
    );
    let members = members();
    let members: Vec<&str> = members.iter().map(String::as_str).collect();
    assert_eq!(
        unlisted(&members, REQUIRED),
        Vec::<String>::new(),
        "the layering test does not list these crates of the workspace"
    );
}

/// The editor and the binding never reach the relay or its load tool (collab-spike, design D11).
#[test]
fn the_editor_and_the_binding_never_reach_the_server() {
    for name in ["board-core", "board-wasm"] {
        let names = dependencies(&read(&crates_dir().join(name).join("Cargo.toml")));
        for banned in ["board-server", "board-load"] {
            assert!(
                !names.iter().any(|n| n == banned),
                "{name} depends on `{banned}`"
            );
        }
    }
    for name in ["board-server", "board-load"] {
        let manifest = crates_dir().join(name).join("Cargo.toml");
        assert!(manifest.exists(), "{} does not exist", manifest.display());
    }
}

/// The fake provider of the tests (owner-auth, design D9) exists, and only tests use it: neither the
/// editor, the binding nor the server (outside its dev-dependencies) depends on it.
#[test]
fn the_fake_provider_is_a_tool_of_the_tests_only() {
    let manifest = crates_dir().join("board-oidc-fake").join("Cargo.toml");
    assert!(manifest.exists(), "{} does not exist", manifest.display());
    for name in [
        "board-core",
        "board-wasm",
        "board-server",
        "board-io",
        "board-cli",
    ] {
        let names = dependencies(&read(&crates_dir().join(name).join("Cargo.toml")));
        assert!(
            !names.iter().any(|n| n == "board-oidc-fake"),
            "{name} depends on `board-oidc-fake`"
        );
    }
}

/// Dependency checks › Resolve target-specific packages and aliases
#[test]
fn resolve_target_specific_packages_and_aliases() {
    let manifest = r#"
[dependencies]
serde = { package = "board-file", version = "1" }
[target.'cfg(unix)'.dependencies.hidden]
package = "board-server"
version = "1"
[dev-dependencies]
jsonschema = "1"
"#;
    assert_eq!(dependencies(manifest), ["board-file", "board-server"]);
}

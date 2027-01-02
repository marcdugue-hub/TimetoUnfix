//! Validate reports what is wrong with a file (spec `agent-cli`). A Crew belongs to a Base:
//! `docs/business_needs/unfix/03-crews.md`.

mod common;

use common::{TempDir, bytes, rewrite_manifest, run_in, valid_lines};

fn planned(name: &str) -> TempDir {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    dir
}

/// Validate reports what is wrong with a file › A valid file is reported with its warnings
#[test]
fn a_valid_file_is_reported_with_its_warnings() {
    let dir = planned("validate-ok");
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "-"],
        Some(valid_lines(
            r#"{"op":"create","kind":"crewBar","label":"Payments"}"#,
        )),
    );
    assert_eq!(out.code, 0, "{out:?}");
    let before = bytes(&dir.join("plan.ttufx"));

    let out = run_in(dir.path(), &["validate", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let report = out.json();
    assert_eq!(report["ok"], true, "{report}");
    let warnings = report["warnings"].as_array().expect("warnings");
    assert_eq!(warnings.len(), 1, "{report}");
    assert_eq!(warnings[0]["code"], "orphan");

    let out = run_in(dir.path(), &["validate", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    assert!(out.stdout.starts_with("ok"), "{out:?}");
    assert_eq!(
        out.stdout
            .lines()
            .filter(|l| l.trim_start().starts_with("orphan"))
            .count(),
        1,
        "{out:?}"
    );
    assert_eq!(bytes(&dir.join("plan.ttufx")), before, "the file changed");
}

/// Validate reports what is wrong with a file › A file that is not a document is refused
#[test]
fn a_file_that_is_not_a_document_is_refused() {
    let dir = TempDir::new("validate-text");
    dir.write("notes.ttufx", "just some notes");
    let out = run_in(dir.path(), &["validate", "notes.ttufx", "--json"], None);
    assert_eq!(out.code, 3, "{out:?}");
    assert_eq!(out.json()["error"]["code"], "invalidFile", "{out:?}");
    let out = run_in(dir.path(), &["validate", "notes.ttufx"], None);
    assert_eq!(out.code, 3, "{out:?}");
    assert!(out.stderr.contains("invalidFile"), "{out:?}");
}

/// Validate reports what is wrong with a file › A file of a newer format is refused
#[test]
fn a_file_of_a_newer_format_is_refused() {
    let dir = planned("validate-newer");
    let path = dir.join("plan.ttufx");
    let known = common::manifest(&path)["formatVersion"]
        .as_u64()
        .expect("a format version");
    rewrite_manifest(&path, |m| m["formatVersion"] = serde_json::json!(known + 1));
    let out = run_in(dir.path(), &["validate", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 3, "{out:?}");
    assert_eq!(out.json()["error"]["code"], "fileFormatTooNew", "{out:?}");
}

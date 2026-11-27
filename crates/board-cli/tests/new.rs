//! New writes a new document (spec `agent-cli`).

mod common;

use common::{TempDir, bytes, run_in};

/// New writes a new document › A new document is described with one empty page
#[test]
fn a_new_document_is_described_with_one_empty_page() {
    let dir = TempDir::new("new");
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let description = out.json();
    let pages = description["pages"].as_array().expect("pages");
    assert_eq!(pages.len(), 1, "{description}");
    assert_eq!(pages[0]["name"], "Page 1");
    assert_eq!(pages[0]["current"], true);
    assert_eq!(pages[0]["elements"], serde_json::json!([]));
    assert_eq!(description["warnings"], serde_json::json!([]));
    // No language recorded unless --lang is given.
    assert!(
        description["document"].get("language").is_none(),
        "{description}"
    );
}

/// New writes a new document › A new document takes its language and its title
#[test]
fn a_new_document_takes_its_language_and_its_title() {
    let dir = TempDir::new("new-lang");
    let out = run_in(
        dir.path(),
        &["new", "plan.ttufx", "--lang", "fr", "--title", "Retail"],
        None,
    );
    assert_eq!(out.code, 0, "{out:?}");
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let document = &out.json()["document"];
    assert_eq!(document["language"], "fr");
    assert_eq!(document["title"], "Retail");
}

/// New writes a new document › New does not overwrite a file
#[test]
fn new_does_not_overwrite_a_file() {
    let dir = TempDir::new("new-exists");
    let path = dir.write("plan.ttufx", "not a document, but mine");
    let before = bytes(&path);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 3, "{out:?}");
    assert_eq!(bytes(&path), before);
    assert!(out.stderr.contains("plan.ttufx"), "{out:?}");
}

/// New writes a new document › An unknown language is a usage error
#[test]
fn an_unknown_language_is_a_usage_error() {
    let dir = TempDir::new("new-de");
    let out = run_in(dir.path(), &["new", "plan.ttufx", "--lang", "de"], None);
    assert_eq!(out.code, 2, "{out:?}");
    assert!(dir.names().is_empty(), "files created: {:?}", dir.names());
}

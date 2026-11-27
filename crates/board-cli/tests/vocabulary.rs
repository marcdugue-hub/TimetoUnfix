//! Kinds and schema print the vocabulary and the language (spec `agent-cli`).

mod common;

use common::run;
use serde_json::{Value, json};

/// Kinds and schema print the vocabulary and the language › Kinds lists every kind of the table
#[test]
fn kinds_lists_every_kind_of_the_table() {
    let table: Vec<&str> = board_model::Definitions::all()
        .kinds
        .iter()
        .map(|d| d.key)
        .collect();
    let out = run(&["kinds", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let listed: Vec<String> = out.json()["kinds"]
        .as_array()
        .expect("kinds")
        .iter()
        .map(|k| k["kind"].as_str().expect("a kind").to_owned())
        .collect();
    assert_eq!(listed, table);
    assert!(listed.iter().any(|k| k == "crewPlatform"));

    let out = run(&["kinds"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let lines: Vec<&str> = out.stdout.lines().collect();
    assert_eq!(lines.len(), table.len(), "{}", out.stdout);
    for (line, key) in lines.iter().zip(&table) {
        assert!(line.starts_with(&format!("{key} ")), "{line} for {key}");
    }
}

/// The schema `ttufx schema` prints.
fn schema() -> Value {
    let out = run(&["schema"], None);
    assert_eq!(out.code, 0, "{out:?}");
    out.json()
}

/// One command of each of the sixteen operations.
fn samples() -> Vec<Value> {
    vec![
        json!({"op": "create", "kind": "base", "label": "Acme"}),
        json!({"op": "set", "target": "Acme", "label": "Acme 2"}),
        json!({"op": "move", "target": "Acme", "by": {"dx": 10, "dy": 0}}),
        json!({"op": "resize", "target": "Acme", "size": {"w": 500, "h": 480}}),
        json!({"op": "delete", "target": "Acme"}),
        json!({"op": "createMany", "items": [{"kind": "postIt", "text": "A"}]}),
        json!({"op": "group", "targets": ["A", "B"]}),
        json!({"op": "ungroup", "target": "A"}),
        json!({"op": "arrange", "target": "A", "to": "front"}),
        json!({"op": "createPage", "name": "Ideas"}),
        json!({"op": "setPage", "name": "Plan"}),
        json!({"op": "duplicatePage", "page": "Plan"}),
        json!({"op": "deletePage", "page": "Plan"}),
        json!({"op": "switchPage", "page": "Ideas"}),
        json!({"op": "setPresentation", "transition": "cut"}),
        json!({"op": "setDocument", "title": "Retail"}),
    ]
}

/// Kinds and schema print the vocabulary and the language › The schema is a valid JSON Schema
#[test]
fn the_schema_is_a_valid_json_schema() {
    let schema = schema();
    jsonschema::meta::validate(&schema).expect("valid against its meta-schema");
    let validator = jsonschema::validator_for(&schema).expect("a validator");
    let samples = samples();
    let mut ops: Vec<&str> = samples.iter().map(|s| s["op"].as_str().unwrap()).collect();
    ops.sort_unstable();
    ops.dedup();
    assert_eq!(ops.len(), 16);
    for sample in &samples {
        let errors: Vec<String> = validator
            .iter_errors(sample)
            .map(|e| e.to_string())
            .collect();
        assert!(errors.is_empty(), "{sample}: {errors:?}");
    }
    assert!(!validator.is_valid(&json!({"op": "explode"})));
}

/// Kinds and schema print the vocabulary and the language › The schema accepts an image by path
#[test]
fn the_schema_accepts_an_image_by_path() {
    let validator = jsonschema::validator_for(&schema()).expect("a validator");
    let by_path = json!({"op": "create", "kind": "image", "image": {"path": "logo.png"}});
    let errors: Vec<String> = validator
        .iter_errors(&by_path)
        .map(|e| e.to_string())
        .collect();
    assert!(errors.is_empty(), "{errors:?}");
    let named =
        json!({"op": "create", "kind": "image", "image": {"path": "logo.png", "name": "Logo"}});
    assert!(validator.is_valid(&named));
    let neither = json!({"op": "create", "kind": "image", "image": {"name": "x"}});
    assert!(!validator.is_valid(&neither));
    // The bytes of the language are still accepted.
    let by_bytes = json!({"op": "create", "kind": "image", "image": {"name": "x", "data": "Zm9v"}});
    assert!(validator.is_valid(&by_bytes));
}

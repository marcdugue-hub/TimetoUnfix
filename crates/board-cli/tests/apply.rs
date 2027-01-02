//! Apply applies the commands in order and writes the file; Apply is all or nothing for one run;
//! a missing file is a file error (spec `agent-cli`). The Crews of a Base: `docs/business_needs/unfix/03-crews.md`,
//! `docs/business_needs/unfix/05-base-turf-gouvernance.md`.

mod common;

use std::path::PathBuf;

use common::{TempDir, bytes, run_in, valid};
use serde_json::{Value, json};

/// A folder holding a document written by `ttufx new`, `plan.ttufx`.
fn planned(name: &str) -> (TempDir, PathBuf) {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let path = dir.join("plan.ttufx");
    (dir, path)
}

/// The description of `plan.ttufx`, as JSON.
fn described(dir: &TempDir) -> Value {
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    out.json()
}

/// The root elements of the page named `name`.
fn elements<'a>(description: &'a Value, name: &str) -> &'a Vec<Value> {
    description["pages"]
        .as_array()
        .expect("pages")
        .iter()
        .find(|p| p["name"] == name)
        .unwrap_or_else(|| panic!("no page {name}: {description}"))["elements"]
        .as_array()
        .expect("elements")
}

fn lines(commands: &[Value]) -> String {
    commands
        .iter()
        .map(Value::to_string)
        .collect::<Vec<_>>()
        .join("\n")
}

fn two_bases() -> Vec<Value> {
    valid(&[
        json!({"op": "create", "kind": "base", "label": "North"}),
        json!({"op": "create", "kind": "base", "label": "South"}),
    ])
    .to_vec()
}

fn count_bases(description: &Value) -> usize {
    elements(description, "Page 1")
        .iter()
        .filter(|e| e["kind"] == "base")
        .count()
}

/// Apply applies the commands in order and writes the file › Apply creates a Base with Crews and
/// prints the ids
#[test]
fn apply_creates_a_base_with_crews_and_prints_the_ids() {
    let (dir, _) = planned("apply-base");
    let command = json!({
        "op": "create",
        "kind": "base",
        "label": "Acme",
        "children": [
            {"kind": "crewPlatform", "label": "Platform"},
            {"kind": "crewBar", "label": "Checkout"}
        ]
    });
    dir.write(
        "commands.json",
        &Value::Array(valid(&[command]).to_vec()).to_string(),
    );
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.json", "--json"],
        None,
    );
    assert_eq!(out.code, 0, "{out:?}");
    let output = out.json();
    assert_eq!(output["ok"], true, "{output}");
    assert_eq!(output["written"], true, "{output}");
    let results = output["results"].as_array().expect("results");
    assert_eq!(results.len(), 1, "{output}");
    assert_eq!(results[0]["index"], 0);
    let created: Vec<&str> = results[0]["created"]
        .as_array()
        .expect("created")
        .iter()
        .map(|v| v.as_str().expect("an id"))
        .collect();
    assert_eq!(created.len(), 3, "{output}");

    let description = described(&dir);
    let roots = elements(&description, "Page 1");
    assert_eq!(roots.len(), 1, "{description}");
    let base = &roots[0];
    assert_eq!(base["id"], created[0]);
    assert_eq!(base["kind"], "base");
    assert_eq!(base["label"], "Acme");
    let mut children: Vec<(String, String)> = base["children"]
        .as_array()
        .expect("children")
        .iter()
        .map(|c| {
            (
                c["id"].as_str().expect("id").to_owned(),
                c["kind"].as_str().expect("kind").to_owned(),
            )
        })
        .collect();
    children.sort();
    let mut expected = vec![created[1], created[2]];
    expected.sort_unstable();
    assert_eq!(
        children.iter().map(|c| c.0.as_str()).collect::<Vec<_>>(),
        expected
    );
    let mut kinds: Vec<&str> = children.iter().map(|c| c.1.as_str()).collect();
    kinds.sort_unstable();
    assert_eq!(kinds, ["crewBar", "crewPlatform"]);
}

/// Apply applies the commands in order and writes the file › Commands are read as a JSON array
#[test]
fn commands_are_read_as_a_json_array() {
    let (dir, _) = planned("apply-array");
    dir.write("commands.json", &Value::Array(two_bases()).to_string());
    let out = run_in(dir.path(), &["apply", "plan.ttufx", "commands.json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    // The text output: one line per command, with its index.
    let results: Vec<&str> = out.stdout.lines().filter(|l| l.starts_with('[')).collect();
    assert_eq!(results.len(), 2, "{out:?}");
    assert!(results[0].starts_with("[0] ok created: "), "{out:?}");
    assert!(results[1].starts_with("[1] ok created: "), "{out:?}");
    assert_eq!(count_bases(&described(&dir)), 2);
}

/// Apply applies the commands in order and writes the file › Commands are read as JSON Lines
#[test]
fn commands_are_read_as_json_lines() {
    let (dir, _) = planned("apply-lines");
    let bases = two_bases();
    dir.write("commands.jsonl", &format!("{}\n\n{}\n", bases[0], bases[1]));
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.jsonl", "--json"],
        None,
    );
    assert_eq!(out.code, 0, "{out:?}");
    let output = out.json();
    let indexes: Vec<&Value> = output["results"]
        .as_array()
        .expect("results")
        .iter()
        .map(|r| &r["index"])
        .collect();
    assert_eq!(indexes, [&json!(0), &json!(1)], "{output}");
    assert_eq!(count_bases(&described(&dir)), 2);
}

/// Apply applies the commands in order and writes the file › Commands are read from the standard
/// input
#[test]
fn commands_are_read_from_the_standard_input() {
    let (dir, _) = planned("apply-stdin");
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "-"],
        Some(&lines(&two_bases())),
    );
    assert_eq!(out.code, 0, "{out:?}");
    assert_eq!(count_bases(&described(&dir)), 2);
}

/// Apply applies the commands in order and writes the file › Commands act on the current page of
/// the run
#[test]
fn commands_act_on_the_current_page_of_the_run() {
    let (dir, _) = planned("apply-page");
    let commands = [
        json!({"op": "createPage", "name": "Ideas"}),
        json!({"op": "create", "kind": "postIt", "text": "Idea"}),
    ];
    valid(&commands);
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx"],
        Some(&lines(&commands)),
    );
    assert_eq!(out.code, 0, "{out:?}");
    let description = described(&dir);
    assert!(elements(&description, "Page 1").is_empty(), "{description}");
    let ideas = elements(&description, "Ideas");
    assert_eq!(ideas.len(), 1, "{description}");
    assert_eq!(ideas[0]["kind"], "postIt");
}

/// The command line has documented exit codes and a JSON output › A missing file is a file error
#[test]
fn a_missing_file_is_a_file_error() {
    let dir = TempDir::new("apply-missing");
    dir.write("commands.json", &Value::Array(two_bases()).to_string());
    let out = run_in(
        dir.path(),
        &["apply", "missing.ttufx", "commands.json", "--json"],
        None,
    );
    assert_eq!(out.code, 3, "{out:?}");
    let output = out.json();
    assert_eq!(output["ok"], false, "{output}");
    assert!(
        output["error"]["message"]
            .as_str()
            .is_some_and(|m| m.contains("missing.ttufx")),
        "{output}"
    );
    assert!(!dir.join("missing.ttufx").exists());
}

/// Apply is all or nothing for one run › A failing command at index 3 leaves the file
/// byte-identical
#[test]
fn a_failing_command_at_index_3_leaves_the_file_byte_identical() {
    let (dir, path) = planned("apply-index-3");
    let commands = [
        json!({"op": "create", "kind": "base", "label": "Acme"}),
        json!({"op": "create", "kind": "crewBar", "label": "Checkout", "in": "Acme"}),
        json!({"op": "create", "kind": "postIt", "text": "Note"}),
        json!({"op": "create", "kind": "crewPlatform", "label": "Payments", "in": "Note"}),
        json!({"op": "create", "kind": "base", "label": "Other"}),
    ];
    // Every command is a command of the language: the fourth fails by the rules of the editor.
    valid(&commands);
    dir.write(
        "commands.json",
        &Value::Array(commands.to_vec()).to_string(),
    );
    let before = bytes(&path);
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.json", "--json"],
        None,
    );
    assert_eq!(out.code, 1, "{out:?}");
    let output = out.json();
    assert_eq!(output["ok"], false, "{output}");
    assert_eq!(output["written"], false, "{output}");
    assert_eq!(
        output["results"].as_array().map(Vec::len),
        Some(3),
        "{output}"
    );
    assert_eq!(output["failed"]["index"], 3, "{output}");
    assert_eq!(
        output["failed"]["error"]["code"], "notAContainer",
        "{output}"
    );
    assert_eq!(output["failed"]["error"]["pointer"], "/in", "{output}");
    assert_eq!(bytes(&path), before, "the file changed");

    // The text output names the index, the code and the pointer too.
    let out = run_in(dir.path(), &["apply", "plan.ttufx", "commands.json"], None);
    assert_eq!(out.code, 1, "{out:?}");
    let all = format!("{}{}", out.stdout, out.stderr);
    assert!(all.contains("[3] error notAContainer at /in"), "{out:?}");
    assert!(all.contains("Nothing was written"), "{out:?}");
    assert_eq!(bytes(&path), before, "the file changed");
    assert!(elements(&described(&dir), "Page 1").is_empty());
}

/// Apply is all or nothing for one run › Unreadable commands change nothing
#[test]
fn unreadable_commands_change_nothing() {
    let (dir, path) = planned("apply-unreadable");
    dir.write(
        "commands.jsonl",
        "{\"op\":\"create\",\"kind\":\"base\",\"label\":\"Acme\"}\n{\"op\":\n",
    );
    let before = bytes(&path);
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.jsonl", "--json"],
        None,
    );
    assert_eq!(out.code, 1, "{out:?}");
    let output = out.json();
    assert_eq!(output["ok"], false, "{output}");
    assert_eq!(output["failed"]["index"], 1, "{output}");
    assert_eq!(
        output["failed"]["error"]["code"], "invalidCommand",
        "{output}"
    );
    assert_eq!(bytes(&path), before, "the file changed");
}

/// Apply is all or nothing for one run › An empty run writes nothing
#[test]
fn an_empty_run_writes_nothing() {
    let (dir, path) = planned("apply-empty");
    dir.write("commands.json", "[]");
    let before = bytes(&path);
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.json", "--json"],
        None,
    );
    assert_eq!(out.code, 0, "{out:?}");
    let output = out.json();
    assert_eq!(output["results"], json!([]), "{output}");
    assert_eq!(output["written"], false, "{output}");
    assert_eq!(bytes(&path), before, "the file changed");
}

// ------------------------------------------------------------ author seed (change `author-scoped-ids`)

/// The ids a run created, from its JSON output.
fn created_ids(output: &Value) -> Vec<String> {
    output["results"]
        .as_array()
        .expect("results")
        .iter()
        .flat_map(|r| r["created"].as_array().expect("created").clone())
        .map(|v| v.as_str().expect("an id").to_owned())
        .collect()
}

/// True when `id` is `base-<seed>-<n>` with a seed of 4 lowercase letters or digits that starts
/// with a letter.
fn seeded_base(id: &str) -> bool {
    let parts: Vec<&str> = id.split('-').collect();
    parts.len() == 3
        && parts[0] == "base"
        && parts[1].len() == 4
        && parts[1].starts_with(|c: char| c.is_ascii_lowercase())
        && parts[1]
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        && !parts[2].is_empty()
        && parts[2].chars().all(|c| c.is_ascii_digit())
}

/// The command line issues ids under an author seed › Apply with a seed prints ids of that seed
#[test]
fn apply_with_a_seed_prints_ids_of_that_seed() {
    let (dir, _) = planned("apply-seed");
    let base = json!({"op": "create", "kind": "base", "label": "Acme"});
    dir.write(
        "commands.json",
        &Value::Array(valid(&[base]).to_vec()).to_string(),
    );
    let out = run_in(
        dir.path(),
        &[
            "apply",
            "plan.ttufx",
            "commands.json",
            "--seed",
            "ab",
            "--json",
        ],
        None,
    );
    assert_eq!(out.code, 0, "{out:?}");
    let ids = created_ids(&out.json());
    assert_eq!(ids.len(), 1, "{out:?}");
    assert!(ids[0].starts_with("base-ab-"), "{ids:?}");
    let digits = &ids[0]["base-ab-".len()..];
    assert!(
        !digits.is_empty() && digits.chars().all(|c| c.is_ascii_digit()),
        "{ids:?}"
    );
}

/// The command line issues ids under an author seed › Two runs without a seed issue ids of their
/// own seeds
#[test]
fn two_runs_without_a_seed_issue_ids_of_their_own_seeds() {
    let (dir, _) = planned("apply-seed-two");
    let base = json!({"op": "create", "kind": "base"});
    dir.write(
        "commands.json",
        &Value::Array(valid(&[base]).to_vec()).to_string(),
    );
    let mut ids = Vec::new();
    for _ in 0..2 {
        let out = run_in(
            dir.path(),
            &["apply", "plan.ttufx", "commands.json", "--json"],
            None,
        );
        assert_eq!(out.code, 0, "{out:?}");
        ids.extend(created_ids(&out.json()));
    }
    let description = described(&dir);
    let bases: Vec<&str> = elements(&description, "Page 1")
        .iter()
        .filter(|e| e["kind"] == "base")
        .map(|e| e["id"].as_str().expect("id"))
        .collect();
    assert_eq!(bases, ids.iter().map(String::as_str).collect::<Vec<_>>());
    assert_eq!(bases.len(), 2);
    assert!(bases.iter().all(|id| seeded_base(id)), "{bases:?}");
    assert_ne!(bases[0], bases[1]);
}

/// The command line issues ids under an author seed › A seed that breaks the rule is refused
#[test]
fn a_seed_that_breaks_the_rule_is_refused() {
    let (dir, path) = planned("apply-seed-bad");
    let base = json!({"op": "create", "kind": "base"});
    dir.write(
        "commands.json",
        &Value::Array(valid(&[base]).to_vec()).to_string(),
    );
    let before = bytes(&path);
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "commands.json", "--seed", "A-1"],
        None,
    );
    assert_eq!(out.code, 2, "{out:?}");
    // The refusal names the seed and its rule, not an unknown option.
    assert!(out.stderr.contains("A-1"), "{out:?}");
    assert!(!out.stderr.contains("unknown option"), "{out:?}");
    assert_eq!(bytes(&path), before);
}

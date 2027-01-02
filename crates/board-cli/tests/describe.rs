//! Describe prints the document and its warnings (spec `agent-cli`). A Crew belongs to a Base:
//! `docs/business_needs/unfix/03-crews.md`.

mod common;

use common::{TempDir, bytes, run_in, valid_lines};

/// A document written by `ttufx new` then `ttufx apply` of `commands` (JSON Lines), and the ids
/// the run created.
fn written(name: &str, commands: &str) -> (TempDir, Vec<String>) {
    let dir = TempDir::new(name);
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let out = run_in(
        dir.path(),
        &["apply", "plan.ttufx", "-", "--json"],
        Some(valid_lines(commands)),
    );
    assert_eq!(out.code, 0, "{out:?}");
    let ids = out.json()["results"]
        .as_array()
        .expect("results")
        .iter()
        .flat_map(|r| r["created"].as_array().expect("created").clone())
        .map(|id| id.as_str().expect("an id").to_owned())
        .collect();
    (dir, ids)
}

/// Describe prints the document and its warnings › Describe prints the text form
#[test]
fn describe_prints_the_text_form() {
    let (dir, ids) = written(
        "describe-text",
        r#"{"op":"create","kind":"base","label":"Acme","children":[{"kind":"crewBar","label":"Payments"}]}"#,
    );
    let before = bytes(&dir.join("plan.ttufx"));
    let out = run_in(dir.path(), &["describe", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let lines: Vec<&str> = out.stdout.lines().collect();
    assert!(
        lines.iter().any(|l| l.starts_with("Page 1 \"Page 1\"")),
        "{}",
        out.stdout
    );
    let base = lines
        .iter()
        .position(|l| {
            l.trim_start()
                .starts_with(&format!("{} base \"Acme\" ", ids[0]))
        })
        .unwrap_or_else(|| panic!("no line for the Base: {}", out.stdout));
    let crew = lines[base + 1];
    assert!(
        crew.trim_start()
            .starts_with(&format!("{} crewBar \"Payments\" ", ids[1])),
        "{}",
        out.stdout
    );
    let indent = |l: &str| l.len() - l.trim_start().len();
    assert_eq!(indent(crew), indent(lines[base]) + 2, "{}", out.stdout);
    assert_eq!(bytes(&dir.join("plan.ttufx")), before, "the file changed");
}

/// Describe prints the document and its warnings › Describe prints the warnings
#[test]
fn describe_prints_the_warnings() {
    let (dir, ids) = written(
        "describe-warnings",
        r#"{"op":"create","kind":"crewBar","label":"Payments"}"#,
    );
    let crew = &ids[0];
    let out = run_in(dir.path(), &["describe", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let orphans: Vec<&str> = out
        .stdout
        .lines()
        .filter(|l| l.trim_start().starts_with("orphan"))
        .collect();
    assert_eq!(orphans.len(), 1, "{}", out.stdout);
    assert!(orphans[0].contains(crew.as_str()), "{}", out.stdout);

    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let description = out.json();
    let warnings = description["warnings"].as_array().expect("warnings");
    assert_eq!(warnings.len(), 1, "{description}");
    assert_eq!(warnings[0]["code"], "orphan");
    assert_eq!(warnings[0]["ids"], serde_json::json!([crew]));
}

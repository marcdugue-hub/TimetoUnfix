//! The skill carries a short unFIX modelling guide; The skill names only commands that exist
//! (spec `agent-skill`, design D4): the files of `assets/agent/skill/timetounfix/` are read as an agent
//! reads them and compared with what the real `ttufx` lists, so that the skill never teaches a
//! stale subcommand or kind.

mod common;

use std::path::{Path, PathBuf};

use common::run;
use serde_json::Value;

/// The folder of the skill in the repository.
fn skill() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/agent/skill/timetounfix")
}

fn read(path: &Path) -> String {
    std::fs::read_to_string(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

/// The files of a folder of the skill with the extension `ext`, sorted (none when it is missing).
fn files_of(folder: &str, ext: &str) -> Vec<PathBuf> {
    let path = skill().join(folder);
    let Ok(entries) = std::fs::read_dir(&path) else {
        return Vec::new();
    };
    let mut files: Vec<PathBuf> = entries
        .map(|e| e.expect("an entry").path())
        .filter(|p| p.extension().is_some_and(|e| e == ext))
        .collect();
    files.sort();
    files
}

/// The text of `SKILL.md` and of `references/*.md`, where the skill calls `ttufx`.
fn prose() -> String {
    std::iter::once(skill().join("SKILL.md"))
        .chain(files_of("references", "md"))
        .map(|p| read(&p))
        .collect::<Vec<_>>()
        .join("\n")
}

fn is_word(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_'
}

/// The words that follow `ttufx ` in a text (`\bttufx ([a-z]+)\b`), once each, in their order.
/// The extension of a file name (`.ttufx files`) is no call.
fn called_subcommands(text: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for (at, _) in text.match_indices("ttufx ") {
        if text[..at]
            .chars()
            .next_back()
            .is_some_and(|c| is_word(c) || c == '.')
        {
            continue;
        }
        let rest = &text[at + "ttufx ".len()..];
        let word: String = rest.chars().take_while(char::is_ascii_lowercase).collect();
        let after = rest[word.len()..].chars().next();
        if word.is_empty() || after.is_some_and(is_word) {
            continue;
        }
        if !found.contains(&word) {
            found.push(word);
        }
    }
    found
}

/// The kinds a text names (`"kind"\s*:\s*"([A-Za-z]+)"`), once each, in their order.
fn named_kinds(text: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for (at, _) in text.match_indices("\"kind\"") {
        let rest = text[at + "\"kind\"".len()..].trim_start();
        let Some(rest) = rest.strip_prefix(':') else {
            continue;
        };
        let Some(rest) = rest.trim_start().strip_prefix('"') else {
            continue;
        };
        let word: String = rest.chars().take_while(char::is_ascii_alphabetic).collect();
        if !word.is_empty() && rest[word.len()..].starts_with('"') && !found.contains(&word) {
            found.push(word);
        }
    }
    found
}

/// The subcommands `ttufx --help` lists, read from its section "Subcommands:".
fn help_subcommands() -> Vec<String> {
    let out = run(&["--help"], None);
    assert_eq!(out.code, 0, "{out:?}");
    out.stdout
        .lines()
        .skip_while(|l| !l.starts_with("Subcommands:"))
        .skip(1)
        .take_while(|l| !l.trim().is_empty())
        .filter(|l| l.starts_with("  ") && !l.starts_with("   "))
        .filter_map(|l| l.split_whitespace().next().map(str::to_owned))
        .collect()
}

/// Every kind of `ttufx kinds --json`.
fn kinds() -> Vec<Value> {
    let out = run(&["kinds", "--json"], None);
    assert_eq!(out.code, 0, "{out:?}");
    out.json()["kinds"].as_array().expect("kinds").clone()
}

fn guide_path() -> PathBuf {
    skill().join("references/unfix-modelling.md")
}

/// The skill carries a short unFIX modelling guide › The guide is short and cites its source
#[test]
fn the_guide_is_short_and_cites_its_source() {
    let path = guide_path();
    assert!(path.is_file(), "{} is missing", path.display());
    let text = read(&path);
    let lines = text.lines().count();
    assert!(lines <= 200, "the guide has {lines} lines");
    assert!(text.contains("unfix.com"), "the guide names unfix.com");
    assert!(
        text.contains("`unfix-model`"),
        "the guide names the unfix-model skill"
    );
}

/// The skill carries a short unFIX modelling guide › The guide names every unFIX kind
#[test]
fn the_guide_names_every_unfix_kind() {
    let path = guide_path();
    assert!(path.is_file(), "{} is missing", path.display());
    let text = read(&path);
    let unfix: Vec<String> = kinds()
        .iter()
        .filter(|k| k["creatable"] == true)
        .filter(|k| {
            ["base", "turf", "crew", "forum"]
                .iter()
                .any(|f| k["family"] == *f)
        })
        .map(|k| k["kind"].as_str().expect("a key").to_owned())
        .collect();
    assert!(unfix.len() >= 25, "the unFIX kinds: {unfix:?}");
    let missing: Vec<&String> = unfix
        .iter()
        .filter(|k| !text.contains(&format!("`{k}`")))
        .collect();
    assert!(missing.is_empty(), "the guide does not name {missing:?}");
}

/// The skill names only commands that exist › Every subcommand and kind of the skill exists
#[test]
fn every_subcommand_and_kind_of_the_skill_exists() {
    let known = help_subcommands();
    assert!(known.contains(&"render".to_owned()), "{known:?}");
    let text = prose();
    let called = called_subcommands(&text);
    assert!(called.contains(&"describe".to_owned()), "{called:?}");
    let unknown: Vec<&String> = called.iter().filter(|s| !known.contains(s)).collect();
    assert!(unknown.is_empty(), "unknown subcommands: {unknown:?}");

    let keys: Vec<String> = kinds()
        .iter()
        .map(|k| k["kind"].as_str().expect("a key").to_owned())
        .collect();
    let mut texts = vec![text];
    texts.extend(files_of("recipes", "json").iter().map(|p| read(p)));
    let named = named_kinds(&texts.join("\n"));
    assert!(named.contains(&"base".to_owned()), "{named:?}");
    let unknown: Vec<&String> = named.iter().filter(|k| !keys.contains(k)).collect();
    assert!(unknown.is_empty(), "unknown kinds: {unknown:?}");
}

/// The section "Live mode" of `SKILL.md`.
fn live_section() -> String {
    let text = read(&skill().join("SKILL.md"));
    let mut out = Vec::new();
    let mut inside = false;
    for line in text.lines() {
        if line.starts_with("## ") {
            inside = line.trim() == "## Live mode";
            continue;
        }
        if inside {
            out.push(line);
        }
    }
    out.join("\n")
}

/// The words between backticks that look like a tool name (`[a-z_]+`), once each.
fn tool_like_words(text: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    for (i, part) in text.split('`').enumerate() {
        if i % 2 == 1
            && !part.is_empty()
            && part.chars().all(|c| c.is_ascii_lowercase() || c == '_')
            && !found.iter().any(|f| f == part)
        {
            found.push(part.to_owned());
        }
    }
    found
}

/// The skill teaches the live mode › Every tool of the skill exists
#[test]
fn every_tool_of_the_skill_exists() {
    let dir = common::TempDir::new("skill-tools");
    let mut mcp = common::mcp::Mcp::start(dir.path(), &[]);
    mcp.initialize("test-agent");
    let answer = mcp.request("tools/list", serde_json::json!({}));
    let tools: Vec<String> = answer["result"]["tools"]
        .as_array()
        .expect("tools")
        .iter()
        .filter_map(|t| t["name"].as_str().map(str::to_owned))
        .collect();
    let named = tool_like_words(&live_section());
    for live in [
        "list_windows",
        "apply_commands",
        "describe_window",
        "render_window",
    ] {
        assert!(
            named.iter().any(|n| n == live),
            "the section Live mode does not name `{live}`: {named:?}"
        );
    }
    let unknown: Vec<&String> = named.iter().filter(|n| !tools.contains(n)).collect();
    assert!(
        unknown.is_empty(),
        "unknown tools in the skill: {unknown:?}"
    );
}

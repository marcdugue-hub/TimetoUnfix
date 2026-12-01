//! Every recipe builds without error and without warning, and the scenarios of each recipe (spec
//! `agent-skill`, design D3 and D4): each recipe of `agent/skill/timetounfix/recipes/` is applied
//! by the real `ttufx` to a file written by `ttufx new`, then read back by `ttufx describe --json`.
//! The Base recipes follow the examples of `unfix/15-kit-visuel-et-exemples.md` §3.

mod common;

use std::path::{Path, PathBuf};

use common::{TempDir, run_in};
use serde_json::Value;

/// The six recipes, sorted.
const RECIPES: [&str; 6] = [
    "base-fully-integrated.json",
    "base-fully-segregated.json",
    "base-loosely-aligned.json",
    "base-strongly-aligned.json",
    "progressive-presentation.json",
    "workshop-board.json",
];

/// The folder of the recipes in the repository.
fn recipes() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../agent/skill/timetounfix/recipes")
}

/// The names of the files of the folder of the recipes, sorted.
fn recipe_files() -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(recipes())
        .expect("the folder of the recipes")
        .map(|e| {
            e.expect("an entry")
                .file_name()
                .to_string_lossy()
                .into_owned()
        })
        .collect();
    names.sort();
    names
}

/// A recipe applied to `plan.ttufx`, written by `ttufx new` in a folder of its own: the folder
/// and the answer of `ttufx apply --json`.
fn applied(recipe: &str) -> (TempDir, common::Output) {
    let dir = TempDir::new(recipe.trim_end_matches(".json"));
    let out = run_in(dir.path(), &["new", "plan.ttufx"], None);
    assert_eq!(out.code, 0, "{out:?}");
    let path = recipes().join(recipe);
    let path = path.to_str().expect("a path");
    let out = run_in(dir.path(), &["apply", "plan.ttufx", path, "--json"], None);
    (dir, out)
}

/// The description of a recipe, as JSON (the recipe must apply).
fn described(recipe: &str) -> Value {
    let (dir, out) = applied(recipe);
    assert_eq!(out.code, 0, "{recipe}: {out:?}");
    let out = run_in(dir.path(), &["describe", "plan.ttufx", "--json"], None);
    assert_eq!(out.code, 0, "{recipe}: {out:?}");
    out.json()
}

/// The pages of a description.
fn pages(description: &Value) -> &Vec<Value> {
    description["pages"].as_array().expect("pages")
}

/// The root elements of a page.
fn roots(page: &Value) -> &Vec<Value> {
    page["elements"].as_array().expect("elements")
}

/// The children of an element.
fn children(element: &Value) -> &Vec<Value> {
    element["children"].as_array().expect("children")
}

/// The elements `element` holds: its children, and the children of a Turf among them (the core
/// makes a Turf the parent of what is centred on it, such as a vertical Crew across its streams;
/// agent-commands, "Create puts an element inside a container").
fn held(element: &Value) -> Vec<&Value> {
    children(element)
        .iter()
        .flat_map(|c| {
            let mut out = vec![c];
            if c["family"] == "turf" {
                out.extend(held(c));
            }
            out
        })
        .collect()
}

/// The elements of the kind `kind` that `element` holds.
fn of_kind<'a>(element: &'a Value, kind: &str) -> Vec<&'a Value> {
    held(element)
        .into_iter()
        .filter(|c| c["kind"] == kind)
        .collect()
}

/// The children of `element` of the family `family`.
fn of_family<'a>(element: &'a Value, family: &str) -> Vec<&'a Value> {
    children(element)
        .iter()
        .filter(|c| c["family"] == family)
        .collect()
}

/// The one Base of the first page of a recipe, at the top level, of the kind `kind`.
fn the_base<'a>(description: &'a Value, kind: &str) -> &'a Value {
    let page = &pages(description)[0];
    let bases: Vec<&Value> = roots(page)
        .iter()
        .filter(|e| e["family"] == "base")
        .collect();
    assert_eq!(bases.len(), 1, "one Base at the top of the page: {page}");
    assert_eq!(bases[0]["kind"], kind, "the kind of the Base");
    bases[0]
}

/// Asserts that `element` holds `count` elements of the kind `kind`.
fn holds(element: &Value, kind: &str, count: usize) {
    assert_eq!(
        of_kind(element, kind).len(),
        count,
        "{} holds {count} {kind}: {element}",
        element["label"]
    );
}

/// Asserts that `element` holds at least `count` elements of the kind `kind`.
fn holds_at_least(element: &Value, kind: &str, count: usize) {
    let n = of_kind(element, kind).len();
    assert!(
        n >= count,
        "{} holds {n} {kind}, at least {count} expected: {element}",
        element["label"]
    );
}

/// Every recipe builds without error and without warning › The recipes are the six of the skill
#[test]
fn the_recipes_are_the_six_of_the_skill() {
    assert_eq!(recipe_files(), RECIPES.map(str::to_owned).to_vec());
    for recipe in RECIPES {
        let text = std::fs::read_to_string(recipes().join(recipe)).expect("the recipe");
        let value: Value =
            serde_json::from_str(&text).unwrap_or_else(|e| panic!("{recipe} is not JSON: {e}"));
        let commands = value
            .as_array()
            .unwrap_or_else(|| panic!("{recipe} is not a JSON array"));
        assert!(!commands.is_empty(), "{recipe} holds no command");
    }
}

/// Every recipe builds without error and without warning › Every recipe applies without error
#[test]
fn every_recipe_applies_without_error() {
    let found = recipe_files();
    for recipe in RECIPES {
        assert!(found.contains(&recipe.to_owned()), "{recipe} is missing");
        let (_dir, out) = applied(recipe);
        assert_eq!(out.code, 0, "{recipe}: {out:?}");
        let answer = out.json();
        assert_eq!(answer["ok"], true, "{recipe}: {answer}");
        assert_eq!(answer["written"], true, "{recipe}: {answer}");
    }
}

/// Every recipe builds without error and without warning › Every recipe is described without
/// warning
#[test]
fn every_recipe_is_described_without_warning() {
    let found = recipe_files();
    for recipe in RECIPES {
        assert!(found.contains(&recipe.to_owned()), "{recipe} is missing");
        let description = described(recipe);
        assert!(
            pages(&description).iter().any(|p| !roots(p).is_empty()),
            "{recipe} draws nothing"
        );
        assert_eq!(
            description["warnings"],
            Value::Array(Vec::new()),
            "{recipe}: the warnings"
        );
    }
}

/// A recipe draws a diagram of each Base type › The Fully Integrated recipe
#[test]
fn the_fully_integrated_recipe() {
    let description = described("base-fully-integrated.json");
    let base = the_base(&description, "base");
    holds(base, "crewGovernance", 1);
    let turfs = of_family(base, "turf");
    assert_eq!(turfs.len(), 1, "one Turf: {base}");
    holds_at_least(turfs[0], "crewBar", 3);
    holds(base, "forumFunctional", 2);
    holds(base, "crewFacilitation", 2);
}

/// A recipe draws a diagram of each Base type › The Strongly Aligned recipe
#[test]
fn the_strongly_aligned_recipe() {
    let description = described("base-strongly-aligned.json");
    let base = the_base(&description, "baseStronglyAligned");
    holds(base, "crewGovernance", 1);
    let turfs = of_family(base, "turf");
    assert_eq!(turfs.len(), 2, "two Turfs: {base}");
    for turf in turfs {
        holds_at_least(turf, "crewBar", 1);
    }
    holds(base, "crewPartnership", 1);
    holds(base, "crewExperience", 1);
    holds(base, "crewPlatform", 1);
}

/// A recipe draws a diagram of each Base type › The Loosely Aligned recipe
#[test]
fn the_loosely_aligned_recipe() {
    let description = described("base-loosely-aligned.json");
    let base = the_base(&description, "baseLooselyAligned");
    holds(base, "crewGovernance", 1);
    holds_at_least(base, "crewBar", 3);
    holds(base, "crewCapability", 1);
    holds(base, "forumTechnological", 2);
    holds(base, "crewFacilitation", 1);
    holds(base, "crewExperience", 1);
}

/// A recipe draws a diagram of each Base type › The Fully Segregated recipe
#[test]
fn the_fully_segregated_recipe() {
    let description = described("base-fully-segregated.json");
    let base = the_base(&description, "baseFullySegregated");
    holds(base, "crewGovernance", 1);
    holds_at_least(base, "crewBar", 2);
    holds(base, "forumMarket", 2);
    holds(base, "crewCapability", 2);
    holds(base, "crewExperience", 1);
    holds(base, "crewPlatform", 1);
}

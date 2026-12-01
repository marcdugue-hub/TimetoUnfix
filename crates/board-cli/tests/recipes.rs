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

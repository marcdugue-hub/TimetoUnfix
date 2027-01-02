//! Every recipe builds without error and without warning, and the scenarios of each recipe (spec
//! `agent-skill`, design D3 and D4): each recipe of `assets/agent/skill/timetounfix/recipes/` is applied
//! by the real `ttufx` to a file written by `ttufx new`, then read back by `ttufx describe --json`.
//! The Base recipes follow the examples of `docs/business_needs/unfix/15-kit-visuel-et-exemples.md` §3.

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
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../assets/agent/skill/timetounfix/recipes")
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

/// The box of an element: x, y, w, h.
fn bounds(element: &Value) -> (f64, f64, f64, f64) {
    let b = &element["bounds"];
    let n = |k: &str| {
        b[k].as_f64()
            .unwrap_or_else(|| panic!("bounds.{k}: {element}"))
    };
    (n("x"), n("y"), n("w"), n("h"))
}

/// Whether the box of `inner` lies inside the box of `outer`.
fn inside(inner: &Value, outer: &Value) -> bool {
    let (x, y, w, h) = bounds(inner);
    let (ox, oy, ow, oh) = bounds(outer);
    x >= ox && y >= oy && x + w <= ox + ow && y + h <= oy + oh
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

/// The frames of a page, in the order of the description.
fn frames(page: &Value) -> Vec<&Value> {
    roots(page)
        .iter()
        .filter(|e| e["kind"] == "frame")
        .collect()
}

/// The workshop board recipe lays out columns of Post-its › Each column holds a title, an
/// instruction and Post-its
#[test]
fn each_column_holds_a_title_an_instruction_and_post_its() {
    let description = described("workshop-board.json");
    let page = &pages(&description)[0];
    let columns = frames(page);
    assert!(columns.len() >= 3, "at least three frames: {page}");
    for pair in columns.windows(2) {
        let (x0, _, w0, _) = bounds(pair[0]);
        let (x1, _, _, _) = bounds(pair[1]);
        assert!(x1 > x0, "the left edges grow: {} then {}", pair[0], pair[1]);
        assert!(
            x0 + w0 <= x1,
            "the frames do not overlap: {} {}",
            pair[0],
            pair[1]
        );
    }
    for column in columns {
        let within: Vec<&Value> = roots(page)
            .iter()
            .filter(|e| e["kind"] != "frame" && inside(e, column))
            .collect();
        let texts = within.iter().filter(|e| e["kind"] == "text").count();
        let notes = within.iter().filter(|e| e["kind"] == "postIt").count();
        assert_eq!(texts, 2, "two texts in {}", column["label"]);
        assert!(notes >= 2, "at least two Post-its in {}", column["label"]);
    }
}

/// The workshop board recipe lays out columns of Post-its › The columns are the slides in their
/// order
#[test]
fn the_columns_are_the_slides_in_their_order() {
    let description = described("workshop-board.json");
    let page = &pages(&description)[0];
    let mut columns = frames(page);
    assert!(columns.len() >= 3, "at least three frames: {page}");
    columns.sort_by(|a, b| bounds(a).0.total_cmp(&bounds(b).0));
    let left_to_right: Vec<&Value> = columns.iter().map(|f| &f["id"]).collect();
    let slides: Vec<&Value> = description["document"]["presentation"]
        .as_array()
        .expect("the presentation")
        .iter()
        .collect();
    assert_eq!(slides, left_to_right);
}

/// An element and every element under it, depth first.
fn tree(element: &Value) -> Vec<&Value> {
    std::iter::once(element)
        .chain(children(element).iter().flat_map(tree))
        .collect()
}

/// Every element of a page, at any depth.
fn everything(page: &Value) -> Vec<&Value> {
    roots(page).iter().flat_map(tree).collect()
}

/// The pages of the progressive presentation, after checking there are at least four.
fn steps(description: &Value) -> &Vec<Value> {
    let pages = pages(description);
    assert!(pages.len() >= 4, "at least four pages: {}", pages.len());
    pages
}

/// The progressive presentation builds a Base step by step › One slide per step, in order
#[test]
fn one_slide_per_step_in_order() {
    let description = described("progressive-presentation.json");
    let mut in_page_order = Vec::new();
    for page in steps(&description) {
        let frames = frames(page);
        assert_eq!(frames.len(), 1, "one frame on {}", page["name"]);
        in_page_order.push(&frames[0]["id"]);
    }
    let slides: Vec<&Value> = description["document"]["presentation"]
        .as_array()
        .expect("the presentation")
        .iter()
        .collect();
    assert_eq!(slides, in_page_order);
}

/// The progressive presentation builds a Base step by step › The first slide is an empty Base
#[test]
fn the_first_slide_is_an_empty_base() {
    let description = described("progressive-presentation.json");
    let first = &steps(&description)[0];
    let kinds: Vec<&Value> = roots(first).iter().map(|e| &e["family"]).collect();
    assert_eq!(kinds.len(), 2, "the frame and the Base: {first}");
    assert_eq!(frames(first).len(), 1, "one frame: {first}");
    let base = roots(first)
        .iter()
        .find(|e| e["family"] == "base")
        .unwrap_or_else(|| panic!("a Base: {first}"));
    assert!(children(base).is_empty(), "an empty Base: {base}");
}

/// The progressive presentation builds a Base step by step › Each slide adds to the previous one
#[test]
fn each_slide_adds_to_the_previous_one() {
    let description = described("progressive-presentation.json");
    for pair in steps(&description).windows(2) {
        let (before, after) = (everything(&pair[0]), everything(&pair[1]));
        assert!(
            after.len() > before.len(),
            "{} holds more than {}",
            pair[1]["name"],
            pair[0]["name"]
        );
        let labels: Vec<&Value> = after.iter().map(|e| &e["label"]).collect();
        for element in before.iter().filter(|e| e["kind"] != "frame") {
            if let Some(label) = element["label"].as_str() {
                assert!(
                    labels.iter().any(|l| l.as_str() == Some(label)),
                    "{label} of {} is on {}",
                    pair[0]["name"],
                    pair[1]["name"]
                );
            }
        }
    }
}

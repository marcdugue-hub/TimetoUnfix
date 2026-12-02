//! Spec `board-core`, requirement "New ids carry the author seed of the session" (change
//! `author-scoped-ids`, design D1, D2): the host gives the editor a seed, and every id it issues
//! then takes the form `<kind>-<seed>-<n>`. Black-box tests on the editor.

mod common;

use board_core::{Editor, Input};
use common::*;

fn seed(e: &mut Editor, seed: Option<&str>) -> board_core::Delta {
    e.handle(Input::SetAuthorSeed {
        seed: seed.map(str::to_owned),
        t: 0.0,
    })
}

/// New ids carry the author seed of the session › A created shape carries the author seed.
#[test]
fn a_created_shape_carries_the_author_seed() {
    let mut e = editor(vec![]);
    seed(&mut e, Some("ab"));
    create(&mut e, "base", 400.0, 400.0);
    assert_eq!(ids(&e), ["base-ab-0"]);
    assert_eq!(e.document().next_id, 1);
}

/// New ids carry the author seed of the session › Giving the seed is not an undo step.
#[test]
fn giving_the_seed_is_not_an_undo_step() {
    let mut e = editor(vec![]);
    let before = e.document().clone();
    seed(&mut e, Some("ab"));
    assert!(!e.can_undo());
    assert!(!e.can_redo());
    assert_eq!(e.document(), &before);
    // The seed was taken, though: the next creation carries it.
    create(&mut e, "base", 400.0, 400.0);
    assert_eq!(ids(&e), ["base-ab-0"]);
}

/// New ids carry the author seed of the session › A seed that breaks the rule is ignored.
#[test]
fn a_seed_that_breaks_the_rule_is_ignored() {
    let mut e = editor(vec![]);
    seed(&mut e, Some("ab"));
    for bad in ["A-1", "", "1ab", "a-b", "a.b", "abcdefghijklmnopq", "aB"] {
        seed(&mut e, Some(bad));
    }
    create(&mut e, "base", 400.0, 400.0);
    assert_eq!(ids(&e), ["base-ab-0"]);
    // The longest valid seed is taken.
    seed(&mut e, Some("abcdefghijklmnop"));
    create(&mut e, "base", 1600.0, 400.0);
    assert_eq!(ids(&e), ["base-ab-0", "base-abcdefghijklmnop-1"]);
}

/// New ids carry the author seed of the session › A group and a page carry the author seed.
#[test]
fn a_group_and_a_page_carry_the_author_seed() {
    let mut e = editor(vec![
        shape("a", "postIt", None, (100.0, 100.0, 100.0, 100.0)),
        shape("b", "postIt", None, (400.0, 100.0, 100.0, 100.0)),
    ]);
    seed(&mut e, Some("ab"));
    click(&mut e, 150.0, 150.0);
    shift_click(&mut e, 450.0, 150.0);
    e.handle(Input::GroupUnits { t: 0.0 });
    let groups: Vec<String> = e.document().groups.iter().map(|g| g.id.0.clone()).collect();
    assert_eq!(groups.len(), 1);
    assert!(groups[0].starts_with("group-ab-"), "{groups:?}");
    create_page(&mut e, None);
    let pages = page_list(&e);
    assert_eq!(pages.len(), 2);
    assert!(pages[1].starts_with("page-ab-"), "{pages:?}");
}

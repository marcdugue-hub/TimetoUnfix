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

/// New ids carry the author seed of the session › A drawn connector carries the author seed.
#[test]
fn a_drawn_connector_carries_the_author_seed() {
    let mut e = editor_free(vec![
        shape("A", "base", None, (100.0, 100.0, 200.0, 200.0)),
        shape("B", "base", None, (600.0, 100.0, 200.0, 200.0)),
    ]);
    guides_off(&mut e);
    seed(&mut e, Some("ab"));
    click(&mut e, 200.0, 200.0);
    assert_eq!(sel(&e), ["A"]);
    // The right connection handle of A, dragged onto B.
    let from = (314.0, 200.0);
    let to = (700.0, 200.0);
    e.handle(Input::PointerDown {
        x: from.0,
        y: from.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    for i in 1..=10 {
        let k = f64::from(i) / 10.0;
        e.handle(Input::PointerMove {
            x: from.0 + (to.0 - from.0) * k,
            y: from.1,
            mods: mods(),
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: to.0,
        y: to.1,
        button: 0,
        mods: mods(),
        t: 0.0,
    });
    let connectors: Vec<String> = e
        .document()
        .shapes
        .iter()
        .filter(|s| s.kind.as_str() == "connector")
        .map(|s| s.id.0.clone())
        .collect();
    assert_eq!(connectors.len(), 1, "{:?}", ids(&e));
    assert!(connectors[0].starts_with("connector-ab-"), "{connectors:?}");
}

// ------------------------------------------------------------ copies (spec `clipboard`)

/// `g1` and `g2` are the group `g0`; `f` is free. The session has the seed `seed`.
fn grouped(seed_of: &str) -> Editor {
    let mut a = shape("g1", "crewBar", None, (300.0, 300.0, 100.0, 40.0));
    let mut b = shape("g2", "crewBar", None, (500.0, 300.0, 100.0, 40.0));
    a.group = Some(board_core::GroupId::new("g0"));
    b.group = Some(board_core::GroupId::new("g0"));
    let mut e = editor_free(vec![
        a,
        b,
        shape("f", "crewBar", None, (700.0, 300.0, 100.0, 40.0)),
    ]);
    let mut doc = e.document().clone();
    doc.groups = vec![board_core::Group {
        id: board_core::GroupId::new("g0"),
        parent: None,
    }];
    e.seed(doc);
    guides_off(&mut e);
    seed(&mut e, Some(seed_of));
    e
}

/// The shape ids and the group ids the gesture added.
fn added(e: &Editor, before: &(Vec<String>, Vec<String>)) -> (Vec<String>, Vec<String>) {
    let (shapes, groups) = now(e);
    (
        shapes
            .into_iter()
            .filter(|id| !before.0.contains(id))
            .collect(),
        groups
            .into_iter()
            .filter(|id| !before.1.contains(id))
            .collect(),
    )
}

fn now(e: &Editor) -> (Vec<String>, Vec<String>) {
    (
        ids(e),
        e.document().groups.iter().map(|g| g.id.0.clone()).collect(),
    )
}

fn all_carry(new: &(Vec<String>, Vec<String>), seed_of: &str) {
    assert_eq!(new.0.len(), 2, "{new:?}");
    assert_eq!(new.1.len(), 1, "{new:?}");
    for id in &new.0 {
        assert!(id.starts_with(&format!("crewBar-{seed_of}-")), "{new:?}");
    }
    assert!(
        new.1[0].starts_with(&format!("group-{seed_of}-")),
        "{new:?}"
    );
}

/// Copies take ids of the author seed › A duplicate carries the author seed.
#[test]
fn a_duplicate_carries_the_author_seed() {
    let mut e = grouped("ab");
    click(&mut e, 350.0, 320.0);
    let before = now(&e);
    key(&mut e, "d", accel());
    let new = added(&e, &before);
    all_carry(&new, "ab");
    undo(&mut e);
    redo(&mut e);
    assert_eq!(added(&e, &before), new);
}

/// Copies take ids of the author seed › A duplicate carries the author seed (the drag with Alt).
#[test]
fn an_alt_drag_duplicate_carries_the_author_seed() {
    let mut e = grouped("ab");
    click(&mut e, 350.0, 320.0);
    let before = now(&e);
    let alt = board_core::Mods {
        alt: true,
        ..board_core::Mods::default()
    };
    e.handle(Input::PointerDown {
        x: 350.0,
        y: 320.0,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    for i in 1..=10 {
        e.handle(Input::PointerMove {
            x: 350.0,
            y: 320.0 + 30.0 * f64::from(i),
            mods: alt,
            t: 0.0,
        });
    }
    e.handle(Input::PointerUp {
        x: 350.0,
        y: 620.0,
        button: 0,
        mods: alt,
        t: 0.0,
    });
    all_carry(&added(&e, &before), "ab");
}

/// Copies take ids of the author seed › A paste from another session takes this session's seed.
#[test]
fn a_paste_from_another_session_takes_this_session_s_seed() {
    let mut other = grouped("cd");
    click(&mut other, 350.0, 320.0);
    let fragment = other.copy_fragment().expect("a copy");
    let mut e = grouped("ab");
    let before = now(&e);
    e.handle(Input::Paste {
        fragment,
        x: 900.0,
        y: 900.0,
        t: 0.0,
    });
    let new = added(&e, &before);
    all_carry(&new, "ab");
    undo(&mut e);
    redo(&mut e);
    assert_eq!(added(&e, &before), new);
}

// ------------------------------------------------------------ pages (spec `pages`)

/// A duplicated page takes ids of the author seed › A duplicated page carries the author seed.
#[test]
fn a_duplicated_page_carries_the_author_seed() {
    let mut b = shape("base-1", "base", None, (100.0, 100.0, 200.0, 200.0));
    let mut p = shape("postIt-3", "postIt", None, (600.0, 100.0, 200.0, 200.0));
    b.group = Some(board_core::GroupId::new("group-2"));
    p.group = Some(board_core::GroupId::new("group-2"));
    let mut e = paged_editor(vec![b, p], vec![], 4);
    let mut doc = e.document().clone();
    doc.groups = vec![board_core::Group {
        id: board_core::GroupId::new("group-2"),
        parent: None,
    }];
    e.seed(doc);
    seed(&mut e, Some("ab"));
    duplicate_page(&mut e, "page-0", None);
    let pages = page_list(&e);
    assert_eq!(pages.len(), 2);
    let copy = pages[1].clone();
    assert!(copy.starts_with("page-ab-"), "{pages:?}");
    let shapes = page_ids(&e, &copy);
    assert_eq!(shapes.len(), 2);
    assert!(shapes[0].starts_with("base-ab-"), "{shapes:?}");
    assert!(shapes[1].starts_with("postIt-ab-"), "{shapes:?}");
    let groups: Vec<String> = e
        .document()
        .pages_view()
        .into_iter()
        .find(|pg| pg.id.0 == copy)
        .map(|pg| pg.groups.iter().map(|g| g.id.0.clone()).collect())
        .unwrap_or_default();
    assert_eq!(groups.len(), 1);
    assert!(groups[0].starts_with("group-ab-"), "{groups:?}");
}

// ------------------------------------------------------------ commands (spec `agent-commands`)

mod commands_of_the_seed {
    use super::*;
    use common::commands as cmd;

    fn seeded() -> Editor {
        let mut e = editor(vec![]);
        seed(&mut e, Some("ab"));
        e
    }

    fn created(o: &board_core::commands::CommandOutcome) -> Vec<String> {
        assert!(o.ok, "{o:?}");
        o.created.iter().map(|id| id.0.clone()).collect()
    }

    /// Commands issue ids of the author seed › A command in the open app carries the author seed.
    #[test]
    fn a_command_in_the_open_app_carries_the_author_seed() {
        let mut e = seeded();
        let o = cmd::apply(&mut e, r#"{"op":"create","kind":"base","label":"Acme"}"#);
        let ids = created(&o);
        assert_eq!(ids.len(), 1);
        assert!(ids[0].starts_with("base-ab-"), "{ids:?}");
        let many = created(&cmd::apply(
            &mut e,
            r#"{"op":"createMany","items":[{"kind":"postIt"},{"kind":"postIt"}]}"#,
        ));
        assert_eq!(many.len(), 2);
        assert!(
            many.iter().all(|id| id.starts_with("postIt-ab-")),
            "{many:?}"
        );
    }

    /// Commands issue ids of the author seed › A connector command carries the author seed.
    #[test]
    fn a_connector_command_carries_the_author_seed() {
        let mut e = seeded();
        cmd::apply(&mut e, r#"{"op":"create","kind":"base","label":"A"}"#);
        cmd::apply(&mut e, r#"{"op":"create","kind":"base","label":"B"}"#);
        let ids = created(&cmd::apply(
            &mut e,
            r#"{"op":"create","kind":"connector","from":"A","to":"B"}"#,
        ));
        assert_eq!(ids.len(), 1);
        assert!(ids[0].starts_with("connector-ab-"), "{ids:?}");
    }

    /// Commands issue ids of the author seed › A command in the open app carries the author seed
    /// (groups, pages and images).
    #[test]
    fn groups_pages_and_images_made_by_commands_carry_the_author_seed() {
        let mut e = seeded();
        cmd::apply(&mut e, r#"{"op":"create","kind":"postIt","label":"A"}"#);
        cmd::apply(&mut e, r#"{"op":"create","kind":"postIt","label":"B"}"#);
        let o = cmd::apply(&mut e, r#"{"op":"group","targets":["A","B"]}"#);
        assert!(o.ok, "{o:?}");
        let group = o.group.clone().expect("the group id");
        assert!(group.starts_with("group-ab-"), "{group}");
        let o = cmd::apply(&mut e, r#"{"op":"createPage","name":"Ideas"}"#);
        let page = o.page.clone().expect("the page id");
        assert!(page.starts_with("page-ab-"), "{page}");
        let o = cmd::apply(&mut e, r#"{"op":"duplicatePage","page":"Ideas"}"#);
        let copy = o.page.clone().expect("the copy id");
        assert!(copy.starts_with("page-ab-") && copy != page, "{copy}");
        e.add_asset("abc", "image/png", vec![1, 2, 3]);
        let ids = created(&cmd::apply(
            &mut e,
            r#"{"op":"create","kind":"image","picture":{"asset":"abc","w":40,"h":20}}"#,
        ));
        assert!(ids[0].starts_with("image-ab-"), "{ids:?}");
    }
}

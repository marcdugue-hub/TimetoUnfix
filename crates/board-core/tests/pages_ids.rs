//! Spec `shape-lifecycle`, requirement "Shape ids are unique across the pages", spec `pages`,
//! requirement "Ids are unique across the pages", and spec `groups`, "A group belongs to one page"
//! (change `pages-model`, design D1): the counter issues no id that a parked page holds.

mod common;

use board_core::{Editor, Input};
use board_model::{Group, GroupId};
use common::*;

/// The first page is current and holds nothing; the second page is parked and holds `crewBar-1`,
/// `baseStronglyAligned-3` and the group `group-2`. The counter is at 1, below the parked ids.
fn world() -> Editor {
    let mut second = page(
        "page-9",
        "Page 2",
        vec![
            shape("crewBar-1", "crewBar", None, (0.0, 0.0, 452.0, 44.0)),
            shape(
                "baseStronglyAligned-3",
                "baseStronglyAligned",
                None,
                (0.0, 600.0, 416.0, 400.0),
            ),
        ],
    );
    second.groups = vec![Group {
        id: GroupId::new("group-2"),
        parent: None,
    }];
    paged_editor(Vec::new(), vec![second], 1)
}

fn unique(e: &Editor) {
    let mut all = every_id(e);
    let n = all.len();
    all.sort();
    all.dedup();
    assert_eq!(all.len(), n, "an id is held twice: {:?}", every_id(e));
}

/// Shape ids are unique across the pages › A loaded id on another page never collides.
#[test]
fn a_loaded_id_on_another_page_never_collides() {
    let mut e = world();
    create(&mut e, "crewBar", 600.0, 300.0);
    assert_eq!(e.document().shapes.len(), 1);
    assert_ne!(e.document().shapes[0].id.0, "crewBar-1");
    unique(&e);
}

/// Shape ids are unique across the pages › A shape created on another page has a fresh id.
#[test]
fn a_shape_created_on_another_page_has_a_fresh_id() {
    let mut e = world();
    // The counter reaches 3: the third issue would be `baseStronglyAligned-3`.
    create(&mut e, "crewBar", 900.0, 900.0);
    create(&mut e, "crewBar", 900.0, 1300.0);
    create(&mut e, "baseStronglyAligned", 300.0, 300.0);
    let base = e
        .document()
        .shapes
        .iter()
        .find(|s| s.kind.as_str() == "baseStronglyAligned")
        .expect("a Base was created");
    assert_ne!(base.id.0, "baseStronglyAligned-3");
    unique(&e);
}

/// Ids are unique across the pages › A shape of another page has a fresh id.
#[test]
fn a_shape_of_another_page_has_a_fresh_id() {
    let mut e = world();
    for x in [100.0, 600.0, 1100.0] {
        create(&mut e, "crewBar", x, 100.0);
    }
    unique(&e);
}

/// Ids are unique across the pages › Ids are repeatable.
#[test]
fn ids_are_repeatable() {
    let run = || {
        let mut e = world();
        create(&mut e, "crewBar", 600.0, 300.0);
        create(&mut e, "baseStronglyAligned", 300.0, 900.0);
        unique(&e);
        (every_id(&e), e.document().next_id)
    };
    assert_eq!(run(), run());
}

/// A group belongs to one page › Group ids are unique across the pages.
#[test]
fn group_ids_are_unique_across_the_pages() {
    // Two bars on the first page and the counter at 2, the id of the parked group.
    let mut e2 = paged_editor(
        vec![
            shape("a", "crewBar", None, (0.0, 0.0, 300.0, 44.0)),
            shape("b", "crewBar", None, (0.0, 200.0, 300.0, 44.0)),
        ],
        world().document().pages[1..].to_vec(),
        2,
    );
    e2.handle(Input::KeyDown {
        key: "a".to_owned(),
        mods: accel(),
        t: 0.0,
    });
    e2.handle(Input::GroupUnits { t: 0.0 });
    assert_eq!(e2.document().groups.len(), 1);
    assert_ne!(e2.document().groups[0].id.0, "group-2");
    unique(&e2);
}

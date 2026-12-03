//! The rights of `sync-server` (design D6, D7): roles and shared pages read from the join address,
//! locks. Each test names its requirement and scenario in its doc line.

mod common;

use board_model::{PageId, PatchOp, Settings};
use common::*;

fn second_page() -> PageId {
    PageId::new("p2")
}

/// A document of two pages, the second created by the owner.
async fn two_pages(owner: &mut Socket) {
    apply(
        owner,
        vec![PatchOp::PageCreate {
            page: page("p2"),
            index: 1,
        }],
    )
    .await;
}

fn grid_on() -> Settings {
    Settings {
        grid: true,
        ..Settings::default()
    }
}

/// The server enforces the roles of the participants › A reader's patch is refused
#[tokio::test]
async fn roles_a_readers_patch_is_refused() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "role=owner").await;
    let (mut reader, welcome) = welcomed(addr, "a", "role=reader").await;
    assert_eq!(welcome["role"], "reader");
    send_patch(&mut reader, vec![put("s1", 0.0)]).await;
    let board = refused_with(&mut reader, "forbidden").await;
    assert!(board.shapes.is_empty(), "the reader's Post-it was applied");
    assert!(silent(&mut owner).await, "the reader's patch was relayed");
}

/// The server enforces the roles of the participants › A guest changes a shape of a shared page
#[tokio::test]
async fn roles_a_guest_changes_a_shape_of_a_shared_page() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "").await;
    let (mut guest, welcome) = welcomed(addr, "a", "role=guest&pages=page-0").await;
    assert_eq!(welcome["role"], "guest");
    send_patch(&mut guest, vec![put("s1", 0.0)]).await;
    assert_eq!(recv_patch(&mut guest).await["seq"], 1);
    assert_eq!(recv_patch(&mut owner).await["seq"], 1);
}

/// The server enforces the roles of the participants › A guest's patch on a page not shared is
/// refused
#[tokio::test]
async fn roles_a_guests_patch_on_a_page_not_shared_is_refused() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "").await;
    two_pages(&mut owner).await;
    let mut guest = joined_with(addr, "a", "role=guest&pages=page-0").await;
    send_patch(&mut guest, vec![put_on(&second_page(), post_it("s1", 0.0))]).await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert!(board.pages[1].shapes.is_empty(), "the Post-it was applied");
    assert!(silent(&mut owner).await, "the guest's patch was relayed");
}

/// The server enforces the roles of the participants › A guest's page creation is refused
#[tokio::test]
async fn roles_a_guests_page_creation_is_refused() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "").await;
    let mut guest = joined_with(addr, "a", "role=guest").await;
    send_patch(
        &mut guest,
        vec![PatchOp::PageCreate {
            page: page("p2"),
            index: 1,
        }],
    )
    .await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert_eq!(board.pages.len(), 1);
    assert!(silent(&mut owner).await, "the guest's patch was relayed");
}

/// The server enforces the roles of the participants › A guest's document setting is refused
#[tokio::test]
async fn roles_a_guests_document_setting_is_refused() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "").await;
    let mut guest = joined_with(addr, "a", "role=guest").await;
    send_patch(
        &mut guest,
        vec![PatchOp::Settings {
            settings: grid_on(),
        }],
    )
    .await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert_eq!(board.settings, Settings::default());
    assert!(silent(&mut owner).await, "the guest's patch was relayed");
}

/// The server enforces the roles of the participants › An owner creates a page and changes a
/// setting
#[tokio::test]
async fn roles_an_owner_creates_a_page_and_changes_a_setting() {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "role=owner").await;
    let seq = apply(
        &mut owner,
        vec![
            PatchOp::PageCreate {
                page: page("p2"),
                index: 1,
            },
            PatchOp::Settings {
                settings: grid_on(),
            },
        ],
    )
    .await;
    assert_eq!(seq, 1);
    let board = board_of(addr, "a").await;
    assert_eq!(board.pages.len(), 2);
    assert_eq!(board.settings, grid_on());
}

/// A Post-it of the first page at `x`, locked or not.
fn post_it_locked(locked: bool, x: f64) -> board_model::Shape {
    board_model::Shape {
        locked,
        ..post_it("s1", x)
    }
}

/// An owner and a guest of the first page on "a", the owner having put the Post-it "s1" locked or
/// not; the guest's welcome is read.
async fn owner_guest_and_post_it(locked: bool) -> (std::net::SocketAddr, Socket, Socket) {
    let addr = start(config()).await;
    let mut owner = joined_with(addr, "a", "").await;
    apply(
        &mut owner,
        vec![put_on(&first_page(), post_it_locked(locked, 0.0))],
    )
    .await;
    let guest = joined_with(addr, "a", "role=guest&pages=page-0").await;
    (addr, owner, guest)
}

/// Locked elements and locks are the owner's › A guest's move of a locked shape is refused
#[tokio::test]
async fn locked_a_guests_move_of_a_locked_shape_is_refused() {
    let (_, mut owner, mut guest) = owner_guest_and_post_it(true).await;
    send_patch(
        &mut guest,
        vec![put_on(&first_page(), post_it_locked(true, 300.0))],
    )
    .await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert_eq!(board.shapes, [post_it_locked(true, 0.0)]);
    assert!(silent(&mut owner).await, "the guest's move was relayed");
}

/// Locked elements and locks are the owner's › A guest's delete of a locked shape is refused
#[tokio::test]
async fn locked_a_guests_delete_of_a_locked_shape_is_refused() {
    let (_, mut owner, mut guest) = owner_guest_and_post_it(true).await;
    send_patch(
        &mut guest,
        vec![PatchOp::Delete {
            page: first_page(),
            id: board_model::ShapeId::new("s1"),
        }],
    )
    .await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert_eq!(board.shapes, [post_it_locked(true, 0.0)]);
    assert!(silent(&mut owner).await, "the guest's delete was relayed");
}

/// Locked elements and locks are the owner's › A guest's lock is refused
#[tokio::test]
async fn locked_a_guests_lock_is_refused() {
    let (_, mut owner, mut guest) = owner_guest_and_post_it(false).await;
    send_patch(
        &mut guest,
        vec![put_on(&first_page(), post_it_locked(true, 0.0))],
    )
    .await;
    let board = refused_with(&mut guest, "forbidden").await;
    assert_eq!(board.shapes, [post_it_locked(false, 0.0)]);
    assert!(silent(&mut owner).await, "the guest's lock was relayed");
}

/// Locked elements and locks are the owner's › An owner unlocks a locked shape
#[tokio::test]
async fn locked_an_owner_unlocks_a_locked_shape() {
    let (addr, mut owner, mut guest) = owner_guest_and_post_it(true).await;
    send_patch(
        &mut owner,
        vec![put_on(&first_page(), post_it_locked(false, 0.0))],
    )
    .await;
    assert_eq!(recv_patch(&mut owner).await["seq"], 2);
    assert_eq!(recv_patch(&mut guest).await["seq"], 2);
    assert_eq!(
        board_of(addr, "a").await.shapes,
        [post_it_locked(false, 0.0)]
    );
}

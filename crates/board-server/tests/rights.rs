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

use board_model::ShapeId;
use common::links::*;

/// An owner on its board "a" of the pages "Today" (id `today`) and "Target" (id `target`), the
/// frames `today` and `target` (ids `frame-<x>`) in the presentation in that order, and a guest of
/// the guest link sharing "Target": the owner, its socket and the guest's socket.
async fn frames_and_a_guest(target: &[&str]) -> (Owner, Socket, Socket) {
    let (_fake, _config, owner) = signed_in(&["a@example.test"]).await;
    let (mut socket, _) = owner.join("a").await;
    let mut slides = vec![ShapeId::new("frame-today")];
    slides.extend(target.iter().map(|f| ShapeId::new(f)));
    with_pages(
        &mut socket,
        vec![
            named_page("today", "Today", vec![frame_at("frame-today", 0.0)]),
            named_page(
                "target",
                "Target",
                target.iter().map(|f| frame_at(f, 0.0)).collect(),
            ),
        ],
    )
    .await;
    apply(&mut socket, vec![PatchOp::Slides { ids: slides }]).await;
    let token = owner.token("a", "guest", &["target"]).await;
    let guest = common::auth::join_as(
        owner.addr,
        "a",
        &format!("link={token}&name=Ada"),
        None,
        None,
    )
    .await;
    let mut guest = guest;
    let welcome = recv(&mut guest).await;
    assert_eq!(welcome["role"], "guest", "{welcome}");
    (owner, socket, guest)
}

/// The presentation of "a" as a new owner join receives it.
async fn presentation_of(owner: &Owner) -> Vec<String> {
    let (_socket, welcome) = owner.join("a").await;
    document_of(&welcome)
        .presentation
        .iter()
        .map(|s| s.0.clone())
        .collect()
}

fn target() -> PageId {
    PageId::new("target")
}

/// A guest changes the slides of its own frames only › A guest's frame brings its slide
#[tokio::test]
async fn a_guest_changes_the_slides_of_its_own_frames_only_a_guests_frame_brings_its_slide() {
    let (owner, _socket, mut guest) = frames_and_a_guest(&["frame-target"]).await;
    send_patch(
        &mut guest,
        vec![
            put_on(&target(), frame_at("frame-new", 400.0)),
            PatchOp::Slides {
                ids: vec![ShapeId::new("frame-target"), ShapeId::new("frame-new")],
            },
        ],
    )
    .await;
    let echo = recv(&mut guest).await;
    assert_eq!(echo["t"], "patch", "{echo}");
    assert_eq!(
        presentation_of(&owner).await,
        ["frame-today", "frame-target", "frame-new"]
    );
}

/// A guest changes the slides of its own frames only › A guest's deleted frame takes its slide away
#[tokio::test]
async fn a_guest_changes_the_slides_of_its_own_frames_only_a_guests_deleted_frame_takes_its_slide_away()
 {
    let (owner, _socket, mut guest) = frames_and_a_guest(&["frame-target"]).await;
    send_patch(
        &mut guest,
        vec![
            PatchOp::Delete {
                page: target(),
                id: ShapeId::new("frame-target"),
            },
            PatchOp::Slides { ids: Vec::new() },
        ],
    )
    .await;
    let echo = recv(&mut guest).await;
    assert_eq!(echo["t"], "patch", "{echo}");
    assert_eq!(presentation_of(&owner).await, ["frame-today"]);
}

/// A guest changes the slides of its own frames only › A guest's reorder of the slides is refused
#[tokio::test]
async fn a_guest_changes_the_slides_of_its_own_frames_only_a_guests_reorder_of_the_slides_is_refused()
 {
    let (owner, _socket, mut guest) = frames_and_a_guest(&["frame-one", "frame-two"]).await;
    send_patch(
        &mut guest,
        vec![PatchOp::Slides {
            ids: vec![ShapeId::new("frame-two"), ShapeId::new("frame-one")],
        }],
    )
    .await;
    refused_with(&mut guest, "forbidden").await;
    assert_eq!(
        presentation_of(&owner).await,
        ["frame-today", "frame-one", "frame-two"]
    );
}

/// A guest changes the slides of its own frames only › A guest cannot reuse the id of a shape of
/// another page
#[tokio::test]
async fn a_guest_changes_the_slides_of_its_own_frames_only_a_guest_cannot_reuse_the_id_of_a_shape_of_another_page()
 {
    let (owner, _socket, mut guest) = frames_and_a_guest(&["frame-target"]).await;
    send_patch(
        &mut guest,
        vec![
            put_on(&target(), frame_at("frame-today", 400.0)),
            PatchOp::Slides {
                ids: vec![ShapeId::new("frame-target"), ShapeId::new("frame-today")],
            },
        ],
    )
    .await;
    let put_reply = recv(&mut guest).await;
    if put_reply["t"] == "error" {
        let welcome = recv(&mut guest).await;
        assert_eq!(welcome["t"], "welcome", "{welcome}");
    }
    send_patch(
        &mut guest,
        vec![
            PatchOp::Delete {
                page: target(),
                id: ShapeId::new("frame-today"),
            },
            PatchOp::Slides {
                ids: vec![ShapeId::new("frame-target")],
            },
        ],
    )
    .await;
    let delete_reply = recv(&mut guest).await;
    assert_eq!(
        put_reply,
        serde_json::json!({ "t": "error", "code": "forbidden" })
    );
    assert_eq!(delete_reply["t"], "patch", "{delete_reply}");
    assert_eq!(
        presentation_of(&owner).await,
        ["frame-today", "frame-target"]
    );
    let (_socket, welcome) = owner.join("a").await;
    // The welcome holds the document unfolded (the first page's shapes in `shapes`): fold it.
    let today = board_model::patch::fold(document_of(&welcome))
        .pages
        .into_iter()
        .find(|p| p.id.0 == "today")
        .expect("the page Today");
    assert_eq!(today.shapes, [frame_at("frame-today", 0.0)]);
}

/// Spec `sharing`, requirement "Only an owner changes the tool set of a page" (change
/// `page-tool-sets`, design D7). The patches are sent as JSON text frames, so that they are read
/// whatever the model knows.
mod only_an_owner_changes_the_tool_set_of_a_page {
    use super::*;
    use serde_json::{Value, json};

    /// The message of a patch that sets the tool set of the first page to `hidden`.
    fn page_tools(hidden: Value) -> Value {
        json!({ "t": "patch", "patch": {
            "v": board_model::PATCH_VERSION, "base": 0,
            "ops": [{ "op": "pageTools", "id": "page-0", "hidden": hidden }]
        } })
    }

    /// The written tool set of the first page of `doc`, `Null` when it hides nothing.
    fn first_hidden(doc: &board_model::Document) -> Value {
        serde_json::to_value(&doc.pages[0]).unwrap()["hiddenTools"].clone()
    }

    /// Only an owner changes the tool set of a page › The server refuses a change of the tool set
    /// from a guest
    #[tokio::test]
    async fn the_server_refuses_a_change_of_the_tool_set_from_a_guest() {
        let addr = start(config()).await;
        let mut owner = joined_with(addr, "a", "").await;
        let mut guest = joined_with(addr, "a", "role=guest&pages=page-0").await;
        send(&mut guest, page_tools(json!({ "owner": ["diagram"] }))).await;
        let board = refused_with(&mut guest, "forbidden").await;
        assert_eq!(first_hidden(&board), Value::Null);
        assert_eq!(first_hidden(&board_of(addr, "a").await), Value::Null);
        assert!(silent(&mut owner).await, "the guest's patch was relayed");
    }

    /// Only an owner changes the tool set of a page › The server refuses a change of the tool set
    /// from a reader
    #[tokio::test]
    async fn the_server_refuses_a_change_of_the_tool_set_from_a_reader() {
        let addr = start(config()).await;
        let mut owner = joined_with(addr, "a", "").await;
        let mut reader = joined_with(addr, "a", "role=reader").await;
        send(
            &mut reader,
            page_tools(json!({ "participants": ["unfix"] })),
        )
        .await;
        let board = refused_with(&mut reader, "forbidden").await;
        assert_eq!(first_hidden(&board), Value::Null);
        assert_eq!(first_hidden(&board_of(addr, "a").await), Value::Null);
        assert!(silent(&mut owner).await, "the reader's patch was relayed");
    }

    /// Only an owner changes the tool set of a page › A co-owner changes the tool set
    #[tokio::test]
    async fn a_co_owner_changes_the_tool_set() {
        let addr = start(config()).await;
        let mut ada = joined_with(addr, "a", "").await;
        let mut cy = joined_with(addr, "a", "").await;
        send(&mut cy, page_tools(json!({ "owner": ["common"] }))).await;
        assert_eq!(recv_patch(&mut cy).await["seq"], 1);
        let relayed = recv_patch(&mut ada).await;
        assert_eq!(
            relayed["patch"]["ops"][0],
            json!({ "op": "pageTools", "id": "page-0", "hidden": { "owner": ["common"] } }),
            "{relayed}"
        );
        assert_eq!(
            first_hidden(&board_of(addr, "a").await),
            json!({ "owner": ["common"] })
        );
    }
}

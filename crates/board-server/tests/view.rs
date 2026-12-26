//! What a participant of a link receives (change `guest-links`, spec `sharing`, design D4): the
//! welcome and the relayed patches hold its shared pages only. Each test names its requirement and
//! scenario in its doc line.

mod common;

use board_model::{PageId, PatchOp, Shape, ShapeId};
use common::auth::join_as;
use common::links::*;
use common::*;
use serde_json::Value;

/// A frame `id` at `x`.
fn frame(id: &str, x: f64) -> Shape {
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": "frame", "x": x, "y": 0.0, "w": 320.0, "h": 180.0
    }))
    .expect("a frame")
}

/// The id of the page named `name` (`Today` → `today`).
fn id_of(name: &str) -> String {
    name.to_lowercase()
}

/// An owner on its board "a" of the pages `names` (ids in lowercase), each holding a Post-it
/// `note-<id>` and a frame `frame-<id>`, every frame in the presentation in page order.
async fn board_of_pages(
    names: &[&str],
) -> (
    board_oidc_fake::FakeProvider,
    board_server::Config,
    Owner,
    Socket,
) {
    let (fake, config, owner) = signed_in(&["a@example.test"]).await;
    let (mut socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    let pages = names
        .iter()
        .map(|name| {
            let id = id_of(name);
            named_page(
                &id,
                name,
                vec![
                    post_it(&format!("note-{id}"), 0.0),
                    frame(&format!("frame-{id}"), 200.0),
                ],
            )
        })
        .collect();
    with_pages(&mut socket, pages).await;
    let slides = names
        .iter()
        .map(|name| ShapeId::new(&format!("frame-{}", id_of(name))))
        .collect();
    apply(&mut socket, vec![PatchOp::Slides { ids: slides }]).await;
    (fake, config, owner, socket)
}

/// A client without a session that joins "a" with `query`: the socket and its welcome.
async fn link_join(owner: &Owner, query: &str) -> (Socket, Value) {
    let mut socket = join_as(owner.addr, "a", query, None, None).await;
    let welcome = recv(&mut socket).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    (socket, welcome)
}

/// A guest of the guest link of "a" sharing the pages of ids `pages`: its socket and welcome.
async fn guest_of(owner: &Owner, pages: &[&str]) -> (Socket, Value) {
    let token = owner.token("a", "guest", pages).await;
    link_join(owner, &format!("link={token}&name=Ada")).await
}

fn shape_ids(doc: &board_model::Document) -> Vec<String> {
    doc.shapes.iter().map(|s| s.id.0.clone()).collect()
}

/// A participant of a link receives only its pages › The welcome holds the shared pages only
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_the_welcome_holds_the_shared_pages_only() {
    let (_fake, _config, owner, _socket) = board_of_pages(&["Today", "Target", "Detail"]).await;
    let (_guest, welcome) = guest_of(&owner, &["target"]).await;
    let doc = document_of(&welcome);
    assert_eq!(page_names(&doc), ["Target"]);
    assert_eq!(shape_ids(&doc), ["note-target", "frame-target"]);
    assert_eq!(doc.presentation, vec![ShapeId::new("frame-target")]);
    let text = welcome.to_string();
    for hidden in [
        "Today",
        "Detail",
        "\"today\"",
        "\"detail\"",
        "note-today",
        "frame-today",
        "note-detail",
        "frame-detail",
    ] {
        assert!(!text.contains(hidden), "the welcome holds {hidden}: {text}");
    }
}

/// A participant of a link receives only its pages › A reader receives the shared pages only
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_reader_receives_the_shared_pages_only() {
    let (_fake, _config, owner, _socket) = board_of_pages(&["Today", "Target"]).await;
    let token = owner.token("a", "reader", &["today"]).await;
    let (_reader, welcome) = link_join(&owner, &format!("link={token}")).await;
    assert_eq!(welcome["role"], "reader", "{welcome}");
    assert_eq!(page_names(&document_of(&welcome)), ["Today"]);
}

/// A participant of a link receives only its pages › A change on another page is not relayed
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_change_on_another_page_is_not_relayed() {
    let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target"]).await;
    let (mut guest, welcome) = guest_of(&owner, &["today"]).await;
    let seq = welcome["seq"].as_u64().expect("a sequence number");
    let mut secret = post_it("secret", 0.0);
    secret.text = Some("secret plan".to_owned());
    apply(&mut socket, vec![put_on(&PageId::new("target"), secret)]).await;
    apply(
        &mut socket,
        vec![PatchOp::PageRename {
            id: PageId::new("target"),
            name: "Hidden".to_owned(),
        }],
    )
    .await;
    for next in [seq + 1, seq + 2] {
        let message = recv_patch(&mut guest).await;
        let text = message.to_string();
        assert_eq!(message["seq"], next, "{text}");
        assert_eq!(message["patch"]["ops"], serde_json::json!([]), "{text}");
        assert!(
            !text.contains("secret plan") && !text.contains("Hidden"),
            "the guest received {text}"
        );
    }
}

/// A participant of a link receives only its pages › A move of a shared page counts the shared
/// pages only
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_move_of_a_shared_page_counts_the_shared_pages_only()
 {
    let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target", "Detail"]).await;
    let (mut guest, _) = guest_of(&owner, &["today", "detail"]).await;
    apply(
        &mut socket,
        vec![PatchOp::PageMove {
            id: PageId::new("detail"),
            index: 0,
        }],
    )
    .await;
    let message = recv_patch(&mut guest).await;
    assert_eq!(
        message["patch"]["ops"],
        serde_json::json!([{ "op": "pageMove", "id": "detail", "index": 0 }]),
        "{message}"
    );
}

/// A participant of a link receives only its pages › A shared page deleted then restored comes
/// back to the guest
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_shared_page_deleted_then_restored_comes_back_to_the_guest()
 {
    let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target"]).await;
    let (mut guest, welcome) = guest_of(&owner, &["today", "target"]).await;
    let mut doc = board_model::patch::fold(document_of(&welcome));
    apply(
        &mut socket,
        vec![PatchOp::PageDelete {
            id: PageId::new("target"),
        }],
    )
    .await;
    let restored = named_page(
        "target",
        "Target",
        vec![post_it("note-target", 0.0), frame("frame-target", 200.0)],
    );
    apply(
        &mut socket,
        vec![PatchOp::PageCreate {
            page: restored,
            index: 1,
        }],
    )
    .await;
    let deleted = recv_patch(&mut guest).await;
    assert_eq!(
        deleted["patch"]["ops"],
        serde_json::json!([{ "op": "pageDelete", "id": "target" }]),
        "{deleted}"
    );
    let created = recv_patch(&mut guest).await;
    assert_eq!(created["patch"]["ops"][0]["op"], "pageCreate", "{created}");
    for message in [deleted, created] {
        let patch: board_model::Patch =
            serde_json::from_value(message["patch"].clone()).expect("a patch");
        board_model::patch::apply(&mut doc, &patch);
    }
    assert_eq!(page_names(&doc), ["Today", "Target"]);
}

/// A participant of a link receives only its pages › A page shared later comes to the joined guest
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_page_shared_later_comes_to_the_joined_guest()
 {
    let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target"]).await;
    let (mut guest, _) = guest_of(&owner, &["today"]).await;
    let answer = owner.set_link("a", "guest", &["today", "target"]).await;
    assert_eq!(answer.status, 200);
    let welcome = recv(&mut guest).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    assert_eq!(page_names(&document_of(&welcome)), ["Today", "Target"]);
    assert!(silent(&mut socket).await, "the owner received a message");
}

/// A participant of a link receives only its pages › A page no longer shared leaves the joined
/// guest
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_page_no_longer_shared_leaves_the_joined_guest()
 {
    let (_fake, _config, owner, _socket) = board_of_pages(&["Today", "Target"]).await;
    let (mut guest, _) = guest_of(&owner, &["today", "target"]).await;
    let answer = owner.set_link("a", "guest", &["today"]).await;
    assert_eq!(answer.status, 200);
    let welcome = recv(&mut guest).await;
    assert_eq!(welcome["t"], "welcome", "{welcome}");
    assert_eq!(page_names(&document_of(&welcome)), ["Today"]);
    send_patch(
        &mut guest,
        vec![put_on(&PageId::new("target"), post_it("late", 0.0))],
    )
    .await;
    refused_with(&mut guest, "forbidden").await;
}

/// A participant of a link receives only its pages › A link left without a page closes its
/// participants
#[tokio::test]
async fn a_participant_of_a_link_receives_only_its_pages_a_link_left_without_a_page_closes_its_participants()
 {
    let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target"]).await;
    let token = owner.token("a", "guest", &["target"]).await;
    let (mut guest, _) = link_join(&owner, &format!("link={token}&name=Ada")).await;
    apply(
        &mut socket,
        vec![PatchOp::PageDelete {
            id: PageId::new("target"),
        }],
    )
    .await;
    loop {
        let message = recv(&mut guest).await;
        if message["t"] == "error" {
            assert_eq!(message["code"], "no-shared-page", "{message}");
            break;
        }
        assert_eq!(message["t"], "patch", "{message}");
    }
    assert!(closed(&mut guest).await, "the guest stays connected");
    let mut late = join_as(
        owner.addr,
        "a",
        &format!("link={token}&name=Ada"),
        None,
        None,
    )
    .await;
    assert_eq!(
        recv(&mut late).await,
        serde_json::json!({ "t": "error", "code": "no-shared-page" })
    );
    assert!(closed(&mut late).await, "the late join stays open");
}

/// Spec `sharing`, requirement "A guest is offered the Participants column of its page" (change
/// `page-tool-sets`, design D7), the server side: the tool set of a shared page travels to its
/// guest in the welcome and in the relayed patches, and that of a page not shared does not.
mod a_guest_is_offered_the_participants_column_of_its_page {
    use super::*;
    use board_model::{HiddenTools, ToolFamily};
    use serde_json::json;

    /// The page `id` of a welcome's document, as written.
    fn page_of(welcome: &Value, id: &str) -> Value {
        welcome["document"]["pages"]
            .as_array()
            .and_then(|pages| pages.iter().find(|p| p["id"] == id))
            .cloned()
            .unwrap_or_else(|| panic!("the page {id} in {welcome}"))
    }

    /// A guest is offered the Participants column of its page › A guest joins with the
    /// Participants column of its page
    #[tokio::test]
    async fn a_guest_joins_with_the_participants_column_of_its_page() {
        let (_fake, _config, owner) = signed_in(&["a@example.test"]).await;
        let (mut socket, _) = owner.join("a").await;
        let mut today = named_page("today", "Today", vec![post_it("note-today", 0.0)]);
        today.hidden_tools = HiddenTools::new([ToolFamily::Diagram], [ToolFamily::Common]);
        with_pages(&mut socket, vec![today]).await;
        let (_guest, welcome) = guest_of(&owner, &["today"]).await;
        assert_eq!(
            page_of(&welcome, "today")["hiddenTools"],
            json!({ "owner": ["diagram"], "participants": ["common"] }),
            "{welcome}"
        );
    }

    /// The message of a patch that sets the tool set of the page `id` to `hidden`.
    fn page_tools(id: &str, hidden: Value) -> Value {
        json!({ "t": "patch", "patch": {
            "v": board_model::PATCH_VERSION, "base": 0,
            "ops": [{ "op": "pageTools", "id": id, "hidden": hidden }]
        } })
    }

    /// A guest is offered the Participants column of its page › A change of the tool set of an
    /// unshared page is not relayed
    #[tokio::test]
    async fn a_change_of_the_tool_set_of_an_unshared_page_is_not_relayed() {
        let (_fake, _config, owner, mut socket) = board_of_pages(&["Today", "Target"]).await;
        let (mut guest, welcome) = guest_of(&owner, &["today"]).await;
        let seq = welcome["seq"].as_u64().expect("a sequence number");
        send(
            &mut socket,
            page_tools("target", json!({ "participants": ["diagram"] })),
        )
        .await;
        let message = recv_patch(&mut guest).await;
        assert_eq!(message["seq"], seq + 1, "{message}");
        assert_eq!(message["patch"]["ops"], json!([]), "{message}");
    }

    /// A guest is offered the Participants column of its page › A guest's palette follows the
    /// Participants column (the server side: the change of a shared page reaches the guest)
    #[tokio::test]
    async fn a_guests_palette_follows_the_participants_column() {
        let (_fake, _config, owner, mut socket) = board_of_pages(&["Today"]).await;
        let (mut guest, welcome) = guest_of(&owner, &["today"]).await;
        let seq = welcome["seq"].as_u64().expect("a sequence number");
        let hidden = json!({ "participants": ["unfix", "diagram"] });
        send(&mut socket, page_tools("today", hidden.clone())).await;
        let message = recv_patch(&mut guest).await;
        assert_eq!(message["seq"], seq + 1, "{message}");
        assert_eq!(
            message["patch"]["ops"],
            json!([{ "op": "pageTools", "id": "today", "hidden": hidden }]),
            "{message}"
        );
    }
}

//! The presence of the participants (change `presence`, spec `presence`): named cursors, the list of
//! participants and the selection lock, relayed by the server and never stored. Each test names its
//! requirement and scenario in its doc line.

mod common;

use std::time::Duration;

use board_server::Config;
use common::auth::{config_signed_in, join_as};
use common::links::*;
use common::*;
use serde_json::Value;

/// The configuration of an in-process server whose cursor interval is `cursor_ms`.
fn with_cursor_interval(cursor_ms: u64) -> Config {
    Config {
        cursor_interval_ms: cursor_ms,
        ..config()
    }
}

/// A signed-in server of the configuration `adjust` gives, the owner on its board "a" of the pages
/// "p1" and "p2" (the shapes `p1` and `p2` on them), and a guest named "Bob" of a guest link
/// sharing only "p1": the fake provider, the owner's socket and welcome, the guest's socket and
/// welcome.
async fn owner_and_guest_of_p1(
    adjust: impl FnOnce(&mut Config),
    p1: Vec<board_model::Shape>,
    p2: Vec<board_model::Shape>,
) -> (
    board_oidc_fake::FakeProvider,
    (Socket, Value),
    (Socket, Value),
) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let mut config = config_signed_in(&fake, &["a@example.test"]);
    adjust(&mut config);
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, "a@example.test").await;
    let (mut socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    with_pages(
        &mut socket,
        vec![named_page("p1", "One", p1), named_page("p2", "Two", p2)],
    )
    .await;
    let token = owner.token("a", "guest", &["p1"]).await;
    let mut guest = join_as(addr, "a", &format!("link={token}&name=Bob"), None, None).await;
    let guest_welcome = next_of(&mut guest, "welcome").await;
    (fake, (socket, welcome), (guest, guest_welcome))
}

/// Pointer positions are throttled and never stored › The server relays one position per interval
#[tokio::test]
async fn pointer_positions_are_throttled_and_never_stored_the_server_relays_one_position_per_interval()
 {
    let addr = start(with_cursor_interval(1000)).await;
    let (mut first, welcome) = welcomed(addr, "a", "").await;
    let mut second = joined_with(addr, "a", "").await;
    for i in 0..10 {
        send_cursor(&mut first, Some("page-0"), f64::from(i), 0.0).await;
    }
    let positions = frames_of(&mut second, "cursor").await;
    assert_eq!(positions.len(), 1, "{positions:?}");
    assert_eq!(positions[0]["from"], welcome["participant"]);
    assert_eq!(positions[0]["page"], "page-0");
    assert_eq!(frames_of(&mut first, "error").await, Vec::<Value>::new());
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    assert!(next_of(&mut first, "patch").await["seq"].is_u64());
}

/// Pointer positions are throttled and never stored › A position is relayed only to the
/// participants who see its page
#[tokio::test]
async fn pointer_positions_are_throttled_and_never_stored_a_position_is_relayed_only_to_the_participants_who_see_its_page()
 {
    let (_fake, (mut owner, _), (mut guest, _)) = owner_and_guest_of_p1(
        |config| config.cursor_interval_ms = 100,
        Vec::new(),
        Vec::new(),
    )
    .await;
    send_cursor(&mut owner, Some("p2"), 10.0, 10.0).await;
    tokio::time::sleep(Duration::from_millis(200)).await;
    send_cursor(&mut owner, Some("p1"), 20.0, 20.0).await;
    let positions = frames_of(&mut guest, "cursor").await;
    assert_eq!(positions.len(), 1, "{positions:?}");
    assert_eq!(positions[0]["page"], "p1");
    assert_eq!(positions[0]["x"], 20.0);
}

/// A participant sees who is present › A participant who leaves leaves the list (the server
/// sends the list to the others on a join and on a leave)
#[tokio::test]
async fn a_participant_sees_who_is_present_a_participant_who_leaves_leaves_the_list() {
    let addr = start(config()).await;
    let mut first = joined_with(addr, "a", "").await;
    frames_of(&mut first, "peers").await;
    let second = joined_with(addr, "a", "").await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    drop(second);
    let lists: Vec<usize> = frames_of(&mut first, "peers")
        .await
        .iter()
        .map(|m| m["peers"].as_array().expect("a list").len())
        .collect();
    assert_eq!(lists, vec![2, 1]);
}

/// Two participants on board "a" of the trusted address roles `first` and `second`, the shape
/// "s1" put by the first: their sockets and welcomes, every message before read.
async fn two_on_a_with_s1(
    addr: std::net::SocketAddr,
    first: &str,
    second: &str,
) -> ((Socket, Value), (Socket, Value)) {
    let (mut a, a_welcome) = welcomed(addr, "a", first).await;
    let (mut b, b_welcome) = welcomed(addr, "a", second).await;
    send_patch(&mut a, vec![put("s1", 0.0)]).await;
    next_of(&mut a, "patch").await;
    next_of(&mut b, "patch").await;
    frames_of(&mut a, "peers").await;
    frames_of(&mut b, "peers").await;
    ((a, a_welcome), (b, b_welcome))
}

/// A selected element is held by its selector › The first selection wins
#[tokio::test]
async fn a_selected_element_is_held_by_its_selector_the_first_selection_wins() {
    let addr = start(config()).await;
    let ((mut first, first_welcome), (mut second, second_welcome)) =
        two_on_a_with_s1(addr, "", "").await;
    send_select(&mut first, 1, "page-0", &["s1"]).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    send_select(&mut second, 1, "page-0", &["s1"]).await;
    let lists = frames_of(&mut second, "peers").await;
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!(["s1"])
    );
    assert_eq!(
        held_in(&lists, &second_welcome["participant"]),
        serde_json::json!([])
    );
    let lists = frames_of(&mut first, "peers").await;
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!(["s1"])
    );
}

/// A selected element is held by its selector › The server refuses a change of a held element
#[tokio::test]
async fn a_selected_element_is_held_by_its_selector_the_server_refuses_a_change_of_a_held_element()
{
    let addr = start(config()).await;
    let ((mut first, _), (mut second, _)) = two_on_a_with_s1(addr, "", "").await;
    send_select(&mut first, 1, "page-0", &["s1"]).await;
    frames_of(&mut second, "peers").await;
    send_patch(&mut second, vec![put("s1", 200.0)]).await;
    let board = refused_with(&mut second, "held").await;
    assert_eq!(board.shapes, vec![post_it("s1", 0.0)]);
    assert_eq!(frames_of(&mut first, "patch").await, Vec::<Value>::new());
    assert_eq!(frames_of(&mut second, "patch").await, Vec::<Value>::new());
}

/// Pointer positions are throttled and never stored › Presence is never stored
#[tokio::test]
async fn pointer_positions_are_throttled_and_never_stored_presence_is_never_stored() {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let text = common::auth::signed_in_text(&fake, &["a@example.test"], "snapshot_seconds = 1");
    let config = Config::parse(&text).expect("a configuration");
    let mut server = common::process::Process::start(&text);
    let owner = Owner::sign_in(server.addr, &fake, &config, "a@example.test").await;
    let (mut socket, _) = owner.join("a").await;
    for (i, id) in ["s1", "s2", "s3"].iter().enumerate() {
        apply(&mut socket, vec![put(id, i as f64 * 200.0)]).await;
    }
    let token = owner.token("a", "guest", &["page-0"]).await;
    let mut guest = join_as(
        server.addr,
        "a",
        &format!("link={token}&name=Zebulon%20Quartz"),
        None,
        None,
    )
    .await;
    let welcome = next_of(&mut guest, "welcome").await;
    assert_eq!(welcome["seq"], 3, "{welcome}");
    let before = document_of(&welcome);
    tokio::time::sleep(Duration::from_millis(1500)).await;
    let snapshots = server.events("snapshot").len();
    for n in 1..=20u64 {
        send_cursor(&mut guest, Some("page-0"), 4242.5, 4242.5).await;
        let ids: &[&str] = if n % 2 == 0 { &["s1"] } else { &[] };
        send_select(&mut guest, n, "page-0", ids).await;
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    tokio::time::sleep(Duration::from_millis(1500)).await;
    let (_second, second_welcome) = owner.join("a").await;
    assert_eq!(second_welcome["seq"], 3, "{second_welcome}");
    assert_eq!(document_of(&second_welcome), before);
    assert_eq!(
        server.events("snapshot").len(),
        snapshots,
        "a snapshot after presence"
    );
    drop(guest);
    server.stop();
    for (path, bytes) in common::auth::data_files(&config) {
        assert!(
            !common::auth::holds(&bytes, "Zebulon Quartz"),
            "{path} holds the name"
        );
    }
    for line in server.lines() {
        assert!(
            !line.contains("Zebulon") && !line.contains("4242"),
            "a log line holds a name or a position: {line}"
        );
    }
}

/// The entry of `participant` in the last of the `peers` messages `lists`.
fn entry_in(lists: &[Value], participant: &Value) -> Value {
    lists
        .last()
        .and_then(|list| list["peers"].as_array())
        .and_then(|peers| peers.iter().find(|p| &p["participant"] == participant))
        .cloned()
        .unwrap_or_else(|| panic!("an entry of {participant} in {lists:?}"))
}

/// A selected element is held by its selector › A reader holds nothing
#[tokio::test]
async fn a_selected_element_is_held_by_its_selector_a_reader_holds_nothing() {
    let addr = start(config()).await;
    let ((mut owner, _), (mut reader, reader_welcome)) =
        two_on_a_with_s1(addr, "", "role=reader").await;
    send_select(&mut reader, 1, "page-0", &["s1"]).await;
    let lists = frames_of(&mut owner, "peers").await;
    assert_eq!(
        held_in(&lists, &reader_welcome["participant"]),
        serde_json::json!([])
    );
    send_patch(&mut owner, vec![put("s1", 200.0)]).await;
    assert!(next_of(&mut owner, "patch").await["seq"].is_u64());
    frames_of(&mut reader, "peers").await;
}

/// The server checks every presence message › A guest cannot hold an element of a page it cannot
/// see
#[tokio::test]
async fn the_server_checks_every_presence_message_a_guest_cannot_hold_an_element_of_a_page_it_cannot_see()
 {
    let (_fake, (mut owner, _), (mut guest, guest_welcome)) =
        owner_and_guest_of_p1(|_| {}, Vec::new(), vec![post_it("s2", 0.0)]).await;
    frames_of(&mut owner, "peers").await;
    send_select(&mut guest, 1, "p2", &["s2"]).await;
    let lists = frames_of(&mut owner, "peers").await;
    assert_eq!(
        held_in(&lists, &guest_welcome["participant"]),
        serde_json::json!([])
    );
    send_patch(
        &mut owner,
        vec![put_on(
            &board_model::PageId::new("p2"),
            post_it("s2", 200.0),
        )],
    )
    .await;
    let message = next_of(&mut owner, "patch").await;
    assert!(message["seq"].is_u64(), "{message}");
}

/// The server checks every presence message › A guest sees no hold on a page it cannot see
#[tokio::test]
async fn the_server_checks_every_presence_message_a_guest_sees_no_hold_on_a_page_it_cannot_see() {
    let (_fake, (mut owner, owner_welcome), (mut guest, _)) =
        owner_and_guest_of_p1(|_| {}, Vec::new(), vec![post_it("s2", 0.0)]).await;
    frames_of(&mut guest, "peers").await;
    send_select(&mut owner, 1, "p2", &["s2"]).await;
    let lists = frames_of(&mut guest, "peers").await;
    let entry = entry_in(&lists, &owner_welcome["participant"]);
    assert_eq!(entry["held"], serde_json::json!([]), "{entry}");
    assert!(entry.get("page").is_none(), "{entry}");
}

/// The server checks every presence message › A participant cannot speak for another
#[tokio::test]
async fn the_server_checks_every_presence_message_a_participant_cannot_speak_for_another() {
    let addr = start(config()).await;
    let (mut first, first_welcome) = welcomed(addr, "a", "").await;
    let (mut second, second_welcome) = welcomed(addr, "a", "").await;
    frames_of(&mut first, "peers").await;
    frames_of(&mut second, "peers").await;
    send(
        &mut first,
        serde_json::json!({
            "t": "cursor", "from": second_welcome["participant"], "color": 7,
            "role": "owner", "name": "Mallory", "page": "page-0", "x": 1.0, "y": 2.0
        }),
    )
    .await;
    let messages = frames_of_any(&mut second).await;
    let positions: Vec<&Value> = messages.iter().filter(|m| m["t"] == "cursor").collect();
    assert_eq!(positions.len(), 1, "{messages:?}");
    assert_eq!(positions[0]["from"], first_welcome["participant"]);
    assert!(positions[0].get("name").is_none(), "{}", positions[0]);
    let lists: Vec<Value> = messages
        .iter()
        .filter(|m| m["t"] == "peers")
        .cloned()
        .collect();
    let first_entry = entry_in(&lists, &first_welcome["participant"]);
    let second_entry = entry_in(&lists, &second_welcome["participant"]);
    assert_eq!(
        first_entry["color"], first_welcome["color"],
        "{first_entry}"
    );
    assert_eq!(
        second_entry["color"], second_welcome["color"],
        "{second_entry}"
    );
    assert!(first_entry.get("name").is_none(), "{first_entry}");
}

/// The server checks every presence message › Presence floods are dropped
#[tokio::test]
async fn the_server_checks_every_presence_message_presence_floods_are_dropped() {
    let addr = start(Config {
        max_messages_per_second: 5,
        cursor_interval_ms: 1000,
        ..config()
    })
    .await;
    let mut first = joined_with(addr, "a", "").await;
    let mut second = joined_with(addr, "a", "").await;
    for i in 0..100 {
        send_cursor(&mut first, Some("page-0"), f64::from(i), 0.0).await;
    }
    let started = std::time::Instant::now();
    assert_eq!(frames_of(&mut second, "cursor").await.len(), 1);
    assert_eq!(frames_of(&mut first, "error").await, Vec::<Value>::new());
    tokio::time::sleep(Duration::from_secs(1).saturating_sub(started.elapsed())).await;
    send_patch(&mut first, vec![put("s1", 0.0)]).await;
    let message = next_of(&mut first, "patch").await;
    assert!(message["seq"].is_u64(), "{message}");
}

/// A selected element is held by its selector › A held element is released after the timeout
#[tokio::test]
async fn a_selected_element_is_held_by_its_selector_a_held_element_is_released_after_the_timeout() {
    let addr = start(Config {
        selection_hold_seconds: 1,
        ..config()
    })
    .await;
    let ((mut first, first_welcome), (mut second, _)) = two_on_a_with_s1(addr, "", "").await;
    send_select(&mut first, 1, "page-0", &["s1"]).await;
    let lists = frames_of(&mut second, "peers").await;
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!(["s1"])
    );
    tokio::time::sleep(Duration::from_secs(2)).await;
    let lists = frames_of(&mut second, "peers").await;
    assert!(!lists.is_empty(), "no list sent on the timeout");
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!([]),
        "{lists:?}"
    );
    send_patch(&mut second, vec![put("s1", 200.0)]).await;
    let message = recv(&mut second).await;
    assert_eq!(message["t"], "patch", "{message}");
    frames_of(&mut first, "peers").await;
}

/// The server checks every presence message › A selection of more ids than a document holds is
/// dropped (design D4: `ids` at most `max_shapes_per_document` entries)
#[tokio::test]
async fn the_server_checks_every_presence_message_a_selection_of_more_ids_than_a_document_holds_is_dropped()
 {
    let addr = start(Config {
        max_shapes_per_document: 2,
        ..config()
    })
    .await;
    let ((mut first, first_welcome), (mut second, _)) = two_on_a_with_s1(addr, "", "").await;
    send_select(&mut first, 1, "page-0", &["s1", "x", "y"]).await;
    let lists = frames_of(&mut second, "peers").await;
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!([]),
        "{lists:?}"
    );
    send_patch(&mut second, vec![put("s1", 200.0)]).await;
    let message = recv(&mut second).await;
    assert_eq!(message["t"], "patch", "{message}");
    frames_of(&mut first, "peers").await;
}

/// The server checks every presence message › A selection that changes nothing sends no list
/// (design D4: `peers` goes to everyone on a change of holds only)
#[tokio::test]
async fn the_server_checks_every_presence_message_a_selection_that_changes_nothing_sends_no_list() {
    let addr = start(config()).await;
    let ((mut first, first_welcome), (mut second, _)) = two_on_a_with_s1(addr, "", "").await;
    send_select(&mut first, 1, "page-0", &["s1"]).await;
    let lists = frames_of(&mut second, "peers").await;
    assert_eq!(
        held_in(&lists, &first_welcome["participant"]),
        serde_json::json!(["s1"])
    );
    send_select(&mut first, 2, "page-0", &["s1"]).await;
    assert_eq!(frames_of(&mut second, "peers").await, Vec::<Value>::new());
    frames_of(&mut first, "peers").await;
}

/// A selected element is held by its selector › A guest's holds on a page its link no longer
/// shares are released (design D4)
#[tokio::test]
async fn a_selected_element_is_held_by_its_selector_a_guests_holds_on_a_page_its_link_no_longer_shares_are_released()
 {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = config_signed_in(&fake, &["a@example.test"]);
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, "a@example.test").await;
    let (mut socket, _) = owner.join("a").await;
    with_pages(
        &mut socket,
        vec![
            named_page("p1", "One", vec![post_it("s1", 0.0)]),
            named_page("p2", "Two", Vec::new()),
        ],
    )
    .await;
    let token = owner.token("a", "guest", &["p1"]).await;
    let mut guest = join_as(addr, "a", &format!("link={token}&name=Bob"), None, None).await;
    let guest_welcome = next_of(&mut guest, "welcome").await;
    frames_of(&mut socket, "peers").await;
    send_select(&mut guest, 1, "p1", &["s1"]).await;
    let lists = frames_of(&mut socket, "peers").await;
    assert_eq!(
        held_in(&lists, &guest_welcome["participant"]),
        serde_json::json!(["s1"])
    );
    let answer = owner.set_link("a", "guest", &["p2"]).await;
    assert_eq!(answer.status, 200, "{:?}", answer.body);
    let lists = frames_of(&mut socket, "peers").await;
    assert_eq!(
        held_in(&lists, &guest_welcome["participant"]),
        serde_json::json!([]),
        "{lists:?}"
    );
    send_patch(
        &mut socket,
        vec![put_on(
            &board_model::PageId::new("p1"),
            post_it("s1", 200.0),
        )],
    )
    .await;
    let message = recv(&mut socket).await;
    assert_eq!(message["t"], "patch", "{message}");
    frames_of(&mut guest, "peers").await;
}

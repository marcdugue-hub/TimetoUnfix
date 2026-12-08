//! The facilitation of an online board (change `facilitation`, spec `facilitation`): the
//! facilitator an owner turns on, the pages it leads to, shared with the participants present, and
//! the presentation every participant follows. Each test names its requirement and scenario in its
//! doc line.

mod common;

use board_model::{PatchOp, ShapeId};
use board_oidc_fake::FakeProvider;
use board_server::Config;
use common::auth::{config_signed_in, join_as};
use common::links::*;
use common::*;
use futures_util::StreamExt;
use serde_json::Value;
use tokio_tungstenite::tungstenite::Message;

const A: &str = "a@example.test";
const B: &str = "b@example.test";

/// A signed-in server and its first owner on board "a" of the pages "p1" (the frame "f1" and the
/// Post-it "s1") and "p2" (the frame "f2" and the Post-it "s2"), whose slides are "f1" then "f2".
struct Workshop {
    fake: FakeProvider,
    config: Config,
    owner: Owner,
    socket: Socket,
    welcome: Value,
}

/// The workshop of a server whose configuration `adjust` gives.
async fn workshop(adjust: impl FnOnce(&mut Config)) -> Workshop {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let mut config = config_signed_in(&fake, &[A, B]);
    adjust(&mut config);
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, A).await;
    let (mut socket, welcome) = owner.join("a").await;
    assert_eq!(welcome["role"], "owner", "{welcome}");
    with_pages(
        &mut socket,
        vec![
            named_page("p1", "One", vec![frame_at("f1", 0.0), post_it("s1", 10.0)]),
            named_page("p2", "Two", vec![frame_at("f2", 0.0), post_it("s2", 10.0)]),
        ],
    )
    .await;
    apply(
        &mut socket,
        vec![PatchOp::Slides {
            ids: vec![ShapeId::new("f1"), ShapeId::new("f2")],
        }],
    )
    .await;
    Workshop {
        fake,
        config,
        owner,
        socket,
        welcome,
    }
}

impl Workshop {
    /// A guest named `name` of the guest link, set now to share `pages`: its socket and welcome.
    async fn guest(&self, name: &str, pages: &[&str]) -> (Socket, Value) {
        let token = self.owner.token("a", "guest", pages).await;
        let mut socket = join_as(
            self.owner.addr,
            "a",
            &format!("link={token}&name={name}"),
            None,
            None,
        )
        .await;
        let welcome = next_of(&mut socket, "welcome").await;
        (socket, welcome)
    }

    /// A reader of the reader link, set now to share `pages`: its socket and welcome.
    async fn reader(&self, pages: &[&str]) -> (Socket, Value) {
        let token = self.owner.token("a", "reader", pages).await;
        let mut socket = join_as(self.owner.addr, "a", &format!("link={token}"), None, None).await;
        let welcome = next_of(&mut socket, "welcome").await;
        (socket, welcome)
    }

    /// The second owner, made a co-owner of "a" and joined: its socket and welcome.
    async fn second_owner(&self) -> (Socket, Value) {
        assert_eq!(self.owner.add_owner("a", B).await.status, 200);
        let second = Owner::sign_in(self.owner.addr, &self.fake, &self.config, B).await;
        second.join("a").await
    }

    /// The pages the stored link `kind` of "a" shares.
    async fn stored_pages(&self, kind: &str) -> Vec<String> {
        let links = self.owner.read_links("a").await.json();
        links[kind]["pages"]
            .as_array()
            .unwrap_or_else(|| panic!("a {kind} link: {links}"))
            .iter()
            .map(|p| p.as_str().expect("a page id").to_owned())
            .collect()
    }
}

/// The participant ids a `peers` message marks as the facilitator.
fn leaders_in(peers: &Value) -> Vec<Value> {
    peers["peers"]
        .as_array()
        .expect("a list of participants")
        .iter()
        .filter(|entry| entry["lead"] == true)
        .map(|entry| entry["participant"].clone())
        .collect()
}

/// The first `peers` message that marks a facilitator, within the wait of a message that must
/// come; `None` when none comes.
async fn marked(socket: &mut Socket) -> Option<Value> {
    let deadline = tokio::time::Instant::now() + WAIT;
    loop {
        let left = deadline.saturating_duration_since(tokio::time::Instant::now());
        let Ok(Some(Ok(Message::Text(text)))) = tokio::time::timeout(left, socket.next()).await
        else {
            return None;
        };
        let message: Value = serde_json::from_str(&text).expect("a JSON message");
        if message["t"] == "peers" && !leaders_in(&message).is_empty() {
            return Some(message);
        }
    }
}

/// Sends `lead` on or off.
async fn send_lead(socket: &mut Socket, on: bool) {
    send(socket, serde_json::json!({ "t": "lead", "on": on })).await;
}

/// An owner leads the workshop › The server names the facilitator in the list of participants
#[tokio::test]
async fn an_owner_leads_the_workshop_the_server_names_the_facilitator_in_the_list_of_participants()
{
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    frames_of(&mut guest, "peers").await;
    send_lead(&mut w.socket, true).await;
    let peers = marked(&mut guest)
        .await
        .expect("a list of participants that marks the facilitator");
    assert_eq!(leaders_in(&peers), vec![w.welcome["participant"].clone()]);
}

/// The server checks every facilitation message › A guest cannot lead
#[tokio::test]
async fn the_server_checks_every_facilitation_message_a_guest_cannot_lead() {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    frames_of(&mut w.socket, "peers").await;
    send_lead(&mut guest, true).await;
    let lists = frames_of(&mut w.socket, "peers").await;
    let leaders: Vec<Value> = lists.iter().flat_map(leaders_in).collect();
    assert_eq!(leaders, Vec::<Value>::new(), "{lists:?}");
}

/// Sends `goto` to `page`.
async fn send_goto(socket: &mut Socket, page: &str) {
    send(socket, serde_json::json!({ "t": "goto", "page": page })).await;
}

/// The places, in `frames`, of the first welcome whose document holds `page` and of the first
/// message `goto` to `page`.
fn welcome_then_goto(frames: &[Value], page: &str) -> (Option<usize>, Option<usize>) {
    let welcome = frames
        .iter()
        .position(|m| m["t"] == "welcome" && page_ids(&document_of(m)).iter().any(|p| p == page));
    let goto = frames
        .iter()
        .position(|m| m["t"] == "goto" && m["page"] == page);
    (welcome, goto)
}

/// Asserts that `frames` hold a welcome holding `page`, then a message `goto` to `page`.
fn assert_welcomed_then_led(frames: &[Value], page: &str) {
    match welcome_then_goto(frames, page) {
        (Some(welcome), Some(goto)) => assert!(welcome < goto, "{frames:?}"),
        found => panic!("a welcome holding {page} then a goto {page}, found {found:?}: {frames:?}"),
    }
}

/// The facilitator's page becomes shared with the participants present › The server adds the page
/// to the links of the connected participants only
#[tokio::test]
async fn the_facilitators_page_becomes_shared_with_the_participants_present_the_server_adds_the_page_to_the_links_of_the_connected_participants_only()
 {
    let mut w = workshop(|_| {}).await;
    w.owner.token("a", "reader", &["p1"]).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_lead(&mut w.socket, true).await;
    send_goto(&mut w.socket, "p2").await;
    let frames = frames_of_any(&mut guest).await;
    assert_welcomed_then_led(&frames, "p2");
    assert_eq!(w.stored_pages("guest").await, vec!["p1", "p2"]);
    assert_eq!(w.stored_pages("reader").await, vec!["p1"]);
}

/// The facilitator's page becomes shared with the participants present › The reader link gains
/// the page when a reader is connected
#[tokio::test]
async fn the_facilitators_page_becomes_shared_with_the_participants_present_the_reader_link_gains_the_page_when_a_reader_is_connected()
 {
    let mut w = workshop(|_| {}).await;
    let (mut reader, _) = w.reader(&["p1"]).await;
    send_lead(&mut w.socket, true).await;
    send_goto(&mut w.socket, "p2").await;
    let frames = frames_of_any(&mut reader).await;
    assert_welcomed_then_led(&frames, "p2");
    assert_eq!(w.stored_pages("reader").await, vec!["p1", "p2"]);
}

/// The facilitator's page becomes shared with the participants present › Following never
/// unshares a page
#[tokio::test]
async fn the_facilitators_page_becomes_shared_with_the_participants_present_following_never_unshares_a_page()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1", "p2"]).await;
    send_lead(&mut w.socket, true).await;
    send_goto(&mut w.socket, "p1").await;
    send_goto(&mut w.socket, "p2").await;
    let led: Vec<Value> = frames_of(&mut guest, "goto")
        .await
        .iter()
        .map(|m| m["page"].clone())
        .collect();
    assert_eq!(led, vec![Value::from("p1"), Value::from("p2")]);
    assert_eq!(w.stored_pages("guest").await, vec!["p1", "p2"]);
}

/// Asserts that `socket` is still connected: a patch it sends comes back numbered.
async fn still_connected(socket: &mut Socket, id: &str) {
    send_patch(socket, vec![put(id, 0.0)]).await;
    let message = next_of(socket, "patch").await;
    assert!(message["seq"].is_u64(), "{message}");
}

/// The server checks every facilitation message › A goto of a participant who does not lead is
/// dropped
#[tokio::test]
async fn the_server_checks_every_facilitation_message_a_goto_of_a_participant_who_does_not_lead_is_dropped()
 {
    let mut w = workshop(|_| {}).await;
    let (_second, _) = w.second_owner().await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_goto(&mut w.socket, "p2").await;
    assert_eq!(frames_of(&mut guest, "goto").await, Vec::<Value>::new());
    assert_eq!(w.stored_pages("guest").await, vec!["p1"]);
}

/// The server checks every facilitation message › A goto to an unknown page is dropped
#[tokio::test]
async fn the_server_checks_every_facilitation_message_a_goto_to_an_unknown_page_is_dropped() {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_lead(&mut w.socket, true).await;
    send_goto(&mut w.socket, "nowhere").await;
    assert_eq!(frames_of(&mut guest, "goto").await, Vec::<Value>::new());
    assert_eq!(frames_of(&mut w.socket, "error").await, Vec::<Value>::new());
    still_connected(&mut w.socket, "s9").await;
}

/// The server checks every facilitation message › Facilitation messages take a token of the rate
#[tokio::test]
async fn the_server_checks_every_facilitation_message_facilitation_messages_take_a_token_of_the_rate()
 {
    let mut w = workshop(|config| config.max_messages_per_second = 5).await;
    let (mut guest, _) = w.guest("Bob", &["p1", "p2"]).await;
    tokio::time::sleep(std::time::Duration::from_secs(1)).await;
    send_lead(&mut w.socket, true).await;
    for i in 0..20 {
        send_goto(&mut w.socket, if i % 2 == 0 { "p1" } else { "p2" }).await;
    }
    let started = std::time::Instant::now();
    let led = frames_of(&mut guest, "goto").await;
    assert!(led.len() <= 5, "{led:?}");
    assert_eq!(frames_of(&mut w.socket, "error").await, Vec::<Value>::new());
    tokio::time::sleep(std::time::Duration::from_secs(1).saturating_sub(started.elapsed())).await;
    still_connected(&mut w.socket, "s9").await;
}

/// Sends `present` of `frame`, or its end when `None`.
async fn send_present(socket: &mut Socket, frame: Option<&str>) {
    send(
        socket,
        serde_json::json!({ "t": "present", "frame": frame }),
    )
    .await;
}

/// True when the welcome `message` holds the page `page`.
fn welcome_holds(message: &Value, page: &str) -> bool {
    message["t"] == "welcome" && page_ids(&document_of(message)).iter().any(|p| p == page)
}

/// The slides of a presentation do not share their pages › The server lends the slide page for
/// the presentation only
#[tokio::test]
async fn the_slides_of_a_presentation_do_not_share_their_pages_the_server_lends_the_slide_page_for_the_presentation_only()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_present(&mut w.socket, Some("f2")).await;
    let started = frames_of_any(&mut guest).await;
    let welcome = started
        .iter()
        .position(|m| welcome_holds(m, "p2") && m["slide"]["frame"] == "f2")
        .unwrap_or_else(|| panic!("a welcome holding p2 and the slide f2: {started:?}"));
    assert_eq!(started[welcome]["slide"]["n"], 2, "{started:?}");
    assert_eq!(started[welcome]["slide"]["total"], 2, "{started:?}");
    let slide = started
        .iter()
        .position(|m| m["t"] == "slide" && m["frame"] == "f2")
        .unwrap_or_else(|| panic!("a message slide f2: {started:?}"));
    assert!(welcome < slide, "{started:?}");
    assert_eq!(started[slide]["n"], 2);
    assert_eq!(started[slide]["total"], 2);
    send_present(&mut w.socket, None).await;
    let ended = frames_of_any(&mut guest).await;
    assert!(
        ended
            .iter()
            .any(|m| m["t"] == "slide" && m["frame"].is_null()),
        "a message slide null: {ended:?}"
    );
    let last = ended
        .iter()
        .rev()
        .find(|m| m["t"] == "welcome")
        .unwrap_or_else(|| panic!("a welcome: {ended:?}"));
    assert!(!welcome_holds(last, "p2"), "{last}");
    assert!(last.get("slide").is_none(), "{last}");
    assert_eq!(w.stored_pages("guest").await, vec!["p1"]);
}

/// The slides of a presentation do not share their pages › A guest cannot write on a lent slide
/// page
#[tokio::test]
async fn the_slides_of_a_presentation_do_not_share_their_pages_a_guest_cannot_write_on_a_lent_slide_page()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_present(&mut w.socket, Some("f2")).await;
    let started = frames_of_any(&mut guest).await;
    assert!(
        started.iter().any(|m| welcome_holds(m, "p2")),
        "{started:?}"
    );
    frames_of_any(&mut w.socket).await;
    send_patch(
        &mut guest,
        vec![put_on(&board_model::PageId::new("p2"), post_it("s2", 50.0))],
    )
    .await;
    let error = next_of(&mut guest, "error").await;
    assert_eq!(error["code"], "forbidden", "{error}");
    assert_eq!(frames_of(&mut w.socket, "patch").await, Vec::<Value>::new());
}

/// The slides of a presentation do not share their pages › A goto during a presentation shares
/// nothing
#[tokio::test]
async fn the_slides_of_a_presentation_do_not_share_their_pages_a_goto_during_a_presentation_shares_nothing()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_lead(&mut w.socket, true).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut guest).await;
    send_goto(&mut w.socket, "p2").await;
    assert_eq!(frames_of(&mut guest, "goto").await, Vec::<Value>::new());
    assert_eq!(w.stored_pages("guest").await, vec!["p1"]);
}

/// The presentation of an owner is followed by every participant › A second owner cannot start
/// another presentation
#[tokio::test]
async fn the_presentation_of_an_owner_is_followed_by_every_participant_a_second_owner_cannot_start_another_presentation()
 {
    let mut w = workshop(|_| {}).await;
    let (mut second, _) = w.second_owner().await;
    let (mut guest, _) = w.guest("Bob", &["p1", "p2"]).await;
    send_present(&mut w.socket, Some("f1")).await;
    assert_eq!(next_of(&mut guest, "slide").await["frame"], "f1");
    frames_of_any(&mut second).await;
    send_present(&mut second, Some("f2")).await;
    for socket in [&mut w.socket, &mut guest] {
        let slides = frames_of(socket, "slide").await;
        assert_eq!(slides, Vec::<Value>::new());
    }
    let (_, joiner) = w.reader(&["p1"]).await;
    assert_eq!(joiner["slide"]["frame"], "f1", "{joiner}");
}

/// The server checks every facilitation message › A guest cannot present
#[tokio::test]
async fn the_server_checks_every_facilitation_message_a_guest_cannot_present() {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    frames_of_any(&mut w.socket).await;
    send_present(&mut guest, Some("f1")).await;
    assert_eq!(frames_of(&mut w.socket, "slide").await, Vec::<Value>::new());
}

/// The server checks every facilitation message › A present of an unknown frame is dropped
#[tokio::test]
async fn the_server_checks_every_facilitation_message_a_present_of_an_unknown_frame_is_dropped() {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    send_present(&mut w.socket, Some("nowhere")).await;
    assert_eq!(frames_of(&mut guest, "slide").await, Vec::<Value>::new());
}

/// The presentation of an owner is followed by every participant › A participant who joins
/// during the presentation follows it
#[tokio::test]
async fn the_presentation_of_an_owner_is_followed_by_every_participant_a_participant_who_joins_during_the_presentation_follows_it()
 {
    let mut w = workshop(|_| {}).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut w.socket).await;
    let (_dan, welcome) = w.guest("Dan", &["p1"]).await;
    assert!(welcome_holds(&welcome, "p2"), "{welcome}");
    assert_eq!(
        welcome["slide"],
        serde_json::json!({ "frame": "f2", "n": 2, "total": 2 })
    );
}

/// The server checks every facilitation message › An end of presentation when none runs is
/// dropped (a guard of the check of `facilitation::present` added in Part A)
#[tokio::test]
async fn the_server_checks_every_facilitation_message_an_end_of_presentation_when_none_runs_is_dropped()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, _) = w.guest("Bob", &["p1"]).await;
    frames_of_any(&mut w.socket).await;
    send_present(&mut w.socket, None).await;
    assert_eq!(frames_of(&mut guest, "slide").await, Vec::<Value>::new());
    assert_eq!(frames_of(&mut guest, "welcome").await, Vec::<Value>::new());
}

/// Asserts that a patch of the owner that moves the frame "f2" of "p2" is applied.
async fn owner_moves_f2(w: &mut Workshop) {
    send_patch(
        &mut w.socket,
        vec![put_on(
            &board_model::PageId::new("p2"),
            frame_at("f2", 50.0),
        )],
    )
    .await;
    let message = next_of_either(&mut w.socket, &["patch", "error"]).await;
    assert_eq!(message["t"], "patch", "{message}");
}

/// The next message of `socket` whose type is one of `types`.
async fn next_of_either(socket: &mut Socket, types: &[&str]) -> Value {
    loop {
        let message = recv_any(socket).await;
        if types.iter().any(|t| message["t"] == *t) {
            return message;
        }
    }
}

/// The slides of a presentation do not share their pages › The end of a presentation releases a
/// follower's hold on the lent page
#[tokio::test]
async fn the_slides_of_a_presentation_do_not_share_their_pages_the_end_of_a_presentation_releases_a_followers_hold_on_the_lent_page()
 {
    let mut w = workshop(|_| {}).await;
    let (mut guest, guest_welcome) = w.guest("Bob", &["p1"]).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut guest).await;
    send_cursor(&mut guest, Some("p2"), 10.0, 10.0).await;
    send_select(&mut guest, 1, "p2", &["f2"]).await;
    frames_of_any(&mut w.socket).await;
    send_present(&mut w.socket, None).await;
    let lists = frames_of(&mut w.socket, "peers").await;
    let entry = lists
        .last()
        .and_then(|list| list["peers"].as_array())
        .and_then(|peers| {
            peers
                .iter()
                .find(|p| p["participant"] == guest_welcome["participant"])
        })
        .unwrap_or_else(|| panic!("a list of participants after the end: {lists:?}"))
        .clone();
    assert_eq!(entry["held"], serde_json::json!([]), "{entry}");
    assert!(entry.get("page").is_none(), "{entry}");
    owner_moves_f2(&mut w).await;
}

/// The slides of a presentation do not share their pages › A lent slide page grants no hold
#[tokio::test]
async fn the_slides_of_a_presentation_do_not_share_their_pages_a_lent_slide_page_grants_no_hold() {
    let mut w = workshop(|_| {}).await;
    let (mut guest, guest_welcome) = w.guest("Bob", &["p1"]).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut guest).await;
    frames_of_any(&mut w.socket).await;
    send_select(&mut guest, 1, "p2", &["f2"]).await;
    let lists = frames_of(&mut w.socket, "peers").await;
    assert_eq!(
        held_in(&lists, &guest_welcome["participant"]),
        serde_json::json!([]),
        "{lists:?}"
    );
    owner_moves_f2(&mut w).await;
}

/// A signed-in server and its first owner on board "a" of the pages "p1" (named "One", the frame
/// "f1") and "p2" (named `name`, holding `shapes`), whose slides are `slides` (change
/// `slide-page-masking`).
async fn lent_board(name: &str, shapes: Vec<board_model::Shape>, slides: &[&str]) -> Workshop {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = config_signed_in(&fake, &[A, B]);
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, A).await;
    let (mut socket, welcome) = owner.join("a").await;
    with_pages(
        &mut socket,
        vec![
            named_page("p1", "One", vec![frame_at("f1", 0.0)]),
            named_page("p2", name, shapes),
        ],
    )
    .await;
    apply(
        &mut socket,
        vec![PatchOp::Slides {
            ids: slides.iter().map(|s| ShapeId::new(s)).collect(),
        }],
    )
    .await;
    Workshop {
        fake,
        config,
        owner,
        socket,
        welcome,
    }
}

/// A shape of `kind` `id` at `x`, `y` of `w` by `h`.
fn shape_at(id: &str, kind: &str, x: f64, y: f64, w: f64, h: f64) -> board_model::Shape {
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": kind, "x": x, "y": y, "w": w, "h": h
    }))
    .expect("a shape")
}

/// A Post-it `id` at `x`, `y`, of 100 by 100.
fn note_at(id: &str, x: f64, y: f64) -> board_model::Shape {
    shape_at(id, "postIt", x, y, 100.0, 100.0)
}

/// The frame "f2" at (0, 0) of 320 by 180.
fn f2() -> board_model::Shape {
    frame_at("f2", 0.0)
}

/// Every raw text frame that arrives on `socket` until it stays silent for a while.
async fn raw_frames(socket: &mut Socket) -> Vec<String> {
    let mut found = Vec::new();
    while let Ok(Some(Ok(message))) = tokio::time::timeout(SILENCE, socket.next()).await {
        if let Message::Text(text) = message {
            found.push(text.to_string());
        }
    }
    found
}

/// The parsed messages of the raw frames `raw`.
fn parsed(raw: &[String]) -> Vec<Value> {
    raw.iter()
        .map(|text| serde_json::from_str(text).expect("a JSON message"))
        .collect()
}

/// Asserts that no frame of `raw` holds any of `hidden`.
fn holds_none(raw: &[String], hidden: &[&str]) {
    for text in raw {
        for h in hidden {
            assert!(!text.contains(h), "a frame holds {h}: {text}");
        }
    }
}

/// The page "p2" of the last welcome of `messages` that holds it.
fn lent_page(messages: &[Value]) -> board_model::Page {
    let welcome = messages
        .iter()
        .rev()
        .find(|m| welcome_holds(m, "p2"))
        .unwrap_or_else(|| panic!("a welcome holding p2: {messages:?}"));
    document_of(welcome)
        .pages
        .into_iter()
        .find(|p| p.id.0 == "p2")
        .expect("the page p2")
}

/// The ids of the shapes of `page`.
fn shape_ids(page: &board_model::Page) -> Vec<String> {
    page.shapes.iter().map(|s| s.id.0.clone()).collect()
}

/// The guest Bob of the link sharing "p1" of `w`, then the owner presents "f2": every raw frame
/// the guest received, its first welcome included.
async fn present_f2_to_guest(w: &mut Workshop) -> (Socket, Vec<String>) {
    let (mut guest, welcome) = w.guest("Bob", &["p1"]).await;
    let mut raw = vec![welcome.to_string()];
    raw.extend(raw_frames(&mut guest).await);
    send_present(&mut w.socket, Some("f2")).await;
    raw.extend(raw_frames(&mut guest).await);
    (guest, raw)
}

/// A lent slide page holds only what the slide shows › The server sends the lent page without its
/// name
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_server_sends_the_lent_page_without_its_name()
 {
    let mut w = lent_board(
        "Secret plan",
        vec![f2(), note_at("in", 10.0, 10.0)],
        &["f1", "f2"],
    )
    .await;
    let (_guest, raw) = present_f2_to_guest(&mut w).await;
    let page = lent_page(&parsed(&raw));
    assert_eq!(page.name, "", "{page:?}");
    holds_none(&raw, &["Secret plan"]);
}

/// A lent slide page holds only what the slide shows › The server sends only the shapes that
/// reach the frame
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_server_sends_only_the_shapes_that_reach_the_frame()
 {
    let mut turned = note_at("turned", 330.0, 10.0);
    turned.angle = Some(90.0);
    let shapes = vec![
        f2(),
        note_at("in", 10.0, 10.0),
        note_at("across", 300.0, 10.0),
        note_at("out", 1000.0, 1000.0),
        note_at("edge", 320.0, 10.0),
        turned,
    ];
    let mut w = lent_board("Two", shapes, &["f1", "f2"]).await;
    let (_guest, raw) = present_f2_to_guest(&mut w).await;
    let page = lent_page(&parsed(&raw));
    assert_eq!(shape_ids(&page), ["f2", "in", "across", "turned"]);
    assert_eq!(page.shapes[2], note_at("across", 300.0, 10.0));
    holds_none(&raw, &["\"out\"", "\"edge\""]);
}

/// A connector `id` from the right side of `from` at (`x0`, `y0`) to the left side of `to` at
/// (`x1`, `y1`), its box the bounds of its two ends.
fn connector(id: &str, from: (&str, f64, f64), to: (&str, f64, f64)) -> board_model::Shape {
    let (x, y) = (from.1.min(to.1), from.2.min(to.2));
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": "connector", "x": x, "y": y,
        "w": (to.1 - from.1).abs(), "h": (to.2 - from.2).abs(),
        "connector": {
            "from": { "x": from.1, "y": from.2, "shape": from.0, "anchor": "right" },
            "to": { "x": to.1, "y": to.2, "shape": to.0, "anchor": "left" },
            "route": "straight",
            "points": []
        }
    }))
    .expect("a connector")
}

/// A lent slide page holds only what the slide shows › A connector to a hidden shape reaches the
/// follower with a free end
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_connector_to_a_hidden_shape_reaches_the_follower_with_a_free_end()
 {
    let shapes = vec![
        f2(),
        note_at("in", 10.0, 10.0),
        note_at("out", 1000.0, 1000.0),
        note_at("far", 1500.0, 1000.0),
        connector("c1", ("in", 110.0, 60.0), ("out", 1000.0, 1050.0)),
        connector("c2", ("out", 1100.0, 1050.0), ("far", 1500.0, 1050.0)),
    ];
    let mut w = lent_board("Two", shapes, &["f1", "f2"]).await;
    let (_guest, raw) = present_f2_to_guest(&mut w).await;
    let page = lent_page(&parsed(&raw));
    assert_eq!(shape_ids(&page), ["f2", "in", "c1"]);
    let c1 = page.shapes[2].connector.as_ref().expect("a connector");
    assert_eq!(c1.from.shape, Some(ShapeId::new("in")));
    assert_eq!(c1.from.anchor, Some(board_model::Anchor::Right));
    assert_eq!((c1.to.x, c1.to.y), (1000.0, 1050.0));
    assert_eq!(c1.to.shape, None, "{c1:?}");
    assert_eq!(c1.to.anchor, None, "{c1:?}");
    holds_none(&raw, &["\"out\"", "\"c2\""]);
}

/// A Post-it `id` at `x`, `y` in the group `group`.
fn grouped(id: &str, x: f64, y: f64, group: &str) -> board_model::Shape {
    let mut shape = note_at(id, x, y);
    shape.group = Some(board_model::GroupId::new(group));
    shape
}

/// The ids of the groups of `page`.
fn group_ids(page: &board_model::Page) -> Vec<String> {
    page.groups.iter().map(|g| g.id.0.clone()).collect()
}

/// A lent slide page holds only what the slide shows › A group is sent only with a sent member
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_group_is_sent_only_with_a_sent_member()
{
    let shapes = vec![
        f2(),
        grouped("in", 10.0, 10.0, "g1"),
        grouped("out", 1000.0, 1000.0, "g1"),
        grouped("o1", 1200.0, 1000.0, "g2"),
        grouped("o2", 1400.0, 1000.0, "g2"),
    ];
    let mut page = named_page("p2", "Two", shapes);
    page.groups = vec![
        board_model::Group {
            id: board_model::GroupId::new("g0"),
            parent: None,
        },
        board_model::Group {
            id: board_model::GroupId::new("g1"),
            parent: Some(board_model::GroupId::new("g0")),
        },
        board_model::Group {
            id: board_model::GroupId::new("g2"),
            parent: None,
        },
    ];
    let mut w = lent_board("Two", Vec::new(), &["f1"]).await;
    apply(
        &mut w.socket,
        vec![
            PatchOp::PageDelete {
                id: board_model::PageId::new("p2"),
            },
            PatchOp::PageCreate { page, index: 1 },
            PatchOp::Slides {
                ids: vec![ShapeId::new("f1"), ShapeId::new("f2")],
            },
        ],
    )
    .await;
    let (_guest, raw) = present_f2_to_guest(&mut w).await;
    let page = lent_page(&parsed(&raw));
    assert_eq!(shape_ids(&page), ["f2", "in"]);
    assert_eq!(group_ids(&page), ["g0", "g1"]);
    holds_none(&raw, &["\"g2\"", "\"o1\"", "\"o2\"", "\"out\""]);
}

/// An image `id` of the asset `asset` at `x`, `y`, of 100 by 100.
fn image_at(id: &str, asset: &str, x: f64, y: f64) -> board_model::Shape {
    serde_json::from_value(serde_json::json!({
        "id": id, "kind": "image", "x": x, "y": y, "w": 100.0, "h": 100.0, "asset": asset
    }))
    .expect("an image")
}

/// A lent slide page holds only what the slide shows › The image of a hidden shape is never named
/// to the follower (an online image is named by the `asset` of its shape; the welcome's list of
/// assets, which an imported board fills, is pinned by the inline test
/// `view_document_masks_the_lent_page_and_its_assets`)
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_image_of_a_hidden_shape_is_never_named_to_the_follower()
 {
    let shapes = vec![
        f2(),
        image_at("i-in", "a-in", 10.0, 10.0),
        image_at("i-out", "a-out", 1000.0, 1000.0),
    ];
    let mut w = lent_board("Two", shapes, &["f1", "f2"]).await;
    let (_guest, raw) = present_f2_to_guest(&mut w).await;
    let messages = parsed(&raw);
    let page = lent_page(&messages);
    assert_eq!(shape_ids(&page), ["f2", "i-in"]);
    assert_eq!(page.shapes[1].asset.as_deref(), Some("a-in"));
    holds_none(&raw, &["a-out"]);
}

/// A lent slide page holds only what the slide shows › A follower who joins during the
/// presentation receives the masked page
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_follower_who_joins_during_the_presentation_receives_the_masked_page()
 {
    let shapes = vec![f2(), note_at("out", 1000.0, 1000.0)];
    let mut w = lent_board("Secret plan", shapes, &["f1", "f2"]).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut w.socket).await;
    let (mut guest, welcome) = w.guest("Dan", &["p1"]).await;
    let mut raw = vec![welcome.to_string()];
    raw.extend(raw_frames(&mut guest).await);
    let page = lent_page(&[welcome]);
    assert_eq!(page.name, "");
    assert_eq!(shape_ids(&page), ["f2"]);
    holds_none(&raw, &["Secret plan", "\"out\""]);
}

/// A lent slide page holds only what the slide shows › A participant who shares the slide page
/// receives it whole
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_participant_who_shares_the_slide_page_receives_it_whole()
 {
    let shapes = vec![f2(), note_at("out", 1000.0, 1000.0)];
    let mut w = lent_board("Secret plan", shapes, &["f1", "f2"]).await;
    let (mut guest, _) = w.guest("Bob", &["p1", "p2"]).await;
    frames_of_any(&mut guest).await;
    send_present(&mut w.socket, Some("f2")).await;
    frames_of_any(&mut guest).await;
    frames_of_any(&mut w.socket).await;
    // A refusal resends the welcome: the page as the guest sees it now.
    send(
        &mut guest,
        serde_json::json!({ "t": "patch", "patch": "nonsense" }),
    )
    .await;
    let page = lent_page(&frames_of(&mut guest, "welcome").await);
    assert_eq!(page.name, "Secret plan");
    assert_eq!(shape_ids(&page), ["f2", "out"]);
    let p2 = board_model::PageId::new("p2");
    send_patch(
        &mut w.socket,
        vec![put_on(&p2, note_at("out", 1200.0, 1000.0))],
    )
    .await;
    let patch = next_of(&mut guest, "patch").await;
    assert_eq!(
        patch["patch"]["ops"],
        serde_json::json!([put_on(&p2, note_at("out", 1200.0, 1000.0))]),
        "{patch}"
    );
}

/// The board "a" of `shapes` on "p2", the owner presenting "f2" and a guest of the link sharing
/// "p1" connected, every frame read on both sides.
async fn presenting_f2(shapes: Vec<board_model::Shape>, slides: &[&str]) -> (Workshop, Socket) {
    let mut w = lent_board("Two", shapes, slides).await;
    let (guest, _) = present_f2_to_guest(&mut w).await;
    frames_of_any(&mut w.socket).await;
    (w, guest)
}

/// Sends the patch `ops` of the owner of `w`: its number, once echoed.
async fn owner_applies(w: &mut Workshop, ops: Vec<PatchOp>) -> u64 {
    send_patch(&mut w.socket, ops).await;
    let message = next_of_either(&mut w.socket, &["patch", "error"]).await;
    assert_eq!(message["t"], "patch", "{message}");
    message["seq"].as_u64().expect("a number")
}

/// The patch numbered `seq` among the raw frames `raw`: its raw text and its operations.
fn numbered_in(raw: &[String], seq: u64) -> (String, Vec<Value>) {
    let text = raw
        .iter()
        .find(|text| {
            let m: Value = serde_json::from_str(text).expect("JSON");
            m["t"] == "patch" && m["seq"] == seq
        })
        .unwrap_or_else(|| panic!("a patch numbered {seq}: {raw:?}"))
        .clone();
    let m: Value = serde_json::from_str(&text).expect("JSON");
    let ops = m["patch"]["ops"].as_array().expect("operations").clone();
    (text, ops)
}

fn p2() -> board_model::PageId {
    board_model::PageId::new("p2")
}

/// A lent slide page holds only what the slide shows › The edit of a hidden shape reaches no
/// follower
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_edit_of_a_hidden_shape_reaches_no_follower()
 {
    let (mut w, mut guest) =
        presenting_f2(vec![f2(), note_at("out", 1000.0, 1000.0)], &["f1", "f2"]).await;
    let mut moved = note_at("out", 1200.0, 1000.0);
    moved.text = Some("Hidden".to_owned());
    let seq = owner_applies(
        &mut w,
        vec![
            put_on(&p2(), moved),
            PatchOp::PageRename {
                id: p2(),
                name: "Secret plan".to_owned(),
            },
        ],
    )
    .await;
    let raw = raw_frames(&mut guest).await;
    let (text, _) = numbered_in(&raw, seq);
    for hidden in ["\"out\"", "Hidden", "Secret plan"] {
        assert!(!text.contains(hidden), "the patch holds {hidden}: {text}");
    }
    holds_none(&raw, &["\"out\"", "Hidden", "Secret plan"]);
}

/// The operations of `ops` of kind `op` naming the shape `id` (by `id` or by `shape.id`).
fn ops_of<'a>(ops: &'a [Value], op: &str, id: &str) -> Vec<&'a Value> {
    ops.iter()
        .filter(|o| o["op"] == op && (o["id"] == id || o["shape"]["id"] == id))
        .collect()
}

/// A lent slide page holds only what the slide shows › A shape moved out of the slide leaves the
/// follower's board
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_shape_moved_out_of_the_slide_leaves_the_followers_board()
 {
    let (mut w, mut guest) =
        presenting_f2(vec![f2(), note_at("in", 10.0, 10.0)], &["f1", "f2"]).await;
    let seq = owner_applies(&mut w, vec![put_on(&p2(), note_at("in", 1000.0, 1000.0))]).await;
    let raw = raw_frames(&mut guest).await;
    let (text, ops) = numbered_in(&raw, seq);
    assert_eq!(ops_of(&ops, "delete", "in").len(), 1, "{text}");
    assert_eq!(ops_of(&ops, "put", "in"), Vec::<&Value>::new(), "{text}");
    holds_none(&raw, &["1000.0"]);
}

/// A lent slide page holds only what the slide shows › A shape moved into the slide reaches the
/// follower
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_shape_moved_into_the_slide_reaches_the_follower()
 {
    let (mut w, mut guest) =
        presenting_f2(vec![f2(), note_at("out", 1000.0, 1000.0)], &["f1", "f2"]).await;
    let seq = owner_applies(&mut w, vec![put_on(&p2(), note_at("out", 20.0, 20.0))]).await;
    let raw = raw_frames(&mut guest).await;
    let (text, ops) = numbered_in(&raw, seq);
    let puts = ops_of(&ops, "put", "out");
    assert_eq!(puts.len(), 1, "{text}");
    assert_eq!(
        serde_json::from_value::<board_model::Shape>(puts[0]["shape"].clone()).expect("a shape"),
        note_at("out", 20.0, 20.0)
    );
}

/// A lent slide page holds only what the slide shows › Moving the presented frame cuts the page
/// again
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_moving_the_presented_frame_cuts_the_page_again()
 {
    let (mut w, mut guest) = presenting_f2(
        vec![
            f2(),
            note_at("in", 10.0, 10.0),
            note_at("out", 1000.0, 1000.0),
        ],
        &["f1", "f2"],
    )
    .await;
    let moved = shape_at("f2", "frame", 900.0, 900.0, 320.0, 180.0);
    let seq = owner_applies(&mut w, vec![put_on(&p2(), moved)]).await;
    let raw = raw_frames(&mut guest).await;
    let (text, ops) = numbered_in(&raw, seq);
    assert_eq!(ops_of(&ops, "put", "f2").len(), 1, "{text}");
    assert_eq!(ops_of(&ops, "put", "out").len(), 1, "{text}");
    assert_eq!(ops_of(&ops, "delete", "in").len(), 1, "{text}");
}

/// A lent slide page holds only what the slide shows › Undoing the deletion of the lent page sends
/// it masked
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_undoing_the_deletion_of_the_lent_page_sends_it_masked()
 {
    let shapes = vec![f2(), note_at("out", 1000.0, 1000.0)];
    let mut w = lent_board("Secret plan", shapes.clone(), &["f1", "f2"]).await;
    let (mut guest, _) = present_f2_to_guest(&mut w).await;
    frames_of_any(&mut w.socket).await;
    owner_applies(&mut w, vec![PatchOp::PageDelete { id: p2() }]).await;
    let seq = owner_applies(
        &mut w,
        vec![PatchOp::PageCreate {
            page: named_page("p2", "Secret plan", shapes),
            index: 1,
        }],
    )
    .await;
    let raw = raw_frames(&mut guest).await;
    let (text, ops) = numbered_in(&raw, seq);
    let created: Vec<&Value> = ops.iter().filter(|o| o["op"] == "pageCreate").collect();
    assert_eq!(created.len(), 1, "{text}");
    let page: board_model::Page =
        serde_json::from_value(created[0]["page"].clone()).expect("a page");
    assert_eq!(page.name, "", "{text}");
    assert_eq!(shape_ids(&page), ["f2"], "{text}");
    holds_none(&raw, &["Secret plan", "\"out\""]);
}

/// A lent slide page holds only what the slide shows › A change of the sequence names no hidden
/// frame to a follower
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_a_change_of_the_sequence_names_no_hidden_frame_to_a_follower()
 {
    let (mut w, mut guest) = presenting_f2(vec![f2(), frame_at("f3", 1000.0)], &["f1", "f2"]).await;
    let seq = owner_applies(
        &mut w,
        vec![PatchOp::Slides {
            ids: ["f2", "f3", "f1"].iter().map(|f| ShapeId::new(f)).collect(),
        }],
    )
    .await;
    let raw = raw_frames(&mut guest).await;
    let (text, ops) = numbered_in(&raw, seq);
    assert_eq!(
        ops,
        vec![serde_json::json!({ "op": "slides", "ids": ["f2", "f1"] })],
        "{text}"
    );
    holds_none(&raw, &["\"f3\""]);
}

/// A lent slide page holds only what the slide shows › The next slide on the same page cuts the
/// page again
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_next_slide_on_the_same_page_cuts_the_page_again()
 {
    let shapes = vec![
        f2(),
        frame_at("f3", 2000.0),
        note_at("n2", 10.0, 10.0),
        note_at("n3", 2010.0, 10.0),
    ];
    let (mut w, mut guest) = presenting_f2(shapes, &["f1", "f2", "f3"]).await;
    send_present(&mut w.socket, Some("f3")).await;
    let messages = frames_of_any(&mut guest).await;
    let slide = messages
        .iter()
        .position(|m| m["t"] == "slide" && m["frame"] == "f3")
        .unwrap_or_else(|| panic!("a message slide f3: {messages:?}"));
    let page = lent_page(&messages[..slide]);
    assert_eq!(shape_ids(&page), ["f3", "n3"]);
}

/// A lent slide page holds only what the slide shows › The list of participants names no hidden
/// shape to a follower
#[tokio::test]
async fn a_lent_slide_page_holds_only_what_the_slide_shows_the_list_of_participants_names_no_hidden_shape_to_a_follower()
 {
    let (mut w, mut guest) = presenting_f2(
        vec![
            f2(),
            note_at("in", 10.0, 10.0),
            note_at("out", 1000.0, 1000.0),
        ],
        &["f1", "f2"],
    )
    .await;
    let owner = w.welcome["participant"].clone();
    send_cursor(&mut w.socket, Some("p2"), 10.0, 10.0).await;
    send_select(&mut w.socket, 1, "p2", &["in", "out"]).await;
    let mine = frames_of(&mut w.socket, "peers").await;
    assert_eq!(
        held_in(&mine, &owner),
        serde_json::json!(["in", "out"]),
        "{mine:?}"
    );
    let raw = raw_frames(&mut guest).await;
    let lists: Vec<Value> = parsed(&raw)
        .into_iter()
        .filter(|m| m["t"] == "peers")
        .collect();
    assert_eq!(
        held_in(&lists, &owner),
        serde_json::json!(["in"]),
        "{lists:?}"
    );
    holds_none(&raw, &["\"out\""]);
}

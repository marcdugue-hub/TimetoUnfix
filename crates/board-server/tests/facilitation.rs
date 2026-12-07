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

//! The presence of the participants of a room (change `presence`, design D4): their colours, what
//! they hold, the list each one receives. Never stored, numbered nor logged.

use std::time::{Duration, Instant};

use axum::extract::ws::Utf8Bytes;
use board_model::{Patch, PatchOp};
use serde_json::{Value, json};

use crate::protocol::{self, Incoming};
use crate::rights::Role;
use crate::room::Room;

/// The colour index of a participant who joins `room` (design D3): the first of the eight no
/// participant holds, else its rank (the participants joined before it) modulo eight.
pub(crate) fn color(room: &Room) -> u8 {
    (0..8u8)
        .find(|c| !room.participants.values().any(|p| p.color == *c))
        .unwrap_or((room.joined % 8) as u8)
}

/// The `peers` message participant `viewer` receives (design D1, D4): every participant with its
/// name, role and colour; its page and held elements only when `viewer` sees that page.
pub(crate) fn peers_for(room: &Room, viewer: &str) -> Utf8Bytes {
    let Some(seer) = room.participants.get(viewer) else {
        return json!({ "t": "peers", "peers": [] }).to_string().into();
    };
    let peers: Vec<Value> = room
        .participants
        .iter()
        .map(|(id, p)| {
            let mut entry = json!({
                "participant": id,
                "role": p.role.name(),
                "color": p.color,
                "held": [],
                "n": p.select_n,
            });
            if let Some(name) = p.account.as_ref().or(p.name.as_ref()) {
                entry["name"] = json!(name);
            }
            // The facilitator (change `facilitation`, design D1).
            if room.leader.as_deref() == Some(id.as_str()) {
                entry["lead"] = json!(true);
            }
            if let Some(page) = p.page.as_deref().filter(|page| seer.sees(page)) {
                entry["page"] = json!(page);
                entry["held"] = json!(p.held);
                // On the seer's lent page, only the shapes it was sent (change
                // `slide-page-masking`, design D4).
                if let Some(masked) = seer.masked.as_ref().filter(|m| m.id.0 == page) {
                    let held: Vec<&String> = p
                        .held
                        .iter()
                        .filter(|id| masked.shapes.iter().any(|s| &s.id.0 == *id))
                        .collect();
                    entry["held"] = json!(held);
                }
            }
            entry
        })
        .collect();
    json!({ "t": "peers", "peers": peers }).to_string().into()
}

/// Sends every participant of `room` its `peers` message (design D4).
pub(crate) fn send_peers(room: &Room) {
    for (id, p) in &room.participants {
        let _ = p.queue.try_send(peers_for(room, id));
    }
}

/// Takes the pointer position of `from` at `now` (design D2, D4): dropped silently when it comes
/// less than `interval` after the last one relayed; else relayed to the other participants who
/// see its page (for a leave of the board, the page it was on).
pub(crate) fn cursor(
    room: &mut Room,
    from: &str,
    page: Option<String>,
    x: f64,
    y: f64,
    now: Instant,
    interval: Duration,
) {
    // A page outside the document or the sender's view, or a position not finite or beyond
    // ±1e9, is dropped (design D4).
    if let Some(page) = &page {
        let known = room.doc.pages.iter().any(|p| &p.id.0 == page);
        let seen = room.participants.get(from).is_some_and(|p| p.sees(page));
        let sane = |v: f64| v.is_finite() && v.abs() <= 1e9;
        if !known || !seen || !sane(x) || !sane(y) {
            return;
        }
    }
    let Some(sender) = room.participants.get_mut(from) else {
        return;
    };
    if sender
        .last_cursor
        .is_some_and(|last| now.duration_since(last) < interval)
    {
        return;
    }
    sender.last_cursor = Some(now);
    let seen = page.clone().or_else(|| sender.page.clone());
    let moved = page.is_some() && sender.page != page;
    if page.is_some() {
        sender.page = page.clone();
    }
    if moved {
        send_peers(room);
    }
    let Some(seen) = seen else {
        return;
    };
    let message = protocol::cursor(from, page.as_deref(), x, y);
    for (id, p) in &room.participants {
        if id != from && p.sees(&seen) {
            let _ = p.queue.try_send(message.clone());
        }
    }
}

/// Takes the selection `ids` of `from` on `page`, numbered `n` (design D4): it holds the ids of
/// that page that no other participant holds (the first selection wins). A selection of more than
/// `cap` ids (`max_shapes_per_document`) is dropped. True when the list of participants changed:
/// the holds or the page of `from`.
pub(crate) fn claim(
    room: &mut Room,
    from: &str,
    n: u64,
    page: &str,
    ids: &[String],
    cap: usize,
) -> bool {
    // A reader holds nothing; a page outside the document or the pages of the sender's link is
    // dropped: a page lent for a presentation grants no hold (change `facilitation`, design D2).
    let Some(sender) = room.participants.get(from) else {
        return false;
    };
    if matches!(sender.role, Role::Reader(_))
        || !sender
            .shared()
            .is_none_or(|shared| shared.iter().any(|p| p == page))
        || n <= sender.select_n
        || ids.len() > cap
    {
        return false;
    }
    let Some(on_page) = room.doc.pages.iter().find(|p| p.id.0 == page) else {
        return false;
    };
    // One pass over the shapes of the page, the asked ids looked up in a set.
    let asked: std::collections::HashSet<&str> = ids.iter().map(String::as_str).collect();
    let held: std::collections::BTreeSet<String> = on_page
        .shapes
        .iter()
        .map(|s| s.id.0.as_str())
        .filter(|id| asked.contains(id))
        .filter(|id| {
            !room
                .participants
                .iter()
                .any(|(other, p)| other != from && p.held.contains(*id))
        })
        .map(str::to_owned)
        .collect();
    let Some(p) = room.participants.get_mut(from) else {
        return false;
    };
    let changed = p.held != held || p.page.as_deref() != Some(page);
    p.held = held;
    p.select_n = n;
    p.page = Some(page.to_owned());
    changed
}

/// True when `patch` puts, deletes, reorders, groups or ungroups an element another participant
/// than `from` holds (design D4).
pub(crate) fn touches_held(room: &Room, from: &str, patch: &Patch) -> bool {
    let held = |id: &str| {
        room.participants
            .iter()
            .any(|(other, p)| other != from && p.held.contains(id))
    };
    patch.ops.iter().any(|op| match op {
        PatchOp::Put { shape, .. } => held(&shape.id.0),
        PatchOp::Delete { id, .. } | PatchOp::Order { id, .. } => held(&id.0),
        PatchOp::Group { page, group } => members(room, page, &group.id).any(held),
        PatchOp::Ungroup { page, id } => members(room, page, id).any(held),
        _ => false,
    })
}

/// The ids of the shapes of `page` whose group is `group`.
fn members<'a>(
    room: &'a Room,
    page: &'a board_model::PageId,
    group: &'a board_model::GroupId,
) -> impl Iterator<Item = &'a str> {
    room.doc
        .pages
        .iter()
        .filter(move |p| &p.id == page)
        .flat_map(|p| p.shapes.iter())
        .filter(move |s| s.group.as_ref() == Some(group))
        .map(|s| s.id.0.as_str())
}

/// Drops from the holds of `from` the elements its own `patch` deletes (design D4).
pub(crate) fn release_deleted(room: &mut Room, from: &str, patch: &Patch) {
    let Some(p) = room.participants.get_mut(from) else {
        return;
    };
    for op in &patch.ops {
        if let PatchOp::Delete { id, .. } = op {
            p.held.remove(&id.0);
        }
    }
}

/// Takes the presence message `message` of `from` at `now` (design D4): a pointer position or a
/// selection; the list of participants goes to everyone when it changed. A patch is not one.
pub(crate) fn receive(
    room: &mut Room,
    from: &str,
    message: Incoming,
    now: Instant,
    interval: Duration,
    cap: usize,
) {
    seen(room, from, now);
    match message {
        Incoming::Cursor { page, x, y } => cursor(room, from, page, x, y, now, interval),
        Incoming::Select { n, page, ids } => {
            if claim(room, from, n, &page, &ids, cap) {
                send_peers(room);
            }
        }
        Incoming::Patch { .. }
        | Incoming::Lead { .. }
        | Incoming::Goto { .. }
        | Incoming::Present { .. } => {}
    }
}

/// Notes that a message of `from` came at `now` (design D4).
pub(crate) fn seen(room: &mut Room, from: &str, now: Instant) {
    if let Some(p) = room.participants.get_mut(from) {
        p.last_seen = now;
    }
}

/// Releases the holds of every participant whose last message is older than `hold` (design D4).
/// True when the list of participants changed.
pub(crate) fn expire(room: &mut Room, now: Instant, hold: Duration) -> bool {
    let mut changed = false;
    for p in room.participants.values_mut() {
        if !p.held.is_empty() && now.duration_since(p.last_seen) >= hold {
            p.held.clear();
            changed = true;
        }
    }
    changed
}

/// True when the frame `text` is a presence message (`cursor` or `select`) or a facilitation
/// message (`lead`, `goto`, `present`), which a full bucket drops silently (design D2).
pub(crate) fn is_presence(text: &str) -> bool {
    #[derive(serde::Deserialize)]
    struct Tag<'a> {
        t: &'a str,
    }
    // The facilitation messages too (change `facilitation`, design D3).
    serde_json::from_str::<Tag>(text)
        .is_ok_and(|tag| matches!(tag.t, "cursor" | "select" | "lead" | "goto" | "present"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::room::Participant;
    use tokio::sync::mpsc;

    fn participant(role: Role, color: u8) -> Participant {
        let (queue, _) = mpsc::channel(1);
        Participant {
            queue,
            seed: "abcd".to_owned(),
            role,
            upload: None,
            account: None,
            owner: None,
            link: None,
            name: None,
            color,
            page: None,
            last_cursor: None,
            held: Default::default(),
            select_n: 0,
            last_seen: Instant::now(),
            slide: None,
            masked: None,
        }
    }

    /// A room of a document of the pages "page-0" (the shape "s1") and "p2", an owner "p1", a
    /// guest "p2" of a link sharing "page-0" only, and an owner "p3" whose queue is kept: the room
    /// and that queue.
    fn room_with_pages() -> (Room, mpsc::Receiver<Utf8Bytes>) {
        let mut doc = board_model::patch::fold(board_model::Document::default());
        doc.pages[0].shapes.push(
            serde_json::from_value(json!({
                "id": "s1", "kind": "postIt", "x": 0.0, "y": 0.0, "w": 120.0, "h": 120.0
            }))
            .expect("a Post-it"),
        );
        let mut second = doc.pages[0].clone();
        second.id = board_model::PageId::new("p2");
        second.shapes.clear();
        doc.pages.push(second);
        let mut room = Room {
            doc,
            ..Room::default()
        };
        room.participants
            .insert("p1".to_owned(), participant(Role::Owner, 0));
        let mut guest = participant(Role::Guest(Some(vec!["page-0".to_owned()])), 1);
        guest.link = Some("guest".to_owned());
        room.participants.insert("p2".to_owned(), guest);
        let (queue, kept) = mpsc::channel(16);
        let mut watcher = participant(Role::Owner, 2);
        watcher.queue = queue;
        room.participants.insert("p3".to_owned(), watcher);
        (room, kept)
    }

    fn relayed(room: &mut Room, from: &str, page: &str, x: f64, y: f64) -> bool {
        let (queue, mut watch) = mpsc::channel(16);
        room.participants.get_mut("p3").expect("p3").queue = queue;
        cursor(
            room,
            from,
            Some(page.to_owned()),
            x,
            y,
            Instant::now(),
            Duration::ZERO,
        );
        watch.try_recv().is_ok()
    }

    #[test]
    fn checks_a_position_on_a_page_outside_the_document_or_the_view_is_dropped() {
        let (mut room, _kept) = room_with_pages();
        assert!(relayed(&mut room, "p1", "page-0", 1.0, 1.0));
        assert!(!relayed(&mut room, "p1", "nowhere", 1.0, 1.0));
        assert!(!relayed(&mut room, "p2", "p2", 1.0, 1.0));
        assert_eq!(room.participants["p2"].page, None);
    }

    #[test]
    fn checks_a_position_that_is_not_finite_or_beyond_a_billion_is_dropped() {
        let (mut room, _kept) = room_with_pages();
        assert!(!relayed(&mut room, "p1", "page-0", f64::INFINITY, 1.0));
        assert!(!relayed(&mut room, "p1", "page-0", 1.0, f64::NAN));
        assert!(!relayed(&mut room, "p1", "page-0", 2e9, 1.0));
        assert!(relayed(&mut room, "p1", "page-0", -1e9, 1e9));
    }

    #[test]
    fn checks_a_selection_not_newer_than_the_last_is_dropped() {
        let (mut room, _kept) = room_with_pages();
        assert!(claim(&mut room, "p1", 2, "page-0", &["s1".to_owned()], 10));
        assert!(!claim(&mut room, "p1", 2, "page-0", &[], 10));
        assert!(!claim(&mut room, "p1", 1, "page-0", &[], 10));
        assert_eq!(room.participants["p1"].held, ["s1".to_owned()].into());
        assert_eq!(room.participants["p1"].select_n, 2);
    }

    fn room_of(colors: &[u8], joined: u64) -> Room {
        let mut room = Room {
            joined,
            ..Room::default()
        };
        for (i, c) in colors.iter().enumerate() {
            room.participants
                .insert(format!("p{}", i + 1), participant(Role::Owner, *c));
        }
        room
    }

    #[test]
    fn color_is_the_first_index_no_participant_holds() {
        assert_eq!(color(&room_of(&[], 0)), 0);
        assert_eq!(color(&room_of(&[0, 1, 3], 3)), 2);
    }

    #[test]
    fn color_is_the_rank_modulo_eight_when_all_eight_are_held() {
        assert_eq!(color(&room_of(&[0, 1, 2, 3, 4, 5, 6, 7], 10)), 2);
    }

    #[test]
    fn peers_for_gives_names_roles_colours_pages_and_holds_through_the_view() {
        let mut room = Room::default();
        let mut owner = participant(Role::Owner, 0);
        owner.account = Some("Ada".to_owned());
        owner.page = Some("p2".to_owned());
        owner.held = ["s2".to_owned()].into();
        owner.select_n = 3;
        room.participants.insert("p1".to_owned(), owner);
        let mut guest = participant(Role::Guest(Some(vec!["p1".to_owned()])), 1);
        guest.link = Some("guest".to_owned());
        guest.name = Some("Bob".to_owned());
        guest.page = Some("p1".to_owned());
        guest.held = ["s1".to_owned()].into();
        guest.select_n = 1;
        room.participants.insert("p2".to_owned(), guest);
        room.participants
            .insert("p3".to_owned(), participant(Role::Reader(None), 2));

        let whole: Value = serde_json::from_str(&peers_for(&room, "p1")).expect("JSON");
        assert_eq!(
            whole,
            json!({ "t": "peers", "peers": [
                { "participant": "p1", "name": "Ada", "role": "owner", "color": 0,
                  "page": "p2", "held": ["s2"], "n": 3 },
                { "participant": "p2", "name": "Bob", "role": "guest", "color": 1,
                  "page": "p1", "held": ["s1"], "n": 1 },
                { "participant": "p3", "role": "reader", "color": 2, "held": [], "n": 0 },
            ]})
        );
        let guest_view: Value = serde_json::from_str(&peers_for(&room, "p2")).expect("JSON");
        assert_eq!(
            guest_view["peers"][0],
            json!({ "participant": "p1", "name": "Ada", "role": "owner", "color": 0,
                    "held": [], "n": 3 })
        );
        assert_eq!(guest_view["peers"][1]["held"], json!(["s1"]));
    }
}

//! The facilitation of a board (change `facilitation`, design D2): the facilitator an owner turns
//! on, the page it leads to, the presentation every participant follows. Pure functions over the
//! room; each validates before any change and returns what to send.

use crate::protocol;
use crate::rights::Role;
use crate::room::{Presenting, Room};

/// Takes the `lead` of `from` (design D2): true when the leader changed.
pub(crate) fn lead(room: &mut Room, from: &str, on: bool) -> bool {
    // Only an owner leads (design D2).
    if !room
        .participants
        .get(from)
        .is_some_and(|p| p.role == Role::Owner)
    {
        return false;
    }
    let leader = if on {
        Some(from.to_owned())
    } else if room.leader.as_deref() == Some(from) {
        None
    } else {
        return false;
    };
    let changed = room.leader != leader;
    room.leader = leader;
    changed
}

/// Takes the `goto` of `from` to `page` (design D2): the link kinds to widen with `page`, `None`
/// when the message is dropped.
pub(crate) fn goto(room: &mut Room, from: &str, page: &str) -> Option<Vec<&'static str>> {
    // Only the leader leads, only to a page of the document, and never during a presentation
    // (design D2).
    let known = room.doc.pages.iter().any(|p| p.id.0 == page);
    if room.leader.as_deref() != Some(from) || !known || room.presenting.is_some() {
        return None;
    }
    let kinds = ["guest", "reader"]
        .into_iter()
        .filter(|kind| {
            room.participants
                .values()
                .any(|p| p.link.as_deref() == Some(*kind) && !p.sees(page))
        })
        .collect();
    Some(kinds)
}

/// Sends the `goto` of `from` to `page` to every other participant of `room` (design D1), only
/// while `from` still leads and no presentation runs: the links were widened outside the lock.
pub(crate) fn send_goto(room: &Room, from: &str, page: &str) {
    if room.leader.as_deref() != Some(from) || room.presenting.is_some() {
        return;
    }
    let message = protocol::goto(from, page);
    for (id, p) in &room.participants {
        if id != from {
            let _ = p.queue.try_send(message.clone());
        }
    }
}

/// Takes the `present` of `from` (design D2): the ids of the participants whose view changed,
/// `None` when the message is dropped.
pub(crate) fn present(room: &mut Room, from: &str, frame: Option<String>) -> Option<Vec<String>> {
    // Only an owner presents, one at a time, a slide of the document's sequence; only the
    // presenter ends it (design D2).
    let owner = room
        .participants
        .get(from)
        .is_some_and(|p| p.role == Role::Owner);
    let other = room.presenting.as_ref().is_some_and(|p| p.by != from);
    let slide = frame
        .as_deref()
        .is_none_or(|frame| room.doc.presentation.iter().any(|s| s.0 == frame));
    let ending = frame.is_none() && room.presenting.is_none();
    if !owner || other || !slide || ending {
        return None;
    }
    let moved = room.presenting.as_ref().map(|p| &p.frame) != frame.as_ref();
    room.presenting = frame.map(|frame| Presenting {
        by: from.to_owned(),
        frame,
    });
    Some(lend(room, moved))
}

/// Lends the page of the slide presented in `room` to every participant of a link that does not
/// share it, and takes back a lent page when no presentation runs, with the participant's hold
/// and pointer page on it (design D2): the ids whose view changed. When the presented frame
/// `moved`, a participant who keeps its lent page is counted as changed too: its mask changed
/// (change `slide-page-masking`, design D3).
fn lend(room: &mut Room, moved: bool) -> Vec<String> {
    let page = room
        .presenting
        .as_ref()
        .and_then(|presenting| page_of(room, &presenting.frame));
    let mut changed = Vec::new();
    for (id, p) in &mut room.participants {
        let lent = match (&page, p.shared()) {
            (Some(page), Some(shared)) if !shared.contains(page) => Some(page.clone()),
            _ => None,
        };
        if p.slide != lent {
            // Its hold and pointer page on the page taken back are released (review of the
            // apply: the server lends a page to read, never to hold).
            if p.page.is_some() && p.page == p.slide {
                p.held.clear();
                p.page = None;
            }
            p.slide = lent;
            changed.push(id.clone());
        } else if moved && lent.is_some() {
            changed.push(id.clone());
        }
    }
    changed
}

/// Lends the slide page to a participant who joins during a presentation, before its
/// welcome (design D2).
pub(crate) fn joined(room: &mut Room) {
    lend(room, false);
}

/// The id of the page that holds the shape `frame`.
fn page_of(room: &Room, frame: &str) -> Option<String> {
    room.doc
        .pages
        .iter()
        .find(|p| p.shapes.iter().any(|s| s.id.0 == frame))
        .map(|p| p.id.0.clone())
}

/// The number (1-based) of the slide `frame` and the number of slides of the document's sequence.
fn number_of(room: &Room, frame: &str) -> (usize, usize) {
    let slides = &room.doc.presentation;
    let n = slides
        .iter()
        .position(|s| s.0 == frame)
        .map_or(0, |i| i + 1);
    (n, slides.len())
}

/// The `slide` field of the welcome of participant `id` (design D1): the current slide while
/// another participant presents.
pub(crate) fn slide_of(room: &Room, id: &str) -> Option<serde_json::Value> {
    let presenting = room.presenting.as_ref().filter(|p| p.by != id)?;
    let (n, total) = number_of(room, &presenting.frame);
    Some(serde_json::json!({ "frame": presenting.frame, "n": n, "total": total }))
}

/// Sends the new welcome of each participant of `ids`, then the current slide (or the end) to
/// every participant but the presenter `from` (design D2).
pub(crate) fn send_slide(room: &mut Room, from: &str, ids: &[String]) {
    for id in ids {
        if let Some(welcome) = room.welcome(id)
            && let Some(p) = room.participants.get(id)
        {
            let _ = p.queue.try_send(welcome);
        }
    }
    let message = match &room.presenting {
        Some(presenting) => {
            let (n, total) = number_of(room, &presenting.frame);
            protocol::slide(from, Some(&presenting.frame), n, total)
        }
        None => protocol::slide(from, None, 0, 0),
    };
    for (id, p) in &room.participants {
        if id != from {
            let _ = p.queue.try_send(message.clone());
        }
    }
}

/// What the leave of a participant changed (design D2).
#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Left {
    /// True when the leader left.
    pub(crate) leader: bool,
    /// True when the presenter left: the presentation ended.
    pub(crate) ended: bool,
    /// The ids of the participants whose view changed when the presenter left (a new welcome).
    pub(crate) welcome: Vec<String>,
}

/// Takes the leave of `id` (design D2).
pub(crate) fn left(room: &mut Room, id: &str) -> Left {
    let leader = room.leader.as_deref() == Some(id);
    if leader {
        room.leader = None;
    }
    let ended = room.presenting.as_ref().is_some_and(|p| p.by == id);
    let welcome = if ended {
        room.presenting = None;
        lend(room, false)
    } else {
        Vec::new()
    };
    Left {
        leader,
        ended,
        welcome,
    }
}

/// Takes the leave of `id` and sends what it changed but the list of participants, which every
/// leave sends: the end of its presentation (design D2).
pub(crate) fn leave(room: &mut Room, id: &str) {
    let gone = left(room, id);
    if gone.ended {
        send_slide(room, id, &gone.welcome);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::room::Participant;
    use tokio::sync::mpsc;

    /// A participant of role `role`, of the link `link` when given; its queue is dropped.
    fn participant(role: Role, link: Option<&str>) -> Participant {
        let (queue, _) = mpsc::channel(1);
        Participant {
            queue,
            seed: "abcd".to_owned(),
            role,
            upload: None,
            account: None,
            owner: None,
            link: link.map(str::to_owned),
            name: None,
            color: 0,
            page: None,
            last_cursor: None,
            held: Default::default(),
            select_n: 0,
            last_seen: std::time::Instant::now(),
            slide: None,
            masked: None,
        }
    }

    /// A room of the owners "o1" and "o2", the guest "g" and the reader "r" of their links, both
    /// sharing "page-0".
    fn room() -> Room {
        let mut room = Room {
            doc: board_model::patch::fold(board_model::Document::default()),
            ..Room::default()
        };
        let shared = || Some(vec!["page-0".to_owned()]);
        for (id, p) in [
            ("o1", participant(Role::Owner, None)),
            ("o2", participant(Role::Owner, None)),
            ("g", participant(Role::Guest(shared()), Some("guest"))),
            ("r", participant(Role::Reader(shared()), Some("reader"))),
        ] {
            room.participants.insert(id.to_owned(), p);
        }
        room
    }

    #[test]
    fn lead_a_second_owner_takes_over() {
        let mut room = room();
        assert!(lead(&mut room, "o1", true));
        assert_eq!(room.leader.as_deref(), Some("o1"));
        assert!(lead(&mut room, "o2", true));
        assert_eq!(room.leader.as_deref(), Some("o2"));
        assert!(!lead(&mut room, "o1", false), "o1 no longer leads");
        assert_eq!(room.leader.as_deref(), Some("o2"));
        assert!(lead(&mut room, "o2", false));
        assert_eq!(room.leader, None);
    }

    #[test]
    fn lead_a_reader_is_ignored() {
        let mut room = room();
        assert!(!lead(&mut room, "r", true));
        assert!(!lead(&mut room, "g", true));
        assert_eq!(room.leader, None);
    }

    #[test]
    fn left_the_leader_leaving_clears_leader() {
        let mut room = room();
        room.leader = Some("o1".to_owned());
        assert_eq!(left(&mut room, "o2"), Left::default());
        assert_eq!(room.leader.as_deref(), Some("o1"));
        room.participants.remove("o1");
        let gone = left(&mut room, "o1");
        assert!(gone.leader, "{gone:?}");
        assert_eq!(room.leader, None);
    }

    /// Gives participant `id` of `room` a queue whose messages the test reads.
    fn listen(room: &mut Room, id: &str) -> mpsc::Receiver<axum::extract::ws::Utf8Bytes> {
        let (queue, rx) = mpsc::channel(8);
        room.participants.get_mut(id).expect("a participant").queue = queue;
        rx
    }

    #[test]
    fn send_goto_rechecks_the_leader_under_the_lock() {
        let mut room = room();
        let mut guest = listen(&mut room, "g");
        // The leader changed while the links were widened outside the lock.
        room.leader = Some("o2".to_owned());
        send_goto(&room, "o1", "page-0");
        assert!(guest.try_recv().is_err(), "no goto of a former leader");
        // A presentation started meanwhile.
        room.leader = Some("o1".to_owned());
        room.presenting = Some(Presenting {
            by: "o2".to_owned(),
            frame: "f".to_owned(),
        });
        send_goto(&room, "o1", "page-0");
        assert!(guest.try_recv().is_err(), "no goto during a presentation");
        room.presenting = None;
        send_goto(&room, "o1", "page-0");
        assert!(guest.try_recv().is_ok(), "the goto of the leader");
    }

    #[test]
    fn left_the_presenter_leaving_ends_the_presentation() {
        let mut room = room();
        let mut second = room.doc.pages[0].clone();
        second.id = board_model::PageId::new("p2");
        second.shapes = vec![
            serde_json::from_value(serde_json::json!({
                "id": "f2", "kind": "frame", "x": 0.0, "y": 0.0, "w": 320.0, "h": 180.0
            }))
            .expect("a frame"),
        ];
        room.doc.pages.push(second);
        room.doc.presentation = vec![board_model::ShapeId::new("f2")];
        assert_eq!(
            present(&mut room, "o1", Some("f2".to_owned())),
            Some(vec!["g".to_owned(), "r".to_owned()])
        );
        room.participants.remove("o1");
        let gone = left(&mut room, "o1");
        assert_eq!(gone.welcome, vec!["g".to_owned(), "r".to_owned()]);
        assert!(room.presenting.is_none());
        assert!(room.participants.values().all(|p| p.slide.is_none()));
    }
}

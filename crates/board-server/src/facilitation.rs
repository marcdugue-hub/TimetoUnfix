//! The facilitation of a board (change `facilitation`, design D2): the facilitator an owner turns
//! on, the page it leads to, the presentation every participant follows. Pure functions over the
//! room; each validates before any change and returns what to send.

use crate::protocol;
use crate::rights::Role;
use crate::room::Room;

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
    // Only the leader leads, and only to a page of the document (design D2).
    let known = room.doc.pages.iter().any(|p| p.id.0 == page);
    if room.leader.as_deref() != Some(from) || !known {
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

/// Sends the `goto` of `from` to `page` to every other participant of `room` (design D1).
pub(crate) fn send_goto(room: &Room, from: &str, page: &str) {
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
    let _ = (room, from, frame);
    todo!()
}

/// What the leave of a participant changed (design D2).
#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Left {
    /// True when the leader left.
    pub(crate) leader: bool,
    /// The ids of the participants whose view changed when the presenter left (a new welcome).
    pub(crate) welcome: Vec<String>,
}

/// Takes the leave of `id` (design D2).
pub(crate) fn left(room: &mut Room, id: &str) -> Left {
    let leader = room.leader.as_deref() == Some(id);
    if leader {
        room.leader = None;
    }
    Left {
        leader,
        ..Left::default()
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
}

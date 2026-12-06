//! The presence of the participants of a room (change `presence`, design D4): their colours, what
//! they hold, the list each one receives. Never stored, numbered nor logged.

use std::time::{Duration, Instant};

use crate::protocol;
use crate::room::Room;

/// The colour index of a participant who joins `room` (design D3): the first of the eight no
/// participant holds.
pub(crate) fn color(room: &Room) -> u8 {
    (0..8u8)
        .find(|c| !room.participants.values().any(|p| p.color == *c))
        .unwrap_or(0)
}

/// The `peers` message participant `viewer` receives (design D1, D4).
#[allow(dead_code)]
pub(crate) fn peers_for(_room: &Room, _viewer: &str) -> axum::extract::ws::Utf8Bytes {
    todo!()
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
    sender.page = page.clone();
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

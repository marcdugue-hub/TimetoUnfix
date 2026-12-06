//! The presence of the participants of a room (change `presence`, design D4): their colours, what
//! they hold, the list each one receives. Never stored, numbered nor logged.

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

//! The messages of the boards (design D2): JSON text frames, one message each.

use axum::extract::ws::{Message, Utf8Bytes};
use board_model::{Document, Patch};
use serde::Deserialize;
use serde_json::json;

/// An `error` message for its sender only (design D2).
pub(crate) fn error(code: &str) -> Message {
    Message::Text(error_text(code))
}

/// The text of an `error` message.
pub(crate) fn error_text(code: &str) -> Utf8Bytes {
    json!({ "t": "error", "code": code }).to_string().into()
}

/// A message of a participant (design D2): one patch, the patch of one recorded step.
#[derive(Deserialize)]
#[serde(tag = "t", rename_all = "camelCase")]
pub(crate) enum Incoming {
    Patch { patch: Patch },
}

/// A patch numbered `seq`, sent by `from`, for every participant of the room.
pub(crate) fn numbered(from: &str, seq: u64, patch: &Patch) -> Utf8Bytes {
    json!({ "t": "patch", "from": from, "seq": seq, "patch": patch })
        .to_string()
        .into()
}

/// The welcome of a participant (design D2): its id, its author seed, its role, the number of the
/// last patch applied and the whole document.
pub(crate) fn welcome(
    participant: &str,
    seed: &str,
    role: &str,
    seq: u64,
    document: &Document,
) -> Utf8Bytes {
    json!({
        "t": "welcome",
        "participant": participant,
        "seed": seed,
        "role": role,
        "seq": seq,
        "document": document,
    })
    .to_string()
    .into()
}

//! The messages of the boards (design D2): JSON text frames, one message each.

use axum::extract::ws::{Message, Utf8Bytes};
use board_model::{Document, Patch};
use serde::Deserialize;
use serde_json::json;

use crate::room::Participant;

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
    Patch {
        patch: Patch,
    },
    /// The pointer of the sender on `page`, or its leave of the board (change `presence`, D1).
    Cursor {
        page: Option<String>,
        #[serde(default)]
        x: f64,
        #[serde(default)]
        y: f64,
    },
    /// The whole selection of the sender on `page`, numbered `n` (change `presence`, D1).
    Select {
        n: u64,
        page: String,
        ids: Vec<String>,
    },
    /// An owner turns leading on or off (change `facilitation`, design D1).
    Lead {
        on: bool,
    },
    /// The facilitator's current page (change `facilitation`, design D1).
    Goto {
        page: String,
    },
    /// The presenter's current slide, `None` at the end (change `facilitation`, design D1).
    Present {
        frame: Option<String>,
    },
}

/// The pointer of `from` relayed to the others (change `presence`, design D1).
pub(crate) fn cursor(from: &str, page: Option<&str>, x: f64, y: f64) -> Utf8Bytes {
    match page {
        Some(page) => json!({ "t": "cursor", "from": from, "page": page, "x": x, "y": y }),
        None => json!({ "t": "cursor", "from": from, "page": null }),
    }
    .to_string()
    .into()
}

/// The page `page` the facilitator `from` leads to (change `facilitation`, design D1).
pub(crate) fn goto(from: &str, page: &str) -> Utf8Bytes {
    json!({ "t": "goto", "from": from, "page": page })
        .to_string()
        .into()
}

/// The slide `frame` of the presenter `from`, numbered `n` of `total` (change `facilitation`,
/// design D1); the end of the presentation when `frame` is `None`.
pub(crate) fn slide(from: &str, frame: Option<&str>, n: usize, total: usize) -> Utf8Bytes {
    match frame {
        Some(frame) => {
            json!({ "t": "slide", "from": from, "frame": frame, "n": n, "total": total })
        }
        None => json!({ "t": "slide", "from": from, "frame": null }),
    }
    .to_string()
    .into()
}

/// A patch numbered `seq`, sent by `from`, for every participant of the room.
pub(crate) fn numbered(from: &str, seq: u64, patch: &Patch) -> Utf8Bytes {
    json!({ "t": "patch", "from": from, "seq": seq, "patch": patch })
        .to_string()
        .into()
}

/// The welcome of a participant (design D2): its id, its author seed, its role, the number of the
/// last patch applied and the whole document; an owner or a guest also gets its upload key
/// (change `online-images`, design D2), a reader none.
pub(crate) fn welcome(
    participant: &str,
    p: &Participant,
    seq: u64,
    cursor_ms: u64,
    document: &Document,
    slide: Option<serde_json::Value>,
) -> Utf8Bytes {
    let mut message = json!({
        "t": "welcome",
        "participant": participant,
        "seed": p.seed,
        "role": p.role.name(),
        "seq": seq,
        "document": document,
        // The presence of the participants (change `presence`, design D1).
        "color": p.color,
        "cursorMs": cursor_ms,
    });
    // The title, which the document JSON leaves out (change `documents-page`, design D13).
    if let Some(title) = &document.meta.title {
        message["title"] = json!(title);
    }
    if let Some(key) = &p.upload {
        message["upload"] = json!(key);
    }
    // A signed-in owner's account (change `owner-auth`, design D6).
    if let Some(name) = &p.account {
        message["account"] = json!({ "name": name });
    }
    // The name of a guest of a link (change `guest-links`, design D3).
    if let Some(name) = &p.name {
        message["name"] = json!(name);
    }
    // The slide another participant presents (change `facilitation`, design D1).
    if let Some(slide) = slide {
        message["slide"] = slide;
    }
    message.to_string().into()
}

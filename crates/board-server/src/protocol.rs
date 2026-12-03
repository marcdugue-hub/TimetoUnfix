//! The messages of the boards (design D2): JSON text frames.

use axum::extract::ws::Message;
use serde::Deserialize;
use serde_json::{Value, json};

/// An `error` message for its sender only (design D4).
pub(crate) fn error(code: &str) -> Message {
    Message::Text(json!({ "t": "error", "code": code }).to_string().into())
}

/// A message of a participant (design D4).
#[derive(Deserialize)]
#[serde(tag = "t", rename_all = "camelCase")]
pub(crate) enum Incoming {
    Ops {
        ops: Vec<serde_json::Map<String, Value>>,
    },
}

/// True when an operation is a `put` of a record with a string `id`, or a `delete` of an `id`.
pub(crate) fn well_formed(op: &serde_json::Map<String, Value>) -> bool {
    match op.get("op").and_then(Value::as_str) {
        Some("put") => op
            .get("shape")
            .and_then(|shape| shape.get("id"))
            .is_some_and(Value::is_string),
        Some("delete") => op.get("id").is_some_and(Value::is_string),
        _ => false,
    }
}

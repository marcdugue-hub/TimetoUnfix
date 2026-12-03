//! The log of the server (design D11): one JSON object per line on the standard output, with at
//! least `time` (Unix milliseconds), `level` and `event`.

use std::io::Write;

use serde_json::{Map, Value};

/// Writes one line of `level` and `event`, with the members of `fields` (an object).
pub(crate) fn line(level: &str, event: &str, fields: Value) {
    let time = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64);
    let mut object = Map::new();
    object.insert("time".to_owned(), time.into());
    object.insert("level".to_owned(), level.into());
    object.insert("event".to_owned(), event.into());
    if let Value::Object(fields) = fields {
        object.extend(fields);
    }
    let mut out = std::io::stdout().lock();
    let _ = writeln!(out, "{}", Value::Object(object));
    let _ = out.flush();
}

pub(crate) fn info(event: &str, fields: Value) {
    line("info", event, fields);
}

pub(crate) fn warn(event: &str, fields: Value) {
    line("warn", event, fields);
}

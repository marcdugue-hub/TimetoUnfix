//! The relay of the online boards (collab-spike, design D2): one document per board name held in
//! memory, per-shape operations numbered, applied last writer wins per shape and rebroadcast to
//! every participant of the board. Shapes are opaque JSON objects keyed by their `id` (design D3).

use std::net::SocketAddr;

use serde::Deserialize;

/// What the operator sets in the configuration file (design D7). Every field has a default; an
/// unknown field is refused, so that a misspelt limit is never silently ignored.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    /// Address and port the server listens on.
    pub listen: String,
    /// The largest frame accepted, in bytes.
    pub max_message_bytes: usize,
    /// Joins beyond this number of participants on one board are refused.
    pub max_participants_per_board: usize,
    /// Boards held at once.
    pub max_boards: usize,
    /// Messages queued for one participant before it is disconnected.
    pub queue_per_participant: usize,
}

/// Starts the server on `config.listen` and returns the address it listens on (port 0 picks a
/// free port). The server runs on the current `tokio` runtime until the process ends.
pub async fn serve(config: Config) -> std::io::Result<SocketAddr> {
    let _ = config;
    todo!()
}

impl Default for Config {
    fn default() -> Self {
        Config {
            listen: "127.0.0.1:7171".to_owned(),
            max_message_bytes: 262_144,
            max_participants_per_board: 50,
            max_boards: 100,
            queue_per_participant: 1024,
        }
    }
}

impl Config {
    /// Reads a configuration file (TOML).
    pub fn parse(text: &str) -> Result<Config, String> {
        toml::from_str(text).map_err(|e| e.to_string())
    }
}

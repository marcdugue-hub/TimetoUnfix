//! The relay of the online boards (collab-spike, design D2): one document per board name held in
//! memory, per-shape operations numbered, applied last writer wins per shape and rebroadcast to
//! every participant of the board. Shapes are opaque JSON objects keyed by their `id` (design D3).

use std::net::SocketAddr;

/// What the operator sets in the configuration file (design D7).
#[derive(Debug, Clone, PartialEq, Eq)]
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

impl Config {
    /// Reads a configuration file.
    pub fn parse(text: &str) -> Result<Config, String> {
        let _ = text;
        todo!()
    }
}

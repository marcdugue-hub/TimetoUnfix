//! The configuration file of the server (design D8): every limit, each with a default.

use serde::Deserialize;

/// What the operator sets in the configuration file (design D8). Every field has a default; an
/// unknown field is refused, so that a misspelt limit is never silently ignored.
#[derive(Debug, Clone, PartialEq, Deserialize)]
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
    /// Shapes one document may hold (design D8).
    pub max_shapes_per_document: usize,
    /// The directory of the database (design D4).
    pub data_dir: String,
    /// The longest a changed document waits before it is written, in seconds (design D4).
    pub snapshot_seconds: u64,
    /// How long a room without participant stays in memory, in seconds (design D3).
    pub idle_unload_seconds: u64,
    /// The folder of the web page served beside the boards, if any (design D12).
    pub web_root: Option<String>,
    /// Messages one connection may send per second (design D7).
    pub max_messages_per_second: u32,
    /// Free disk of the data directory under which a warning is logged, in GB (design D11).
    pub min_free_disk_gb: u64,
    /// The share of a limit at which a warning is logged (design D11).
    pub warn_ratio: f64,
    /// The accounts allowed to own documents (used by owner-auth, #246).
    pub owners: Vec<String>,
    /// Documents one owner may hold (used by owner-auth, #246).
    pub max_documents_per_owner: u32,
    /// Bytes of images the server's admin account may hold (change `online-images`, design D6).
    pub admin_quota_bytes: u64,
    /// Bytes of images any other owner account may hold (design D6).
    pub owner_quota_bytes: u64,
    /// The interval of the collection of unused images, in seconds (design D7).
    pub media_gc_seconds: u64,
    /// How long an image stays unused before it is removed, in seconds (design D7).
    pub media_grace_seconds: u64,
}

impl Default for Config {
    fn default() -> Self {
        Config {
            listen: "127.0.0.1:7171".to_owned(),
            max_message_bytes: 262_144,
            max_participants_per_board: 20,
            max_boards: 100,
            queue_per_participant: 1024,
            max_shapes_per_document: 10_000,
            data_dir: "data".to_owned(),
            snapshot_seconds: 5,
            idle_unload_seconds: 30,
            web_root: None,
            max_messages_per_second: 50,
            min_free_disk_gb: 10,
            warn_ratio: 0.8,
            owners: Vec::new(),
            max_documents_per_owner: 100,
            admin_quota_bytes: 5_000_000_000,
            owner_quota_bytes: 1_000_000_000,
            media_gc_seconds: 3600,
            media_grace_seconds: 86_400,
        }
    }
}

/// The example configuration file: every field with its default, documented.
pub const EXAMPLE: &str = include_str!("../board-server.example.toml");

impl Config {
    /// Reads a configuration file (TOML).
    pub fn parse(text: &str) -> Result<Config, String> {
        toml::from_str(text).map_err(|e| e.to_string())
    }

    /// The storage quota of every whitelist entry, in the order of the file.
    pub fn entry_quotas(&self) -> Vec<u64> {
        todo!()
    }
}

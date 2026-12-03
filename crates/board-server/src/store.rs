//! The documents on disk (design D4): one SQLite file in the data directory, each document's
//! content the zstd-compressed JSON of its folded `Document`, with its last sequence number and the
//! author seeds given on it.

use std::path::Path;
use std::sync::Mutex;

use board_model::Document;
use rusqlite::{Connection, OptionalExtension, params};

/// The name of the database file in the data directory.
pub const DATABASE: &str = "board-server.sqlite";

/// A document as it was last written.
pub(crate) struct Stored {
    pub(crate) seq: u64,
    pub(crate) seeds: Vec<String>,
    pub(crate) doc: Document,
}

/// The database, one connection used from blocking tasks.
pub(crate) struct Store {
    conn: Mutex<Connection>,
}

fn failed(e: impl std::fmt::Display) -> std::io::Error {
    std::io::Error::other(e.to_string())
}

impl Store {
    /// Opens (or creates) the database of `data_dir`, which is created if needed. Temporary
    /// tables live in memory, so that nothing is written outside the data directory.
    pub(crate) fn open(data_dir: &Path) -> std::io::Result<Store> {
        std::fs::create_dir_all(data_dir)?;
        let conn = Connection::open(data_dir.join(DATABASE)).map_err(failed)?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL;
             PRAGMA temp_store=MEMORY;
             PRAGMA user_version=1;
             CREATE TABLE IF NOT EXISTS documents (
               name    TEXT PRIMARY KEY,
               seq     INTEGER NOT NULL,
               seeds   TEXT NOT NULL,
               content BLOB NOT NULL,
               updated INTEGER NOT NULL
             );",
        )
        .map_err(failed)?;
        Ok(Store {
            conn: Mutex::new(conn),
        })
    }

    /// True while the database can be read.
    pub(crate) fn ping(&self) -> bool {
        self.conn.lock().is_ok_and(|conn| {
            conn.query_row("SELECT 1", [], |row| row.get::<_, i64>(0))
                .is_ok()
        })
    }

    /// The stored document `name`, if any.
    pub(crate) fn load(&self, name: &str) -> std::io::Result<Option<Stored>> {
        let conn = self.conn.lock().map_err(failed)?;
        let row: Option<(i64, String, Vec<u8>)> = conn
            .query_row(
                "SELECT seq, seeds, content FROM documents WHERE name = ?1",
                params![name],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .optional()
            .map_err(failed)?;
        let Some((seq, seeds, content)) = row else {
            return Ok(None);
        };
        let text = zstd::decode_all(content.as_slice())?;
        Ok(Some(Stored {
            seq: u64::try_from(seq).unwrap_or_default(),
            seeds: serde_json::from_str(&seeds).map_err(failed)?,
            doc: serde_json::from_slice(&text).map_err(failed)?,
        }))
    }

    /// Writes document `name`; a write never replaces a later one (a higher sequence number).
    pub(crate) fn save(&self, name: &str, stored: &Stored) -> std::io::Result<()> {
        let json = serde_json::to_vec(&stored.doc).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let seeds = serde_json::to_string(&stored.seeds).map_err(failed)?;
        let updated = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_millis() as i64);
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(name) DO UPDATE SET
               seq = excluded.seq, seeds = excluded.seeds,
               content = excluded.content, updated = excluded.updated
             WHERE excluded.seq >= documents.seq",
            params![name, stored.seq as i64, seeds, content, updated],
        )
        .map_err(failed)?;
        Ok(())
    }
}

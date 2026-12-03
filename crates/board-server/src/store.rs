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
             CREATE TABLE IF NOT EXISTS documents (
               name    TEXT PRIMARY KEY,
               seq     INTEGER NOT NULL,
               seeds   TEXT NOT NULL,
               content BLOB NOT NULL,
               updated INTEGER NOT NULL
             );",
        )
        .map_err(failed)?;
        // Schema version 2 (change `online-images`, design D5): the owner of each document, the
        // images stored once by content, and the links of the documents to them.
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .map_err(failed)?;
        if version < 2 {
            conn.execute_batch(
                "BEGIN;
                 ALTER TABLE documents ADD COLUMN owner TEXT NOT NULL DEFAULT '';
                 CREATE TABLE media (
                   id TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL,
                   bytes BLOB NOT NULL, created INTEGER NOT NULL, unused_since INTEGER
                 );
                 CREATE TABLE document_media (
                   document TEXT NOT NULL, media TEXT NOT NULL,
                   PRIMARY KEY (document, media)
                 );
                 PRAGMA user_version=2;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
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

/// What an accepted upload did: whether the bytes were new on the server, and the usage of the
/// owner it counts against after it (design D6).
pub(crate) struct Put {
    pub(crate) new: bool,
    pub(crate) owner: String,
    pub(crate) usage: u64,
    pub(crate) quota: u64,
}

/// An image prepared by the server, ready to be stored (change `online-images`, design D5).
pub(crate) struct Media {
    pub(crate) id: String,
    pub(crate) mime: &'static str,
    pub(crate) bytes: Vec<u8>,
}

fn now_millis() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

impl Store {
    /// Stores `media` once and links it to `document` (design D5), within the quota of the
    /// owner of `document` (design D6): the check and the insert happen under the connection's
    /// lock, so that two uploads never both pass the last bytes of a quota.
    pub(crate) fn put_media(
        &self,
        document: &str,
        media: &Media,
        quota_of: impl Fn(&str) -> u64,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<Put, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let owner: String = tx
            .query_row(
                "SELECT owner FROM documents WHERE name = ?1",
                params![document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?
            .unwrap_or_default();
        // The images linked to a document of `owner`; a document without a row is the admin's.
        const OWNED: &str = "SELECT dm.media FROM document_media dm
             LEFT JOIN documents d ON d.name = dm.document
             WHERE COALESCE(d.owner, '') = ?1";
        let counted: bool = tx
            .query_row(
                &format!("SELECT EXISTS (SELECT 1 FROM ({OWNED}) WHERE media = ?2)"),
                params![owner, media.id],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let quota = quota_of(&owner);
        let usage: i64 = tx
            .query_row(
                &format!("SELECT COALESCE(SUM(size), 0) FROM media WHERE id IN ({OWNED})"),
                params![owner],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let usage = u64::try_from(usage).unwrap_or_default();
        let size = media.bytes.len() as u64;
        let after = if counted { usage } else { usage + size };
        if after > quota {
            return Ok(Err("quota-exceeded"));
        }
        // New bytes must leave the minimum free disk of the data directory (design D6).
        let known: bool = tx
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM media WHERE id = ?1)",
                params![media.id],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if !known && !room_for(size) {
            return Ok(Err("disk-low"));
        }
        let added = tx
            .execute(
                "INSERT OR IGNORE INTO media (id, mime, size, bytes, created)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    media.id,
                    media.mime,
                    media.bytes.len() as i64,
                    media.bytes,
                    now_millis()
                ],
            )
            .map_err(failed)?;
        tx.execute(
            "INSERT OR IGNORE INTO document_media (document, media) VALUES (?1, ?2)",
            params![document, media.id],
        )
        .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(Put {
            new: added == 1,
            owner,
            usage: after,
            quota,
        }))
    }

    /// The media type and the bytes of image `id`, if it is stored.
    pub(crate) fn media(&self, id: &str) -> std::io::Result<Option<(String, Vec<u8>)>> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.query_row(
            "SELECT mime, bytes FROM media WHERE id = ?1",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()
        .map_err(failed)
    }
}

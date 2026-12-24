//! The documents on disk (design D4): one SQLite file in the data directory, each document's
//! content the zstd-compressed JSON of its folded `Document`, with its last sequence number and the
//! author seeds given on it.

use std::collections::{BTreeMap, BTreeSet};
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

/// A guest or reader link of a document (change `guest-links`, design D1).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Link {
    /// `guest` or `reader`.
    pub(crate) kind: String,
    pub(crate) token: String,
    /// The ids of the shared pages.
    pub(crate) pages: Vec<String>,
}

/// An owner in the list of a document (change `co-owners`, design D3).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ListedOwner {
    pub(crate) id: i64,
    /// Empty for an account that never signed in.
    pub(crate) name: String,
    /// The account the document's images count against (design D4).
    pub(crate) creator: bool,
}

/// The database, one connection used from blocking tasks.
pub(crate) struct Store {
    conn: Mutex<Connection>,
    salt: Vec<u8>,
    /// The rhythm of the versions, in ms (change `document-versions`, design D1).
    pub(crate) version_interval_ms: i64,
    /// The most versions one document keeps (design D2).
    pub(crate) max_versions: usize,
}

/// A stored session with its owner (change `owner-auth`, design D4).
pub(crate) struct Session {
    pub(crate) owner: i64,
    pub(crate) csrf: String,
    pub(crate) email_hash: Vec<u8>,
    pub(crate) name: String,
    /// The provider of the sign-in that opened the session; `None` for an older row (change
    /// `privacy-reauth-retention`, design D2).
    pub(crate) provider: Option<String>,
    /// When its owner last entered its credentials at the provider, in Unix seconds; `None`,
    /// unknown (design D2).
    pub(crate) authenticated_at: Option<i64>,
}

fn failed(e: impl std::fmt::Display) -> std::io::Error {
    std::io::Error::other(e.to_string())
}

/// Creates the default folder of `owner` when it has none (change `board-folders`, design D2):
/// an id drawn like a board name, no name.
fn with_default_folder(conn: &Connection, owner: i64) -> std::io::Result<()> {
    let held: bool = conn
        .query_row(
            "SELECT EXISTS (SELECT 1 FROM folders WHERE owner_id = ?1 AND is_default = 1)",
            params![owner],
            |row| row.get(0),
        )
        .map_err(failed)?;
    if !held {
        conn.execute(
            "INSERT INTO folders (id, owner_id, name, is_default, created)
             VALUES (?1, ?2, NULL, 1, ?3)",
            params![crate::documents::drawn_name(), owner, now_millis()],
        )
        .map_err(failed)?;
    }
    Ok(())
}

/// A folder of an owner (change `board-folders`, design D2).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Folder {
    pub(crate) id: String,
    /// `None` for a default folder never named.
    pub(crate) name: Option<String>,
    pub(crate) default: bool,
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
        // Schema version 3 (change `owner-auth`, design D5): the salt of the address hashes, the
        // owners, their sign-in identities, their sessions and the owner lists of the documents.
        if version < 3 {
            let mut salt = [0u8; 32];
            getrandom::fill(&mut salt).expect("the random source of the OS");
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value BLOB NOT NULL);
                 CREATE TABLE IF NOT EXISTS owners (
                   id INTEGER PRIMARY KEY, email_hash BLOB NOT NULL UNIQUE,
                   name TEXT NOT NULL, created INTEGER NOT NULL
                 );
                 CREATE TABLE IF NOT EXISTS identities (
                   provider TEXT NOT NULL, subject TEXT NOT NULL, owner_id INTEGER NOT NULL,
                   PRIMARY KEY (provider, subject)
                 );
                 CREATE TABLE IF NOT EXISTS sessions (
                   token_hash BLOB PRIMARY KEY, owner_id INTEGER NOT NULL,
                   csrf TEXT NOT NULL, expires INTEGER NOT NULL
                 );
                 CREATE TABLE IF NOT EXISTS document_owners (
                   document TEXT NOT NULL, owner_id INTEGER NOT NULL, rank INTEGER NOT NULL,
                   PRIMARY KEY (document, owner_id)
                 );
                 PRAGMA user_version=3;",
            )
            .map_err(failed)?;
            conn.execute(
                "INSERT OR IGNORE INTO meta (key, value) VALUES ('email_salt', ?1)",
                params![salt.to_vec()],
            )
            .map_err(failed)?;
            conn.execute_batch("COMMIT;").map_err(failed)?;
        }
        // Schema version 4 (change `guest-links`, design D1): the guest and reader links of the
        // documents, their tokens kept in clear so that the Share dialog can copy them again.
        if version < 4 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS links (
                   document TEXT NOT NULL,
                   kind TEXT NOT NULL CHECK (kind IN ('guest', 'reader')),
                   token TEXT NOT NULL UNIQUE,
                   pages TEXT NOT NULL,
                   PRIMARY KEY (document, kind)
                 );
                 PRAGMA user_version=4;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 5 (change `documents-page`, design D1): the title of each document, read
        // by the list without decoding the document, and the time it was put in the trash.
        if version < 5 {
            conn.execute_batch(
                "BEGIN;
                 ALTER TABLE documents ADD COLUMN title TEXT NOT NULL DEFAULT '';
                 ALTER TABLE documents ADD COLUMN deleted INTEGER;
                 PRAGMA user_version=5;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 6 (change `document-versions`, design D2): the versions of the documents,
        // each the zstd frame of a document, its time (`time`) and when it was stored (`taken`).
        if version < 6 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS versions (
                   id INTEGER PRIMARY KEY, document TEXT NOT NULL, kind TEXT NOT NULL,
                   time INTEGER NOT NULL, taken INTEGER NOT NULL, seq INTEGER NOT NULL,
                   content BLOB NOT NULL
                 );
                 CREATE INDEX IF NOT EXISTS versions_document ON versions (document, taken);
                 CREATE INDEX IF NOT EXISTS versions_taken ON versions (taken);
                 PRAGMA user_version=6;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 7 (change `account-deletion-privacy`, design D3): the names of the boards
        // removed for good, so that a write taken before a removal never stores them again.
        if version < 7 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS removed_boards (name TEXT PRIMARY KEY);
                 PRAGMA user_version=7;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 8 (change `privacy-reauth-retention`, design D2): the provider of the
        // sign-in that opened each session and the time its owner last entered its credentials at
        // the provider (Unix seconds); both NULL for the rows of an older schema.
        if version < 8 {
            conn.execute_batch(
                "BEGIN;
                 ALTER TABLE sessions ADD COLUMN provider TEXT;
                 ALTER TABLE sessions ADD COLUMN authenticated_at INTEGER;
                 PRAGMA user_version=8;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 9 (change `personal-page-templates`, design D1): the personal templates
        // of the owners, each the checked `.ttufx` file as received with the fields of its listing.
        if version < 9 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS personal_templates (
                   id TEXT PRIMARY KEY,
                   owner_id INTEGER NOT NULL,
                   title TEXT NOT NULL,
                   page TEXT NOT NULL,
                   elements INTEGER NOT NULL,
                   images INTEGER NOT NULL,
                   sha256 TEXT NOT NULL,
                   bytes BLOB NOT NULL,
                   updated INTEGER NOT NULL
                 );
                 CREATE INDEX IF NOT EXISTS personal_templates_owner
                   ON personal_templates (owner_id);
                 PRAGMA user_version=9;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        // Schema version 10 (change `board-folders`, design D2): the folders of the owners and the
        // boards placed in a custom folder; a board without a row is in its creator's default
        // folder. Every existing owner gets its default folder, without a name.
        if version < 10 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS folders (
                   id TEXT PRIMARY KEY,
                   owner_id INTEGER NOT NULL,
                   name TEXT,
                   is_default INTEGER NOT NULL,
                   created INTEGER NOT NULL
                 );
                 CREATE UNIQUE INDEX IF NOT EXISTS folders_default
                   ON folders (owner_id) WHERE is_default = 1;
                 CREATE INDEX IF NOT EXISTS folders_owner ON folders (owner_id);
                 CREATE TABLE IF NOT EXISTS board_folders (
                   document TEXT PRIMARY KEY, folder TEXT NOT NULL
                 );
                 CREATE INDEX IF NOT EXISTS board_folders_folder ON board_folders (folder);",
            )
            .map_err(failed)?;
            let owners: Vec<i64> = {
                let mut statement = conn.prepare("SELECT id FROM owners").map_err(failed)?;
                statement
                    .query_map([], |row| row.get(0))
                    .map_err(failed)?
                    .collect::<Result<_, _>>()
                    .map_err(failed)?
            };
            for owner in owners {
                with_default_folder(&conn, owner)?;
            }
            // A list whose creator was removed gets as first owner its remaining owner placed
            // first (design D1); the account its images count against stays as it was.
            conn.execute(
                "UPDATE document_owners SET rank = 0
                 WHERE rank = (SELECT MIN(o.rank) FROM document_owners o
                               WHERE o.document = document_owners.document)
                 AND NOT EXISTS (SELECT 1 FROM document_owners o
                                 WHERE o.document = document_owners.document AND o.rank = 0)",
                [],
            )
            .map_err(failed)?;
            conn.execute_batch("PRAGMA user_version=10; COMMIT;")
                .map_err(failed)?;
        }
        // Schema version 11 (change `board-thumbnails`, design D3): one preview per board, with
        // the board revision it was computed for; a NULL `png` is a blank first page.
        if version < 11 {
            conn.execute_batch(
                "BEGIN;
                 CREATE TABLE IF NOT EXISTS thumbnails (
                   document TEXT PRIMARY KEY,
                   seq INTEGER NOT NULL,
                   png BLOB
                 );
                 PRAGMA user_version=11;
                 COMMIT;",
            )
            .map_err(failed)?;
        }
        let salt: Vec<u8> = conn
            .query_row(
                "SELECT value FROM meta WHERE key = 'email_salt'",
                [],
                |row| row.get(0),
            )
            .map_err(failed)?;
        Ok(Store {
            conn: Mutex::new(conn),
            salt,
            version_interval_ms: 86_400_000,
            max_versions: 20,
        })
    }

    /// The salt of the address hashes of this server (design D5).
    pub(crate) fn salt(&self) -> &[u8] {
        &self.salt
    }

    /// The owner of the address hash `email_hash`, created with `name` at its first sign-in, and
    /// the identity (`provider`, `subject`) linked to it (design D5): its id.
    pub(crate) fn owner_signed_in(
        &self,
        provider: &str,
        subject: &str,
        email_hash: &[u8],
        name: &str,
        given_name: Option<&str>,
    ) -> std::io::Result<i64> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        // The owner is the address (design D5): every identity of an address links to it.
        let known: Option<i64> = tx
            .query_row(
                "SELECT id FROM owners WHERE email_hash = ?1",
                params![email_hash],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        let owner = match known {
            Some(owner) => {
                // An account added to a list before its first sign-in takes the provider's name
                // now (change `co-owners`, design D1).
                tx.execute(
                    "UPDATE owners SET name = ?2 WHERE id = ?1 AND name = ''",
                    params![owner, name],
                )
                .map_err(failed)?;
                owner
            }
            None => {
                tx.execute(
                    "INSERT INTO owners (email_hash, name, created) VALUES (?1, ?2, ?3)",
                    params![email_hash, name, now_millis()],
                )
                .map_err(failed)?;
                tx.last_insert_rowid()
            }
        };
        tx.execute(
            "INSERT OR REPLACE INTO identities (provider, subject, owner_id) VALUES (?1, ?2, ?3)",
            params![provider, subject, owner],
        )
        .map_err(failed)?;
        // Its default folder, named by the given name of the latest sign-in that gives one
        // (change `board-folders`, design D2, D3).
        with_default_folder(&tx, owner)?;
        if let Some(given) = given_name {
            tx.execute(
                "UPDATE folders SET name = ?2 WHERE owner_id = ?1 AND is_default = 1",
                params![owner, given],
            )
            .map_err(failed)?;
        }
        tx.commit().map_err(failed)?;
        Ok(owner)
    }

    /// Stores a session of `owner` (design D4): the hash of its token, its CSRF token, the
    /// second it ends, the provider of its sign-in and the time of the credential entry at the
    /// provider, if known (change `privacy-reauth-retention`, design D2).
    pub(crate) fn create_session(
        &self,
        token_hash: &[u8],
        owner: i64,
        csrf: &str,
        expires: i64,
        provider: &str,
        authenticated_at: Option<i64>,
    ) -> std::io::Result<()> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "INSERT INTO sessions (token_hash, owner_id, csrf, expires, provider, authenticated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![token_hash, owner, csrf, expires, provider, authenticated_at],
        )
        .map_err(failed)?;
        Ok(())
    }

    /// Sets the time `owner` of the session `token_hash` last entered its credentials at the
    /// provider (change `privacy-reauth-retention`, design D4): only a stored, unexpired session
    /// of that owner changes. True when one did.
    pub(crate) fn refresh_session(
        &self,
        token_hash: &[u8],
        owner: i64,
        at: i64,
    ) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        let changed = conn
            .execute(
                "UPDATE sessions SET authenticated_at = ?3
                 WHERE token_hash = ?1 AND owner_id = ?2 AND expires > ?4",
                params![token_hash, owner, at, now_millis() / 1000],
            )
            .map_err(failed)?;
        Ok(changed == 1)
    }

    /// Removes the sessions past their end (design D4); the number removed.
    pub(crate) fn remove_expired_sessions(&self) -> std::io::Result<usize> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "DELETE FROM sessions WHERE expires <= ?1",
            params![now_millis() / 1000],
        )
        .map_err(failed)
    }

    /// True when `owner` may open `document` as owner (design D6): an owner of its list; for a
    /// document without a list, the admin entry's owner (`admin`, its address hash) when it was
    /// stored before owner accounts, else nobody; an unknown document is created with `owner`
    /// first in its list.
    pub(crate) fn claim(
        &self,
        document: &str,
        owner: i64,
        admin: Option<&[u8]>,
    ) -> std::io::Result<bool> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let listed: Vec<i64> = {
            let mut statement = tx
                .prepare("SELECT owner_id FROM document_owners WHERE document = ?1")
                .map_err(failed)?;
            statement
                .query_map(params![document], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        if !listed.is_empty() {
            return Ok(listed.contains(&owner));
        }
        let stored: Option<String> = tx
            .query_row(
                "SELECT owner FROM documents WHERE name = ?1",
                params![document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        let allowed = match stored {
            Some(old) if old.is_empty() => match admin {
                Some(hash) => {
                    tx.query_row(
                        "SELECT id FROM owners WHERE email_hash = ?1",
                        params![hash],
                        |row| row.get::<_, i64>(0),
                    )
                    .optional()
                    .map_err(failed)?
                        == Some(owner)
                }
                None => false,
            },
            Some(creator) => creator == owner.to_string(),
            None => {
                tx.execute(
                    "INSERT INTO document_owners (document, owner_id, rank) VALUES (?1, ?2, 0)",
                    params![document, owner],
                )
                .map_err(failed)?;
                true
            }
        };
        tx.commit().map_err(failed)?;
        Ok(allowed)
    }

    /// True when `owner` owns the stored `document` (change `guest-links`, design D2): an owner of
    /// its list, or for a document without a list stored before owner accounts, the admin entry's
    /// owner (`admin`); never for a document that is not stored.
    pub(crate) fn is_owner(
        &self,
        document: &str,
        owner: i64,
        admin: Option<&[u8]>,
    ) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        let listed: Vec<i64> = {
            let mut statement = conn
                .prepare("SELECT owner_id FROM document_owners WHERE document = ?1")
                .map_err(failed)?;
            statement
                .query_map(params![document], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        if !listed.is_empty() {
            return Ok(listed.contains(&owner));
        }
        let stored: Option<String> = conn
            .query_row(
                "SELECT owner FROM documents WHERE name = ?1",
                params![document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        Ok(match (stored, admin) {
            (Some(old), Some(hash)) if old.is_empty() => {
                conn.query_row(
                    "SELECT id FROM owners WHERE email_hash = ?1",
                    params![hash],
                    |row| row.get::<_, i64>(0),
                )
                .optional()
                .map_err(failed)?
                    == Some(owner)
            }
            _ => false,
        })
    }

    /// The owners of `document` in the order of its list (change `co-owners`, design D3).
    pub(crate) fn owners(&self, document: &str) -> std::io::Result<Vec<ListedOwner>> {
        let conn = self.conn.lock().map_err(failed)?;
        let stored: Option<String> = conn
            .query_row(
                "SELECT owner FROM documents WHERE name = ?1",
                params![document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        let creator: Option<i64> = stored.and_then(|o| o.parse().ok());
        let mut statement = conn
            .prepare(
                "SELECT o.id, o.name, d.rank FROM document_owners d
                 JOIN owners o ON o.id = d.owner_id
                 WHERE d.document = ?1 ORDER BY d.rank",
            )
            .map_err(failed)?;
        statement
            .query_map(params![document], |row| {
                let (id, name, rank): (i64, String, i64) = (row.get(0)?, row.get(1)?, row.get(2)?);
                Ok(ListedOwner {
                    id,
                    name,
                    creator: creator.map_or(rank == 0, |c| c == id),
                })
            })
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)
    }

    /// Adds the account of the address hash `email_hash` to the list of `document` (change
    /// `co-owners`, design D1), the account created without a name when the address never signed
    /// in; once only. A document stored without a list first gets its current owner at rank 0:
    /// the admin entry's account (`admin`, its address hash) for a document stored before owner
    /// accounts. False, changing nothing, when `caller` does not own the document.
    pub(crate) fn add_owner(
        &self,
        document: &str,
        caller: i64,
        email_hash: &[u8],
        admin: Option<&[u8]>,
    ) -> std::io::Result<bool> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let listed: Vec<i64> = {
            let mut statement = tx
                .prepare("SELECT owner_id FROM document_owners WHERE document = ?1")
                .map_err(failed)?;
            statement
                .query_map(params![document], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        if listed.is_empty() {
            let stored: Option<String> = tx
                .query_row(
                    "SELECT owner FROM documents WHERE name = ?1",
                    params![document],
                    |row| row.get(0),
                )
                .optional()
                .map_err(failed)?;
            let current: Option<i64> = match (stored, admin) {
                (Some(old), Some(hash)) if old.is_empty() => {
                    tx.execute(
                        "INSERT OR IGNORE INTO owners (email_hash, name, created) VALUES (?1, '', ?2)",
                        params![hash, now_millis()],
                    )
                    .map_err(failed)?;
                    let admin: i64 = tx
                        .query_row(
                            "SELECT id FROM owners WHERE email_hash = ?1",
                            params![hash],
                            |row| row.get(0),
                        )
                        .map_err(failed)?;
                    with_default_folder(&tx, admin)?;
                    Some(admin)
                }
                (Some(creator), _) => creator.parse().ok(),
                (None, _) => None,
            };
            if current != Some(caller) {
                return Ok(false);
            }
            tx.execute(
                "INSERT INTO document_owners (document, owner_id, rank) VALUES (?1, ?2, 0)",
                params![document, caller],
            )
            .map_err(failed)?;
        } else if !listed.contains(&caller) {
            return Ok(false);
        }
        tx.execute(
            "INSERT OR IGNORE INTO owners (email_hash, name, created) VALUES (?1, '', ?2)",
            params![email_hash, now_millis()],
        )
        .map_err(failed)?;
        // An account created by its address gets its default folder now (change
        // `board-folders`, design D2).
        let added: i64 = tx
            .query_row(
                "SELECT id FROM owners WHERE email_hash = ?1",
                params![email_hash],
                |row| row.get(0),
            )
            .map_err(failed)?;
        with_default_folder(&tx, added)?;
        tx.execute(
            "INSERT OR IGNORE INTO document_owners (document, owner_id, rank)
             SELECT ?1, o.id, (SELECT COALESCE(MAX(rank), -1) + 1 FROM document_owners
                               WHERE document = ?1)
             FROM owners o WHERE o.email_hash = ?2",
            params![document, email_hash],
        )
        .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(true)
    }

    /// Removes the account `id` from the list of `document` (change `co-owners`, design D2): the
    /// checks and the delete in one transaction. `forbidden` when `caller` is not in the list,
    /// `no-owner` when `id` is not, `last-owner` when it is the only owner.
    pub(crate) fn remove_owner(
        &self,
        document: &str,
        caller: i64,
        id: i64,
    ) -> std::io::Result<Result<(), &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let listed: Vec<i64> = {
            let mut statement = tx
                .prepare("SELECT owner_id FROM document_owners WHERE document = ?1")
                .map_err(failed)?;
            statement
                .query_map(params![document], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        if !listed.contains(&caller) {
            return Ok(Err("forbidden"));
        }
        if !listed.contains(&id) {
            return Ok(Err("no-owner"));
        }
        if listed.len() == 1 {
            return Ok(Err("last-owner"));
        }
        // The creator keeps carrying the document's images after its removal (design D4): it is
        // recorded as the stored owner when no snapshot did it yet, the document stored empty at
        // sequence 0 when it is not stored (the room's next snapshot replaces its content).
        let creator: bool = tx
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM document_owners
                 WHERE document = ?1 AND owner_id = ?2 AND rank = 0)",
                params![document, id],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if creator {
            let empty = board_model::patch::fold(Document::default());
            let json = serde_json::to_vec(&empty).map_err(failed)?;
            let content = zstd::encode_all(json.as_slice(), 3)?;
            tx.execute(
                "INSERT INTO documents (name, seq, seeds, content, updated, owner)
                 VALUES (?1, 0, '[]', ?2, ?3, ?4)
                 ON CONFLICT(name) DO UPDATE SET owner = excluded.owner WHERE documents.owner = ''",
                params![document, content, now_millis(), id.to_string()],
            )
            .map_err(failed)?;
        }
        tx.execute(
            "DELETE FROM document_owners WHERE document = ?1 AND owner_id = ?2",
            params![document, id],
        )
        .map_err(failed)?;
        if creator {
            // The remaining owner placed first becomes the first owner, and the board goes to its
            // default folder (change `board-folders`, design D1).
            tx.execute(
                "UPDATE document_owners SET rank = 0 WHERE document = ?1 AND owner_id = (
                   SELECT owner_id FROM document_owners WHERE document = ?1
                   ORDER BY rank LIMIT 1)",
                params![document],
            )
            .map_err(failed)?;
            tx.execute(
                "DELETE FROM board_folders WHERE document = ?1",
                params![document],
            )
            .map_err(failed)?;
        }
        tx.commit().map_err(failed)?;
        Ok(Ok(()))
    }

    /// The links of `document` (at most two, design D1).
    pub(crate) fn links(&self, document: &str) -> std::io::Result<Vec<Link>> {
        let conn = self.conn.lock().map_err(failed)?;
        let mut statement = conn
            .prepare("SELECT kind, token, pages FROM links WHERE document = ?1 ORDER BY kind")
            .map_err(failed)?;
        let rows: Vec<(String, String, String)> = statement
            .query_map(params![document], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)?;
        rows.into_iter()
            .map(|(kind, token, pages)| {
                Ok(Link {
                    kind,
                    token,
                    pages: serde_json::from_str(&pages).map_err(failed)?,
                })
            })
            .collect()
    }

    /// Sets the shared pages of the link `kind` of `document`, created with the token `token`
    /// when it does not exist (an existing link keeps its token): the link as stored.
    pub(crate) fn set_link(
        &self,
        document: &str,
        kind: &str,
        pages: &[String],
        token: &str,
    ) -> std::io::Result<Link> {
        let pages_json = serde_json::to_string(pages).map_err(failed)?;
        {
            let conn = self.conn.lock().map_err(failed)?;
            conn.execute(
                "INSERT INTO links (document, kind, token, pages) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT (document, kind) DO UPDATE SET pages = excluded.pages",
                params![document, kind, token, pages_json],
            )
            .map_err(failed)?;
        }
        self.links(document)?
            .into_iter()
            .find(|l| l.kind == kind)
            .ok_or_else(|| failed("the link was not stored"))
    }

    /// Adds the page `page` to the link `kind` of `document` (change `facilitation`, design D2),
    /// read and written in one transaction so that concurrent additions never lose a page; the
    /// token is kept. The link's pages as stored, `None` when the document has no such link.
    pub(crate) fn add_link_page(
        &self,
        document: &str,
        kind: &str,
        page: &str,
    ) -> std::io::Result<Option<Vec<String>>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let stored: Option<String> = tx
            .query_row(
                "SELECT pages FROM links WHERE document = ?1 AND kind = ?2",
                params![document, kind],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        let Some(stored) = stored else {
            return Ok(None);
        };
        let mut pages: Vec<String> = serde_json::from_str(&stored).map_err(failed)?;
        if !pages.iter().any(|p| p == page) {
            pages.push(page.to_owned());
            let pages_json = serde_json::to_string(&pages).map_err(failed)?;
            tx.execute(
                "UPDATE links SET pages = ?3 WHERE document = ?1 AND kind = ?2",
                params![document, kind, pages_json],
            )
            .map_err(failed)?;
        }
        tx.commit().map_err(failed)?;
        Ok(Some(pages))
    }

    /// Gives the link `kind` of `document` the new token `token`, its pages kept (change
    /// `guest-links`, design D6): the link as stored, `None` when the document has no such link.
    pub(crate) fn new_token(
        &self,
        document: &str,
        kind: &str,
        token: &str,
    ) -> std::io::Result<Option<Link>> {
        let changed = {
            let conn = self.conn.lock().map_err(failed)?;
            conn.execute(
                "UPDATE links SET token = ?3 WHERE document = ?1 AND kind = ?2",
                params![document, kind, token],
            )
            .map_err(failed)?
        };
        if changed == 0 {
            return Ok(None);
        }
        Ok(self.links(document)?.into_iter().find(|l| l.kind == kind))
    }

    /// Ends the session of the token hash `token_hash` (design D4).
    pub(crate) fn end_session(&self, token_hash: &[u8]) -> std::io::Result<()> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "DELETE FROM sessions WHERE token_hash = ?1",
            params![token_hash],
        )
        .map_err(failed)?;
        Ok(())
    }

    /// Stores the display name of `owner`.
    pub(crate) fn rename(&self, owner: i64, name: &str) -> std::io::Result<()> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "UPDATE owners SET name = ?2 WHERE id = ?1",
            params![owner, name],
        )
        .map_err(failed)?;
        Ok(())
    }

    /// The session of the token hash `token_hash`, if stored.
    pub(crate) fn session(&self, token_hash: &[u8]) -> std::io::Result<Option<Session>> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.query_row(
            "SELECT s.owner_id, s.csrf, o.email_hash, o.name, s.provider, s.authenticated_at
             FROM sessions s JOIN owners o ON o.id = s.owner_id
             WHERE s.token_hash = ?1 AND s.expires > ?2",
            params![token_hash, now_millis() / 1000],
            |row| {
                Ok(Session {
                    owner: row.get(0)?,
                    csrf: row.get(1)?,
                    email_hash: row.get(2)?,
                    name: row.get(3)?,
                    provider: row.get(4)?,
                    authenticated_at: row.get(5)?,
                })
            },
        )
        .optional()
        .map_err(failed)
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
        let row: Option<(i64, String, Vec<u8>, String)> = conn
            .query_row(
                "SELECT seq, seeds, content, title FROM documents WHERE name = ?1",
                params![name],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .optional()
            .map_err(failed)?;
        let Some((seq, seeds, content, title)) = row else {
            return Ok(None);
        };
        let text = zstd::decode_all(content.as_slice())?;
        let mut doc: Document = serde_json::from_slice(&text).map_err(failed)?;
        // The title lives in its column: the document JSON leaves it out (design D13).
        doc.meta.title = (!title.is_empty()).then_some(title);
        Ok(Some(Stored {
            seq: u64::try_from(seq).unwrap_or_default(),
            seeds: serde_json::from_str(&seeds).map_err(failed)?,
            doc,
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
        let title = stored.doc.meta.title.clone().unwrap_or_default();
        let mut conn = self.conn.lock().map_err(failed)?;
        let conn = conn.transaction().map_err(failed)?;
        // A board removed for good is never stored again by a write taken before its removal
        // (change `account-deletion-privacy`, design D3).
        if removed(&conn, name)? {
            return Ok(());
        }
        // The state it replaces becomes a daily version (change `document-versions`, design D1):
        // the stored zstd frame copied as is, never decoded.
        let replaced: Option<(i64, Vec<u8>, i64)> = conn
            .query_row(
                "SELECT seq, content, updated FROM documents WHERE name = ?1",
                params![name],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .optional()
            .map_err(failed)?;
        // The rhythm counts from when the newest version, of any kind, was taken (design D1).
        let newest: Option<i64> = conn
            .query_row(
                "SELECT MAX(taken) FROM versions WHERE document = ?1",
                params![name],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let due = newest.is_none_or(|taken| updated - taken > self.version_interval_ms);
        if let Some((seq, old, time)) = replaced
            && seq < stored.seq as i64
            && due
        {
            conn.execute(
                "INSERT INTO versions (document, kind, time, taken, seq, content)
                 VALUES (?1, 'daily', ?2, ?3, ?4, ?5)",
                params![name, time, updated, seq, old],
            )
            .map_err(failed)?;
            trim_versions(&conn, name, self.max_versions)?;
        }
        conn.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated, title)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(name) DO UPDATE SET
               seq = excluded.seq, seeds = excluded.seeds,
               content = excluded.content, updated = excluded.updated, title = excluded.title
             WHERE excluded.seq >= documents.seq",
            params![name, stored.seq as i64, seeds, content, updated, title],
        )
        .map_err(failed)?;
        // The creator of the document, first of its list, is the account its images count
        // against (change `owner-auth`, design D5).
        conn.execute(
            "UPDATE documents SET owner = (
               SELECT CAST(owner_id AS TEXT) FROM document_owners WHERE document = ?1 AND rank = 0)
             WHERE name = ?1 AND owner = '' AND EXISTS (
               SELECT 1 FROM document_owners WHERE document = ?1 AND rank = 0)",
            params![name],
        )
        .map_err(failed)?;
        // The images the document names count against its owner (design D5).
        for asset in named_assets(&stored.doc) {
            conn.execute(
                "INSERT OR IGNORE INTO document_media (document, media)
                 SELECT ?1, id FROM media WHERE id = ?2",
                params![name, asset],
            )
            .map_err(failed)?;
        }
        conn.commit().map_err(failed)
    }
}

impl Store {
    /// The document of version `id` of `document`, if `document` holds it (change
    /// `document-versions`, design D5).
    pub(crate) fn version(&self, document: &str, id: i64) -> std::io::Result<Option<Document>> {
        let content: Option<Vec<u8>> = {
            let conn = self.conn.lock().map_err(failed)?;
            conn.query_row(
                "SELECT content FROM versions WHERE id = ?1 AND document = ?2",
                params![id, document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?
        };
        let Some(content) = content else {
            return Ok(None);
        };
        let text = zstd::decode_all(content.as_slice())?;
        Ok(Some(serde_json::from_slice(&text).map_err(failed)?))
    }

    /// The versions of `document`, newest first: id, time and kind (design D4), never decoded.
    pub(crate) fn versions(&self, document: &str) -> std::io::Result<Vec<(i64, i64, String)>> {
        let conn = self.conn.lock().map_err(failed)?;
        let mut statement = conn
            .prepare(
                "SELECT id, time, kind FROM versions WHERE document = ?1
                 ORDER BY taken DESC, id DESC",
            )
            .map_err(failed)?;
        statement
            .query_map(params![document], |row| {
                Ok((row.get(0)?, row.get(1)?, row.get(2)?))
            })
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)
    }

    /// Removes the versions taken before `before` (ms since the epoch, change
    /// `document-versions`, design D3): the boards that lost some, with their counts.
    pub(crate) fn remove_versions_taken_before(
        &self,
        before: i64,
    ) -> std::io::Result<Vec<(String, i64)>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let expired: Vec<(String, i64)> = {
            let mut statement = tx
                .prepare(
                    "SELECT document, COUNT(*) FROM versions WHERE taken < ?1 GROUP BY document",
                )
                .map_err(failed)?;
            statement
                .query_map(params![before], |row| Ok((row.get(0)?, row.get(1)?)))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        tx.execute("DELETE FROM versions WHERE taken < ?1", params![before])
            .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(expired)
    }

    /// Stores `doc` at `seq` as a version of `document` of kind `kind`, taken now (design D5).
    pub(crate) fn add_version(
        &self,
        document: &str,
        kind: &str,
        doc: &Document,
        seq: u64,
    ) -> std::io::Result<i64> {
        let json = serde_json::to_vec(doc).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let now = now_millis();
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "INSERT INTO versions (document, kind, time, taken, seq, content)
             VALUES (?1, ?2, ?3, ?3, ?4, ?5)",
            params![document, kind, now, seq as i64, content],
        )
        .map_err(failed)?;
        let id = conn.last_insert_rowid();
        trim_versions(&conn, document, self.max_versions)?;
        Ok(id)
    }
}

/// Removes the versions of `document` beyond `max` (design D2): the oldest `before-restore`
/// versions first, then the oldest daily ones.
fn trim_versions(conn: &Connection, document: &str, max: usize) -> std::io::Result<()> {
    let held: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM versions WHERE document = ?1",
            params![document],
            |row| row.get(0),
        )
        .map_err(failed)?;
    let excess = held - i64::try_from(max).unwrap_or(i64::MAX);
    if excess > 0 {
        conn.execute(
            "DELETE FROM versions WHERE id IN (
               SELECT id FROM versions WHERE document = ?1
               ORDER BY kind = 'before-restore' DESC, taken, id LIMIT ?2)",
            params![document, excess],
        )
        .map_err(failed)?;
    }
    Ok(())
}

/// A board of the documents page (change `documents-page`, design D2).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Listed {
    pub(crate) name: String,
    pub(crate) title: String,
    /// The last change, in ms since the epoch.
    pub(crate) updated: i64,
    /// The time it was put in the trash, in ms since the epoch.
    pub(crate) deleted: Option<i64>,
    /// The folder of its creator it belongs to (change `board-folders`, design D4).
    pub(crate) folder: Option<Folder>,
    /// The display name of its creator (design D4).
    pub(crate) creator: String,
    /// The revision of its stored PNG preview (change `board-thumbnails`, design D3).
    pub(crate) thumbnail: Option<u64>,
}

/// The boards of an owner (design D2): its own, the ones shared with it, and its trash, each the
/// most recent first.
#[derive(Debug, Default)]
pub(crate) struct Boards {
    /// The folders of the owner, by creation time (change `board-folders`, design D4).
    pub(crate) folders: Vec<Folder>,
    pub(crate) mine: Vec<Listed>,
    pub(crate) shared: Vec<Listed>,
    pub(crate) trash: Vec<Listed>,
}

impl Store {
    /// The boards of `caller` (design D2): rank 0 of a list is its own, another rank shared with
    /// it; the boards stored before owner accounts are the admin's (`admin`, its address hash). A
    /// board joined but not written yet is listed with the time of now. No document is decoded.
    pub(crate) fn documents(&self, caller: i64, admin: Option<&[u8]>) -> std::io::Result<Boards> {
        let conn = self.conn.lock().map_err(failed)?;
        let now = now_millis();
        let row = |row: &rusqlite::Row| -> rusqlite::Result<(Listed, i64)> {
            Ok((
                Listed {
                    name: row.get(0)?,
                    title: row.get(1)?,
                    updated: row.get::<_, Option<i64>>(2)?.unwrap_or(now),
                    deleted: row.get(3)?,
                    folder: None,
                    creator: String::new(),
                    thumbnail: None,
                },
                row.get(4)?,
            ))
        };
        let mut rows: Vec<(Listed, i64)> = {
            let mut statement = conn
                .prepare(
                    "SELECT o.document, COALESCE(d.title, ''), d.updated, d.deleted, o.rank
                     FROM document_owners o LEFT JOIN documents d ON d.name = o.document
                     WHERE o.owner_id = ?1",
                )
                .map_err(failed)?;
            statement
                .query_map(params![caller], row)
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        let admin_id: Option<i64> = match admin {
            Some(hash) => conn
                .query_row(
                    "SELECT id FROM owners WHERE email_hash = ?1",
                    params![hash],
                    |row| row.get(0),
                )
                .optional()
                .map_err(failed)?,
            None => None,
        };
        if admin_id == Some(caller) {
            let mut statement = conn
                .prepare(
                    "SELECT d.name, d.title, d.updated, d.deleted, 0 FROM documents d
                     WHERE d.owner = '' AND NOT EXISTS (
                       SELECT 1 FROM document_owners o WHERE o.document = d.name)",
                )
                .map_err(failed)?;
            let old: Vec<(Listed, i64)> = statement
                .query_map([], row)
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?;
            rows.extend(old);
        }
        let mut boards = Boards::default();
        {
            let mut statement = conn
                .prepare(
                    "SELECT id, name, is_default FROM folders WHERE owner_id = ?1
                     ORDER BY created, rowid",
                )
                .map_err(failed)?;
            boards.folders = statement
                .query_map(params![caller], |row| {
                    Ok(Folder {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        default: row.get(2)?,
                    })
                })
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?;
        }
        for (listed, rank) in &mut rows {
            if listed.deleted.is_none() {
                let creator = if *rank == 0 {
                    Some(caller)
                } else {
                    creator_of(&conn, &listed.name)?
                };
                listed.folder = folder_of(&conn, &listed.name, creator)?;
                listed.thumbnail = conn
                    .query_row(
                        "SELECT seq FROM thumbnails WHERE document = ?1 AND png IS NOT NULL",
                        params![listed.name],
                        |row| row.get::<_, i64>(0),
                    )
                    .optional()
                    .map_err(failed)?
                    .map(|seq| u64::try_from(seq).unwrap_or_default());
                if let Some(creator) = creator {
                    listed.creator = conn
                        .query_row(
                            "SELECT name FROM owners WHERE id = ?1",
                            params![creator],
                            |row| row.get(0),
                        )
                        .optional()
                        .map_err(failed)?
                        .unwrap_or_default();
                }
            }
        }
        for (listed, rank) in rows {
            if listed.deleted.is_some() {
                boards.trash.push(listed);
            } else if rank == 0 {
                boards.mine.push(listed);
            } else {
                boards.shared.push(listed);
            }
        }
        boards
            .mine
            .sort_by(|a, b| b.updated.cmp(&a.updated).then(a.name.cmp(&b.name)));
        boards
            .shared
            .sort_by(|a, b| b.updated.cmp(&a.updated).then(a.name.cmp(&b.name)));
        boards
            .trash
            .sort_by(|a, b| b.deleted.cmp(&a.deleted).then(a.name.cmp(&b.name)));
        Ok(boards)
    }
}

impl Store {
    /// Stores the preview of `document` computed for revision `seq` (change `board-thumbnails`,
    /// design D3): `png`, or `None` for a blank first page. False (`stale`) when `seq` is beyond
    /// the board's revision `current` or below the stored preview's; nothing is changed then.
    pub(crate) fn put_thumbnail(
        &self,
        document: &str,
        seq: u64,
        png: Option<&[u8]>,
        current: u64,
    ) -> std::io::Result<bool> {
        if seq > current {
            return Ok(false);
        }
        let conn = self.conn.lock().map_err(failed)?;
        let changed = conn
            .execute(
                "INSERT INTO thumbnails (document, seq, png) VALUES (?1, ?2, ?3)
                 ON CONFLICT(document) DO UPDATE SET seq = excluded.seq, png = excluded.png
                 WHERE excluded.seq >= thumbnails.seq",
                params![document, seq as i64, png],
            )
            .map_err(failed)?;
        Ok(changed == 1)
    }

    /// Removes the preview of `document`, if any (change `board-thumbnails`, design D3).
    pub(crate) fn remove_thumbnail(&self, document: &str) -> std::io::Result<()> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "DELETE FROM thumbnails WHERE document = ?1",
            params![document],
        )
        .map_err(failed)?;
        Ok(())
    }

    /// The stored revision of `document`: 0 for a board never written.
    pub(crate) fn stored_seq(&self, document: &str) -> std::io::Result<u64> {
        let conn = self.conn.lock().map_err(failed)?;
        let seq: Option<i64> = conn
            .query_row(
                "SELECT seq FROM documents WHERE name = ?1",
                params![document],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        Ok(seq.map_or(0, |seq| u64::try_from(seq).unwrap_or_default()))
    }

    /// The stored PNG preview of `document` when it was computed for revision `seq`.
    pub(crate) fn thumbnail(&self, document: &str, seq: u64) -> std::io::Result<Option<Vec<u8>>> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.query_row(
            "SELECT png FROM thumbnails WHERE document = ?1 AND seq = ?2 AND png IS NOT NULL",
            params![document, seq as i64],
            |row| row.get(0),
        )
        .optional()
        .map_err(failed)
    }
}

/// The creator of `document` (change `board-folders`, design D1): the owner at rank 0 of its list.
fn creator_of(conn: &Connection, document: &str) -> std::io::Result<Option<i64>> {
    conn.query_row(
        "SELECT owner_id FROM document_owners WHERE document = ?1 AND rank = 0",
        params![document],
        |row| row.get(0),
    )
    .optional()
    .map_err(failed)
}

/// The folder `document` belongs to (design D2): its placement row, else the default folder of
/// its creator `creator`.
fn folder_of(
    conn: &Connection,
    document: &str,
    creator: Option<i64>,
) -> std::io::Result<Option<Folder>> {
    let folder = |row: &rusqlite::Row| -> rusqlite::Result<Folder> {
        Ok(Folder {
            id: row.get(0)?,
            name: row.get(1)?,
            default: row.get(2)?,
        })
    };
    let placed = conn
        .query_row(
            "SELECT f.id, f.name, f.is_default FROM board_folders b
             JOIN folders f ON f.id = b.folder WHERE b.document = ?1",
            params![document],
            folder,
        )
        .optional()
        .map_err(failed)?;
    if placed.is_some() {
        return Ok(placed);
    }
    let Some(creator) = creator else {
        return Ok(None);
    };
    conn.query_row(
        "SELECT id, name, is_default FROM folders WHERE owner_id = ?1 AND is_default = 1",
        params![creator],
        folder,
    )
    .optional()
    .map_err(failed)
}

/// `Ok` when `id` is a custom folder of `owner` (design D4): `not-found` when `owner` has no such
/// folder (another owner's answers the same), `default-folder` for its default folder.
fn custom_folder(
    conn: &Connection,
    owner: i64,
    id: &str,
) -> std::io::Result<Result<(), &'static str>> {
    let default: Option<bool> = conn
        .query_row(
            "SELECT is_default FROM folders WHERE id = ?1 AND owner_id = ?2",
            params![id, owner],
            |row| row.get(0),
        )
        .optional()
        .map_err(failed)?;
    Ok(match default {
        None => Err("not-found"),
        Some(true) => Err("default-folder"),
        Some(false) => Ok(()),
    })
}

impl Store {
    /// Stores the new folder `id` of `owner` named `name` (change `board-folders`, design D4),
    /// within `max` folders of `owner`, its default folder included (`too-many-folders`), counted
    /// in the write transaction; false, storing nothing, when a folder of that id exists.
    pub(crate) fn create_folder(
        &self,
        owner: i64,
        id: &str,
        name: &str,
        max: usize,
    ) -> std::io::Result<Result<bool, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let held: i64 = tx
            .query_row(
                "SELECT COUNT(*) FROM folders WHERE owner_id = ?1",
                params![owner],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if held as u64 >= max as u64 {
            return Ok(Err("too-many-folders"));
        }
        let added = tx
            .execute(
                "INSERT OR IGNORE INTO folders (id, owner_id, name, is_default, created)
                 VALUES (?1, ?2, ?3, 0, ?4)",
                params![id, owner, name, now_millis()],
            )
            .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(added == 1))
    }

    /// Renames the custom folder `id` of `owner` (design D4): `not-found` when `owner` has no
    /// such folder, `default-folder` for its default folder.
    pub(crate) fn rename_folder(
        &self,
        owner: i64,
        id: &str,
        name: &str,
    ) -> std::io::Result<Result<(), &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        if let Err(code) = custom_folder(&tx, owner, id)? {
            return Ok(Err(code));
        }
        tx.execute(
            "UPDATE folders SET name = ?2 WHERE id = ?1",
            params![id, name],
        )
        .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(()))
    }

    /// Deletes the custom folder `id` of `owner` and the placement rows of its boards, in the
    /// trash or not, in one transaction (design D2): its boards go back to the default folder. The
    /// number of boards returned, `not-found` or `default-folder` as `rename_folder`.
    pub(crate) fn delete_folder(
        &self,
        owner: i64,
        id: &str,
    ) -> std::io::Result<Result<usize, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        if let Err(code) = custom_folder(&tx, owner, id)? {
            return Ok(Err(code));
        }
        let returned = tx
            .execute("DELETE FROM board_folders WHERE folder = ?1", params![id])
            .map_err(failed)?;
        tx.execute("DELETE FROM folders WHERE id = ?1", params![id])
            .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(returned))
    }

    /// The creator of `document` (design D1): the owner at rank 0 of its list; for a board
    /// stored before owner accounts, the admin entry's account (`admin`, its address hash).
    pub(crate) fn creator(
        &self,
        document: &str,
        admin: Option<&[u8]>,
    ) -> std::io::Result<Option<i64>> {
        let conn = self.conn.lock().map_err(failed)?;
        if let Some(creator) = creator_of(&conn, document)? {
            return Ok(Some(creator));
        }
        let old: bool = conn
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM documents d WHERE d.name = ?1 AND d.owner = ''
                 AND NOT EXISTS (SELECT 1 FROM document_owners o WHERE o.document = d.name))",
                params![document],
                |row| row.get(0),
            )
            .map_err(failed)?;
        match (old, admin) {
            (true, Some(hash)) => conn
                .query_row(
                    "SELECT id FROM owners WHERE email_hash = ?1",
                    params![hash],
                    |row| row.get(0),
                )
                .optional()
                .map_err(failed),
            _ => Ok(None),
        }
    }

    /// Puts `document` in the folder `folder` of `owner` (design D2): a custom folder writes its
    /// placement row, the default folder deletes it. False, changing nothing, when `owner` has no
    /// folder `folder`.
    pub(crate) fn move_board(
        &self,
        document: &str,
        owner: i64,
        folder: &str,
    ) -> std::io::Result<bool> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let default: Option<bool> = tx
            .query_row(
                "SELECT is_default FROM folders WHERE id = ?1 AND owner_id = ?2",
                params![folder, owner],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        match default {
            None => return Ok(false),
            Some(true) => {
                tx.execute(
                    "DELETE FROM board_folders WHERE document = ?1",
                    params![document],
                )
                .map_err(failed)?;
            }
            Some(false) => {
                tx.execute(
                    "INSERT OR REPLACE INTO board_folders (document, folder) VALUES (?1, ?2)",
                    params![document, folder],
                )
                .map_err(failed)?;
            }
        }
        tx.commit().map_err(failed)?;
        Ok(true)
    }
}

impl Store {
    /// Stores the new board `name` holding `doc` at sequence 0 with the author seeds `seeds`,
    /// whose only owner is `owner` (design D4, D5), in one transaction; false, storing nothing,
    /// when a board of that name exists.
    pub(crate) fn create_board(
        &self,
        name: &str,
        owner: i64,
        doc: &Document,
        seeds: &[String],
    ) -> std::io::Result<bool> {
        let json = serde_json::to_vec(doc).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let seeds = serde_json::to_string(seeds).map_err(failed)?;
        let title = doc.meta.title.clone().unwrap_or_default();
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let taken: bool = tx
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM documents WHERE name = ?1)
                     OR EXISTS (SELECT 1 FROM document_owners WHERE document = ?1)",
                params![name],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if taken {
            return Ok(false);
        }
        tx.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated, owner, title)
             VALUES (?1, 0, ?2, ?3, ?4, ?5, ?6)",
            params![name, seeds, content, now_millis(), owner.to_string(), title],
        )
        .map_err(failed)?;
        tx.execute(
            "INSERT INTO document_owners (document, owner_id, rank) VALUES (?1, ?2, 0)",
            params![name, owner],
        )
        .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(true)
    }
}

/// An image of an imported file, stored as the file declares it (change `online-import-export`).
#[derive(Clone)]
pub(crate) struct Imported {
    pub(crate) id: String,
    pub(crate) mime: String,
    pub(crate) bytes: Vec<u8>,
}

impl Store {
    /// Stores the imported board `name` holding `doc` at sequence 0 without seeds, whose only
    /// owner is `owner`, with its images `media` linked to it, in one transaction (change
    /// `online-import-export`, design D1); false, storing nothing, when a board of that name
    /// exists.
    pub(crate) fn import_board(
        &self,
        name: &str,
        owner: i64,
        doc: &Document,
        media: &[Imported],
        quota_of: impl Fn(&[u8]) -> u64,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<bool, &'static str>> {
        let json = serde_json::to_vec(doc).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let title = doc.meta.title.clone().unwrap_or_default();
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let taken: bool = tx
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM documents WHERE name = ?1)
                     OR EXISTS (SELECT 1 FROM document_owners WHERE document = ?1)",
                params![name],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if taken {
            return Ok(Ok(false));
        }
        // The images not yet counted against the caller count now, within its quota; the bytes
        // new on the server must leave the minimum free disk (design D1).
        let account = owner.to_string();
        let hash: Vec<u8> = tx
            .query_row(
                "SELECT email_hash FROM owners WHERE id = ?1",
                params![owner],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let usage: i64 = tx
            .query_row(
                &format!("SELECT COALESCE(SUM(size), 0) FROM media WHERE id IN ({OWNED})"),
                params![account],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let (mut added, mut new) = (0u64, 0u64);
        for image in media {
            let counted: bool = tx
                .query_row(
                    &format!("SELECT EXISTS (SELECT 1 FROM ({OWNED}) WHERE media = ?2)"),
                    params![account, image.id],
                    |row| row.get(0),
                )
                .map_err(failed)?;
            let known: bool = tx
                .query_row(
                    "SELECT EXISTS (SELECT 1 FROM media WHERE id = ?1)",
                    params![image.id],
                    |row| row.get(0),
                )
                .map_err(failed)?;
            let size = image.bytes.len() as u64;
            if !counted {
                added += size;
            }
            if !known {
                new += size;
            }
        }
        if u64::try_from(usage).unwrap_or_default() + added > quota_of(&hash) {
            return Ok(Err("quota-exceeded"));
        }
        if new > 0 && !room_for(new) {
            return Ok(Err("disk-full"));
        }
        tx.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated, owner, title)
             VALUES (?1, 0, '[]', ?2, ?3, ?4, ?5)",
            params![name, content, now_millis(), owner.to_string(), title],
        )
        .map_err(failed)?;
        tx.execute(
            "INSERT INTO document_owners (document, owner_id, rank) VALUES (?1, ?2, 0)",
            params![name, owner],
        )
        .map_err(failed)?;
        for image in media {
            tx.execute(
                "INSERT OR IGNORE INTO media (id, mime, size, bytes, created)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    image.id,
                    image.mime,
                    image.bytes.len() as i64,
                    image.bytes,
                    now_millis()
                ],
            )
            .map_err(failed)?;
            tx.execute(
                "INSERT OR IGNORE INTO document_media (document, media) VALUES (?1, ?2)",
                params![name, image.id],
            )
            .map_err(failed)?;
        }
        tx.commit().map_err(failed)?;
        Ok(Ok(true))
    }
}

/// The images linked to a document whose account is `?1` (its stored owner, which a removed
/// creator keeps (change `board-folders`, design D1), else its creator, first of its owner list;
/// `''` is the admin's).
const OWNED: &str = "SELECT dm.media FROM document_media dm
     WHERE COALESCE(
       NULLIF((SELECT d.owner FROM documents d WHERE d.name = dm.document), ''),
       (SELECT CAST(o.owner_id AS TEXT) FROM document_owners o
        WHERE o.document = dm.document AND o.rank = 0), '') = ?1";

/// `quota-exceeded` when the images of `source` not yet counted against `caller` would take its
/// usage beyond its quota (`quota_of` its address hash), read in `tx` (design D5).
fn copy_fits(
    tx: &rusqlite::Transaction,
    source: &str,
    caller: i64,
    quota_of: impl Fn(&[u8]) -> u64,
) -> std::io::Result<Result<(), &'static str>> {
    let account = caller.to_string();
    let hash: Vec<u8> = tx
        .query_row(
            "SELECT email_hash FROM owners WHERE id = ?1",
            params![caller],
            |row| row.get(0),
        )
        .map_err(failed)?;
    let usage: i64 = tx
        .query_row(
            &format!("SELECT COALESCE(SUM(size), 0) FROM media WHERE id IN ({OWNED})"),
            params![account],
            |row| row.get(0),
        )
        .map_err(failed)?;
    let added: i64 = tx
        .query_row(
            &format!(
                "SELECT COALESCE(SUM(size), 0) FROM media WHERE id IN
                   (SELECT media FROM document_media WHERE document = ?2)
                 AND id NOT IN ({OWNED})"
            ),
            params![account, source],
            |row| row.get(0),
        )
        .map_err(failed)?;
    let after = u64::try_from(usage + added).unwrap_or_default();
    Ok(if after > quota_of(&hash) {
        Err("quota-exceeded")
    } else {
        Ok(())
    })
}

impl Store {
    /// Stores the copy `name` of `source` holding `doc` with the author seeds `seeds` (design D5):
    /// sequence 0, `caller` alone in its list, the image links of `source`, no link; within the
    /// quota of `caller` (`quota_of` its address hash), checked in the same transaction. False,
    /// storing nothing, when a board of that name exists.
    pub(crate) fn duplicate_board(
        &self,
        source: &str,
        name: &str,
        caller: i64,
        doc: &Document,
        seeds: &[String],
        quota_of: impl Fn(&[u8]) -> u64,
    ) -> std::io::Result<Result<bool, &'static str>> {
        let json = serde_json::to_vec(doc).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let seeds = serde_json::to_string(seeds).map_err(failed)?;
        let title = doc.meta.title.clone().unwrap_or_default();
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        if let Err(code) = copy_fits(&tx, source, caller, quota_of)? {
            return Ok(Err(code));
        }
        let taken: bool = tx
            .query_row(
                "SELECT EXISTS (SELECT 1 FROM documents WHERE name = ?1)
                     OR EXISTS (SELECT 1 FROM document_owners WHERE document = ?1)",
                params![name],
                |row| row.get(0),
            )
            .map_err(failed)?;
        if taken {
            return Ok(Ok(false));
        }
        tx.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated, owner, title)
             VALUES (?1, 0, ?2, ?3, ?4, ?5, ?6)",
            params![
                name,
                seeds,
                content,
                now_millis(),
                caller.to_string(),
                title
            ],
        )
        .map_err(failed)?;
        tx.execute(
            "INSERT INTO document_owners (document, owner_id, rank) VALUES (?1, ?2, 0)",
            params![name, caller],
        )
        .map_err(failed)?;
        tx.execute(
            "INSERT OR IGNORE INTO document_media (document, media)
             SELECT ?1, media FROM document_media WHERE document = ?2",
            params![name, source],
        )
        .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(true))
    }
}

impl Store {
    /// True when `document` is in the trash (design D6).
    pub(crate) fn in_trash(&self, document: &str) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.query_row(
            "SELECT EXISTS (SELECT 1 FROM documents WHERE name = ?1 AND deleted IS NOT NULL)",
            params![document],
            |row| row.get(0),
        )
        .map_err(failed)
    }

    /// Takes `document` out of the trash (design D6); false when it is not in the trash.
    pub(crate) fn restore(&self, document: &str) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        let changed = conn
            .execute(
                "UPDATE documents SET deleted = NULL WHERE name = ?1 AND deleted IS NOT NULL",
                params![document],
            )
            .map_err(failed)?;
        Ok(changed == 1)
    }

    /// Removes `document` for good (design D7): its rows of `documents`, `document_owners`,
    /// `links`, `document_media`, `versions`, `board_folders` and `thumbnails`, in one transaction; nothing when it is no longer in the trash
    /// (a Restore landed after the check of the caller).
    pub(crate) fn remove_board(&self, document: &str) -> std::io::Result<()> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let trashed = tx
            .execute(
                "DELETE FROM documents WHERE name = ?1 AND deleted IS NOT NULL",
                params![document],
            )
            .map_err(failed)?;
        if trashed == 0 {
            return Ok(());
        }
        tx.execute(
            "INSERT OR IGNORE INTO removed_boards (name) VALUES (?1)",
            params![document],
        )
        .map_err(failed)?;
        for table in [
            "DELETE FROM document_owners WHERE document = ?1",
            "DELETE FROM links WHERE document = ?1",
            "DELETE FROM document_media WHERE document = ?1",
            // Its versions go with it (change `document-versions`, design D2).
            "DELETE FROM versions WHERE document = ?1",
            // And its placement in a folder (change `board-folders`, design D2).
            "DELETE FROM board_folders WHERE document = ?1",
            // And its preview (change `board-thumbnails`, design D3).
            "DELETE FROM thumbnails WHERE document = ?1",
        ] {
            tx.execute(table, params![document]).map_err(failed)?;
        }
        tx.commit().map_err(failed)
    }

    /// The boards put in the trash before `before` (ms since the epoch, design D7).
    pub(crate) fn trashed_before(&self, before: i64) -> std::io::Result<Vec<String>> {
        let conn = self.conn.lock().map_err(failed)?;
        let mut statement = conn
            .prepare("SELECT name FROM documents WHERE deleted IS NOT NULL AND deleted < ?1")
            .map_err(failed)?;
        statement
            .query_map(params![before], |row| row.get(0))
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)
    }

    /// Puts `document` in the trash now (design D6); a board never written is stored empty first.
    pub(crate) fn trash(&self, document: &str) -> std::io::Result<()> {
        let empty = board_model::patch::fold(Document::default());
        let json = serde_json::to_vec(&empty).map_err(failed)?;
        let content = zstd::encode_all(json.as_slice(), 3)?;
        let now = now_millis();
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute(
            "INSERT INTO documents (name, seq, seeds, content, updated, deleted)
             VALUES (?1, 0, '[]', ?2, ?3, ?3)
             ON CONFLICT(name) DO UPDATE SET deleted = excluded.deleted",
            params![document, content, now],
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
    /// owner of `document` (design D6), given its address hash: the check and the insert happen under the connection's
    /// lock, so that two uploads never both pass the last bytes of a quota.
    pub(crate) fn put_media(
        &self,
        document: &str,
        media: &Media,
        quota_of: impl Fn(&str, Option<&[u8]>) -> u64,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<Put, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        // A board removed for good after the upload was authorised takes no image (change
        // `account-deletion-privacy`, design D3).
        if removed(&tx, document)? {
            return Ok(Err("removed"));
        }
        // The account of a document is its stored owner, which a removed creator keeps (change
        // `board-folders`, design D1), else its creator, first of its owner list (change
        // `owner-auth`, design D5); `''` is the admin's.
        let owner: String = tx
            .query_row(
                "SELECT COALESCE(
                   NULLIF((SELECT owner FROM documents WHERE name = ?1), ''),
                   (SELECT CAST(owner_id AS TEXT) FROM document_owners
                    WHERE document = ?1 AND rank = 0), '')",
                params![document],
                |row| row.get(0),
            )
            .map_err(failed)?;
        // The images linked to a document of `owner`; a document without a row is the admin's.
        const OWNED: &str = "SELECT dm.media FROM document_media dm
             WHERE COALESCE(
               NULLIF((SELECT d.owner FROM documents d WHERE d.name = dm.document), ''),
               (SELECT CAST(o.owner_id AS TEXT) FROM document_owners o
                WHERE o.document = dm.document AND o.rank = 0), '') = ?1";
        let counted: bool = tx
            .query_row(
                &format!("SELECT EXISTS (SELECT 1 FROM ({OWNED}) WHERE media = ?2)"),
                params![owner, media.id],
                |row| row.get(0),
            )
            .map_err(failed)?;
        let hash: Option<Vec<u8>> = if owner.is_empty() {
            None
        } else {
            tx.query_row(
                "SELECT email_hash FROM owners WHERE id = CAST(?1 AS INTEGER)",
                params![owner],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?
        };
        let quota = quota_of(&owner, hash.as_deref());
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

    /// The assets named by every stored document, by document name (design D7).
    pub(crate) fn stored_assets(&self) -> std::io::Result<Vec<(String, BTreeSet<String>)>> {
        let rows: Vec<(String, Vec<u8>)> = {
            let conn = self.conn.lock().map_err(failed)?;
            let mut statement = conn
                .prepare("SELECT name, content FROM documents")
                .map_err(failed)?;
            statement
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        let mut out = Vec::with_capacity(rows.len());
        for (name, content) in rows {
            let text = zstd::decode_all(content.as_slice())?;
            let doc: Document = serde_json::from_slice(&text).map_err(failed)?;
            out.push((name, named_assets(&doc)));
        }
        Ok(out)
    }

    /// The assets named by the versions of every document, by document name (change
    /// `document-versions`, design D3).
    pub(crate) fn version_assets(&self) -> std::io::Result<Vec<(String, BTreeSet<String>)>> {
        let rows: Vec<(String, Vec<u8>)> = {
            let conn = self.conn.lock().map_err(failed)?;
            let mut statement = conn
                .prepare("SELECT document, content FROM versions")
                .map_err(failed)?;
            statement
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        let mut out = Vec::with_capacity(rows.len());
        for (name, content) in rows {
            let text = zstd::decode_all(content.as_slice())?;
            let doc: Document = serde_json::from_slice(&text).map_err(failed)?;
            out.push((name, named_assets(&doc)));
        }
        Ok(out)
    }

    /// One pass of the collection (design D7), given the assets each document names: marks the
    /// unnamed images, clears the mark of the named ones, removes the images unnamed for at least
    /// `grace_millis` with their links, and the links of documents that no longer name an image
    /// named elsewhere. The removed images, with their sizes.
    pub(crate) fn collect(
        &self,
        named: &BTreeMap<String, BTreeSet<String>>,
        grace_millis: i64,
    ) -> std::io::Result<Vec<(String, i64)>> {
        let everywhere: BTreeSet<&String> = named.values().flatten().collect();
        let now = now_millis();
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let media: Vec<(String, i64, Option<i64>)> = {
            let mut statement = tx
                .prepare("SELECT id, size, unused_since FROM media")
                .map_err(failed)?;
            statement
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        let mut removed = Vec::new();
        for (id, size, unused_since) in media {
            if everywhere.contains(&id) {
                if unused_since.is_some() {
                    tx.execute(
                        "UPDATE media SET unused_since = NULL WHERE id = ?1",
                        params![id],
                    )
                    .map_err(failed)?;
                }
                continue;
            }
            let since = unused_since.unwrap_or(now);
            if unused_since.is_none() {
                tx.execute(
                    "UPDATE media SET unused_since = ?2 WHERE id = ?1",
                    params![id, now],
                )
                .map_err(failed)?;
            }
            if now - since >= grace_millis {
                tx.execute("DELETE FROM media WHERE id = ?1", params![id])
                    .map_err(failed)?;
                tx.execute("DELETE FROM document_media WHERE media = ?1", params![id])
                    .map_err(failed)?;
                removed.push((id, size));
            }
        }
        // A document that no longer names an image named elsewhere stops counting it.
        let links: Vec<(String, String)> = {
            let mut statement = tx
                .prepare("SELECT document, media FROM document_media")
                .map_err(failed)?;
            statement
                .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        for (document, media) in links {
            let names = named.get(&document).is_some_and(|n| n.contains(&media));
            if !names && everywhere.contains(&media) {
                tx.execute(
                    "DELETE FROM document_media WHERE document = ?1 AND media = ?2",
                    params![document, media],
                )
                .map_err(failed)?;
            }
        }
        tx.commit().map_err(failed)?;
        Ok(removed)
    }
}

/// The assets the shapes of `doc` name, on every page (design D7).
pub(crate) fn named_assets(doc: &Document) -> BTreeSet<String> {
    doc.shapes
        .iter()
        .chain(doc.pages.iter().flat_map(|p| p.shapes.iter()))
        .filter_map(|s| s.asset.clone())
        .collect()
}

/// True when board `name` was removed for good (change `account-deletion-privacy`, design D3).
fn removed(conn: &rusqlite::Connection, name: &str) -> std::io::Result<bool> {
    conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM removed_boards WHERE name = ?1)",
        params![name],
        |row| row.get(0),
    )
    .map_err(failed)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The trash keeps a board for a configured time › A board restored before its removal is kept
    #[test]
    fn the_trash_keeps_a_board_for_a_configured_time_a_board_restored_before_its_removal_is_kept() {
        let dir = std::env::temp_dir().join(format!(
            "ttufx-store-restored-{}-{}",
            std::process::id(),
            now_millis()
        ));
        std::fs::create_dir_all(&dir).expect("a data directory");
        let store = Store::open(&dir).expect("a store");
        let stored = Stored {
            seq: 0,
            seeds: Vec::new(),
            doc: Document::default(),
        };
        store.save("a", &stored).expect("a saved");
        store.trash("a").expect("a in the trash");
        // A Restore lands between the check of the trash and the removal.
        assert!(store.restore("a").expect("a restored"));
        store.remove_board("a").expect("a removal");
        assert!(
            store.load("a").expect("a load").is_some(),
            "a is still stored"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    fn removed_store(label: &str) -> (std::path::PathBuf, Store) {
        let dir = std::env::temp_dir().join(format!(
            "ttufx-store-{label}-{}-{}",
            std::process::id(),
            now_millis()
        ));
        std::fs::create_dir_all(&dir).expect("a data directory");
        let store = Store::open(&dir).expect("a store");
        assert!(
            store
                .create_board("a", 1, &Document::default(), &[])
                .expect("a created")
        );
        store.trash("a").expect("a in the trash");
        store.remove_board("a").expect("a removed");
        (dir, store)
    }

    /// An owner deletes its account › A board owned alone is removed with its versions and links
    ///
    /// A snapshot taken before the removal and written after it (the room's write runs outside
    /// the room's lock) never stores the board again.
    #[test]
    fn an_owner_deletes_its_account_a_board_owned_alone_is_removed_with_its_versions_and_links_a_late_snapshot_stores_nothing()
     {
        let (dir, store) = removed_store("late-snapshot");
        let late = Stored {
            seq: 3,
            seeds: Vec::new(),
            doc: Document::default(),
        };
        store.save("a", &late).expect("the late write");
        assert!(
            store.load("a").expect("a load").is_none(),
            "a is stored again"
        );
        let conn = store.conn.lock().expect("the connection");
        let owners: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM document_owners WHERE document = 'a'",
                [],
                |row| row.get(0),
            )
            .expect("the owner list");
        assert_eq!(owners, 0, "a has an owner list again");
        drop(conn);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// An owner deletes its account › The images of the removed boards are collected
    ///
    /// An upload checked before the removal and stored after it links nothing to the board.
    #[test]
    fn an_owner_deletes_its_account_the_images_of_the_removed_boards_are_collected_a_late_upload_stores_nothing()
     {
        let (dir, store) = removed_store("late-upload");
        let media = Media {
            id: "0".repeat(64),
            mime: "image/png",
            bytes: vec![1, 2, 3],
        };
        let _ = store
            .put_media("a", &media, |_, _| u64::MAX, |_| true)
            .expect("the late upload");
        let conn = store.conn.lock().expect("the connection");
        let linked: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM document_media WHERE document = 'a'",
                [],
                |row| row.get(0),
            )
            .expect("the image links");
        assert_eq!(linked, 0, "an image is linked to the removed board");
        let held: i64 = conn
            .query_row("SELECT COUNT(*) FROM media", [], |row| row.get(0))
            .expect("the images");
        assert_eq!(held, 0, "the image is stored");
        drop(conn);
        let _ = std::fs::remove_dir_all(&dir);
    }
}

/// The boards of an account (change `account-deletion-privacy`, design D3): those whose list
/// holds only it, and those whose list holds another account too.
#[derive(Debug, Default)]
pub(crate) struct AccountBoards {
    pub(crate) alone: Vec<String>,
    pub(crate) shared: Vec<String>,
}

impl Store {
    /// Ends every session of `owner` (change `account-deletion-privacy`, design D3, step 1).
    pub(crate) fn end_sessions(&self, owner: i64) -> std::io::Result<()> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.execute("DELETE FROM sessions WHERE owner_id = ?1", params![owner])
            .map_err(failed)?;
        Ok(())
    }

    /// The boards whose owner list holds `owner`, in one read (design D3, step 2): owned alone or
    /// shared with another account; for the admin entry's account (`admin`, its address hash)
    /// also the boards stored before owner accounts, owned alone.
    pub(crate) fn account_boards(
        &self,
        owner: i64,
        admin: Option<&[u8]>,
    ) -> std::io::Result<AccountBoards> {
        let conn = self.conn.lock().map_err(failed)?;
        let admin_id: Option<i64> = match admin {
            Some(hash) => conn
                .query_row(
                    "SELECT id FROM owners WHERE email_hash = ?1",
                    params![hash],
                    |row| row.get(0),
                )
                .optional()
                .map_err(failed)?,
            None => None,
        };
        let mut statement = conn
            .prepare(
                "SELECT d.document, (SELECT COUNT(*) FROM document_owners o
                                     WHERE o.document = d.document)
                 FROM document_owners d WHERE d.owner_id = ?1 ORDER BY d.document",
            )
            .map_err(failed)?;
        let listed: Vec<(String, i64)> = statement
            .query_map(params![owner], |row| Ok((row.get(0)?, row.get(1)?)))
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)?;
        let mut boards = AccountBoards::default();
        if admin_id == Some(owner) {
            let mut statement = conn
                .prepare(
                    "SELECT d.name FROM documents d WHERE d.owner = '' AND NOT EXISTS (
                       SELECT 1 FROM document_owners o WHERE o.document = d.name)
                     ORDER BY d.name",
                )
                .map_err(failed)?;
            let old: Vec<String> = statement
                .query_map([], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?;
            boards.alone.extend(old);
        }
        for (name, owners) in listed {
            if owners == 1 {
                boards.alone.push(name);
            } else {
                boards.shared.push(name);
            }
        }
        Ok(boards)
    }

    /// Forgets the account `owner` in one transaction (design D3, step 3): its rows of the owner
    /// lists, its folders and the placements in them, its personal templates, its identities, its
    /// sessions left and its owner row.
    pub(crate) fn forget_owner(&self, owner: i64) -> std::io::Result<()> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        // The boards it created and still owns with others, and those it created and left
        // (design D6).
        let led: Vec<String> = {
            let mut statement = tx
                .prepare(
                    "SELECT d.document FROM document_owners d WHERE d.owner_id = ?1 AND d.rank = 0
                     AND EXISTS (SELECT 1 FROM document_owners o
                                 WHERE o.document = d.document AND o.owner_id <> ?1)
                     UNION
                     SELECT name FROM documents WHERE owner = ?2",
                )
                .map_err(failed)?;
            statement
                .query_map(params![owner, owner.to_string()], |row| row.get(0))
                .map_err(failed)?
                .collect::<Result<_, _>>()
                .map_err(failed)?
        };
        tx.execute(
            "DELETE FROM document_owners WHERE owner_id = ?1",
            params![owner],
        )
        .map_err(failed)?;
        // The remaining owner of the lowest rank becomes the first owner, and the account its
        // images count against.
        for document in &led {
            tx.execute(
                "UPDATE document_owners SET rank = 0 WHERE document = ?1 AND owner_id = (
                   SELECT owner_id FROM document_owners WHERE document = ?1
                   ORDER BY rank LIMIT 1)
                 AND NOT EXISTS (SELECT 1 FROM document_owners
                                 WHERE document = ?1 AND rank = 0)",
                params![document],
            )
            .map_err(failed)?;
            tx.execute(
                "UPDATE documents SET owner = (
                   SELECT CAST(owner_id AS TEXT) FROM document_owners
                   WHERE document = ?1 AND rank = 0)
                 WHERE name = ?1 AND owner = ?2 AND EXISTS (
                   SELECT 1 FROM document_owners WHERE document = ?1 AND rank = 0)",
                params![document, owner.to_string()],
            )
            .map_err(failed)?;
        }
        for statement in [
            // The boards it leaves to others go to the default folder of their new first owner,
            // and its folders go (change `board-folders`, design D5).
            "DELETE FROM board_folders WHERE folder IN (SELECT id FROM folders WHERE owner_id = ?1)",
            "DELETE FROM folders WHERE owner_id = ?1",
            // Its personal templates (change `personal-page-templates`, design D7).
            "DELETE FROM personal_templates WHERE owner_id = ?1",
            "DELETE FROM identities WHERE owner_id = ?1",
            "DELETE FROM sessions WHERE owner_id = ?1",
            "DELETE FROM owners WHERE id = ?1",
        ] {
            tx.execute(statement, params![owner]).map_err(failed)?;
        }
        tx.commit().map_err(failed)
    }
}

/// A personal template as its listing gives it (change `personal-page-templates`, design D3).
pub(crate) struct PersonalTemplate {
    pub(crate) id: String,
    pub(crate) title: String,
    pub(crate) page: String,
    pub(crate) elements: i64,
    pub(crate) images: i64,
    pub(crate) sha256: String,
    pub(crate) updated: i64,
}

/// A checked template file and the fields of its listing (design D1, D4).
#[derive(Clone)]
pub(crate) struct TemplateFile {
    pub(crate) page: String,
    pub(crate) elements: usize,
    pub(crate) images: usize,
    pub(crate) sha256: String,
    pub(crate) bytes: Vec<u8>,
}

impl Store {
    /// The personal templates of `owner`, the most recently changed first (design D3).
    pub(crate) fn personal_templates(&self, owner: i64) -> std::io::Result<Vec<PersonalTemplate>> {
        let conn = self.conn.lock().map_err(failed)?;
        let mut statement = conn
            .prepare(
                "SELECT id, title, page, elements, images, sha256, updated FROM personal_templates
                 WHERE owner_id = ?1 ORDER BY updated DESC, rowid DESC",
            )
            .map_err(failed)?;
        statement
            .query_map(params![owner], |row| {
                Ok(PersonalTemplate {
                    id: row.get(0)?,
                    title: row.get(1)?,
                    page: row.get(2)?,
                    elements: row.get(3)?,
                    images: row.get(4)?,
                    sha256: row.get(5)?,
                    updated: row.get(6)?,
                })
            })
            .map_err(failed)?
            .collect::<Result<_, _>>()
            .map_err(failed)
    }

    /// Stores the new personal template `id` of `owner` titled `title` holding `file` (design
    /// D1), within `max` templates of `owner` (`too-many-templates`) and when `room_for` the size
    /// of the file (`disk-full`), checked in the write transaction (design D4); false, storing
    /// nothing, when a template of that id exists.
    pub(crate) fn add_personal_template(
        &self,
        id: &str,
        owner: i64,
        title: &str,
        file: &TemplateFile,
        max: usize,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<bool, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        if let Err(code) = personal_room(&tx, owner, max)? {
            return Ok(Err(code));
        }
        if !room_for(file.bytes.len() as u64) {
            return Ok(Err("disk-full"));
        }
        let added = tx
            .execute(
                "INSERT OR IGNORE INTO personal_templates
                   (id, owner_id, title, page, elements, images, sha256, bytes, updated)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    id,
                    owner,
                    title,
                    file.page,
                    file.elements as i64,
                    file.images as i64,
                    file.sha256,
                    file.bytes,
                    now_millis()
                ],
            )
            .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(added == 1))
    }
}

/// `Err("too-many-templates")` when `owner` already holds `max` personal templates (design D4).
fn personal_room(
    conn: &rusqlite::Connection,
    owner: i64,
    max: usize,
) -> std::io::Result<Result<(), &'static str>> {
    let held: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM personal_templates WHERE owner_id = ?1",
            params![owner],
            |row| row.get(0),
        )
        .map_err(failed)?;
    Ok(if held as u64 >= max as u64 {
        Err("too-many-templates")
    } else {
        Ok(())
    })
}

impl Store {
    /// The bytes of the personal template `id` of `owner`, if any (design D3, D5).
    pub(crate) fn personal_template_bytes(
        &self,
        owner: i64,
        id: &str,
    ) -> std::io::Result<Option<Vec<u8>>> {
        let conn = self.conn.lock().map_err(failed)?;
        conn.query_row(
            "SELECT bytes FROM personal_templates WHERE id = ?1 AND owner_id = ?2",
            params![id, owner],
            |row| row.get(0),
        )
        .optional()
        .map_err(failed)
    }

    /// Replaces the file of the personal template `id` of `owner` by `file`, its title kept and
    /// its time set (design D3), when `room_for` the size of the file (`disk-full`, design D4);
    /// false when `owner` has no such template (design D5).
    pub(crate) fn replace_personal_template(
        &self,
        owner: i64,
        id: &str,
        file: &TemplateFile,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<bool, &'static str>> {
        let conn = self.conn.lock().map_err(failed)?;
        if !room_for(file.bytes.len() as u64) {
            return Ok(Err("disk-full"));
        }
        let changed = conn
            .execute(
                "UPDATE personal_templates SET page = ?2, elements = ?3, images = ?4,
                   sha256 = ?5, bytes = ?6, updated = ?7
                 WHERE id = ?1 AND owner_id = ?8",
                params![
                    id,
                    file.page,
                    file.elements as i64,
                    file.images as i64,
                    file.sha256,
                    file.bytes,
                    now_millis(),
                    owner
                ],
            )
            .map_err(failed)?;
        Ok(Ok(changed == 1))
    }

    /// Sets the title of the personal template `id` of `owner` (design D3); false when `owner`
    /// has none (design D5).
    pub(crate) fn rename_personal_template(
        &self,
        owner: i64,
        id: &str,
        title: &str,
    ) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        let changed = conn
            .execute(
                "UPDATE personal_templates SET title = ?2 WHERE id = ?1 AND owner_id = ?3",
                params![id, title, owner],
            )
            .map_err(failed)?;
        Ok(changed == 1)
    }

    /// Stores a copy of the personal template `id` of `owner` as its new template `copy` titled
    /// `title` (design D3), within `max` templates of `owner` (`too-many-templates`, design D4)
    /// and when `room_for` the size of the file (`disk-full`): `None` when `owner` has no
    /// template `id` (design D5), false when `copy` exists.
    pub(crate) fn duplicate_personal_template(
        &self,
        id: &str,
        copy: &str,
        owner: i64,
        title: &str,
        max: usize,
        room_for: impl Fn(u64) -> bool,
    ) -> std::io::Result<Result<Option<bool>, &'static str>> {
        let mut conn = self.conn.lock().map_err(failed)?;
        let tx = conn.transaction().map_err(failed)?;
        let size: Option<i64> = tx
            .query_row(
                "SELECT length(bytes) FROM personal_templates WHERE id = ?1 AND owner_id = ?2",
                params![id, owner],
                |row| row.get(0),
            )
            .optional()
            .map_err(failed)?;
        let Some(size) = size else {
            return Ok(Ok(None));
        };
        if let Err(code) = personal_room(&tx, owner, max)? {
            return Ok(Err(code));
        }
        if !room_for(size.max(0) as u64) {
            return Ok(Err("disk-full"));
        }
        let added = tx
            .execute(
                "INSERT OR IGNORE INTO personal_templates
                   (id, owner_id, title, page, elements, images, sha256, bytes, updated)
                 SELECT ?2, ?3, ?4, page, elements, images, sha256, bytes, ?5
                 FROM personal_templates WHERE id = ?1 AND owner_id = ?3",
                params![id, copy, owner, title, now_millis()],
            )
            .map_err(failed)?;
        tx.commit().map_err(failed)?;
        Ok(Ok(Some(added == 1)))
    }

    /// Removes the personal template `id` of `owner` for good (design D3); false when `owner`
    /// has none (design D5).
    pub(crate) fn delete_personal_template(&self, owner: i64, id: &str) -> std::io::Result<bool> {
        let conn = self.conn.lock().map_err(failed)?;
        let removed = conn
            .execute(
                "DELETE FROM personal_templates WHERE id = ?1 AND owner_id = ?2",
                params![id, owner],
            )
            .map_err(failed)?;
        Ok(removed == 1)
    }
}

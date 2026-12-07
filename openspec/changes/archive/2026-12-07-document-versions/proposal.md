# Proposal

## Why

An online board is edited live by a whole workshop (decisions 0101, 0107): one bad moment (a page deleted, a board cleared, a guest's mass move) is relayed to everyone and written within seconds, and undo only touches each author's own gestures (0105). The server keeps no backup (banner of 0114). The owner decided on 2026-12-02 (issue #242) to give owners a safety net that fits the server's small disk budget: daily versions they can restore.

## What Changes

- The server keeps **at most one version per document per day** (rhythm `version_interval_seconds` of its configuration, default 86 400 s): when it writes a document whose newest version was taken longer ago than the rhythm (or which has none), it first stores the state it is about to replace as a version, dated with the time that state was written; rhythm and retention count from when the version was taken. A document that does not change gets no version. A version is the document only, compressed with zstd like the stored document; images are not copied (they are stored once, by hash, and stay kept while a version names them).
- Versions are **kept 7 days** (`version_retention_seconds`, default 604 800 s), removed by the existing collection pass, and at most `max_versions_per_document` (default 20) per document, the oldest `before-restore` versions removed first, so repeated restores never push out the daily ones (with the defaults a document holds at most 8 daily versions).
- An owner sees the **list of versions** of a board (date and time, newest first, a version made by a restore marked "Before restore") from a new **Versions** button of each board on the documents page, and can **restore** one: the restored state becomes the current document for everyone connected, sent as one patch of the server, and the state before the restore becomes a version too. The title of the board is kept.
- **Guests and readers never see versions**: both routes need an owner session (decision 0111), its CSRF token and the server's origin; link tokens are refused. Both routes are rate-limited per owner account (`max_version_requests_per_minute`, default 30, answered 429 `rate-limited`), and a restore is refused below the minimum free disk (507 `disk-low`).
- A restore is not an undo step (it is made by the server from the documents page, outside every board history); the way back is restoring the "Before restore" version.
- A board deleted for good (by its owner or purged from the trash) loses its versions; a duplicated or imported board starts without versions.

## Capabilities

### New Capabilities

- `document-versions`: daily versions of an online document, their retention, their list and their restore by an owner.

### Modified Capabilities

- `sync-server`: the four version fields of the configuration file; images named by a version are not collected.
- `i18n`: the Versions dialog in both languages.

## Impact

- `crates/board-server`: table `versions` (schema version 6), `store.save` takes the daily version in its transaction, the collection pass removes expired versions and counts the images versions name, `remove_board` removes them; new module `versions.rs` with `GET /board/{name}/versions` and `POST /board/{name}/versions/{id}/restore`; a per-account rate limiter in `Hub`; four configuration fields and their lines in `board-server.example.toml`. No new crate, no new dependency; `board-server` still never uses `board-core`.
- `crates/board-model`: a pure function `patch::replacing(current, target, base) -> Patch` (data only, beside `fold` and `apply`), so that the server sends a restore as one ordinary patch.
- Page: `src/app/collab/versions.ts` (the only caller of the new routes), a Versions dialog in `src/app/documents/`, dictionaries, `src/layering.test.ts`.
- The desktop app and local `.ttufx` files are untouched; no `HostAdapter` change; the file format is unchanged.

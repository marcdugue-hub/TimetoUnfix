# Design

## Context

See proposal.md. State after `sync-server` (0107), `online-images` (0109), `owner-auth` (0111), `guest-links` (0112), `documents-page` (0114) and `online-import-export` (0115):

- `board-server` keeps each board in table `documents` (`name`, `seq`, `seeds`, `content` = zstd of the folded `board_model::Document` JSON, `updated` in ms, `title` column, `deleted`, `owner`), schema `user_version` 5. A room is written by `lib.rs::write` (`store.save`) at most once per `snapshot_seconds`, at unload and at stop; `save` never replaces a higher `seq`.
- Images are stored once in `media` and linked to documents in `document_media` for the quota; `media::collect` runs every `media_gc_seconds`, reads `store.stored_assets()` plus the assets of the rooms in memory, and removes images unnamed for `media_grace_seconds`.
- `session::owner_request(hub, headers, board, origin_required)` checks session, `X-CSRF-Token`, `Origin`, then the owner list; `documents.rs` adds `in-trash` (400). A change of an open board by a route is a patch of the server (`documents::rename`: `validate`, `room.accept`, `room.broadcast("server", …)`, `changed`, then `write` at once).
- The HTTP routes have no rate limit today; only the WebSocket messages do (token bucket per connection, `max_messages_per_second`).
- Undo online only takes back the author's own steps; a remote patch overtakes the own steps it changes, which undo and redo then skip (specs `live-sync`, `undo-redo`, decision 0105).

## Goals / Non-Goals

**Goals:** one version per document per rhythm when it changes, kept for the retention and within a count; list and restore by an owner only; the restore reaches everyone as one patch and is itself reversible (the state before it becomes a version); every limit in the configuration; images never copied; compute stays trivial on the server (no rendering, no thumbnail).

**Non-Goals:** previewing a version (no thumbnail, no read-only open); restoring one page or some shapes only; versions of local `.ttufx` files on the desktop; naming or pinning a version; downloading a version as a file; a Versions control inside the board page.

## Decisions

### D1. When a version is taken: before the first write after the rhythm

In `store.save`, in one transaction: when the stored row exists, its `seq` is lower than the new one, and the newest version of the document, of any kind, was **taken** more than `version_interval_seconds` ago (or there is none), the stored `content`, `seq` and `updated` are first copied into `versions` as a `daily` version, then the row is replaced. A version has two times: `time`, the `updated` of the state it holds (what the list shows: the board as it was then), and `taken`, the moment it was stored. The rhythm (this decision) and the retention (D3) count from `taken`, never from `time`: a board untouched for ten days and changed today gets one version dated ten days ago, kept seven days from today, and its second write of the day takes no second version (counting from `time` would take one at each of the next writes and expire the version at the next collection pass). So a version is "the board as it was before the first change of the day": the safety net the owner asked for. A document that is never written again gets no new version; a fresh document gets its first version at its second write.

Rejected: a sweep task every `version_interval_seconds` that copies every changed document. It needs a timer that survives restarts (a server restarted daily would never reach the interval), touches every document at once, and versions the state after the changes rather than before. Capturing in `save` needs no timer and no extra read (the old content is a row read in the same transaction, no decode).

"Per day" is read as "per rhythm of `version_interval_seconds`", a sliding interval, not a calendar day (no time zone on the server). With the default rhythm a document gets at most one version per 24 hours, and only on days it changes; the versions drift later from day to day (each counts from the previous one's first write), which keeps "at most one a day" without a clock or a time zone. The brief's "one snapshot per day of a document that changed that day" is honoured in count; what the snapshot holds (the state before the day's first change rather than the state at the end of the day) is a choice left to the owner (Choices made without the owner).

### D2. Storage

Schema version 6: `CREATE TABLE versions (id INTEGER PRIMARY KEY, document TEXT NOT NULL, kind TEXT NOT NULL, time INTEGER NOT NULL, taken INTEGER NOT NULL, seq INTEGER NOT NULL, content BLOB NOT NULL)` and indexes on `(document, taken)` and `(taken)`. `content` is the stored zstd frame copied as is (D1) or the zstd of the folded document (a `before-restore`, D5). No seeds (a restore keeps the room's seeds, so ids stay unique, see 0107), no title (D6), no image bytes. After an insert, the versions of the document beyond `max_versions_per_document` are deleted: the oldest `before-restore` versions first, then, only if none is left beyond the count, the oldest `daily` ones (by `taken`). So repeated restores (up to 30 a minute under D7) cannot push the week of daily versions out: with the defaults a document holds at most 8 daily versions (7 days of retention / 1 day of rhythm, plus the one taken on the edge), well under 20, and the cap only bites on `before-restore` versions or on a configuration whose retention holds more rhythms than the cap (then the cap wins, documented in the example file). `remove_board` deletes the versions of the board in its transaction, so a board deleted forever by its owner or purged from the trash (`documents::purge`) loses them; a future deletion of an owner account must remove its boards through `remove_board` (no such route exists today). A board in the trash keeps its versions until it is purged (restoring it from the trash brings them back). `duplicate_board` and `import_board` copy none.

### D3. Retention and images

`media::collect` first calls `store.remove_versions_taken_before(now - version_retention_seconds)` (by `taken`, D1) (logging `versions-expired` with the board and count), then reads the assets: `stored_assets` adds, under each document's name, the assets its remaining versions name (decoded the same way as the documents). So an image a version names stays stored, stays counted against the document's creator (its `document_media` link is kept, as the document "names" it), and becomes collectable after the version expires and the grace delay passes. The cost is one more decode per version per collection pass (hourly by default; at most 20 versions per document).

### D4. The list route

`GET /board/{name}/versions`, in new `crates/board-server/src/versions.rs`. Order of checks (as 0114 D2): `owner_request(…, origin_required = false)` → 403 `forbidden`; the rate limit (D7) → 429 `rate-limited`; `in_trash` → 400 `in-trash`; then `{"versions":[{"id","time","kind"}]}` newest first (`time` in ms since the epoch), `Cache-Control: no-store`. No content is decoded. A link token never passes `owner_request`: guests and readers never get the list. Origin is optional, as for `GET /board/{name}/document` (a GET changes nothing).

### D5. The restore route

`POST /board/{name}/versions/{id}/restore`: `owner_request(…, origin_required = true)` → 403; rate limit → 429; `in_trash` → 400; the version of `id` held by `name` (else 404 `no-version`, the same answer for an id of another board, so ids of other boards are not revealed); free disk of the data directory below `min_free_disk_gb` → 507 `disk-low` (a restore writes two documents); the version's document checked with `validate` against `max_shapes_per_document` → 400 `too-many-shapes`. Then, under the room lock when the board is loaded (else on the stored row, in `spawn_blocking`):

1. the current state (room document, or stored row) is stored as a `before-restore` version with `time` and `taken` now;
2. the target is the version's document with the current title and the current document properties (D6);
3. loaded: `patch = board_model::patch::replacing(&room.doc, &target, room.seq)`, `room.accept`, `room.broadcast("server", seq, &patch)`, `changed`, then `write` at once (as `rename`); not loaded: `stored.doc = target`, `seq + 1`, `save`. The before-restore version is stored before the change, so a failure of the change leaves an extra version and no lost state.

Answer 200 `{}`; log `version-restored` (board, version id; no title). The write that follows the restore takes no daily version: D1 counts the fresh `before-restore` version as the newest one, which already holds the state it would copy.

### D6. `patch::replacing` in `board-model`

The server cannot use `board-core` (layering). A restore is sent as one ordinary patch so that every page applies it with the code it already has (no new message type, no reload). New pure function `board_model::patch::replacing(current: &Document, target: &Document, base: u64) -> Patch` on folded documents, data only like `fold` and `apply`: for each page of `target` held by `current`: `delete` of the shapes and `ungroup` of the groups it no longer holds, `put` of every shape with its `index`, `group` of every group, `pageRename`, `pageBackground`; `pageCreate` of the pages only in `target`; `pageDelete` of the pages only in `current` (after the creates, so that a page always remains); `pageMove` to the order of `target`; `slides`, `documentColors`, `settings`; no `properties` op (title, author, description and language are kept: they are what the documents page shows, not workshop content). Its law, tested in `board-model`: `apply(current, replacing(current, target)) == target` for documents that share, add and remove pages, shapes, groups, locks and settings. The patch has no `author`; pages apply it as a remote patch, so it never enters any history (spec `document-versions`, "A restore is not an undo step"; the owner's own steps it overtakes are skipped, spec `undo-redo`).

A whole-document patch may exceed `max_message_bytes`; that limit applies to messages the server receives, not to what it sends, so a restore is never cut. The pages already apply page operations of any size.

### D7. Rate limit of the version routes

A fixed one-minute window per owner account in `Hub` (`Mutex<HashMap<i64, (Instant, u32)>>`, an entry reset when its minute has passed, entries older than a minute dropped at each count): both routes count against `max_version_requests_per_minute`. Checked after the owner check, so an anonymous request cannot use up an owner's budget, and before any database work beyond the owner check.

### D8. Configuration

Four fields in `Config`, each with its default and its line in `crates/board-server/board-server.example.toml`: `version_interval_seconds` (86 400), `version_retention_seconds` (604 800), `max_versions_per_document` (20), `max_version_requests_per_minute` (30). The minimum free disk is the existing `min_free_disk_gb`.

### D9. The page

- `src/app/collab/versions.ts` (new, the only page module naming `/versions`): `readVersions(name)` → `{versions}` or a code; `restoreVersion(name, id)` → `null` or a code; same fetch, CSRF and `credentials: 'same-origin'` as `documents.ts`.
- `src/app/documents/VersionsDialog.tsx` (new): opened by a Versions button on each board of My boards and Shared with me (not the trash); lists the versions, newest first, each with `Intl.DateTimeFormat(language, {dateStyle: 'medium', timeStyle: 'short'})` of its time, "Before restore" for `before-restore`, a Restore button; `window.confirm` before restoring (as Delete); after a restore "Version restored." and the list read again; a refused restore or list reads "The version could not be restored." / "The versions could not be read." (a 429 reads "Too many requests. Try again in a minute."). Language of the browser (0114 D10). Keys `versions.*` in `src/i18n/en.ts` and `fr.ts`.
- The board page is unchanged: no Versions control for anyone, so a guest or reader page holds none (the route refusal is the right, the absence the UI).
- No `HostAdapter` function: versions exist only online; the desktop and local files are untouched.

### D10. No undo step, and the way back

AGENTS.md makes one user gesture one undoable step. The restore is the exception, for these reasons: it is made on the documents page, which has no board history (0114 D9), by the server, which holds no history of anyone; its patch has no author, and online undo only takes back the author's own steps (0105), so no board page could own it; making it undoable from the owner's board would need the server to keep a per-author inverse of the whole document and would also take back the guests' changes made after it. The way back is the `before-restore` version (D5): restoring it gives back the state before the restore, and that restore itself stores a new `before-restore` version, so an owner can go back and forth. Tests: the server scenario "A restore is not an undo step › The before-restore version gives back the state before the restore" and the e2e scenario "… › Undo after a restore leaves the restored state" (Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z on the owner's board).

### D11. Layering

No new crate, no new dependency. `board-server` uses `board-model` (`patch::replacing`, `apply`, `validate` through its own module) and still never `board-core`; `board-model` stays data only (a pure function over its types, no clock, no random). `board-core` is untouched (no clock added). `src/layering.test.ts`: only `src/app/collab/versions.ts` names `/versions`; `src/app/documents/` makes no network call (it gets the calls as props or imports from `src/app/collab/`, as today).

### D12. Tests

Server first, each scenario with its Red in new `crates/board-server/tests/versions.rs` (`cargo test -p board-server --test versions`), with the helpers of `tests/common` (signed-in owners, joins, links, media, the database read directly for the version rows); configuration in `tests/config.rs`; the image collection scenarios in `tests/media.rs`; the law of `replacing` in `crates/board-model` (`cargo test -p board-model --test replacing`, scenario "The restore patch turns the current document into the version"). Time-based scenarios use intervals of 1 second, like the media collection tests. Then the page in new `e2e/document-versions.spec.ts` on a server of its own (`startSignedIn`, which gains extra configuration lines), with `version_interval_seconds = 1` and `snapshot_seconds = 1` so that a version exists after two writes two seconds apart. Test addresses use `example.test` only.

### Choices made without the owner (the brief was silent)

- The version holds the state before the first change of a rhythm (D1), not the state at a fixed hour nor at the end of the day. Consequence the owner should weigh: on a board created and filled during one workshop, the only version of that day is the state after its first write (nearly empty); the safety net covers the days before, not the hours of the same workshop.
- Setting the title of a new board is a write (D1): a new board titled from the documents page already holds one version, its untitled empty state. The e2e board "without versions" is therefore a copy (a duplicate starts without versions, D2).
- The rhythm is a sliding interval, not a calendar day (D1).
- A cap of 20 versions per document (D2, `before-restore` versions removed first so that restores never push out the daily ones) and 30 version requests per minute per owner (D7), so that repeated restores cannot fill the disk or load the server; both configurable.
- The Versions dialog lives on the documents page only (D9), not on the board page.
- A restore keeps the title and document properties (D6) and the version list shows a "Before restore" mark besides date and time.
- A restore is refused below the minimum free disk (D5), rather than restoring without keeping the state before it.

## Risks / Trade-offs

- [A guest edits during the restore] → the restore patch is numbered like any other; a later guest patch applies on top (last writer wins), as for any concurrent change.
- [A whole-document patch for a large board] → sent once to each participant; bounded by `max_shapes_per_document` and the queue of each participant (`queue_per_participant`).
- [Versions use disk] → zstd, no images, at most `max_versions_per_document` per document, 7 days; the free disk minimum still guards restores and uploads.
- [The daily version is taken on the write path] → one row copy inside the existing transaction; no decode.

## Migration Plan

Schema version 6 adds `versions`; existing databases get the table empty. New optional configuration fields with defaults. Decision record `docs/decisions/0118-document-versions.md` and its row in `docs/decisions/README.md`, written during apply.

## Open Questions

- Should owners also reach Versions from the board page (a menu entry of the online board)? Left out to keep the board page unchanged; easy to add later on the same routes.

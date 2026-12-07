# 0118 - Document versions: one version per rhythm, kept a week, restored by an owner for everyone

**Status**: Proposed (owner's decisions of issue #242, 2026-12-02; change `document-versions`). Builds on 0102 (the board server), 0105 (online undo), 0107 (images on the server), 0111 (owner sign-in), 0112 (guest and reader links) and 0114 (documents page).

## Context

A bad workshop moment (a page wiped, a board scrambled) must be recoverable, within the small disk budget of the server. The owner asked for one compressed snapshot per day of a document that changed, images not copied, kept 7 days, configurable; an owner sees the list (date, time) and restores one for everyone connected, the state before the restore becoming a version too; guests and readers see no versions.

## Decision

- **D1. When a version is taken**: in `store.save`, in the write's transaction, before the first write after the rhythm (`version_interval_seconds`, a sliding interval counted from when the newest version was *taken*, not a calendar day), the stored row is copied as a `daily` version. A version is "the board as it was before the first change of the rhythm"; no timer, no extra decode.
- **D2. Storage**: table `versions` (schema version 6): the stored zstd frame as is, no seeds, no title, no image bytes. At most `max_versions_per_document`, `before-restore` versions removed first, so repeated restores never push out the daily ones. A board removed for good loses its versions; a duplicate or an import starts without any.
- **D3. Retention and images**: each collection pass first removes the versions taken before `version_retention_seconds`, then reads the assets the documents *and their versions* name, so an image a version names stays stored until the version expires.
- **D4. List**: `GET /board/{name}/versions`, owners only (403 otherwise), rate-limited, refused in the trash; `{versions: [{id, time, kind}]}` newest first, `Cache-Control: no-store`.
- **D5. Restore**: `POST /board/{name}/versions/{id}/restore`, owner with origin, rate-limited, refused in the trash, 404 `no-version` for a version of another board, 507 `disk-low` below `min_free_disk_gb`, 400 `too-many-shapes` beyond the shape limit. The current state is first stored as a `before-restore` version, then the version (with the current title and properties) becomes the document: on an open board as one patch of the server sent to everyone and written at once, on a closed board in storage.
- **D6. `board_model::patch::replacing`**: a pure function that turns a folded document into another as one ordinary patch (pages, shapes, groups, slides, colours, settings; never the properties), so pages apply a restore with the code they have.
- **D7. Rate limit**: a one-minute window per owner account, `max_version_requests_per_minute`, shared by both routes, checked after the owner check.
- **D8. Configuration**: `version_interval_seconds` (86 400), `version_retention_seconds` (604 800), `max_versions_per_document` (20), `max_version_requests_per_minute` (30), in `board-server.example.toml`.
- **D9. The page**: `src/app/collab/versions.ts` is the only module naming `/versions` (`src/layering.test.ts`); a Versions button on each board of My boards and Shared with me opens `src/app/documents/VersionsDialog.tsx`: the versions newest first, date and time in the browser's language, "Before restore" marks, Restore after confirmation, "Version restored." and the list read again, refusals named. The board page is unchanged; versions exist only online (no `HostAdapter` function).
- **D10. A restore is not an undo step.** AGENTS.md makes one user gesture one undoable step; the restore is the exception. It is made on the documents page, which has no board history, by the server, which holds no one's history; its patch has no author, and online undo only takes back the author's own steps (0105), so no board page could own it. Making it undoable would need the server to keep a per-author inverse of the whole document and would also take back the guests' changes made after it. The way back is the `before-restore` version: restoring it gives back the state before the restore and stores the restored state in turn, so an owner can go back and forth. Tested on the server and in the browser (Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z on the owner's board leave the restored state).
- **D11. Layering**: no new crate, no new dependency; `board-server` still never uses `board-core`; `board-model` stays data only.
- **D12. Tests**: `cargo test -p board-server --test versions`, `--test config`, `--test media`, `cargo test -p board-model --test replacing`, `src/app/collab/versions.test.ts`, the dictionaries, and `e2e/document-versions.spec.ts` on a server of its own with intervals of 1 second.

## Choices made without the owner (to confirm)

- The version holds the state **before** the first change of a rhythm, not the state at a fixed hour nor at the end of the day: on a board created and filled during one workshop, the version of that day is the state after its first write (nearly empty). Setting the title of a new board is such a write, so a new board titled from the documents page already holds one version (its untitled empty state).
- The rhythm is a sliding interval, not a calendar day.
- A cap of 20 versions per document and 30 version requests per minute per owner, both configurable.
- The Versions dialog lives on the documents page only, not on the board page.
- A restore keeps the title and the document properties; the list shows a "Before restore" mark besides the date and time.
- A restore is refused below the minimum free disk rather than restoring without keeping the state before it.

## Consequences

- An owner can recover any of the last 7 days of a board, at the cost of at most one compressed document per board per day (images shared by hash).
- A restore is one patch to everyone connected; a guest's later change applies on top (last writer wins).
- The safety net does not cover the hours of the same workshop (see the first choice above); a shorter `version_interval_seconds` does, at the cost of more versions, still capped per document.

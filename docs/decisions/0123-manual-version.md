# 0123 - Versions made by hand: an owner keeps the current state of a board at once

**Status**: Proposed (owner's decisions of issue #287, 2026-12-07; change `manual-version`). Builds on 0118 (document versions), 0111 (owner sign-in), 0114 (documents page).

## Context

The daily versions of 0118 keep the board before the first change of a rhythm. An owner who is about to run a risky part of a workshop wants a safety point now, not tomorrow. The owner asked for a "Create a version" action in the Versions dialog of the documents page, for owners and co-owners only, under the same rules as the other versions; restoring stays outside Cmd/Ctrl+Z.

## Decision

- **D1. Kind `manual`, no schema change**: the `kind` column of `versions` is free text; `time` and `taken` are both the moment of creation.
- **D2. Route `POST /board/{name}/versions`**: checks in the order of a restore: `owner_request` with origin (403 `forbidden`), the rate limit (429 `rate-limited`), the trash (400 `in-trash`), the free disk (507 `disk-low`). Then, under the lock of `hub.boards`: an open board stores the room's document and sequence under the room's lock (changes not yet written included; no patch, no write, the numbering does not move); a closed board stores its stored row (or the empty document). Answer 201 `{id, time, kind: "manual"}`, `Cache-Control: no-store`, log line `version-created` (board and id, never the owner). `store.add_version` returns the id of the new row. Two identical versions in a row are allowed.
- **D3. The cap**: `before-restore` versions first, then the oldest of the daily and `manual` versions together, by the time they were taken: the existing `trim_versions` order, unchanged. Putting hand-made versions last would let a board saved by hand often drop its newest daily version as soon as it is stored; putting them first would drop what the owner chose to keep.
- **D4. Rhythm, retention, images: unchanged code**: `store.save` counts the rhythm from the newest version of any kind, so a hand-made version restarts it; the retention ignores the kind; `stored_assets` reads every version, so the images a hand-made version names stay stored. Each is a guard test.
- **D5. Rate limit**: the one-minute window per owner account of 0118 D7, shared by listing, creating and restoring. The dialog reads the list again after a creation, so a creation costs two requests.
- **D6. The page**: `src/app/collab/versions.ts` reads the `manual` kind (added first, so the page never breaks on such a row) and gains `createVersion`; `VersionsCalls` gains `create`, bound by the documents page; the Versions dialog shows "Create a version" once the list is read, without confirmation, then "Version created." and the list again, "Created by hand" on a `manual` row, "Too many requests. Try again in a minute." on `rate-limited` and "The version could not be created." on any other refusal. Keys `versions.create`, `versions.created`, `versions.createFailed`, `versions.manual` in English and French.
- **D7. No action in the board page**: the board page does not know whether its signed-in user is on the board's owner list, has no CSRF token of the documents page and no dialog for refusals; the documents page, one tab away, is enough.
- **D8. Not an undo step**: creating a version changes no document and sends no patch, so no history sees it; Cmd/Ctrl+Z on a board keeps acting on the gestures made before it. Restoring stays outside Cmd/Ctrl+Z (0118 D10, confirmed by the owner).
- **D9. Layering**: no new crate, module or dependency.
- **D10. Tests**: `cargo test -p board-server --test versions` and `--test media`, `src/app/collab/versions.test.ts`, `src/i18n/i18n.test.ts`, `e2e/document-versions.spec.ts` (the rate-limited scenario on a second server of its own with `max_version_requests_per_minute = 1`).

## Choices made without the owner (to confirm)

- The cap order of D3.
- A version made by hand restarts the daily rhythm (D4).
- No confirmation before creating a version; identical versions in a row are allowed.
- No Create a version action in the board page (D7).
- The mark "Created by hand" / "Créée à la main".
- The dialog shows the rate-limit refusal of a creation without reading the list again; that no version was stored is proven on the server (the list route shares the same exhausted window).

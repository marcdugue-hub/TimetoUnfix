# Design

## Context

See proposal.md. State after `document-versions` (decision 0118, archived `2026-12-07-document-versions`):

- Table `versions` (schema version 6): `id`, `document`, `kind` (free text: `daily` or `before-restore`), `time`, `taken`, `seq`, `content` (zstd of the document JSON). `store.add_version(document, kind, doc, seq)` stores a folded document taken now and calls `trim_versions`, which removes the excess ordered by `kind = 'before-restore' DESC, taken, id`.
- `store.save` takes a `daily` version when the newest version **of any kind** was taken more than `version_interval_seconds` ago (D1 of 0118).
- `crates/board-server/src/versions.rs`: `list` (`GET /board/{name}/versions`) and `restore` (`POST /board/{name}/versions/{id}/restore`), both behind `owner_request`, then `counted` (the per-account one-minute window, `max_version_requests_per_minute`), then `refused_in_trash`; `restore` also checks `media::room_for` (507 `disk-low`) and works on the open room under `hub.boards` or on the stored row.
- `media::collect` removes versions taken before the retention, then `stored_assets` reads the assets named by every remaining version of every document, whatever its kind.
- Page: `src/app/collab/versions.ts` (`readVersions`, `restoreVersion`, the only module naming `/versions`, `src/layering.test.ts`); `readVersions` rejects an answer holding a kind other than `daily` or `before-restore` (UNAVAILABLE). `src/app/documents/VersionsDialog.tsx` takes its calls as props (`VersionsCalls`), so it makes no network call.

This change has no unFIX semantics (versions are whole documents), so the `unfix-model` skill is not needed.

## Goals / Non-Goals

**Goals:** an owner keeps the current state of a board as a version at once from the Versions dialog; that version follows every rule of the others (rights, rate limit, disk check, retention, cap, rhythm, images); it is marked in the list.

**Non-Goals:** naming or describing a version; pinning a version against the cap or the retention; a Create a version control in the board page (D7); deleting a version; a version of a local `.ttufx` file on the desktop.

## Decisions

### D1. Kind `manual`, no schema change

A version made by hand has the kind `manual` (the `kind` column is free text, so no migration). The list answers it like the others (`{id, time, kind}`); `time` and `taken` are both the moment it was created (like a `before-restore` version).

### D2. The route `POST /board/{name}/versions`

On the path the list already uses (a POST to the collection creates an item). Order of checks, as for a restore (0118 D5): `owner_request(…, origin_required = true)` → 403 `forbidden` (no session, a link token, no or wrong `X-CSRF-Token`, a foreign `Origin`, an owner not on the board's list); `counted` → 429 `rate-limited`; `refused_in_trash` → 400 `in-trash`; `media::room_for(&config, 0)` → 507 `disk-low`. Then, under the lock of `hub.boards` (the same lock a restore and an unload take, so a version never races a room loaded or dropped):

- **open board**: `store.add_version(name, "manual", &room.doc, room.seq)` with the room's document under its lock: the current state, changes not yet written included. No patch, no `accept`, no `changed`, no `write`: the document and its numbering do not move.
- **board nobody has open**: `store.load(name)` (or the empty document when no row was ever written, as a restore does) then `add_version(name, "manual", &doc, seq)`.

Answer 201 `{"id", "time", "kind": "manual"}`, `Cache-Control: no-store`; log line `version-created` with the board and the id (never the owner). `add_version` returns the id of the new row (today it returns `()`; it gains the id, its two callers in `restore` ignore it).

Concurrent creations (two tabs, two co-owners) are serialised by the lock of `hub.boards`, then by the store's connection lock that `add_version` and its `trim_versions` hold together, so the cap is never exceeded and each creation gets its own row; each one is counted by the rate limit of its owner.

Two identical versions in a row are allowed (no comparison of contents: it would need a decode, and the owner asked for "at once"); the rate limit and the cap bound them.

### D3. The cap: `before-restore` first, then daily and `manual` together by age

The brief asks for the eviction order with three kinds, keeping `before-restore` first-out unless a better simple rule exists. Options:

1. `before-restore`, then `daily`, then `manual` (hand-made last). A board whose versions are all `manual` would then remove its newest `daily` version the moment it is stored, so a board an owner saves by hand often would lose its daily safety net, and the rule needs a "never the version just stored" exception.
2. `before-restore`, then `manual`, then `daily`: hand-made versions, which the owner chose to keep, would go before automatic ones.
3. **`before-restore` first, then the oldest of `daily` and `manual` together (by `taken`)**: the existing `trim_versions` order unchanged (`kind = 'before-restore' DESC, taken, id`), so no new code; the newest states are kept whatever their kind.

Chosen: 3. It is the rule already written, it keeps the most recent history, which is what a safety net is for, and an owner flooding the cap with hand-made versions is bounded by the rate limit and is the owner's own act. With the defaults (cap 20, about 8 daily versions in the week) an owner may make about 12 versions by hand in a week before the oldest version of any kind goes.

### D4. Rhythm, retention and images: unchanged code

- **Rhythm**: `store.save` counts from the newest version **of any kind** (0118 D1), so a version made by hand restarts the rhythm: the next daily version comes `version_interval_seconds` after it. Read as intended: the state just kept by hand is younger than any daily version would be, and the daily principle (at most one automatic version per rhythm) is unchanged. Tested as a guard.
- **Retention**: `remove_versions_taken_before` ignores the kind. Guard test.
- **Images**: `stored_assets` reads every version. Guard test in `tests/media.rs`.

### D5. The rate limit

`create` calls `counted` after the owner check, so listing, creating and restoring share one window per owner account (0118 D7). The dialog reads the list again after a creation: one creation costs two requests of the window (with the default 30 a minute, 15 creations a minute).

### D6. The page

- `src/app/collab/versions.ts`: `VersionEntry.kind` and `isVersion` accept `manual` (else a list holding a hand-made version would be answered UNAVAILABLE and the dialog would read "The versions could not be read."). This tolerance comes **first**, before the server route (tasks section 0), so that the page never breaks on a `manual` row even if only the server part is in: until Part B, such a row is listed without a mark, with its Restore button.
- `src/app/collab/versions.ts`: `createVersion(fetcher, csrf, board)` posts `/board/<name>/versions` and returns `null` once done or the refusal code.
- `VersionsCalls` gains `create: () => Promise<string | null>`, bound by the documents page like `read` and `restore`.
- `VersionsDialog.tsx`: a "Create a version" button above the list (shown once the list is read, also when it is empty); no confirmation (nothing is lost by creating a version). On success: "Version created." and the list read again; on a refusal: `rate-limited` → "Too many requests. Try again in a minute.", any other code → "The version could not be created.". A `manual` row shows the mark "Created by hand" where a `before-restore` row shows "Before restore".
- Keys: `versions.create`, `versions.created`, `versions.createFailed`, `versions.manual` (en and fr, texts of the `i18n` delta).
- The `HostAdapter` is not involved: versions exist only online, through `src/app/collab/` (0118 D9).

### D7. No action in the board page

The brief allows one only if trivial. It is not: the board page knows the role of its join, not whether its signed-in user is on the board's owner list (a co-owner and the creator see the same role), it holds no CSRF token of the documents page, and it has no dialog for messages or refusals. The documents page, one tab away, is enough.

### D8. Not an undo step

Creating a version changes no document: no patch is sent, no history of any page sees it, so undo and redo on a board act on the gestures made before it (the AGENTS.md rule "one gesture, one undoable step" concerns document gestures; this one has no document effect). Restoring stays outside Cmd/Ctrl+Z (0118 D10, confirmed by the owner). Covered by an e2e guard.

### D9. Layering

No new crate, module or dependency. `board-server` still never uses `board-core`; `versions.ts` stays the only page module naming `/versions` (existing rule of `src/layering.test.ts`).

### D10. Tests

`cargo test -p board-server --test versions` (creation, rights, disk, rate, cap, retention, rhythm, restore of a hand-made version), `--test media` (images), `src/app/collab/versions.test.ts`, `src/i18n/i18n.test.ts`, and `e2e/document-versions.spec.ts` (its own server, intervals of 1 second; the rate-limited scenario starts a second server with `max_version_requests_per_minute = 1` through `startSignedIn`'s extra lines). Playwright runs for this change use `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`.

## Choices made without the owner (to confirm)

- The cap order (D3): `before-restore` first, then daily and hand-made versions together, oldest first.
- A version made by hand restarts the daily rhythm (D4).
- No confirmation before creating a version; identical versions in a row are allowed.
- No Create a version action in the board page (D7).
- Mark text "Created by hand" / "Créée à la main".

## Risks / Trade-offs

- An owner creating many versions pushes out older daily versions sooner (D3). Bounded by the rate limit; the cap is configurable.
- If Part A ships without Part B, the page already reads a `manual` version (tasks section 0, D6): it is listed without its mark and can be restored; only the button is missing.

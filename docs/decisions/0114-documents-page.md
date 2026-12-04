# 0114 - Documents page: the home of a signed-in owner on the online server

**Status**: Proposed (owner's decisions of issue #249, 2026-12-02; change `documents-page`). Builds on 0111 (owner sign-in, owner lists, quotas), 0112 (links, Share dialog) and 0113 (co-owners, rank 0 is "My boards").

## Context

A signed-in owner had no place to see and manage its boards: a board was reached only by its address. The owner asked for a documents page with the list of its boards, create, rename, duplicate, delete to a trash kept 30 days, search, a Shared with me section, the Share button on each board, and a banner saying the server keeps no backup. Thumbnails and one-level folders were asked too; they are deferred (below).

## Decision

- **D1. Schema version 5.** `documents` gains `title` (`''` by default) and `deleted` (ms, `NULL` outside the trash). `save` writes `title` from the document; the list reads the column and never decodes a document. `Document.meta` is not serialized in the document JSON (it lives in the manifest of a file), so a version-4 board never stored a title: the migration only adds the columns. `load` puts the column back into `doc.meta.title`, and the welcome carries `"title"` beside the document, applied by the page with the server's base patch, outside the history.
- **D2. Routes**, for a signed-in owner with its `X-CSRF-Token` and the server's `Origin` (always for the state-changing routes, for `GET` when one is sent), checked in the order credentials, owner, state of the board; `Cache-Control: no-store`: `GET /documents` (`mine` rank 0 and, for the admin, boards stored before owner accounts; `shared` other ranks; `trash`, newest first), `POST /documents`, `PUT /board/{name}/title`, `POST /board/{name}/duplicate`, `DELETE /board/{name}`, `POST /board/{name}/restore`, `DELETE /board/{name}/forever`, `GET /board/{name}/pages`. A board route on a board in the trash answers 400 `in-trash` (except restore and forever); restore and forever answer 400 `not-in-trash` outside it. Titles: trimmed, 1 to `max_title_chars` (configuration, default 200), else 400 `bad-title`.
- **D3. Rename** reaches an open board as a patch of the server (one `properties` operation, from the participant id `server`), applied under the room's lock and written at once; a closed board is loaded, patched and saved at `seq + 1`. The page reads the properties again after a remote properties patch.
- **D4. Create** draws a 22-character name (16 bytes of the OS, base64url), stores the empty document and the caller at rank 0 in one transaction.
- **D5. Duplicate** copies the room's document (under its lock) or the stored one, with the title the page sends ("Copy of <title>", "Copie de <titre>"), the same author seeds, sequence 0, the caller alone in its list, the image links and no link; the images not yet counted against the caller are checked against its quota in the same transaction (400 `quota-exceeded`).
- **D6. The trash.** Any owner of the list deletes: `deleted = now`; under the rooms' lock then the room's, the room is snapshotted and closed in one lock of it (owners get `in-trash`, participants of a link `link-invalid`), dropped from the map, then the row is written. A join of a board in the trash gets the same codes; the page shows "This board is in the trash. Restore it from My boards." and does not reconnect. Restore keeps owners and links.
- **D7. Delete forever and the purge** remove the rows of `documents`, `document_owners`, `links` and `document_media` in one transaction; the purge runs at each collection of unused images for the boards in the trash longer than `trash_seconds` (configuration, default 2 592 000 = 30 days). Images of a board in the trash still count against its creator until it is removed.
- **D8. The page.** `/documents` serves the page to a request that accepts HTML and the JSON list to any other; the bare root `/` is sent to `/documents` (303) for a browser only, so that a client asking no HTML keeps the page at the root (spec `sync-server`). `src/app/documents/DocumentsPage.tsx` (no network): sticky banner, New board, search (case and accents ignored, every word), My boards, Shared with me, Trash; per board Rename (inline field), Duplicate, Share (the Share dialog of 0112/0113 mounted as is), Delete with a confirmation; per trashed board Restore and Delete forever with a confirmation. Without a session the sign-in screen of 0111 (its heading reused). The account menu of a board holds My boards. Only `src/app/collab/documents.ts` names the routes (`src/layering.test.ts`).
- **D9. No undo step**: managing documents is a setting of the server; a rename received by an open board is a remote patch.
- **D10. Language**: the page and the trash screen speak the browser's language; My boards follows the document's language.

## Deferred (owner decisions of 2026-12-02, not dropped)

- **Thumbnails** (`documents-thumbnails`): rendering in the browser at leave time, a new upload route with its limit and quota, and its security review; the list works without it.
- **Folders, one level** (`documents-folders`): an owner's own view of its boards; nothing here depends on it.

## Consequences

- Schema version 5; two configuration fields (`trash_seconds`, `max_title_chars`); no new crate or dependency.
- Rollback: an older server ignores the two columns but would serve the boards in the trash again: empty the trash first.
- Open for the owner: the sign-in heading of `/documents` reads "Sign in to open this board" (reused); the images of the trash still count; the copy's title is made by the page in the browser's language.

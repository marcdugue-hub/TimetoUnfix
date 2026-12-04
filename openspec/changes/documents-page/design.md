# Design

## Context

See proposal.md (Why). Current state, observed after `owner-auth` (0111), `guest-links` (0112) and `co-owners` (0113):

- `crates/board-server/src/store.rs`, schema version 4: `documents (name PK, seq, seeds, content zstd JSON, updated ms, owner)`, `owners`, `identities`, `sessions`, `document_owners (document, owner_id, rank)`, `links`, `media`, `document_media`. `claim` creates an unknown board with its opener at rank 0; `is_owner` follows the list, or the admin entry for a board stored before owner accounts (`documents.owner = ''`, no list). `put_media` counts images against rank 0, else `documents.owner`, else the admin.
- `session.rs`: `owner_request(hub, headers, board, origin_required)` (session, `X-CSRF-Token`, `Origin`, `is_owner`), `with_csrf`, `same_origin`, `answer` (`Cache-Control: no-store`). The link and owner routes use them.
- `lib.rs`: rooms in `hub.boards`; `receive` applies a patch under the room lock with `room.accept` then `room.broadcast(from, seq, patch)`, `changed` schedules the write; `media::collect_unused` runs every `media_gc_seconds` (and removes ended sessions). `links::operator_link` stores an empty folded document.
- The page: `?board=<name>` opens a board (`collab/client.ts`, `onlineAddress`); `src/app/account/` holds the sign-in screens and the account menu; `ShareDialog.tsx` is network-free, given `pages`, `currentPage`, `read`/`set`/`regenerate`/`copy`/`address` and `readOwners`/`addOwner`/`removeOwner`; only `src/app/collab/` calls the server (layering test). The built page is served by `board-server` with `web_root`, `index.html` for any other path, so `/documents` already reaches the page.
- The document's title is `doc.meta.title`, set by the Properties dialog and carried by the `properties` operation of a patch (`board_model::patch::DocumentState`).

## Goals / Non-Goals

**Goals:**
- The home of a signed-in owner: list, create, rename, duplicate, delete to a trash, restore, delete forever, search, Share per board, the backup banner, a way back from a board.
- Every right on the server; the server stays frugal (no decoding of every document to list them).

**Non-Goals (deferred, each its own change):**
- **Thumbnails** (`documents-thumbnails`): render in the browser when a board is closed or saved, upload to a new route with a size limit and the creator's quota in the configuration, store, serve under the content security policy, show in the list. The largest item of the brief (rendering off-screen at leave time, a new upload path and its security review); the list works without it.
- **Folders, one level** (`documents-folders`): table `folders (id, owner, name)`, `documents_folder (document, owner, folder)` (a folder is the owner's own view: a shared board may sit in different folders for its owners), create, rename, delete (documents back to the root), move; nothing here depends on it.
- Sorting choices, paging of the list, bulk actions.
- The desktop app: no online document. No `HostAdapter` function is added; the documents page exists only on the online server.

## Decisions

### D1. Schema version 5: the title and the trash in `documents`

`ALTER TABLE documents ADD COLUMN title TEXT NOT NULL DEFAULT ''` and `ADD COLUMN deleted INTEGER` (ms since the epoch, `NULL` outside the trash). The migration adds the columns only (D13). `save` writes `title` from the document it stores, so the list reads one column and never decodes a document (frugality). `updated` stays the date shown.

Rejected: a title kept by the server apart from the document: two titles (Properties and list) would drift.

### D2. Routes

All need a signed-in owner (session + `X-CSRF-Token`; `Origin` of `public_url` always for state-changing routes, for `GET` when one is sent). A board route checks `is_owner` (so every owner of the list has every right, 0113) through `owner_request`, and the store re-checks in its transaction. Otherwise 403 `forbidden`, nothing changed. Answers `Cache-Control: no-store`. New module `crates/board-server/src/documents.rs`.

| Route | Method | Body / answer |
| --- | --- | --- |
| `/documents` | GET | `{"mine": [B], "shared": [B], "trash": [T]}`, `B = {name, title, updated}`, `T = {name, title, deleted}`, newest first |
| `/documents` | POST | creates (D4); `{"name"}` |
| `/board/{name}/title` | PUT | `{"title"}`; 400 `bad-title`; answers `{"title"}` |
| `/board/{name}/duplicate` | POST | `{"title"}` (the page's "Copy of …"); 400 `bad-title`, 400 `quota-exceeded`; `{"name"}` |
| `/board/{name}` | DELETE | to the trash (D6); 204 |
| `/board/{name}/restore` | POST | out of the trash; 204; 400 `not-in-trash` |
| `/board/{name}/forever` | DELETE | 400 `not-in-trash`; removes (D7); 204 |
| `/board/{name}/pages` | GET | `{"pages": [{id, name}]}` for the Share dialog of the documents page |

`mine`: the boards where the caller is rank 0, plus for the admin's account the boards with no list and `owner = ''`; `shared`: rank > 0; both without `deleted`. `trash`: the caller is in the list (any rank) and `deleted` is set. A board route on a board in the trash answers 400 `in-trash` except restore and forever. The checks run in this order: session, token and `Origin` (403), then owner (403), then the state of the board (400), so an outsider never learns whether a board is in the trash. `DELETE /board/{name}` shares its path with the WebSocket upgrade (`GET`); the router tells them apart by method.

Rename and duplicate titles: trimmed, 1 to `max_title_chars` characters (new configuration field, default 200: every limit in the configuration).

### D3. Rename reaches the open board as a server patch

`PUT /board/{name}/title` takes `hub.boards`; when the room is loaded, under its lock it builds a patch of one `properties` operation (the document's current state with the new title, `author` absent, `base` = room seq), applies it through `validate` and `room.accept`, broadcasts it from the participant id `server` (no participant has that id: they are numbers) and marks the room changed. Otherwise it loads the stored document, applies the same patch with `board_model::patch::apply`, and saves it with `seq + 1`. Participants apply it as a remote patch, outside their history (D9). Guests and readers receive it through their view (properties are not page operations).

Rejected: refusing a rename while the board is open (bad for workshops), or writing only the column (the open board would overwrite it at its next snapshot).

### D4. Creating a board

`POST /documents`: the server draws the name (16 bytes of the OS in base64url, 22 characters; a clash, practically impossible, draws again), stores the empty folded document of `operator_link` (`seq` 0, title empty) and the caller at rank 0, in one transaction, and logs `board-created` (board only). The page then opens `/?board=<name>`. Joining an unknown board by its address still creates it (0111 D7, unchanged).

### D5. Duplicating

`POST /board/{name}/duplicate`: the source is the room's document when loaded (read under its lock), else the stored one. The copy gets a drawn name, the same document with `meta.title` = the given title, the same author seeds (so ids issued later never meet the copied ids), `seq` 0, the caller alone at rank 0, the `document_media` rows of the source, and no link. The quota check and the inserts happen in one transaction like `put_media`: the size of the images of the copy not yet counted against the caller is added to its usage; beyond its quota, 400 `quota-exceeded` and nothing is stored. The page sends the title "Copy of <title>" (or "Copie de <titre>", D10).

### D6. The trash

`DELETE /board/{name}` sets `deleted = now` (an owner of the list, any rank, 0113). Then, under `hub.boards` then the room lock (the order of a join), a loaded room is written if dirty, its owners receive `in-trash` and its link participants `link-invalid`, all are closed, and the room is removed from the map, so its scheduled write finds no room and never re-creates the row. `claim` (owner join) answers `in-trash` for a board whose `deleted` is set; the link join answers `link-invalid` (the link is not removed: Restore gives it back). `in-trash` is a refusal that ends the connection without reconnecting on the page (like `not-owner`), with its screen in `src/app/account/` (browser language, D10). Log events `board-deleted`, `board-restored` (board only).

### D7. Delete forever and the purge

`DELETE /board/{name}/forever` (only for a board in the trash) and the purge remove, in one transaction, the rows of `documents`, `document_owners`, `links` and `document_media` of the board; the images left unused are then collected by the existing collection after their grace. The purge runs at the start of each `collect_unused` turn: every board whose `deleted` is older than `trash_seconds` (new configuration field, default 2 592 000 = 30 days). Log events `board-removed` (with `reason`: `owner` or `trash`). Images of a board in the trash still count against its creator until it is removed (simplest reading: the board still exists).

### D8. The page

- `src/app/main.tsx` renders `DocumentsPage` when `isDocumentsAddress(location)` of `src/app/collab/documents.ts` is true and wires it with the functions of `src/app/collab/documents.ts` (and of `auth.ts`, `links.ts`, `owners.ts` for the Share dialog); `BoardPage` otherwise (unchanged). The server answers `GET /` without a query with `303 See Other` to `/documents` when `web_root` is set; `/?board=…` and `/?e2e=1` are served as before. A plain web page (Vite, tests) at `/` stays a local document.
- `src/app/documents/` (no network: `fetch` and `WebSocket` forbidden by `src/layering.test.ts`): `DocumentsPage.tsx` (banner `position: sticky` at the top, New board, search field, sections My boards, Shared with me, Trash; per board: title button opening it, date in the browser's locale with `Intl.DateTimeFormat`, Rename (an inline field, Enter or OK), Duplicate, Share, Delete with `confirm`; per trashed board: Restore, Delete forever with `confirm`), and `search.ts` (pure: `matches(title, query)`, words of the query all contained, case and accents ignored by `normalize('NFD')` and removal of combining marks), tested with Vitest.
- No session (`readSession`): `SignInScreen` of `src/app/account/` with a return to the documents page (`startAddress` already returns to the page address, so no module outside `collab/` names `/documents`). Its heading stays "Sign in to open this board" (reused as is; a wording of its own is a small later change if the owner wants it).
- The Share dialog is mounted as is with the pages of `GET /board/{name}/pages`, `currentPage` = the first page, and the link and owner functions of the board. Copy link builds the address on the page's origin as on a board.
- The account menu of a board (`AccountMenu.tsx`) gains a "My boards" entry, a plain link whose address is given as a prop (`documentsAddress()` of `src/app/collab/documents.ts`, passed by the board's wiring): `src/app/account/` never names `/documents`.
- `src/app/collab/documents.ts` is the only module that names `/documents` and the routes of D2 (`src/layering.test.ts`); it also exports `documentsAddress()` and `isDocumentsAddress(location)` for the wiring, with the CSRF token of the session, `credentials: 'same-origin'`, and the codes of refused answers returned to the page.

### D9. No undo step

The gestures of the documents page are settings of the server, made outside any board: no history entry. A rename received by an open board is a remote patch (no history entry, as every remote patch). The rule "every new user gesture is one undoable step" applies to board gestures; these are not board gestures, as sharing (0112 D6) and owners (0113 D6) are not.

### D10. Language

The documents page and the screen `in-trash` come before any document: the browser's language (`src/app/account/language.ts`), like the sign-in screens. The My boards entry follows the document's language like the account menu. Keys in `src/i18n/en.ts` and `fr.ts`, under `documents.*`.

### D11. Layering

No new crate, no new dependency. `board-server` stays without `board-core`. `src/layering.test.ts`: only `src/app/collab/documents.ts` names `/documents`, `/title`, `/duplicate`, `/restore`, `/forever` and `/pages` routes (the documents address included: `main.tsx` and `AccountMenu.tsx` get it from that module); `src/app/documents/` neither fetches nor opens a socket and imports no value from `src/core-pkg`.

### D12. Tests

Every server behaviour (list, create, rename, duplicate, trash, restore, delete forever, purge, title migration, and the session, token, origin and owner checks of every route) has its own scenario whose THEN is about the server, tested before any page work: `cargo test -p board-server --test documents` (new `crates/board-server/tests/documents.rs`, helpers of `tests/common` for signed-in owners, joins, links and media). A scenario whose THEN is about the page covers the page only (the server's effect is already proven): Playwright `e2e/documents-page.spec.ts` on a server of its own signed in through the fake provider (`startSignedIn`), helpers `e2e/helpers/documents.ts`. Search: Vitest first, then the e2e scenario. Test addresses use `example.test` only.

### D13. Choices made during apply

- **The page and the list share `/documents`.** A request that accepts HTML (`Accept: text/html`, a browser opening the address) gets `index.html` with the headers of the page's files; any other request is the JSON route of D2. The bare root `/` is sent to `/documents` (303) only for a request that accepts HTML, so the scenarios of spec `sync-server` (The root gives the page, The page carries the policy), whose client asks no HTML, keep holding.
- **The title is stored in its column, not in the document JSON.** `Document.meta` is `#[serde(skip)]` (it lives in the manifest of a file), so the content the server stores never held a title: the boards of version 4 have none to migrate, and the migration only adds the columns (scenario renamed "A board stored before the title column is listed"). `save` writes `title` from `doc.meta.title`, `load` puts the column back into `doc.meta.title`, and the welcome carries `"title"` (absent when none) beside the document, which the page applies as the document's title outside its history.
- **A rename of an open board is written at once** (after its patch is broadcast), so that the list read next shows the new title.
- **A board joined but not written yet** is listed with the time of the request as its date (its row of `documents` comes with the first snapshot); the list reads `document_owners` joined to `documents`.

## Risks / Trade-offs

- [The brief is larger than one run] → thumbnails and folders deferred (above), an owner point to confirm (they are owner decisions of 2026-12-02, deferred, not dropped). Even so the server part with its own tests is a run of its own: the apply runs over two windows, with the stop point after the server part (Part A of the tasks), which leaves a coherent, tested server whose routes all work.
- [A room write after a delete forever re-creates the row] → the delete removes the room from the map under its lock (D6) before any forever is possible; a test deletes forever right after a change and checks no row comes back.
- [The migration decodes every document once] → one-off at the first start of version 5; small servers (decision 0101).
- [An owner learns the date of change of shared boards] → it is an owner of them.
- [Images of the trash still count] → the owner can delete forever to free them at once.
- [A rename races a Properties change of a participant] → last writer wins per document properties, as every patch (0104).

## Migration Plan

Schema version 5 is added at the first start (title filled, no board in the trash). Rollback: an older server ignores the two columns but would serve the boards in the trash again: roll back only after emptying it. Configuration: `trash_seconds` and `max_title_chars` optional with defaults. The decision record `docs/decisions/0114-documents-page.md` is written during apply.

## Open Questions

- Should the sign-in screen of `/documents` read "Sign in to see your boards" rather than "Sign in to open this board"? A text change only.

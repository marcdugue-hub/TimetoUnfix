## Why

On the Documents page of the online server a board is only a title and a date (spec `documents-page`); facilitators with many workshop boards recognise a board faster by its picture than by its name (issue #350, epic #343). Folders (#352, change `board-folders`) now group the rows; a small preview of the first page in each row completes the page without making it heavier to load.

## What Changes

- **A preview in each board row** of "My boards" and "Shared with me": a small picture of the board's first page, in saved page order, all its content fitted on the page's background colour; a neutral placeholder when the first page is blank or no current preview is stored yet. The row stays compact and on one line (MODIFIED "The documents page shows each board as a row"). The Trash keeps its rows without a preview.
- **Rendered by the editor, with the export's code**: the board page of a signed-in owner draws the preview with the PNG path of the export (spec `export`, unchanged) and sends it to the server once the first page has settled after a durable change (a change the server has numbered), and once when the board is opened. No rendering on the server, no backfill: an existing board shows the placeholder until an owner opens or edits it.
- **Kept by the server as online metadata, by revision**: one preview per board, stamped with the board revision (the sequence number of the server) it was computed for. The listing gives only that revision, never the board's contents; the page fetches each preview by board and revision, so a browser cache never shows a stale one. An update computed for a revision older than the stored one, or newer than the board, is refused; a version restore clears the preview; Delete forever removes it.
- **Security**: reading and writing a preview need the owner session and its `X-CSRF-Token` (and the server's `Origin` to write), and a caller in the board's owner list (the right that lists a board in My boards or Shared with me), as every board route of the Documents page: another owner's board answers 403 `forbidden`, as `PUT /board/{name}/folder` does (the 404 of the folders routes is for another owner's folder id); guests and readers have no route. Storing a preview never changes the board revision, numbers no patch and reaches no room. A new cap `max_thumbnail_bytes` in the TOML configuration bounds a preview.
- Not an undo step and not seen by others: making and sending a preview touches no history, leaves the page on display, its camera and its selection as they were, and sends nothing to the room. The export's background read of another page (`readPages`) today passes its page switches to the `onDelta` listeners, so an online page sends a `select` (releasing and retaking its holds) and, while leading, a `goto` that moves the followers (decision 0117); `readPages` becomes local: its deltas reach no `onDelta` listener (this also fixes an export of all pages run while leading).
- `.ttufx` files are unchanged: the preview is not written in an archive (spec `document-file` untouched).

## Capabilities

### New Capabilities

None: previews are a part of the Documents page.

### Modified Capabilities

- `documents-page`: previews of the first page in the board rows, the server storage by revision, the routes and their rights, the size cap, the placeholder (ADDED); the row layout (MODIFIED "The documents page shows each board as a row").

## Impact

- Server: `crates/board-server/src/config.rs` (`max_thumbnail_bytes`), `store.rs` (schema version 11: table `thumbnails`; removal with the board; cleared on version restore), a new `crates/board-server/src/thumbnails.rs` (`GET` and `PUT /board/{name}/thumbnail`), `documents.rs` (the `thumbnail` revision of each listed board), `versions.rs`, `lib.rs`, `board-server.example.toml`, `deploy/board-server.toml`; tests `crates/board-server/tests/thumbnails.rs` (new), `config.rs`.
- Page: `src/app/export/thumbnail.ts` (the fitted box and the PNG, from the export snapshot), a gateway method that renders the first page, `readPages` made local (no `onDelta` listener during a background read), `src/app/collab/thumbnails.ts` (the only module naming the thumbnail route; the upload schedule), `src/app/collab/documents.ts` (the listing field), `src/app/documents/` (the preview in the row, the placeholder; the browser's HTTP cache serves a revision already fetched), `src/app/theme/screens.css`.
- Tests: Vitest for the fitted box, the schedule, the client calls; e2e `e2e/board-thumbnails.spec.ts` (new) and the row-layout test of `e2e/themed-documents-page.spec.ts`; review screen `documents-thumbnails`.
- Docs: decision `docs/decisions/0150-board-thumbnails.md`.
- No HostAdapter function, no desktop change: previews exist only on the online Documents page.

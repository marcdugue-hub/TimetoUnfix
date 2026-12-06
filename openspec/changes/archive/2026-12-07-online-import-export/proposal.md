# Proposal

## Why

Boards live in two places that do not meet: local `.ttufx` files of the desktop app and online documents of the server (decisions 0101, 0111 to 0114). The owner decided on 2026-12-02 (issue #250) that saving an online board as `.ttufx` and loading a `.ttufx` online are required: a facilitator prepares a workshop board on the desktop, runs it online, and keeps the result locally (the server has no backup policy, banner of decision 0114).

## What Changes

- **Import** on the documents page: Import a board, choose a `.ttufx`; the page checks it with the codec in the browser (the checks of the desktop Open, through the WASM `file` module) and sends it; the server checks it again with the same codec (`board-file`), prepares its images with the pipeline of the online images, counts them against the caller's quota, and stores a new board whose only owner is the caller, titled with the file's title. The page then lists it under "My boards".
- **Export** by an owner: the Save command of an online board joined as owner downloads the current document as a `.ttufx` built in the browser by the codec, with every image; the documents page gets a Download button per board that does the same without opening it (a new owner-only route gives the stored document). The file opens in the desktop app unchanged, locks included.
- **Guests and readers cannot export**: Save is disabled for them on an online board and its shortcut does nothing; no route gives them the document.
- **Round trip**: a file saved by the app, imported, then exported, gives a `document.json` and assets byte for byte equal (the manifest may differ: its times and writer).
- Every right checked by the server (session, `X-CSRF-Token`, `Origin`, owner list, trash), the import limits in the server's configuration (`max_import_bytes` checked before the body is held, `max_import_entries` and `max_import_unpacked_bytes` against zip bombs).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `documents-page`: Import a board and Download per board, and the server routes behind them with their checks.
- `document-file`: Save on an online board is an export of an owner (guests and readers cannot save), waits for the images, and the file round-trips through the server unchanged.
- `export`: a participant of a link never saves the board as a `.ttufx` either.
- `i18n`: the import and download controls and the import refusals in both languages.

## Impact

- `crates/board-server`: new routes `POST /documents/import` (body limit `max_import_bytes`) and `GET /board/{name}/document` in `documents.rs`; `store.import_board` (one transaction: document, title, caller at rank 0, media, `document_media`, quota of the caller); configuration fields `max_import_bytes`, `max_import_entries`, `max_import_unpacked_bytes`; `crates/board-file`: `archive_bounds` and `decode_bounded` (bounded unpacking; `decode` unchanged for the desktop). `board-file` is already a dependency; no new crate, no new dependency.
- `crates/board-io` / `crates/board-wasm`: a function that encodes a given document with given assets (no editor session), exported to the page.
- Page: `src/app/collab/documents.ts` (the only caller of the new routes), `src/app/board/gateway.ts` (the only value import of `src/core-pkg`: check and build of a file), `src/app/documents/DocumentsPage.tsx` (Import a board, Download), `BoardPage.tsx` (Save disabled for link participants, waits for the images online), dictionaries, `src/layering.test.ts`.
- The desktop app and local files are untouched; no `HostAdapter` function is added (the download uses the web host's existing save of bytes).

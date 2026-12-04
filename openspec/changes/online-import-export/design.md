# Design

## Context

See proposal.md. State after `owner-auth` (0111), `guest-links` (0112), `co-owners` (0113) and `documents-page` (0114):

- `board-server` stores a board as its folded `board_model::Document` (zstd JSON), `seq`, `seeds`, `title` (column, `Document.meta` is `#[serde(skip)]`), `deleted`; owners in `document_owners` (creator rank 0, quota on the creator); images in `media` (id = `board_file::asset_id` of the bytes prepared by `board_file::image::prepare`) linked by `document_media`. `store.put_media` checks quota and disk in its transaction; `store.duplicate_board` writes a whole board with its media in one transaction (0114 D5).
- `session::owner_request` checks session, `X-CSRF-Token`, `Origin` and `is_owner`; `documents.rs` checks credentials, then owner, then state (`in-trash` 400) (0114 D2).
- `board-server` already depends on `board-file` (images); it never depends on `board-core`.
- The online page fetches every image its shapes name into the editor's assets (`collab/client.ts`, `gateway.addAsset`); Save on the web host downloads `board_io::save_bytes` (Save is offered to every participant today, even a guest whose page holds only the shared pages).
- `board_io::check_file` gives the desktop Open's verdict without a session (`Board.check_file` in WASM).

## Goals / Non-Goals

**Goals:** import a `.ttufx` as a new board of the caller; export an online board as a `.ttufx` from the board and from the documents page; guests and readers never get the file; byte-equal round trip of `document.json` and assets; every right on the server; compute in the browser except the checks the server must make itself.

**Non-Goals:** importing into an existing board (merge or replace); exporting the pages shared with a guest; a desktop "Open online" or "Publish" command (the desktop has no online document, 0114); thumbnails and folders (deferred by 0114).

## Decisions

### D1. Import sends the file, the server checks it again with the codec

`POST /documents/import`, body the `.ttufx` bytes (`Content-Type: application/octet-stream`), `X-CSRF-Token`, `Origin` of `public_url` (state-changing). Order (0114 D2): session, token, origin (403 `forbidden`); then size (413 `too-large` beyond `max_import_bytes`, by the route's body limit, before any parsing); then, in `spawn_blocking`, `board_file::decode` (400 `invalid-file`, or 400 `too-new` for `FileFormatTooNew`), the shape limit of the room (`validate`, `max_shapes_per_document`: 400 `too-many-shapes`), then each asset through `board_file::image::prepare`: refused → 400 `bad-image`; prepared bytes whose id differs from the declared id → 400 `bad-image` (D3). Then `store.import_board` in one transaction: a drawn name (0114 D4), the document with `seq` 0 and no seed, title = manifest title (`meta.title`, trimmed and cut to `max_title_chars`, empty when absent), caller alone at rank 0, the `media` rows not held yet and the `document_media` rows; the bytes of the images not yet counted against the caller are added to its usage: beyond its quota, 400 `quota-exceeded`; beyond the free disk, 507 `disk-full` (the code of `put_media`); nothing stored on any refusal. Answer `{"name"}`; log `board-imported` (board, size, assets; no file name, no title).

Why the server decodes again although the page already checked: the browser's check is for the user (an immediate, translated refusal without upload); the server never trusts it (server-side enforcement). Decoding a zip and the existing image preparation are what the server already does per upload (frugality kept: no rendering, no layout).

Rejected: create an empty board then upload the images through `POST /board/{name}/media` and a patch: needs a joined participant's upload key, is not atomic (a half-imported board on a refusal), and sends the document through a patch of unbounded size.

### D2. The stored document is the decoded document

The server stores `Opened.document` as decoded (the same struct it folds patches into), so a join sends it unchanged and the page's editor holds the same document. `seeds` stays empty: ids issued later skip held ids (`board_core::ids::issue`), and the server's drawn seeds stay unique among participants.

### D3. Images must already be prepared

The online image ids are the ids of prepared bytes. An image placed by the app was prepared when it was taken in (same pipeline, idempotent on its own output), so its id does not change. A hand-made file whose image changes when prepared is refused (`bad-image`), rather than rewriting ids in the document (which would break the byte-equal round trip and the user's file). Doubt for the owner: files of a version older than the image pipeline (if any exist) would be refused.

### D4. Export builds the file in the browser

- **From the board**: Save (button and Cmd/Ctrl+S) on an online board joined as owner downloads `board_io::save_bytes` through the web host as today, named after the title (`<title>.ttufx`, else `untitled.ttufx`). When an image the document names is not in the editor yet, Save waits for the client's pending fetches (at most 10 s) and then saves; an image still missing refuses the save with the alert "Images are still loading. Try again in a moment." (no file with missing images: `encode` would refuse it anyway).
- **From the documents page**: Download per board (My boards and Shared with me) calls `GET /board/{name}/document` (owner only; checks of 0114 D2, 400 `in-trash`), answering `{"document": <the room's document when loaded, else the stored one>, "title"}` with `Cache-Control: no-store`; the page fetches every named image from `/media/{id}` and builds the file with a new codec function `board_io::encode_document(document, title, assets, now, app_version)` (no editor session; `encode` with `meta.title`), exported by `board-wasm` as `file.encode_document`, called only from `gateway.ts`. The web host's save of bytes downloads it (`HostAdapter`, unchanged interface).
- `createdAt` and `modifiedAt` of the manifest are the time of the export (the server stores no creation time): the manifest may differ, as the brief allows.

### D5. Guests and readers never get the file

On an online page joined by a link (guest or reader), the Save and Save As buttons are disabled and Cmd/Ctrl+S does nothing (no download, the browser's dialog still prevented), like Export (online-client D7). On the server, `GET /board/{name}/document` needs an owner session; a link token gives 403 `forbidden`. A guest page already holds only the shared pages (0112), so the page rule is defence in depth, the route is the right.

### D6. Round trip

`document.json` is `serde_json::to_vec_pretty(FileDocument::of(document))`, a function of the document only; assets are their bytes. The document after import is the decoded one (D2), the editor of the owner holds the welcome's document unchanged, so the export writes the same entries. A test proves it at two levels: a cargo test (`board-server`: import a file encoded by `board_file::encode` from a document with pages, a locked shape, an image and settings; `GET /board/{name}/document`; `encode` again; compare entries) and an e2e test (desktop-like Save of a local page, Import, open the board, Save, compare `document.json` and asset entries of both archives with `e2e/helpers/files.ts`). The exported file opened by the local page shows the lock (the desktop shares the page and codec; `test:desktop` is not required, the change is not touchy).

### D7. Language

Import a board, Download and the import refusals speak the browser's language on the documents page (0114 D10); the alert of D4 follows the document's language on a board. Keys under `documents.*` and `file.*` in `src/i18n/en.ts` and `fr.ts`.

### D8. No undo step

Import and Download are not board gestures (0114 D9): no history entry. Save never was one (document-file).

### D9. Layering

No new crate or dependency; `board-server` still without `board-core`; `board-io` gains `encode_document` (uses `board-file`, allowed). `src/layering.test.ts`: `/documents/import` and `/document` are named only in `src/app/collab/documents.ts`; `src/app/documents/` gets `checkFile` and `buildFile` as props from `main.tsx`, which takes them from `gateway.ts` (the only value importer of `src/core-pkg`).

### D10. Tests

Server behaviour first, each with its own Red in `crates/board-server/tests/import_export.rs` (`cargo test -p board-server --test import_export`), with the helpers of `tests/common` (signed-in owners, joins, links, media, `count`). Test fixtures are built in the test with `board_file::encode` (no binary fixture committed). Then page tests in `e2e/online-import-export.spec.ts` on a server of its own (`startSignedIn`), helpers `e2e/helpers/documents.ts` and `e2e/helpers/files.ts`. Test addresses use `example.test` only.

### Choices where the brief was silent

- Import from the documents page only (not from the board's Open): Open on an online board keeps its local meaning.
- The imported board's title is the file's title; no "(imported)" suffix.
- `max_import_bytes` default 104 857 600 (100 MiB): every limit in the configuration.
- Save on an online board is the export (no separate "Download .ttufx" command on the board): one command, as on the web host.

## Risks / Trade-offs

- [A large import holds a blocking thread while decoding] → bounded by `max_import_bytes` and the codec's own entry limits; one import per request.
- [A board exported while participants edit] → it is the page's current document: what the owner sees.
- [Save waits for images] → bounded at 10 s, then an explained refusal.
- [Download from the documents page of a loaded room] → read under the room lock, as duplicate (0114 D5).

## Migration Plan

No schema change. New optional configuration field `max_import_bytes`. Decision record `docs/decisions/0115-online-import-export.md` written during apply.

## Open Questions

- Should files older than the image pipeline be accepted by re-preparing their images and rewriting the ids (D3)?

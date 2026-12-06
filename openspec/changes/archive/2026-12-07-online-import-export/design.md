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

`POST /documents/import`, body the `.ttufx` bytes (`Content-Type: application/octet-stream`), `X-CSRF-Token`, `Origin` of `public_url` (state-changing). Order (0114 D2): session, token, origin (403 `forbidden`), all read from the headers **before the body is read** (unlike `media::upload`, whose `Bytes` extractor buffers the body before its key check, the handler takes `axum::body::Body` and reads it only after the checks); then size (413 `too-large`): a `Content-Length` beyond `max_import_bytes` is refused without reading, and the body is read with `axum::body::to_bytes(body, max_import_bytes)`, which stops at the limit, so no more than `max_import_bytes` is ever held (the route's `DefaultBodyLimit` is set to the same value); then, in `spawn_blocking`, the archive bounds (D1b, 400 `too-large-unpacked`), then `board_file::decode` (400 `invalid-file`, or 400 `too-new` for `FileFormatTooNew`), the shape limit of the room (`validate`, `max_shapes_per_document`: 400 `too-many-shapes`), then each asset through `board_file::image::prepare` (the SVG sanitizer of online-images 0109 D4, the same allow-list as `POST /board/{name}/media`): refused → 400 `bad-image`; prepared bytes whose id or media type differ from the declared asset → 400 `bad-image` (D3). Then `store.import_board` in one transaction: a drawn name (0114 D4), the document with `seq` 0 and no seed, title = manifest title (`meta.title`, trimmed and cut to `max_title_chars`, empty when absent), caller alone at rank 0, the `media` rows not held yet and the `document_media` rows; the bytes of the images not yet counted against the caller are added to its usage: beyond its quota, 400 `quota-exceeded`; beyond the free disk, 507 `disk-full` (the code of `put_media`); nothing stored on any refusal (the transaction is rolled back: no `documents`, `document_owners`, `media` or `document_media` row, usage unchanged). Answer `{"name"}`; log `board-imported` (board, size, assets; no file name, no title).

Why the server decodes again although the page already checked: the browser's check is for the user (an immediate, translated refusal without upload); the server never trusts it (server-side enforcement). Decoding a zip and the existing image preparation are what the server already does per upload (frugality kept: no rendering, no layout).

Rejected: create an empty board then upload the images through `POST /board/{name}/media` and a patch: needs a joined participant's upload key, is not atomic (a half-imported board on a refusal), and sends the document through a patch of unbounded size.

### D1b. Bounded unpacking (zip bomb)

`board_file::decode` bounds `manifest.json` and `document.json` at 256 MiB each and each asset at its *declared* size, which a hand-made file chooses: an archive of 100 MiB could expand to gigabytes, and its central directory may list any number of entries. Before decoding, the server reads the central directory (`board_file::archive_bounds(bytes) -> {entries, unpacked}`, a new pure function of the codec, `zip` already its dependency: the count of entries and the sum of their declared uncompressed sizes) and refuses 400 `too-large-unpacked` beyond `max_import_entries` (default 10 000) or `max_import_unpacked_bytes` (default 268 435 456, 256 MiB) of its configuration. Because declared sizes can lie, decoding itself goes through `board_file::decode_bounded(bytes, unpacked_limit)`, which counts the bytes actually inflated across all entries and stops with `OpenError::TooLarge` (mapped to the same 400 `too-large-unpacked`) at the limit; each asset is also refused beyond `image::MAX_BYTES` before it is inflated. `decode` stays `decode_bounded` with no total limit, so the desktop and the page are unchanged. The page check (`check_file`) keeps the desktop's verdict; the server's bounds are its own.

### D2. The stored document is the decoded document

The server stores `Opened.document` as decoded (the same struct it folds patches into), so a join sends it unchanged and the page's editor holds the same document. `seeds` stays empty: ids issued later skip held ids (`board_core::ids::issue`), and the server's drawn seeds stay unique among participants.

### D3. Images must already be prepared

The online image ids are the ids of prepared bytes. An image placed by the app was prepared when it was taken in (same pipeline, idempotent on its own output), so its id does not change. A hand-made file whose image changes when prepared is refused (`bad-image`), rather than rewriting ids in the document (which would break the byte-equal round trip and the user's file).

Checked at review: the desktop takes every image in through `board_io::prepare_image` (`image::prepare`, SVGs sanitized by the allow-list of image-import, the same as 0109 D4), clipboard pastes carry assets already prepared, and `crates/board-file/tests/idempotent.rs` proves the pipeline idempotent on PNG, JPEG and SVG. So an ordinary file saved by the desktop app is accepted; only hand-made files, or files whose images were prepared by a pipeline that later changes (a stricter SVG allow-list), are refused. See Open Questions.

### D4. Export builds the file in the browser

- **From the board**: Save (button and Cmd/Ctrl+S) on an online board joined as owner downloads `board_io::save_bytes` through the web host as today, named after the title (`<title>.ttufx`, else `untitled.ttufx`). When an image the document names is not in the editor yet, Save waits for the client's pending fetches (at most 10 s) and then saves; an image still missing refuses the save with the alert "Images are still loading. Try again in a moment." (no file with missing images: `encode` would refuse it anyway).
- **From the documents page**: Download per board (My boards and Shared with me) calls `GET /board/{name}/document` (owner only; checks of 0114 D2, 400 `in-trash`), answering `{"document": <the room's document when loaded, else the stored one>, "title"}` with `Cache-Control: no-store`; the page fetches every named image from `/media/{id}` and builds the file with a new codec function `board_io::encode_document(document, title, assets, now, app_version)` (no editor session; `encode` with `meta.title`), exported by `board-wasm` as `file.encode_document` (the binding re-exports `board-io` as `file`), called only from `gateway.ts`. The editor (`board-core`) does not gain any codec call: the page reaches the codec only through `board-io` via the binding. The document and the images are fetched by `src/app/collab/documents.ts` (`readDocument`, then `/media/{id}`), the only page module that talks to the server. The web host's save of bytes downloads it (`HostAdapter`, unchanged interface).
- `createdAt` and `modifiedAt` of the manifest are the time of the export (the server stores no creation time): the manifest may differ, as the brief allows.

### D5. Guests and readers never get the file

On an online page joined by a link (guest or reader), the Save and Save As buttons are disabled and Cmd/Ctrl+S does nothing (no download, the browser's dialog still prevented), like Export (online-client D7). On the server, `GET /board/{name}/document` needs an owner session; a link token gives 403 `forbidden`. A guest page already holds only the shared pages (0112), so the page rule is defence in depth, the route is the right.

### D6. Round trip

`document.json` is `serde_json::to_vec_pretty(FileDocument::of(document))`, a function of the document only; assets are their bytes. The document after import is the decoded one (D2), the editor of the owner holds the welcome's document unchanged, so the export writes the same entries. A test proves it at two levels: a cargo test (`board-server`: import a file encoded by `board_file::encode` from a document with pages, a locked shape, an image and settings; `GET /board/{name}/document`; `encode` again; compare entries) and an e2e test (desktop-like Save of a local page, Import, open the board, Save, compare `document.json` and asset entries of both archives with `e2e/helpers/files.ts`). The exported file opened by the local page shows the lock (the desktop shares the page and codec; `test:desktop` is not required, the change is not touchy).

### D7. Language

Import a board, Download and the import refusals speak the browser's language on the documents page (0114 D10); the alert of D4 follows the document's language on a board. Both `too-large` and `too-large-unpacked` read "it is too large"; `disk-full` and any other code read the generic refusal of 0114. Keys under `documents.*` and `file.*` in `src/i18n/en.ts` and `fr.ts`.

### D8. No undo step

Import and Download are not board gestures (0114 D9): no history entry. Save never was one (document-file).

### D9. Layering

No new crate or dependency; `board-server` still without `board-core` and without `board-io` (it uses `board-file` only: `decode_bounded`, `archive_bounds`, `image::prepare`, `asset_id`); `board-io` gains `encode_document` (uses `board-file`, allowed); `board-core` unchanged and still unable to reach `board-file` (`layering.rs`). `src/layering.test.ts`: `/documents/import`, `/document` and the `/media/` fetches of the download are named only in `src/app/collab/`; `src/app/documents/` gets `checkFile` and `buildFile` as props from `main.tsx`, which takes them from `gateway.ts` (the only value importer of `src/core-pkg`).

### D10. Tests

Server behaviour first, each with its own Red in `crates/board-server/tests/import_export.rs` (`cargo test -p board-server --test import_export`), with the helpers of `tests/common` (signed-in owners, joins, links, media, `count`). Test fixtures are built in the test with `board_file::encode` (no binary fixture committed). Then page tests in `e2e/online-import-export.spec.ts` on a server of its own (`startSignedIn`), helpers `e2e/helpers/documents.ts` and `e2e/helpers/files.ts`. Test addresses use `example.test` only.

### Choices where the brief was silent

- Import from the documents page only (not from the board's Open): Open on an online board keeps its local meaning.
- The imported board's title is the file's title; no "(imported)" suffix.
- `max_import_bytes` default 104 857 600 (100 MiB), `max_import_entries` default 10 000, `max_import_unpacked_bytes` default 268 435 456 (256 MiB): every limit in the configuration.
- Save on an online board is the export (no separate "Download .ttufx" command on the board): one command, as on the web host.

### Choices made during apply

- `decode_bounded` returns its own `UnpackError` (`TooLarge`, or `Open(OpenError)`) instead of a new `OpenError::TooLarge`: the binding, the command line and the desktop keep their exhaustive matches on `OpenError` unchanged.
- The board-file tests of `archive_bounds` and `decode_bounded` (5.6) came before the server's Red of 5.5, so that no two implementation commits follow each other.
- The binding's `encode_document` takes the asset ids, one buffer of their bytes and their sizes (no `js-sys` dependency).
- The disk refusal of the import is answered 507 `disk-full` as the spec names it (the upload route keeps its `disk-low`).
- The generic refusal of an import (`disk-full`, `unavailable`, any other code) reads "<file> could not be imported: the server could not take it." ("le serveur n'a pas pu le recevoir.").
- The alert of an image still missing after the wait is driven by its own e2e test ("An image still missing after the wait refuses the save"), the requirement having no scenario for it.

## Risks / Trade-offs

- [A large import holds a blocking thread and memory while decoding] → bounded by `max_import_bytes` (body), `max_import_entries` and `max_import_unpacked_bytes` (D1b); one import per request. Concurrent imports by one owner are not limited by this change (see Open Questions).
- [A board exported while participants edit] → it is the page's current document: what the owner sees.
- [Save waits for images] → bounded at 10 s, then an explained refusal.
- [Download from the documents page of a loaded room] → read under the room lock, as duplicate (0114 D5).

## Migration Plan

No schema change. New optional configuration fields `max_import_bytes`, `max_import_entries`, `max_import_unpacked_bytes`. Decision record `docs/decisions/0115-online-import-export.md` written during apply.

## Open Questions

- **Owner point (D3), not blocking: images the server's clean-up would change are refused (`bad-image`).** Ordinary desktop files are not affected (every image the app places is already prepared, and the pipeline is idempotent), so the plan keeps the refusal. It would bite hand-made files, and every file saved before a future tightening of the SVG allow-list. Alternative: sanitize and re-hash such images on import, rewriting their ids in the document; the file is then accepted, but the byte-for-byte round trip is lost for those images only (and for the shapes naming them in `document.json`). The owner decides whether to switch.
- Should the number of imports running at once be bounded per owner or per server (a semaphore and a `max_concurrent_imports` field, answering 503 `busy`)? Today each is bounded only by its own limits (D1b).

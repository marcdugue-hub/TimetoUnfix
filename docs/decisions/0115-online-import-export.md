# 0115 - Online import and export: a .ttufx file becomes an online board, and goes back to a file

**Status**: Proposed (owner's decisions of issue #250, 2026-12-02; change `online-import-export`). Builds on 0012 (the `.ttufx` codec), 0109 (online images), 0111 (owner sign-in, quotas), 0112 (links) and 0114 (documents page).

## Context

Saving an online board as `.ttufx` and loading a `.ttufx` online are required by the owner: a workshop board must move between the desktop app and the server without loss, and guests and readers must never get the file.

## Decision

- **D1. Import** from the documents page: the page checks the file with the codec in the browser (`check_file`, the desktop Open's verdict) and shows a refusal without sending; `POST /documents/import` takes the bytes and checks, in order, the session, its `X-CSRF-Token` and the server's `Origin` from the headers before reading the body (403 `forbidden`); a body beyond `max_import_bytes` (default 100 MiB) 413 `too-large`, never held beyond the limit; an archive listing more than `max_import_entries` (default 10 000) or unpacking beyond `max_import_unpacked_bytes` (default 256 MiB) 400 `too-large-unpacked` (`board_file::archive_bounds` reads the central directory, `board_file::decode_bounded` counts the bytes really inflated); the codec's refusals 400 `invalid-file` or `too-new`; more shapes than `max_shapes_per_document` 400 `too-many-shapes`; an image the online pipeline refuses or changes 400 `bad-image`; then one transaction: a drawn name, the decoded document at sequence 0, the caller alone at rank 0, the images and their links, within the caller's quota (400 `quota-exceeded`) and the free disk (507 `disk-full`). Nothing is stored on a refusal.
- **D2. The stored document is the decoded one**, so that a join, a save and a download write the same `document.json`.
- **D3. Images must already be prepared**: a hand-made image the pipeline would change is refused rather than rewritten (open point for the owner: rewrite ids instead, losing the byte-for-byte round trip of those images).
- **D4. Export in the browser.** On a board joined as owner, Save downloads the page's document named after the title (`untitled.ttufx` without one), after waiting for the pictures still on their way (at most 10 s; an image still missing refuses the save with "Images are still loading. Try again in a moment."). On the documents page, Download reads `GET /board/{name}/document` (owners only, `in-trash` for the trash, `Cache-Control: no-store`; the room's document when it is open), fetches the images from `/media/{id}` and encodes with `board_io::encode_document` through the binding (`file.encode_document`).
- **D5. Guests and readers never get the file**: Save and Save As disabled and the shortcut a no-op on a page of a link; the document route refuses every link token.
- **D6. Round trip**: `document.json` and assets byte for byte equal after import then export; only the manifest may differ. Proven by a cargo test and an e2e test.
- **D7. Language**: the import button, Download and the refusals speak the browser's language; `too-large` and `too-large-unpacked` read "it is too large"; any other code reads the generic "the server could not take it.".
- **D8. No undo step**: import and download are not gestures; Save never was one.

## Consequences

- Three configuration fields (`max_import_bytes`, `max_import_entries`, `max_import_unpacked_bytes`); `zip` becomes a dev-dependency of `board-server` (tests only); no schema change.
- `board-file` gains `archive_bounds`, `decode_bounded` and `UnpackError` (`decode` unchanged); `board-io` gains `encode_document`; `board-core` unchanged.
- Open for the owner: refusing images the pipeline would change (D3); bounding concurrent imports per owner or server.

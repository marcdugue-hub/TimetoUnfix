# 0151 - Previews of the boards on the documents page

**Status**: Proposed (decisions of issue #350, 2026-12-24; change `board-thumbnails`).

## Context

On the documents page of an online server a board row was a title, a date and a More menu (decisions 0146, 0149). Issue #350 asks for a small preview of each board's first page, faithful to the export, without making the listing fetch the contents of every board. The overnight batch decisions add: populate the cache progressively (an existing board may show a placeholder until it is opened or edited), no backfill, regenerate after durable changes of the first page or its order, refuse an update computed for an older revision, keep the preview as online metadata (`.ttufx` files unchanged).

## Decision

- **Who draws** (D1): the board page of a signed-in owner draws the preview with the PNG path of the export: `pngLayers` (extracted from `buildFromSnapshot`, so both draw exactly the same layers) rasterized by `buildThumbnail` at 320 by 200 pixels (twice the 64 by 40 CSS pixels of a row) on the box of `thumbnailBox` (the content padded by 8% of its larger side, grown to 16:10 around its centre and to at least 320 by 200 board units, so a tiny drawing is not magnified), with the page's background and without the grid. `BoardGateway.firstPageKey` (the id of the first page, its background and its shapes) tells when the first page or the order changed; `firstPageThumbnail` takes the snapshot through `readPages` and answers `null` for a blank page, `undefined` while a gesture runs or a text is open. The server never renders.
- **A background read is local** (D1b): `readPages` sets a private `quiet` flag around its loop; its deltas are drawn and logged but reach no `onDelta` listener, so an online page sends no `select` and, while leading, no `goto` for the page switches. The export of all pages and of slides share `readPages`: an export run while leading no longer moves the followers (a fix).
- **When the editor sends** (D2): `src/app/collab/thumbnails.ts` is the only module of the page naming `/board/<name>/thumbnail`. `ThumbnailSchedule` fires 2 seconds after the last change of the key (the key of the join counts as a change), only when no own patch waits for the server, with the last sequence number received; a key equal to the last one sent fires nothing; `stale` is dropped; a failure (or a drawing that throws) is tried again at the next change, a busy editor 2 seconds later. `OnlineClient.sendThumbnails` starts it only once joined as owner, and `BoardPage.tsx` gives it a source only when the session has a CSRF token: guests and readers never send one.
- **Storage** (D3, schema version 11): `thumbnails (document PRIMARY KEY, seq, png)`, `png` NULL for a blank first page. `put_thumbnail` is one conditional upsert (`WHERE excluded.seq >= thumbnails.seq`) after checking the revision against the open room's `seq` (else `documents.seq`, 0 for a board never written). Storing reaches no room, numbers no patch and marks nothing dirty. `remove_board` deletes the row (Delete forever, the trash purge, an account deletion); a restore of a closed board deletes it. `GET /documents` gives `thumbnail` (the revision of a stored PNG, else `null`) on each board of `mine` and `shared`, never the bytes.
- **Routes** (D4): `PUT /board/{name}/thumbnail?rev=<n>` (PNG body, or empty for blank: 204; 400 `bad-thumbnail`; 409 `stale`; 403 `forbidden`) and `GET /board/{name}/thumbnail?rev=<n>` (200 `image/png` with `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=31536000, immutable` and `Content-Security-Policy: default-src 'none'`; 404 `not-found` for another revision). Both run `owner_request` first (the session, its token, the origin for `PUT`, the caller in the board's owner list). The log event `thumbnail-stored` carries the board and the revision only.
- **The row** (D5): `BoardPreview` puts before the title a link to the board, out of the Tab order and hidden from assistive technology, holding the picture (read with the CSRF header, shown from a blob URL revoked when the row goes away; the browser's HTTP cache serves a revision already read) or a placeholder on `--ttufx-color-background-alt`. The row padding goes from `space-3` to `space-2` vertically so that a row stays within 56 pixels. The Trash shows no preview. Review screen `documents-thumbnails`.
- **Limit**: `max_thumbnail_bytes` (default 262144, 0 refused at start).

## Security

- Both routes need the owner session and its `X-CSRF-Token` (and the server's `Origin` to write), then a caller in the board's owner list, all before the body is read: the right that lists the board. Another owner's board answers 403; guests and readers have no route.
- A preview is a picture of content the owners already store on the server; it leaves with the board. The body is capped by `max_thumbnail_bytes` and must start with the PNG signature; it is served with a fixed type, `nosniff` and `default-src 'none'`. One row per board.
- An older revision never replaces a newer one, and a revision beyond the board's is refused.

## Scope cuts

No rendering on the server and no backfill; no preview from a guest's or reader's page (edits made only by guests leave the stored preview as it was until an owner opens the board); a duplicate, an import and a board made from a template start without a preview; a version restored while the board is open keeps the stored preview until a connected owner's editor replaces it; no preview in the Trash, the Versions dialog, the page list, the desktop app or `.ttufx` files; no lazy loading and no live refresh of an open documents page; no in-memory cache of previews on the documents page.

## Choices made at apply

- A missing or non-numeric `rev` on `PUT` answers 400 `bad-thumbnail`, on `GET` 404 `not-found`.
- The page reads the listed previews as the rows mount, with no limiter of four reads at a time (the browser bounds its connections per host).
- The vertical padding of `space-2` applies to every row of the documents page, the Trash rows included (one rule for `.documents-row`).
- The key of the first page is computed after each own patch and each remote patch, never on a pointer move.

# Design

## Context

The Documents page (spec `documents-page`) lists the boards of a signed-in owner by folder (change `board-folders`): each row is a title link, a date and a More menu (`boardRow` in `src/app/documents/DocumentsPage.tsx`, styles `.documents-row` in `src/app/theme/screens.css`). The listing (`GET /documents`, `crates/board-server/src/documents.rs`) carries no board content. The server stores each board as a folded `Document` with its last sequence number `documents.seq` (`store.rs`); an open room holds the live `room.seq`, written back at its snapshots. The server has no renderer: it may use `board-model` and `board-file`, never `board-core`, and the drawing of a board is the page's SVG (`scene.ts`). The export already turns any page into a PNG from a synchronous snapshot (`snapshotExport` and `buildFromSnapshot` in `src/app/export/build.ts`; `readPages` in `gateway.ts` enters another page through `switchPage` and comes back within one task, without painting). The board page knows the owner's session and CSRF token (`account.csrf` in `BoardPage.tsx`) and every sequence number the server sends (`welcome.seq`, `patch.seq` in `src/app/collab/client.ts`, own patches echoed back). The schema is at version 10.

## Goals / Non-Goals

**Goals:**
- A preview of the first page in saved order in each board row, faithful to the export, with a placeholder for a blank or missing preview.
- The listing stays as light as today: a revision number per board, never contents.
- Previews filled progressively by owners' editors, keyed by board revision, never overwritten by an older computation, readable only by an owner of the board.
- About 4 hours of work (Part A server about 1 h 30, Part B page about 2 h 30; see the scope cuts below).

**Non-Goals (scope cuts, recorded for later):**
- No rendering on the server and no backfill job: an existing board shows the placeholder until an owner opens or edits it (overnight decision).
- No preview from a guest's or reader's page (they have no session): edits made only by guests while no owner is connected leave the stored preview as it was until an owner opens the board. The preview may then show an older state of the first page; it is never shown for a revision other than its own, and it is replaced at the next owner's visit.
- A duplicate, an import and a board made from a template start with no preview (no copy of the source's preview).
- A version restored while the board is open keeps the stored preview until a connected owner's editor replaces it (the restore arrives as a patch and changes the first page like any edit); a restore of a closed board removes it.
- No preview in the Trash, in the Versions dialog, in the page list (spec `pages` says it draws none) or in the desktop app.
- No preview in `.ttufx` files: the archive format is unchanged (spec `document-file` untouched).
- No lazy loading by viewport: the page fetches the previews of the listed rows, four at a time.
- No live refresh of an open Documents page when a preview changes (it shows it at its next load, as the other actions of the page).
- No in-memory cache of previews on the Documents page (cut at review, for the 4-hour budget): the URL holds the revision and the answer is `immutable`, so the browser's HTTP cache already serves a revision fetched before; the page revokes its blob URLs when it leaves.
- No off-screen renderer: the export reads the drawn scene (`scene.exportParts()`), so drawing another page without entering it would need a second `Scene`; the background read stays `readPages`, made local (D1b).
- No e2e test of the co-owner's row: the co-owner's right to read is a server scenario (`A co-owner reads the preview`), the row drawing is the same for both sections.

## Decisions

### D1. Who draws: the owner's editor, with the export

The server cannot draw (no `board-core`, no SVG renderer, and a second renderer would not be faithful). The board page of a signed-in owner already holds the document and the export code, so it draws the preview and uploads it. Alternatives rejected: rendering with `ttufx render` on the server (another binary in the image, a second code path, CPU on the server, and the brief asks to reuse the export); drawing on the Documents page (it would need every board's contents, which the brief forbids).

`src/app/export/thumbnail.ts` (pure parts tested by Vitest):
- `thumbnailBox(content: Rect | null): Rect | null`: `null` for no content (blank page); else the content box padded by 8% of its larger side, grown to the 16:10 ratio around its centre, and grown again to at least 320 by 200 board units so that a tiny drawing is not magnified beyond the scale 1.
- `THUMBNAIL_SIZE = { w: 320, h: 200 }`: the PNG is drawn at twice the 64 by 40 CSS pixels of the row (sharp on a Retina screen), at the scale `320 / box.w`.
- `buildThumbnail(snapshot)`: the PNG layers of the snapshot rasterized at that size, with the page's background and without the grid. `buildFromSnapshot` takes `choices.scale` from the export's fixed scales; the refactor extracts its loop over the layers into `pngLayers(snapshot, choices)` that both call, so the preview draws exactly what a PNG export draws (shadows, pictures, fonts, page background).

`BoardGateway` gains `firstPageKey(): string` (a cheap signature: the id of the first page, its background, and the JSON of its shapes as `board.document()` gives them; the order of the pages is covered by the id) and `firstPageThumbnail(): Promise<Uint8Array | null>`: `readPages([firstId], …)` takes the PNG snapshot with `box: thumbnailBox(contentBox)`, then builds it; `null` for a page with no shape. It returns `undefined` (try later) while a gesture is in progress or a text is being edited, so it never ends an edit nor switches page under a gesture; when the first page is on display no `switchPage` is sent at all.

### D1b. A background read is local

`readPages` sends `switchPage` through `send`, and `send` calls every `onDelta` listener. In an online board `CollabClient.local` is one of them: on the page switch it sends a `select` for the other page (the server releases the holds of the selection, then takes them again on the way back, and another participant may win them in between) and, while the page leads (decision 0117), a `goto` that moves every follower to the first page and back. The core's `switchPage` records no patch, so nothing else reaches the room, but these two messages must not leave. `BoardGateway` gains a private flag `quiet`, set by `readPages` around its loop (in a `try`/`finally`): while it is set, `send` draws and keeps its log as today but calls no `onDelta` listener. The page and selection at the end of the read are those of the start, so no listener misses a change (the camera subscription and the template save of `BoardPage.tsx` see nothing either, which is right). The export of all pages and of slides share `readPages` and become local too: an export run while leading no longer moves the followers (a fix, recorded in the decision). Scenario: `A preview drawn in the background shows nothing to the participants`.

### D2. When the editor sends: `src/app/collab/thumbnails.ts`

The only module of the page naming `/board/<name>/thumbnail` (added to `src/layering.test.ts` like `links.ts`):
- `putThumbnail(fetcher, csrf, board, rev, bytes | null)`, `getThumbnail(fetcher, csrf, board, rev): Promise<Blob | null>`.
- `ThumbnailSchedule` (pure, Vitest, driven by a fake clock): fed by the client with `seen(seq)`, `pending(count)` and `changed(key)`; it fires once after the join, then 2 seconds after the last change of the key, only when no own patch waits for the server (so the revision sent is the one the picture shows, and the change is durable: numbered by the server); a key equal to the last sent one fires nothing. A refusal `stale` is dropped silently (a newer preview exists); a network failure retries at the next change.

`CollabClient` creates the schedule only when it joined as `owner` and the page has a CSRF token (`BoardPage.tsx` passes it); guests and readers never create one. The listener runs after each applied delta (own or remote), reads `gateway.firstPageKey()`, and on fire calls `gateway.firstPageThumbnail()` then `putThumbnail`. Nothing is sent to the room; nothing enters the history.

### D3. Storage (schema version 11)

```sql
CREATE TABLE thumbnails (
  document TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,   -- the board revision the preview was computed for
  png BLOB                -- NULL: a blank first page
);
```

Migration: a block `if version < 11` after the block of version 10, in one transaction like it, with `CREATE TABLE IF NOT EXISTS thumbnails` and `PRAGMA user_version=11`; a store opened again at version 11 runs nothing (scenario `A server restarted keeps its previews`).

`Store::put_thumbnail(name, seq, png, current_seq)` in one statement: `INSERT … ON CONFLICT(document) DO UPDATE … WHERE excluded.seq >= thumbnails.seq`, after checking `seq <= current_seq`; zero rows changed means `stale`. `current_seq` is the open room's `seq` when a room is open (read under the rooms lock as `documents::rename` does), else `documents.seq` (0 for a board never written). `remove_board` deletes the row in its transaction (Delete forever, the trash purge, the account deletion); the closed-room branch of `versions::restore` deletes it. The listing joins `thumbnails` and gives `thumbnail: seq` when `png IS NOT NULL`, else `null`, selecting only `seq` and `png IS NOT NULL`, never the bytes. Storing a preview touches neither `documents.seq` nor a room: the handler sends nothing to the room, numbers no patch and does not mark the room dirty, so the board revision after a `PUT` is the one before it. Alternative rejected: a column on `documents` (a board may have no `documents` row yet, and the listing would load the blob with the row).

### D4. Routes (`crates/board-server/src/thumbnails.rs`)

| Route | Body | Answer |
|---|---|---|
| `PUT /board/{name}/thumbnail?rev=<n>` | PNG bytes, or empty for blank | 204; 400 `bad-thumbnail`; 409 `stale`; 403 `forbidden` |
| `GET /board/{name}/thumbnail?rev=<n>` | none | 200 `image/png`; 404 `not-found`; 403 `forbidden` |

Each handler first runs `session::owner_request(&hub, &headers, &name, origin_required)` (`true` for `PUT`, `false` for `GET`, which still needs the session and its `X-CSRF-Token`, as `GET /documents`): the session, its token, the origin, then the caller in the board's owner list (`Store::is_owner`, the same list that puts a board in My boards or Shared with me), else 403 `forbidden`. Another owner's board answers 403 like every board route of the Documents page (`PUT /board/{name}/folder`, versions, links); the folders routes answer 404 only for another owner's folder id, which has no counterpart here. Then and only then reads the body with `axum::body::to_bytes` capped at `max_thumbnail_bytes` (over: 400 `bad-thumbnail`). A non-empty body must start with the 8-byte PNG signature (else 400 `bad-thumbnail`); the server does not decode it. A missing or non-numeric `rev` is 400 `bad-thumbnail`. `GET` answers with `Content-Type: image/png`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=31536000, immutable` (the URL holds the revision, so a cached answer is never stale) and `Content-Security-Policy: default-src 'none'`; 404 when `rev` is not the stored PNG's. Log lines: `thumbnail-stored` with the board name and the revision only (never bytes), as the other routes log.

The page reads a preview with `fetch` and the CSRF header (an `<img src>` cannot send it), then shows it from a blob URL, revoked when the row or the page goes away. A revision already fetched comes from the browser's HTTP cache (the URL holds the revision, the answer is `immutable`); no in-memory cache (scope cut).

### D5. The row (spec MODIFIED "The documents page shows each board as a row")

`boardRow` puts, before the title link (or the rename form), `<a class="documents-preview" href=… tabindex="-1" aria-hidden="true">` holding either `<img alt="" width="64" height="40">` or an empty placeholder `<span class="documents-preview-empty">`. Both are 64 by 40 pixels, `flex: none`, with the control radius and a 1px border on the divider colour; the placeholder is filled with `--ttufx-color-background-alt`. The row padding goes from `space-3` to `space-2` vertically so that a row with a 40-pixel preview stays under 56 pixels; the title keeps `flex: 1 1 120px`, so the date and More stay on the same line at 1280 pixels. The Trash rows are unchanged. All colours come from existing tokens, so a server theme applies (spec `server-theme`) without a new token. Review screen: `documents-thumbnails` (My boards with a picture and a placeholder) in `e2e/screens/`.

### D6. Testing the picture end to end

The e2e tests read the preview through the page: a helper `previewPixels(row)` draws the row's `<img>` on a canvas in the page and returns its corner pixels and whether it holds a colour other than the background (the Post-it). Page backgrounds `#ffe2df` and `#d6edfe` (palette tones of spec `pages`) tell the first page apart without depending on antialiasing. The tests wait for the `PUT` answer (`page.waitForResponse`) rather than sleeping when the scenario says "waits until its preview is sent".

### HostAdapter

Nothing goes through the HostAdapter: previews exist only on the online Documents page and the online board page; the desktop app neither draws nor sends one.

## Security

- **Who may read and write.** Both routes need the owner session and its `X-CSRF-Token`, `PUT` also the server's `Origin`, then a caller in the board's owner list, all before the body is read (403 `forbidden`). These are the rights of listing the board: a co-owner sees the preview of a board shared with it, a removed co-owner no longer does, guests and readers (no session) never do.
- **What is stored.** A preview is a picture of content the owners already store on the server (the board itself); it adds no personal data, and leaves with the board (Delete forever, purge, account deletion). The privacy page already says the server keeps the boards' contents; it is not changed.
- **Abuse.** The body is capped by `max_thumbnail_bytes` (default 256 KiB, read before any allocation beyond it) and must carry the PNG signature; it is served with `nosniff`, a fixed `image/png` type and a `default-src 'none'` policy, so a crafted body cannot run as a page. One row per board bounds the storage to the number of boards.
- **Integrity.** An older revision never replaces a newer one, and a revision beyond the board's is refused, so a slow or buggy client cannot pin a stale preview.

## Risks / Trade-offs

- **`switchPage` in the background.** When the user is on another page and the first page changes (a remote edit or a reorder), the preview enters the first page and comes back in one task, as the export of all pages does. Its local side effects (camera and selection kept per page, no paint) are covered by the scenario "Making a preview changes nothing on the board"; its online side effects (a `select` and a `goto` sent to the room) are removed by D1b and covered by "A preview drawn in the background shows nothing to the participants". Mitigation: skipped while a gesture or a text edit is in progress, retried at the next change or the next idle 2 seconds.
- **Cost in the editor.** `firstPageKey` serialises the first page after each delta; with the cap of 10,000 shapes this is a few milliseconds and is done once per delta, not per frame. The PNG is built at most once per 2 seconds of calm.
- **Several owners connected** each send a preview; the server keeps the highest revision, so at most a few redundant requests per change.
- **Stale preview when only guests edit** (Non-Goals): accepted by the overnight decision of progressive filling.

## Apply notes

- The guard of task 3.1 "The preview routes need the session, its token and the server's origin" was shown failing with the `PUT` check replaced by `with_csrf` alone: the planned scratch edit `owner_request(…, false)` still refuses a sent foreign `Origin`.
- The guards of task 6.1 hold after task 5.2 (6.2 needed nothing); the test of "Emptying the first page" waits for the send of the join before deleting, so that only a send after the change passes it. 6.4 and 6.6 needed nothing either.
- A drawing that throws is tried again at the next change (found while checking the guest guard; its own Red and Green).
- No limiter of four reads at a time on the documents page; a missing `rev` answers 400 on `PUT` and 404 on `GET`; the `space-2` padding applies to every row, the Trash included (decision 0150, "Choices made at apply").

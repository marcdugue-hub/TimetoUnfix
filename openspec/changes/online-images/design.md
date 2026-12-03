# Design

## Context

- Local images (spec `image-import`, decision 0052): the page hands the bytes of a file to the core (`board.prepare_image`, which calls `board_file::image::prepare` through `board-io`): the content decides the type (PNG, JPEG or SVG), the limit is `MAX_BYTES` = 20 MiB (`board-file`, with copies in `src/host/index.ts` and `electron/images.ts` pinned by `src/limits.test.ts`), JPEG and PNG metadata are stripped without decoding, SVG is sanitized; the asset id is the lowercase SHA-256 of the prepared bytes (`board_file::asset_id`). The page then decodes the picture once (`decodes`) and places it with one `placeImages` input (one undo step). An image shape names its asset (`Shape.asset`); the bytes live in the core of the page; a shape whose asset is missing shows the placeholder.
- Online (decisions 0101, 0107, 0108): `board-server` (axum, SQLite store `board-server.sqlite` in `data_dir`, rooms in memory, TOML config with `deny_unknown_fields`), patches carry shapes and never bytes. The role comes from the join address (`?role=`) until owner-auth (#246). The page talks to the server through `src/host/online.ts` (`BoardTransport`, web host only). The page served by the server carries a CSP (`img-src 'self' data: blob:`, `connect-src 'self' wss:`).
- Today an image imported online reaches the others as a placeholder.

## Goals / Non-Goals

**Goals**

- Every participant sees the pictures of the board; the bytes travel once per participant, are stored once per content, and are checked again on the server.
- Upload tied to a joined owner or guest; quotas per owner account; minimum free disk; garbage collection.
- Server frugality: no decoding, no re-encoding, no thumbnail on the server (the pipeline only walks chunks and parses XML).

**Non-Goals**

- Real authentication, owner accounts, share links (#246, #247): the rule of D2 is a stop-gap.
- A rate limit of uploads beyond the quota (see Risks).
- Images in the patches or in the welcome (bytes stay out of the WebSocket).
- Any change of the desktop app, of local documents or of the `.ttufx` format.

## Decisions

### D1. One pipeline, run twice

The page keeps its local pipeline (metadata never leaves the participant's machine) and uploads the **prepared** bytes. The server runs `board_file::image::prepare` again on what it receives, ignoring the request's `Content-Type` and any name, and stores the bytes **it** prepared under `asset_id` of them. The pipeline is idempotent (prepare(prepare(x)) == prepare(x), a new `board-file` test for PNG, JPEG and SVG, written first), so an honest page gets back the id it computed. The page places the shape only when the answered id equals its local id; otherwise the file is refused as `unsafe` (a tampered or non-idempotent case never shows divergent pictures).

`board-server` already may depend on `board-file` (`layering.rs`); the server uses only `board_file::image` and `board_file::asset_id`, never `board-core`.

### D2. Authentication until owner-auth (#246)

Simplest workable rule: **an upload is authorised by being a participant joined to that board now.**

- At each join of an owner or a guest the server draws an upload key: 32 bytes from the OS (`getrandom`, new dependency of `board-server`, added to `layering.rs`), hex-encoded. It is kept in the `Participant` entry of the room and sent in the welcome as `"upload": "<key>"`. A reader gets no key (no `upload` field). Older pages ignore the field.
- `POST /board/{name}/media` requires `Authorization: Bearer <key>`; the server looks up the room `name` in memory and a participant of it holding that key (the key is never logged). No room, no key, a wrong key, a key of another board, a key of a participant who left: 403 `forbidden`.
- The key is not the author seed (seeds appear in shape ids, so every participant knows them).
- #246 replaces the source of identity (an owner session) but keeps the route and the ownership rule of D6.

### D3. Routes, statuses and headers

| Route | Answer |
|---|---|
| `POST /board/{name}/media` | body = bytes; 201 `{"id","mime","size"}` when new on the server, 200 with the same body when already stored; errors as JSON `{"code": …}` |
| `GET /media/{id}` | 200 bytes; 404 when `{id}` is not `^[0-9a-f]{64}$` or not stored |
| `OPTIONS` on both | CORS preflight |

- `/media/` and not `/assets/`: Vite writes the page's own files under `/assets/`, served by the fallback of the web page.
- Error codes: 403 `forbidden`, 413 `too-large`, 415 `unsupported`, 422 `unsafe`, 507 `quota-exceeded`, 507 `disk-low`. Checks in that order (auth, size, content, quota, disk), so an unauthorised client never makes the server parse anything.
- Body limit: `DefaultBodyLimit::max(MAX_BYTES + 1)` on the upload route only, and the handler answers `too-large` when the body is longer than `MAX_BYTES` or the limit triggers (the axum default of 2 MB would refuse legitimate images). The WebSocket `max_message_bytes` is untouched.
- `GET` headers: `Content-Type` = the `mime` stored at upload (decided by the content, D1), `Cache-Control: public, max-age=31536000, immutable` (content addressed: an id never changes bytes), `ETag: "<id>"`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` (an SVG opened directly in a tab runs no script, loads nothing, and is sandboxed as a unique origin), `Cross-Origin-Resource-Policy: cross-origin`. The policy of the web page (`CONTENT_SECURITY_POLICY`) is not sent on these routes.
- CORS: both media routes answer `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST`, `Access-Control-Allow-Headers: authorization, content-type`, never `Allow-Credentials`. Needed by the dev bench and the e2e tests (page on the Vite port, server on 7171); harmless because the upload is authorised by a bearer key and no cookie exists. The served page is same-origin and needs none.
- `GET /media/{id}` is not authenticated: the id is a 256-bit hash of the content, known only to those who saw the board. Recorded as a choice (D11); #246 may add a check.

### D4. The SVG allow-list (unchanged, reused, stated here precisely)

The server applies exactly the sanitizer of `image-import` (`board-file/src/image.rs`), whose rules are:

- **Elements kept** (SVG namespace or no namespace only): `svg g defs symbol use title desc style switch path rect circle ellipse line polyline polygon text tspan textPath image marker linearGradient radialGradient stop pattern clipPath mask filter` and the filter primitives `feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence`. Every other element is removed **with its content**: `script`, `foreignObject`, `a`, `iframe`, `object`, `embed`, `audio`, `video`, `canvas`, `metadata`, the animation elements (`animate`, `set`, `animateTransform`, `animateMotion`, which could rewrite an `href`), any element of another namespace. The root must be `svg`.
- **Attributes**: any attribute in another namespace is dropped except `xlink:href`, `xml:space` and `xml:lang`; every attribute whose local name starts with `on` (case-insensitive) is dropped; `href` / `xlink:href` are kept only for `#id` or a `data:` URL of `image/png`, `image/jpeg`, `image/gif` or `image/webp` in base64 (never `data:image/svg+xml`, never `http(s):`, never `javascript:`); any other attribute holding a `url(` that does not start with `#` is dropped; any attribute whose value, with spaces and control characters removed, contains `javascript:` is dropped. `use`, `image` and `feImage` without a kept reference are removed.
- **Refused** (`unsafe`): a `style` element or attribute with `@import`, `expression(`, `javascript:`, a CSS escape `\`, or a `url(` outside the document; a document type that declares an entity. Not well-formed XML, a non-UTF-8 file, an unknown prefix: `unsupported`.
- Comments, processing instructions and the XML declaration are dropped; the output is re-serialised with escaped values, so the stored SVG is the sanitizer's own text, never the uploaded one.

This change adds no rule to the sanitizer; it adds server tests (sync-server scenarios) proving the four classes of the brief (script, event attribute, external reference, `foreignObject`) on the upload path, and the defence in depth of D3 (served type from the content, `nosniff`, the sandbox policy), and on the page the SVG is still drawn only as an `img` from a blob URL.

### D5. Storage

Schema version 2 of `board-server.sqlite` (migration at open, from `user_version` 1):

```sql
ALTER TABLE documents ADD COLUMN owner TEXT NOT NULL DEFAULT '';
CREATE TABLE media (
  id TEXT PRIMARY KEY, mime TEXT NOT NULL, size INTEGER NOT NULL, bytes BLOB NOT NULL,
  created INTEGER NOT NULL, unused_since INTEGER            -- NULL while named
);
CREATE TABLE document_media (document TEXT NOT NULL, media TEXT NOT NULL,
  PRIMARY KEY (document, media));
```

- Bytes are stored uncompressed (PNG and JPEG are compressed already). One row per content: an upload of known bytes adds a link, not a row.
- A link (`document_media`) is added at upload (the board of the URL) and, at each write of a document, for every asset its shapes name on any page. Links are never the source of truth for the GC (D7), only for the quota.
- A document row may not exist yet when the first upload happens (an unknown board starts empty): the link is still written; the owner of a document without a row is the admin account (D6).

### D6. Quotas and free disk

- Owner of a document: the `owner` column; `''` means **the server's admin account**. Until #246 every document has `''`, so every document counts against the admin quota. #246 writes the signed-in owner at creation.
- Quota of an owner: `admin_quota_bytes` for `''`, `owner_quota_bytes` for any other.
- Usage of an owner: the sum of `size` of the distinct media linked to at least one of its documents. An upload whose bytes are already linked to a document of the same owner adds nothing; otherwise usage + size > quota → 507 `quota-exceeded`. A guest uploads to a board, so its bytes count against that board's owner (brief).
- Free disk: when the bytes are new on the server and `available_space(data_dir) - size < min_free_disk_gb × 10⁹` → 507 `disk-low`. The existing start/snapshot warning stays.
- Log: `upload` (info: board, id, size, new), `upload-refused` (warn: board, code), `quota-high` (warn, at `warn_ratio` of a quota).
- Check and insert happen in one blocking task holding the store's connection lock, so two concurrent uploads cannot both pass the last bytes of a quota.

### D7. Garbage collection

- A task started with the server runs every `media_gc_seconds`: it computes the set of asset ids named by every stored document (decompressed) and every room in memory (under each room's lock, one at a time), then, in one transaction: sets `unused_since = now` on media not named and with `unused_since IS NULL`, clears it on named media, then deletes media whose `unused_since` is at least `media_grace_seconds` old (so a grace of 0 removes an unnamed image at its first pass), with their links, and logs `media-collected` (id, size). Links whose document no longer names the media and whose media is named elsewhere are deleted too, so a quota stops counting an image its owner removed.
- "Snapshot" in the brief: the server keeps one stored snapshot per document today (the `documents` row); a later change that keeps more snapshots adds them to the named set.
- The grace delay (default one day) covers an upload not yet placed and an undo of a deletion during a workshop.
- Cost: one pass over the stored documents per interval (default hourly); acceptable at the sizes of `sync-server` (100 boards held, 10 000 shapes per document).

### D8. Configuration

New fields of `Config` (all with defaults, `deny_unknown_fields` kept), documented in `board-server.example.toml`:

| Field | Default |
|---|---|
| `admin_quota_bytes` | 5 000 000 000 |
| `owner_quota_bytes` | 1 000 000 000 |
| `media_gc_seconds` | 3600 |
| `media_grace_seconds` | 86 400 |

The image size limit is **not** a field: the owner asked for the same limit as the desktop (`MAX_IMAGE_BYTES`), and the server uses the `board-file` constant itself, so the three copies stay pinned by the existing test. This is the one exception to "every limit in the configuration", by the owner's decision.

### D9. The page

- `src/host/online.ts` (host side, types only from the core): `BoardTransport` gains `upload(address, key, bytes): Promise<UploadAnswer>` and `download(address): Promise<Uint8Array | null>` on the web host, with `fetch`. `UploadAnswer` = `{ ok: true, id } | { ok: false, code }`; a network failure is `{ ok: false, code: 'unreachable' }`. These are the only shell-dependent parts and they go through the `HostAdapter` (`host.boardTransport`); the Electron host has no transport, so the desktop never uploads.
- `src/app/collab/media.ts` (pure, Vitest): `mediaAddresses(boardAddress)` → `{ upload: 'http(s)://host/board/<name>/media', picture: (id) => 'http(s)://host/media/<id>' }` (`ws` → `http`, `wss` → `https`, the query dropped).
- `OnlineClient` keeps the `upload` key of the last welcome, and gives the gateway an `AssetSharing` (`upload(bytes, id)`, `fetch(id)`) through a new `OnlineGateway.setSharing(sharing | null)`; `null` for a local page.
- The gateway: `importImageFiles`, the drop, the paste of pictures and `placeCards` already funnel through `addImageAsset` then `placeImages`. Between them, when sharing is set, each taken asset is uploaded (sequentially, in file order) and a refusal turns into an `ImageRefusal` with a new reason (`quota`, `disk`, `forbidden`, `unreachable`; `too-large`/`unsupported`/`unsafe` map to the existing ones; an id mismatch is `unsafe`), and the fresh asset is discarded. Without a key (reader) the reason is `forbidden` and no request is made. One `placeImages` input still carries all accepted files: one undo step. A card refused by the server stops the card gesture as a file that cannot be read does today.
- Missing assets: after each welcome and each remote patch, the client collects the asset ids the document names and the core does not hold, and fetches each once per session (a set of ids requested; a failed fetch is retried at the next welcome), at most 4 at a time. The bytes go through `addImageAsset`; when the answered `assetId` differs from the requested id the asset is discarded (placeholder stays). Then the image redraws (the blob URL cache already keys by id).
- Undo, redo, duplicate, copy and paste re-use an asset the server already holds (within the grace delay); no upload.
- i18n: `error.imageQuota`, `error.imageDisk`, `error.imageForbidden`, `error.imageUnreachable` in `en.ts` and `fr.ts`; `refusalKey` maps the new reasons.

### D10. Tests

- Rust first: `board-file` idempotence; `board-server/tests/media.rs` (new) with real HTTP clients against servers started by `tests/common` with per-test configs (small quotas, `min_free_disk_gb` huge, GC 1 s): every sync-server scenario. HTTP client in tests: the existing `tokio` + a small HTTP/1.1 request over `TcpStream` in `tests/common`, so no new dev dependency (or `hyper` if already in the tree through axum; decided at apply, recorded in D12).
- Vitest: `media.ts` addresses; the client's handling of the welcome key, of missing assets (fake transport), and of an id mismatch; `refusalKey` of the new reasons; the dictionaries.
- E2E: `e2e/online-images.spec.ts` on the shared server (7171) for the sharing scenarios; a helper `e2e/helpers/server.ts` that starts the built `target/debug/board-server` with a temporary config and data directory on a free port, for the quota and disk scenarios (stopped at the end of the test, by its own PID); an unreachable upload by `page.route` aborting the media POST; an altered picture by `page.route` fulfilling the media GET. The served-page scenario joins the served server of `online-client` (7172). Multi-user through `joinBoard` (several contexts).

### D11. Choices made without the owner (nobody could be asked)

- Upload authorised by a per-join random key given in the welcome (D2); readers get none.
- Picture reads (`GET /media/{id}`) not authenticated: content-addressed (D3).
- CORS `*` on the media routes, no credentials (D3).
- Until #246 every document belongs to the admin account: the 1 GB owner quota exists in the configuration and the code but cannot be reached yet (D6).
- Image size limit shared with the desktop, not configured (D8).
- Route prefix `/media/` (D3); 507 for quota and disk.
- Grace delay of one day by default (D7).
- The page uploads the prepared bytes and requires the same id back (D1).

### D12. Layering

- `crates/board-server`: + `getrandom` (and `board-file`, already allowed); `layering.rs` lists it.
- `src/host/online.ts`: no import of values from `src/core-pkg` (none at all).
- `src/app/collab/media.ts`: pure, no import. The gateway stays the only module that imports values from `src/core-pkg`.

### D13. Choices made at apply

- The HTTP client of the Rust tests is a small HTTP/1.1 request over `TcpStream` in `tests/common` (no new dev dependency); `board-file` is a regular dependency of `board-server`.
- The disk and collection scenarios live in `tests/binary.rs`, since they read the log lines of the process.
- `upload-refused` is logged for the quota and the disk refusals (the spec names `disk-low`).
- A reader's refusal follows the owner's change of language only if the page reads the document's language after a remote patch: the gateway now does so when it changed (spec `i18n`, reader scenario).

## Risks / Trade-offs

- [A guest floods uploads] → bounded by the owner's quota and the free disk; each upload costs one parse of at most 20 MiB. A request rate limit can come later with #246.
- [Undo of a deletion older than the grace delay] → the image comes back as a placeholder for the others; the grace is one day by default.
- [SQLite holds large blobs] → images are at most 20 MiB and the quota bounds the total; WAL keeps readers non-blocking.
- [Unauthenticated reads by hash] → requires knowing a 256-bit id from the board itself.
- [Sanitizer bug] → mitigated by the served type, `nosniff`, the sandbox policy, and the page drawing SVG only as an `img`.

## Migration Plan

Database `user_version` 1 → 2 at open (add the `owner` column, create `media` and `document_media`); existing documents get the admin owner. The welcome gains an optional field. No `.ttufx` change.

## Open Questions

- Should picture reads be limited to participants once accounts exist (#246)?
- Should the server compress SVG bytes in the store? Not needed now.

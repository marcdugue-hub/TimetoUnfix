# 0109 - Online images: uploaded once, checked again, shared by every participant

**Status**: Proposed (owner's decisions of issue #239, 2026-12-02; change `online-images`; the choices of D11 were made without the owner). Builds on 0052 (image import), 0107 (sync server) and 0108 (online client).

## Context

An image imported in an online document reached the other participants as a placeholder: patches carry shapes, never bytes. The owner asked for an authenticated upload, storage once by content, a long cache, a content-decided type, a sanitized SVG under a restrictive policy, the desktop size limit, per-owner quotas, a minimum free disk, and the collection of unused images.

## Decision

- **D1. One pipeline, run twice**: the page uploads the bytes it prepared; the server runs `board_file::image::prepare` again (the request's type and name are ignored) and stores what it prepared under its SHA-256. The pipeline is idempotent (a `board-file` test), so an honest page gets its own id back; another id is refused as `unsafe` on the page.
- **D2. Upload key**: each owner or guest join draws 32 random bytes (`getrandom`), sent as `upload` in the welcome; a reader gets none. `POST /board/{name}/media` needs `Authorization: Bearer <key>` of a participant joined to that board now; otherwise 403 `forbidden`. Replaced by owner sessions with #246.
- **D3. Routes**: 201 (new) or 200 `{id, mime, size}`; errors `{code}`: 403 `forbidden`, 413 `too-large`, 415 `unsupported`, 422 `unsafe`, 507 `quota-exceeded` / `disk-low`, checked in that order. `GET /media/{id}` (64 lowercase hex digits, else 404) with the stored type, `Cache-Control: public, max-age=31536000, immutable`, `ETag`, `nosniff`, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`, `Cross-Origin-Resource-Policy: cross-origin`; CORS `*` without credentials and an `OPTIONS` preflight on both routes. The body limit of the upload route is `MAX_BYTES + 1`.
- **D4. SVG**: the allow-list of `image-import`, unchanged, proven on the upload path by server tests (script, event attribute, outside reference, `foreignObject`, styles that import, entities).
- **D5. Storage**: schema version 2 of `board-server.sqlite`: `documents.owner` (`''` is the admin account), `media` (one row per content, `unused_since`), `document_media` links written at upload and at each document write.
- **D6. Quotas**: `admin_quota_bytes` (5 GB) and `owner_quota_bytes` (1 GB) in the configuration; usage is the distinct images linked to an owner's documents; a guest's upload counts against the board's owner; new bytes must leave `min_free_disk_gb`. Check and insert in one transaction under the store's lock. Logs `upload`, `upload-refused`, `quota-high`.
- **D7. Collection**: every `media_gc_seconds` (1 h) the server gathers the assets named by stored documents and rooms in memory, marks unnamed images, clears named ones, removes those unnamed for `media_grace_seconds` (1 day) with their links (`media-collected`), and drops links of documents that no longer name an image named elsewhere.
- **D8. Size limit**: the desktop constant `MAX_BYTES` (20 MiB), not configured, by the owner's decision.
- **D9. Page**: `BoardTransport.upload` / `download` (web host, `fetch`); `mediaAddresses` (ws→http, wss→https); `OnlineClient` keeps the key and gives the gateway an `AssetSharing`; the button, the drop, the paste and the cards upload each asset between `addImageAsset` and `placeImages` (still one undo step); a refusal discards the fresh asset and names the file (`error.imageQuota`, `imageDisk`, `imageForbidden`, `imageUnreachable`, fr and en). Missing pictures are fetched once per id, 4 at a time, retried at the next welcome; bytes whose id differs are discarded. A remote change of the document's language is read again by every page.
- **D10. Tests**: `board-server/tests/media.rs` (HTTP/1.1 over `TcpStream`, no new crate), disk and collection scenarios in `tests/binary.rs` (they read the log); `e2e/online-images.spec.ts` on the shared server, dedicated servers through `e2e/helpers/server.ts`, the served page under its policy.
- **D11. Choices without the owner**: the per-join key; unauthenticated picture reads (content-addressed); CORS `*`; every document owned by the admin account until #246; route prefix `/media/`; 507 for quota and disk; one day of grace.

## Consequences

- The served page needed no new policy directive (same origin).
- Pictures are read without authentication by whoever knows their 256-bit id; #246 may restrict them.
- An undo of a deletion older than the grace delay brings back a placeholder for the others.

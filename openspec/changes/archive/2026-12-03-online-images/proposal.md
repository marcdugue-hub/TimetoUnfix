# Proposal

## Why

Images exist locally (spec `image-import`, decision 0052): the page takes a file in, strips its metadata or sanitizes its SVG, and stores the bytes as an asset named by their SHA-256. In an online document (decisions 0101, 0107, 0108) only the shape travels: its patch names the asset, but the bytes never leave the page that imported them, so every other participant sees the placeholder of a missing asset. Issue #239 asks that images added to an online document reach every participant, safely and within quotas, and that the server stays frugal.

## What Changes

- **Upload**: in an online document, every asset the page takes in (Import image button, drop, paste of a picture, card) is sent to the server after the local pipeline and before the shapes are placed. The server accepts it only from a participant joined to that board as owner or guest, identified by an upload key given in its welcome (the simplest rule until owner-auth #246).
- **Checked again on the server**: the server runs the same pipeline as the desktop (`board-file`): the content decides the type (never the name nor the declared type), the same size limit (`MAX_IMAGE_BYTES`, 20 MiB), metadata stripped, SVG sanitized with the same strict allow-list; a file that cannot be made safe is refused with a clear message.
- **Stored once by content hash** in the server's database, shared by every document and copy that names it.
- **Served** at an address of its own with the type decided at upload, a long immutable cache, `nosniff` and a restrictive content security policy (no script, no outside resource).
- **Other participants** fetch the pictures their board names and take them in through the same local pipeline: a picture whose hash does not match its name is not shown.
- **Quotas**: a storage quota per owner account (configuration: 5 GB for the server's admin account, 1 GB for other owners); a guest's images count against the owner of the document; an upload beyond the quota or under the minimum free disk is refused with a message.
- **Garbage collection**: images that no stored document and no board in memory names any more are removed after a grace delay of the configuration.
- New messages of refusal in English and French.
- Unchanged: the desktop app and local documents (no server, no upload), the `.ttufx` format, the patch format.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `sync-server`: upload endpoint tied to a joined participant, server-side preparation and sanitizing, serving with checked type and cache, quotas and free disk, garbage collection, the new limits of the configuration file.
- `image-import`: in an online document an image is placed only once the server accepted its bytes; the refusals of the server join the alert.
- `online-client`: the page fetches, checks and shows the pictures of the board from the server.
- `i18n`: the messages of the online refusals in both languages.

## Impact

- Code: `crates/board-server` (routes `POST /board/{name}/media` and `GET /media/{id}`, upload key in the welcome, store tables `assets` and `document_assets`, quota, GC task, configuration fields), `crates/board-file` (the existing `image::prepare` reused by the server; an idempotence test), `src/host/online.ts` (asset upload and download beside the board transport), `src/app/collab/` (welcome key, media addresses, fetch of missing assets), `src/app/board/gateway.ts` (a sharing hook awaited before placement), `src/i18n/` (fr, en), `e2e/` (multi-user image tests, a helper that starts a dedicated server with small limits).
- Dependencies: `getrandom` in `board-server` (upload keys); `layering.rs` updated.
- Wire: the welcome gains an optional `upload` field (ignored by older pages). No change of the `.ttufx` format.
- Decision record: next free number (`online-images`).

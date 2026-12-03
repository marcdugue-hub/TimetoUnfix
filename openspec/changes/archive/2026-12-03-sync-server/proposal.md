# Proposal

## Why

The spike's relay (decision 0102) holds boards in memory only, carries opaque whole records of the current page, and trusts every participant. The online mode (decision 0101) needs the real server: documents that survive a restart, typed patches (decision 0104) validated against the shape table, and rights enforced server-side from the start (owner, guest, reader, and the lock of decision 0106), before accounts and share links arrive (#246, #247).

## What Changes

- `crates/board-server` grows from the relay into the server of the online mode (issue #237): one **room** per open document, created at the first join and unloaded after an idle delay once the last participant left; every accepted patch numbered, validated (patch version, shape table of `board-model`, sizes, rights, locks), applied last writer wins per shape and rebroadcast.
- **BREAKING (wire format of the spike)**: the `put`/`delete` frames are replaced by patches: a participant sends `{"t":"patch","patch":…}`, the server sends back `{"t":"patch","from","seq","patch"}`, the welcome carries a whole document and its sequence number, and a refused patch gives its sender an `error` then the board back. Only the spike's own client and tests speak it.
- **Storage**: SQLite in the data directory, document content stored as zstd-compressed JSON, written in batches (snapshot rhythm of the configuration, at unload and at shutdown), never once per patch; the author seeds given on a document are stored with it, so a seed is never given twice across restarts. The server writes only in its data directory and its temporary directory (read-only root file system).
- **Configuration file** (TOML, read at start, in the data volume of the image): every limit with a default (participants per board 20, message size, rate per connection, idle unload delay, snapshot rhythm, shapes per document, minimum free disk 10 GB), plus the owner whitelist and quotas, read now and used by later changes.
- **Observability**: JSON lines on stdout (events and warnings when a limit is approached: participants, rooms held, free disk), and a `/healthz` route.
- **Rights**: until sign-in exists, the role and the shared pages of a participant come from its join address (design D6); a reader's patches are refused, a guest's patch is refused when it touches a page not shared with it, creates or changes a page, changes a document setting, or touches a locked shape or a lock.
- The server serves the built web page next to the WebSocket route; `npm run dev:online` starts the server and the page together on a Mac.
- The page client (`src/app/collab/`) sends the patch of each recorded step instead of whole records every 50 ms, applies remote patches with `Input::RemotePatch` (so the author undo of decision 0105 works online), seeds the page from the welcome's document, and moves its in-flight rule onto patch keys. `Input::RemoteShapes` stays in the core unused by the client (design D9).
- A model-level application of a patch to a document (`board-model`, data only), shared by the server, proven equal to the editor's on every parity fixture.

## Capabilities

### New Capabilities

- `sync-server`: the server of the online mode: rooms, storage, validation, rights and locks, configuration, logs and health, serving the page.

### Modified Capabilities

- `live-sync`: operations become numbered patches; the welcome carries a whole document; the in-flight rule works on patch keys; a refused patch gives the board back.
- `board-core`: a patch also applies to a document without the editor, with the same result (the server's copy).

## Impact

- Code: `crates/board-server` (rewritten modules: config, store, room, rights, protocol, logs), `crates/board-model/src/patch.rs` (document-level apply), `src/app/collab/` (client, pending, protocol), `e2e/live-sync/`, `crates/board-server/tests/`, `crates/board-load` (speaks patches), `crates/board-core/tests/layering.rs`, `scripts/`, `package.json`, `Dockerfile`.
- New dependencies of `board-server`: `board-model`, `rusqlite` (bundled SQLite), `zstd`, `tower-http` (static files), `fs4` (free disk). Layering: `board-server` may use `board-model`, the patch types and `board-file`, never `board-core`.
- No change to the desktop app, to the `.ttufx` format or to the `HostAdapter`.

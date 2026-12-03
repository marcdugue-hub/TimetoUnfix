# Design

## Context

- `crates/board-server` today (collab-spike, decision 0102): one `lib.rs` of 300 lines, an axum WebSocket route `/board/{name}`, a `Board` per name in memory holding opaque JSON shapes, `put`/`delete` frames numbered per operation, a TOML `Config` with `deny_unknown_fields`, `/health`, a distroless Dockerfile. Its dependencies name no `board-*` crate (`layering.rs`).
- Author seeds (0103) are drawn per board and kept in memory only; patches (0104) are typed in `board-model/src/patch.rs` and applied by the editor through `Input::RemotePatch` (`editor_remote.rs`, with deferral during a gesture, slide reconciliation and the overtake marks of 0105); `Shape.locked` (0106) travels in a `put`.
- The page client (`src/app/collab/`) still sends whole records of the current page every 50 ms and applies them with `Input::RemoteShapes`; `pending.ts` holds the in-flight rule by shape id. Design D9 of `shape-patches` hands the protocol switch to this change.
- The owner's decisions are in issue #237 (brief). Accounts, sign-in and share links come later (#246, #247); images later (`online-images`).

## Goals / Non-Goals

**Goals**: the server of the brief (rooms, SQLite storage in batches, validation, rights and locks, configuration, JSON logs, `/healthz`, page serving, read-only root file system, `npm run dev:online`), the client on patches, a model-level patch application shared by the server.

**Non-Goals**: accounts, sign-in, folders, shares and their tables (#246, #247); quotas enforced (read only); images and uploads (`online-images`; the free-disk minimum is only checked and logged here); a live preview of a drag in progress (D9); TLS (a reverse proxy's job); a UI for roles or refusals; metrics.

## Decisions

### D1. Crate layout and layering

`board-server` is split into modules: `config.rs` (the file, defaults, the example), `store.rs` (SQLite), `room.rs` (a room, its document, its participants), `rights.rs` (roles, guests, locks: pure functions over a `Document` and a `Patch`, unit-tested), `validate.rs` (version, shape table, shape count), `protocol.rs` (the messages), `log.rs` (JSON lines), `lib.rs` (router, hub, snapshot loop, shutdown), `main.rs`.

Dependencies of `board-server`: `board-model` (the `Document`, the `Patch`, the shape table, the model-level apply of D5), `axum`, `tokio` (plus the `signal` and `fs` features), `serde`, `serde_json`, `toml`, `rusqlite` (feature `bundled`: no system SQLite in the image), `zstd`, `tower-http` (feature `fs`, static files), `fs4` (free disk space). `board-file` is allowed for later (import and export of `.ttufx`) but not added now. `board-core` is **never** allowed: the server applies no editor rule. `layering.rs` gets the new row and its comment table; `board-load` keeps its row and sends patches written as JSON literals.

### D2. Wire format (replaces the spike's frames)

JSON text frames, one message each:

- participant → server: `{"t":"patch","patch":<Patch>}` (one patch per message, the patch of one recorded step).
- server → all participants of the room, the sender included: `{"t":"patch","from":"p3","seq":12,"patch":<Patch>}`.
- server → one participant: `{"t":"welcome","participant":"p3","seed":"k2x9","role":"owner"|"guest"|"reader","seq":12,"document":<Document>}`; the document is the wire form of `board-model` (`pages` in order, the first page current: its content in `shapes` and `groups`, the others parked), so the page seeds it with the existing `gateway.seed`.
- server → one participant: `{"t":"error","code":…}` with `too-large`, `bad-message`, `bad-version`, `bad-shape`, `too-many-shapes`, `forbidden`, `rate-limited` (each followed by a welcome, D7), and `board-full`, `too-many-boards`, `bad-name` (each followed by a close).

One sequence number per patch (not per operation). The `base` of a patch is informative only: the server does not refuse a patch made on an older base (last writer wins).

### D3. Rooms

`Hub { rooms: Mutex<HashMap<String, Arc<Mutex<Room>>>> }`. `Room { doc: Document (folded, D5), seq, seeds: BTreeSet<String>, participants, dirty: bool, generation: u64 }`. A board name is 1 to 64 characters of `[A-Za-z0-9_-]` (anything else: `bad-name`). The first join loads the row from the store (`spawn_blocking`) or starts `Document::default()`. When the last participant leaves, a task sleeps the idle unload delay, then, if the room still has no participant and its `generation` did not change (a join bumps it), writes it if dirty and removes it, logging `unload`. The join and the leave keep the spike's lock order (hub map, then room).

### D4. Storage

One SQLite file `<data_dir>/board-server.sqlite`, opened at start (created if needed), `PRAGMA journal_mode=WAL`, `PRAGMA temp_store=MEMORY` (no temporary file outside the data directory), `PRAGMA user_version=1` as the schema version. One table:

```sql
CREATE TABLE documents (
  name    TEXT PRIMARY KEY,
  seq     INTEGER NOT NULL,
  seeds   TEXT NOT NULL,     -- JSON array of every seed given on the document
  content BLOB NOT NULL,     -- zstd (level 3) of the JSON of the folded Document
  updated INTEGER NOT NULL   -- Unix milliseconds
);
```

Accounts, shares and folders get their tables, by a `user_version` migration, in the changes that use them (#246, #247): an empty table now would only freeze a schema nobody has designed. One `rusqlite::Connection` behind a `std::sync::Mutex`, used in `spawn_blocking`.

Batches: a snapshot task ticks every `snapshot_seconds`; each tick writes every dirty room (the document serialized under the room lock, compressed and written outside it) and logs `snapshot` with the name and the seq. A room is also written at unload, and every dirty room at shutdown: `SIGTERM` or `SIGINT` (tokio `signal`) stops accepting, writes, logs `stop` and exits 0. A crash loses at most one interval.

Seeds are written in the same row as the content, so every stored id's seed is stored. A seed given and lost in a crash before a write had no stored shape, and every connection of the crashed process is gone, so drawing it again cannot collide with a stored id. A join draws until the seed is outside `seeds` (stored ones included) and marks the room dirty.

### D5. The model-level application of a patch

`board_model::patch::apply(doc: &mut Document, patch: &Patch)` plus `fold(Document) -> Document` (the current page's `shapes` and `groups` moved into its entry of `pages`, `current_page` 0) and `unfold` (the first page's content moved back to the top level, for the welcome). It applies the operations exactly as `editor_remote.rs` does on parked pages, with no rule, no selection, no history, no slide reconciliation (a step that changes the slides carries its own `slides` operation, 0104). It is data manipulation without a rule, which `board-model` may hold; the editor keeps its own application (deferral, marks, reconciliation) and is not refactored onto it in this change (risk below). A native test in `crates/board-core/tests/shape_patches.rs` (which already replays every parity fixture and collects the patches) applies them with the model-level function and compares with the same `content` helper.

### D6. Roles until sign-in (the simplest workable reading)

Until owner-auth (#246) and guest-links (#247), the role is read from the join address: `/board/{name}?role=owner|guest|reader&pages=<id>,<id>`. No `role` means owner; `pages` is read for a guest only, absent meaning every page is shared. The address is trusted: anyone who knows it can claim any role. This is acceptable because the server is not exposed to the public before #246, which replaces the query by the account of the session (owner from the whitelist of the configuration) and #247 by the role and pages of a share link. The page passes the `role` and `pages` of its own address along (D10), which is how the e2e tests open a reader page.

### D7. Validation and rights, refused whole

For each patch message, in order: frame size (`too-large`), rate (`rate-limited`), parse (`bad-message`), `v == 1` (`bad-version`), rights (`forbidden`), every shape of a `put` and of a `pageCreate` has a kind of the shape table (`board_model::definition`, else `bad-shape`), shape count after the patch, counted from the operations before applying (`too-many-shapes`). Then the room numbers, applies (D5), marks dirty and queues the message to every participant.

Rights (`rights.rs`, a function `allowed(role, shared_pages, &Document, &Patch) -> bool`):

| Operation | owner | guest | reader |
|---|---|---|---|
| `put`, `delete`, `order`, `group`, `ungroup` on a shared page | yes | yes, unless the shape is locked in the document, or the `put` changes `locked` (or puts a new shape locked) | no |
| the same on a page not shared | yes | no | no |
| `pageCreate`, `pageDelete`, `pageRename`, `pageMove`, `pageBackground` | yes | no | no |
| `settings`, `documentColors`, `properties` | yes | no | no |
| `slides` | yes | yes (a frame created by a guest carries it, 0105) | no |

A refused patch: the sender gets the `error`, then a fresh `welcome` (same participant id, seed and role, the room's document and seq), both through its queue so they come after the patches already queued for it. The client handles that welcome like the first one (seed, history cleared, pending cleared): the page shows the server's state. No other participant sees anything. Rate limit: a token bucket per connection, capacity and refill `max_messages_per_second`; a refused message takes no token.

### D8. Configuration

`Config` (TOML, `deny_unknown_fields`, every field defaulted), read once at start:

| Field | Default |
|---|---|
| `listen` | `"127.0.0.1:7171"` |
| `data_dir` | `"data"` |
| `web_root` | none (boards only) |
| `max_participants_per_board` | 20 |
| `max_boards` (rooms held) | 100 |
| `max_message_bytes` | 262144 |
| `queue_per_participant` | 1024 |
| `max_messages_per_second` | 50 |
| `idle_unload_seconds` | 30 |
| `snapshot_seconds` | 5 |
| `max_shapes_per_document` | 10000 |
| `min_free_disk_gb` | 10 |
| `warn_ratio` | 0.8 |
| `owners` | `[]` (used by #246) |
| `max_documents_per_owner` | 100 (used by #246) |

`board-server.example.toml` documents every field. `main.rs`: `--config <path>`; when the file does not exist, the server writes the example there and goes on with it (the operator then edits it in the volume). The spike's fields keep their names, so the existing configuration tests stay valid; `max_participants_per_board` changes its default from 50 to 20 (brief).

### D9. `Input::RemoteShapes` and the live preview

The client stops using `Input::RemoteShapes` and the 50 ms interval: it sends a patch when a delta carries one (the end of a gesture), and applies remote patches with `Input::RemotePatch`. Other participants see a drag at its release, not during it. `Input::RemoteShapes` stays in the core, unused by the page, with its tests: it is the natural channel of a later live preview (unnumbered, never stored), whose need is a measure for a later change; deleting it now would delete tests for no gain. The spike's `live-sync` scenario "A moved shape moves on the other page" now says "once the drag has ended".

### D10. The page client

- `onlineAddress`: `?board=` holds either a WebSocket URL (as in the spike) or a bare board name, resolved to `ws(s)://<host of the page>/board/<name>` with the `role` and `pages` of the page's address appended (Vitest).
- `pending.ts` becomes the in-flight set of keys: each own patch sent pushes its keys (`shape:<id>`, `group:<id>`, `page:<id>`, `slides`, `colors`, `settings`, `properties`); the echo of an own patch (`from` is the own id) pops the oldest entry and is not applied; a remote patch is filtered of its operations whose key is in flight, and applied with `Input::RemotePatch` (seq) when anything remains, else only the base advances (an empty patch). Pure logic, Vitest first.
- The welcome: `gateway.seed(document)`, `setAuthorSeed`, then an empty `RemotePatch` with the welcome's seq so that the base version is the server's.
- No shell-dependent part: nothing goes through the `HostAdapter`, which does not change; the online client is a page module, `BoardGateway` stays the only importer of core values.

### D11. Logs and health

`log.rs`: one `serde_json` object per line on stdout, `{"time":<Unix ms>,"level":"info"|"warn"|"error","event":…, …}`, written under a lock. Events: `start` (address, data dir), `join`, `leave`, `refused` (code, board), `snapshot`, `unload`, `stop`, and the warnings `participants-high` (count ≥ ⌈`warn_ratio` × max⌉), `rooms-high` (the memory proxy: the server holds no other state, so rooms held is what grows), `disk-low` (`fs4::available_space(data_dir)` under `min_free_disk_gb`, at start and at each snapshot tick that wrote). Memory is not measured otherwise (no crate reads it portably); quota warnings come with owners. `/healthz` runs `SELECT 1` on the store: 200 `ok`, else 503. `/health` of the spike is kept as is.

### D12. Serving the page, development and the image

- `web_root` set: `tower_http::services::ServeDir` with `index.html` as fallback, behind the `/board/{name}` and health routes.
- `npm run dev:online` → `node scripts/dev-online.ts`: builds `board-server` (`scripts/cargo.sh build -p board-server`), starts it with `scripts/dev-online.toml` (`data_dir = ".online-data"`, git-ignored), starts Vite, prints `http://localhost:5173/?board=ws://127.0.0.1:7171/board/demo`, and stops both children on exit.
- Dockerfile: the build stage builds `board-server`; the final image copies a `dist/` built beforehand (`npm run build`, documented) to `/srv/web`, declares `VOLUME /data`, and runs `board-server --config /data/board-server.toml` (the example written on the first start, `data_dir = "/data"`, `web_root = "/srv/web"`, `listen = "0.0.0.0:7171"`). Documented run: `docker run --read-only --tmpfs /tmp -v ttufx-data:/data -p 7171:7171`. Checked by hand once (task), never in tests.
- Tests start the binary directly: `crates/board-server/tests/` gains a helper that runs `target/debug/board-server` (`env!("CARGO_BIN_EXE_board-server")`) with a temporary config and data directory and reads its stdout lines; in-process `serve` stays for the protocol tests. `e2e/live-sync/start-server.sh` writes `data_dir` to a fresh temporary directory.

### D13. Choices made without the owner (nobody could be asked)

- Roles from the join address until #246/#247 (D6), owner by default.
- A guest may change the slides order and groups on shared pages; group operations do not check locks (0106 takes regroups back locally already).
- A refused patch resyncs the sender with a welcome (history lost on that page) rather than a targeted revert.
- No live drag preview online for now (D9).
- Only the `documents` table now (D4); accounts, shares, folders later.
- Memory warnings use the count of rooms held as their proxy (D11).
- The decision record is written during apply with the next free number (0107 at the time of writing).

## Risks / Trade-offs

- [The model-level apply drifts from the editor's] → the parity test on every fixture (D5); a later change may move the editor onto it.
- [Roles trusted from the address] → the server must not be exposed before #246; stated in the README of the image and the decision record.
- [`rusqlite` bundled and `zstd` compile C code] → longer first build of the server; no effect on the WASM build (separate crate).
- [The first `cargo build` of the e2e config gets longer] → the existing 300 s timeout of the Playwright web server.
- [Sizing] → about 45 test-first scenarios and 4 hours of apply at the limit; if apply runs late, the order of `tasks.md` keeps the protocol, storage and rights first and the page serving, `dev:online` and the image last.

## Migration Plan

The spike's in-memory boards hold nothing worth keeping; the new server starts with an empty database. Its own tests (`crates/board-server/tests/relay.rs`, `config.rs`, `connection.rs`) and `board-load` move to the patch format in the tasks that change the requirements they test.

## Open Questions

- Should a guest be allowed to reorder the slides? (Allowed here, D7.)
- Does the live preview of a drag in progress come back, and through which change? (D9.)

## Choices made during apply

- **D5, the parity comparison**: the geometry of an attached connector (end points, route) is derived by the editor at seed and when an end moves, and is not carried by a patch. The parity test therefore seeds the rebuilt, unfolded document into a page, as the welcome does, and compares that page's content with the session's.
- **D4, the rhythm of writes**: instead of one ticker for every room, the first change of a room after a write (an accepted patch or a join that gives a seed) schedules one write `snapshot_seconds` later; the result is the same (at most one write per interval, never once per patch) and the scenario "Many patches give one write" does not depend on where a tick falls.
- **D8 and D12, the configuration of the image**: the image holds `/data/board-server.toml` (listen on every interface, `data_dir = "/data"`, `web_root = "/srv/web"`), which a new named volume receives from the image; `main.rs` writes the example only where `--config` points at a missing file (outside the image).
- **board-load** carries its send time in the `base` of its patches (informative for the server, sent back as written), since a typed `Shape` drops unknown members.
- A join whose stored document cannot be read is refused with `unavailable` and a close.
- `npm run dev:online` takes `TTUFX_PORT` for the page, like the e2e tests.

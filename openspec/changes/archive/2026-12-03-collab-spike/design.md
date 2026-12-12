# Design

## Context

See proposal.md for why. The core (`board-core`) is a headless editor: the page sends `Input` values through `BoardGateway.send`, the core answers with a `Delta` that lists the shapes added or modified (`changed`, full `Shape` records) and the ids removed (`removed`), and the gateway emits each delta to its listeners. Ids are issued from the document counter as `"{kind}-{n}"` (`crates/board-core/src/ids.rs`), so two editors that start from the same document issue the same ids. History, selection and camera are session state. Decision 0101 fixes architecture A (server orders and relays, last writer wins per shape, no CRDT, no editor on the server), the 20-participant target, the 2 vCPU / 2 GB cap and the frugality rule (every limit in the server's configuration file). This change is a spike: the code is tested, small, and judged by the measures recorded in decision 0102.

## Goals / Non-Goals

**Goals:**

- Two or more Chromium pages on `npm run dev` joined to one board see each other's creations, moves and deletes; a page that joins late sees the board.
- The relay's ordering and last-writer-wins rules are covered by `cargo test`, written first.
- A load test of 20 simulated participants for a few minutes gives message rates, fan-out latency, and (with the measuring script) the server's CPU and RAM idle, with one board, and with 20 participants, inside the container caps.
- A Docker image that builds and starts locally on the Mac.
- Decision 0102 with a go or no go and the adjustments for the next changes.

**Non-Goals:**

- Persistence (the board lives in memory and is dropped when its last participant leaves), authentication and roles, reconnection and the read-only banner, the selection lock, validation of shape records, pages other than the first, groups, document settings, assets and images, presence (cursors, names), undo across participants beyond "undo only touches own gestures". Each is a later change of the batch.
- The Electron app: it never joins an online board (its CSP keeps `connect-src 'self'`).
- Deployment (done by hand with the owner at the end of the batch).

## Decisions

### D1. Where the code lives, and what is grown or deleted

| Path | Fate after the spike |
|---|---|
| `crates/board-server` (library + binary `board-server`, `board-server.example.toml`, `Dockerfile`) | **Grown** by the next changes into the real server (persistence, roles, validation). |
| `crates/board-load` (binary `board-load`) | **Kept** as the load tool: later changes re-run it on the final protocol before deployment. Deleted only if 0102 says the measures are not worth repeating. |
| `src/app/collab/` (protocol types, pending-operation tracker, WebSocket client) | **Grown** by the next changes (reconnection, roles, lock). |
| `board-core` entries `Input::RemoteShapes` and the session id prefix | **Grown**; their exact shape may change with 0102's adjustments. |
| `scripts/collab-measure.ts` | **Deleted** when 0102 is merged, unless 0102 asks to keep it (one-off measure). |

The crate is named `board-server` from the start (decision 0101 names it), so nothing is renamed later.

### D2. Server: `axum` + `tokio`, one task per participant, one lock per board

`axum` (WebSocket upgrade built in, on `tokio`, `tower`) over `actix-web` (own actor runtime, heavier) and raw `tokio-tungstenite` (would need a hand-written HTTP layer for the health check and the upgrade). Routes: `GET /health` (200 `ok`) and `GET /board/{name}` (WebSocket upgrade). Each board is a `Board { seq: u64, shapes: BTreeMap<String, serde_json::Value>, participants: BTreeMap<ParticipantId, Sender> }` behind a `tokio::sync::Mutex`, in a map of boards behind another mutex. A participant task reads frames, takes the board lock, numbers and applies the operations, pushes the numbered message into every participant's bounded queue (`tokio::sync::mpsc`), and releases the lock: numbering and enqueueing under one lock is what makes every participant receive the same order (requirement "The server orders the operations of a board"). A participant whose queue is full is disconnected (it would otherwise make the server hold an unbounded backlog); the queue length is a configuration value.

Boards are named by the path (`/board/{name}`): the brief says "one document in memory"; a name per board costs nothing and lets parallel Playwright tests use one server without seeing each other (D8). A board is created at its first join and dropped when its last participant leaves (spike: no persistence).

### D3. Shapes are opaque to the server

The server stores each shape as an opaque JSON object keyed by its `id` field and never parses it into `board-model` types: it orders, applies last writer wins and relays, nothing more (frugality). Validation against `board-model` is a later change. Consequence for layering: `board-server` depends on no other `board-*` crate in this change.

### D4. Wire format (spike version): JSON text frames

Client to server:

```json
{ "t": "ops", "ops": [ { "op": "put", "shape": { "id": "p1.post-it-4", "...": "..." } }, { "op": "delete", "id": "p1.base-2" } ] }
```

Server to client:

```json
{ "t": "welcome", "participant": "p1", "seq": 5, "shapes": [ { "id": "...", "...": "..." } ] }
{ "t": "ops", "from": "p1", "ops": [ { "seq": 6, "op": "put", "shape": { } }, { "seq": 7, "op": "delete", "id": "..." } ] }
{ "t": "error", "code": "too-large" | "board-full" | "too-many-boards" | "bad-message" }
```

Create and modify are both `put` (the full record, last writer wins replaces it whole); the brief's three operations are `put` of a new id, `put` of a known id, and `delete`. Full records rather than field patches keep the spike small; 0102 records the measured message sizes and decides whether the next changes move to patches. JSON over a binary format: readable in the browser tools and with no new dependency in the page; the same measure decides. A message that does not parse, or exceeds `max_message_bytes`, is answered with an `error` to its sender only and ignored (scenario "An oversized message is refused"). Participant ids are `p1`, `p2`, ... per board, never reused while the board lives.

### D5. Core entries: remote shapes and the id prefix

- `Input::RemoteShapes { put: Vec<Shape>, delete: Vec<ShapeId> }`: replaces or inserts each record on the current page (a new id goes on top of the paint order), removes each deleted id (and drops it from the selection), records **no** history entry, and returns the usual delta. It applies no rule (no non-overlap clamp, no membership recomputation): the sender's core already applied them, and the receiver shows what the sender wrote. A shape being dragged locally is not touched by this entry, because the client never sends it one for a shape with an operation in flight (D6).
- `Input::SetIdPrefix { prefix: Option<String> }`: session state, not document. `issue` writes `"{prefix}.{kind}-{n}"` when set (`p1.post-it-4`), so two participants never issue the same id (requirement "Participants never issue the same shape id"). Session state keeps the document deterministic: the same inputs, prefix input included, give the same ids. The `.` cannot appear in a kind key, so a prefixed id never equals an unprefixed one.

Both are `board-core` inputs relayed by the binding like every other input, so `board-core` keeps its dependencies (`board-model`, `serde`, `libm`).

### D6. Client: what is sent, what is applied, what is ignored

`src/app/collab/` holds three modules:

- `protocol.ts`: the message types of D4 (types only).
- `pending.ts`: the pure tracker. For each shape id it counts own operations sent and not yet echoed, and keeps the last known record of each shape (as JSON text). `outgoing(delta)` turns a local delta into operations, keeping only the records that differ from the last known one (a delta also lists shapes redrawn without change); `incoming(message, ownId)` returns the remote operations to apply, dropping those on a shape with a pending own operation and decrementing the count on each own echo. Covered by Vitest first (requirement "A change in flight is not overwritten by an older one").
- `client.ts`: opens the WebSocket, seeds the board from `welcome` (through the gateway, a fresh session), sends `SetIdPrefix`, listens to the gateway's deltas, coalesces operations per shape and flushes them every `sendIntervalMs` (50 ms, a constant of the spike client recorded in 0102; the server's limits are in its file, this is a client rhythm), and applies incoming operations with `send({ type: 'remoteShapes', ... }, false)`; the deltas caused by a remote apply are not sent back (a flag set during the call). Deltas with `reset` (a page switch or an open) are ignored by the spike.

Convergence: the server applies operations in sequence order; a page drops a remote operation only when one of its own on that shape is later in that order, so after the last echo every page holds the server's state (scenario "Two participants moving one shape end in the same state").

The client is started from `main.tsx` only when the page URL holds `?board=<ws url>` (for example `?board=ws://localhost:7171/board/demo`). No parameter, no connection (requirement "The board stays local without an online address"). This is the web build only; the shell-dependent parts (files, dialogs, menus) still go through the `HostAdapter`, and the online connection does **not** go through it, as decision 0101 says: an online document is opened by its URL in a browser.

Undo: only local gestures are recorded (remote applies record nothing, D5), so Cmd/Ctrl+Z undoes the user's own gestures; the delta of an undo is a local delta and is sent like any other. An undo that restores a shape another participant has changed since is the next changes' problem (selection lock).

### D7. Configuration file

`board-server --config <path>` reads a TOML file; every field has a default printed in `board-server.example.toml`:

| Field | Default | Meaning |
|---|---|---|
| `listen` | `127.0.0.1:7171` | address and port |
| `max_message_bytes` | `262144` | largest frame accepted |
| `max_participants_per_board` | `50` | joins beyond are refused with `board-full` |
| `max_boards` | `100` | boards held at once |
| `queue_per_participant` | `1024` | messages queued for one participant before it is disconnected |

No other limit exists in code. TOML (`toml` crate) because the operator edits the file by hand.

### D8. Tests

- Server rules: `cargo test -p board-server`, integration tests in `crates/board-server/tests/` that start the server on port 0 and connect real WebSocket clients (`tokio-tungstenite` as a dev-dependency), named `<Requirement> › <Scenario>` in a doc line and in the test function name (snake case). They cover "The server orders the operations of a board", "The last writer wins per shape", "The server sends the board to a participant who joins" and "The server's limits come from its configuration file". These scenarios have no UI; the project rule "every scenario is verifiable through the UI" is relaxed for them, as the brief asks ("tests first for the relay's ordering and last-writer-wins rules") and since the server has no page.
- Core entries: `cargo test -p board-core` for `RemoteShapes` and `SetIdPrefix` (no history entry, delete drops the selection, prefixed ids).
- Client tracker: Vitest `src/app/collab/pending.test.ts` for the two in-flight scenarios.
- Browser scenarios: `e2e/live-sync.spec.ts`, two (or three) Playwright browser contexts on the dev server, each opened at `/?e2e=1&board=ws://localhost:<port>/board/<unique name>`; a unique board name per test keeps parallel workers apart. `playwright.config.ts` gains a second `webServer` that runs `bash scripts/cargo.sh run -p board-server -- --config e2e/live-sync/board-server.toml` on `TTUFX_SERVER_PORT` (default 7171), waits for `/health`, and is reused locally like the dev server. No Docker in tests.

### D9. Load test and measures

`board-load --url ws://host:port/board/load --clients 20 --rate 20 --duration 180 [--delay-ms 50]`: each simulated participant joins, creates one post-it record, then sends a `put` of it with a new position `rate` times a second (the 50 ms rhythm of D6), embedding its send time; since all participants run in one process with one clock, the tool measures the fan-out latency (send to receipt by every other participant) exactly. `--delay-ms` delays every send and every receipt to simulate the one-way network delay (about 50 ms each way for the 100 ms round trip between two continents). It prints messages sent and received per second, bytes per second, latency p50 / p95 / max, and disconnects.

`scripts/collab-measure.ts` builds the image, runs it with `--cpus 2 --memory 2g --read-only`, samples `docker stats` once a second, and runs three phases: idle (30 s), one board with one participant (30 s), 20 participants (180 s, `board-load`). It prints mean and peak CPU and RAM per phase. The Docker Desktop VM on the Mac is not the production server: 0102 states the machine and treats the numbers as orders of magnitude.

Go thresholds (proposed, judged in 0102): with 20 participants at 20 Hz, mean CPU under 1 vCPU (half the cap), peak RAM under 200 MB, local fan-out latency p95 under 20 ms, no disconnect. With the 100 ms round trip, a participant sees another's change after about one round trip plus up to one send interval (about 100 to 150 ms); own changes are shown at once (optimistic).

### D10. Docker image

`crates/board-server/Dockerfile`, built from the repository root (`docker build -f crates/board-server/Dockerfile .`, with a `.dockerignore` that drops `target/`, `node_modules/`, `dist/`, `export_miro/`): stage 1 `rust:1.98-slim` builds `cargo build --release -p board-server --locked`; stage 2 `gcr.io/distroless/cc-debian12:nonroot` holds the binary and the example configuration, runs as the `nonroot` user, `EXPOSE 7171`, listens on `0.0.0.0:7171` through the configuration file it ships. The server writes nothing on disk, so `docker run --read-only` works. Distroless `cc` over `scratch` with a musl build: no cross toolchain to install on the Mac, glibc kept, still a small base.

### D11. Layering

`crates/board-core/tests/layering.rs` gains:

| Crate | May depend on |
|---|---|
| `board-server` | `axum`, `tokio`, `serde`, `serde_json`, `toml` (no `board-*` crate in this change, D3) |
| `board-load` | `tokio`, `tokio-tungstenite`, `futures-util`, `serde`, `serde_json` |

and checks that neither `board-core` nor `board-wasm` depends on them. `src/app/collab/` imports types only from `src/core-pkg` (already enforced for every module but the gateway by `src/layering.test.ts`); it reaches the core through `BoardGateway` methods (`send`, the delta listener, `seed`). Neither new crate is built for WASM.

## Risks / Trade-offs

- [Opaque shapes let a client write anything] → Accepted for the spike; validation is a later change of the batch, and 0102 says it.
- [Full records per move are larger than needed] → Measured (bytes per second in the load test); 0102 decides on patches.
- [Remote applies skip the rules (non-overlap, membership)] → The sender applied them; two concurrent drags may leave two Bases overlapping. Acceptable for a spike; 0102 lists it for the selection-lock change.
- [Docker Desktop on Apple silicon is a VM, not the production server] → Numbers are orders of magnitude; thresholds keep a 2x margin.
- [A cargo build in the Playwright `webServer` slows the first e2e run] → Built once and reused locally; the timeout of that entry is raised.
- [`board-server` added to the workspace makes `npm run test:core` compile `tokio` and `axum`] → A one-time cost, cached.

## Migration Plan

None: no deployed server, no file format change. Rollback is reverting the branch.

## Open Questions

- Whether 20 Hz is the right send rhythm for drags: decided by the measures in 0102.

## Apply notes (choices made during apply)

- **Join tests split.** "The server sends the board to a participant who joins" needs operations and the shapes of the board; it was written with the last-writer-wins tests (task 4.1). Task 3.1 tested what the join alone does (the welcome of an empty board, one id per participant, the health route).
- **Malformed operations.** A message is refused whole with `bad-message` when it does not parse or when one of its operations is not a `put` of a record with a string `id` or a `delete` of a string `id`. The size check reads the frame first: axum's own frame limit (64 MiB) still bounds what is read; a hard limit at the socket would close the connection instead of answering `too-large`.
- **Welcome order.** The welcome lists the shapes in the order of the operation that created them (a `put` of a known id keeps its place), which is the paint order of their creation.
- **Id prefix on shapes only.** `SetIdPrefix` prefixes shape ids (`issue_id_in`); group and page ids keep their plain form, since the spike synchronises neither. Every call site of the editor issues through the prefix.
- **`TCP_NODELAY`.** Not in the design: the measure in the Linux container found a 40 ms delay per frame (Nagle with delayed ACKs). Fixed test first (`tune_connection`, decision 0102).
- **The e2e server.** `e2e/live-sync/start-server.sh` writes the listening address of `TTUFX_SERVER_PORT` in front of `e2e/live-sync/board-server.toml` into a file of the temporary folder named by the port, builds and starts the debug binary. The welcome of a participant is awaited through Playwright's WebSocket frames, not through the e2e hook, which is unchanged.
- **Remote applies through the gateway.** The client calls `send(input, false)`: not logged (the replay log is a local tool) and no measure in the same task; `SetIdPrefix` is sent the same way at the welcome. `BoardGateway.onDelta` is the one new gateway method.
- **The Docker image ships `board-server.docker.toml`**, the defaults listening on `0.0.0.0:7171` (the example file listens on `127.0.0.1`).
- **Measures.** `board-load` simulates the outgoing delay by sending each frame `--delay-ms` after the decision, and the incoming delay by counting each receipt that much later. `scripts/collab-measure.ts` runs the load in a container on the server's network (`crates/board-load/Dockerfile`), so that the port proxy of Docker Desktop is not measured.
- **Browser scenarios that held before their test.** The client of task 9.3 passes every delta to the tracker, whose Vitest tests already demanded the last state, the delete and the in-flight rule, and the core test demanded the prefix: the e2e tests of 9.4, 9.6, 9.8 and 10.1 passed at their first run. Each was committed with `Red: n/a` and the uncommitted mutation that made it fail (sending only creations, no prefix, no in-flight drop, a recording remote apply, ignoring undo deltas). Tasks 9.5, 9.7, 9.9 and 10.2 had nothing left to implement.

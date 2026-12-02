# Proposal

## Why

Decision 0101 makes TimeToUnfix also an online, multi-user web application built on architecture A: a Rust server that orders and relays per-shape operations, last writer wins per shape, up to 20 participants on one board, on a container capped at 2 vCPU and 2 GB. Like `core-spike` (decision 0011) and `electron-spike` (0017), the riskiest assumptions are cheap to measure now and costly to discover halfway through the batch: that per-shape operations relayed by a frugal server keep two browsers in step, that 20 participants dragging shapes fit easily in the container, and what the 100 ms round trip between the server (Canada) and the users (France) costs. This change builds a minimal, tested relay and client, measures them, and ends on a go or no go (decision 0102) before the rest of the batch builds on them.

## What Changes

- Add `crates/board-server`, a minimal Rust relay (`axum` with WebSocket, `tokio`): one document per board name held in memory, per-shape operations (create, modify, delete) that it numbers, applies last writer wins per shape and rebroadcasts to every participant of the board, a snapshot for a participant who joins, a health endpoint, and every limit read from a configuration file. It is the seed the next changes grow (persistence, roles, validation), not a throwaway.
- Add a spike client in the page (`src/app/collab/`): when the page is opened with an online board address, it joins the board, sends the shapes its own gestures change, applies the operations of the others without making them undoable steps, and keeps a change of its own in flight from being overwritten by an older remote one. Shape ids are prefixed by a participant id the server gives, so that two participants never issue the same id.
- Add to the core (`board-core`) the two entries the client needs: applying remote shapes (put and delete, no history record) and a session id prefix for new ids.
- Add `crates/board-load`, a headless load tool that simulates N participants (20 by default) moving shapes on one board for a few minutes, with an optional simulated one-way delay, and reports message rates, fan-out latency and disconnects.
- Add a Docker image for the server (multi-stage, small non-root base, runs with a read-only file system) that builds and starts locally on the Mac, and a measuring script that records the server's CPU and RAM (idle, one board, 20 participants) under the 2 vCPU and 2 GB caps.
- Add multi-user Playwright tests (two browser contexts on `npm run dev` against a local `board-server` binary that the Playwright config starts; no Docker in tests).
- Write decision 0102 "collaboration spike": the numbers, a go or no go, and the adjustments the next changes take (operation format, message size, send rhythm, persistence rhythm). If no go, the batch stops and the owner decides.

No product behavior changes for a page opened without an online board address, nor for the desktop app: the local mode and the `.ttufx` format are untouched.

## Capabilities

### New Capabilities

- `live-sync`: how one board stays in step between the participants of an online document: the server orders per-shape operations and resolves conflicts last writer wins per shape, a participant who joins receives the board, the shapes one participant changes appear for the others, ids never collide, remote changes are not undoable steps of the receiver, and the server's limits come from its configuration file. Later changes of the batch modify it (roles, persistence, reconnection, selection lock).

### Modified Capabilities

None. The local editor, undo and redo of local gestures, and the file format keep their specs; the core entries added for the client are only reached by a page joined to an online board.

## Impact

- **New code**: `crates/board-server` (library, binary, configuration file example, `Dockerfile`), `crates/board-load`, `src/app/collab/`, `e2e/live-sync.spec.ts` with a helper that opens several participants, a measuring script in `scripts/`, a second `webServer` entry in `playwright.config.ts`.
- **Changed code**: `board-core` (one input for remote shapes, one session id prefix), the binding and the gateway (relay of those inputs and of the local deltas), `src/main.ts` or its start-up (joins the board when the address is given), the workspace `Cargo.toml`, `crates/board-core/tests/layering.rs` (two new crates and their allowed dependencies).
- **Dependencies**: `axum`, `tokio`, `serde`, `serde_json`, `toml` in `board-server`; `tokio`, `tokio-tungstenite`, `futures-util`, `serde_json` in `board-load`; all pinned exactly. None reaches the WASM build.
- **Docs**: `docs/decisions/0102-collaboration-spike.md` and its row in the index, `AGENTS.md` (the two crates and the commands), `docs/open-questions.md` (questions the numbers raise).
- **Untouched**: Electron shell and its CSP, `HostAdapter`, `board-file`, the `.ttufx` format, `unfix/`.

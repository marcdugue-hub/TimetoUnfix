# 0102 - Collaboration spike: per-shape relay measured, go

**Status**: Accepted: **go** (change `collab-spike`, 2026-12-02; the owner's checkpoint on 2026-12-03: go, "excellent results").

## Context

Decision 0101 chose architecture A for the online mode: a Rust server that orders and relays per-shape operations, last writer wins per shape, up to 20 participants on one board, a container capped at 2 vCPU and 2 GB. Like `core-spike` (0011), the change `collab-spike` built the smallest tested relay and client and measured them before the rest of the batch builds on them (issue #232):

- `crates/board-server`: `axum` 0.8.9 with WebSocket on `tokio` 1.54.1; one board per name held in memory; operations `put` (create or modify, the whole record) and `delete`, numbered under the lock of the board, applied last writer wins per shape, rebroadcast to every participant (the sender included); a welcome with the participant id, the shapes and the last number; refusals `too-large`, `bad-message`, `board-full`, `too-many-boards`; every limit in a TOML file. Shapes are opaque JSON to the server.
- `src/app/collab/`: the client of the page, started only by `?board=<ws url>`; it seeds the board from the welcome, prefixes the ids it issues with its participant id (`p1.postIt-4`), sends the records its own deltas changed every 50 ms (one operation per shape, the last state), and applies the operations of the others through a new core input with no history entry, dropping those on a shape with an own operation not yet back.
- `crates/board-load`: N simulated participants each moving one post-it at a given rate, with a simulated one-way delay; it prints rates, sizes, fan-out latency and disconnects.
- Tests: 21 `cargo test` of the server (16 relay scenarios on real sockets, 4 configuration, 1 connection), 8 core tests, 8 Vitest of the tracker, 9 Playwright scenarios with two browser contexts against a local `board-server` (one of them with 50 ms of delay each way through `page.routeWebSocket`).

Machine: Apple M1 (8 cores, 16 GB), macOS; Docker Desktop 29.4.3, its Linux VM with 8 CPUs and 7.75 GiB (`docker info`); Rust 1.98.0, `tokio-tungstenite` 0.29.0 in the load tool. The Docker VM on a Mac is not the production server: the numbers below are orders of magnitude, and the thresholds keep a 2x margin or more.

## Measures

### Server resources under the caps (task 12.2)

Command: `node scripts/collab-measure.ts` (builds `crates/board-server/Dockerfile` and `crates/board-load/Dockerfile`, runs the server with `--cpus 2 --memory 2g --read-only`, samples `docker stats` about twice a second, runs `board-load` in a container on the server's network). Participants move one post-it each at 20 Hz.

| Phase | Duration | CPU mean | CPU peak | RAM mean | RAM peak |
|---|---|---|---|---|---|
| Idle | 30 s | 0.0 % | 0.0 % | 0.7 MiB | 0.7 MiB |
| One board, 1 participant | 30 s | 0.5 % | 0.9 % | 1.0 MiB | 1.2 MiB |
| One board, 20 participants | 180 s | 7.2 % | 9.5 % | 4.1 MiB | 4.7 MiB |

100 % is one vCPU, so 20 participants dragging without pause use about 0.07 vCPU of the 2 allowed. The same load on the native macOS binary (`target/release/board-server` and `board-load --clients 20 --rate 20 --duration 60`, sampled with `ps`): CPU 5.7 % mean, 7.8 % peak, RSS 5.1 MiB mean, 6.5 MiB peak.

### Message rates and sizes (tasks 12.2 and 12.3)

Same run, 20 participants at 20 Hz for 180 s (`board-load` output):

| | Messages | Per second | Bytes per second | Mean size | Largest |
|---|---|---|---|---|---|
| Sent by the participants | 72 000 | 400 | 121 573 B/s | 303 B | 305 B |
| Sent by the server (fan-out to 20) | 1 440 000 | 8 000 | 2 626 619 B/s | 328 B | 330 B |

The load tool's record is a post-it with a short rich text, a fill and its send time (about 300 B). A real page sends less: an uncommitted probe in Chromium (one participant, a post-it with a 43-character text dragged in 30 steps, then a Base dragged in 30 steps) saw 10 and 11 frames, each of one operation, 182 to 183 B (`{"from":"p1","ops":[{"op":"put","seq":4,"shape":{"h":200,"id":"p1.postIt-1","kind":"postIt","text":"Plan the next increment with the whole team","w":200,"x":286,"y":184}}],"t":"ops"}`). A drag of 30 pointer moves gives about 10 frames: the 50 ms coalescing keeps one state per shape per interval.

### Fan-out latency (tasks 12.2 and 12.3)

Fan-out latency is the time from a participant's decision to send to the receipt by every other participant, measured exactly in one process with one clock.

| Situation | Command | p50 | p95 | Max | Disconnects |
|---|---|---|---|---|---|
| Native macOS, 20 participants, 60 s | `board-load --url ws://127.0.0.1:7182/board/load --clients 20 --rate 20 --duration 60` | 4.6 ms | 7.0 ms | 33.6 ms | 0 |
| Container, before the fix below, 60 s | `docker run --rm --network container:<server> ttufx-board-load:spike --url ws://127.0.0.1:7171/board/load --clients 20 --rate 20 --duration 60` | 45.9 ms | 51.8 ms | 59.0 ms | 0 |
| Container, with `TCP_NODELAY`, 180 s | `node scripts/collab-measure.ts` | 5.6 ms | 13.0 ms | 38.3 ms | 0 |
| Container, with `TCP_NODELAY`, 50 ms each way, 60 s | `docker run --rm --network container:<server> ttufx-board-load:spike --url ws://127.0.0.1:7171/board/load --clients 20 --rate 20 --duration 60 --delay-ms 50` | 106.2 ms | 114.0 ms | 153.1 ms | 0 |

- **A finding of the measure**: in the Linux container, the first build waited about 40 ms per frame: Nagle's algorithm on the server's sockets met the delayed ACKs of Linux (macOS hides it). The server now sets `TCP_NODELAY` on every connection it accepts (test `a_connection_the_server_accepts_sends_without_delay`, then the fix); the same container went from p50 45.9 ms to 5.6 ms. The very first container run, through the port proxy of Docker Desktop and before the fix, gave p50 50.8 ms, p95 59.6 ms; the script now runs the load next to the server so that the proxy of the Mac is not measured.
- **The 100 ms round trip** (server on another continent than its users, simulated by `--delay-ms 50`): another participant's change arrives about 106 ms after the decision to send, p95 114 ms. Add up to one send interval (50 ms) between the pointer move and the decision: a participant sees another's drag 100 to 160 ms late. Own changes show at once (optimistic), and the page never waits for the server.

### Docker image (task 12.1)

`docker build -f crates/board-server/Dockerfile -t ttufx-board-server:spike .`: multi-stage, `rust:1.98-slim` then `gcr.io/distroless/cc-debian12:nonroot`; 9.8 MB compressed, 50.3 MB unpacked; `Config.User` is `nonroot` (uid 65532 in `docker top`); `docker run --rm --read-only -p 7183:7171 ttufx-board-server:spike` answers `ok` on `/health`. The image ships `board-server.docker.toml` (the defaults, listening on `0.0.0.0:7171`).

## Thresholds and verdict

| Threshold (design D9 of `collab-spike`) | Measured | Verdict |
|---|---|---|
| 20 participants at 20 Hz: mean CPU under 1 vCPU (half the cap) | 0.07 vCPU mean, 0.10 peak | Go |
| Peak RAM under 200 MB | 4.7 MiB | Go |
| Local fan-out latency p95 under 20 ms | 13.0 ms in the container, 7.0 ms native | Go (after `TCP_NODELAY`) |
| No disconnect | 0 in every run | Go |
| Two pages stay in step (spec `live-sync`) | 9 Playwright scenarios pass; the concurrent drag with 50 ms each way passes 6 of 6, and fails 4 of 6 when the in-flight rule is removed | Go |

**Verdict: go.** Architecture A holds with a wide margin: the server is not the limit, the network is. The thresholds were not changed after the measure.

## Adjustments for the next changes

- **Operation format**: keep the whole record per `put` and JSON text frames. A real post-it frame is about 180 B; patches (id and changed fields) would save about two thirds of a move, but the server's egress at the worst case (20 participants all dragging without pause) is 2.6 MB/s, about 21 Mbit/s, for a few seconds at a time; real workshops are far below. Revisit with patches, or `permessage-deflate`, only if a measure on the production server shows the bandwidth as the limit.
- **Message size**: real frames are under 400 B; the default `max_message_bytes` of 256 KiB stays. A text-heavy record is the largest case; images never travel as operations (assets are a later change and need their own path and limit).
- **Send rhythm**: keep 50 ms (20 Hz) in the client; it bounds the server's work (one frame per participant per interval whatever the pointer rate) and adds at most 50 ms to the 100 ms of the network.
- **Persistence rhythm**: the board of 20 participants weighs a few MiB in memory. Write the board, not every operation: a snapshot a few seconds after the last change (proposed 5 s, a configuration value) and when the last participant leaves. At 400 operations per second, writing each one would be the only costly thing the server does.
- **Validation**: the server stores opaque JSON; the next change validates every record against `board-model` before it numbers it (a malformed or hostile record must be refused, not relayed).
- **Remote applies and the rules**: remote records are applied as written, with no non-overlap clamp and no membership recomputation; two concurrent drags can leave two Bases overlapping. The selection lock change decides whether a shape being dragged by one participant is locked for the others.
- **Ids**: the prefix covers shape ids only (groups and pages are not synchronised by the spike); the change that synchronises them prefixes them too.
- **Sockets**: `TCP_NODELAY` stays on every accepted connection; the next changes keep the test.
- **Before the deployment**: re-run `board-load` (and the measuring script, kept for that) against the production server, from where its users are, on the final protocol (requested from its operator, decision 0142).

## What is kept and what is deleted

- `crates/board-server`: grown by the next changes (persistence, roles, validation).
- `crates/board-load` and its `Dockerfile`: kept, to measure again on the final protocol and on the production server.
- `src/app/collab/`: grown by the next changes (reconnection, roles, lock).
- `Input::RemoteShapes` and `Input::SetIdPrefix`: grown; their shape may change with the validation and the lock.
- `scripts/collab-measure.ts`: **kept** until the deployment measure, then deleted (it was planned as one-off; this record asks to keep it).

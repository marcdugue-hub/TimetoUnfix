# Tasks

Working rules for this change:

- Branch `change/collab-spike` (created by the coordinator). Conventional Commits; strict TDD as in `AGENTS.md` and `.agents/skills/opencode-batch/scripts/tdd-protocol.md`: each test commit alone with its `Red:` line, each implementation commit alone with its `Green:` line.
- Test names are `<Requirement> › <Scenario>` exactly as in `specs/live-sync/spec.md` (Rust: the full name in a doc line and a snake-case function name).
- Measures are written down as they are taken (draft in this change folder, then 0102), each with its command.
- No personal data, address or secret in code, tests or docs. Do not kill a process you did not start; use `TTUFX_PORT` and `TTUFX_SERVER_PORT` if a port is taken.

## 1. Skeleton (no behavior)

- [x] 1.1 Add `crates/board-server` (library with a `serve(config) -> address` entry that is `todo!()`, binary, `board-server.example.toml`) and `crates/board-load` (binary that prints its usage) to the workspace, with exact-pinned dependencies (D11); verify `npm run test:core` and `npm run lint:rust` still pass and `npm run build:core` is unchanged
- [x] 1.2 Write the failing test in `crates/board-core/tests/layering.rs` that requires `board-server` and `board-load` with their allowed dependencies and forbids `board-core` and `board-wasm` from depending on them (`bash scripts/cargo.sh test -p board-core --test layering`, expected failure: the two crates are not in `REQUIRED`, or a dependency not allowed)
- [x] 1.3 Implement it: add both rows to `REQUIRED` and the table of the doc comment; verify the same command passes

## 2. Server configuration (requirement "The server's limits come from its configuration file")

- [x] 2.1 Write the failing unit tests of the configuration reader: a file with every field, a file with none (the defaults of D7), an unknown field refused (`bash scripts/cargo.sh test -p board-server config`, expected failure: `todo!()` panic or wrong values)
- [x] 2.2 Implement the reader (`toml`, `serde`, defaults) and the `--config` argument; verify the command passes

## 3. Joining and ordering (requirements "A participant who joins receives the board", "The server orders the operations of a board")

- [x] 3.1 Write the failing integration test `A participant who joins receives the board › The server sends the board to a participant who joins` in `crates/board-server/tests/relay.rs` (server on port 0, real WebSocket clients; `bash scripts/cargo.sh test -p board-server --test relay joins`, expected failure: panic from `todo!()` or no `welcome` received)
- [x] 3.2 Implement the health route, the board route, the board map, the `welcome` message and participant ids; verify the command passes
- [x] 3.3 Write the failing tests `The server orders the operations of a board › Each operation gets the next sequence number`, `› Every participant receives the operations in the same order`, `› The sender receives its own operation back` and `› Two boards do not share their operations` (`bash scripts/cargo.sh test -p board-server --test relay orders`, expected failure: no `ops` message received, or wrong numbers)
- [x] 3.4 Implement numbering and fan-out under the board lock into bounded per-participant queues; verify the command passes

## 4. Last writer wins (requirement "The last writer wins per shape")

- [x] 4.1 Write the failing tests `The last writer wins per shape › A later change of a shape replaces an earlier one`, `› Changes of different shapes are both kept`, `› A delete removes the shape` and `› A change after a delete brings the shape back`, each read back through the `welcome` of a participant who joins afterwards (`bash scripts/cargo.sh test -p board-server --test relay last_writer`, expected failure: the joining participant's shapes differ from the expected ones)
- [x] 4.2 Implement `put` and `delete` on the board's shape map; verify the command passes

## 5. Limits (requirement "The server's limits come from its configuration file")

- [x] 5.1 Write the failing tests `The server's limits come from its configuration file › An oversized message is refused` and `› A participant beyond the limit is refused` (`bash scripts/cargo.sh test -p board-server --test relay limits`, expected failure: the oversized message is numbered, or the third participant is welcomed)
- [x] 5.2 Implement the message size check, `board-full`, `too-many-boards`, `bad-message`, and the disconnection of a participant whose queue is full; verify the command passes and `npm run lint:rust` passes

## 6. Core entries (D5)

- [x] 6.1 Write the failing `board-core` tests: `RemoteShapes` inserts, replaces and deletes records, records no history entry (`can_undo` unchanged), drops a deleted id from the selection, puts a new id on top of the paint order; `SetIdPrefix` makes new ids `"{prefix}.{kind}-{n}"` and `None` restores the plain form (`bash scripts/cargo.sh test -p board-core remote_shapes` and `... id_prefix`, expected failure: assertion on the delta or the id; `Stub:` line for the new variants if the match needs them to compile)
- [x] 6.2 Implement both inputs in `board-core` and relay them through the binding (types generated by `tsify`); verify both commands pass, `npm run build:core` and `npm run typecheck` pass

## 7. Client tracker (requirement "A change in flight is not overwritten by an older one")

- [x] 7.1 Write the failing Vitest tests `A change in flight is not overwritten by an older one › A remote change of a shape with a change in flight is ignored` and `› A remote change applies once the own change is back` in `src/app/collab/pending.test.ts`, plus the outgoing rule (an unchanged record is not sent again) (`npx vitest run src/app/collab/pending.test.ts`, expected failure: assertion, with a `pending.ts` that throws 'not implemented' declared by a `Stub:` line)
- [x] 7.2 Implement `src/app/collab/protocol.ts` and `pending.ts`; verify the command passes and `npm run test:unit` (layering included) passes

## 8. Multi-user e2e harness

- [x] 8.1 Add the second `webServer` entry to `playwright.config.ts` (`TTUFX_SERVER_PORT`, `e2e/live-sync/board-server.toml`, `/health`) and a helper `e2e/helpers/participants.ts` that opens N browser contexts on one unique board name and reads each page's shapes through the e2e hook; verify `npx playwright test e2e/live-sync.spec.ts --project=chromium --list` lists nothing yet and the server starts (`curl` on `/health`)

## 9. Browser scenarios

- [x] 9.1 Write the regression e2e test `The board stays local without an online address › A page without an online address opens no connection` (records `page.on('websocket')`; `npx playwright test e2e/live-sync.spec.ts --project=chromium -g "opens no connection"`): the local mode already holds, so the commit carries `Red: n/a (regression: the local editor opens no connection today)`; prove the listener can fail by running it once, uncommitted, on a page opened with `?board=` once 9.3 exists, and record that run in the Green commit of 9.3
- [x] 9.2 Write the failing e2e tests `A participant who joins receives the board › A participant who joins sees the shapes already there` and `The changes of one participant appear for the others › A created shape appears on the other page` (`npx playwright test e2e/live-sync.spec.ts --project=chromium -g "joins sees|created shape"`, expected failure: the second page shows no shape, timeout on the expected shape)
- [x] 9.3 Implement `src/app/collab/client.ts` (join, seed from `welcome`, id prefix, outgoing deltas every 50 ms, incoming remote shapes) and its start from `main.tsx` when `?board=` is given, with the gateway methods it needs; verify 9.1 and 9.2 pass
- [x] 9.4 Write the failing e2e tests `The changes of one participant appear for the others › A moved shape moves on the other page` and `› A deleted shape disappears from the other page` (`npx playwright test e2e/live-sync.spec.ts --project=chromium -g "moved shape|deleted shape"`, expected failure: the second page keeps the old position, or keeps the shape)
- [x] 9.5 Implement what they need (moves and deletes in the outgoing operations); verify the command passes
- [x] 9.6 Write the failing e2e test `Participants never issue the same shape id › Two participants create a shape at the same time` (both create before either receives; `npx playwright test e2e/live-sync.spec.ts --project=chromium -g "same time"`, expected failure: one post-it on each page, the same id twice)
- [x] 9.7 Implement it (`SetIdPrefix` sent at `welcome`, if 9.3 did not already); verify the command passes
- [x] 9.8 Write the failing e2e test `A change in flight is not overwritten by an older one › Two participants moving one shape end in the same state` (`npx playwright test e2e/live-sync.spec.ts --project=chromium -g "end in the same state"`, expected failure: the two pages end with different positions)
- [x] 9.9 Implement it (the tracker of section 7 wired into the client); verify the command passes

## 10. Undo and redo (requirement "A remote change is not an undoable step")

- [x] 10.1 Write the failing e2e tests `A remote change is not an undoable step › A received shape cannot be undone by the receiver` and `› Undo of an own gesture is sent to the others` (`npx playwright test e2e/live-sync.spec.ts --project=chromium -g "undone by the receiver|Undo of an own gesture"`, expected failure: the post-it disappears on the receiver's Undo, or the undo is not seen by the other page)
- [x] 10.2 Implement what they need (no history entry for remote applies, undo and redo deltas sent like any local delta); verify the command passes and `npx playwright test e2e/undo-redo.spec.ts --project=chromium` still passes

## 11. Load tool

- [x] 11.1 Write the failing test of the load tool's statistics (percentiles, rates) in `crates/board-load` (`bash scripts/cargo.sh test -p board-load`, expected failure: assertion on p50 / p95)
- [x] 11.2 Implement `board-load` (N participants, rate, duration, `--delay-ms`, fan-out latency from embedded send times, disconnect count); verify the command passes and a 10-second run with 3 clients against a local `board-server` prints rates and latencies

## 12. Docker image and measures

- [x] 12.1 Add `crates/board-server/Dockerfile` and `.dockerignore` (D10); verify `docker build -f crates/board-server/Dockerfile -t ttufx-board-server:spike .` succeeds, record the image size, and `docker run --rm --read-only -p 7171:7171 ttufx-board-server:spike` answers `ok` on `/health` and runs as a non-root user (`docker inspect` and `docker exec` are not available in distroless: check the image config `User`)
- [x] 12.2 Add `scripts/collab-measure.ts` (D9) and run it: idle, one board, 20 participants at 20 Hz for 180 s, under `--cpus 2 --memory 2g`; record CPU, RAM, message rates, bytes per second, latency and disconnects with the machine and versions
- [x] 12.3 Run `board-load` with `--delay-ms 50` and record the fan-out latency with the simulated 100 ms round trip; record the largest and the mean message size

## 13. Decision record and docs

- [x] 13.1 Write `docs/decisions/0102-collaboration-spike.md`: the measures with their commands, the thresholds of D9, the go or no go, and the adjustments for the next changes (operation format: full records or patches; message size; send rhythm; persistence rhythm; validation; remote applies and the rules); add its row to `docs/decisions/README.md`; verify every number cites a command
- [x] 13.2 Update `AGENTS.md` (the two crates in Layers, the commands to run the server, the load tool and the measure) and `docs/open-questions.md` (questions the numbers raise); verify the commands listed run
- [x] 13.3 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/live-sync.spec.ts --project=chromium`, then the full `npm run test:e2e`; all pass
- [x] 13.4 Owner checkpoint: show the verdict and the numbers of 0102; if no go, the batch stops and the owner decides; record the owner's answer in 0102 before archiving
  - Coordinator, 2026-12-03: the verdict is go, so the batch goes on (the brief stops it only on no go); the owner was not available during the run, so 0102 keeps the status "pending the owner's checkpoint" and the owner's answer is to be recorded there afterwards.

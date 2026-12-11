# Proposal

## Why

Three tests failed intermittently during the batch run of 2026-12-10/11 (issue #323, epic #316, report `_Marc/20261210_batch7_report.md`): a red run that turns green on a rerun hides real regressions and costs every later change of the batch a rerun of the gate. The owner asked to fix them at their cause before the next change (#307).

## What Changes

Ordered as the coordinator decided (2026-12-11): the Rust fix first, then the web e2e one, then the desktop one.

- **`crates/board-server/tests/relay.rs`: one data directory per server.** `config()` names the data directory of an in-process server from the process id and the nanoseconds of `SystemTime::now()`. On macOS that clock has a resolution of one microsecond, so two tests of the same process that start in the same tick share a directory and the second server runs the schema migration on a database that already has its columns ("the server starts: duplicate column name"; about 1 run in 4, 2 failures in 8 runs on `main`). `relay.rs` will take its directory from the shared `common::fresh_dir`, which already adds an atomic counter; the same audit covers every other test helper of the workspace that names a directory from the clock alone (`config.rs`, `refused_by_the_binary`). Test infrastructure only.
- **`e2e/shape-shadows.spec.ts` "A single camera step keeps the shadows": wait for a camera at rest, not a fixed delay.** The test waits a fixed 300 ms after seeding, then clicks zoom-in once and samples the shadows for 300 ms. A camera step drawn late after the seed (the first draw or a resize of the viewport, slower on a loaded CI runner) that lands within 150 ms of the click makes the click the second step of a motion, and the shadows rest (`CameraRest`, `src/app/board/shadow.ts`). The apply step first measures where the steps come from; if a single click draws more than one camera step, that is a defect of the product, fixed with its failing test first. Otherwise the test waits for a camera that stayed still for more than the rest delay before the click.
- **`e2e-desktop/recent-files.spec.ts` "A recent file that no longer exists is removed with a message": find the race and wait for the right condition.** Failed once in each of two full `test:desktop` runs, 13/13 alone. The apply step reproduces it (`--repeat-each=10`, alone and in the full suite), reads the failing assertion, and fixes it at its cause (a test that reads a state before it settles, or a product defect with its failing test first). If it cannot be reproduced after an honest attempt, it is left as is and recorded (coordinator decision).
- No assertion weakened, no retry added, no test skipped.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `e2e-harness`: one requirement added, "Every test server gets its own data directory", so that the isolation of the in-process servers of the Rust tests is a stated, tested contract. The scenarios of `shape-shadows` ("A single camera step keeps the shadows") and `desktop-shell` ("A recent file that no longer exists is removed with a message") keep their names and their text: they already state the behavior, the tests are what changes (or the product, under its existing scenario, if the apply step finds a defect).

## Impact

- Tests: `crates/board-server/tests/relay.rs`, `crates/board-server/tests/config.rs`, `crates/board-server/tests/common/mod.rs` (a test of its own for the helper), `e2e/shape-shadows.spec.ts` (and possibly a helper of `e2e/helpers` that waits for a camera at rest), `e2e-desktop/recent-files.spec.ts` (and possibly `e2e-desktop/helpers/`).
- Product code only if the apply step finds a defect (then `src/app/board/` for the camera steps, or `electron/` for the recent files), under the strict protocol.
- No change to the document format, the `HostAdapter`, the server's behavior or its schema.
- Docs: decision record `docs/decisions/0136-flaky-tests-batch7.md` and its row in `docs/decisions/README.md`.

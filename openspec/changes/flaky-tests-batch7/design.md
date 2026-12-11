# Design

## Context

See proposal.md (Why). Facts read on 2026-12-11 while writing this proposal:

- **relay.rs.** `config()` (`crates/board-server/tests/relay.rs:28-42`) builds `board-server-relay-<pid>-<nanos>` from `SystemTime::now()`. On macOS `SystemTime` reads `CLOCK_REALTIME`, whose resolution is one microsecond: the nanoseconds are multiples of 1000, and Cargo runs the tests of one file on several threads of one process. Two `config()` calls in the same microsecond give the same path; both servers open the same SQLite file and the second one runs the `ALTER TABLE … ADD COLUMN` steps of `store.rs` (lines 96, 166, 167, 207) on columns the first already added: `duplicate column name`. `crates/board-server/tests/common/mod.rs` already has `fresh_dir(label)`, which adds an `AtomicU64` counter and creates the directory; the test files that include `common` get their servers from it, while `relay.rs` does not include `common` at all. `config.rs` (`refused_by_the_binary`, line 112) names a directory from the clock alone too.
- **shape-shadows.spec.ts:617.** `drawCamera` (`src/app/board/scene.ts`) calls `CameraRest.step()` each time the camera transform changes (a signature of x, y and zoom). `CameraRest` starts a motion when a step comes within `REST_MS` (150 ms) of the previous one; the shadows then rest until 150 ms without a step. The test seeds a Post-it, waits a fixed 300 ms, clicks zoom-in, then samples the computed filter every 30 ms for 300 ms and requires the shadow on every sample. Any camera step drawn later than about 150 ms after the seed (the first camera draw of the seeded page, a viewport resize, a late layout) and within 150 ms before the click turns the click into the second step of a motion: the samples read `none`. On a loaded CI runner the fixed 300 ms is not a bound on when the seed's last camera step is drawn. Failed once in GitHub CI on PR #319, then passed.
- **recent-files.spec.ts:126.** The test opens `plan.ttufx`, closes that window, deletes the file, polls the recent entries, chooses `recent-0`, polls the message calls to one, then reads `s.app.windows()` once (expects 1) and polls the entries to `[]`. Failed once in each of two full `test:desktop` runs (357 tests, one worker), 13/13 alone. The failing assertion was not recorded in the batch report. A single read of `s.app.windows()` right after `closeWindow` and a menu command is the first suspect: Playwright drops a closed window from that list on its `close` event, which can lag the closing of the window in the main process.

No part of this change goes through the `HostAdapter`: it changes tests (and the product only if a defect is found, D2 and D3, then in the board scene or the desktop main process, neither behind the adapter).

## Goals / Non-Goals

**Goals:**
- Each flake fixed at its cause, proved by repetition with numbers before and after: `cargo test -p board-server --test relay` 20 times, the shadow test with `--repeat-each=30` (also under CPU load), the desktop test with `--repeat-each=10` (alone and within its file).
- The isolation of the test servers stated in `e2e-harness` and tested.

**Non-Goals:**
- Making the schema migration of `board-server` safe for two server processes on one data directory: a deployment runs one server per data directory (decision 0102); two servers on one SQLite file is a misuse, not a product case.
- Any other flaky test (the Caveat font test that fails on this Mac only stays out, as in earlier batches).
- Retries, a longer fixed delay, a weaker assertion or a skip (owner's rule).

## Decisions

### D1. relay.rs takes its directory from `common::fresh_dir`

`relay.rs` adds `mod common;` and its `config()` uses `common::fresh_dir("relay")` for `data_dir` (the directory is created empty, as the server expects of a fresh one). `config.rs`'s `refused_by_the_binary` uses `common::fresh_dir("config")` too. The rest of `config()` (port 0, `trust_address_roles`) is unchanged. Any other `SystemTime::now()`-only name found in `crates/*/tests` by the apply step is fixed the same way and listed in the report.

The failing test comes first and is deterministic: a test of `relay.rs` named after the scenario calls `config()` a thousand times in a row and asserts that the thousand `data_dir` values are distinct and each directory is empty. On the unchanged code it fails on macOS (consecutive calls fall in the same microsecond), which is a real `Red:` line, not `n/a`. The second scenario (twenty runs of the suite) is the repetition proof of the brief, run by hand and recorded, not a test.

*Alternatives*: the `tempfile` crate (rejected: a new dev-dependency for what `fresh_dir` already does, and `TempDir` deletes on drop while the server task may still hold the file); a counter local to `relay.rs` (rejected: a second copy of `fresh_dir`).

### D2. The shadow test: measure first, then wait for a camera at rest

The apply step first runs `--repeat-each=30` on the unchanged test, alone and under CPU load (for instance `TTUFX_PORT=5191 … --workers=4` with a `yes > /dev/null` per core, started and stopped by PID), and records the count. It then records, for one failing run if any, when each camera step is drawn (a temporary local probe in the test reading the camera transform of the board over time; never committed).

- If the click alone draws two camera steps or more (a zoom that animates, or a draw that changes the camera twice), the cause is in the product: the scenario "A single camera step keeps the shadows" is broken for the user. Then a failing test of that scenario that shows it deterministically is committed first (`Red:`), and the product fix follows (`Green:`).
- Otherwise (the expected case) the step that races the click is a step of the seed. The test then waits, instead of `waitForTimeout(300)`, until the camera transform of the board has stayed the same for more than `REST_MS` (a poll that reads the transform and the time of its last change; at most the default `expect` timeout). That wait is the precondition the scenario states (GIVEN a page holds a Post-it, the user then presses zoom-in once), not a weaker check: the sampling and the expected value are unchanged. If other tests of `shape-shadows.spec.ts` use the same fixed delay before a single step, they get the same wait.

Commit form of the test-only fix (tdd-protocol): `test(e2e): …` with `Red: n/a (race, reproduced N/M before)` and the after numbers in the body.

*Alternatives*: a longer fixed delay (rejected: still a race, the owner's rule); making the first camera draw not count as a step in `CameraRest` (rejected unless the measurement shows the first draw is the culprit *and* a user can meet it: a user cannot press zoom-in within 150 ms of the page appearing in any meaningful way, so this would change the product for a test).

### D3. The desktop test: reproduce, then fix the read that races

The apply step runs `npx playwright test -c playwright.desktop.config.ts e2e-desktop/recent-files.spec.ts --repeat-each=10` (and the test alone with `-g`), records the counts and the failing assertion if any. If the failure shows, it fixes the read that races at its cause: a single read of a state that settles asynchronously (first suspect: `expect(s.app.windows()).toHaveLength(1)`) becomes a poll on the same expected value (`expect.poll(() => s.app.windows().length).toBe(1)`), keeping the meaning "no window was opened". To make sure a late second window cannot hide behind the poll, the test also checks, after the poll on the entries, that the window count is still 1. If the failure shows a defect of the product (for instance a second message, or a window opened for a missing file), the failing test of the existing scenario comes first, then the fix in `electron/`.

If no failure shows in the repetitions (10 alone, the file 10 times, and one full `test:desktop` run), the test is left as is (coordinator decision), the numbers are written in this design's apply notes, the decision record and the report, and the first suspect is named for the next occurrence.

### D4. Spec

The only delta is an ADDED requirement of `e2e-harness` (D1). Its scenarios are checked by a Rust test and by a repeated run, not through the UI: `e2e-harness` is the capability of the test machinery, where the project rule of UI-verifiable scenarios cannot apply (as for its existing requirements). The scenarios of `shape-shadows` and `desktop-shell` are not modified: their text already states the behavior, and their names, which the tests carry, stay.

### D5. Choices made without the owner (nobody could be asked during the run)

- The relay requirement goes into the existing `e2e-harness` capability rather than a new one, although relay.rs is a Rust integration test, not an e2e one: it is the one capability about test machinery, and a capability for one requirement would be out of proportion.
- `config.rs` is fixed with relay.rs (same cause, not yet seen failing), on the brief's "fix at its cause".
- The shadow fix defaults to a test wait (D2) unless the measurement points at the product; the CPU-load reproduction uses busy loops started and stopped by PID, never `pkill`.
- Decision record number 0136 (0135 is held by the pending proposal of #307 on `change/server-theme`).

## Risks / Trade-offs

- [The shadow flake may not reproduce locally even under load] → the cause is shown by the code path (Context); the fix removes the fixed delay either way, and 30 green repeats after it, under load, are the proof. If it never failed before, the report says so (coordinator decision: a flake that cannot be reproduced is recorded, but here the fixed delay is itself the defect of the test, so it is replaced).
- [The desktop flake may not reproduce] → left as is with numbers (D3), suspect recorded.
- [A wait for a still camera could hang if the camera never rests] → bounded by the `expect` timeout; a camera that never rests is a product failure the test should report.
- [The thousand-configuration test creates a thousand directories in the temporary folder] → small empty directories, like those every other test leaves; the test removes them at its end.

## Migration Plan

None: tests only (unless D2 or D3 find a product defect, which then ships with the next release like any fix).

## Apply notes (2026-12-11)

- **relay.rs (1.1, 1.5).** `bash scripts/cargo.sh test -p board-server --test relay` x20: before 8/20 runs failed ("duplicate column name: title"/"owner"); after 0/20. The thousand-`config()` test failed on the unchanged code on "the data directory … exists" (the thousand names were distinct in that run: one `config()` call takes more than a microsecond; the missing directory is what failed). Only other clock-only name in `crates/*/tests`: `config.rs` `refused_by_the_binary`, fixed.
- **Shadow test (2.1–2.5).** `--repeat-each=30`: before 30/30 alone, 28/30 under load (8 `yes` loops started and stopped by PID, `--workers=4`), both failures on `expect(samples.length).toBeGreaterThan(5)` (received 5). Probe (uncommitted MutationObserver on the camera transform and `data-camera-moving`, 30 runs under load): the seed draws no camera step, the click exactly one, `data-camera-moving` never set. No product defect (2.3). Fix (D2 extended): the wait for a still camera (more than 200 ms since the last camera step, measured in the page) replaces the 300 ms, and the samples are taken in the page at every frame in the 300 ms after the click (the pattern of "The shadows come back when the camera rests"), because the round-trip sampling was the reproduced cause. After: 30/30 alone, 30/30 under the same load, whole file 30/30. No other test of the file waits a fixed delay before a single step.
- **Desktop test (3.1–3.4).** Unchanged test: 10/10 alone, 130/130 for the file x10, 20/20 alone under CPU load. A probe (uncommitted) that removes the file first and chooses the entry right after `closeWindow` failed 2/10 (no message): while the window is closing it still holds the file (`windows.forget` runs on `closed`), and `openHandedPath` brings it to the front. Choice: a test race, not a product defect (no user picks an entry within the instant a window closes). Fix: wait for `s.app.windows()` to have one window after `closeWindow` (as the sibling test does) and check the count again after the entries are gone. Probe with the wait 20/20; file x10 after: 130/130.
- Decision record 0136.
- Gate (2026-12-11): `lint`, `lint:rust`, `typecheck`, `test:unit`, `test:core`, `build` pass; `test:e2e` 4724 passed, 1 failed (`e2e/text-style.spec.ts:734` "A font that fails to load leaves the board usable", the Caveat test that fails on this Mac only, out of scope), 14 did not run (the file alone: 55 passed, the same 1 failed); `test:desktop` 358 passed, 7 skipped (OS-key specs) — the full desktop run of task 3.1 as well.

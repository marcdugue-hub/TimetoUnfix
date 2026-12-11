# Tasks

Ports for every Playwright run: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. `DESK` stands for `npx playwright test -c playwright.desktop.config.ts` (after `npm run build && npm run build:electron && npm run name:electron`). Test-only fixes of a race are `test(...)` commits with `Red: n/a (race, reproduced N/M before)` and the repetition numbers in the body (tdd-protocol); a product fix follows the strict protocol (`Red:` test commit, then `fix:` with its `Green:` line).

## 1. Every test server gets its own data directory (e2e-harness, relay.rs)

- [ ] 1.1 Reproduce on the unchanged code: run `bash scripts/cargo.sh test -p board-server --test relay` 20 times and write down the failures (expected: some runs fail with "the server starts: duplicate column name")
- [ ] 1.2 Write the failing test Every test server gets its own data directory › Servers started in the same clock tick get two data directories in `crates/board-server/tests/relay.rs` (a thousand `config()` calls, distinct `data_dir`, each empty, removed at the end); run `bash scripts/cargo.sh test -p board-server --test relay servers_started_in_the_same_clock_tick` and see it fail on the assertion of distinct directories (or of an existing directory: the unchanged `config()` does not create it); commit it alone with its `Red:` line
- [ ] 1.3 Implement it: `mod common;` in `relay.rs`, `config()` takes `common::fresh_dir("relay")` (design D1); the test of 1.2 passes; commit with its `Green:` line
- [ ] 1.4 Refactor: `config.rs` `refused_by_the_binary` uses `common::fresh_dir("config")`, and any other clock-only directory name found by `grep -rn "SystemTime::now" crates/*/tests` is fixed the same way; `bash scripts/cargo.sh test -p board-server` passes; commit as `refactor(server):` or `test(server):`
- [ ] 1.5 Verify Every test server gets its own data directory › Concurrent relay tests all start their server: run `bash scripts/cargo.sh test -p board-server --test relay` 20 times -> 20 green runs, no "duplicate column name"; write the before (1.1) and after numbers in the apply notes of design.md

## 2. Shape shadows: "A single camera step keeps the shadows" (e2e)

- [ ] 2.1 Reproduce on the unchanged test: `npx playwright test e2e/shape-shadows.spec.ts -g "A single camera step keeps the shadows" --project=chromium --repeat-each=30`, then the same under CPU load (busy loops started and stopped by their PID) with `--workers=4`; write down N/M for each
- [ ] 2.2 Measure the camera steps of one failing run with a local, uncommitted probe (the times at which the camera transform of the board changes around the click) and decide per design D2: product (the click draws two steps or more) or test (a late step of the seed)
- [ ] 2.3 If product: write the failing test A single camera step keeps the shadows that shows the second step deterministically, run it and see it fail on the shadow samples, commit it alone with its `Red:` line; then implement the fix in `src/app/board/` and commit with its `Green:` line. Otherwise, mark this task done with "no product defect" and the measurement
- [ ] 2.4 Implement the test fix (design D2): replace `waitForTimeout(300)` before the click by a wait until the camera transform has stayed unchanged for more than `REST_MS`, sampling and expected value unchanged; apply the same wait to any other test of `e2e/shape-shadows.spec.ts` that uses a fixed delay before a single camera step; commit as `test(e2e):` with `Red: n/a (race, reproduced N/M before)`
- [ ] 2.5 Verify: `npx playwright test e2e/shape-shadows.spec.ts -g "A single camera step keeps the shadows" --project=chromium --repeat-each=30`, alone and under the same CPU load as 2.1 -> 30/30 each, then `npx playwright test e2e/shape-shadows.spec.ts --project=chromium` all green; write the numbers in the apply notes

## 3. Recent files: "A recent file that no longer exists is removed with a message" (desktop)

- [ ] 3.1 Reproduce on the unchanged test: `DESK e2e-desktop/recent-files.spec.ts -g "A recent file that no longer exists" --repeat-each=10`, `DESK e2e-desktop/recent-files.spec.ts --repeat-each=10`, and one full `npm run test:desktop`; write down N/M for each and the failing assertion if any
- [ ] 3.2 If it fails because of a product defect (design D3): write the failing test of the existing scenario first, run it and see it fail, commit it alone with its `Red:` line; then fix `electron/` and commit with its `Green:` line. Otherwise mark this task done with "no product defect"
- [ ] 3.3 If it fails because of a read that races (design D3): turn that read into a poll on the same expected value, and keep a final check that the window count is still 1 after the entries are gone; commit as `test(e2e-desktop):` with `Red: n/a (race, reproduced N/M before)`. If it never failed in 3.1, change nothing and record the numbers and the first suspect (coordinator decision)
- [ ] 3.4 Verify (when 3.2 or 3.3 changed something): `DESK e2e-desktop/recent-files.spec.ts --repeat-each=10` -> all green; write the numbers in the apply notes

## 4. Decision record and gate

- [ ] 4.1 Write `docs/decisions/0136-flaky-tests-batch7.md` (the three causes found, the fixes, the before/after numbers, any flake left as is) and its row in `docs/decisions/README.md`; `npm run lint` passes; commit as `docs(decisions): …`
- [ ] 4.2 Run the gate and verify each command passes: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e`, `npm run build`, `npm run test:desktop` (touchy: desktop run required)
- [ ] 4.3 Write in the final report the exact repetition commands of 1.5, 2.5 and 3.4 with their before and after numbers, and whether a product defect was found (2.3, 3.2)

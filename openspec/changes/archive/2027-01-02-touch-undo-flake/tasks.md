# Tasks

Order: cause first (design D2), then the fix the cause calls for (D3). The discriminating check (D1) is a test commit alone with `Red: n/a (...)`, allowed by the TDD protocol for a check of a behavior that already holds; a product fix (D3 b/c) gets its own failing test (`Red:`) then its implementation (`Green:`), never mixed. No user gesture is added, so no new undo/redo e2e test. Run the e2e commands on free ports: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`.

## 1. A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture: the tap reaches the core (D1)

- [x] 1.1 In `e2e/touch.spec.ts`, test "Undo on a tablet takes back only its own gesture": call `window.__e2e.clearLog()` on Bob's page right before the tap on Undo, and right after the tap add `await expect.poll(async () => (await eventLog(bob)).filter((i) => i.type === 'undo').length).toBe(1)` (helper of `e2e/helpers/editor.ts`, check the input's `type` name in `src/core-pkg`); change no other line (no wait for the enabled button nor for Bob's drag: the CI trace shows both held, design Context). Run `npx playwright test e2e/touch.spec.ts --project=chromium -g "Undo on a tablet takes back only its own gesture"`: passes.
- [x] 1.2 Check that the check bites: temporarily remove the `onClick` of the Undo button in `src/app/touch/TouchToolbar.tsx` (never commit it), run the command of 1.1 and see it fail on the new poll (0 `undo` input), not on Y; restore the file (`git diff --exit-code src/` is empty).
- [x] 1.3 Commit the test alone: `test(touch): A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture`, body `Red: n/a (regression check of a behavior that holds: the tap reaches the core; cause of #395 per design Context)` and the run of 1.2.

## 2. Reproduce (D2)

- [x] 2.1 With 1.1 in place, run `npx playwright test e2e/touch.spec.ts --project=chromium --repeat-each=10 --workers=4`, then `npx playwright test --project=chromium --shard=4/4 --workers=4 --repeat-each=2`, then a throw-away copy of the test (never committed) with Bob's page under `Emulation.setCPUThrottlingRate` 4 and 6, `--repeat-each=20`. Record every failure with the step it fails on and its trace (`test-results/`).
- [x] 2.2 Write the outcome in `design.md` (Context): reproduced or not, and for a failure which mechanism, (a), (b) or (c), it shows.

## 3. Fix at the cause (D3), only if 2 reproduced the failure

- [x] 3.1 (b) or (c), Undo input in the log and Y unchanged: write a `board-core` test named `A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture` that feeds the recorded inputs of the failing run (finger drag, remote holds and patches, `undo`) and expects Y back; run `npm run test:core` and see it fail on the position; commit it alone with its `Red:` line. Not applicable: task 2 did not reproduce the failure (design, Reproduction on the Mac), so no mechanism calls for a fix.
- [x] 3.2 Write the minimum fix in `crates/board-core` (the editor layer; no file, clock or random source); `npm run test:core` and `npm run lint:rust` pass; commit it alone with its `Green:` line. Not applicable: task 2 did not reproduce the failure (design, Reproduction on the Mac), so no mechanism calls for a fix.
- [x] 3.3 (a), no Undo input in the log: make `tap` of `e2e/helpers/touch.ts` send `touchStart` then `touchEnd` through `touch()`, the DevTools session of `swipe` and `pinch`; rerun the reproduction of 2.1 that failed and see it pass; commit `test(touch): ...` alone with `Red:` naming the failing reproduction run. Not applicable: task 2 did not reproduce the failure (design, Reproduction on the Mac), so no mechanism calls for a fix.

## 4. Check

- [x] 4.1 `npx playwright test e2e/touch.spec.ts --project=chromium --repeat-each=5 --workers=8` passes, `npm run lint` passes; tick the tasks done in a `docs(openspec)` commit, and mark the tasks of 3 that did not apply as not applicable with the reason.

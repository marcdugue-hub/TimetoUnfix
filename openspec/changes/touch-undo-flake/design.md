# Design

## Context

The test (`e2e/touch.spec.ts`, "Undo on a tablet takes back only its own gesture") joins Ada (owner, desktop) and Bob (guest, tablet) to one online board. Ada makes the Post-its X and Y, Bob waits until he holds two shapes, Ada drags X 100 pixels down with the mouse, Bob waits until X is there, Bob drags Y 150 pixels right with a finger (`swipe`), Ada waits until Y is there, then Bob's finger taps the Undo button of the touch toolbar and the test expects Y back on both pages, X unchanged, and Bob's Undo disabled.

The CI log of the failure was not available to the proposal step (no access to GitHub from the batch agent); the issue names only the test's line (488, its first line), not the failing assertion.

### Reproduction attempts (2027-01-02, on the Mac, Chromium, dev server and board-server of the e2e config on ports 5183, 7181, 7182)

1. The test alone, `--repeat-each=30`: 30 passed.
2. The whole file `e2e/touch.spec.ts`, `--repeat-each=8 --workers=12` (more workers than the runner's four, so that the processors are shared): 272 passed.
3. A throw-away copy of the test (deleted, never committed) with Bob's page under `Emulation.setCPUThrottlingRate` 6 and a count of the `click` events Bob's page receives, `--repeat-each=10 --workers=5`: 10 passed; each time Bob's Y was at (650, 200) after the swipe, the Undo button enabled, exactly one `click`, and Y back at (500, 200).

The failure could not be reproduced. The Linux container of `npm run test:e2e:linux` does not run the online tests (AGENTS.md), so the runner's Chromium could not be tried on this test.

### Reading of each step

- Remote reads before the drag: `placesOf(bob)` length 2 and X at its dragged place on Bob are `expect.poll` waits. The server sends the patches and the lists of participants (with their holds) through one ordered queue per participant (`crates/board-server/src/presence.rs` `send_peers`, `room.rs`), so when Bob sees X moved he has also seen Ada release Y (Ada pressed Escape on Y before she dragged X): Bob's finger is not refused by a stale hold of Y.
- Bob's drag reaching Ada is an `expect.poll` wait.
- The tap on Undo is the one step that acts on a state it never checked: it taps the centre of the button 350 ms after the finger lifted (`swipe`, `AFTER_LIFT_MS`) without waiting for the button to be enabled. `TouchToolbar.tsx` renders `disabled={!canUndo}` from a React render that follows the drag's delta; a disabled button receives no `click`, the Undo never happens, and the two polls that follow (Y back on Bob, then on Ada) time out. On an idle Mac the render takes far less than 350 ms; on a loaded runner nothing in the test guarantees it.
- The double-tap delay of Chromium on Linux (change `ci-online`, design D3) is the other way a tap right after a swipe makes no `click`. It is already waited out by `swipe` (350 ms against Chromium's 300 ms); it is not a state of the page and has no observable to wait for.
- After the Undo, Y back on Bob and on Ada are `expect.poll` waits; X on both pages was already observed at its place before the Undo and Bob's Undo patch names Y only; the disabled Undo is a web-first assertion.

No shell-dependent part is involved: nothing goes through the `HostAdapter`.

## Goals / Non-Goals

**Goals:**

- The test waits for every state it acts on, with a web-first assertion or `expect.poll`, so that a slow render or a slow network makes it slower, never red.

**Non-Goals:**

- No product change: nothing found points to a defect of the page, the core or the server (a defect would be fixed under its existing scenario, failing test first).
- No change of the `swipe` helper or of its 350 ms (change `ci-online`, D3): the other tests that use it pass, and changing it is not needed by this cause.
- No retry, no `test.slow()`, no longer timeout, no fixed delay.

## Decisions

- **D1. Bob's Undo button is enabled before the finger taps it.** Right before the tap, `await expect(undoButton(bob)).toBeEnabled()`: the tap then lands on a button that acts on `click`. This is the state the tap depends on, observed the way the user sees it. Alternative: a longer wait after the swipe (a fixed delay, refused by the brief).
- **D2. Bob's own page shows his drag before the Undo.** Right after the swipe, `await expect.poll(() => place(bob, y)).toEqual({ x: y0.x + 150, y: y0.y })`: the gesture the Undo takes back is the one the scenario describes, on the page that undoes it (the given of the scenario, "Bob drags Y 150 pixels to the right"). Today only Ada's page is checked. Alternative: rely on Ada's poll alone (it shows that the patch left Bob, not that Bob's page is in the state the tap acts on).
- **D3. The assertions stay as they are.** The checks after the Undo (Y back on both pages through `expect.poll`, X unchanged on both, Undo disabled) are kept word for word; the two new waits only come before the tap. The scenario's name and text do not change, so no delta spec (`skip_specs: true`).
- **D4. Commit as a test fix with `Red: n/a`.** The change is a test commit only (`test(touch): ...`); since the failure could not be reproduced, the body says `Red: n/a (hardening of a test that passes; the failure of #395 was not reproduced: 30/30 alone, 272/272 with its file, 10/10 throttled)` and gives the passing command. There is no `Green:` commit: no implementation changes.

## Risks / Trade-offs

- [The real cause was something else] → the CI traces are kept 7 days (`e2e.yml` uploads `test-results/` with `trace: 'retain-on-failure'`); if the test fails again, the trace names the failing step, and the issue is reopened with it.
- [The double-tap delay of Linux Chromium under load] → already covered by `swipe` (D3 of `ci-online`); if a trace shows no `click` with an enabled button, that helper is the next place to look.

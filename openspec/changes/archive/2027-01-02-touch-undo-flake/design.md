# Design

## Context

The test (`e2e/touch.spec.ts`, "Undo on a tablet takes back only its own gesture") joins Ada (owner, desktop) and Bob (guest, tablet) to one online board. Ada makes the Post-its X and Y, Bob waits until he holds two shapes, Ada drags X 100 pixels down with the mouse, Bob waits until X is there, Bob drags Y 150 pixels right with a finger (`swipe`), Ada waits until Y is there, then Bob's finger taps the Undo button of the touch toolbar and the test expects Y back on both pages, X unchanged, and Bob's Undo disabled.

### What the CI run shows (run 51987862741, attempt 1, job "End-to-end (shard 4/4)", trace of the artifact `playwright-test-results-shard-3`, read on 2027-01-02, its last day of retention)

- The failing step is the first check after the tap: `await expect.poll(() => place(bob, y)).toEqual(y0)` (`touch.spec.ts:512`), Y still at `{ x: 650, y: 200 }` on Bob's page after 5 s. Bob's page had applied his own drag (Y at 650 in the snapshot taken during the wait of `swipe`).
- Bob's Undo button was **enabled** before the tap: the DOM snapshot taken 30 ms after the finger lifted (during the 350 ms wait of `swipe`) shows `touch-undo` and `touch-edit-text` switching from disabled to enabled, and the locator of the tap's `buttonCentre` resolved to `<button aria-label="Undo" class="icon-button touch-button">` with no `disabled`, 16 ms before the tap. The tap landed on the button's centre (447, 1040 of an 810×1080 viewport); the last screencast frame shows no element over the toolbar.
- The tap changed nothing on Bob's page: the snapshot after the tap is identical to the one before, no screencast frame was painted from 30 ms before the tap to the end of the test (5 s), and Undo stayed enabled until the end. An Undo that ran would have disabled it (one step on the stack) or, overtaken, emptied the stack: neither happened. Bob's console has no message.
- Trace times (monotonic): finger lifted at 746435 ms, tap at 746917 ms (482 ms later, past Chromium's 300 ms double-tap delay that `swipe` waits out).

So the inferred cause of the first proposal (a tap on a button still disabled) is refuted, and a wait for Bob's own drag would not have changed the run either: both states held. The tap reached an enabled Undo and no undo happened. Three mechanisms fit these facts, and the trace cannot tell them apart:

- **(a) No `click`.** Chromium made no `click` from the synthetic tap (`page.touchscreen.tap`, a DevTools session of its own, while `swipe` sends its touches through another session opened by `e2e/helpers/touch.ts`). The page would then never call `onUndo`.
- **(b) The core ignored the Undo.** `Input::Undo` runs only when the gesture is `Idle` (`crates/board-core/src/editor.rs`, `undo_redo` guard): if Bob's core still took the finger drag as running (its `pointerUp` late or lost while the history step was already recorded), the Undo is dropped silently and the button stays enabled.
- **(c) The Undo ran on a copy and was given back** (`handle_on_copy` when `held_by_others` is not empty, change `presence` D5): it would have to find a held element in the step that moves Y, which the logic should not; listed for completeness.

(b) and (c) are product defects (a finger's Undo lost on a real tablet); (a) is a defect of the test's input path.

### Reproduction on the Mac (task 2, 2027-01-02): not reproduced

With the check of D1 in place (commit `test(touch): ...`), on an Apple-silicon Mac, free ports (`TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`), `--retries=0`:

- `e2e/touch.spec.ts --repeat-each=10 --workers=4`: 340 passed, the test 10 times out of 10.
- `--shard=4/4 --workers=4 --repeat-each=2` (2677 tests, 23 min): the test passed; 5 other tests failed, none related: four (`legend.spec.ts:918`, `:926`, `:937`, `navigation.spec.ts:1001`) during the first minutes, when the throttled runs below ran at the same time and their web server rebuilt `src/core-pkg/`, which made the dev server of this run reload its pages ("Execution context was destroyed", "hook not ready"), all four pass alone; and `text-style.spec.ts:734` ("A font that fails to load leaves the board usable"), which fails every time on this Mac, whose `~/Library/Fonts` holds Caveat, so `document.fonts.check('16px "Caveat"')` is true whatever the route does (an environment fact of this machine, not of the change).
- A throw-away copy of the test (never committed) with Bob's page under `Emulation.setCPUThrottlingRate` 4, then 6, `--repeat-each=20 --workers=4`: 20 passed each time. It also printed Bob's input log after the tap: always exactly `["undo"]`, so the tap on the toolbar sends no pointer input to the core (the gesture cannot be left non-idle by the tap itself: the Undo meets an `Idle` gesture unless the finger drag left one).

So the failure is not reproduced, and no mechanism, (a), (b) or (c), is shown. Per D2, the check of D1 ships alone (no fix of D3): a recurrence in CI now fails on the poll of the `undo` input, for (a), or on Y's position with one `undo` input logged, for (b) or (c), and the trace of that run names the layer.

## Goals / Non-Goals

**Goals:**

- Tell (a) from (b) and (c) on a run, then fix at the cause: a product defect under its existing scenario, failing test first; a defect of the test's input path in the helper.
- A recurrence that cannot be reproduced now fails on the step that broke ("the tap made no Undo input" or "the core had the Undo and did nothing"), not on a position five seconds later.

**Non-Goals:**

- No retry, no `test.slow()`, no longer timeout, no fixed delay, no weakened assertion; the scenario keeps its name and text (no delta spec, `skip_specs: true`).
- No wait that the CI trace shows already held (the button enabled, Bob's drag on Bob's page): they would not have changed the failing run.
- No change of `AFTER_LIFT_MS` (change `ci-online`, D3): the failing tap came 482 ms after the lift.

## Decisions

- **D1. The test checks that the tap reached the core.** Right after the tap, `expect.poll` on Bob's recorded inputs (`eventLog(bob)` of `e2e/helpers/editor.ts`, the core's input log of the e2e hook, cleared with `clearLog` right before the tap) until one `undo` input is there; then the checks of Y, X and the disabled Undo stay word for word. It is an added assertion on a behavior that holds, so a recurrence names the layer: no `undo` input is (a), an `undo` input with Y unchanged is (b) or (c). Alternative: count `click` events on the button (ci-online D2): it tells (a) from the rest too, but not that the input reached the core through the gateway.
- **D2. Reproduce with the discriminator before any fix.** With D1 in place, the test is run under the runner's conditions as far as the Mac allows: its file and the whole of shard 4 (`--shard=4/4`, four workers, `--repeat-each`), and Bob's page under `Emulation.setCPUThrottlingRate` 4 to 6 in a throw-away copy. A reproduction decides the fix (D3); without one, D1 alone is committed and the issue keeps the facts above.
- **D3. The fix follows the mechanism found.**
  - (b) or (c): a product defect. A failing test first at the lowest layer that shows it (a `board-core` test of the Undo after a finger drag, named `A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture`), committed with its `Red:` line, then the minimum fix in `crates/board-core` with its `Green:` line; the e2e test stays as in D1.
  - (a): a defect of the test's input path. `tap` in `e2e/helpers/touch.ts` sends `touchStart` and `touchEnd` through the same DevTools session as `swipe` and `pinch` (`touch()`), so that every finger of a page goes through one ordered channel; the commit shows the reproduction before and after.
- **D4. Commits.** D1 is a `test(touch): ...` commit alone with `Red: n/a (regression check of a behavior that holds: the tap reaches the core; #395 cause per design)` as the protocol allows for a behavior that already holds. A fix of D3 follows the Red/Green pairs of the TDD protocol.

## Risks / Trade-offs

- [No reproduction on the Mac] → D1 ships alone and the next CI failure names the layer; the trace retention is 7 days (`e2e.yml`), so the issue is updated the same week.
- [The input log of the e2e hook is read in an online session] → it is the log of Bob's own inputs, not of remote patches; `clearLog` before the tap keeps only the tap's inputs.

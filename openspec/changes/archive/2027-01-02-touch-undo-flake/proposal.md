# Proposal

## Why

The e2e test "A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture" (`e2e/touch.spec.ts:488`) failed once in CI on pull request #393, a change it does not cover, and passed on the rerun (issue #395). A test that fails at random makes a red CI meaningless and costs a rerun of the whole shard each time.

## What Changes

- The CI trace of the failure (design, Context) shows the tap on Bob's Undo landed on an enabled button and no undo happened: the first inferred cause (a tap on a disabled button) is refuted, and three mechanisms remain, one in the test's input path (no `click`) and two in the core (the Undo ignored or given back).
- The test checks, right after the tap, that Bob's core received one Undo input (the e2e hook's input log), so that any recurrence names the layer that broke (design D1). No assertion is weakened, no retry, no fixed delay, no skipped test.
- The failure is reproduced under load with that check (design D2), and the fix follows the mechanism found: a product defect in `crates/board-core` under the existing scenario, failing test first; or the finger taps of the tests sent through the one DevTools session of `swipe` (design D3).
- The scenario keeps its name and its text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the requirement "A tablet has a minimal touch toolbar" of `touch-input` and its scenario "Undo on a tablet takes back only its own gesture" stay as they are: the test that checks the scenario changes, and a fix in the core, if the cause is there, restores the behavior the scenario already specifies. So the change declares `skip_specs: true` (as `ci-online` did), rather than an empty or copied delta.

## Impact

- `e2e/touch.spec.ts`: the test "Undo on a tablet takes back only its own gesture".
- Depending on the cause found: `crates/board-core` (the editor, with a test of its own) or `e2e/helpers/touch.ts` (`tap`). Nothing in `electron/` or the workflows; no interface change, no screenshot.

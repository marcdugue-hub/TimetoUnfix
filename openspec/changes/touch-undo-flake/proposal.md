# Proposal

## Why

The e2e test "A tablet has a minimal touch toolbar › Undo on a tablet takes back only its own gesture" (`e2e/touch.spec.ts:488`) failed once in CI on pull request #393, a change it does not cover, and passed on the rerun (issue #395). A test that fails at random makes a red CI meaningless and costs a rerun of the whole shard each time.

## What Changes

- Look for the cause first: the test is repeated alone and with its file, under load and with the tablet's processor slowed down, and each step that reads a state is checked against what it waits for (design, Context).
- The test waits for the observable state each step depends on before acting on it: after Bob's finger drag, Bob's page holds "Y" at its dragged position and Bob's Undo button is enabled, both web-first waits, before the finger taps Undo (design D1, D2). No fixed delay is added.
- The scenario keeps its name and its text; no assertion is weakened, no retry is added, no test is skipped. No module of the page, the core, the shell or the server changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the requirement "A tablet has a minimal touch toolbar" of `touch-input` and its scenario "Undo on a tablet takes back only its own gesture" stay as they are. Only the test that checks the scenario changes, so the change declares `skip_specs: true` (as `ci-online` did), rather than an empty or copied delta.

## Impact

- `e2e/touch.spec.ts`: the test "Undo on a tablet takes back only its own gesture" only.
- Nothing in `src/`, `crates/`, `electron/` or the workflows; no interface change, no screenshot.

# Proposal

## Why

The workflows `ci.yml`, `e2e.yml` and `guard.yml` have been disabled by hand since 2026-10-25, while the online server (decisions 0101 to 0128) grew on top of the suite; before the first deployment of that server, `main` must pass the whole suite once more on the GitHub runner. The first run (pull request #302) shows that ten end-to-end tests assumed the Mac: its system font, its modifier keys, its touch gestures and its window API. On the Ubuntu runner they fail although the application behaves as specified.

## What Changes

- Re-enable `ci.yml`, `e2e.yml` and `guard.yml` (done on the branch): the end-to-end scenarios run in four shards of 40 minutes, since each shard also compiles and starts `board-server` and the fake provider; `ci.yml` gets 30 minutes; both may be started by hand (`workflow_dispatch`), for example on `main` before a release.
- In the desktop smoke job, lift Ubuntu's AppArmor restriction on unprivileged user namespaces on the runner (done on the branch), so that the Electron processes a test starts itself (the render mode, a second instance) keep the Chromium sandbox instead of aborting.
- Make ten tests independent of the machine, without changing what they check:
  - six tests start a selection rectangle at document point (90, 90), under the page tab when the system font is wider than the Mac's: they start from the opposite, empty corner;
  - "A Control press does not open the browser menu" counts the `contextmenu` events at the capture phase, so that a press the application's own menu swallows off macOS still counts;
  - two touch tests tap right after a swipe, within Chromium's double-tap delay, where Chromium on Linux makes no click: the swipe helper waits that delay after the finger lifts;
  - the desktop helper `editedStateOf` reports no edited state off macOS, where Electron's `isDocumentEdited` always answers false.
- Decision 0009 records the re-enabling and the shards (done on the branch).
- Out of scope: the eleven tests that fail because the measure of a text depends on the half-leading of the system font (connector labels, export, text box). A separate change corrects that measure in the application.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: no requirement changes. The application is not touched; only workflows, test helpers and tests that assumed the Mac. The change sets `skip_specs: true`.

## Impact

- `.github/workflows/ci.yml`, `.github/workflows/e2e.yml` (done), `docs/decisions/0009-ci-github-actions.md` (done).
- Tests: `e2e/board-interaction.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/shape-lifecycle.spec.ts`, `e2e/connectors.spec.ts`, `e2e/helpers/touch.ts`, `e2e-desktop/helpers/session.ts`.
- No change to `src/`, `crates/`, `electron/` or the specs.
- GitHub Actions minutes: the repository is public, so the runs are free.

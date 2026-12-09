# Tasks

Order: this change touches workflows, test helpers and tests only, with no new behavior, so the existing suite is the test (as in `drop-webkit`). Each fix of a test is its own `test(...)` commit (a wrong test is fixed in its own test commit that says why, `tdd-protocol.md`), whose body gives the Linux command that failed before it and passes after it. Work on the branch `change/ci-online` (pull request #302). Nothing in `src/`, `crates/` or `electron/` changes.

## 1. Workflows (done before the proposal)

- [x] 1.1 Re-enable `ci.yml`, `e2e.yml` and `guard.yml` (`gh workflow enable`), four e2e shards of 40 minutes, `ci.yml` 30 minutes, `workflow_dispatch` on both, decision 0009 updated; verified: the guard and the fluidity job pass on #302.
- [x] 1.2 Lift `kernel.apparmor_restrict_unprivileged_userns` on the runner before the desktop smoke; verified: the desktop smoke went from 22 failures to 1 on #302.

## 2. The local Linux run

- [x] 2.1 Add `scripts/e2e-linux/Dockerfile` (Playwright's image at the version of `package-lock.json` plus `fonts-dejavu-core`), the proxy `scripts/e2e-linux/proxy.mjs` and `scripts/e2e-linux.sh` (design D5), and the script `test:e2e:linux` in `package.json`; verify that `npm run test:e2e:linux -- e2e/board-interaction.spec.ts:792` runs that one test in Linux Chromium and fails with "Expected [A, m1, o1], received []", and that `npm run lint` passes.
- [x] 2.2 Document the command in `AGENTS.md` (Commands, next to `test:e2e`) in one line; verify with `grep -n "test:e2e:linux" AGENTS.md`.

## 3. The rectangle starts away from the page tab (design D1)

- [x] 3.1 In `e2e/board-interaction.spec.ts` "Selecting with a rectangle moves nothing", draw the rectangle from (310, 310) to (90, 90); verify `npm run test:e2e:linux -- e2e/board-interaction.spec.ts:792` passes and `npx playwright test e2e/board-interaction.spec.ts --project=chromium` passes on the Mac.
- [x] 3.2 In `e2e/clipboard.spec.ts` (`selectAllThree`), `e2e/shape-lifecycle.spec.ts` ("A connector deleted with both its elements is deleted once" and any other drag of that file from (90, 90)) and `e2e/connectors.spec.ts` ("A connector moved with its two elements keeps them"), drag from (570, 410) to (90, 90); first check with `grep -n "x: 90, y: 90" e2e/*.spec.ts` which other drags start there and treat each the same way; verify each test passes with `npm run test:e2e:linux -- <file>:<line>` and the three files pass on the Mac.

## 4. The context menu events are counted at the capture phase (design D2)

- [x] 4.1 In `e2e/board-interaction.spec.ts` "A Control press does not open the browser menu", record the events at the capture phase and read `defaultPrevented` after the presses; verify `npm run test:e2e:linux -- e2e/board-interaction.spec.ts:938` passes, and that the test still fails when the line `e.preventDefault()` of the board's `contextmenu` handler in `src/app/board/gateway.ts` is removed locally (revert that line afterwards, never commit it).

## 5. A tap after a swipe waits for the double-tap delay (design D3)

- [x] 5.1 In `e2e/helpers/touch.ts`, `swipe` waits 350 ms after lifting the finger, with a comment that cites Chromium's double-tap delay; verify `npm run test:e2e:linux -- e2e/touch.spec.ts` passes (both failing tests included) and `npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts --project=chromium` passes on the Mac.

## 6. No edited state off macOS (design D4)

- [x] 6.1 In `e2e-desktop/helpers/session.ts`, `editedStateOf` returns `null` when the main process is not on macOS; verify `npm run build && npm run test:desktop -- e2e-desktop/window-lifecycle.spec.ts` passes on the Mac and the CI desktop job passes on #302.

## 6b. A focused window is focused before a menu item is chosen (design D6)

- [x] 6b.1 In `e2e-desktop/helpers/menu.ts`, `focusWindow` waits until the focused window is the one asked or none; verify `npm run test:desktop -- e2e-desktop/view-menu.spec.ts` passes on the Mac and the CI desktop job passes on #302.

## 6c. Escape after a dialog of a page waits for the focus (design D7)

- [x] 6c.1 Add `escapePageListAfterDialog` to `e2e/helpers/pages.ts` and use it in `e2e/i18n.spec.ts` ("The background dialog follows the language") and the three tests of `e2e/pages-ui.spec.ts` that press Escape after the background dialog closes; verify they pass five times in a row with `npm run test:e2e:linux -- <file>:<line> --repeat-each=5`, and `npx playwright test e2e/i18n.spec.ts e2e/pages-ui.spec.ts --project=chromium` passes on the Mac.

## 6d. The test that types 2,000 keys is marked slow (design D8)

- [x] 6d.1 Mark "A very long label does not grow the shape" of `e2e/shape-icons.spec.ts` with `test.slow()` and a comment; verify `npx playwright test e2e/shape-icons.spec.ts --project=chromium` passes on the Mac and shard 3 passes on #302.

## 7. Full checks

- [x] 7.1 Run `npm run lint`, `npm run typecheck` and `npm run test:unit`; verify all pass.
- [x] 7.2 Run the ten tests together with `npm run test:e2e:linux` and the four spec files on the Mac; verify all pass.
- [ ] 7.3 Push and verify on #302 that every job passes except the end-to-end tests of the text measure (listed in proposal.md, out of scope), and that no other test fails.

## Workflow follow-up

- Merge #302 only after the change on the measure of text is merged and the whole suite is green, or merge it first with those eleven tests known red, as the owner decides.
- Archive the change after the merge.

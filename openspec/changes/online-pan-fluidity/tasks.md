# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each test task is committed alone with its `Red:` line after it failed for the right reason (an assertion or a missing element), each implementation task alone with its `Green:` line. Playwright runs with `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. Tests are named `<Requirement> › <Scenario>`.

## 1. The rest timer (Vitest)

- [x] 1.1 Write the failing Vitest tests of `CameraRest` in `src/app/board/shadow.test.ts` (injected clock and timeout): a single step never starts a motion; a step within 150 ms of the previous one starts it; each step re-arms the rest; the motion ends 150 ms after the last step; a new single step after the end does not start one. Run `npx vitest run src/app/board/shadow.test.ts`; expected failure: `CameraRest` is not exported (an assertion on the import's value, not a type error: import through the module namespace).
- [x] 1.2 Implement `CameraRest` and `REST_MS = 150` in `src/app/board/shadow.ts` (design D3); verify 1.1 passes.

## 2. The shadows rest while the camera moves

- [x] 2.1 Write the failing e2e tests `The shadows rest while the camera moves › The shadows rest during a wheel pan` and `› The shadows rest during a wheel zoom` in `e2e/shape-shadows.spec.ts` (20 wheel steps 16 ms apart; read `getComputedStyle(body).filter` of each `[data-part="surface"]` before the last step; the switch still on). Run `npx playwright test e2e/shape-shadows.spec.ts --project=chromium -g "The shadows rest while the camera moves"`; expected failure: the computed filter is `url("#shape-shadow")`, not `none`.
- [x] 2.2 Implement: `drawCamera` feeds `CameraRest`, which sets and removes `data-camera-moving` on the board's root `<svg>`; the stylesheet rule `svg[data-camera-moving] [filter] { filter: none }` (design D2). Verify 2.1 passes.
- [x] 2.3 Write the failing e2e test `The shadows rest while the camera moves › The shadows come back when the camera rests` (poll the computed filter: `none` at 100 ms after the last step, `url("#shape-shadow")` within 500 ms, and a pixel 6 screen pixels right of the Post-it darker than 6 pixels left of it). Expected failure: the shadows do not come back (computed filter still `none` at 500 ms) if 2.2 only sets the attribute; if 2.2 already restores them, record it in its commit as a guard test passing at once, with the reason, per the TDD protocol.
- [x] 2.4 Implement whatever 2.3 reveals (restore on rest); verify 2.3 passes.
- [x] 2.5 Write the failing e2e tests `› A single camera step keeps the shadows` (press `zoom-in` once, sample the computed filter at once and every 30 ms for 300 ms) and `› A drag keeps its shadows` (30 pointer moves, sample during the drag). Expected failure: a single step sets the motion (if 2.2 suspended on every step); if they pass at once they are guards, recorded as such.
- [x] 2.6 Implement the single-step rule if 2.5 failed; verify 2.5 passes.
- [x] 2.7 Write the failing e2e test `› Resting shadows change nothing else` (document, selection, `readHistory()` and the switch before and after a 20-step pan). Record it as a guard if it passes at once.
- [ ] 2.8 Write the failing test of the MODIFIED requirement `The shadows keep the board fluid › Free drag with every shadow at baseline size` only if its body must change (it should not: a drag does not move the camera); run `npx playwright test e2e/fluidity.spec.ts --project=fluidity -g "The shadows keep the board fluid"` (or the project the configuration names) and verify it still passes unchanged.
- [ ] 2.9 Refactor: add `cameraRested(page)` to `e2e/helpers/` (waits until the board root has no `data-camera-moving`) and call it before the pixel reads of the existing shadow tests that zoom or pan with several steps (`e2e/shape-shadows.spec.ts`, "The shadow follows the zoom"), with no assertion changed; run `npx playwright test e2e/shape-shadows.spec.ts e2e/zoom-controls.spec.ts --project=chromium` and verify every test passes.

## 3. Presence does not redraw the board page

- [x] 3.1 Write the failing Vitest tests in `src/app/collab/client.test.ts`: a received `cursor` message calls the `onCursors` listeners with the new position and does not call the `onPresence` listeners; a `peers` message calls `onPresence`; a participant who leaves is removed from the cursors given to `onCursors`. Run `npx vitest run src/app/collab/client.test.ts`; expected failure: `onCursors` listeners are never called and `onPresence` is called on a cursor (assertions).
- [x] 3.2 Implement the split of the listeners in `src/app/collab/client.ts` (design D4); verify 3.1 and `src/layering.test.ts` pass.
- [ ] 3.3 Write the failing e2e test `Presence does not redraw the board page › A received pointer does not render the board page` in `e2e/presence.spec.ts`, reading `window.__e2e.renders()` on Bob's page. Run `npx playwright test e2e/presence.spec.ts --project=chromium -g "Presence does not redraw the board page"`; expected failure: `renders` is missing from the hook, so the test reads `undefined` and the assertion on the count fails (add `renders` to the `E2EHook` type in the test commit only if the type is needed to compile; otherwise read it through `as unknown`).
- [ ] 3.4 Implement: `renders()` in `src/app/e2e-hook.ts` (design D5), `CursorLayer` placing its arrows from `subscribeCursors` and `subscribeCamera` in a `requestAnimationFrame` callback, `BoardPage` without the pointer list in its render (design D4). Verify 3.3 and the scenarios of "Each participant's pointer is shown with their name and colour" pass.
- [ ] 3.5 Write the failing e2e test `› A camera step online does not render the board page` (Ada holds the Post-it, Bob pans with 20 wheel steps, then `cameraRested`; the pointer's `data-x`/`data-y` and the lock's board position unchanged, their screen positions moved by the pan). Expected failure: the render count grows at each pan step (the `view` state).
- [ ] 3.6 Implement: drop the `view` state and its `onDelta` listener of `BoardPage`, place the hold badges from `boxOf` and the camera in the frame callback, re-run at each delta (design D4). Verify 3.5 and the scenarios of "A selected element is held by its selector" pass.
- [ ] 3.7 Write the e2e test `› A change of the participants still renders the board page` (Cleo joins, then Ada selects); record it as a guard if it passes at once.
- [ ] 3.8 Refactor: remove what is left of the old pointer and hold computation in `BoardPage.tsx`; run `npm run typecheck`, `npm run lint`, `npm run test:unit` and `npx playwright test e2e/presence.spec.ts e2e/facilitation.spec.ts e2e/phone-follow.spec.ts --project=chromium`; verify every one passes.

## 4. Decision and integration

- [ ] 4.1 Update decision `docs/decisions/0130-online-pan-fluidity.md` (written at the propose step) if the implementation departs from it (for example the fallback of design D2); verify its row in `docs/decisions/README.md` still matches.
- [ ] 4.2 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:e2e` (in the background, ports of the brief) and `npm run build && npm run test:desktop` (touchy change); verify all pass. Undo/redo: no new gesture (design D7), covered by 2.7.

## Workflow follow-up

- The coordinator reruns the WebKit wheel-pan measure of issue #306 after the merge and writes the numbers in the report; if the CSS override does not reach the shadows-off frame rate in WebKit, apply the fallback of design D2.
- Archive the change after merge.

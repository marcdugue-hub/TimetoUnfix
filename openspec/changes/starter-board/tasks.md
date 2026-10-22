# Tasks

Order: failing tests first for every scenario (Vitest where no browser is needed, Playwright for what the user does), then the page, then the desktop shell. Test names are `<Requirement> › <Scenario>` exactly as in the spec. Work on the branch `change/starter-board` (already created; tell the user when switching).

## 1. Branch and failing framing tests

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/starter-board`); do not switch.
- [ ] 1.2 Add Vitest tests first in `src/app/starter.test.ts` for the new `src/app/starter.ts`: `starterDocument(size)` returns one `base` shape of that size, with no parent, no text, `id: 'base-0'` and `nextId: 1`; a large area gives zoom `1` and the Base centre at the centre of the area; a 372 × 360 board area gives a reduced zoom, at least 32 pixels on each side and the Base centred; a tiny area stops at 5 %; a large area never zooms above 100 %. Run `npm run test:unit` and see it fail because the module does not exist.
- [ ] 1.3 Keep the existing Vitest suites green: `src/app/zoom.test.ts`, `src/i18n/i18n.test.ts` and `src/layering.test.ts` must pass unchanged.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 Add `e2e/starter-board.spec.ts` with one test per scenario, named exactly as the spec says: `A window opened without a file starts on one Base › A fresh window holds one Fully Integrated Base`, `… › Opening a file does not add the Base`, `… › The test hook mode starts on an empty document`; `The starting Base is framed in the visible board area › The Base is centred at 100 %`, `… › A small window fits the Base with the margin`, `… › Resizing the window moves nothing`; `The starting Base is initial state, never an undo step › Undo at start does nothing`, `… › A deleted starting Base comes back by undo`, `… › The starting Base is saved like any other shape`. Use `openEditor(page, '&starter=1')` to keep the hook while the production start runs, `setViewportSize` before the page load for the small-window scenario, real pointer, keyboard and Save gestures for the behavior, `readDocument`, `readHistory` and `readCamera` for the assertions, and `saveFile` + `readTtufx` for the saved file.
- [ ] 2.2 Run `npx playwright test e2e/starter-board.spec.ts --project=chromium` and record that every test fails for the expected reason (the demo still appears, no `starter=1` opt-in, no framing), not because of a missing helper or a bad selector.

## 3. Failing desktop start test

- [ ] 3.1 Keep the existing `A window opened without a document starts blank` test (it runs with the hook on and stays true) and add the scenario `A window opened without a document starts on the starting board` in `e2e-desktop/windows.spec.ts`. Launch the app without `TTUFX_E2E` (the `launch({ hook: false })` helper), wait for the board, assert from the DOM that exactly one shape of kind `base` is drawn, and check the title. Close that app instance in the test. Run `npm run test:desktop` and see the new test fail while the page still starts on the demo.

## 4. The starting document and the framing

- [ ] 4.1 Create `src/app/starter.ts` with `STARTER_MARGIN = 32`, `starterDocument(size)` and `starterFrame(areaWidth, areaHeight, size)` (D1, D2), importing only types from `src/core-pkg` and reusing `ZOOM_MIN`/`ZOOM_MAX` from `src/app/zoom.ts`; verify `npm run test:unit` is green.
- [ ] 4.2 Add `starterRequested(search)` (pure) and `isStarterRequested()` to `src/app/e2e-hook.ts` (`?e2e=1&starter=1` is the test-only opt-in; `?e2e=1` alone stays the empty start). Add a Vitest test for `starterRequested` in `src/app/e2e-hook.test.ts` and verify `npm run test:unit` is green.
- [ ] 4.3 Add `startBoard(size)` to `BoardGateway` (D5): measure the board area, compute `starterFrame`, send one `setCamera` input. Verify `npm run typecheck` exposes no new type error and that the input is recorded in `eventLog()`.
- [ ] 4.4 In `src/app/BoardPage.tsx`, read the `base` row's `defaultSize`, replace the demo seed with the file → test-hook → starter choice of D3 and call `c.startBoard(size)` after the seed; delete `src/app/demo-document.ts` and its import. Confirm with `rg "DEMO_DOCUMENT|demo-document"` that no source or test refers to the demo.
- [ ] 4.5 Run `npx playwright test e2e/starter-board.spec.ts --project=chromium` and see the start, framing, file, hook, undo and save scenarios green.

## 5. Undo and redo

- [ ] 5.1 Verify the starter adds no undo step and no new gesture: the scenarios `Undo at start does nothing` and `A deleted starting Base comes back by undo` pass; `npx playwright test e2e/undo-redo.spec.ts --project=chromium` stays green; deleting the Base is one history entry and undo restores the same id, position and size.
- [ ] 5.2 Confirm that the camera placement is not a history step and is not recomputed on resize: `readHistory` is `{ undo: 0, redo: 0 }` after start, and resizing the window leaves `readCamera` and `readDocument` exactly the same.

## 6. Existing tests and the desktop start

- [ ] 6.1 Run the browser suites that touch the start and the camera: `npx playwright test e2e/harness.spec.ts e2e/zoom-controls.spec.ts e2e/document-file.spec.ts e2e/board-interaction.spec.ts --project=chromium`; every existing test must stay green without changing its seed.
- [ ] 6.2 Make the desktop test of 3.1 pass by the real start, and run `npm run test:desktop`; the other desktop scenarios must stay green.
- [ ] 6.3 Update the `desktop-shell` spec through this change's delta (full requirement block, both the hook-mode "starts blank" scenario and the new normal-start scenario) and verify that `openspec validate starter-board` passes and that the old sentence about every window starting on an empty document is gone from `openspec/specs/desktop-shell/spec.md` after archive.

## 7. Decision record

- [ ] 7.1 Write `docs/decisions/0021-starter-board.md` with the starting document, the framing arithmetic (100 % or reduced, 32 pixels, board area), the `setCamera` input and the once-at-start rule, the initial-state/undo rule, and the e2e empty start with its `starter=1` opt-in; add its row to `docs/decisions/README.md`. Verify the links and that decision 0020 is cited, not contradicted.

## 8. Wrap up

- [ ] 8.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, the whole `npm run test:e2e`, and `npm run test:desktop`; everything must be green.
- [ ] 8.2 Run `openspec validate starter-board` and fix every error.
- [ ] 8.3 Commit with Conventional Commits on `change/starter-board` (never push, never merge) and report the commands run, the results and the files changed.

# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a value, a position, a zoom, a selection, a text, a focus or a missing element; never a compile error, a type error or a panic). The shells of section 1 come first, each in its own commit with a `Stub:` line, so that every later Red fails on an assertion. Each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard, and its Red line says so and why; if it fails, its own Green follows (a fix in the code, never in the test). Test names are `<Requirement> › <Scenario>` exactly as in the delta specs.

Test levels and commands:

- Core: `bash scripts/cargo.sh test -p board-core --test touch` (new file `crates/board-core/tests/touch.rs`).
- Page logic: `npx vitest run <file>`.
- Browser: `TTUFX_PORT=5193 TTUFX_SERVER_PORT=7185 TTUFX_SERVED_PORT=7187 npx playwright test e2e/touch.spec.ts --project=chromium -g "<scenario>"` (below: "the touch file with -g"), and the same with `e2e/phone-follow.spec.ts` for the `online-client` scenarios (below: "the phone file with -g"). Phone contexts use `devices['iPhone 13']`, tablet contexts `devices['iPad (gen 7)']`, both without `defaultBrowserType` (design D11).

## 1. Shells (first, so that every Red fails on an assertion)

- [ ] 1.1 Stub: in `crates/board-core`, the inputs `CancelPress { t }`, `Undo { t }` and `Redo { t }` accepted and doing nothing, and `Editor::touches_background(p)` returning `false`; `Board::touches_background(x, y)` in `crates/board-wasm` calling it. Own commit with a `Stub:` line. Run `npm run test:core` and `npm run build:core`: all existing tests green.
- [ ] 1.2 Stub: `src/app/touch/device.ts` (`deviceClass` returning `'desktop'`), `src/app/touch/gestures.ts` (`TouchTracker` whose every method returns the action `forward`), `src/app/touch/useDeviceClass.ts` (returns `'desktop'`), `src/app/touch/TouchToolbar.tsx` and `src/app/touch/ViewOnlyNotice.tsx` rendering `null`, and `gateway.undo()`, `gateway.redo()`, `gateway.setDeviceViewOnly()` and `gateway.touchesBackground()` doing nothing (or returning `false`). Own commit with a `Stub:` line. Run `npm run typecheck` and `npm run test:unit`: green.
- [ ] 1.3 Test helpers only, in the first test commit that needs them: `e2e/helpers/touch.ts` (`tabletPage(browser, opts)`, `phonePage(browser, opts)`, `tap`, `doubleTap` through `page.touchscreen.tap`; `swipe(page, from, to)` and `pinch(page, centre, d0, d1)` through `Input.dispatchTouchEvent` of a CDP session, several steps each, design D11), and an optional `device` field of `joinBoard` in `e2e/helpers/participants.ts`.

## 2. Core: the query, the cancel, Undo and Redo

- [ ] 2.1 Write the failing Rust tests in `crates/board-core/tests/touch.rs`: `touches background on an empty place`, `does not touch background on a shape`, `does not touch background inside a Base`, `does not touch background on a resize handle of the selection`, `does not touch background on a locked shape`, `does not touch background with a tool armed`. Run the core command; expected failure: the `assert!` of the first test (the stub returns `false`).
- [ ] 2.2 Implement `touches_background` with the tests `pointer_down` runs, shared with it, never copied (design D4).
- [ ] 2.3 Write the failing Rust tests `cancel press restores a drag`, `cancel press drops a rectangle and gives back the selection`, `cancel press with no press keeps the selection`. Run the core command; expected failure: the position assertion of the first (the stub leaves the shape moved).
- [ ] 2.4 Implement `CancelPress`: move the gesture branch of Escape in `key_down` into a private `cancel_gesture()` called by both (design D4), nothing without a press.
- [ ] 2.5 Write the failing Rust tests `undo input takes back the last gesture` and `redo input replays it` (a placed Post-it, then `Undo`, then `Redo`). Run the core command; expected failure: the shape count assertion after `Undo`.
- [ ] 2.6 Implement `Undo` and `Redo`: the `z` branch of `key_down` and the two inputs call the same private `undo()` / `redo()` (design D4).

## 3. The device class and the tracker (Vitest)

- [ ] 3.1 Write the failing Vitest tests in `src/app/touch/device.test.ts`: coarse and short side 390 is `phone`, coarse and 599 is `phone`, coarse and 600 is `tablet`, coarse and 810 is `tablet`, fine and 390 is `desktop`, and the Vitest test `The page knows whether it runs on a phone, a tablet or a desktop › The desktop app is always a desktop` (`shell: true` with coarse 390 and coarse 810). Run `npx vitest run src/app/touch/device.test.ts`; expected failure: `expected 'desktop' to be 'phone'` (the desktop-app test and the fine-pointer test pass on the stub: guards in the same commit, said in the Red line).
- [ ] 3.2 Implement `deviceClass` (design D1). `useDeviceClass` stays a stub until 5.2, where an e2e test first needs it.
- [ ] 3.3 Write the failing Vitest tests in `src/app/touch/gestures.test.ts`: a first finger on the background pans; a first finger on a shape is forwarded on a tablet; any first finger pans on a phone; a background tap without movement is forwarded as a click on a tablet and does nothing on a phone; a second finger after a forwarded one gives `cancelPress` then pinch; spreading from 100 to 200 doubles the zoom and keeps the document point of the first midpoint under the midpoint; the zoom is kept within 0.05 and 8; two fingers moving together pan by their displacement; a third finger is ignored; lifting one of two fingers ends the gesture. Run `npx vitest run src/app/touch/gestures.test.ts`; expected failure: `expected 'forward' to be 'pan'` on the first test.
- [ ] 3.4 Implement `TouchTracker` (design D3).

## 4. Dictionaries

- [ ] 4.1 Write the failing Vitest test `The touch input is named in both languages › The words of the touch input are in both dictionaries` in `src/i18n/i18n.test.ts` (keys `touch.toolbar`, `touch.postIt`, `touch.editText`, `touch.undo`, `touch.redo`, `touch.viewOnly` with their English and French texts). Run `npx vitest run src/i18n`; expected failure: the assertion naming the first missing key.
- [ ] 4.2 Implement the keys in `src/i18n/en.ts` and `src/i18n/fr.ts`.

## 5. The device class on the page

- [ ] 5.1 Write the failing e2e tests `The page knows whether it runs on a phone, a tablet or a desktop › A phone shows the view-only notice and no editing toolbar` and `… › A tablet shows the touch toolbar instead of the shape palette`. Run the touch file with `-g "The page knows whether"`; expected failure: timeout waiting for the notice "View only on a phone" (and for the toolbar "Touch tools").
- [ ] 5.2 Implement it: `useDeviceClass` (`matchMedia('(pointer: coarse)')`, the short side, the `shell` flag from `main.tsx`, recomputed on `resize`); `BoardPage.tsx` reads it; phone hides the main toolbar, the palette, the style and text bars and the zoom controls and shows `ViewOnlyNotice`; tablet hides the palette and the style and text bars and shows `TouchToolbar` with its four labelled buttons, Edit text, Undo and Redo disabled and the Post-it button not pressed (no behaviour yet, design D7, D8); CSS of the narrow top bar.
- [ ] 5.3 Write the test `… › A desktop keeps its toolbars`. Run the touch file with `-g "A desktop keeps its toolbars"`; expected to pass at once (the desktop layout is unchanged): guard.

## 6. One finger on the background

- [ ] 6.1 Write the failing e2e test `One finger on the background pans the board › A swipe on the background pans the board`. Run the touch file with `-g "A swipe on the background pans"`; expected failure: the Post-it appears at the same screen position (a rectangle was drawn instead of a pan).
- [ ] 6.2 Implement it: the gateway sends `pointerType === 'touch'` to the tracker, asks `touchesBackground`, and turns `pan` into a recorded `setCamera` input (design D3). (The "Undo button is disabled" part of the scenario holds since 5.2; it becomes meaningful once 10.3 enables the button.)
- [ ] 6.3 Write the test `One finger on the background pans the board › A tap on the background clears the selection`. Run the touch file with `-g "A tap on the background clears"`; expected to pass at once after 6.2 (the tap is forwarded as a click): guard.

## 7. Two fingers

- [ ] 7.1 Write the failing e2e tests `Two fingers zoom and pan the board › Spreading two fingers zooms in about their midpoint` and `… › Moving two fingers together pans the board`. Run the touch file with `-g "two fingers"`; expected failure: the zoom is still 100 % (the gateway of 6.2 ignores the tracker's pinch action).
- [ ] 7.2 Implement it: the tracker's pinch through `setCamera` (design D3).
- [ ] 7.3 Write the test `… › A pinch stops at the zoom bounds`. Run the touch file with `-g "A pinch stops at the zoom bounds"`; expected to pass at once after 7.2 (the clamp of 3.4): guard.
- [ ] 7.4 Write the failing e2e test `… › A second finger cancels the drag of a shape`. Run the touch file with `-g "A second finger cancels"`; expected failure: the Post-it stays 100 pixels to the right.
- [ ] 7.5 Implement it: `cancelPress` sends the `CancelPress` input before the pinch.

## 8. No pointer from a finger

- [ ] 8.1 Write the failing e2e test `A finger shows no pointer to the others › A swipe of a guest shows no pointer` (owner on a desktop context, guest on a tablet context, joined with `joinBoard`). Run the touch file with `-g "A swipe of a guest shows no pointer"`; expected failure: Ada's page shows the pointer labelled "Bob".
- [ ] 8.2 Implement it: `sendPointer` ignores touch pointers (design D6).

## 9. The view-only phone

- [ ] 9.1 Write the failing e2e tests `A phone is view only › A tap on a phone selects nothing` and `… › A swipe from a shape on a phone pans the board`. Run the touch file with `-g "on a phone"`; expected failure: the Post-it is selected on Bob's page (the tap was forwarded) and the Post-it moved.
- [ ] 9.2 Implement it: the gateway tells the tracker the class; on a phone the tracker pans every first finger and forwards nothing (design D2, D3).
- [ ] 9.3 Write the tests `… › A double tap on a phone opens no text` and `Two fingers zoom and pan the board › Two fingers zoom a phone page`. Run the touch file with `-g "A double tap on a phone|Two fingers zoom a phone"`; expected to pass at once after 9.2 and 7.2: guards.
- [ ] 9.4 Write the failing e2e test `A phone is view only › A phone stays view only after a reconnection` (the phone joined with `link: true`, its connection cut and restored through `linkOf`, then a mouse drag on the phone's Post-it, since after 9.2 a finger never reaches the core). Run the touch file with `-g "A phone stays view only"`; expected failure: the Post-it moved in the phone's document and the owner received the patch (nothing makes a phone read-only to a mouse yet).
- [ ] 9.5 Implement it: `gateway.setDeviceViewOnly(on)` keeps the flag and makes the board read-only at once, `setReadOnly(on)` sends `on || deviceViewOnly`, and `BoardPage.tsx` calls `setDeviceViewOnly(true)` for the phone class (design D5).

## 10. Finger editing on a tablet

- [ ] 10.1 Write the tests `A finger edits on a tablet › A tap on a shape selects it on a tablet` and `… › A finger drags a shape on a tablet` (owner desktop, guest tablet). Run the touch file with `-g "on a tablet"`; expected to pass at once after 6.2 (a press on a shape is forwarded): guards.
- [ ] 10.2 Write the failing e2e test `… › Undo and Redo take back and replay the drag of a finger` (it asserts `toBeEnabled()` on the Undo button before tapping it). Run the touch file with `-g "Undo and Redo take back and replay the drag"`; expected failure: the Undo button is disabled (the assertion `toBeEnabled`).
- [ ] 10.3 Implement it: the Undo and Redo buttons are enabled from the `history()` counts, read on each delta, and call `gateway.undo()` / `redo()`, which send the `Undo` / `Redo` inputs (design D8).
- [ ] 10.4 Write the test `… › A double tap opens the text of a Post-it`. Run the touch file with `-g "A double tap opens the text"`; expected to pass at once if the core's double click and the overlay's focus serve a finger; if it fails (focus outside the gesture, design D9), its Green follows.
- [ ] 10.5 Write the test `… › Undo takes back a text typed on a tablet`. Run the touch file with `-g "Undo takes back a text typed"`; expected to pass at once after 10.3 (the commit of a text is one undo step): guard.

## 11. The touch toolbar

- [ ] 11.1 Write the failing e2e test `A tablet has a minimal touch toolbar › The Post-it button creates a Post-it at the next tap`. Run the touch file with `-g "The Post-it button creates"`; expected failure: no Post-it after the tap (the button arms nothing).
- [ ] 11.2 Implement it: the Post-it button arms and disarms the tool, `aria-pressed` from the armed tool.
- [ ] 11.3 Write the test `… › Undo removes the created Post-it and Redo brings it back`. Run the touch file with `-g "Undo removes the created Post-it"`; expected to pass at once after 10.3 and 11.2: guard.
- [ ] 11.4 Write the failing e2e tests `… › Edit text opens the text of the selected shape` and `… › Edit text is disabled with no selection`. The first asserts `toBeEnabled()` on "Edit text" after the tap on the Post-it. Run the touch file with `-g "Edit text"`; expected failure: the "Edit text" button stays disabled (the assertion `toBeEnabled`); the second passes on the disabled button of 5.2: a guard in the same commit, said in the Red line.
- [ ] 11.5 Implement it: Edit text calls `gateway.editSelection()`, enabled when one shape with a text is selected.
- [ ] 11.6 Write the test `… › Undo and Redo are disabled with nothing to take back`. Run the touch file with `-g "disabled with nothing to take back"`; expected to pass at once after 10.3 (the buttons are enabled from the history since then): guard.
- [ ] 11.7 Write the test `… › Undo on a tablet takes back only its own gesture` (owner desktop, guest tablet, joined with `joinBoard`). Run the touch file with `-g "takes back only its own gesture"`; expected to pass at once after 10.3 (the history records no remote patch, design D4, D10): guard; if "X" moves back, its Green follows in the core, never in the test.
- [ ] 11.8 Write the failing e2e test `… › A reader's tablet shows no touch toolbar`. Run the touch file with `-g "A reader's tablet"`; expected failure: the toolbar "Touch tools" is visible on the reader's page.
- [ ] 11.9 Implement it: `TouchToolbar` not rendered for the reader role.

## 12. Undo/redo impact

- [ ] 12.1 Check that every touch gesture that changes the document has its e2e undo and redo test with the touch toolbar buttons: the drag (10.2), the text (10.5), the created Post-it (11.3); that Undo in an online document touches only the page's own gesture (11.7); and that the camera gestures and the cancel leave Undo disabled (6.1, 7.1, 7.4). No code: tick it in the `docs:` commit of section 16.

## 13. The mouse stays the mouse

- [ ] 13.1 Write the tests `The mouse and pen gestures stay the same on every device › A mouse drag on the background of a tablet page draws a rectangle` and `… › A mouse drag on a shape of a tablet page moves it` (tablet context, `page.mouse`). Run the touch file with `-g "A mouse drag"`; expected to pass at once (the mouse path is untouched, design D2): guards.

## 14. A phone in an online workshop

- [ ] 14.1 Write the test `A participant follows an online board from a phone › A phone joins a board by its guest link` in `e2e/phone-follow.spec.ts` (the signed-in server of `startSignedIn`, the guest link made by the owner in the Share dialog and opened in a phone context; `document.documentElement.scrollWidth <= innerWidth`). Run the phone file with `-g "A phone joins"`; expected to pass at once after 5.2 if the narrow top bar fits; if the page is wider, its Green follows (CSS of the top bar).
- [ ] 14.2 Write the test `… › A phone shows the pointers of the others` (signed-in server of `startSignedIn`, Bob by the guest link on a phone context). Run the phone file with `-g "A phone shows the pointers"`; expected to pass at once (the cursor layer is not hidden on a phone): guard.
- [ ] 14.3 Write the test `… › A phone follows the facilitator's page` (helpers of `e2e/facilitation.spec.ts`). Run the phone file with `-g "A phone follows the facilitator"`; expected to pass at once if the page control of the phone shows the page name; if it fails, its Green follows.
- [ ] 14.4 Write the test `… › A phone follows the presentation` (the slide's box within the viewport, then a mouse drag on a shape of Bob's page changes nothing). Run the phone file with `-g "A phone follows the presentation"`; expected to pass at once if the presentation view fits its slide to the viewport; if it fails, its Green follows.

## 15. Languages

- [ ] 15.1 Write the tests `The touch input is named in both languages › The touch toolbar is written in English`, `… › The touch toolbar is written in French` and `… › The phone notice is written in French` (Playwright `locale`). Run the touch file with `-g "is written in"`; expected to pass at once after 4.2 and 5.2: guards; a missing French word fails on its text, and its Green follows.

## 16. Layering, documentation and gate

- [ ] 16.1 Write the Vitest test in `src/layering.test.ts` (a block "The touch views of the page" modelled on the presence block): `src/app/touch/` imports no value from `src/app/collab/` and calls no `fetch`, `WebSocket` or `XMLHttpRequest` (design D12). Run `npx vitest run src/layering.test.ts`; expected to pass at once if sections 1 to 11 kept the folder clean: guard; if it fails, the Green moves the offending code out. (It may be written right after 1.2 instead, so that it guards every later commit.)
- [ ] 16.2 Write `docs/decisions/0125-mobile-touch.md` (next free number at that time; design D1 to D12 and the choices made without the owner) and its row in `docs/decisions/README.md`; a line for `src/app/touch/` in the Layers section of `AGENTS.md`.
- [ ] 16.3 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `TTUFX_PORT=5193 TTUFX_SERVER_PORT=7185 TTUFX_SERVED_PORT=7187 npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts e2e/presence.spec.ts e2e/facilitation.spec.ts --project=chromium`, then the full `npm run test:e2e` with the same ports; all green. Tick the tasks in a `docs:` commit.

## Workflow follow-up

- `cross-browser-smoke` adds the tap-only scenarios of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts` to its WebKit runs with the iPhone and iPad descriptors (design D11).

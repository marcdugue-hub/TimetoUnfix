# Tasks

## 1. New document: the failing browser tests, before any code

- [x] 1.1 Add the helper `newWindow(page)` to `e2e/new-document.spec.ts` (waits for the popup, returns the new page with `__e2e` ready) and write the failing test `Starting a new document in a new window › New opens a window on the starting board`; run `npx playwright test e2e/new-document.spec.ts -g "New opens a window on the starting board" --project=chromium` and see it fail
- [x] 1.2 Write the failing test `Starting a new document in a new window › New leaves the current window as it is` (a selected shape, a moved camera, one history step before New); run it alone and see it fail
- [x] 1.3 Write the failing test `Starting a new document in a new window › Two New commands give two windows`; run it alone and see it fail
- [x] 1.4 Write the failing test `Starting a new document in a new window › New opens a window from a blank one`; run it alone and see it fail
- [x] 1.5 Write the failing test `Starting a new document in a new window › New from the keyboard` (uses `keyCanceled(page, 'n')`); run it alone and see it fail
- [x] 1.6 Write the failing test `Starting a new document in a new window › A new window has no file` (Save in the New window, `untitled.ttufx`); run it alone and see it fail
- [x] 1.7 Write the failing test `Starting a new document in a new window › A blocked New window offers a link` (stub `window.open` as the Open test does, use the link, assert one tab and the alert gone); run it alone and see it fail
- [x] 1.8 Update the test `The toolbar shows icons, not text › Every button has a name` to the new spec (eight toolbar buttons, the New name, 26 palette buttons, 25 shape tiles); run it alone and see it fail
- [x] 1.9 Extend the test `The toolbar shows icons, not text › The names follow the language` to the New button; run it alone and see it fail
- [x] 1.10 Write the failing test `The toolbar shows icons, not text › The New button comes just before Open` (neighbour order and names in both languages); run it alone and see it fail
- [x] 1.11 Update the test `The palette is a side panel of tiles grouped by family › The palette lists every kind in groups` to 25 shape tiles by `palette-*` id plus the laser group last; run it alone and see it fail
- [x] 1.12 Write the failing test `The laser pointer tile has a group of its own › The laser tile closes the palette`; run it alone and see it fail
- [x] 1.13 Write the failing test `The laser pointer tile has a group of its own › The laser tile is not a shape tile`; run it alone and see it fail
- [x] 1.14 Write the failing test `The laser pointer tile has a group of its own › The laser tile is named in both languages`; run it alone and see it fail
- [x] 1.15 Write the failing test `The laser pointer tile has a group of its own › The laser tile shows its pressed state`; run it alone and see it fail
- [x] 1.16 Write the failing test `The laser pointer tile has a group of its own › The laser tile is reachable in a short window` (400 px high, scroll to the tile); run it alone and see it fail

## 2. New document: the failing shell and unit tests, before any code

- [x] 2.1 Extend `electron/menu-template.test.ts` for `The File menu starts a new document › The File menu shows the accelerator of New` (first File item, `CmdOrCtrl+N`, accelerator not registered, click sends `new`); run `npx vitest run electron/menu-template.test.ts` and see it fail
- [x] 2.2 Extend `electron/labels.test.ts` for `The File menu starts a new document › The French File menu names New` and for the English `New`; run `npx vitest run electron/labels.test.ts` and see it fail
- [x] 2.3 Extend `electron/keys.test.ts` (`keyFor('new', …)` on both platforms), `electron/ipc.test.ts` (the `newWindow` channel in both lists), `src/host/electron.test.ts` (the wrapper calls `api.newWindow`) and `src/host/web.test.ts` (the tab address carries `starter=1` and no `#open`, and a refused `window.open` answers `blocked`); run `npx vitest run electron/keys.test.ts electron/ipc.test.ts src/host/electron.test.ts src/host/web.test.ts` and see them fail
- [x] 2.4 Write the failing desktop test `The File menu starts a new document › New from the File menu opens a window` in `e2e-desktop/new-window.spec.ts`, launched without the test hook so the new window shows its starting Base; run `npm run build` then `npm run test:desktop -- new-window` and see it fail

## 3. New document: implementation

- [x] 3.1 Add `newWindow(): Promise<'opened' | 'blocked'>` to `HostAdapter` and implement it in `webHost()` (a tab on this page with the same search plus `starter=1`, no `#open`, `blocked` when `window.open` answers `null`); verify `src/host/web.test.ts` passes
- [x] 3.2 Implement the desktop side: `newWindow` in `TtufxApi` and `electronHost`, the `ttufx:new-window` channel in `ipc.ts` and `preload.ts`, the handler in `handlers.ts` (`isOwnPage`, no arguments, `shellState.openWindow()`, answer `opened`); verify `npx vitest run electron/ipc.test.ts src/host/electron.test.ts` passes
- [x] 3.3 Add `'new'` to `COMMANDS` and `keyFor`, the first File item in `menu-template.ts` and the `new` labels, with their tests; verify `npx vitest run electron/keys.test.ts electron/menu-template.test.ts electron/labels.test.ts` passes
- [x] 3.4 Implement `BoardGateway.newDocument()`, the blocked union (`document` or `blank`), the link label for a blank window and the Cmd/Ctrl+N branch of the keydown handler (cancel the event, ignore Shift, Alt and repeat); verify `Starting a new document in a new window › New from the keyboard` and `A blocked New window offers a link` pass
- [x] 3.5 Add the `onNew` prop and the New `IconButton` (`data-testid="new-button"`) before Open in `Toolbar.tsx` and wire it in `BoardPage.tsx`; verify tasks 1.1, 1.3, 1.4, 1.6, 1.10 pass
- [x] 3.6 Add `ui-new.svg` (Lucide `file-plus`), its `assets/pictos/README.md` row and the `ui-new` key; verify `npx vitest run src/app/icons/icons.test.ts` passes
- [x] 3.7 Add `toolbar.new` and `error.windowBlockedNewLink` to both dictionaries; verify `npx vitest run src/i18n/i18n.test.ts` and task 1.9 pass
- [x] 3.8 Run `npx playwright test e2e/new-document.spec.ts --project=chromium` and the New-related tests of `e2e/icon-toolbar.spec.ts`, then `npm run build` and `npm run test:desktop -- new-window` for task 2.4

## 4. New document: undo and redo impact

- [x] 4.1 Verify in `e2e/new-document.spec.ts` that New adds no step on either side: the new window's undo does nothing and its history is empty (task 1.1), and the window where the user asked still undoes its step after New (task 1.2); no other undo/redo test changes

## 5. Laser pointer: the failing browser tests, before any code

- [x] 5.1 Write the failing test `The laser pointer is a page mode › The laser tile turns the mode on and off`; run `npx playwright test e2e/laser-pointer.spec.ts -g "The laser tile turns the mode on and off" --project=chromium` and see it fail
- [x] 5.2 Write the failing test `The laser pointer is a page mode › The mode leaves the document and the history untouched`; run it alone and see it fail
- [x] 5.3 Write the failing test `The laser pointer is a page mode › Entering the mode closes an open text`; run it alone and see it fail
- [x] 5.4 Write the failing test `The laser pointer is a page mode › Entering the mode keeps the selection`; run it alone and see it fail
- [x] 5.5 Write the failing test `The laser pointer is a page mode › A reload starts with the mode off`; run it alone and see it fail
- [x] 5.6 Write the failing test `The pointer is a red dot over the drawing area › The cursor is hidden over the board` (computed cursor `none`, a canvas with `pointer-events: none` over the board area); run it alone and see it fail
- [x] 5.7 Write the failing test `The pointer is a red dot over the drawing area › The cursor comes back over a control` (the tile's own cursor, no new trail point); run it alone and see it fail
- [x] 5.8 Write the failing test `The pointer is a red dot over the drawing area › The overlay is sharp on a high-DPI screen` (a context with `deviceScaleFactor: 2`, canvas backing store twice its CSS size); run it alone and see it fail
- [x] 5.9 Write the failing test `The trail follows the pointer › The trail grows with the movement`; run it alone and see it fail
- [x] 5.10 Write the failing test `The trail follows the pointer › The trail disappears when the pointer rests` (`page.clock.install()`, move, `fastForward(600)`); run it alone and see it fail
- [x] 5.11 Write the failing test `The trail follows the pointer › The trail goes with the mode`; run it alone and see it fail
- [x] 5.12 Write the failing test `A press makes a radar ring › A press starts a ring`; run it alone and see it fail
- [x] 5.13 Write the failing test `A press makes a radar ring › Several presses give several rings`; run it alone and see it fail
- [x] 5.14 Write the failing test `A press makes a radar ring › A ring goes away after 700 milliseconds` (fake clock); run it alone and see it fail
- [x] 5.15 Write the failing test `A press makes a radar ring › A press on a control makes no ring`; run it alone and see it fail
- [x] 5.16 Write the failing test `The board is inert while the mode is on › A press on the board selects nothing`; run it alone and see it fail
- [x] 5.17 Write the failing test `The board is inert while the mode is on › A drag on the board moves nothing`; run it alone and see it fail
- [x] 5.18 Write the failing test `The board is inert while the mode is on › A press on the board creates nothing`; run it alone and see it fail
- [x] 5.19 Write the failing test `The board is inert while the mode is on › A double press opens no text`; run it alone and see it fail
- [x] 5.20 Write the failing test `The board is inert while the mode is on › Editing keys and shortcuts are ignored`; run it alone and see it fail
- [x] 5.21 Write the failing test `The board is inert while the mode is on › Wheel panning and zooming still work`; run it alone and see it fail
- [x] 5.22 Write the failing test `Escape leaves the mode › Escape leaves the mode`; run it alone and see it fail
- [x] 5.23 Write the failing test `Escape leaves the mode › Escape changes nothing else`; run it alone and see it fail
- [x] 5.24 Write the failing test `A press on a control leaves the mode and still acts › A press on the palette leaves the mode and arms its tool`; run it alone and see it fail
- [x] 5.25 Write the failing test `A press on a control leaves the mode and still acts › A press on the top toolbar leaves the mode and acts`; run it alone and see it fail
- [x] 5.26 Write the failing test `A press on a control leaves the mode and still acts › A press on the zoom controls leaves the mode and zooms`; run it alone and see it fail
- [x] 5.27 Write the failing test `A press on a control leaves the mode and still acts › A press on the laser tile only leaves the mode`; run it alone and see it fail
- [x] 5.28 Write the failing test `The hint says how to leave › The hint is shown only in the mode`; run it alone and see it fail
- [x] 5.29 Write the failing test `The hint says how to leave › The hint is written in the language of the interface`; run it alone and see it fail
- [x] 5.30 Write the failing test `The hint says how to leave › The hint keeps clear of the zoom controls` (500 by 360 window); run it alone and see it fail

## 6. Laser pointer: implementation

- [x] 6.1 Write `src/app/laser/model.test.ts` first, for the pure timing and geometry of the mode (trail width and alpha by age, ring radius, stroke and opacity by progress, expiry at 600 and 700 ms, `canvasSize` at a device pixel ratio of 1 and 2); run `npx vitest run src/app/laser/model.test.ts` and see it fail
- [x] 6.2 Write `src/app/laser/model.ts` with the constants and the pure functions the test names; verify `npx vitest run src/app/laser/model.test.ts` passes
- [x] 6.3 Add the `laser` state of `BoardPage.tsx`, its prop in `Palette.tsx` and the tile (`className="tile"`, `data-testid="laser-tile"`, `aria-pressed`, `placement="right"`), with `gateway.endEdit()` when the mode turns on; verify tasks 5.1, 5.3, 5.4, 5.5 and 1.12 to 1.16 pass
- [x] 6.4 Add `laser(): { on, trailPoints, rings }` to the test hook and the getter parameter of `exposeE2E`, filled by `BoardPage` from the state and the layer's read (zero points and rings until the layer draws); verify the hook is absent without `?e2e=1` and `on` follows the tile
- [x] 6.5 Write `src/app/laser/LaserPointer.ts` and `src/app/laser/LaserLayer.tsx`: the canvas drawing of the dot, the aura, the trail and the rings, one animation frame while the mode is on, records pruned by `performance.now()`, the hint, the canvas sized to the board area with a backing store scaled by `devicePixelRatio`, and a cleanup that cancels the frame, removes the listeners and clears the canvas; verify tasks 5.2 and 5.6 to 5.11 pass
- [x] 6.6 Implement the capture-phase input of `LaserPointer`: press on the board makes a ring and blocks the board, move on the board records a point, press outside the board leaves the mode and still reaches its control (the laser tile excepted), Escape leaves, every other key but Tab and the clipboard events are ignored when the mode is on, the wheel is left alone; verify tasks 5.12, 5.13, 5.15 to 5.27 pass
- [x] 6.7 Add `ui-laser.svg` (Lucide `mouse-pointer-click`) and its README row, the `ui-laser` key, the `toolbar.laser`, `palette.family.laser` and `laser.hint` strings in fr and en, and the hint style in `ui.css`; verify `npx vitest run src/app/icons/icons.test.ts src/i18n/i18n.test.ts` and tasks 5.28 to 5.30 pass

## 7. Laser pointer: undo and redo impact

- [x] 7.1 Verify that the mode adds no undo step and clears no redo stack: task 5.2 (mode on, moves and presses, document and history unchanged) passes, and task 5.20 leaves the history and the document as they were; no undo/redo test is weakened

## 8. Gates

- [x] 8.1 Run `npm run lint`, `npm run typecheck` and `npm run test:unit`; all pass
- [x] 8.2 Run `npm run lint:rust` and `npm run test:core`; both pass with no change under `crates/` (the change adds no `Input` and no core behavior)
- [x] 8.3 Run `npx playwright test e2e/new-document.spec.ts e2e/icon-toolbar.spec.ts e2e/laser-pointer.spec.ts --project=chromium`, then the full `npm run test:e2e`; all pass
- [x] 8.4 Run `npm run build`, `npm run build:electron` and `npm run test:desktop`; all pass
- [x] 8.5 Check that `crates/board-core/tests/fixtures/` is untouched (`git status`) and that no parity fixture was regenerated

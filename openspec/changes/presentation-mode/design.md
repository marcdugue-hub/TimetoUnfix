# Design

## Context

- See `proposal.md` for the owner's decisions (issue #151, 2026-11-04) and the scope; the requirements are in `specs/presentation/spec.md` and the deltas beside it.
- **Sequence and transition** (`presentation-sequence`, decision 0081): the core keeps `presentation` (frame ids) and `settings.transition` in the document, and sends `delta.slides` (for each slide: id, name, page id, page name, box in document units, in the order of the sequence, frames of a parked page included) and `delta.transition`. The page already holds both (`gateway.ts` relays them; `PresentationPanel.tsx` lists them). The Present button (`src/app/presentation/PresentButton.tsx`) calls an `onPresent` that does nothing yet. All frames of a document share one ratio, 16:9 or 4:3 (`frames`, "The frame ratio of the document re-fits every frame").
- **Camera**: the core camera is `{ x, y, zoom }` (top left in document units and zoom, `crates/board-core/src/delta.rs`), clamped to 5 % .. 800 % by `Input::SetCamera`; the board area has no size input. The scene applies it as one transform on its camera group (`scene.ts`, `drawCamera`: `scale(zoom) translate(-x -y)`); shapes, their text (`foreignObject`), images and the legend are inside that group; the grid, the frame layer, the group outlines, the brush, the handles and the text box layer are drawn beside it in screen pixels from `delta.camera`.
- **Pages**: `Input::SwitchPage` is session state (no step, not modified); each page remembers its camera and its selection, so switching away and back gives both back.
- **Keys**: the gateway listens to `keydown` on `window` (bubble phase) and runs `KEY_BINDINGS` (`src/app/board/key-bindings.ts`) before handing the rest to the core; `keyboard-events.ts` decides who owns a key. The laser pointer (`src/app/laser/LaserPointer.ts`) listens on `window` in the capture phase and consumes what it does not want the board to see. The core opens the selected shape on Enter whatever the modifiers (`editor.rs`), so a page binding on Enter must be matched and consumed before the core.
- **Host**: `HostAdapter` (`src/host/index.ts`) has `onCommand` for the typed menu channel (`HostCommand`: `setLanguage`, `stepPage`), mirrored in `electron/ipc.ts`; the preload exposes exactly the adapter (`electron/preload.ts`), the shell checks every call's sender and arguments. Menu entries that use the channel follow `pageEntries` of `electron/menu-template.ts` (accelerator shown, `registerAccelerator: false`, disabled with no window). Web e2e tests install a stub host with `installHostCommands` (`e2e/helpers/commands.ts`).
- **Help**: one table, `SHORTCUT_GROUPS` (`src/app/help/shortcuts.ts`), checked by `shortcuts.test.ts` against `KEY_BINDINGS`.

## Goals / Non-Goals

**Goals:**

- The presentation is page state only: no core input but `SwitchPage`, no model or file change, nothing in the history, so that "restore the session" holds by construction.
- Every rule that is arithmetic (the fitted view, the transition, the start slide, the stroke width) is a pure function with a Vitest test; the e2e tests check the behavior through real keys and pointer gestures.
- One table for the presentation keys, read by the controller and by the Help dialog.

**Non-Goals:**

- No presenter view, no speaker notes, no timer, no thumbnails, no PDF (`presentation-pdf`).
- No shortcut for Present from here (the brief asks for one shortcut; Shift with the accelerator and Enter stays free for later).
- No wheel navigation, no touch gestures, no laser toggle inside the presentation (D9).
- No change to the fluidity budget: no new fluidity case (D17).

## Decisions

### D1. The presentation is a page controller (`src/app/presentation/`)

A new `PresentationMode` class (`src/app/presentation/mode.ts`) owns the running presentation: the current slide index, the running transition, the highlighter state and strokes, the snapshot taken at the start, and the listeners. `BoardPage.tsx` holds one instance, renders `PresentationView.tsx` (cover, number, progress bar, highlighter indicator, live region, highlighter strokes) while it runs, and sets `data-presenting` on the page root. It reaches the board only through `BoardGateway`: `switchPage(id)` (the existing input), a new `setViewOverride(view | null)` that the gateway forwards to the scene (no core input), and the existing way a control ends an open text. Nothing is written to the document.

Alternative: drive the core camera with `SetCamera` on every animation frame (rejected: the zoom of a slide must go beyond 800 %, every frame would be a recorded input in the replay log, and the editor camera would have to be saved and restored by hand).

### D2. The shortcut is Cmd+Enter on macOS, Ctrl+Enter elsewhere

A new `present` command in `KEY_BINDINGS`: `{ key: 'enter', accel: true }` (Shift and Alt refused, as every binding does). Conflicts checked:

- **Core**: Enter opens the selected shape whatever the modifiers. The page binding is matched first and the event is consumed, so the core never sees Cmd/Ctrl+Enter (a Vitest test of `commandFor` and an e2e test with a selected Post-it).
- **Text editing** (TipTap, its `Mod-Enter` hard break) and **text fields** (rename fields, dialogs): the key belongs to them, as every page binding does (`keyboard-events.ts`); the spec says so.
- **Laser mode**: it consumes every key but Escape and Tab, so the shortcut does nothing there (spec); the menu entry still works.
- **Browser**: Chromium gives Ctrl+Enter no page-level meaning (only in the address bar); a focused button would not be clicked because the event is consumed.
- **Electron menu**: no existing accelerator uses Enter; the View entry shows `CmdOrCtrl+Enter` and does not register it.
- **Systems**: macOS, Windows, GNOME and KDE bind nothing to Cmd/Ctrl+Enter globally.

Alternatives: **F5** / **Shift+F5** (PowerPoint) rejected: F5 reloads the web build unless consumed, needs Fn on Mac laptops and is the dictation key on recent Macs. **Cmd+Option+P** (Keynote) rejected: Option changes the character on macOS (π) and Ctrl+Alt is AltGr on Windows and Linux layouts. **Cmd+Shift+Enter** (Google Slides' "from the start") kept free for a later "from here" shortcut.

### D3. Where the presentation starts (pure function `startSlide`, `src/app/presentation/start.ts`)

`startSlide(slides, from, page, selection, visible)` answers an index or `null` (no slide). `first` → 0. `here` → the first slide in sequence order whose frame id is in the selection; else, among the slides of the current page, the one whose box intersected with `visible` (the visible part of the board, in document units, from the editor camera and the board size) has the largest area, the earlier on a tie; else the first slide of the current page; else 0. `null` when there is no slide. Tested in Vitest with the scenarios of the spec.

### D4. The slide view, the hidden interface and the cover

- **Fitted view** (pure function `fitSlide(frame, screen)` in `fit.ts`, beside `slideCamera`): `zoom = min(screen.w / frame.w, screen.h / frame.h)`, not clamped; the frame centred. It returns `{ x, y, zoom }` in the shape of the core camera, so the scene uses it as it uses `delta.camera`.
- **Override in the scene**: `scene.setViewOverride(view | null)`. While set, `drawCamera` uses it instead of `delta.camera`, and the scene does not draw the grid, the frame layer, the group outlines, the brush, the handles, the end and connection handles, the text box layer or the guides (they are emptied and skipped). Clearing it redraws from the last delta.
- **Hidden interface**: `[data-presenting]` on the page root hides, with CSS (`display: none`), the top bar, the palette, the page control, the zoom controls, the Presentation panel, the cards dialog, the toolbars and menus of the selection and every tooltip, and makes the board area `position: fixed; inset: 0`. The interface is hidden, not closed: its React state stays, so ending the presentation shows it as it was (spec "Escape gives back the interface"). The board area resize is observed (`ResizeObserver`) and refits the view at once.
- **Cover**: one SVG `path` in screen pixels above the camera group, filled `#f2f2f2`, `fill-rule="evenodd"`: the screen rectangle with a hole on the screen rectangle of the frame shown (during a transition, the interpolated frame box under the interpolated view, D5). Since all frames share the ratio of the document, the hole is the same letterbox for every slide; the general rule costs nothing and stays right if that ever changes. The highlighter strokes are under the cover; the laser canvas is above it.

### D5. The transition (pure function `transitionView`, `src/app/presentation/transition.ts`)

`ease(t) = t < 0.5 ? 4t³ : 1 − (−2t + 2)³ / 2` (ease-in-out cubic); for `p = ease(elapsed / 700)`: the centre is `c0 + (c1 − c0)·p`, the zoom `exp(ln z0 + (ln z1 − ln z0)·p)`, the frame box interpolated the same way for the hole of the cover. Driven by `requestAnimationFrame` and `performance.now()`, so Playwright's `page.clock` drives it in the tests. A move during a transition sets the view to the target at once (jump to its end), then starts the next transition from there. A cut when: the setting is `cut`, `matchMedia('(prefers-reduced-motion: reduce)')` matches (read at each move, so a change during the presentation counts), or the target is on another page (the page switch happens first, then the fitted view of the target is set). The number, the bar and the announcement change when the move starts.

### D6. Input during the presentation

`PresentationMode` listens on `window` in the **capture phase** to `keydown`, `keyup`, `pointerdown`, `pointermove`, `pointerup`, `dblclick`, `contextmenu`, `wheel` (non-passive), `copy`, `cut` and `paste`, and calls `preventDefault()` and `stopPropagation()` on every one of them, so that neither the gateway, nor the core, nor the browser, nor the laser mode sees anything. What it does with them:

- Keys, from one table `PRESENTATION_KEYS` in `key-bindings.ts` (read by the Help table, D13): next (`arrowright`, `arrowdown`, `pagedown`, ` `), previous (`arrowleft`, `arrowup`, `pageup`, `backspace`), first (`home`), last (`end`), highlighter (`h`), erase (`e`), exit (`escape`); no modifier. H and E are matched by the physical key (`KeyH`, `KeyE`) so that every layout gives them. Any other key does nothing (Tab included: the hidden interface must not take the focus).
- Pointer: a primary `pointerdown` then `pointerup` with the highlighter off goes next (no movement threshold: the presenter clicks, and the board is read-only anyway); with the highlighter on, the press starts a stroke, the moves extend it, the release ends it. Right press, double press and wheel: nothing.
- The laser drawing gets the pointer events from the controller (D9).
- Host commands: `BoardPage` drops every `onCommand` delivery while the presentation runs (spec `desktop-shell`). The Edit menu entries press keys, which the controller consumes, so Undo and Redo do nothing (spec `undo-redo`).

### D7. The number, the bar, the indicator and the live region (`PresentationView.tsx`)

Fixed elements over the board, `pointer-events: none`: the number (`data-testid="presentation-number"`, "n / N", 13 px, `#1f1f1f`, opacity 0.7, 12 px from the right and the bottom: on `#f2f2f2` the blended color is about `#5d5d5d`, contrast about 5.8:1), the bar (`presentation-progress`, 3 px high at the bottom left, width `100vw · n / N`, `#2f80ed`, opacity 0.6), the highlighter indicator (`presentation-highlighter`, `ui-highlighter.svg` at 16 px, 8 px left of the number, `role="img"` with its name), and the region (`role="region"`, `presentation-region`) holding a visually hidden `aria-live="polite"` element (`presentation-live`).

### D8. The highlighter (`src/app/presentation/highlighter.ts`)

Strokes are page state: `{ pageId, width, points: Point[] }`, points in document units (the screen point mapped through the current fitted view), `width = 18 / zoom` of the slide where the stroke starts. They are drawn as SVG `path`s (`M … L …`, `stroke-linecap` and `stroke-linejoin` round, `fill: none`, stroke `#ffe14d`) inside one `<g opacity="0.45">` placed in the camera group above the shapes, so the browser composites the group once and overlaps do not darken (as the laser trail, decision of `laser-pointer`). Only the strokes of the current page are in the group. A press without a move draws `M p L p`, a round dot. `E` empties the list; ending the presentation empties it. Never sent to the gateway: not in the document, the history, the file, the clipboard or an export. The cursor is `crosshair` on the presentation surface while the highlighter is on.

### D9. The laser in the presentation (owner's open point, resolved here)

The brief asks to keep the trigger that `laser-pointer` defines. In the editor that trigger is the toggle of the zoom cluster, which the presentation hides with the rest of the interface. The simplest reading that keeps the spec's triggers: the presentation draws the laser by itself with no toggle — the dot and its trail follow the pointer (the pointer moving is the trigger of the dot), each primary press makes the radar ring (the press is the trigger of the ring), exactly with the drawing constants of `laser-pointer` — and the press still goes to the next slide. The laser mode of the editor is turned off at the start and stays off after the end. While the highlighter is on, the laser is not drawn and the cursor is the crosshair.

Implementation: `LaserPointer` gets a drawing-only use (a constructor option `inputs: false`, or a split of the drawing out of the input class): no key listener, no "press on a control leaves" rule, no hint; the controller feeds it the pointer positions and presses. Its canvas covers the whole window above the cover. `__e2e.laser()` reads it as today (`on` is true while the presentation draws it).

Alternatives (rejected, kept for the owner's review): **L toggles the laser** in the presentation (a trigger the spec does not define, and the owner asked to keep the existing one); **the laser only when the mode was on before Present** (impossible: a press on the Present button leaves the mode and the mode consumes the shortcut).

### D10. Start, end and the snapshot

Start (any of the four ways; `BoardPage.present(from)`): no slide or a modal dialog open or already running → nothing. Otherwise: end an open text the way a control press does; turn the laser mode off; snapshot `{ pageId, focused element }`; resolve the start slide (D3); switch to its page if needed; set the override to its fitted view; mount the view; ask `host.setFullScreen(true)` and keep its answer `wasFullScreen`; announce the slide.

End (Escape, `onFullScreenLeft`): cancel the transition, empty the strokes, stop the laser drawing, clear the override, unmount the view and `data-presenting`, switch back to the snapshot page if it differs (the core gives back its camera and its selection), restore the focus (the element if still connected, else the board), and call `host.setFullScreen(false)` unless `wasFullScreen` or the end came from `onFullScreenLeft`. The selection and the armed tool were never touched. The editor camera of the page of each slide was never touched either (the override lives in the scene).

### D11. HostAdapter: full screen (the shell-dependent part)

Two new members of `HostAdapter`:

- `setFullScreen(on: boolean): Promise<boolean>` — asks the host to put the window full screen or to take it out, answers whether it was full screen **before** the call, never rejects.
- `onFullScreenLeft(listener: () => void): () => void` — called when the window leaves full screen, whatever made it leave.

**Web** (`src/host/web.ts`): `was = document.fullscreenElement !== null`; `on` → `document.documentElement.requestFullscreen()`, `off` → `document.exitFullscreen()` when an element is full screen; a rejection is caught (the browser refused: no user activation, a policy, an iframe); `fullscreenchange` with no element calls the listeners. **Desktop**: preload `setFullScreen: (on) => ipcRenderer.invoke(CHANNELS.setFullScreen, on)` and `onFullScreenLeft` built like `onCommand` (`ipcRenderer.on(CHANNELS.fullScreenLeft, …)`); the handler in `electron/handlers.ts` checks the sender (the page of the app) and that `on` is a boolean (else ignored), takes the `BrowserWindow` of the sender, answers `win.isFullScreen()` and calls `win.setFullScreen(on)`; `electron/window.ts` relays each window's `leave-full-screen` event to its own `webContents`. The page ignores a leave event when no presentation runs; when it ends the presentation on a leave event it does not ask to leave again. `src/host/electron.ts` wraps both; `electron.test.ts`, `preload.test.ts`, `ipc.test.ts` and the handler tests cover them with fakes. The e2e stub host (`installHostCommands`) gains both: it records the calls in `window.__fullScreenCalls`, answers `window.__wasFullScreen ?? false`, and `window.__leaveFullScreen()` calls the listener.

### D12. The present command and the View menu entries

`HostCommand` gains `{ name: 'present'; from: 'first' | 'here' }`, checked by `parseHostCommand` with the same rules (exactly two keys, the argument of the list) and mirrored in `electron/ipc.ts`. `menu-template.ts` adds, after the page entries and a separator, `present` (`accelerator: 'CmdOrCtrl+Enter'`, `registerAccelerator: false`) and `presentFromHere` (no accelerator), both `enabled: o.hasWindow`, each click calling a new `o.present(from, win)` that sends the command to the clicked window, else the focused one (as `stepPage`). Labels in `electron/labels.ts`: `present` "Present" / "Présenter", `presentFromHere` "Present from here" / "Présenter à partir d'ici". The shell does not know whether the document holds a frame; the page ignores the command when it holds none.

### D13. The Help table

A **Presentation** group in `SHORTCUT_GROUPS`, between Pages and History, with eight rows: `present` (`[['mod', 'enter']]`, command `present`), `next-slide`, `previous-slide`, `first-slide`, `last-slide`, `highlighter`, `erase-highlights`, `end-presentation`, whose keys are built from `PRESENTATION_KEYS` (plus `click` for the next slide). `KEY_NAMES` gains `space` → "Space", `home` → "Home", `end` → "End". `shortcuts.test.ts` gains a check that the Presentation rows equal `PRESENTATION_KEYS`.

### D14. Words (`src/i18n/`)

Keys in both dictionaries: `presentation.region` ("Presentation" / "Présentation"), `presentation.announce` ("Slide {n} of {total}: {name}" / "Diapositive {n} sur {total} : {name}"), `presentation.highlighter` ("Highlighter" / "Surligneur"), `help.group.presentation`, `help.shortcut.present` ("Start the presentation" / "Lancer la présentation"), `help.shortcut.nextSlide`, `previousSlide`, `firstSlide`, `lastSlide`, `highlighter`, `eraseHighlights` ("Erase the highlights" / "Effacer le surlignage"), `endPresentation`. The menu words live in `electron/labels.ts` (D12). The existing dictionary test checks both languages.

### D15. The pictogram

`assets/pictos/ui-highlighter.svg` from Lucide `highlighter` (ISC, the version already recorded for the `ui-*` set), with its row in `assets/pictos/README.md`.

### D16. Choices made where the brief is silent

- No wrap and no end at the ends of the sequence (the brief lists no "end" slide); Escape is the only way out besides leaving full screen.
- Present from here: the selected frame first, then the frame that shows the largest area in the view, then the first slide of the current page, then the first slide (D3).
- A click goes next with no movement threshold; the wheel, a right press and a double press do nothing.
- The view of a slide is not bound by the editor's zoom range, so a small frame still fills the screen.
- The highlighter width is fixed in document units when the stroke starts (18 screen pixels at that slide's zoom); strokes belong to the page they were drawn on and show on any slide of that page that shows their place.
- The interface is hidden, not closed, and comes back as it was; the focus goes back to the element that had it.
- The menu entries are disabled only when there is no window (the shell does not know the frames); a command with no frame does nothing.
- Starting while a modal dialog is open does nothing (the dialog silences the board, as for every command).
- The live region announces the number, the total and the frame name; a frame with an empty name is announced without a name ("Slide 2 of 3:").
- A presentation started in a window that was already full screen leaves it full screen at the end; if the window leaves full screen during the presentation, the presentation ends.

### D17. Performance

A transition changes only the transform of the camera group and the `d` of the cover each frame (the scene draws nothing else while the override is set), and the strokes group is redrawn only when a stroke changes. No new fluidity case: the 8 ms budget of `board-core` is about pointer moves on the board, which the presentation does not route to the core. If the apply shows dropped frames on the baseline document, it is recorded under "Choices made during apply".

### D18. Test hook

`__e2e.presentation()` returns `{ running, index, slideId, total, view: { x, y, zoom } | null, transitioning, highlighter, strokes: number, strokesOnPage: number }` — states and numbers, never a pixel (as `laser()`). `readCamera()` keeps returning the editor camera of the core. DOM test ids: `presentation-region`, `presentation-cover`, `presentation-number`, `presentation-progress`, `presentation-highlighter`, `presentation-live`, `presentation-strokes`. A new helper `e2e/helpers/presentation-mode.ts` (`startPresentation`, `readPresentation`, `frameOnScreen(page, id)`, the stub host helpers for full screen).

### D19. The decision record

At apply: `docs/decisions/NNNN-presentation-mode.md` (next free number) with D1, D2, D9 and D11, and its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [The laser reading of D9 may not be what the owner meant] → It is isolated (a drawing-only use of `LaserPointer` fed by the controller); switching to a key toggle later is a small change. Flagged in the report.
- [Chromium consumes Escape to leave the Fullscreen API in the web build, so the page may not see the key] → `fullscreenchange` ends the presentation through `onFullScreenLeft`; Playwright's `keyboard.press('Escape')` reaches the page, so both paths are tested (the stub host for the leave event).
- [macOS full screen is animated and moves the window to its own space; the window size changes after the start] → the view refits on every resize of the board area (`ResizeObserver`); the desktop smoke polls `isFullScreen()` with a timeout and waits for the leave before closing.
- [Full screen under `xvfb-run` on Linux may not report as on a real desktop] → the desktop smoke reads `BrowserWindow.isFullScreen()`, which Electron sets synchronously on Linux; if it proves unreliable in CI, it is recorded in "Choices made during apply" and the stubbed web tests remain the contract.
- [`requestFullscreen` needs a user activation; the menu path in the desktop app has none, the web build has no menu] → only the web host uses the API, from a click or a key press, which are activations.
- [The override must not leak into the screen anchors of the toolbars] → they are hidden while it is set and the scene redraws them from the last delta when it is cleared.
- [Capture-phase listeners on `window` compete with the laser mode's] → the laser mode is turned off before the controller installs its listeners, and the laser drawing in the presentation installs none.

## Migration Plan

Nothing to migrate: no model, file or core change. Rollback is a revert of the page, host and shell changes.

## Choices made during apply

- **Test ids.** The Presentation panel already uses `presentation-live` for its own live region, so the live region of the running presentation is `presentation-announce`. The region of the presentation is the root of its view, a `section` named by `aria-label` (Biome asks for the semantic element), with the test id `presentation-view`; `presentation-region` is not used. The hook (D18) also gives `slideName`, which the announcement reads.
- **Strokes layer.** The highlighter strokes are drawn in the SVG layer of the presentation view, inside a group that follows the same transform as the camera group of the scene, under the cover (D8 put them in the camera group of the scene): the same picture, and the scene keeps no presentation state but its view override.
- **Input.** The view of the presentation covers the window and takes the pointer, so the board never receives a press, a double press, a wheel or a right press while it runs. The controller listens in the capture phase of the window to `keydown`, `keyup`, `pointerdown`, `pointermove`, `pointerup`, `wheel` (non-passive) and `contextmenu`, and prevents their default: the wheel with Control does not zoom the browser and a right press opens no browser menu (the tests read `defaultPrevented`). `dblclick`, `copy`, `cut` and `paste` (D6) are not listened to: the keys are consumed, so no shortcut raises a clipboard event, and the board is covered; their scenarios pass as guards.
- **Resize.** The board area covers the window during a presentation, so the controller refits on the `resize` event of the window instead of a `ResizeObserver` on the area.
- **Transition read.** The view the hook reports during a transition is computed at the time of the read, so that "350 ms later" is exact whatever the last animation frame was; the Playwright tests of the transition pause the clock (`page.clock.pauseAt`) after the page opens.
- **Board area.** `BoardPage` takes the palette column off the board area (`left: 0`) while it presents, rather than CSS with `!important`, which Biome refuses.
- **Focus.** The end of the presentation shows the interface with `flushSync` before it gives the focus back, so that a focused element that was hidden can take it again.
- **Menu option.** `MenuOptions.present` is optional, so that the existing template tests build the menu unchanged.
- **Where the tests live.** The page keys are tested in `e2e/pages-ui.spec.ts` (where Page Up and Page Down are), so `The keys belong to a presentation` is there. The full screen spy of the stub host (task 6.2) is test code: it came with the first Playwright tests that use it (group 7).
- **Stubs.** The stubs of the Red commits throw `not implemented` (strict TDD protocol of the batch), not the values tasks.md describes.
- **Desktop full screen.** This machine's session is locked (`CGSSessionScreenIsLocked`), where macOS never enters full screen: `Desktop: the window goes full screen and back` spies on the `setFullScreen` calls of the real window (`[true]`, then `[true, false]`) and checks the state of the window where the system shows it (it is annotated when the system does not). `macOS: the system names the development launch TimeToUnfix` (`product-name.spec.ts`) fails the same way with the shell of the merge base (`lsappinfo` answers no name in a locked session): a machine failure, not this change.
- **Machine failures.** The full `npm run test:e2e` (chromium): 4005 passed, 1 failed, `text-style.spec.ts` › A font that fails to load leaves the board usable, which fails the same way with the sources of `origin/main`: this machine has Caveat installed in `~/Library/Fonts`, so `document.fonts.check('16px "Caveat"')` is true whatever the page loads.
- **Final checks.** `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` (934 tests), `openspec validate presentation-mode --strict`: green. `npm run test:desktop`: 235 passed, 6 skipped, 1 failed (the product-name machine failure above). The TDD history check: see the final report.
- **Open points for the owner.** The laser drawn with no toggle (D9) and the shortcut Cmd/Ctrl+Enter (D2).


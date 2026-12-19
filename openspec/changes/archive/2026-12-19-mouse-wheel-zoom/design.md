# Design

## Context

`BoardGateway.forwardWheel` (`src/app/board/gateway.ts`) takes every wheel event of the board and of the text overlay, prevents its default, multiplies a line-mode delta by 16, and sends one recorded `wheel` input. The core (`crates/board-core/src/editor.rs`, `Editor::wheel`) pans by `dx / zoom`, `dy / zoom`, or, when `mods.ctrl` is set, zooms about the pointer by `exp(clamp(-dy, ±100) * 0.005)`, within 5 %–800 %. A pinch reaches the page as a Ctrl wheel event. Touch pans and pinches already move the camera through recorded `setCamera` inputs (`placeCamera`), which never touch the document or the history. The presentation (`src/app/presentation/mode.ts`) consumes `wheel`, pointer and key events in the capture phase on `window`, for the presenter and for a follower. The laser (`src/app/laser/LaserPointer.ts`) also listens on `window` in the capture phase for pointer, click and key events. `mouseDown` ignores every button but the primary one, so a middle press reaches no core input today, but the browser still autoscrolls (Windows, Linux) or pastes (Linux) on it. The zoom cluster is `src/app/ZoomControls.tsx`; its parent `BoardPage.tsx` holds the page state and already reads the browser storage through `browserStorage()`.

An earlier design of this change (local branch `backup/mouse-wheel-zoom-2026-12-18`) guessed the device from wheel bursts; the owner dropped it for an explicit choice (issue #363). Nothing of the guess is kept.

## Goals / Non-Goals

**Goals:**

- A Trackpad / Mouse choice in the zoom cluster, stored per local profile, that decides the wheel rule with no device inference.
- A temporary Hand (Space) and a middle-button pan that work on every page where the wheel works, and never reach the document.
- No change to the core, to the input format, to the file format, or to the replay of recorded sessions.

**Non-Goals:**

- The permanent Hand tool (issue #364).
- Any change to touch or pen gestures, to the presentation's own keys, or to Ctrl+wheel and pinch in Trackpad mode.
- Syncing the preference between windows that are already open (a window reads it when the board page mounts).

## Decisions

### D1. The wheel rule is a pure function of the mode and the event

A new page module `src/app/board/navigation.ts` (types only, Vitest) holds `type NavigationMode = 'trackpad' | 'mouse'` and `wheelInput(mode, event)`, which returns the `wheel` input to send, or `null`:

- Trackpad: the input built today, unchanged (both axes, the recorded modifiers, line deltas × 16).
- Mouse: when the vertical delta (× 16 in line mode) is not zero, the same input with `dx: 0` and `mods.ctrl: true`, the other modifiers kept as recorded; when it is zero, `null` (horizontal-only input does nothing).

`forwardWheel` keeps calling `preventDefault` first, then sends what `wheelInput` returns. Setting `ctrl` reuses the core's existing pointer-anchored zoom, its ±100 clamp, its speed and its bounds: "the existing Ctrl+wheel zoom response" of the brief, with no Rust change. A Mouse zoom is recorded as a Ctrl wheel input, so it replays as a zoom whatever the profile of the replaying page, and every historical wheel input replays as it did (no field added, no field read from the profile at replay). Alternative rejected: a new optional `zoomSteps` field on the `wheel` input (the earlier design), which touched the core, the generated types and the parity contract for no user-visible gain.

A browser that turns Shift+wheel into a horizontal delta (Chromium on Windows and Linux) therefore does nothing with Shift in Mouse mode, by the rule "horizontal-only input has no camera effect". The brief makes the mode, not the event, decide, so this is accepted and recorded as a risk.

### D2. The preference lives in the renderer's local storage

`src/app/board/navigation.ts` also holds `readNavigation(storage)` and `writeNavigation(storage, mode)` on the key `ttufx.navigation` (values `trackpad`, `mouse`); a missing, unreadable or unknown value, or a `null` storage, gives `trackpad`, and a throwing write is ignored. `BoardPage.tsx` reads it once at mount through the existing `browserStorage()`, keeps the mode in React state (so it still holds for the page when storage is blocked), writes it on change and hands it to the gateway (`gateway.setNavigation(mode)`), which only stores it for `forwardWheel`. Nothing reaches the core, the document, the patch stream or the server: the choice is not an input, so it is neither recorded nor replayed, and replay uses the inputs as recorded.

Electron gives every window of the app the same `app://` origin and profile, so a new or reopened window reads the same value; the web build keeps one value per origin. **HostAdapter:** no shell-dependent part; the renderer's storage is shared by both builds, and nothing goes through the HostAdapter, the preload or IPC.

### D3. The navigation buttons are two toggles of a named group at the start of the cluster

`ZoomControls` gains `navigation` and `onNavigation` props and renders, before the zoom fieldset, a `fieldset` named by `zoom.navigation` holding two `IconButton`s (`navigation-trackpad`, `navigation-mouse`) with `pressed`, then a `zoom-separator` like the laser one. The group keeps `data-text-ui`, so a press leaves an open text open, as the zoom buttons do. Each button's label is its constant name; its tooltip is its name when pressed and the "Switch to …" text otherwise (the `IconButton` tooltip text is passed explicitly). The inactive button gets a muted class (lower opacity of the pictogram and no pressed background), never `disabled` or `aria-disabled`; the muted style uses the cluster's own colours, which a server theme does not restyle on the board (`server-theme` themes the online screens, not the board), so it stays legible and pressable there. A click on the pressed button calls `onNavigation` with the same mode, which changes nothing. Pictograms: Lucide `touchpad` and `mouse` (ISC, Lucide 1.55.0 like the others) as `assets/pictos/ui-navigation-trackpad.svg` and `ui-navigation-mouse.svg`, with their rows in `assets/pictos/README.md` and their names in the `UiIcon` set.

### D4. The temporary Hand and the middle pan are a page state machine in the gateway

A pure module `src/app/board/hand.ts` (Vitest) models the Hand: states `off`, `armed` (Space held, no button), `panning` (button held, with `spaceHeld` and the button that started it), and events `spaceDown(repeat, eligible, gestureRunning)`, `spaceUp`, `press(button, overControl)`, `move`, `release`, `cancel`, `blur`. It answers whether a press is taken by the Hand, which cursor to show (`grab`, `grabbing` or none), and when the pan ends. Rules from the brief:

- `spaceDown` arms only when the key is not a repeat, the focus is eligible, and no board gesture runs (`this.pressed` false and no touch gesture); a Space pressed during a gesture is ignored until it is released and pressed again.
- Eligibility reuses `pageKeyOwner` (`keyboard-events.ts`): not in an editable element, a text field, the page list, a menu or a dialog; plus not on a focused `button`/`[role=menuitemradio]` (as the Enter/Space rule of the keydown handler already does), not while a shape is open, not while a modal dialog is open, not during a presentation. An eligible Space is `preventDefault`ed so the page never scrolls, and it is not sent to the core.
- A primary press (mouse or pen) while `armed`, and a middle press (button 1) over the board in any state but a running board gesture, start `panning`; the gateway captures the pointer and, on each move, calls the existing `placeCamera` with the camera shifted by the screen movement divided by the zoom, so the document point under the pointer stays under it at every zoom. The pan sends `setCamera` inputs only, like a finger pan: recorded, replayable, no document patch, no history entry.
- `spaceUp` while `panning` keeps the pan until `release`, then goes `off`; `spaceUp` while `armed` goes `off` at once. `release` with Space still held goes back to `armed`. `blur` (window `blur`, `visibilitychange`) and `pointercancel` end the pan where it is and go `off`.

The Hand listener runs in the capture phase on the board root for `pointerdown`, before the gateway's own `mouseDown`; when the Hand takes a press it stops it there, so no `pointerDown`, `click`, `dblclick`, `contextmenu`, link opening or `outside` edit ending reaches the board (a middle press does not end an open text). Presses on page controls are outside the board root, so they keep working. The cursor is a class on the board root (`hand-open` → `cursor: grab`, `hand-closed` → `cursor: grabbing`) that wins over the shape hover cursors while set and is removed when the Hand goes `off`, which restores the previous cursor. The armed tool is never touched, because no core input is sent; it is therefore "restored" by construction.

For the middle button the gateway also cancels `mousedown` (autoscroll) and `auxclick` (Linux primary-selection paste) with button 1 when the press started over the board root, and leaves them alone over controls.

**Laser:** `LaserPointer` asks the gateway (`handActive()`) before handling a press; while the Hand is armed or panning, or for a middle press, it lets the press pass to the Hand and draws no ring, and the mode stays on. Its capture `keydown` lets Space through to the gateway's Hand logic (it currently ignores every key but Escape for the board, which Space does not change).

**Presentation:** the presentation already consumes keys, pointer and wheel events in the window capture phase before they reach the board root, for presenter and follower, so the Hand never arms and a middle press never pans; the tests pin this. Space keeps its role of next slide.

**Touch:** `touchInput` is unchanged; a touch press never reaches the Hand (it is routed before the mouse path), so finger gestures stay those of `touch-input` in both modes.

**Readers, phones, led participants:** wheel, Hand and middle pan only send camera inputs, which a read-only board already accepts (the phone's finger pan does the same), so they work for readers and view-only phones. A led participant's camera is its own (facilitation shares the page, not the camera).

### D5. Help rows and dictionaries

The Camera group of `src/app/help/shortcuts.ts` gets six rows: `pan` (`wheel`), `zoom` (`control`+`wheel`), `zoom-mouse` (`wheel`), `navigation` (`click`), `hand-pan` (`space`+`drag`) and `middle-pan` (a new gesture token `middledrag` written "Middle drag"). The existing `pan` and `zoom` ids are kept and their labels updated. `shortcuts.test.ts` adds `middledrag` to its gesture set. New keys in `src/i18n/en.ts` and `fr.ts`: `zoom.navigation`, `zoom.navigation.trackpad`, `zoom.navigation.mouse`, `zoom.navigation.toTrackpad`, `zoom.navigation.toMouse`, `help.shortcut.zoomMouse`, `help.shortcut.navigation`, `help.shortcut.handPan`, `help.shortcut.middlePan`, with the wording of the `i18n` delta.

### D6. Tests and fixtures

- Vitest first for the pure modules: `navigation.test.ts` (wheel rule per mode, line deltas, horizontal-only, storage fallbacks) and `hand.test.ts` (every transition above).
- Playwright `e2e/navigation.spec.ts` for the browser scenarios of `board-interaction` and `zoom-controls`, with real `page.mouse.wheel`, `page.keyboard.down('Space')` and `page.mouse.down({ button: 'middle' })`; the cursor is read from the computed style of the board root; "no patch" uses the hook's `patches()`; replay uses `eventLog()` and `replay()` in a page whose storage holds the other mode. Online scenarios (reader, led participant, followed slide, private preference, theme, no patch) go in `e2e/navigation-online.spec.ts` (the e2e config starts the server with `e2e/live-sync/start-server.sh`); the desktop window scenario in `e2e-desktop/navigation.spec.ts`.
- Existing tests that use wheel panning need no change, since Trackpad is the default and each Playwright context starts with empty storage. One existing test changes with its modified scenario: `The laser toggle sits at the end of the cluster` asserted the exact list of the cluster's buttons; it now asserts the last four and nothing after the toggle (tasks 2.1). The parity fixtures are not re-recorded; they are replayed unchanged.
- Native middle-click checks on the available desktop platforms are a manual task, recorded in the pull request.
- Screens: four online screens in `e2e/screens/screens.ts`. A screenshot does not show the system cursor, so the `navigation-hand` capture draws the computed cursor of the board (the open hand) as an overlay image at the pointer position, in the capture only.

## Risks / Trade-offs

- [Shift+wheel in Mouse mode does nothing on browsers that report it as horizontal] → accepted by the brief's rule; the mode is one click away.
- [A mouse with a high-resolution wheel, or a trackpad used in Mouse mode, zooms in many small steps] → the existing Ctrl+wheel response already handles small deltas proportionally; the user picks the mode that suits the device.
- [Space captured on the board could swallow a key a future feature wants] → it is taken only when the board owns the focus, and only Space; every control, field, dialog and the presentation keep it.
- [A missed `keyup` (focus moved to another window) could leave the Hand on] → `blur`, `visibilitychange` and `pointercancel` turn it off; the state machine tests cover them.
- [Capture-phase ordering between the Hand, the laser and the presentation] → the presentation stays first (registered on `window`), the laser asks the Hand, and the e2e scenarios of each pin the result.

## Migration Plan

None: a profile without a stored value gets Trackpad, which is today's behavior; files, sessions, fixtures and servers are unchanged. When the specs are synced, the Purpose of `zoom-controls` should mention the navigation buttons and the Mouse-mode wheel zoom. The pull request flags the batch interpretations: Space during a gesture is ignored until pressed again (D4), Shift+wheel on horizontal-reporting browsers (D1), the help row of the navigation choice shows "Click" (D5), and the Hand screenshot draws the cursor (D6).

## Review decisions (batch)

Recorded by the review of the proposal, against the TDD protocol of the batch (`.agents/skills/opencode-batch/scripts/tdd-protocol.md`):

- No test of new behavior is committed as a passing "guard". `tasks.md` groups each scenario with a Red task that runs before the implementation it needs (for example the keyboard and "keeps the camera" scenarios of the navigation buttons are written while the buttons do not exist; the Mouse-mode number, open text, tablet and replay-in-Trackpad scenarios are written while the wheel still pans), and each Green task names what it must leave out so that the next Red task fails for the right reason (no storage before 4.4, no wheel routing before 3.4, no focus-loss listeners before 5.8, no `auxclick` cancellation before 6.8).
- `Red: n/a` is kept only for regression tests of behavior that holds today and that the brief explicitly requires kept (Trackpad panning on both axes, replay of historical wheel inputs, touch pan, Space in texts and controls, Space during a gesture, the presentation consuming input, the mode outside the document and the participants, middle presses ignored by the board and the controls), each written before the Green task it protects.
- Stubs of the pure modules throw `not implemented` with a `Stub:` line, as the protocol allows; they no longer return a plausible value.
- Three scenarios were tightened so that they fail before their implementation: "Pressing Mouse switches the mode" no longer checks the wheel (that is "Mouse mode zooms around the pointer" in `board-interaction`), "Navigating keeps the redo stack" also checks the camera, and "Navigating sends no patch" also checks that Bob's camera moved.


## Apply decisions (batch)

Recorded during the apply step, where the brief and the design left a choice:

- **A mouse-focused button gives Space to the board.** A click on a palette tile leaves the focus on that tile, and "Releasing Space restores the armed tool" arms the Crew tile with a click before holding Space. The gateway records, on `focusin`, the control that took the focus without `:focus-visible` (a pointer press); Space with the focus on that control arms the Hand and the control is blurred, while a control reached with the keyboard keeps Space (it presses it). `:focus-visible` is read at `focusin` because a later key press makes any focused control `:focus-visible` in Chromium.
- **The cluster's footprint grows to 256 pixels** (`CLUSTER_WIDTH` of `src/app/zoom.ts`, the laser hint's `max-width`), so that the floating toolbars and the hint keep clear of the whole cluster with the navigation buttons in it.
- **The navigation tooltips show above the cluster** (a new `above` placement of `useTooltip`): below it they were cut by the window. The tooltips of the zoom and laser buttons keep their placement (unchanged by this change).
- **The presentation scenarios** (`The Mouse mode wheel does nothing during a presentation`, `Space and a middle drag pan nothing during a presentation`) are in `e2e/board-interaction.spec.ts`, beside the other scenarios of their requirement, not in `e2e/presentation-mode.spec.ts`.
- **A finger gesture is not counted as a running gesture for Space** (only a mouse or pen press is): a tablet with a keyboard is not covered by a scenario, and the touch tracker exposes no state for it.
- **No refactor of the Hand wiring** (task 5.9): it stays a few listeners of the gateway around the pure state machine of `hand.ts`.

## CI fix decisions (batch)

- **The Linux primary-selection paste is dropped at the paste event, not at `mousedown`.** On the Ubuntu runner three scenarios failed (`A middle click on a shape changes nothing`, `Navigating keeps the redo stack`, `Navigating sends no patch`): Chromium on Linux pastes the primary selection on a middle release, and the board turned it into a text shape (a patch, an undo step that cleared the redo stack, a new selection). Cancelling `mousedown` and `auxclick` (D4) cannot stop it: the Hand cancels the `pointerdown`, which suppresses the compatibility `mousedown`, and the paste is not the default action of `auxclick`. The headless clipboard lives as long as the browser, so the failure appeared only when an earlier test of the same worker had left a selection ("Page 1"), which is why it passed on the Mac and alone. The gateway now notes a middle press over the board and, in the capture phase on `window`, cancels and stops any `paste` until the task of its release is over (`setTimeout(0)` after the `pointerup`); any other press clears the note. The open text is covered too (its editor would otherwise take the paste first). The tests were right (they assert the brief) and are unchanged.
- **`The strikethrough button strikes the description` is left as it is: no code change.** The CI failure (shard 1/4, `aria-pressed` "false") reproduces only under load in the Linux container, about 1 in 100 runs of the test, never alone. A trace of a failure shows the keys reach the description editor and are not prevented, but the caret stays at the end of the text: Home moves the DOM caret before ProseMirror's 20 ms focus timer (`handlers.focus` of `prosemirror-view`) runs, and that overdue timer puts the old selection back. The same race made `The toolbar of the dialog formats the description` fail once. No code of this change takes part in a click or a key of the Properties dialog (the Hand listens on the board element; its `focusin`, `pointerup` and `paste` listeners on `window` only record a flag), and none of the variants tried could tie the race to it. Counts (Linux container): branch 3 toolbar failures in 13 runs of the file plus 2 in 240 runs of the scenario; `main` (c8a2b28e) 0 in 13 and 0 in 240, its only failures `page.goto` timeouts of the dev server. The coordinator decides whether to rerun the shard or to make the scenario wait for the focus timer in a separate test commit.

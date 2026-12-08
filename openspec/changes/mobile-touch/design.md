# Design

## Context

See proposal.md. State of the page before this change:

- `BoardGateway.attach()` (`src/app/board/gateway.ts`) listens to `pointerdown`, `pointermove`, `pointerup` and `pointercancel` on the board's `<svg>` and forwards the primary button to the core as `pointerDown` / `pointerMove` / `pointerUp`, whatever the `pointerType`. A finger is thus a mouse: on the background it draws a rectangle, a second finger sends a second `pointerDown` into a gesture already open. The `<svg>` already has `touch-action: none`, so the browser neither scrolls nor zooms the page over it. `index.html` has `width=device-width, initial-scale=1.0`.
- The camera moves through recorded inputs that are never undo steps (decision 0020): `wheel`, `zoomTo` (5 % to 800 %), `setCamera` (centre, zoom, viewport). The core recognises a double click from the times and places of two presses (`editor.rs`), and opens the selected shape on `EditSelection` (what Enter and the Name buttons send).
- Undo and Redo exist only as keys (`keyDown` z with the accelerator); the toolbar has no Undo button. `Board::history()` gives the counts.
- Read-only: `gateway.setReadOnly(on)` is called by `src/app/collab/client.ts` on a lost connection, on a reader's welcome, and with `false` when a non-reader joins again.
- Presence: `BoardPage.tsx` sends the local pointer from `onPointerMove` of the `<svg>` (`sendPointer`); the presentation (`src/app/presentation/mode.ts`) and the laser capture pointer events on `window` before the board sees them.
- `BehaviorMenu.tsx` already tells a touch tap from a hover with `pointerType`. There is no other touch code.
- The WebKit smoke suite of `cross-browser-smoke` does not exist yet in the repository: that change runs after this one in the batch.

This change has no unFIX semantics (the Post-it is the free shape of `post-it`, the gestures are generic), so the `unfix-model` skill is not needed and no `unfix/` path is cited.

## Goals / Non-Goals

**Goals:** phones join, see, pan, zoom and follow; tablets also move shapes, create Post-its and edit text with a finger; the mouse, pen, keyboard and wheel behave exactly as before everywhere; every touch gesture that changes the document is one undoable step.

**Non-Goals:** resizing, rotating, connectors and the rich text toolbar by touch (owner); a long press context menu; a touch lasso or rectangle; touch in the presentation (its own capture handlers keep their rules: a follower's presentation ignores the board); a separate mobile layout of dialogs (Share, Export, documents page); handles sized for fingers. A finger on a resize or rotation handle on a tablet acts as the core decides for a press there; it is neither promised nor tested.

## Decisions

### D1. The device class: pointer and short side, computed in a pure function

`src/app/touch/device.ts` exports `deviceClass({ shell, coarse, shortSide }): 'phone' | 'tablet' | 'desktop'`: `shell` is true in the desktop shell (`main.tsx` already tells it from `window.ttufx` and passes it down), and then the class is always `desktop`, so the local desktop app never changes, not even on a touch-only Windows tablet whose primary pointer is coarse; `coarse` is `matchMedia('(pointer: coarse)').matches` (the primary pointer), `shortSide` is `Math.min(innerWidth, innerHeight)`; phone under 600, tablet from 600. The page computes it at load and on `resize` (an orientation change resizes). Alternatives: the user agent (brittle, iPadOS reports a Mac), `maxTouchPoints` (true on touch laptops, which must stay desktops), a user setting (one more control, nobody asked). With `pointer: coarse`, a Windows laptop with a touch screen and a mouse stays a desktop.

Emulation probe (Playwright 1.64, Chromium, run on 2026-12-08 during the review of this proposal, throwaway script): with `devices['iPhone 13']`, `devices['iPad (gen 7)']` (both without `defaultBrowserType`) or a bare `hasTouch: true` context, `matchMedia('(pointer: coarse)')` is true, `(any-pointer: fine)` false, `(hover: none)` true and `navigator.maxTouchPoints` is 1; a `Desktop Chrome` context reports a fine pointer and 0 touch points. With the `width=device-width` viewport tag of `index.html`, `isMobile` gives the descriptor's CSS size (390 by 664, 810 by 1080; without the tag the layout viewport is 980 wide); `page.setViewportSize` resizes and fires `resize` (orientation change). So the detection needs neither `maxTouchPoints` (1 under emulation, 5 or more on real devices: no threshold on it would be honest) nor a test hook: the tests drive the real `matchMedia` and the real window size. `page.touchscreen.tap` dispatches `pointerdown`/`pointerup` with `pointerType` `touch` and `isPrimary`, then `touchstart`/`touchend` and `click`; two quick taps add a `dblclick`. CDP `Input.dispatchTouchEvent` with two touch points gives two touch pointers (distinct `pointerId`, the second not primary) and a `pointermove` per finger per move. `page.mouse` in a touch context still dispatches `pointerType` `mouse` (the scenarios of `board-interaction`).

### D2. Touch gestures are classified per pointer, the class decides only rights and layout

Every pointer whose `pointerType` is `touch` goes to a touch tracker, whatever the class (a desktop with a touch screen pans and pinches with fingers too). Mouse and pen pointers keep the existing path unchanged (the `board-interaction` delta states it). The class adds two things only: a phone forwards no touch press to the core at all (D5), and the layout (D7).

### D3. The tracker: a pure state machine in `src/app/touch/gestures.ts`

`TouchTracker` takes `down/move/up/cancel(id, x, y, t)` and returns actions: `forward` (the press goes to the core as today), `pan(dx, dy)`, `pinch(camera)`, `cancelPress`, `none`. States: idle; one finger forwarded (a press on a shape on a tablet); one finger panning (background, or any press on a phone); two fingers (pinch). Rules:

- First finger: on a phone, panning. On another class, the page asks the core `touches_background(x, y)` (D4): background → panning, else forwarded. A tap that never moved past 4 pixels on the background is forwarded as a click (press and release at once) so that it clears the selection as a click does; on a phone it does nothing.
- Second finger while one is down: if the first was forwarded, `cancelPress` first (D4); then pinch. Third and later fingers are ignored. When one of two fingers lifts, the gesture ends: the remaining finger does nothing until it lifts (no jump from pinch to pan).
- Pinch arithmetic (Vitest): at the second press, keep the camera, the distance `d0` and the midpoint `m0` with the document point `p0` under it; at each move, `zoom = clamp(zoom0 × d / d0, 0.05, 8)` and the camera that puts `p0` under the current midpoint. Sent as one recorded `setCamera` input per frame (centre, zoom, viewport size), the input the core already keeps out of the history.
- Pan: `setCamera` with the centre moved by the finger's displacement divided by the zoom.

The gateway owns the listeners as today and calls the tracker for `pointerType === 'touch'`; the tracker never imports from the core package (types only), so the layering rule "only the gateway imports values from `src/core-pkg`" holds without a change.

### D4. Core additions: `touches_background`, `CancelPress`, `Undo`, `Redo`

- `Editor::touches_background(p) -> bool`, exposed by `board-wasm` as `Board::touches_background(x, y)` (screen pixels): true when a press at that point would start a rectangle without a modifier, i.e. it hits no handle (resize, rotation, text box, connection) and no shape, held and locked shapes included (a locked shape is selected, not background). It reuses the hit order of `pointerDown`, so the two cannot disagree. A query, not an input: nothing to record. Alternative rejected: a `touch` flag on `PointerDown` that would make the core pan; it moves camera policy into the core and changes recorded inputs and the parity fixtures for no gain.
- `touches_background` returns false while a tool is armed (a press then creates, it starts no rectangle), so a tap after the Post-it button is forwarded and creates the Post-it.
- `Input::CancelPress { t }`: cancels the press in progress exactly as Escape cancels a gesture (drag restored, duplicate removed, rectangle and lasso dropped, the selection of before the press given back), and does nothing when no press is open (unlike Escape, which then disarms the tool or clears the selection). Recorded like any input.
- `Input::Undo { t }` and `Input::Redo { t }`: what the Undo and Redo buttons send, the same code path as Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z, so that the log never records a key that was not pressed (precedent: `EditSelection` and `DeleteSelection`, the inputs of the Name and Delete buttons). In an online document the history already holds only the page's own gestures (`RemoteShapes` and `RemotePatch` record no entry), so the buttons take back only the author's gestures.

Reuse, checked in the code at the review: no input or query of the kind exists yet. `Input` (`crates/board-core/src/input.rs`) has no Undo, Redo or cancel input, and the command language (`crates/board-core/src/commands/`) has no undo command; Cmd/Ctrl+Z is the `z` branch of `key_down`, and the desktop menu's Undo and Redo press the real keys (`electron/keys.ts`). The only cancel is the Escape branch of `key_down`; the hit test is the private `Editor::hit` and the handle tests that `pointer_down` runs in order. So the additions reuse instead of duplicate: the gesture branch of Escape in `key_down` moves into one private `cancel_gesture()` that both Escape and `CancelPress` call; the `z` branch calls one private `undo()` / `redo()` that `Undo` and `Redo` call too; `touches_background` runs the same tests as `pointer_down` (the tool check, the text box handles, the selection's handles, `hit`) without changing any state, factored so that `pointer_down` and the query share them. In `crates/board-wasm` only `touches_background` is new: the inputs go through the existing `handle()`, the counts through the existing `history()`, the camera through the existing `setCamera` input.

`crates/board-core/tests/layering.rs` is unchanged (no new crate, no new dependency). The parity fixtures are not regenerated: no existing input changes shape.

### D5. The phone is view only through a device flag the client cannot clear

`BoardGateway` gains `setDeviceViewOnly(on)`; `setReadOnly(on)` then sends `on || deviceViewOnly`, so the client's `setReadOnly(false)` after a reconnection keeps a phone read-only (the bug the scenario "A phone stays view only after a reconnection" guards). On top, a phone forwards no touch press to the core (D2), so a tap selects nothing, holds no lock for the others and opens nothing; mouse and keyboard input on a phone (a paired keyboard, a mouse) reach the core but change nothing since the board is read-only. The view-only rule applies offline too (simplest reading: a phone is a viewer; the brief gives it no editing).

The device flag is user experience only, not a security boundary. Anyone can defeat it (a desktop browser, the developer tools, a resized window), and that does not matter: the page of a guest then edits with the rights of a guest, which the server grants it anyway, and the server still checks every patch against the roles of the join (decisions 0107, 0112): a reader's patch is refused whatever the device says. `board-server` is untouched and knows nothing of device classes. The local mode is unaffected: the desktop shell is always a desktop (D1), and a desktop browser computes `desktop`, so every existing gesture and toolbar stays.

### D6. No presence pointer from a finger

`sendPointer` in `BoardPage.tsx` returns early when `pointerType === 'touch'`. The pointers of the others are still drawn on touch devices.

### D7. Layout per class

`BoardPage.tsx` reads the class (a small hook in `src/app/touch/useDeviceClass.ts`):

- **phone**: no main `Toolbar`, no `Palette`, no style or text bars, no `ZoomControls` (pinch replaces them); the top bar keeps the participants, the follow status, the account menu and the page control; `ViewOnlyNotice` (`src/app/touch/ViewOnlyNotice.tsx`) shows "View only on a phone". CSS for widths under 600 pixels keeps the top bar on one wrapping row, with `max-width: 100vw` and no element wider than the screen (the scenario checks `document.documentElement.scrollWidth <= innerWidth`).
- **tablet**: the main `Toolbar` stays (Share, Export and the file commands are taps), the `Palette`, the style and text bars (`TextToolbar`, `PostItToolbar`, `ShapeToolbar` and the others) are hidden, and `TouchToolbar` (`src/app/touch/TouchToolbar.tsx`) is shown at the bottom centre, buttons at least 44 by 44 CSS pixels, not shown to a reader.
- **desktop**: unchanged.

### D8. The touch toolbar

`role="toolbar"`, `aria-label` "Touch tools", four `IconButton`s with pictograms from `assets/pictos/` and visible labels: **Post-it** (`aria-pressed` while the tool is armed; calls `gateway.setTool('postIt')` or `setTool(null)`; the creation itself is the existing tool path, one undo step), **Edit text** (`gateway.editSelection()`; enabled when the selection is one shape whose kind carries a text), **Undo** and **Redo** (`gateway.undo()` / `redo()`, enabled from `history()` counts, read on each delta). Taps on the toolbar never reach the board (it is outside the `<svg>`). The buttons do not take the focus from an open text: the press is prevented on `pointerdown`, as the other toolbars do.

### D9. The on-screen keyboard

The browser shows its keyboard when an editable element gets the focus inside a user gesture. The core's delta of a double tap or of a creation is applied synchronously in the `pointerup` handler, and the text overlay focuses its editor in that same call stack, so the focus happens within the gesture (iOS Safari requires it). The tests check the focus and type with `page.keyboard`; the keyboard itself cannot be emulated (Risks).

### D10. Undo and redo of touch gestures

Every touch gesture that changes the document goes through an existing core gesture (drag, tool creation, text commit), so it is one undo step by construction. Each is covered by an e2e test that takes it back and replays it with the Undo and Redo buttons (the tablet has no keyboard). Camera gestures (pan, pinch) and the cancel are never undo steps; the scenarios check that Undo stays disabled after them. In an online document the Undo button takes back only the page's own gesture: the scenario "Undo on a tablet takes back only its own gesture" checks it with a gesture of the owner made just before (a guard: the history already ignores remote patches).

### D11. Tests and the WebKit smoke

`e2e/touch.spec.ts` on the `chromium` project, with contexts made from `devices['iPhone 13']` (phone, 390 by 664) and `devices['iPad (gen 7)']` (tablet, 810 by 1080) with `defaultBrowserType` dropped so they run in Chromium; the online scenarios use `joinBoard` with a context option for the device (a new optional `device` field) and the facilitation helpers of `e2e/facilitation.spec.ts`. `e2e/helpers/touch.ts`: `tap` and `doubleTap` through `page.touchscreen.tap`; `swipe` and `pinch` through the Chromium DevTools protocol (`Input.dispatchTouchEvent`, real touch and pointer events with several touch points), since Playwright has no multi-touch API. The tap-only scenarios (device class, phone join, touch toolbar) use no protocol call, so `cross-browser-smoke`, which comes after this change in the batch, can run them on WebKit with the iPhone and iPad descriptors; adding them to that suite is that change's task (the brief names its smoke; this change does not create the WebKit project). Playwright runs of this change use `TTUFX_PORT=5193 TTUFX_SERVER_PORT=7185 TTUFX_SERVED_PORT=7187`.

Vitest: `src/app/touch/device.test.ts` (the class), `src/app/touch/gestures.test.ts` (the tracker and the pinch and pan arithmetic), `src/i18n/i18n.test.ts`, `src/layering.test.ts`. Rust: `crates/board-core/src/editor_tests.rs` or a new `crates/board-core/tests/touch.rs` (the query, `CancelPress`, `Undo`, `Redo`).

### D12. Layering

New folder `src/app/touch/` (`device.ts`, `gestures.ts`, `useDeviceClass.ts`, `TouchToolbar.tsx`, `ViewOnlyNotice.tsx`). Allowed dependencies: types only from `src/core-pkg` (the existing rule "only the gateway imports values from the WASM package" already covers the folder), types only from `src/app/collab/` (the reader role comes from `BoardPage.tsx` as a prop), `src/i18n/`, `src/app/icons/` and `src/app/IconButton.tsx`; it makes no network call (`fetch`, `WebSocket`, `XMLHttpRequest`), and the toolbar reaches the core only through the methods of the `BoardGateway` it receives (`undo`, `redo`, `setTool`, `editSelection`, `history`). A new block of `src/layering.test.ts`, modelled on "The presence views of the page", enforces the network and collab rules. Allowed users: `src/app/board/gateway.ts` imports the tracker and its types, `src/app/BoardPage.tsx` the hook and the two views. `crates/board-core/tests/layering.rs` is unchanged (no new crate). The `HostAdapter` is not involved: touch is a page concern, and the Electron app is a desktop (fine pointer) so it keeps its behaviour.

### D13. Decision record

During apply, `docs/decisions/0125-mobile-touch.md` (next free number when apply starts) with D1 to D12 and the choices below, and its row in `docs/decisions/README.md`.

## Choices made without the owner (to confirm)

- The class thresholds: coarse primary pointer, 600 CSS pixels on the short side (D1); a touch laptop with a mouse stays a desktop; the desktop shell is always a desktop (added at review, so a touch-only Windows tablet running the app keeps it unchanged).
- A phone is view only offline too, a tap on a phone selects nothing (D5).
- The touch toolbar holds Post-it, Edit text, Undo and Redo, and nothing else (no Delete: Undo takes back a mistaken Post-it); the tablet keeps the main toolbar, loses the shape palette and the style bars (D7, D8).
- The phone hides the zoom controls; the tablet keeps them.
- Lifting one of two fingers ends the gesture instead of switching to a pan (D3).
- The WebKit iPhone and iPad runs are delivered by `cross-browser-smoke` (D11).

## Choices made during apply (part A, sections 1 to 8)

- The shells of section 1 are not separate commits: the TDD check needs every `test` commit to touch a test file and carry a `Red:` line, so each stub travels in the first test commit that needs it, with its `Stub:` line (the Rust inputs and query with the first `touch.rs` tests, `deviceClass` with `device.test.ts`, the tracker with `gestures.test.ts`). The views, the hook and the gateway methods that no test imports got no stub: they were written in the Green commit whose e2e test needed them. `Board::touches_background` of `board-wasm` came with 6.2, its first user.
- `Editor::touches_background(x, y)` takes the screen point as two numbers (as `to_screen` does), so the public surface needs no `Pt`. The hit tests are shared, not copied: each handle press (`text box`, `rotation`, `resize`, `connector end`, `connection`) is split into a finder without state changes (`*_handle_at`) that the press and the query both call.
- `CancelPress` on a press still under the drag threshold (no gesture for Escape to cancel) gives back the selection of before the press and ignores the rest of the press; it has its own core test. A second finger often lands before the first moved 4 pixels.
- The `Undo` and `Redo` inputs follow the key in every respect: they wait for the end of a gesture, belong to an open text (as Cmd/Ctrl+Z does), and run on a copy while another participant holds an element. Their core tests use a drag, since a placed Post-it opens for editing.
- The tracker takes its context as three functions (`deviceClass`, `touchesBackground`, `camera`) and returns one action per event; a background tap is the action `click`, which the gateway sends as a press and a release at the finger's point. The release of a forwarded finger is always forwarded, even after a pinch, so that the core leaves its canceled state.
- On a phone, the participants, the follow status and the account menu that the main toolbar carries are shown in a narrow top bar of their own (`phone-bar`) with the notice.
- The Undo and Redo pictograms are Lucide `undo-2` and `redo-2` (`assets/pictos/ui-undo.svg`, `ui-redo.svg`); the Post-it button shows the Post-it tile (`note`), Edit text the pencil (`ui-pencil`).
- "A swipe of a guest shows no pointer": the guest joins by its address (`joinBoard` with a `device` option) and has no name, so the test checks that the owner's page shows no pointer at all, while the finger is still down (a lifted finger also leaves the board, which already takes a pointer away).
- Playwright runs of this apply use `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183` (the ports the coordinator gave this run).

## Choices made during apply (part B, sections 9 to 16)

- The gateway learns the class through `setDeviceClass(cls)` and the view-only flag through `setDeviceViewOnly(on)`, both called by `BoardPage.tsx` when the gateway is created and whenever the class changes (a resize).
- The touch toolbar takes callbacks and flags as props (`canUndo`, `canRedo`, `postIt`, `canEditText` and their handlers) instead of the gateway itself; `BoardPage.tsx` wires them to `gateway.undo()`, `redo()`, `setTool()` and `editSelection()`. The `UiState` gains `history` (the counts, read with every delta) and `textSelected` (one selected shape whose kind carries a text, from the kind table's `text`).
- The reader role reaches the toolbar as a `reader` state of `BoardPage.tsx`, set from the client's role on every change.
- The French scenarios of the touch input (`i18n`, "is written in French") seed a document that records French: the window speaks the language of its document, English by default whatever the locale (spec `i18n`, "The interface speaks English unless the document records French"). "The language of the browser" of the delta spec is read as the language of the window.
- The phone scenarios of `touch-input` with an online board place the Post-it within the 390 pixels of the phone and have the owner clear her selection first (a selected shape is held for the others).
- "A phone follows the presentation" measures the slide once the glide from the first slide is over: during the transition the view is between the two slides.
- "A phone shows the pointers of the others" checks that the pointer labelled "Ada" exists on Bob's page; Ada's and Bob's cameras differ, so it is not asserted within the phone's screen.

## Risks / Trade-offs

- [The on-screen keyboard and real finger jitter cannot be emulated] → the focus is asserted, D9 keeps the focus in the gesture, and the WebKit smoke on the iPad descriptor checks the same flows; the owner checks on a real device before the workshop.
- [A double tap with a finger that moves more than 4 pixels between the taps is not a double click for the core] → Edit text in the touch toolbar opens the text without a double tap.
- [`pointer: coarse` emulation differs between Chromium and WebKit] → `deviceClass` is pure and unit-tested; if WebKit's emulation does not report a coarse pointer, `cross-browser-smoke` records it, and the class can fall back to `any-pointer: fine` being false.
- [The protocol touch helper is Chromium only] → swipes and pinches are tested on Chromium; WebKit runs taps only.
- [Hiding the style bars removes features from tablet owners] → they are out of scope by the owner's decision; the desktop keeps them.

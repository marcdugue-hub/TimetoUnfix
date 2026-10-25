# Design

## Context

See `proposal.md` for the motivation and the specs for the required behavior. The current state that shapes the approach:

- Open is a host round trip: `BoardGateway.open()` asks `host.openFile()`, the core checks the bytes (`Board.check_file`), then `host.openInNewWindow(file)` opens a window and the page of that window pulls its document through `initialFile()`. The window where Open was asked is never touched (`document-file`, "Opening a document in a new window"; decision 0016). The web build opens `this page#open` and hands the file over by `postMessage` (`src/host/handover.ts`); a `null` answer from `window.open` becomes the `windowBlocked` alert, whose link retries from a click.
- The desktop shell already opens a window with no document: `openWindow()` takes an optional document and path, and a window without one pulls nothing and lets the page show the starting board of `starter-board` (or an empty board under `?e2e=1`, decision 0021).
- The page decides its start: `BoardPage` seeds the starting document and frames the camera when `initialFile()` answers `null`; `?e2e=1` alone starts empty, and `?e2e=1&starter=1` opts into the production start.
- The palette is built from the shape definitions (`family` and layer order), so a tile that is not a kind cannot come from the table.
- The desktop menu is data (`electron/menu-template.ts`), its commands are keys of the page (`electron/keys.ts`), its words are repeated in `electron/labels.ts`, and a command's accelerator is shown but not registered so that the page's handler runs once (decision 0017).
- The test hook is `window.__e2e` (`src/app/e2e-hook.ts`), installed by `BoardPage` after the gateway is ready; `page.clock.install()` fakes `performance`, `requestAnimationFrame` and the timers, so an animation can be aged deterministically.

## Goals / Non-Goals

Goals:

- New is one more host round trip of the same shape as Open, with the same blocked-window fallback, and no new page-side document logic.
- The laser pointer is a self-contained page layer that cannot reach the core, the document, the file or the history.
- Every new behavior is testable through real gestures; timing is tested through the hook and the fake clock, never through pixels.

Non-Goals:

- No change to the Rust crates, the `.ttufx` format (version stays 1), the `Input` log, the parity fixtures or the camera rules.
- No unsaved-changes logic, no reuse of the current window, no "New" entry in the web build's page menu (there is none).
- No persistence of the laser mode, no keyboard shortcut to enter it, no configuration of its colors or timings.

## Decisions

### D1. New is a host window with no document

`HostAdapter` gains `newWindow(): Promise<'opened' | 'blocked'>`. The page calls it from the New button, from the shortcut and from the menu key; it never builds a document for the new window. The new window pulls no file (`initialFile()` answers `null`), so `BoardPage` runs its existing production start: starter document, framed camera, empty history. Alternatives considered:

- Give `openInNewWindow` an empty `.ttufx` file: rejected, because the new window would "remember" a file name and Save would write into a file the user never chose, and the page would have to produce the format.
- Reset the current window instead of opening one: rejected by the brief and by the spec (the window where the user asked must keep its state).
- Build the starting board in the new window from a query flag: unnecessary, the production start already is the starting board.

The gateway keeps the blocked retry as a small union, `{ document: HostFile } | { blank: true }`, so `openBlocked()` calls `openInNewWindow(file)` or `newWindow()` again. The snapshot gains the kind of blocked window (`'document' | 'blank' | null`) so the alert's link can be labelled for what it opens: the existing `error.windowBlocked` message still fits ("the new window was blocked"), and a new key `error.windowBlockedNewLink` ("Open the window" / "Ouvrir la fenêtre") replaces "Open the document" for a blank window. Open keeps its own label.

`newDocument()` in the gateway does nothing but `await host.newWindow()` and publish the alert; it touches no document state, no history and no file name. The web host opens a tab; the desktop host opens a window.

### D2. The web tab starts on the starting board, even under the test hook

`webHost().newWindow()` opens `${origin}${pathname}${search}&starter=1` (no `#open`, so the child does not wait for a hand-over). `starter` is read only when `?e2e=1` is present (`starterRequested`), so in production the flag is inert and the normal start applies; under the test hook it makes the new tab show the production start, which is exactly what the New command promises. Without it, a tab opened by a test would start empty and the scenario "New opens a window on the starting board" could not be observed through the UI.

This is a deliberate narrowing of `starter-board`'s sentence "when the test hook is on, a window without a document starts blank": a window _the test opens itself_ still starts blank (every existing spec depends on it); a window the user asks for with New is a production start and is tested as such. The alternative was to add `starter-board` as a modified capability for one sentence and to duplicate the New scenario there; the command owns the start, so the requirement lives in `document-file`. Recorded here as a choice.

The desktop New window follows the shell's existing rule: a real window without a document; under the test hook it starts blank, which the desktop smoke only uses to count windows. Its production start is verified by a desktop test launched without the hook.

### D3. The New shortcut and the key a browser reserves

`BoardGateway`'s `keydown` handler treats Cmd/Ctrl+N like Cmd/Ctrl+S and Cmd/Ctrl+O: `preventDefault()`, ignore Shift, Alt and key repeat, and call `newDocument()` once. Playwright's keyboard events reach the page in Chromium, so the scenario "New from the keyboard" is real and asserts that the key event was canceled, as the Open test does.

A real Chromium window may consume Cmd/Ctrl+N before the page sees it (a browser-level command that a page cannot cancel). There is no API to override that, so the design accepts it and the spec says it: in the web build the button is the command that always works; the desktop window has no browser chrome, its page receives the key, and the File > New menu entry sends that same key. Alternatives rejected: a `KeyboardEvent` listener on `keyup` (same reservation), a hidden iframe (cannot capture a browser command either), or dropping the shortcut in the web build (the brief asks for it, and it does work wherever the page gets the key, including the desktop app and the Playwright tests).

### D4. Desktop: one key, one command, one path

- `electron/keys.ts`: `'new'` joins `COMMANDS` and `keyFor('new', platform)` answers `{ keyCode: 'N', modifiers: ['meta'] }` on macOS and `['control']` elsewhere.
- `electron/menu-template.ts`: `command('new', l.new, o)` is the first entry of the File submenu, before Open, with `registerAccelerator: false` and a click that sends the key. The menu template test checks the placement, the accelerator and the click; the keys test checks both platforms.
- `electron/labels.ts`: `new: 'New'` and `new: 'Nouveau'`, with the same rule as the other entries; `labels.test.ts` adds the keys to its French and difference checks.
- `electron/ipc.ts` / `electron/preload.ts` / `electron/handlers.ts`: a new channel `ttufx:new-window` with no arguments. The preload exposes `newWindow()` on the frozen `window.ttufx` object, `ipc.test.ts` keeps pinning both channel lists, and the handler is wrapped by the same `isOwnPage` guard, calls `shellState.openWindow()` (no document, no path) and answers `'opened'`. The shell never blocks a window, so the answer is constant, but the type stays the one of `HostAdapter` (`opened` or `blocked`) so the page needs no branch per host.

The page never learns a path: a window with no file has no path, and nothing new crosses the bridge.

### D5. The New button, its icon and the palette group

- `Toolbar` gains `onNew` and, before the Open button, an `IconButton` with `data-testid="new-button"`, the accessible name and tooltip `toolbar.new`, and `UiIcon name="ui-new"`. `BoardPage` passes `onNew={() => void gateway.current?.newDocument()}`.
- `UI_ICON_KEYS` gains `ui-new` and `ui-laser`; `assets/pictos/README.md` gains their rows (Lucide 1.55.0, ISC): `file-plus` for New, `mouse-pointer-click` for the laser pointer. `icons.test.ts` already fails when a key has no file or no row.
- `Palette` gains two props, `laser` and `onLaser`, and, after the map over the families, one `fieldset.palette-group` with `data-testid="palette-group-laser"`, the label `palette.family.laser`, and one `IconButton` (`className="tile"`, `testId="laser-tile"`, `placement="right"`, `pressed={laser}`) drawing `UiIcon name="ui-laser"`. It comes from the page, not from `definitions`: `board-model` gains no row, no `ShapeDef`, no key. The palette's own `IconButton` has no `role="switch"`; `aria-pressed` is what the spec asks for. Existing tests that counted `[data-testid^="palette-"]` buttons as "tiles" are updated to count shape tiles by the prefix and to see 26 buttons in the panel; the spec now says "25 shape tiles" instead of "25 tiles" so the two readings cannot conflict.

Alternative considered: make the laser a `ShapeDef` with no geometry so the palette builds it automatically. Rejected: it would enter the table of definitions, the document's kinds and the core's rules for a behavior the page owns, and would break "A new unFIX shape is a new row" (it is not a shape).

### D6. The laser mode is BoardPage state; the drawing is one layer

`BoardPage` owns `const [laser, setLaser] = useState(false)` — session state, not the gateway, not the core. Turning it on calls `gateway.endEdit()` first (the public method Save uses; it commits the open text exactly as Escape does) and leaves the selection, the armed tool, the camera and the document alone. The tile's `onClick` toggles the state.

A new module `src/app/laser/`:

- `model.ts` (pure, no DOM): the timings and geometry as constants (`TRAIL_MS = 600`, `TRAIL_WIDTH_MAX = 8`, `TRAIL_WIDTH_MIN = 1`, `RING_MS = 700`, `RING_RADIUS_MIN = 8`, `RING_RADIUS_MAX = 64`, `RING_STROKE_MAX = 3`, `RING_STROKE_MIN = 0.5`, `RING_OPACITY_MAX = 0.9`, `DOT_RADIUS = 5`, `AURA_RADIUS = 28`, `AURA_OPACITY = 0.35`, `RED = '#e11d1d'`), `trailWidth(age)`, `trailAlpha(age)`, `ringProgress(age)`, `ringStroke(age)`, `ringOpacity(age)`, `canvasSize(rect, dpr)`, `prune<T extends { t: number }>(points, now, life)`. Vitest covers the interpolation, the pruning and the device-pixel arithmetic.
- `LaserPointer.ts`: the browser side. It creates the canvas context, keeps `points: { x, y, t }[]` and `rings: { x, y, t }[]`, runs one `requestAnimationFrame` loop, draws the dot, the aura and the trail, records presses, prunes by `performance.now()`, and exposes `read(): { trailPoints, rings }` computed with the same pruning. `stop()` cancels the frame, removes the listeners and clears the records and the canvas.
- `LaserLayer.tsx`: a component rendered by `BoardPage` only while the mode is on (`{laser && <LaserLayer … />}`). Its effect creates the `LaserPointer` on the board area and returns `stop`, so leaving the mode, unloading the page or closing the window leaves nothing running. The element tree is the `<canvas>` (absolutely positioned, `inset: 0`, `pointer-events: none`, `aria-hidden`, `z-index` below the 10 of the toolbars) and the hint pill.

The canvas lives inside `board-area`, above the board SVG and below the toolbars: the SVG, then the canvas, then the text/avatar/Base/composition toolbars and the zoom cluster. It is resized from the board area's `getBoundingClientRect()` with a `ResizeObserver`, and its backing store is `round(width * devicePixelRatio)` by `round(height * devicePixelRatio)`, with `setTransform(dpr, 0, 0, dpr, 0, 0)` so the drawing is in CSS pixels and sharp at any ratio. `canvasSize` is the pure part tested by Vitest; the DPI scenario reads the attributes of the canvas.

Alternative considered: draw the dot and the trail in the board SVG (one DOM node per point). Rejected: the SVG is the core's scene, redrawn from deltas; an animation at 60 fps there would fight the scene and add work inside the view that the layering keeps thin (`src/app/board/scene.ts`).

### D7. Input while the mode is on

`LaserPointer` listens on `window` in the **capture** phase, so it sees the event before the board and before any control:

- `pointerdown`: the event is "on the board" when `event.target` is the board SVG or inside it (`closest('svg[data-testid="board"]')`). On the board: `preventDefault()` and `stopPropagation()`, record a ring. Not on the board: if the target is the laser tile or inside it, do nothing (its `onClick` toggles the mode: this is what "a press on the laser tile just leaves the mode" means and it avoids a double toggle when React re-renders between `pointerdown` and `click`); otherwise call `onLeave()` and leave the event untouched, so the control's own handler still runs with the values it captured at render time.
- `pointermove`: on the board, record a point (with `performance.now()`) and `stopPropagation()`; elsewhere, hide the dot (the next frame sees no fresh point) and leave the event alone.
- `pointerup`, `click`, `dblclick`, `contextmenu` on the board: `preventDefault()` and `stopPropagation()` (no text opens on a double press, no browser menu).
- `keydown`: Escape calls `onLeave()` with `preventDefault()`/`stopPropagation()`; every other key except Tab is canceled and stopped, so Delete, undo, redo, select all, copy, paste, duplicate and group never reach the gateway. Tab is left alone so the controls stay reachable with the keyboard; a key press is not a "press" in the spec's sense, so it does not leave the mode.
- `copy`, `cut`, `paste`: canceled while the mode is on, so the clipboard and the document are untouched.
- `wheel` is not intercepted: the gateway's own wheel listener pans, and Ctrl with the wheel zooms (`board-interaction`, "Camera"). The zoom controls are ordinary buttons: a press on them leaves the mode in the capture phase and the click still zooms.

The dot is drawn only while the pointer is over the board. `pointermove` decides with `document.elementFromPoint`, or with the event target when it is the SVG; a point over a control removes the dot without adding a trail point. Because `cursor: none` is set on the board SVG only, every control keeps its own cursor with no extra work.

The mode is deliberately **not** a gateway state: the gateway forwards raw input to the core and decides nothing, and the mode blocks input before it. Keeping it in the page also keeps `Input`, the replay log and the parity fixtures unchanged.

### D8. Reading the mode, without pixels

`window.__e2e` gains `laser(): { on: boolean; trailPoints: number; rings: number }`. `exposeE2E` takes a second argument, a getter supplied by `BoardPage`: `on` comes from the React state of the page (kept in a ref so the hook reads the current value), `trailPoints` and `rings` come from `LaserPointer.read()`, which prunes by `performance.now()` before counting. The hook exists only with `?e2e=1` (never in a release, `desktop-shell`), and it is read-only.

The laser spec installs Playwright's fake clock before navigation (`page.clock.install()`), so `performance.now()`, `requestAnimationFrame` and the timers all advance under `fastForward`/`runFor`: the trail expiry, the ring expiry and the "rests for 600 ms" scenario are deterministic numbers, not races. Other specs keep the real clock. The other assertions are geometry (`getComputedStyle(board).cursor`, `getBoundingClientRect`, canvas attributes), state (`aria-pressed`, `__e2e` document/history/selection) and text (`role="status"`), as the brief requires.

### D9. The hint and its style

The hint is a `<p role="status">` rendered with the layer, at the bottom left of the board area: `position: absolute; left: 12px; bottom: 12px`, a dark rounded pill (dark grey background, white text, 13 px, `border-radius: 999px`, a small shadow) of the same family as the zoom cluster and the tooltips. Its `max-width` is `calc(100% - 12px - 12px - 12px - 164px)`, which leaves the 12 px gaps and the 130 px zoom cluster plus a gap, so it wraps instead of reaching the cluster; the zoom cluster is at the bottom right (`zoom-controls`). The 500 by 360 scenario asserts the two rectangles do not intersect.

The text is `laser.hint` in `src/i18n/en.ts` and `fr.ts`; the palette tile names are `toolbar.laser` and `palette.family.laser`. No new text is written in the JSX.

### D10. Interface strings and icons

| Key | English | French |
|---|---|---|
| `toolbar.new` | New | Nouveau |
| `toolbar.laser` | Laser pointer | Pointeur laser |
| `palette.family.laser` | Presentation | Présentation |
| `laser.hint` | Press Esc to exit the laser pointer | Appuyez sur Échap pour quitter le pointeur laser |
| `error.windowBlockedNewLink` | Open the window | Ouvrir la fenêtre |

`assets/pictos/ui-new.svg` is Lucide `file-plus`, `assets/pictos/ui-laser.svg` is Lucide `mouse-pointer-click`, both 1.55.0, ISC, with their rows in `assets/pictos/README.md` and the existing license file.

### D11. Tests and where they live

- `e2e/new-document.spec.ts`: the `document-file` New scenarios; the helper `newWindow(page)` waits for the popup, reads the new page's `__e2e` document and history, and a blocked-window helper stubs `window.open` as the Open test does.
- `e2e/icon-toolbar.spec.ts` and `e2e/shape-definitions.spec.ts`: the New placement/name, the palette count and order (25 shape tiles, the laser group last), the tile name and pressed state.
- `e2e/laser-pointer.spec.ts`: all `laser-pointer` scenarios with `page.clock.install()`; local helpers read `__e2e.laser()`, the board area, the hint and the zoom cluster.
- `e2e-desktop/new-window.spec.ts`: File > New via `electronApp.evaluate` (the menu item's click) or `app.evaluate` pressing the key, the accelerator read from the template (Vitest already covers the data), and a `launch({ hook: false })` run that counts the single Base in the new window.
- Vitest: `electron/menu-template.test.ts`, `electron/keys.test.ts`, `electron/labels.test.ts`, `electron/ipc.test.ts`, `src/app/laser/model.test.ts`, `src/app/icons/icons.test.ts`, `src/i18n/i18n.test.ts` (dictionary parity).
- No parity fixture is regenerated: the change adds no `Input` and no core behavior.

### D12. Choices made where the brief was silent

1. **New under the test hook** — the web New tab carries `starter=1` so it shows the starting board; `starter-board`'s blank start stays for windows a test opens itself (D2).
2. **The hint sits at the bottom left of the board area**, not of the page: the palette owns the bottom-left corner of the window, and the zoom cluster's "bottom right of the board area" is the symmetric placement; "check it at the minimum window size" becomes the 500 by 360 scenario (D9).
3. **A separate label for the blocked-window link of New**, because the link opens a blank window, not a document (D1, D10).
4. **The laser group is named "Presentation" / "Présentation"** (the brief names the tile, not the group; a `fieldset` needs a name).
5. **The laser pictogram is Lucide `mouse-pointer-click`**, the closest open-license glyph to a presentation pointer; the README row records it (D10).
6. **Tab is not swallowed** in the mode; it is a focus move, not an editing key, and the controls stay reachable. Every other key is swallowed.
7. **Two presses are one click**: the board is inert, so a double press neither opens a text nor selects; the laser tile is exempt from the "a press on a control leaves" rule so that its own toggle is the single source of truth (D7).
8. **The mode is not remembered** across a reload or another window; the existing page state is the whole storage (spec, "A reload starts with the mode off").
9. **`newWindow` names the host method**, matching `openInNewWindow`; the IPC channel and the preload function keep the same name.
10. **The address of the New tab** joins `starter=1` with `&` when the page already has a search and with `?` when it has none (a production page has no `?e2e=1`), so the address is always valid.
11. **Behavior markers, not test ids**: the board SVG carries `data-board` and the laser tile `data-laser-tile`. The inert board and the exempt tile are decided from these page-owned attributes; `data-testid` stays a test concern.
12. **The fake clock is installed, not paused**: `page.clock.install()` runs before navigation so `performance.now` and `requestAnimationFrame` are fake, and the trail and the rings are aged with `fastForward(600)` and `fastForward(700)`. Time keeps flowing between the gestures and the read, which keeps the driver's actionability checks working; a read follows its gesture by milliseconds, far inside the 600 and 700 ms lives.
13. **The ring geometry takes its progress** (`ringRadius`, `ringStroke`, `ringOpacity` of 0 to 1) and `ringProgress(age)` turns an age into it, while `trailWidth` and `trailAlpha` take an age. A point of exactly 600 ms and a ring of exactly 700 ms are gone (`prune` keeps strictly younger points), as the two "rests" scenarios ask.
14. **The hint takes no pointer events**: it is not a control, so a press on it reaches the board underneath, like a press on the board.
15. **`exposeE2E` takes the laser getter as a required second argument**, supplied by `BoardPage`; there is no default that could hide a page that forgets it.

## Risks / Trade-offs

- **A browser reserves Cmd/Ctrl+N** → the button always works, the desktop app and the tests receive the key, and the spec states the limitation (D3).
- **The capture-phase listener could swallow a control press** → only events whose target is inside the board SVG are consumed; anything else is left untouched, and the laser tile is explicitly exempt (D7).
- **React re-render between `pointerdown` and `click` could double-toggle the mode** → the tile is the only control whose press is not handled by the capture listener; its `onClick` reads the rendered state once (D7).
- **An animation frame left running after leaving the mode** → the layer is unmounted with the mode, and its effect cleanup calls `stop()`, which cancels the frame and removes every listener; a unit test on `stop()` and the reload scenario cover it (D6, D8).
- **The backing store grows with the device pixel ratio** → the canvas covers the board area only and the drawing is a handful of strokes; the resize observes the area, so a hidden or tiny window allocates little (D6).
- **The palette count assertions and the spec's "25 tiles"** → the spec now says "25 shape tiles" and the tests count shape tiles by their `palette-*` ids, so the laser tile cannot be mistaken for a kind (D5).
- **New could regress Open** → both commands share `launch`/`windowBlocked`, the blocked union is exhaustive, and the Open tests stay in place; the new tests add the blank branch only.

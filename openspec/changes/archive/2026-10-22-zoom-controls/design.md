# Design

## Context

The camera is session state of the Rust `Editor` (`crates/board-core/src/editor.rs`): `Camera { x, y, zoom }` with `screen = (document - (x, y)) * zoom`, kept between 5 % and 800 %. The wheel already zooms about the pointer (`Editor::wheel`), Ctrl plus the wheel or a pinch being the same input; `Editor::set_camera` places the camera out of band for tests, and `Delta.camera` carries the camera back to the page (`crates/board-core/src/delta.rs`). Parity fixtures record real sessions and compare the final camera as well as the document (`crates/board-core/tests/replay.rs`), so any new way to move the camera has to travel in the input stream.

On the page, `BoardGateway` forwards raw input, applies deltas and publishes a `UiState`; the board area is an absolutely positioned layer to the right of the palette column (`src/app/BoardPage.tsx`, `PALETTE_COLUMN`), and the text and avatar toolbars are placed there in screen pixels, from their measured size, kept inside the board (`src/app/text/TextToolbar.tsx`, `src/app/AvatarToolbar.tsx`). The language control (`src/app/Toolbar.tsx`) is the existing model of a menu: `role="menu"`, `menuitemradio`, focus moved in on open, Escape closing it without reaching the board, a press outside closing it, labels from `src/i18n/`.

Constraints: only the gateway imports values from `src/core-pkg` (`src/layering.test.ts`); the camera stays deterministic and clock-free in `board-core`; every scenario is a Playwright test named `<Requirement> › <Scenario>`; one user gesture is one undoable step, but camera changes are not steps (`undo-redo`); user-visible text goes through `src/i18n/` in French and English; the file format does not change. `unfix/` says nothing about zoom: this is editor chrome, not unFIX semantics.

The owner decided (issue #26): a fixed cluster at the bottom right, a minus, the percentage and a plus, ten-point steps rounded half up and bounded 5 % .. 800 %, a menu of 25/50/100/150, no keyboard shortcut, no fit to content, no Electron entry, zoom never an undo step, and the camera in `board-core` with a "zoom to a level about a screen point" input plus a way to place the camera on a centre at a zoom for the next change (`starter-board`). Where the issue is silent, this design takes the simplest reading and records it below.

Shell-dependent parts: **none**. The cluster is page UI, the camera lives in the shared core, and no `HostAdapter` function, IPC call, native dialog, window or menu entry is involved; the web build and the desktop shell therefore behave the same, and the existing desktop smoke already exercises the page inside Electron. The Electron menu is not touched (its `Zoom` item is the standard macOS window zoom, unrelated to the board's camera), and no page keyboard shortcut is added.

## Goals / Non-Goals

**Goals:**
- A cluster fixed at the bottom right of the board area, never moving with pan or zoom, never covering the palette, the text toolbar or the avatar toolbar.
- A percentage that is exact enough to be useful, always whole, live with the wheel and the pinch.
- Ten-point steps that follow the owner's arithmetic to the point, and stay available and disabled where they should.
- A four-level menu that is usable with the pointer and the keyboard, and leaves no change when it is dismissed.
- The camera owned by `board-core`, reachable through recorded inputs so that a session replays with the same camera.
- Zooming that never adds an undo step and never commits an open text.

**Non-Goals:**
- No keyboard shortcut, no fit to content, no Electron menu entry, no preset list beyond the four levels.
- No animated zoom, no zoom-to-selection, no zoom with the pinch trackpad gesture beyond what `board-interaction` already defines (in tests a pinch is Ctrl and the wheel).
- No change to the document, the file format, the palettes, the toolbar of `icon-toolbar` or the shell.
- No resizable or movable cluster, no user setting for its position.

## Decisions

### D1: Two new core inputs, and the camera math stays in the core

`crates/board-core/src/input.rs` gains, serialized in camelCase like the other inputs:

- `zoomTo { level, x, y, t }`: `level` is a zoom fraction (`1.0` is 100 %), `(x, y)` a screen point relative to the board area. The core computes the document point under `(x, y)`, clamps `level` to 5 % .. 800 %, and places the camera so that this document point stays under `(x, y)` at the new level — the same fixed-point computation as `wheel`, with a level instead of a factor.
- `setCamera { centerX, centerY, zoom, width, height, t }`: places the document point `(centerX, centerY)` at the centre of a `width × height` screen viewport, at `zoom` (clamped to the same bounds): `camera.x = centerX - width / (2 × zoom)`, `camera.y = centerY - height / (2 × zoom)`. The next change (`starter-board`) frames its starter document with it; the viewport size is data because the core does not know the window.

Both write only `self.camera`: no document change, no dirty shape, no history entry, no clock. They are recorded because the gateway records every `send`, so the parity fixtures replay the camera (a new fixture session, D8). `Editor::set_camera` stays as it is: the fixture-only, out-of-band placement (not recorded) that the tests already use.

Why an input for `setCamera` rather than a method like `set_camera`? Because the camera is part of the replayed state: one product path into the camera, in the log, keeps a replay faithful. Why not a `zoomStep` input that does the ten-point arithmetic in Rust? The issue asks for "zoom to a level about a screen point", the menu and `starter-board` both need a level, and the rounding is a rule of the page's buttons; a second input form would duplicate it.

### D2: The percentage, the ten-point step and the bounds are a pure TypeScript module

`src/app/zoom.ts` holds, with no React and no core import:

- `wholePercent(zoom) = Math.round(zoom × 100)` — half up, like the display rule (JavaScript's `Math.round` rounds `.5` up for positive values).
- `stepZoom(zoom, direction) = clamp(Math.round((zoom × 100 + direction × 10) / 10) × 10, 5, 800) / 100`, with `direction` 1 for plus and -1 for minus. `Math.round(x / 10) × 10` is "round half up to the nearest multiple of 10"; the clamp comes after the rounding, which is the only way to reach 5 % (not a multiple of 10).
- `wholePercentText(zoom) = `${wholePercent(zoom)} %`` — digits, an ASCII space and `%`, identical in both languages (French typography also puts a space before `%`).
- `atZoomMin(zoom)`, `atZoomMax(zoom)`, and the cluster geometry (D3) with `clearOfZoomCluster` (D4).

Examples pinned by Vitest (`src/app/zoom.test.ts`): 100 → 110, 58 → 70, 95 → 110 (half up), 106 → 100, 10 minus → 5 (clamp), 790 plus → 800, 800 plus → 800, 5 minus → 5, and 124.6 % plus → 130 % (the step starts from the actual zoom, never from the displayed value). The bounds tests use the same values as the disabled state (`zoom <= 0.05`, `zoom >= 8`) so the button and the core agree.

Alternative considered and rejected: doing the step in Rust and sending a `zoomStep` input. It moves the display arithmetic into the engine and needs the level anyway for the menu; the page keeps only pure, tested arithmetic, and the core keeps the geometry.

### D3: The cluster is a screen-space bar in the board-area layer

`src/app/ZoomControls.tsx` renders inside the board-area layer (so it is never behind the palette and its coordinates are board-area coordinates), absolutely positioned `right: 12`, `bottom: 12`, `display: flex`, `gap: 2`, `padding: 4`, white background, `1px solid #d0d0d0`, radius 6, the same shadow as the avatar toolbar. Contents, left to right:

- the minus button: an `IconButton` (32 × 32, `.icon-button`) with a new `ui-zoom-out` pictogram;
- the number: a text button `.zoom-level`, 52 px minimum width, 32 high, `font-variant-numeric: tabular-nums` so growing digits never move the buttons, `aria-haspopup="menu"`, `aria-expanded`, showing only `87 %`;
- the plus button: `IconButton` with `ui-zoom-in`.

The two pictograms are the `zoom-out` and `zoom-in` icons of Lucide 1.55.0 (ISC), added to `assets/pictos/` with their rows in `assets/pictos/README.md` and to `UI_ICON_KEYS` (`src/app/icons/keys.ts`), so that the icon test keeps every file and every key resolved.

Footprint constants live in `src/app/zoom.ts` (`CLUSTER_WIDTH = 130`, `CLUSTER_HEIGHT = 42`, `CLUSTER_MARGIN = 12`) and are used by the component styles and by the placement helper, so the clearance rule cannot drift from the drawing. The cluster is `role="group"` with `aria-label` "Zoom", z-index 6 (below the floating toolbars at 10). It carries `data-text-ui`, so pressing a control does not end an open text (the gateway's outside-press handler leaves such a target alone) and the open text follows the camera like it does for the wheel.

### D4: The floating toolbars are placed clear of the cluster

Both floating toolbars already compute their top-left from the measured bar, the selected shape and the board area, then clamp. Each calls `clearOfZoomCluster(rect, room)` before writing the style. When the clamped rect intersects the cluster rect (12 px from the right and bottom edges, 130 × 42), the bar moves above the cluster (`top = room.height - 12 - 42 - 8 - height`), then, if that would cross the top margin, to its left (`left = room.width - 12 - 130 - 8 - width`), and otherwise stays where the first move put it. On the default 1280 × 720 window there is always room above.

Why not hide the cluster while a toolbar is open? The owner asked for a fixed cluster with a live number; hiding it would remove the zoom exactly when the user is editing, and would make "does not overlap" depend on a mode. Why not always reserve the corner (a permanent padding)? It would shift every toolbar even when it is far from the corner, and waste board space for all the other shapes. The cost is that the bar can move away from the shape when the shape sits in the corner; it stays adjacent in every ordinary case, and the existing placement tests (centred above, below when there is no room, inside the board) are unchanged away from the corner.

### D5: The number opens a menu that behaves like the language menu

A `role="menu"` labelled "Zoom levels", placed above the number with the new `.menu-above` variant of `.menu` (`top: auto; bottom: 100%`), holding four `menuitemradio` entries `25 %`, `50 %`, `100 %`, `150 %`, in that order. `aria-checked` is true only when the camera zoom equals the level exactly; after a wheel zoom (for example 129.5 %) none is checked and the number still reads its value. On open, the focus moves to the checked entry, else to the first. Up and down arrows cycle the focus, Enter or Space chooses the focused entry, Escape closes, stops propagation (so the board does not also receive Escape and disarm a tool) and gives the focus back to the number. A pointerdown outside closes the menu on capture, as the language control does; the press still acts on the board, and no zoom changes. Choosing sends one `zoomTo` about the centre of the board area and closes the menu.

The minus and plus buttons use `aria-disabled="true"` at their bound rather than the native `disabled` attribute: a native disabled button loses the focus and shows no tooltip in Chromium, which would break the keyboard path and the tooltip requirement. The click handler ignores a press at a bound, and the core clamps again, so the two guards cannot disagree.

### D6: The page relays the zoom and publishes it

`BoardGateway` gains `zoomTo(level: number)`: it reads `this.root.getBoundingClientRect()` and sends `{ type: 'zoomTo', level, x: width / 2, y: height / 2, t: performance.now() }`. The page is the only place that knows the visible area, so it supplies the centre; the core does the math and owns the camera. `UiState` gains `zoom: number` from `Delta.camera.zoom`; `BoardPage` holds it in state and passes it to `<ZoomControls zoom={zoom} onZoomTo={…} />`. Every delta publishes, so a Ctrl+wheel or a pinch updates the number in the same task as the drawing, with no timer and no second source of truth.

### D7: Zooming is not an undo step and does not commit an open text

The new inputs never call a history method; `history.rs` already states that camera and session state are not recorded. Undo and redo therefore leave the camera alone, and a zoom adds no step. Pressing a control while a text is open keeps the editor mounted (the cluster carries `data-text-ui`, D3), so the text is neither committed nor made into an undo step, and the overlay follows the camera like it does for the wheel. The e2e scenarios "Undo does not change the zoom" and "A zoom keeps an open text open" cover both.

### D8: Parity and the fixture

The new inputs are in the log automatically (`BoardGateway.send` records). `e2e/replay-fixtures.spec.ts` gains a new session, named `zoom-controls`, that presses minus, plus and a menu level on a small document; its recorded camera exercises the `zoomTo` math. The fixture file is **added** under `crates/board-core/tests/fixtures/`; the seven existing fixtures are not regenerated, since none of their recorded sessions uses the new controls.

### D9: Names, tooltips and translation

New keys in `src/i18n/en.ts` and `fr.ts`: `zoom.group` ("Zoom"/"Zoom"), `zoom.out` ("Zoom out"/"Réduire le zoom"), `zoom.in` ("Zoom in"/"Agrandir le zoom"), `zoom.level` ("Zoom level"/"Niveau de zoom"), `zoom.levels` ("Zoom levels"/"Niveaux de zoom"). The number's accessible name and tooltip are `${t('zoom.level')}, ${text}` ("Zoom level, 87 %"), so the value is announced; the minus and plus buttons use `IconButton`, which already gives the name and the tooltip on rest and on keyboard focus. The menu entries keep their numeric text, identical in both languages. The cluster has no visible word but the percentage.

### D10: What is deliberately absent

No keyboard shortcut, no fit to content, no entry in the Electron menu, no setting. The e2e scenario "No keyboard shortcut zooms" presses `+`, `-` and `0` with the accelerator and checks the camera; the task list verifies that `electron/menu-template.ts`, `src/app/Toolbar.tsx` and the palette are untouched. The window "Zoom" role of the macOS menu (maximise) stays as it is and is not this feature.

## Risks / Trade-offs

- **Display and exactness**: at 149.6 % the number reads `150 %` while the `150 %` menu entry is not checked (the match is exact). This is coherent — the number is rounded for reading, the menu marks an exact level — but a user may expect the entry to be marked; the "The number is shown when it is not a level" scenario records the intended behavior.
- **Small windows**: if the board area is too small to hold both a floating toolbar and the 130 × 42 cluster, the toolbar sits above the cluster, can leave the board area and may cover the controls. The requirement is written "when the board area has room"; the scenarios use the 1280 × 720 window, and ordinary windows always have room above.
- **The 5 % bound is not a multiple of ten**: the clamp after the rounding is the only way to reach it; the step tests pin it (10 % minus → 5 %).
- **The cluster is always visible**: it covers a 130 × 42 corner of the board; the "A press beside the controls acts on the board" scenario checks that the rest of the board is unaffected, and no shape is created under the cluster because presses on its buttons never reach the board.
- **A new fixture**: recording a session adds a committed file; only the new one is added, and the commit explains why. If the recorded camera turns out to expose a cross-engine difference, the fixture records it once and is replayed, as the other fixtures do (decision 0011).
- **Rounding is not translated**: the percentage is digits, a space and `%` in both languages; no locale formatting of numbers is attempted in v1.

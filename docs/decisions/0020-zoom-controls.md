# 0020 - The zoom controls and the camera API

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `zoom-controls`, 2026-10-22). The owner decided before the design (issue #26): a cluster fixed at the bottom right, a minus button, the percentage and a plus button; ten-point steps rounded half up and bounded 5 % .. 800 %; a menu of 25 %, 50 %, 100 % and 150 %; no keyboard shortcut, no fit to content, no Electron menu entry; zooming is camera state and never an undo step.

## Context

The camera was already session state of the Rust `Editor` (`Camera { x, y, zoom }`, zoom bounded 5 % .. 800 %), and Ctrl plus the wheel or a pinch zoomed about the pointer, but the page showed no zoom, offered no way back to 100 %, and could not reach a known level without guessing wheel notches. The owner asked for the cluster every drawing tool has, at the bottom right of the board area (`docs/prd.md`, section 5). The camera stayed in `board-core`, so the controls had to go through it and travel in the recorded input stream; the page must not keep a second zoom.

## Decision 1: two core inputs, the camera math in the core

`crates/board-core/src/input.rs` gains, serialized in camelCase like the other inputs:

- `zoomTo { level, x, y, t }`: `level` is a zoom fraction (`1.0` is 100 %) and `(x, y)` a screen point. The core keeps the document point under `(x, y)` where it is and clamps the level to 5 % .. 800 %; the wheel's Ctrl path uses the same helper (`Editor::zoom_about`).
- `setCamera { centerX, centerY, zoom, width, height, t }`: puts the document point `(centerX, centerY)` at the centre of a `width` by `height` viewport at the clamped `zoom` (`camera.x = centerX - width / (2 * zoom)`). The next change (`starter-board`) frames its starter document with it; the viewport size is data because the core does not know the window.

Both write only `self.camera`: no document change, no dirty shape, no selection change, no history entry, no clock. They are recorded by the gateway like every input, so a parity fixture replays the camera. `Editor::set_camera` stays the fixture-only, out-of-band placement used by tests, and is not recorded.

## Decision 2: the percentage and the ten-point step are pure TypeScript

`src/app/zoom.ts` holds `wholePercent(zoom) = Math.round(zoom * 100)`, `wholePercentText(zoom) = "<digits> %"` (digits, an ASCII space, `%`, identical in French and English), and `stepZoom(zoom, direction) = clamp(Math.round((zoom * 100 + direction * 10) / 10) * 10, 5, 800) / 100`. The step starts from the actual camera zoom, never from the displayed value, and the clamp comes after the rounding, which is the only way to reach 5 % (58 + 10 -> 70, 95 + 10 -> 110, 106 - 10 -> 100, 10 - 10 -> 5, 790 + 10 -> 800). `atZoomMin` and `atZoomMax` use the same bounds as the core. The arithmetic is pinned by `src/app/zoom.test.ts`.

## Decision 3: the cluster is a screen-space bar

`src/app/ZoomControls.tsx` is rendered inside the board-area layer (right of the palette) and absolutely positioned 12 pixels from its right and bottom edges, `z-index` 6 (below the floating toolbars at 10). It is a `fieldset` with `aria-label` "Zoom", holding a minus `IconButton` (`ui-zoom-out`), the number (`.zoom-level`, 52 px minimum, tabular figures, `aria-haspopup="menu"`), and a plus `IconButton` (`ui-zoom-in`). The footprint constants (`CLUSTER_WIDTH = 130`, `CLUSTER_HEIGHT = 42`, `CLUSTER_MARGIN = 12`) live in `src/app/zoom.ts` and match the CSS; a press beside the cluster is on the board because the cluster covers only its own box. The cluster carries `data-text-ui`, so a command here does not end an open text, and the open text follows the camera like it does for the wheel.

The minus and plus buttons use `aria-disabled="true"` at their bound, not the native `disabled` attribute: a native disabled button loses the focus and shows no tooltip in Chromium. The click handler ignores a press at a bound and the core clamps again.

## Decision 4: the floating toolbars clear the cluster

`src/app/text/TextToolbar.tsx` and `src/app/AvatarToolbar.tsx` call `clearOfZoomCluster(rect, room)` after their usual clamp. When the rect touches the cluster, the bar moves above it (`top = room.height - 12 - 42 - 8 - height`) or, when that would cross the top margin, to its left. A bar far from the corner does not move. Hiding the cluster while a toolbar is open would remove the zoom exactly when the user is editing; reserving the corner permanently would shift every toolbar. The rule is tested in `src/app/zoom.test.ts`, and the two e2e scenarios assert that the text and avatar toolbars never overlap the cluster.

## Decision 5: the menu of four levels

The number opens a `role="menu"` labelled "Zoom levels", above the number (`.menu-above`), with four `menuitemradio` entries 25 %, 50 %, 100 %, 150 %. `aria-checked` is true only when the camera zoom equals the level exactly; after a wheel zoom none is checked and the number still reads its value. On open the focus moves to the checked entry, else the first. The arrows cycle the focus, Enter or Space chooses the focused entry (the native press of a button), Escape closes the menu, stops propagation so the board does not also receive the key, and gives the focus back to the number. A pointer press outside closes the menu on capture without changing the zoom and still acts where it landed. Choosing sends one `zoomTo` about the centre of the board area.

The page knows the visible area: `BoardGateway.zoomTo(level)` reads `root.getBoundingClientRect()` and sends `zoomTo` at `width / 2, height / 2`. `UiState.zoom` comes from `Delta.camera.zoom`, so the number follows a Ctrl+wheel or a pinch in the same task as the drawing, with no timer and no copy of the camera.

## Decision 6: zooming is not an undo step

The camera inputs call no history method. Undo and redo leave the camera alone, and a zoom adds no step and does not clear the redo stack. There is no keyboard shortcut, no fit to content and no entry in the Electron menu: the standard macOS window "Zoom" role stays as it is and is unrelated to the board camera.

## Values chosen by the editor (not unFIX facts)

Cluster at 12 px from the right and bottom edges of the board area, 130 by 42 px, `z-index` 6; toolbars 8 px clear of it; ten points per step; four menu levels; the percentage written with an ASCII space; the number alone shows a word, the buttons are icons. `unfix/` says nothing about zoom: this is editor chrome, not unFIX semantics.

## Consequences

- New pictograms `assets/pictos/ui-zoom-out.svg` and `ui-zoom-in.svg` (Lucide 1.55.0, ISC), with their rows and keys; the icon tests resolve every file and every key.
- New keys `zoom.group`, `zoom.out`, `zoom.in`, `zoom.level`, `zoom.levels` in `src/i18n/en.ts` and `fr.ts`.
- The parity fixture `zoom-controls` records a step up, a step down and the 150 % level: the camera replays bit for bit natively and in Chromium, and the seven older fixtures are unchanged.
- One existing e2e test (`board-interaction`, "A rectangle over nothing clears the selection") used the bottom-right corner, now held by the cluster; its rectangle moved to empty board just left of and above the cluster, and its intent (a region over nothing clears the selection) is unchanged.
- Out of this change: a keyboard shortcut, fit to content, zoom to the selection, animated zoom, a movable or resizable cluster, a user setting for its position.

> Note (2026-12-21): the exclusion of a keyboard shortcut and of a fit to content, in the status line and in Decision 6, is lifted by [decision 0143](0143-zoom-shortcuts-and-fit.md).

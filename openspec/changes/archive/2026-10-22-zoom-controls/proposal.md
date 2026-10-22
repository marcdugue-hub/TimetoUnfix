# Proposal

## Why

The board can already be zoomed with Ctrl and the wheel or a pinch (see `board-interaction`), but the user has no way to read the current zoom, to come back to 100 % after a stray pinch, or to reach a known level such as 150 % without guessing wheel notches. Every drawing tool the user comes from (draw.io among them) offers a fixed zoom cluster in a corner; the owner asked for the same, at the bottom right of the board area (issue #26). The camera itself already lives in the Rust core, so the controls must go through it and not keep a second zoom in the page.

## What Changes

- **A zoom cluster fixed at the bottom right of the board area**, in screen coordinates: a minus button, the current zoom as a whole percentage (for example `87 %`) and a plus button. It never moves when the board is panned or zoomed, does not overlap the palette or the text and avatar toolbars, and a press on the board beside it still acts on the board.
- **The number follows the camera live**: it updates while the user zooms with Ctrl and the wheel or a pinch, and after every other zoom change.
- **Plus and minus step by ten points**: current percent plus or minus 10, rounded half up to the nearest multiple of 10, clamped to 5 % .. 800 % (58 → 70, 100 → 110, 95 plus → 110, 106 minus → 100). The zoom happens about the centre of the visible board area. A button at its bound is marked `aria-disabled` and does nothing.
- **The number opens a menu of exactly four levels**: 25 %, 50 %, 100 % and 150 %. Choosing one sets the zoom to exactly that level about the centre of the visible area and closes the menu; Escape or a press outside closes it without a change; it is operable with the keyboard (Tab, Enter, arrows, Escape). The number is shown even when the zoom is not one of the four values.
- **Zooming is camera state, never an undo step**: no zoom gesture adds a history entry, and undo or redo never changes the zoom.
- **A new core input, "zoom to a level about a screen point"**, travels in the recorded input stream so that a session replays identically; the page only relays it. A second core input places the camera on a given centre at a given zoom (the next change, `starter-board`, will frame its starter document with it).
- **No keyboard shortcut, no "fit to content" entry, no Electron menu entry.**
- Icon-only buttons with accessible names and tooltips in French and English, as the toolbar of `icon-toolbar`; the percentage is the only visible text.

## Capabilities

### New Capabilities

- `zoom-controls`: the zoom cluster (placement, percentage, ten-point steps, the menu of four levels), its names and tooltips, and the rule that zooming is camera state and never an undo step.

### Modified Capabilities

- `board-interaction`: the "Camera" requirement gains the chosen-level zoom about the centre of the visible board area, within the same 5 % .. 800 % bounds; Ctrl and the wheel and the pinch keep their behavior.

## Impact

- `crates/board-core/src/input.rs`: two new inputs, `zoomTo` (level about a screen point) and `setCamera` (document point at the centre of a viewport, at a zoom).
- `crates/board-core/src/editor.rs`: the camera math of both inputs (fixed point, bounds, no history entry); `crates/board-core/src/editor_tests.rs` and `crates/board-core/tests/` cover them.
- `crates/board-wasm`: no new binding needed beyond `handle`; the TS types are generated from Rust.
- `src/app/board/gateway.ts`: relays `zoomTo` about the centre of the board area and publishes the zoom to the page.
- `src/app/ZoomControls.tsx` (new), `src/app/zoom.ts` (new: the percentage, the ten-point step, the cluster geometry), `src/app/BoardPage.tsx`, `src/app/ui.css`.
- `assets/pictos/` and `src/app/icons/keys.ts`: two pictograms (`ui-zoom-out`, `ui-zoom-in`) from the Lucide set, with their license rows.
- `src/app/text/TextToolbar.tsx` and `src/app/AvatarToolbar.tsx`: their placement keeps the bar clear of the cluster.
- `src/i18n/en.ts` and `src/i18n/fr.ts`: the names and tooltips of the controls and of the menu.
- `e2e/zoom-controls.spec.ts` (new), `e2e/replay-fixtures.spec.ts` (a new parity session for the new input), `e2e/helpers/` where a shared helper is needed.
- `crates/board-core/tests/fixtures/`: one new recorded fixture; the existing fixtures are left untouched.
- `docs/decisions/`: a short record of the camera API and of the rules of the controls.
- No change to the document, the file format, the palette, the toolbar of `icon-toolbar`, the Electron menu or the shell (`HostAdapter`).

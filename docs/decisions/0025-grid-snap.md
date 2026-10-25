# 0025 - A dot grid behind the board and a magnet that snaps gestures to it

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `grid-snap`, 2026-10-25). The owner decided before the design (issue #49): a dot grid and a magnet, both off by default and independent; 20 document units between dots; dots that stay 1.2 screen pixels wide and vanish under 8 pixels of spacing; a magnet that always picks the nearest point and that the rules of a gesture can override.

## Context

The board is an infinite grey page with no visual reference (`unfix/02-lire-le-schema.md`, V1), and nothing helps the user line up a Crew bar, a Turf or a Base with its neighbours. The grid is an editor aid, not a statement of the unFIX model: `unfix/` says nothing about grids or snapping, and the app adds no rule to the model (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`). It follows the pattern of the four existing document switches (`base-non-overlap`, `shape-resize`, `shape-shadows`) and narrows nothing that the user can do.

## Decision 1: two document settings with a false default

`Settings` gains `grid: bool` and `snap: bool`, both `#[serde(default)]` and false in `Default`, always written like the other settings. An older file has neither field and opens with both off, so the format version stays 1. The chain copies `shadows`: `Input::SetGrid` and `Input::SetSnap` routed in `Editor::handle` with no history entry, `Delta.grid` and `Delta.snap`, the gateway state and `setGrid` / `setSnap`, and two `IconButton`s in the toolbar. The two values travel in the recorded log, so a replay reproduces them.

Alternative rejected: one setting with a mode (`off`, `grid`, `snap`, `both`). The brief makes the two independent, and a mode would make the switches lie about their state.

## Decision 2: one screen-space pattern draws every dot

`Scene` adds a `rect[data-testid="grid-layer"]` filled by one `pattern[data-testid="grid-pattern"]` with one `circle`, as the first child after `<defs>` and before the camera group. Every shape is therefore painted over the grid: a Crew, a Turf, a Post-it or a filled Base hides the dots, and a Base with no fill lets them show. The rectangle takes no pointer event: the core does the hit testing from the board events.

The grid lives in screen space on purpose. The tile is `GRID_SIZE * zoom`, so the spacing follows the zoom; the circle sits at the centre of the tile with a radius of 1.2 screen pixels, so the dot keeps its size at every zoom; `patternTransform="translate(ox oy)"` with a positive modulo of `-camera * zoom - tile / 2` puts the dot centres on `(20k - camera) * zoom`, so a pan or a zoom changes only the tile and the two offsets. The layer is hidden with `display="none"` when the setting is off **or** the tile is under 8 pixels (drawn at exactly 8). No element per dot: the cost stays constant whatever the visible area, the document or the zoom.

Rejected: a pattern inside the camera group (the circle would scale with the zoom and need `1.2 / zoom` at every camera change), and one `<circle>` per visible dot (the node count would grow with the zoom and the window size, which the brief forbids).

## Decision 3: the magnet is pure arithmetic, applied by the three gestures that own a placement

`crates/board-core/src/grid.rs` holds `GRID_SIZE = 20.0` and `snap(value) = round(value / GRID_SIZE) * GRID_SIZE`: nearest point, no threshold, a tie away from zero (Rust's `round`). It has no clock, no random source and no page, so the same rule runs natively and in the WASM build.

- **Move**: `translate` replaces the unsnapped offset of the pointer by the offset that puts the top-left of the bounding box of the snapshot on a dot. The snapshot is the whole moving set (the selection plus the members of a selected Base), so a single shape, a Shift selection, a group and a Base with members snap as one block; members are never snapped on their own. The non-overlap clamp then runs on that offset, so a Base stopped at contact stays at contact even off the grid. The offset is recomputed from the press point at every move, never accumulated.
- **Resize**: `apply_resize` snaps the edge or edges the handle drags before `resized`: the left or right edge for `sx`, the top or bottom edge for `sy`, and the axis a middle handle or an edge does not drag keeps the pointer movement. Alt (resize about the center) and Shift on a corner (keep the ratio) never snap. `resized` then applies the minimum size and the `ResizeClamp` then the Base footprint, so both win over the magnet; the members are scaled from the final snapped box and are not snapped themselves.
- **Creation**: `create_shape` snaps the top-left corner of the default-size box, then takes the centre of that box for the parent and for `placement::place`. A Base pushed away from another Base by the placement rule therefore keeps its padding and may be off the grid.

Paste, duplicate and the composition commands never call the snap arithmetic; keyboard nudges do not exist in the board today. Rejected: snapping inside `moving_set`, `resized` or `place`: those are shared with the commands and the non-overlap rules, which the brief says must not snap.

## Decision 4: two icon switches after the four rule switches

`src/app/Toolbar.tsx` adds two `IconButton`s after the shadows switch and before the language separator:

| Setting | Test id | English | French | On / off drawings |
|---|---|---|---|---|
| grid | `grid-toggle` | Show the grid | Afficher la grille | `ui-grid-on` / `ui-grid-off` |
| snap | `snap-toggle` | Snap to the grid | Aligner sur la grille | `ui-snap-on` / `ui-snap-off` |

Both use `checked` (`aria-checked`), the shared tooltip and the `toolbar.grid` / `toolbar.snap` keys of the dictionaries. The brief names the test ids `grid-toggle` and `snap-toggle`, so they do not follow the `-switch` form of the four older rules; the difference is recorded here.

## Decision 5: one gesture stays one undo step

Snapping changes the value a gesture writes, never how it is recorded: a snapped move, resize or creation records the same entry as before, and undo and redo restore the recorded states without re-applying the magnet. The two switches record nothing, like the four others.

## Decision 6: the file and the replay helper

The codec serialises `Settings` and needs no change. The model and codec tests state that both fields default to false, are written, and read false when absent. `e2e/replay-fixtures.spec.ts` `withDefaults` gains `grid: false` and `snap: false`: no recorded session presses either switch and both gestures stay free with the magnet off, so every committed fixture keeps its expected document and none is regenerated.

## Values chosen by the editor (not unFIX facts)

The spacing of 20 document units; the dot radius of exactly 1.2 screen pixels and the colour `#c4c4c4` on the board `#f2f2f2` (V1); the 8-pixel threshold; a tie away from zero; both settings off by default; the two names, the four drawings and the `-toggle` test ids. The grid is an editor aid and adds no rule of the unFIX model; it must not be presented as an unFIX fact in the interface or the docs.

## Consequences

- `crates/board-model/src/lib.rs` (`Settings.grid`, `Settings.snap`).
- `crates/board-core/src/grid.rs` (new), `editor.rs` (the move), `editor_resize.rs` and `resize.rs` (the resize), `editor_lifecycle.rs` (the creation), `input.rs`, `delta.rs`.
- `src/app/board/scene.ts` (the layer and its pattern), `board/gateway.ts`, `BoardPage.tsx`, `Toolbar.tsx`, `src/i18n/{en,fr}.ts`, `src/app/icons/keys.ts`, `assets/pictos/ui-grid-{on,off}.svg`, `assets/pictos/ui-snap-{on,off}.svg` and their README rows.
- Tests: the new `e2e/grid-snap.spec.ts` (twenty-two scenarios), the new scenarios of `board-interaction.spec.ts`, `shape-resize.spec.ts`, `shape-lifecycle.spec.ts`, `base-non-overlap.spec.ts`, `document-file.spec.ts`, `icon-toolbar.spec.ts` and `undo-redo.spec.ts`, the name assertions of `i18n.spec.ts`, and Rust tests in `grid.rs`, `editor_tests.rs`, the model and the codec. The grid and root-order readers live in `e2e/helpers/editor.ts`, the pixel proof uses `e2e/helpers/pixels.ts`.
- No parity fixture was regenerated.
- No change to the `HostAdapter`, the Electron shell, the file format version (1), the palette or the palette tiles.
- Out of this change: a grid-aware created size, snapping the centre of a shape, alignment guides, a configurable spacing or threshold, a grid in the exported images or the palette tiles, and snapping of paste, duplicate, composition commands or keyboard nudges.

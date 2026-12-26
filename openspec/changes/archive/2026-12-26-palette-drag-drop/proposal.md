# Proposal

## Why

Issue #291 (owner's request of 2026-12-08, put in the batch of 2026-12-26). Today a palette tile only arms a tool on click; the element is then placed by a click on the board. Every other whiteboard the workshop participants know (draw.io, Miro) also lets them drag an element from the side panel and drop it where they want it. The coordinator answered the design questions of the issue on 2026-12-26 ("Decisions (coordinator, 2026-12-26)"); this change follows them.

## What Changes

- Every palette tile that arms a placement tool (Bases, Turfs, Crews, Forums, avatars, stars, badges, teaming, Post-it, Text, Frame, free shapes) can be **dragged onto the board**. The command buttons of the palette (Legend, Cards, Import image) cannot.
- **Click to arm stays as it is.** A press on a tile that moves beyond the drag distance of the board becomes a drag; below it, the release is the click of today.
- While the pointer is over the board, a **ghost** of the element at its default size and the current zoom follows the pointer, with the snapping feedback of a placement (grid magnet, alignment guides). Over the palette, a toolbar or outside the window, no ghost.
- **A drop creates the element as a click placement creates it** (default size, centred on the pointer, magnet, the Base placement of the non-overlap rule, the parent given by the containment rules, selected after the drop), plus the alignment guides the ghost showed. The armed tool is left as it was.
- **Escape** during the drag, or a release outside the board, creates nothing and records no undo step.
- **One drop is one undo step**; Cmd/Ctrl+Z removes the element, redo brings it back.
- **Online**: a drop is an ordinary creation patch. Readers have no palette (change `reader-palette-empty`); a guest's drop on a page not shared with it is refused by the server like any of its creations there.
- **Touch is out of scope**: a finger never drags a tile, and a tap still arms the tool. A pen drags like a mouse.
- Two review screens: a drag in progress (ghost and guides) and the board after the drop.

## Capabilities

### New Capabilities

- `palette-drag-drop`: dragging a palette tile onto the board: which tiles, click versus drag, the ghost, the drop and its placement, cancelling, undo, online boards, touch and pen, the desktop app.

### Modified Capabilities

- `review-screenshots`: the two screens of the drag (`palette-drag`, `palette-drop`) are declared.

`shape-lifecycle` needs no delta: its requirement "Creating a shape with an armed tool" (click, armed tile, Escape) is unchanged, and the drop is specified in the new capability with a reference to its placement and membership rules. `undo-redo` needs no delta either: "One gesture is one undo step" and "Canceled gestures leave no step" already cover a new gesture; the new capability holds the scenarios of the drop.

## Impact

- `crates/board-core`: three new inputs (`PaletteDrag`, `PaletteDrop`, `PaletteDragEnd`), a session gesture for the drag, a `dropGhost` field of the delta, and the placement of a click (`create_shape`) split so that the preview and the drop share it with the alignment guides of a move. No change to `board-model`, `board-file`, the server, the file format or the agent commands.
- `crates/board-wasm`: the drag distance of the core exposed to the page.
- Page: a pure drag controller `src/app/palette/drag.ts` (Vitest), the tile pointer handling in `src/app/Palette.tsx`, the wiring in `BoardPage.tsx`, three gateway methods and an over-the-board test in `src/app/board/gateway.ts`, the ghost layer in `src/app/board/scene.ts` (drawn with `figure.ts`).
- Tests: `crates/board-core/tests/palette_drop.rs`, `src/app/palette/drag.test.ts`, `e2e/palette-drag-drop.spec.ts`, `e2e/palette-drag-drop-online.spec.ts`, `e2e-desktop/palette-drag.spec.ts`, `e2e/screens/palette-drag.screen.ts`; a helper `dragTile` in `e2e/helpers/`.
- Docs: decision record 0153.

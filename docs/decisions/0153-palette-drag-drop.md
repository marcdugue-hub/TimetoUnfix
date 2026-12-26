# 0153 - Drag a palette tile onto the board

**Status**: Proposed (decisions of issue #291, coordinator, 2026-12-26; change `palette-drag-drop`).

## Context

A palette tile only armed a tool on click; the element was then placed by a click or a drag on the board. Issue #291 asks that shapes and unFIX elements be dragged from the palette and dropped on the board, as in draw.io or Miro. The owner put the issue in the batch of 2026-12-26 without a design interview: the coordinator answered its questions with the simplest reading, for the owner to review after the run.

## Decision

- **Which tiles** (D1): every tile of the palette (`group.tiles` of `paletteGroups`) can be dragged; the command buttons (Legend, Cards, Import image) cannot. No floating palette of a shape toolbar places an element, so the "sub-palettes that place an element" of the issue are the tiles of the left palette. The core refuses a kind the current page does not offer, as `set_tool` does.
- **Placement** (D2): a drop creates the element exactly as a click placement at the release point (default size, centred, grid magnet, Base placement under the non-overlap rule, paint rank, parent by the containment rules, text opened for a kind that opens on creation, selected), **plus the alignment guides** when they are on: `creation_box(kind, center, with_guides)` split out of `create_shape`; the click keeps `with_guides = false`, the drop uses `true` (guides, then the magnet on the axes a guide left free, then the Base placement, which drops a guide it moved away). The armed tool is left as it was.
- **Core inputs** (D3): `PaletteDrag { kind, x, y, mods, t }` (the gesture `Dropping`, the delta's `dropGhost` and `guides`), `PaletteDrop { kind, x, y, mods, t }` (one `Op::Create` step) and `PaletteDragEnd { t }` (nothing recorded). Escape (`cancel_gesture`) ends `Dropping` without disarming the tool or clearing the selection. The ghost is session view data: never stored, never in a patch, never in the history. The inputs travel in the event log like every input.
- **Page** (D4): `src/app/palette/drag.ts` (`PaletteDragController`, pure, unit-tested) decides press, the core's drag distance (`drag_distance()` exported by the binding, 4 screen pixels), move, release, Escape, lost capture and the click swallowed after a drag or a cancel; `src/app/useTileDrag.ts` gives the tile buttons of `Palette.tsx` their pointer handlers (pointer capture, the copy cursor on the captured tile, a capture-phase window `keydown` listener for Escape while a tile is pressed); `BoardGateway.paletteDrag`, `paletteDrop`, `paletteDragEnd` decide "over the board" with `document.elementFromPoint` (the topmost element is inside the board's SVG) and refuse a drop on a read-only board. `scene.ts` draws the ghost in a `drop-ghost` layer (camera space, above the shapes, below the guides, opacity 0.5, no pointer events) with the drawing functions of the shape; a kind that paints nothing shows a dashed box. No React state is set per pointer move.
- **Online** (D5): a drop is one `Op::Create` patch through the existing path; the server validates it as any creation (a guest's drop on a page not shared is refused and given back). No server change, no new message; presence shows no pointer during the drag.
- **Touch** (D6): a finger never drags a tile (tap to arm unchanged); a pen drags as a mouse.
- **Shell** (D7): no `HostAdapter` change; one desktop smoke scenario checks a drop and its undo in Electron.
- **Not affected** (D8): `board-model`, `board-file` and the `.ttufx` format, `board-server`, the agent commands and the MCP server, the replay fixtures.

## Choices made without the owner

- **A drop snaps to the alignment guides, a click placement at the same point does not.** The issue asked that a drop snap "to the grid and the smart guides" and that the ghost show the snapping feedback; changing the click was not asked. The owner decides whether the click gains the guides (a separate change) or the drop loses them.
- The sub-palettes of the issue are the tiles of the left palette (no floating palette places an element).
- A drop opens the text of a kind that opens on creation (Post-it, Text), as a click placement does.
- No edge scrolling while a tile is dragged near the border of the board; no ghost for the other participants of an online board.
- The finger and pen scenarios are unit tests of the controller: Playwright's Chromium with touch emulation is a tablet, which has no palette.

## Scope cuts

Touch drag from the palette, dragging from the floating palettes of the shape toolbars, dragging a command button, dropping several elements at once, edge scrolling during the drag, the ghost relayed to other participants.

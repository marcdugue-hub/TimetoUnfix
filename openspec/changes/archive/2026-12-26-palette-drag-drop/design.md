# Design

## Context

- The palette (`src/app/Palette.tsx`, groups from `src/app/paletteGroups.ts`) draws one `IconButton` per tile; a click calls `onTool(kind)`, which `BoardPage.tsx` turns into `BoardGateway.setTool` (input `SetTool`). The command buttons (Legend, Cards, Import image) call their own callbacks. A reader gets no palette (change `reader-palette-empty`); a tablet shows the touch toolbar instead of the palette (change `mobile-touch`).
- In the core, a press with an armed tool starts `Gesture::Creating`; its release calls `Editor::create_shape(kind, press_doc)` (`crates/board-core/src/editor_lifecycle.rs`): default size centred on the point, grid magnet, Base placement under the non-overlap rule (`placement::place`), paint index, parent by `membership::parent_for`, then `finish_creation` (one `Op::Create` step, tool disarmed, selection, text opened for a kind that opens on creation). A click placement applies **no alignment guide** today; a move does (`Editor::translate`: `guides::shift_axes`, then the magnet on the free axes, guides of the final position kept in the gesture and sent in `Delta::guides`).
- The drag distance of the board is `DRAG_DISTANCE = 4.0` screen pixels in `crates/board-core/src/editor.rs`.
- The left palette has **no sub-palette that places an element**: the Post-it colours, avatar faces, badge numbers and star kinds are the floating palettes of the shape toolbars (`SubPalette.tsx`), which restyle a selected shape. Each placeable kind has its own tile in the left palette (the avatar, star, badge and teaming tiles included). The coordinator's "tiles of the sub-palettes that place an element" therefore reduces to every tile of the left palette (D1).

## Goals / Non-Goals

**Goals:**
- Drag any placement tile of the palette onto the board with a mouse or a pen, with a ghost and the snapping feedback, and drop it exactly where a click placement would put it (plus the guides).
- Keep click to arm untouched, keep the armed tool through a drag, cancel cleanly, one undo step per drop.
- Keep every placement and containment rule in the Rust core: the page sends inputs and draws what the delta says.

**Non-Goals:**
- Touch: no finger drag from the palette (tap to arm stays; a tablet has no palette anyway).
- Dragging from the floating palettes of the shape toolbars (they restyle, they do not place).
- Dragging a command button (Legend, Cards, Import image), dragging several elements at once, dropping files (already `image-import`).
- Edge scrolling of the board while a tile is dragged near its border (change `drag-edge-scroll` covers moves only); the user drops, then moves.
- Sending the ghost to the other participants of an online board: presence shows no pointer while a tile is dragged (the pointer is captured by the tile, the board sees no move); the element appears for them at the drop.
- Changing the click placement: it keeps applying no alignment guide (see D2).

## Decisions

### D1. Which tiles

Every tile of `paletteGroups(...)` (`group.tiles`) is draggable; the buttons of `group.commands` are not (they keep a plain `onClick`). The palette is already filtered by the tool sets of the page and by the reader role, so a tile that is drawn is a tile the session may place. The core still refuses a kind whose tool family the current page does not offer (the same check as `set_tool`), so a stale page cannot place what the page no longer offers.

### D2. The placement of a drop is the placement of a click, plus the guides

`create_shape` is split, without changing its result for a click:

- `creation_box(kind, center, with_guides) -> CreationBox { x, y, w, h, guides }`: the default box centred on the point; when `with_guides` and the guides setting are on, `guides::shift_axes` against `reference_boxes` of the page (threshold `GUIDE_THRESHOLD / zoom`), then the magnet on the axes a guide left free (the order of `translate`); then, for a Base under the non-overlap rule, `placement::place` (a guide the placement moved away is dropped, as `translate` drops the guides of a clamped position).
- `create_shape(kind, center)` (the click) calls it with `with_guides = false` and behaves exactly as today (the existing tests of `shape-lifecycle`, `grid-snap`, `base-non-overlap` are the proof).
- `drop_shape(kind, center)` calls it with `with_guides = true`, then the same insertion (paint index, `parent_for` at the final centre, `finish_creation`), then puts the armed tool back as it was before the drop (`finish_creation` disarms it).

Why the guides on a drop and not on a click: the coordinator asked that a drop snap "to the grid and the smart guides" and that the preview show "the same snapping feedback as a placement"; a ghost moving with the pointer is where guides make sense, and what the ghost shows must be what the drop gives. Adding guides to the click would change an existing behaviour nobody asked to change; it is left out.

**Deliberate difference, for the owner to review:** after this change a drop snaps to the alignment guides and a click placement at the same point does not. The coordinator accepted it on 2026-12-26 (the drop follows the issue's decision, the click is left as it is); the owner decides after the run whether the click should gain the guides too (a separate change) or the drop lose them. Decision 0153 records it in the same words.

### D3. Three core inputs and one session gesture

- `PaletteDrag { kind, x, y, mods, t }`: the pointer, in board screen pixels, is over the board with a tile dragged. From `Idle` (or an earlier `Dropping`) the gesture becomes `Gesture::Dropping { kind, box, guides }` with the box of `creation_box(kind, screen_to_doc(x, y), true)`. Any other running gesture: ignored.
- `PaletteDrop { kind, x, y, mods, t }`: `drop_shape` at the point (also accepted from `Idle`, so that a drop with no move over the board still lands where it is released), gesture back to `Idle`.
- `PaletteDragEnd { t }`: the pointer left the board, Escape, or a release outside the board: `Dropping` becomes `Idle`, nothing recorded. `cancel_gesture` (Escape through `KeyDown`) also ends a `Dropping` without disarming the tool.

The delta gains `drop_ghost: Option<DropGhost { kind, x, y, w, h }>` (document units, from `Dropping`), and `guides` reads the guides of `Dropping` as it reads those of `Translating`. Like the guides, the ghost is session view data: never stored, never in a patch, never in the history. The inputs travel in the event log like every input, so a recorded session replays the drop.

Alternatives: computing the ghost and the drop in TypeScript would duplicate the placement, the magnet, the guides and the Base placement, which the layering forbids; sending `SetTool` then a synthetic press and release would disarm the tool and would not show a ghost. Rejected.

### D4. The page: a pure drag controller, the palette, the gateway

- `src/app/palette/drag.ts` (new, no React, no core import): `PaletteDragController` with `press(kind, pointer)`, `move(pointer)`, `release(pointer)`, `escape()` and the callbacks `onMove(kind, client, mods)`, `onLeave()`, `onDrop(kind, client, mods)`, `onCancel()`. It ignores a `pointerType` of `touch`, starts a drag at the distance it is given (the core's), reports whether the click that follows must be swallowed. Unit-tested with Vitest (the touch and pen scenarios, the threshold, Escape).
- `Palette.tsx`: a tile gets `onPointerDown` (button 0), `setPointerCapture` so that moves and the release outside the window still arrive, `onPointerMove`, `onPointerUp`, `onLostPointerCapture` (cancel), and a capture-phase `onClickCapture` that swallows the click after a drag (with the pointer captured, the release fires a click on the tile, which would arm the tool). While dragging, a window `keydown` listener in the capture phase handles Escape and stops it, so the core's Escape does not also disarm the tool or clear the selection. Command buttons get none of this.
- `BoardPage.tsx` gives the palette the drag distance (`BoardGateway.dragDistance()`, read from a function the binding exports from the core constant, so the page never repeats it) and maps the callbacks to the gateway.
- `BoardGateway.paletteDrag(kind, clientX, clientY, mods)`, `paletteDrop(...)`, `paletteDragEnd()`: the gateway converts client to board coordinates and decides **over the board** with `document.elementFromPoint`: the point is over the board when the topmost element there is inside the board's root and is not inside a toolbar, a panel, a dialog or the palette. Over the board it sends `PaletteDrag`; elsewhere it sends `PaletteDragEnd` once (no ghost); a release over the board sends `PaletteDrop`, elsewhere `PaletteDragEnd`. A release while the board is read-only (lost connection, reader) sends `PaletteDragEnd`.
- Performance: the drag path renders no React component per pointer move. The controller keeps its state in plain fields (the palette holds it in a ref), `BoardPage.tsx` sets no state on `onMove`, and the ghost and the guides are drawn imperatively by `scene.ts` from the delta, like the guides of a move. Only the start and the end of a drag may render (the `copy` cursor). Scenario "Dragging a tile does not render the board page" (the `renders()` reader of the e2e hook) and the `chromium-fluidity` measures check it.
- Layering: `src/app/palette/` takes no value from `src/core-pkg` or `src/app/collab/` and makes no network call (a block of `src/layering.test.ts`, task 3.5); every rule (placement, magnet, guides, Base placement, parent, offer check) stays in `board-core`, reached only through the gateway; online, the drop's `Op::Create` leaves by the existing patch path of `BoardGateway`, no new message.
- `scene.ts`: a `dropGhost` layer (`data-testid="drop-ghost"`, `pointer-events: none`, opacity 0.5) in camera space above the shapes and below the guides, drawn from `delta.dropGhost` with the drawing function of a shape of that kind (`figure.ts`, `avatarLayer` for an avatar, the badge and star drawings), so the ghost cannot disagree with the shape or its tile. A cursor `copy` on the board while dragging.

### D5. Online

A drop is one `Op::Create` step, so the existing patch path sends it and the server validates it like any creation: a guest's creation on a page not shared with it is refused, and the page gets the board back (spec `live-sync`, "A refused patch gives its sender the board back"). No server change. Readers never see a palette. Presence: no pointer is relayed during the drag (Non-Goals).

### D6. Touch and pen

The controller ignores touch pointers entirely: the tap of a finger is still the `click` of the tile and arms the tool. A pen behaves as a mouse. The "finger" and "pen" scenarios are unit tests of the controller: Playwright's Chromium makes a page with touch emulation a coarse-pointer device, which the page classes as a tablet and gives no palette (`src/app/touch/device.ts`), so a finger on a palette tile cannot be reproduced end to end there.

### D7. Shell and HostAdapter

Nothing of this change depends on the shell: no file, no dialog, no menu, no clipboard. No `HostAdapter` change; the desktop app runs the same page, and its pointer capture is Chromium's. A desktop smoke test (`e2e-desktop/palette-drag.spec.ts`) checks a drop and its undo in Electron, because the gesture is shared with the board's own pointer handling.

### D8. Not affected

`board-model` (no new kind or field), `board-file` and the `.ttufx` format, `board-server`, the agent commands and the MCP server (they create through commands, not through inputs), the replay fixtures (no recorded session changes).

## Risks / Trade-offs

- [Pointer capture and the click] The click after a captured release could arm the tool → the controller tells the palette to swallow it; an e2e scenario ("A drag keeps the armed tool", "A tile dropped on the board creates its element": no tool armed after the drop) proves it.
- [Escape reaching the core] The window listener must run before the board's keyboard handler → capture phase and `stopPropagation`; scenario "Escape cancels the drag" checks the tool and the selection.
- [Base placement per move] `placement::place` runs at each `PaletteDrag` of a Base; it already runs per click and per Base move, and a page holds few Bases. Acceptable.
- [Guides on a drop, not on a click] Two placements that differ only by the guides: documented here and in decision 0153 for the owner's review.
- [Release outside the window] Browsers deliver the captured `pointerup` with coordinates outside the viewport; the gateway's over-the-board test answers no there. Covered by an e2e scenario.

## Choices made without the owner (2026-12-26, batch rule: no questions)

- The "sub-palettes that place an element" of the coordinator's decision are the tiles of the left palette: no floating palette places an element (Context, D1).
- The drop applies the alignment guides, the click keeps not applying them (D2).
- A drop opens the text of a kind that opens on creation (Post-it, Text), as a click placement does.
- No edge scrolling, no ghost for the other participants (Non-Goals).
- The touch and pen scenarios are unit tests of the drag controller (D6).

## Apply notes (2026-12-26)

- The controller has three callbacks (`onMove`, `onDrop`, `onCancel`): leaving the board is decided by the gateway at each move (`PaletteDragEnd` once when the point is no longer over the board), so no `onLeave` is needed.
- The tile handlers live in a hook, `src/app/useTileDrag.ts` (task 5.4), outside `src/app/palette/`, which stays pure logic with no React.
- `IconButton` now composes a caller's `onPointerDown` with the one that hides its tooltip (before, a caller's handler replaced it).
- The click is also swallowed after a cancel (Escape, lost capture), since the captured release still fires a click on the tile; a release that fires no click clears the flag in the next task, so a later keyboard activation is never swallowed.
- A kind whose figure paints nothing has a dashed outline of its box for a ghost.
- The e2e helper brings the tile into view first: the palette scrolls when it is taller than the window.
- The screens' declarations and capture (task 7.1b) live under `e2e/`, which the history check counts as tests: that commit is a `test` commit carrying the green of 7.1.

# Proposal

## Why

A shape can only be dragged, a region drawn or a connector stretched as far as the current view: to reach a place off screen the user must release, pan, and start again, which breaks one gesture into several and several undo steps. The owner decided (issue #366, 2026-12-14) that the board scrolls by itself while a mouse or pen drag nears the edge of the visible board area, as draw.io and Miro do.

## What Changes

- While the user drags with the mouse or a pen, the board scrolls by itself when the pointer is within 32 screen pixels of the edge of the board area (the area to the right of the palette column, not the window), faster the deeper the pointer is in that band, up to a cap; a pointer beyond the edge of the area scrolls at the cap.
- The gestures concerned: moving shapes (a Base with its members included), the Alt drag duplicate, the rectangle and the lasso selection, drawing a connector from a connection handle, moving a connector end, and resizing. Rotating, panning with the Hand (Space, middle button, Hand tool), a free shape drawn by a drag of its tool, the text box handles and the label of a connector do not scroll.
- While the board scrolls, the gesture goes on as if the pointer moved in the document: the dragged shapes, the copies, the rectangle, the lasso, the connector and the resized shape follow; the magnet and the guides keep working.
- The scroll stops when the pointer leaves the band towards the inside, at the release, on Escape and when the browser cancels the pointer.
- The gesture stays one undo step, its scroll included; the scroll is camera state, never a step, and undo and redo do not move the camera.
- A finger (touch pointer) never scrolls the board this way (`touch-input` unchanged), and a presentation keeps its read-only board.
- The page drives the frames: the core has no clock. Each frame is a recorded `setCamera` input followed by a recorded `pointerMove` at the same screen point, so a session replays without a browser and the parity fixtures stay valid. The core tells the page, in each delta, whether the running gesture may scroll.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-interaction`: three ADDED requirements — dragging near the edge of the board area scrolls the board; the gesture follows the pointer while the board scrolls; an edge scroll is camera state inside the one undo step of its gesture.

`connectors` and `shape-resize` keep their requirements: the scenarios for drawing a connector, moving an end and resizing near the edge live in the `board-interaction` requirements, which name those gestures.

## Impact

- `crates/board-core`: a new session field of the delta (`edge_scroll`), true while a gesture that may scroll runs past its drag threshold. No new input, no change of the document, of the history or of a patch.
- `src/app/board/edgeScroll.ts` (new, pure): the scroll step of a frame from the pointer and the board area. `src/app/board/gateway.ts`: the frame loop, started and stopped by the pointer events and the delta, sending recorded `setCamera` and `pointerMove` inputs.
- Tests: Rust tests of the delta field, a Vitest test of the step, a new e2e file `e2e/drag-edge-scroll.spec.ts`.
- No HostAdapter, shell, server, codec or file format change. No visible element is added.

# Proposal

## Why

`connectors-model` gave the connector its model, its routes and its following, but a user still cannot draw one: connectors only come from a document, a file or the clipboard. The owner decided on 2026-11-04 (issue #144) how they are drawn and edited: round connection handles on a selected element, a drag from a handle that snaps onto the handle of another element, and end handles that detach and re-attach the ends of a selected connector. Connectors stay a free annotation layer outside the unFIX norm (V9, `unfix/02-lire-le-schema.md`), assumed by the owner and shown with no warning.

## What Changes

- **Connection handles**: when exactly one connectable element is selected (the list of `connectors-model`) and no gesture runs, four round handles appear just outside the middle of each side, at its anchors, 14 screen pixels outward along the turned outward direction of each anchor: discs 10 screen pixels wide, medium blue `#2f80ed` with a thin white ring, the size and the distance in screen pixels whatever the zoom. They turn with a turned element. No handle on a multiple selection, on a group, on the small markers (a Base drawn as a marker, the avatars, the stars, the lifecycle badges, the teaming options), on the legend or on a connector, nor while the text is open, while a creation tool is armed or during a drag. Hovering an element that is not selected shows nothing. The handles are not in the document and not in an export.
- **Separate from the resize handles**: the eight resize handles keep their place and their meaning (decision 0022); a press on a resize handle still resizes, a press on a connection handle draws, and wins over the element under it whatever the modifiers. The rotation handle wins over a connection handle where they overlap.
- **Drawing**: a press on a connection handle and a drag of 4 screen pixels or more creates a connector (elbow route, default look) attached at that anchor; its other end follows the pointer with a live route. During the drag the handles of every connectable element under the pointer light up; a release within **16 screen pixels** of one of them attaches the end there (the nearest wins, the same element allowed), anywhere else the end stays free at the pointer. The new connector goes on top of the free stack and is selected. A click on a handle draws nothing. Escape cancels. One gesture is one undo step.
- **Editing the ends**: a press on an end handle of a selected connector and a drag detaches that end, which follows the pointer with the same lighting, snapping and live route, and attaches it on a release near a handle or leaves it free elsewhere. An end never attaches to the anchor the other end holds. One gesture is one undo step; Escape gives the end back.
- **No rule moves an element**: no non-overlap clamp, magnet or guide applies to a connector end; drawing or moving an end never moves or resizes an element.
- **No keyboard drawing** in this version (the board content is not exposed to screen readers, as decided for the batch).
- **Replay and fluidity**: a recorded session that draws and edits connectors replays natively; drawing a connector across the baseline document keeps the 8 ms p95 budget.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `connectors`: added "A selected element shows four connection handles", "Dragging a connection handle draws a connector", "An end snaps to the connection handle of an element", "Dragging an end of a selected connector detaches and attaches it", "Drawing a connector and moving an end are one undo step each", "A session that draws connectors replays without a browser", "Drawing a connector keeps the board fluid"; modified "The connector is a free element of the table", "Each end of a connector is free or attached at an anchor", "Moving a connector moves its free ends only", "A selected connector shows a handle on each end" and "Every change of a connector is one undo step" (their forward references to this change become the rules it adds; every scenario name is kept).
- `board-interaction`: added "A press on a connection handle draws a connector" (the press wins over the shape under it and over the modifiers, the 4 pixel threshold, Escape, no handle on hover, no clamp moves a Base).
- `shape-resize`: added "The resize handles keep their place beside the connection handles".
- `rotation`: added "The connection handles turn with the element".
- `selection-composition`: added "The connection handles are for one element alone".

## Impact

- Core (`crates/board-core`): pure functions in `connectors.rs` (the point of a connection handle, the snap target); a new gesture `Connecting` in the editor (`editor_connectors.rs` or a new `editor_connect.rs`): the press on a connection handle or an end handle, the threshold, the creation, the snap, Escape, the history entry; the press order in `pointer_down`; a new session view field of the delta, the connection handles to draw.
- Model (`crates/board-model`): nothing new (the connector, its ends and anchors exist).
- Page: the drawing of the connection handles in the selection layer of `scene.ts` (a layer beside the end handles), hidden from screen readers; no new user text, so no i18n change.
- Tests: `cargo test` (handle points, snap, gesture, undo, replay), Playwright (`e2e/connectors.spec.ts` and the scenarios of the modified specs in their files), a fluidity case in `e2e/fluidity.spec.ts`, a recorded parity fixture `connectors-draw.json`. The gate runs with `--desktop` (a new pointer gesture shared with selection and resize).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; the file format is unchanged.
- Docs: decision record `docs/decisions/0075-connectors-draw.md` and its row.

# Proposal

## Why

A right-angle (elbow) connector today is a pure function of its two ends: the user cannot move its middle segment out of the way of a shape, give it a detour or route it around a group. Workshop boards need hand-shaped right-angle lines as much as hand-shaped curves (issue #354, part of #342). `edit-bezier-connectors` (archived) set the path-editing interaction for curves; this change applies the same interaction to the elbow route and keeps every segment horizontal or vertical.

## What Changes

- A single selected, unlocked right-angle connector that the user may edit shows its **interior points** (its elbows and the points the user inserted) and a **segment handle** at the middle of each segment, besides its two end handles. Dragging an elbow moves its two segments with it; dragging a segment handle moves that segment perpendicular to itself. The route stays orthogonal: a segment that meets an end it cannot move gets a new corner there, and an attached end is always left along its direction.
- **Alt/Option-click** on the line of that connector inserts a point on the segment without changing the drawn route; moving an inserted point makes an orthogonal detour through it. **Alt/Option-Shift-click** on an interior point removes it: its two neighbours are joined orthogonally, and the route is simplified without dropping a point the user inserted.
- A right-angle connector that has been reshaped holds a **manual route**, saved in the file (`waypoints` of the `connector` field, the interior points of the route; format version unchanged), carried by copy, paste, duplicate, Alt-drag of other shapes, page duplication and online patches. Files without it open with the automatic elbow route as before.
- The manual route is used for the drawing, the hit test, the arrowheads, the label, the box and the exports. Its ends keep following the shapes they are attached to: the point next to a moved end slides to stay in line with it; the interior points move with the connector when the connector itself is moved or carried by a Base.
- The **Reset path** button, the **path palette** rule (another route drops the manual data; the same route changes nothing), the **shortcut reminder** at the bottom of the board, the Alt rules of `board-interaction` (an Alt drag on a connector never duplicates it) and the **undo** rules (one step per completed insertion, removal, drag or reset; Escape cancels a drag) of `edit-bezier-connectors` apply to the right-angle route unchanged.
- The online server keeps the `waypoints` of a connector and, as for the curve's `path`, drops unreadable, empty or non-orthogonal waypoints with the lenient reading of the file and applies the rest of the patch (no new error code).
- The straight route stays one segment; the automatic elbow route of a connector with no manual route is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `connectors`: path editing of a right-angle connector (points, segment handles, orthogonal drags and detours, insertion, removal and simplification, manual route used everywhere the route is, attachments kept, Reset path and route switch extended, travel through copy, page duplication and online patches).
- `board-interaction`: the Alt click and Alt Shift click of path editing also act on a selected right-angle connector.
- `document-file`: the `waypoints` of a connector are written and read; unreadable, misplaced or non-orthogonal waypoints open as the automatic route.
- `clipboard`: a copied right-angle connector keeps its manual route.
- `undo-redo`: each right-angle path gesture is one undo step; a canceled drag leaves no step.
- `export`: an edited right-angle connector is exported as drawn.

## Impact

- `crates/board-model`: a new optional `waypoints` field of `Connector` (Tsify types regenerated), its lenient reading, an orthogonality check inside that reading, so the file and the server drop the same lists.
- `crates/board-core`: `connectors::route_with_path` reads the waypoints of an elbow; a new `editor_connector_elbow.rs` (point drag, segment drag, detour, insertion, removal, simplification, end stubs); the follow rule of attached ends; `pathHandles` gains segment handles; Reset path, route switch, moves, copy and page duplication extended.
- `crates/board-file`, `crates/board-io`: round trip through the codec (no format version change, tests only).
- `crates/board-server`: no code (the patches are parsed into `board_model` types, so the lenient reading applies); relay tests for keeping and dropping.
- Page: `src/app/board/scene.ts` (segment handles, `data-part="path-segment"`), `ConnectorStyleToolbar.tsx` (Reset path shown for a manual elbow route), the reminder reused as is; no new words in `src/i18n/`. The segment handle under the label moves beside the label's cut, and the label wins a press over it.
- Agent CLI and skill: the `connector` schema gains the optional field (generated); no new command.

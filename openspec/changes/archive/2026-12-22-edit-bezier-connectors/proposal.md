# Proposal

## Why

A curve connector today is a pure function of its two ends: the user cannot bend it around a shape, give it a wider arc or route it through a point. Workshop boards need hand-shaped curves (issue #344, part of #342), and the gesture rules set here are the base the orthogonal (right angle) path editing will reuse.

## What Changes

- A single selected, unlocked curve connector that the user may edit shows its **interior knots** and the **Bézier control handles** of its curve, besides its two end handles. Dragging a knot or a control handle reshapes the curve; every interior knot is a **smooth** join (its two handles stay collinear). Sharp joins are out of scope.
- **Alt/Option-click** on the line of that connector inserts a knot at the clicked point without changing the drawn curve. **Alt/Option-Shift-click** on an interior knot removes it. The end handles keep their attach and detach gesture.
- A curve that has been reshaped holds a **manual path**, saved in the file (`path` of the `connector` field, format version unchanged), carried by copy, paste, duplicate, Alt-drag of other shapes, page duplication and online patches. Files without it open with the automatic curve as before.
- The manual path is used for the drawing, the hit test, the arrowheads, the label, the box and the exports. Its ends still follow the shapes they are attached to; its interior knots move with the connector when the connector itself is moved.
- A **Reset path** button of the connector style bar gives the automatic curve back. Choosing another path in the path palette gives the automatic route of that path and drops the manual path; undo gives both back.
- A short, localized **shortcut reminder** at the bottom of the board while a connector path is being edited.
- **BREAKING (gesture)**: an Alt/Option drag that starts on a connector no longer duplicates it; it moves the connector as a drag without Alt does. An Alt drag on another shape still duplicates (with the connectors of the selection), and the duplicate shortcut, copy and paste still copy connectors.
- One undo step per completed insertion, removal, drag or reset; Escape cancels a running drag of a knot or a handle.
- The straight route stays one segment and the elbow route is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `connectors`: path editing of a curve connector (knots, control handles, smooth joins, insertion, removal, Reset path, shortcut reminder, manual path used everywhere the curve is, attachments kept, route switch, travel through copy, page duplication and online patches).
- `board-interaction`: the Alt drag duplicates no connector pressed directly; an Alt click on the selected curve connector inserts a knot.
- `document-file`: the `path` of a connector is written and read, invalid paths open as the automatic curve.
- `clipboard`: a copied curve keeps its manual path.
- `undo-redo`: each path editing gesture and the reset are one undo step; a canceled drag leaves no step.
- `export`: an edited curve is exported as drawn.

## Impact

- `crates/board-model`: a new optional `path` field of `Connector` (Tsify types regenerated), its lenient reading, and the patch module that carries it.
- `crates/board-core`: the composite curve geometry in `connectors.rs` (route, flattening, bounds, label, insertion by de Casteljau split), the knot and handle gestures, the Alt rules, Reset path, route switch, moves, copy and page duplication.
- `crates/board-file`, `crates/board-io`: round trip through the codec (no format version change). `crates/board-server`: accepts and relays the field through `board_model::patch::apply`; no new server rule.
- Page: `src/app/board/connector.ts`, `arrowheads.ts`, `scene.ts` (knots, handles, their test ids), `ConnectorStyleToolbar.tsx` (Reset path), a hint at the bottom of the board, `src/i18n/` (en, fr), export through the existing drawing path.
- Agent CLI and skill: the `connector` schema gains the optional field (generated); no new command.

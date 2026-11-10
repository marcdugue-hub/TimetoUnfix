# Proposal

## Why

`connectors-model` and `connectors-draw` gave the board connectors that a user draws and edits, but every connector is a black, solid, right-angle line with no arrowhead, and nothing can change that: a workshop board needs a red dashed dependency, an arrow that says who feeds whom, a curve that reads as a loose relation. The owner decided on 2026-11-04 (issue #145) the edit bar that styles connectors, now that the shared color palette (`colors-palette`), the shared stroke styles (`shape-style`) and the connectors (`connectors-draw`) are in place. Connectors stay a free annotation layer outside the unFIX norm (V9, `unfix/02-lire-le-schema.md`), with no warning.

## What Changes

- **A connector style bar**, the same kind of floating toolbar as the shape style bar of `shape-style` (same placement, secondary palettes and keyboard rules), shown when the selection holds **only connectors**, one or several (members of a selected group included). It holds: the line color, the dash style, the start arrowhead, the end arrowhead and the path (route) of the line.
- **Line color**: the fifteen swatches of the shared palette (three neutrals and the twelve strong tones), no light tone. Default black; choosing black removes the field.
- **Dash style**: solid (default), dashed and dotted, from the **same constant** as the outlines of the free shapes (`STROKE_STYLES` of `src/app/board/strokes.ts`, created by `shape-style`), so both offer the same three styles drawn the same way.
- **Arrowheads, one choice per end**: none, open arrow (two strokes), filled triangle, filled circle, filled diamond. **Default: no head at the start, an open arrow at the end.** A head is drawn along the direction of the first or the last segment (the tangent of a curve), its size scales with the line width, it is drawn in the exports, and it is **not** part of the hit band. **BREAKING (drawing only)**: a connector that holds no head field, including every connector saved since `connectors-model`, is now drawn with an open arrow at its end.
- **Path**: a three-way choice, **right angle** (the elbow route of `connectors-model`, default), **straight** and a new **curve**: a cubic Bezier whose control points leave each attached end perpendicular to its side (the turned outward direction of the anchor), at a distance of half the distance between the two ends, clamped between 20 and 200 document units, a free end pulling towards the other end. Deterministic, it follows its elements live as the other routes do; the hit test, the box of the connector, the arrowhead direction, the SVG and PNG exports, and the label of the later `connector-label` change all use this one curve.
- **Thickness is not editable**: it stays 2 document units (a width read from a file is still kept and drawn).
- **Every choice applies to every connector of the selection** and is **one undo step**; the value every connector already holds adds no step. Saved in the file as optional fields with these defaults (`startHead`, `endHead` in the `connector` field, the new route word `curve`; older files read unchanged, the format version stays 2), kept by copy, paste and duplicate, drawn in the exports.
- Accessible names, tooltips and keyboard operation, in French and English.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `connectors`: modified "A connector is drawn black, 2 wide and solid by default" (the default heads, the line read with its heads), "A selected connector shows a handle on each end" (a connector now shows the connector style bar, still no shape toolbar), "Every change of a connector is one undo step" (the choices of the bar); added "Selecting connectors shows the connector style bar", "The line color of a connector is chosen among the fifteen swatches", "The dash style of a connector is solid, dashed or dotted", "Each end of a connector takes an arrowhead", "An arrowhead follows the line and its width", "The path of a connector is right angle, straight or curve", "The curve route leaves each anchor perpendicular to its side", "The connector style bar applies to every connector of the selection", "Every connector style choice is one undo step", "The style of a connector is copied, saved and opened with it".
- `shape-toolbar`: "Every sub-menu of a toolbar opens in a secondary palette" (the sub-menus of the connector style bar, `head-palette` and `route-palette`) and "The color palette holds three neutrals and twelve hues in a strong and a light tone" (the line color picker of a connector, which shows no light tone).
- `export`: modified "The connectors are in the file" (heads and curves, the export box holds the heads); added "Every style of a connector is exported as drawn".
- `document-file`: "A connector travels in the file" (the `startHead` and `endHead` fields, the route word `curve`). Not in the list of the brief: its text names the two route words and the fields of the `connector` field (design D11).
- `i18n`: added "The connector style bar is named in both languages". Not in the list of the brief: every new name needs its key in both dictionaries (design D11).

## Impact

- Model (`crates/board-model`): `Route::Curve` (`curve`), a new enum `Head` (`none`, `arrow`, `triangle`, `circle`, `diamond`), `Connector.start_head` and `Connector.end_head` (`startHead`, `endHead`), each written only when it differs from its default and read leniently.
- Core (`crates/board-core`): the curve in `connectors.rs` (control points, the exact box, a flattening for the hit test, the point at a parameter for `connector-label`); `EndGeom` gains the exact outward direction of an attached end; the settle, the hit test and the box read the curve; one new input `SetConnectorStyle` applied to every selected connector as one history entry (a new `editor_connector_style.rs`).
- Page: a new `ConnectorStyleToolbar.tsx` (reusing `ColorPalette`, the dash palette of `ShapeStyleToolbar.tsx`, `SubPalette`, `placeStyleBar`), a `ConnectorStyleSession` in `gateway.ts`, a new pure module `src/app/board/arrowheads.ts` (the head shapes in multiples of the width), `connector.ts` (the `C` path of a curve, the heads), `scene.ts` (the heads in the content key), the export box (`src/app/export/box.ts` reach of the heads), names in `src/i18n/en.ts` and `fr.ts`.
- Tests: `cargo test` (model, codec, core), Vitest (heads, curve path, session values, dictionaries), Playwright (a new `e2e/connector-style.spec.ts`; scenarios of the modified specs in `connectors.spec.ts`, `shape-toolbar.spec.ts`, `export.spec.ts`, `document-file.spec.ts`, `i18n.spec.ts`).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; the format version stays 2. Not touchy: the desktop smoke is skipped. The parity fixtures replay unchanged.
- Docs: decision record `docs/decisions/0076-connector-style.md` (next free number) and its row.

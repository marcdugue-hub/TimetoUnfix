# Proposal

## Why

The four free shapes of `shapes-core` hold style fields (stroke, fill, width, dash, corner radius) that no control sets: every oval, rectangle, diamond and triangle is black on white and solid. A workshop board needs a red warning triangle, a dashed zone, a light blue box, a transparent frame around a group of elements. The owner decided on 2026-11-04 (issue #142) the edit bar that sets them, now that the shared color palette (`colors-palette`) and the free shapes (`shapes-core`) are in place.

## What Changes

- **A shape style bar**, the same kind of floating toolbar as the Base and Post-it ones (same placement, palettes and keyboard rules), shown when the selection holds **only free shapes**, one or several (members of a selected group included). It holds: stroke color, fill color and a no fill switch, thickness, stroke style, the corner radius slider (only when the selection holds a rectangle), and the reset button of a moved text box (only for one free shape that carries one).
- **Stroke color**: the fifteen swatches of the shared palette (neutrals and strong tones). **Fill color**: the same fifteen plus the twelve light tones (the light block of `colors-palette`, asked for the first time). Defaults: black stroke, white fill; choosing the default removes the field.
- **No fill**: a switch beside the fill color. A shape with no fill is transparent, keeps its fill color for when the switch is turned off, casts the shadow of its outline only, and is **hit by its outline only** (a band of about 8 screen pixels), so the elements behind it stay selectable; a rectangle or lasso wholly inside it leaves it out. Stored in a new optional `noFill` field.
- **Thickness**: thin 1.5, medium 3 (default), thick 5, in **document units**. **BREAKING (drawing only)**: the outline of a free shape now follows the zoom, and the default width becomes 3 instead of the 2 screen pixels of `shapes-core`.
- **Stroke style**: solid, dashed (10 on, 6 off) and dotted (1 on, 4 off, round ends), in multiples of the width, held in **one constant** that the connectors of `connector-style` will reuse. **BREAKING (drawing only)**: replaces the editor patterns of `shapes-core` (`3w 2w` and `0 2w`).
- **Corner radius of the rectangle**: a native range slider from 0 to 32 with its value shown, **4 by default** (was 0 in `shapes-core`: **BREAKING (drawing only)**, a rectangle with no `radius` field now has rounded corners), 0 allowed, capped at half of the smaller side when drawn. A drag of the slider is one undo step; the corners follow the thumb live.
- **Every choice applies to every free shape of the selection** (the radius to its rectangles only) and is **one undo step**; the value every shape already holds adds no step. Saved in the file, copied, duplicated and pasted with the shape, drawn in the SVG and PNG exports.
- Names, tooltips and keyboard operation in French and English.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shapes`: "The four free shapes are four kinds of one table" (the rectangle has rounded corners), "A free shape is drawn black on white by default" (new defaults, document units, no fill, the radius cap), "A free shape is hit on its whole filled figure" (a shape with a fill), "Every gesture on a free shape is one undo step" (the choices of the bar), "A free shape is copied, pasted, duplicated, saved and opened whole" (no fill, scenarios for the style); added "Selecting free shapes shows the shape style bar", "The stroke color is chosen among the fifteen swatches", "The fill color is chosen among the swatches and the light tones", "No fill makes a free shape transparent", "The thickness is chosen among three levels", "The stroke style is solid, dashed or dotted", "The corner radius of a rectangle is set with a slider", "The style bar applies to every free shape of the selection", "Every style change is one undo step".
- `shape-toolbar` (it holds the shared palette, there is no `colors` capability): "The color palette holds three neutrals and twelve hues in a strong and a light tone" (the fill picker of a free shape asks for the light block) and "Every sub-menu of a toolbar opens in a secondary palette" (the four sub-menus of the bar, `thickness-palette` and `dash-palette`).
- `export`: added "Every style of a free shape is exported as drawn".
- `document-file`: "The style of a free shape travels in the file" (the `noFill` field, widths in document units, the new defaults). Not in the list of the brief: its text holds the old defaults (design D12).
- `shape-definitions`: "Every kind has a definition" (the default width 3 and the default radius 4 of the rectangle in the rows). Not in the list of the brief, same reason.
- `text-box`: "A shape with a text box offers to reset it" and "A free shape has the text box of a label" (the reset button in the bar, which `shapes-core` deferred to this change). Not in the list of the brief, same reason.
- `i18n`: added "The shape style bar is named in both languages".

`text-style` gets no delta: the brief names it only as the fallback when no palette capability exists, and the palette lives in `shape-toolbar`.

## Impact

- Model (`crates/board-model`): `Shape.no_fill` (`noFill`, written only when true); the four rows get `style.stroke_width = 3.0`; `DrawSpec` gains `radius`, the default corner radius (4 for the rectangle, 0 for the others).
- Codec (`crates/board-file`): `noFill` read tolerantly; no other change (the five other fields exist).
- Core (`crates/board-core`): one new input `SetShapeStyle` (a change, a preview flag) for every selected free shape, one history entry, a live preview for the slider recorded as one entry at its commit; the hit test and the brush read `no_fill` for a kind with a `draw` part (outline band).
- Page: a new `ShapeStyleToolbar.tsx` (with `ThicknessPalette` and `DashPalette`), a `ShapeStyleSession` in `gateway.ts`, a new pure module `src/app/board/strokes.ts` (the shared stroke style constant and the dash array), `figure.ts` / `shapes.ts` (document-unit width, no fill, capped radius), `BoardPage.tsx` (placement beside the composition palette), `ColorPalette` with `light` for the fill, names in `src/i18n/en.ts` and `fr.ts`.
- Tests: `cargo test` (model, codec, core), Vitest (strokes constant, figure attributes, radius cap, session, dictionaries), Playwright (a new `e2e/shape-style.spec.ts`; scenarios of the modified specs in `shapes.spec.ts`, `shape-toolbar.spec.ts`, `export.spec.ts`, `document-file.spec.ts`, `shape-definitions.spec.ts`, `text-box.spec.ts`, `i18n.spec.ts`).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; format version unchanged. Not touchy: the desktop smoke is skipped.
- Docs: decision record `docs/decisions/0073-shape-style.md` (next free number) and its row.

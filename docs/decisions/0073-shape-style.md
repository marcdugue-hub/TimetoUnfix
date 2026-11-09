# 0073 — The shape style bar of the free shapes

- **Date**: 2026-11-10
- **Status**: Accepted pending the owner's review (owner's brief of issue #142); see "To check by the owner"
- **Change**: `shape-style` (issue #142, UI batch 2026-11-05)
- **Builds on** the four free shapes of `shapes-core` (decision 0072), the shared colour palette of
  `colors-palette` (decision 0069) and the secondary palettes of `sub-palettes`.

## Context

`shapes-core` gave the free shapes five style fields (stroke, fill, width, dash, corner radius) that
no control set: every oval, rectangle, diamond and triangle was black on white and solid. The owner
decided on 2026-11-04 the edit bar that sets them, a transparent fill, three thicknesses, three
stroke styles shared with the coming connectors, and a corner radius slider.

## Decisions

1. **One bar for the free shapes (D8).** `ShapeStyleToolbar.tsx`, the same kind of floating toolbar
   as the Post-it one, shown when one or more shapes are selected and every one has a definition
   with a `draw` part (never a key), no gesture runs and no text is open; members of a selected
   group count. It holds, in order: the stroke colour, the fill colour and the no fill switch, the
   thickness and the line style buttons (each opening a secondary palette), the corner radius slider
   when the selection holds a rectangle, and the reset button of a moved text box for one shape that
   carries one. Placement is the pure `placeStyleBar` (`src/app/styleBarPlacement.ts`): above the
   box of the shapes, below it when there is no room, and below the box (or above the composition
   palette when there is no room below) when the composition palette is shown, so that the two never
   overlap. The gateway builds a `ShapeStyleSession` with the pure `shapeStyleValues`
   (`src/app/board/style-session.ts`).
2. **One command (D2).** `Input::SetShapeStyle { change: StyleChange, preview, t }`
   (`crates/board-core/src/editor_shape_style.rs`): a stroke, a fill, no fill, a width, a dash or a
   radius, applied to every selected free shape (the radius to the kinds that take one) as one
   history entry with one `Modify` per changed shape, nothing when no shape changes. A value equal
   to the default of the row removes the field, so the document holds only what differs. A fill
   turns no fill off in the same step (D10). A width or a radius that is not a number of 0 or more
   is ignored; the thickness levels and the slider range are constants of the page.
3. **Document units and new defaults (D6).** The outline of a free shape is no longer a screen width
   (`vector-effect` removed for a kind with a `draw` part): it follows the zoom, the export scale and
   the PNG raster. The rows hold the medium width 3; `DrawSpec.radius` gives the default corner
   radius, 4 for the rectangle, 0 for the others. The radius is capped at half of the smaller side
   when drawn (`freeShapeAttributes`); the stored value is kept. No migration: a file of
   `shapes-core` with no field is drawn 3 wide with rounded rectangle corners.
4. **One constant for the stroke styles (D7).** `STROKE_STYLES` in `src/app/board/strokes.ts`: solid
   (no pattern), dashed 10 on 6 off with flat ends, dotted 1 on 4 off with round ends, in multiples
   of the stroke width (`dashArray`): at the medium width, dashed is `30 18` and dotted `3 12`; at
   the thick width, dashed is `50 30`. It replaces the `3w 2w` and `0 2w` of `shapes-core`;
   `connector-style` will import it.
5. **No fill (D4, D5).** `Shape.no_fill`, written as `noFill` only when true and read leniently, the
   `fill` kept for when the switch is turned off. The figure paints no inside, so the shadow on the
   body is the shadow of the outline. The hit test reaches the shape by its outline only, within
   `max(4 screen pixels, half of the stroke width)`, and goes on to the shapes behind it; the brush
   touches it by its outline, as a Base.
6. **The slider (D3).** A native range from 0 to 32 by steps of 1 with its value in an `<output>`.
   Each `input` event sends a preview: the document and the drawing change with no history entry,
   and the core keeps the shapes as they were before the first preview (`Editor.style_preview`). The
   native `change` event (the release of a drag, a key press) commits: one entry from the kept
   shapes. Any other input finalises a pending preview as one entry.
7. **Marking a mixed selection (D9).** A control shows a value only when every selected shape shares
   it; a colour button shows the colour of the first selected shape, and `ColorPalette` takes an
   optional `marked` colour so that no swatch is pressed when the colours differ. The slider shows
   the radius of the first selected rectangle.
8. **Specs changed beyond the brief (D12).** `document-file` (the `noFill` field, the new defaults),
   `shape-definitions` (the width 3 and the radius 4 in the rows), `text-box` (the reset button in
   the bar) and `i18n` (the names of the bar).

## Choices made during apply

- The band of a transparent shape is `TRANSPARENT_BAND` (4 screen pixels on each side), next to the
  hit margin of 3 in `editor.rs`.
- The picture of the no fill switch and the sample lines of the thickness and the line style are
  drawn inline by the bar (a square crossed by a diagonal, a short line in the width or the
  pattern), so no pictogram is added to `assets/pictos/`.
- The bar is mounted after the composition palette in `BoardPage.tsx`, so that it reads the box of
  that palette once it is placed.
- The parity fixtures replay unchanged: no recorded session holds a free shape or the new input.

## To check by the owner

- The dash reading in multiples of the width (`30 18` and `3 12` at the medium width), and the look
  of the dotted line with round ends.
- The new defaults: a 3-wide outline in document units, and rounded rectangle corners of 4 for the
  rectangles saved during the day `shapes-core` was on `main`.
- The band of 8 screen pixels of a transparent shape, and its label, which is not a hit area.
- The placement of the bar below the shapes when the composition palette is shown.
- The pictures of the no fill switch and of the thickness and line style samples.

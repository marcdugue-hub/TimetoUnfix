# 0072 — Four free shapes: the oval, the rectangle, the diamond and the triangle

- **Date**: 2026-11-09
- **Status**: Accepted pending the owner's review (owner's brief of issue #141); see "To check by the owner"
- **Change**: `shapes-core` (issue #141, UI batch 2026-11-05)
- **Builds on** the free stack of `stacking-order` (decision 0070), the shadow of every element and
  the rotation of the image (decision 0071), the vertical alignment of `text-vertical-align` and the
  palette order of `palette-order`.

## Context

A workshop board needs more than unFIX symbols and notes: an oval to circle a topic, a box to frame
a zone, a diamond for a decision, a triangle for a warning. The owner decided on 2026-11-04 to add
four free shapes, drawn above every unFIX element, with their style fields set by a later change
(`shape-style`). They are not unFIX symbols: `unfix/` defines none of them and is not edited.

## Decisions

1. **Four rows, one family (D1).** `shapeOval`, `shapeRect`, `shapeDiamond`, `shapeTriangle`, after
   the free text in `crates/board-model/src/definitions.rs`, built by `free_shape()`:
   `Family::Shape`, the role `ANNOTATION` (contained like an image, contains nothing, no footprint),
   `FREE_LAYER` (100) with a former rank of 100, rotatable, the shadow, no legend heading.

   | Kind | Primitive | Default size | Shift proportion | Corner radius |
   |---|---|---|---|---|
   | Oval | `Ellipse` | 160 by 100 | 1 (a circle) | no |
   | Rectangle | `Rect` | 160 by 100 | 1 (a square) | yes |
   | Diamond | `Diamond` (vertices on the middles of the sides) | 140 by 100 | 1 (a square standing on a corner) | no |
   | Triangle | `Triangle` (apex up, isosceles) | 120 by 104 | 2/√3 (equilateral) | no |

   The minimum is 20 by 20. 104 rounds the 103.92 of an equilateral triangle of side 120.
2. **Two polygons (D2).** `diamond_polygon` and `triangle_polygon` in
   `crates/board-core/src/geometry.rs`, read by `kind_polygon`, so the hit test, the brush, the
   turned outline and the export box follow the figure; `polygonPoints` in
   `src/app/board/shapes.ts` draws them. The rectangle is hit by its box (a corner radius cuts a few
   units only).
3. **Data of a row (D3).** `ShapeDef.draw: Option<DrawSpec { ratio, corner_radius }>` says that the
   kind is drawn by a drag and which proportion Shift forces; `ShapeDef.tile_icon` names the
   pictogram of its tile; `TextSpec.area_share` gives the default text area as shares of the box.
4. **The style fields (D4).** Four optional fields of a shape beside `fill`: `stroke`, `strokeWidth`
   (a number of 0 or more), `dash` (`solid`, `dashed`, `dotted`) and `radius` (drawn by the
   rectangle only). Absent, the defaults of the row apply: `#000000`, `#ffffff`, 2 (the outline of a
   Crew, a width on the screen), solid, 0. They are written only when set and read with tolerance
   (a wrong value is dropped), so the format version does not change. `dashed` is `3w 2w`, `dotted`
   is `0 2w` with round caps. The fill of a free shape never darkens its outline.
5. **The drawing gesture (D5, D12).** A press with the tool of a kind with a `draw` part becomes a
   `Drawing` gesture at 4 screen pixels: the shape is inserted on top of its rank with no step and
   follows `drawn_box` (`crates/board-core/src/drawing.rs`): the box between the press and the
   pointer, never mirrored, grown to the minimum from the press corner, both corners on the grid with
   the magnet. The release sets the parent under the centre, records one `Create` step, disarms and
   selects. Escape removes the shape, gives the id counter back as it was at the press and disarms.
   A click still places the default size; a drag with any other tool still creates nothing.
6. **Shift forces the proportion (D6).** `Limits.shift_ratio` from the `draw` part: on a corner with
   Shift, the larger of the asked width and the asked height read in the proportion, from the
   opposite corner (the centre with Alt), in the frame of a turned shape. An edge ignores Shift. The
   other kinds keep Shift as it was (it keeps the ratio of the box). While drawing, Shift keeps only
   the press corner on the grid.
7. **The label (D7).** A label of 8 to 16, centred, black, middle by default, with the text box of
   `text-box`. Shares of the area: oval 0.1464 on each side (the inscribed rectangle of an ellipse),
   diamond 0.25 on each side, triangle top 0.5 and sides 0.25. `textbox::area_of` and `textArea()`
   apply the shares then the fixed insets.
8. **The palette (D8).** A Shapes group after the Facilitation tools, four tiles drawn as original
   outline pictograms (`assets/pictos/shape-*.svg`, MIT, rows in `assets/pictos/README.md`), named
   "Oval", "Rectangle", "Diamond", "Triangle" / "Ovale", "Rectangle", "Losange", "Triangle"; the
   group "Shapes" / "Formes". A free shape on the board carries the name of its kind as its tooltip
   and its accessible name. No toolbar for a selected free shape yet (`shape-style`).
9. **Specs changed beyond the brief (D13).** `shape-lifecycle` (a drag with the tool of a free shape
   draws it), `shape-resize` (Shift forces a proportion), `text-style` and `text-box` (the default
   alignment is the one of the kind), `stacking-order` (the free elements) and `document-file` (the
   four fields).

## Fluidity

Measured three times before and after (`e2e/fluidity.spec.ts`, p95 move / p95 draw, ms; median frame
16.7 ms for an idle frame of 16.7 ms in every case): free drag 0.8/0.3 before, 0.7/0.3 after; free
drag with every shadow 1.0/0.4 before, 0.9/0.4 after; free drag with free shapes 0.7/0.3; drawing a
shape 0.3/0.2. The budget (8 ms) holds.

## To check by the owner

- The default sizes, the minimum of 20 by 20, the label range 8 to 16 and the padding 4.
- The dash patterns (`3w 2w`, `0 2w`) that `shape-style` will offer.
- Shift forcing the proportion of a free shape on a resize, where it keeps the ratio of the other
  kinds.
- The four pictograms of the Shapes tiles.

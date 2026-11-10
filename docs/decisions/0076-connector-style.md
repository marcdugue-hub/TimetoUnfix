# 0076 — Connectors: the connector style bar, the arrowheads and the curve

- **Date**: 2026-11-10
- **Status**: Accepted pending the owner's review (owner's brief of issue #145); see "To check by the owner"
- **Change**: `connector-style` (issue #145, UI batch 2026-11-05)
- **Builds on** the connectors of `connectors-model` (decision 0074) and `connectors-draw` (decision
  0075), the shared color palette of `colors-palette` and the shape style bar and its stroke styles
  of `shape-style` (decision 0073).

## Context

Every connector was a black, solid, right-angle line with no arrowhead, and nothing could change
that. The owner decided on 2026-11-04 the edit bar that styles connectors: the line color, the dash
style, an arrowhead at each end and the path. Connectors stay a free annotation layer outside the
unFIX norm (V9, `unfix/02-lire-le-schema.md`).

## Decisions

1. **The bar.** A floating `connector-style-toolbar`, the same kind of bar as the shape style bar
   (placement by `placeStyleBar`, secondary palettes, keyboard), shown when one or more shapes are
   selected and every one is a connector by its primitive (members of a selected group included), no
   gesture runs (a drag, a rectangle or lasso, a resize, the drawing of a connector and the drag of
   an end, through the new delta flag `connecting`) and no text is open. It holds the line color,
   the dash style, the start and the end arrowheads and the path, and no thickness control: the
   width stays 2 (a width read from a file is kept and drawn). A connector and another shape show
   neither this bar nor the shape style bar.
2. **One command.** `SetConnectorStyle { change }` (`Stroke`, `Dash`, `StartHead`, `EndHead`,
   `Route`) applies to every selected connector as one history entry, nothing when the selection
   holds another shape or a gesture runs, no entry when nothing changes. A value equal to the
   default removes the field (Black, solid, no head at the start, the open arrow at the end). A path
   routes the connector again at once, so that the entry holds the new points and the box.
3. **The model.** `startHead` and `endHead` (`none`, `arrow`, `triangle`, `circle`, `diamond`) in
   the `connector` field, written only when they differ from the default of their end
   (`"endHead": "none"` is the explicit bare end), read leniently (an unknown word is the default);
   the route word `curve`. The color and the dash are the existing `stroke` and `dash` of the shape.
   The format version stays 2; an older build ignores the heads and reads `curve` as `elbow`.
4. **The default end arrow on connectors already saved (drawing only).** "No head at the start, an
   open arrow at the end" are the defaults of optional fields, and older files read unchanged: a
   connector saved before this change (no head field) is now drawn with an open arrow at its end. No
   file is rewritten; one choice of none removes it.
5. **The arrowheads.** One constant `ARROWHEADS` of the page, in multiples of the line width `w`: the
   open arrow and the triangle 5 `w` long and 2.5 `w` on each side, the circle of radius 2 `w` set
   2 `w` back so that it touches the end, the diamond 6 `w` long with its sides at 3 `w` and 2.5 `w`
   wide (10 by 10 at the width 2). A head is an SVG element after the line in the group of the
   connector (`data-part="head-start|head-end"`), so that the export draws it too, with its tip on
   the end point and pointing along the first or the last segment of nonzero length, or the tangent
   of a curve. Filled heads are filled and outlined in the line color with round joins (the round
   join covers the end of the line, so the line is not shortened); the open arrow is two strokes
   with round ends. Never dashed. The core does not know the heads: they are not part of the hit
   band. The box of an export is widened by `headReach(w)` = 3 `w` for a connector.
6. **The curve.** A cubic Bezier of four points written in `points` (the control polygon): the pull
   is half the distance between the ends clamped to 20..200 (`CURVE_PULL_MIN`, `CURVE_PULL_MAX` in
   `connectors.rs`); an attached end pulls along the exact turned outward direction of its anchor
   (`EndGeom.normal`), a free end towards the other end; both control points are the ends when the
   ends coincide. The hit test reads a flattening at 64 steps (`line_points`), the box of the shape
   is the exact box of the curve (`route_bounds`), `curve_point` gives the point at a parameter for
   `connector-label`. The page draws `M p0 C c1 c2 p3`.
7. **Copy, paste, duplicate, file.** The clipboard and the codec move the `connector` field whole, so
   the heads and the route travel with no code; the settle and the move keep the heads.
8. **Specs changed beyond the brief.** `document-file` ("A connector travels in the file" names the
   new fields and the route word) and `i18n` (every new name in both dictionaries), besides
   `connectors`, `shape-toolbar` and `export`. Nothing goes through the `HostAdapter`; not touchy,
   the desktop smoke is skipped; the parity fixtures replay unchanged.

## To check by the owner

- The pull of the curve (half the distance, 20 to 200).
- The head sizes (5 `w` by 5 `w` for the arrow and the triangle).
- The open arrow now drawn at the end of every connector saved before this change.

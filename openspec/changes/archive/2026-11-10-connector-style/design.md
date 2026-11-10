# Design

## Context

- See `proposal.md` for the owner's decisions (issue #145) and the scope; the requirements are in `specs/connectors/spec.md` and the deltas beside it.
- **The connector today** (`connectors-model`, decision 0074; `connectors-draw`, decision 0075): a row `connector` of `crates/board-model/src/definitions.rs` (family `Connector`, primitive `Connector`, role `LINE`, style black, width 2, no dash). `Shape.connector: Option<Connector>` holds `from`, `to` (`End { x, y, shape, anchor }`), `route: Route` (`Elbow` | `Straight`, always written, read leniently) and `points` (written, never trusted: the settle recomputes them). The line reads `stroke`, `strokeWidth` and `dash` from the shape, like a free shape.
- **Routing** (`crates/board-core/src/connectors.rs`): `route(start: &EndGeom, end: &EndGeom, kind) -> Vec<Pt>`; `EndGeom { point, dir: Option<Dir>, outline }` where `dir` is the nearest axis of the turned outward direction; `outward(rotation, anchor)` gives the exact turned vector. `editor_connectors.rs` `settled()` computes the route and sets the box of the shape to `polygon_bounds(points)`; the settle runs after every input.
- **Hit test** (`Editor::hit`, `HitArea::Line`): `distance_to_polyline(p, &c.points) <= max(LINE_BAND / zoom, width / 2)`. **Brush**: a region takes a connector when it holds the first and the last point.
- **Drawing** (`src/app/board/connector.ts`): `connectorPath(points, origin)` (`M … L …`) and `connectorAttributes(def, style)` (stroke, width, `fill: none`, miter joins, `dashArray` of `strokes.ts`). `scene.ts` draws one `path` (`data-part="line"`), with a content key that holds the points and the three style fields. The export draws through the same scene path; its box is `exportBox(parts)` (`src/app/export/box.ts`), the box of each shape plus a margin of 32.
- **The shape style bar** (`shape-style`, decision 0073): `ShapeStyleToolbar.tsx` (stroke `ColorPalette`, `ListPalette` entries with `LineSample`, `SubPalette`), `ShapeStyleSession` in `gateway.ts` built with the pure `shapeStyleValues` (`style-session.ts`), placement `placeStyleBar` (`styleBarPlacement.ts`), core input `SetShapeStyle { change: StyleChange, preview }` for kinds with a `draw` part only (`editor_shape_style.rs`). The shared dash constant `STROKE_STYLES` / `dashArray` already lives in `src/app/board/strokes.ts`: the brief's "put them in one place if `shape-style` has not already" is already done.

## Goals / Non-Goals

**Goals:**

- One command for every choice of the connector bar, applied to every selected connector in one history entry.
- Arrowheads defined once, in multiples of the width, drawn by the board and the export through one function.
- One curve, computed once in the core, read by the drawing, the hit test, the box, the heads, the exports and later the label.
- Optional fields with defaults, so that every file written so far opens unchanged in its fields.

**Non-Goals:**

- No thickness control (owner: fixed at 2), no free numeric width.
- No label on a connector (`connector-label`), no waypoints, no manual control points, no other head than the five.
- No change of the elbow and straight routes, of the anchors, of the snap, or of the gestures of `connectors-draw`.
- No new `HostAdapter`, IPC, preload or menu entry (D12).

## Decisions

### D1. Where the requirements live

The brief lists `connectors`, `shape-toolbar` and `export`. The bar and its rules are added to `connectors` (the capability of the connector, as the shape style bar lives in `shapes`), with three modified requirements of that spec whose text contradicted the brief ("drawn with no arrowhead", "A connector SHALL show no shape toolbar", the list of undoable changes). `shape-toolbar` holds the secondary palettes and the shared color palette, so its two requirements that list the pickers and the palette test ids are modified. `export` gets the heads and the curve in "The connectors are in the file" and a new requirement for the styles. Two specs are added beyond the list (D11).

### D2. Model: heads in the connector field, the route word `curve`

```rust
pub enum Route { #[default] Elbow, Straight, Curve }          // "curve"
pub enum Head { None, Arrow, Triangle, Circle, Diamond }        // "none", "arrow", …
pub struct Connector {
    from, to, route, points,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "head")]
    start_head: Option<Head>,   // "startHead"; None reads as Head::None
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "head")]
    end_head: Option<Head>,     // "endHead"; None reads as Head::Arrow
}
impl Connector { fn start_head(&self) -> Head; fn end_head(&self) -> Head }   // the defaults
```

The heads are connector data, so they go in the `connector` field, not on `Shape` (a Crew can never hold one). `None` is the default of each end; the core stores `Some(head)` only when it differs from the default of that end (`Some(Head::None)` at the end is the explicit "no head"), so a connector with the default look writes no head field and the documents of `connectors-model` are written byte for byte as before. A head word that is not one of the five reads as `None` (the default), as `route` and `anchor` already do. `Route::Curve` reads `"curve"`; an unknown word still reads as `Elbow`. The color and the dash stay the existing `stroke` and `dash` fields of the shape, Black and solid removing them. The format version stays 2 (the brief's "older v2 files"): the fields are additive and optional. An older build reading a new file ignores the head fields (serde does not deny unknown fields) and reads `curve` as `elbow`.

Two functions build a `Connector` literal field by field, `settled()` and `moved()` in `editor_connectors.rs` (and the creation in `editor_connect.rs`): they must carry the heads (`..c.clone()`), or a settle or a move would drop them. A core test that moves, re-routes and settles a connector with heads guards it (tasks 2.1).

Alternative: heads as `Shape` fields beside `stroke` (rejected: every shape would carry two fields only connectors use, and the clipboard and the settle already move the `connector` field whole).

### D3. The curve in the core

`route()` gains `Route::Curve => curve(start, end)`, returning four points `[p0, c1, c2, p3]`. `EndGeom` gains `normal: Option<Pt>`, the exact turned outward unit vector of an attached end (`outward(rotation, anchor)`), set by `end_geom()` beside `dir`; the elbow keeps reading `dir`.

```
pull = clamp(|p3 - p0| / 2, CURVE_PULL_MIN = 20, CURVE_PULL_MAX = 200)
c1 = p0 + pull * (normal(start) or unit(p3 - p0))
c2 = p3 + pull * (normal(end)   or unit(p0 - p3))
unit(0) = 0, so both control points are the ends when the ends coincide
```

Pure, `libm` only, deterministic. Half of the distance with a clamp is the simplest proportional rule that gives a smooth S between facing anchors (the S of the scenarios is symmetric) and a visible loop for two anchors on the same side, without a long overshoot on a long connector. The constants sit beside `STUB` in `connectors.rs`, one edit to tune.

The points of a curve route are its **control polygon**, written in `points` as for the other routes (the file holds "the route as it was last drawn"). Three readers need the curve itself, through pure functions of `connectors.rs`:

- `line_points(route, points) -> Vec<Pt>`: the points for a polyline route, and for a curve a flattening at `CURVE_SEGMENTS = 64` equal steps of the parameter (the hit test reads it through `distance_to_polyline`; the deviation of a 64-step flattening is far below the 4-pixel band at every useful size).
- `route_bounds(route, points) -> Bounds`: `polygon_bounds` for a polyline; for a curve the exact box, from the ends and the roots in `[0, 1]` of the derivative of each coordinate (a quadratic), so that the box of the connector is the box of the curve, not of its control points (scenario "The box of a curve holds the curve and not its control points": 260 to 335, not 360). `settled()` uses it for the box of the shape.
- `curve_point(points, t) -> Pt`: the Bezier at `t`, exposed for `connector-label`, which will put the label at `t = 1/2` (no caller in this change except the tests).

The brush keeps reading the first and the last point, which are the ends for every route. `moved()` moves every point, which stays correct for the control points before the settle recomputes them.

Alternative: write a flattened polyline in `points` (rejected: the drawing and the export would be a polyline, not a curve, and a file would hold 65 points per curve).

### D4. One input for every choice: `SetConnectorStyle`

```rust
pub enum ConnectorStyleChange {
    Stroke(Option<String>),   // None or the default removes the field
    Dash(Dash),
    StartHead(Head),
    EndHead(Head),
    Route(Route),
}
Input::SetConnectorStyle { change: ConnectorStyleChange, t: f64 }
```

A new `crates/board-core/src/editor_connector_style.rs`, modelled on `editor_shape_style.rs`: it applies the change to every selected shape whose definition is a line (`is_line`, the role, never the key) and does nothing when the selection is empty, holds a shape that is not a connector, or a gesture runs. A value equal to the default removes the field (`stroke == style.stroke`, `Dash::Solid`, the default head of that end). A `Route` change sets `connector.route` and the shape is settled at once (`settled()`), so that the entry holds the new points and box; the settle after the input then finds nothing to change. One entry with one `Op::Modify` per changed connector, nothing when none changed. A connector inside a selected group is in `selection` already (groups D2). No preview: every control is a palette choice.

Alternatives: extending `SetShapeStyle` and `StyleChange` (rejected: the selection rule, the head and the route variants and the re-route belong to connectors only, and `SetShapeStyle` refuses a shape without a `draw` part on purpose); one input per field (rejected, as in shape-style D2).

### D5. Arrowheads: one constant of the page, drawn over the line

A new pure module `src/app/board/arrowheads.ts`:

```ts
export type HeadKind = 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond'
export const ARROWHEADS = {           // in multiples of the line width w
  arrow:    { length: 5, half: 2.5 },     // two strokes, no fill
  triangle: { length: 5, half: 2.5 },     // filled
  circle:   { radius: 2 },                // disc, centre 2w back
  diamond:  { length: 6, half: 2.5 },     // front on the end, sides at 3w back
} as const
export const DEFAULT_HEADS = { start: 'none', end: 'arrow' } as const
export function headAt(kind, tip: Pt, from: Pt, width): SvgPart | null   // geometry + attributes
export function headDirections(route, points): { start: [Pt, Pt]; end: [Pt, Pt] } | null
```

The direction is the first or the last segment of nonzero length of the route (the elbow and the straight routes have no repeated point, so it is the first or the last segment), and for a curve the segment from the second control point to the end (from the first control point to the start), falling back on the chord when a control point coincides with its end; no head when the route has no length. The head is an SVG element after the line in the group of the connector (`data-part="head-start"` / `"head-end"`, `data-head="<kind>"`), so that the export, which draws through the scene, gets it too, and a test reads its points. Filled heads are filled and stroked in the line color with the width `w` and `stroke-linejoin: round`: the round join covers the square end of the line at the tip (the corners of a butt end lie `w/2` from the tip, inside the round join), so the line needs no shortening, even along a curve. The open arrow is a stroked `path` with round caps and joins and `fill="none"`. Heads never carry `stroke-dasharray`. The sizes give a head 10 long and 10 wide at the width 2 (draw.io's default arrow is about the same), and scale with a width read from a file.

The head is not part of the hit band: the core does not know the heads (it hits the line only, D3), which is the brief's rule with no code. The export box is the box of the shape plus 32; a head reaches at most `2.5w + w/2` beyond the line, inside that margin up to a width of 10, but `exportBox` gets a connector part widened by `headReach(width)` (from the constant) so that the rule holds for any width read from a file.

Alternative: SVG `<marker>` elements (rejected: a marker is shared by id across the export and the board, scales with `stroke-width` in ways that differ between the board and the rasteriser, and its orientation on a curve is `auto` on the path, which is right, but a test cannot read its points).

### D6. Drawing the curve

`connectorPath(points, origin, route)` returns `M p0 C c1 c2 p3` for a curve and the existing `M … L …` otherwise. `scene.ts` passes the route and adds the route and both heads to the content key of a connector, so that a choice redraws it. The line keeps `stroke-linejoin: miter` (sharp elbow corners).

### D7. The bar: `ConnectorStyleToolbar` and its session

`gateway.ts` builds a `ConnectorStyleSession` when every selected shape has a definition whose primitive is `connector`, no gesture runs (`dragging`, `resizing`, the drawing of a connector and the drag of an end; if `delta.dragging` does not already cover the `Connecting` gesture, the delta gains that flag) and no text is open: the anchor (union of the boxes of the routes, in screen pixels), the values (`stroke`, `dash`, `startHead`, `endHead`, `route`, each shared or `mixed`, from a new pure `connectorStyleValues` in `style-session.ts`, the color shown being the one of the first selected connector) and whether the composition palette is shown. Same object while nothing changed. `ConnectorStyleToolbar.tsx` follows `ShapeStyleToolbar.tsx` and reuses its parts, moved to a shared module if needed (`ListPalette`, `LineSample`, the bar styles): `ColorPalette` for the line color (`testId="connector-stroke"`, no `light`, Black as the default), the dash list (`connector-dash` opening `dash-palette`, entries `dash-*`, the same component and constant as the shape bar), two head buttons (`connector-start-head`, `connector-end-head`) opening `head-palette` (entries `head-none|arrow|triangle|circle|diamond`, each drawn by a small inline SVG sample built with `headAt`, the head on the left for the start, on the right for the end), and the path button (`connector-route`) opening `route-palette` (entries `route-elbow|straight|curve`, inline samples: an L, a diagonal, an S). The buttons draw fixed pictures (the color button shows the current color, as in the shape bar). No pictogram is added to `assets/pictos/` (shape-style did the same). Placement: `placeStyleBar` unchanged. A choice calls a new gateway method `setConnectorStyle(change)`, which sends `SetConnectorStyle`. The bar is mounted in `BoardPage.tsx` after the composition palette, as the shape bar.

The shape style bar and the connector style bar never show together: one needs only free shapes, the other only connectors; a mixed selection shows neither (simplest reading of "appears when the selection holds only connectors").

### D8. Marking with a mixed selection

As shape-style D9: an entry is pressed only when every selected connector has its value (the default when the field is absent); a color button shows the color of the first selected connector.

### D9. The default end arrow on the connectors already saved (BREAKING, drawing only)

The brief sets "no head at the start, open arrow at the end" as the defaults of optional fields, and "older files read unchanged". The only reading consistent with both is that a connector with no head field (every connector saved since `connectors-model`, shipped two days before) now draws an open arrow at its end: its fields are read unchanged, its drawing changes. No migration (no file is rewritten); recorded in the decision record, with the scenario "A connector saved before the heads gets an open arrow at its end". The existing tests that assert "no marker at either end" are edited with the same intention, in their own commits naming this spec change.

### D10. Copy, paste, duplicate

The clipboard copies the `connector` field whole and only remaps the ends (`remap_ends`), so the heads and the route travel with no code; a pasted text with an unknown head word reads as the default through the same lenient reader. The scenarios of "The style of a connector is copied, saved and opened with it" are written as guards. `clipboard` gets no delta: its requirement already says that a copy keeps the route kind and the style fields of a connector, and the heads are part of the connector field it copies.

### D11. Specs changed beyond the list of the brief

`document-file` ("A connector travels in the file" names the two route words and the fields of the `connector` field; the heads and `curve` are added, with three scenarios) and `i18n` (every new name, as shape-style did). A MODIFIED requirement keeps every scenario name of the current spec. Looked at and left unchanged: `clipboard` (D10), `undo-redo` (generic; the undo scenarios are in `connectors`), `selection-composition` (the palette keeps its place; the bar moves), `stacking-order`, `groups`, `shapes` (the dash constant is already shared and its requirement already names `connector-style`), `board-interaction` (the hit band is unchanged; the curve's hit is in `connectors`).

### D12. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the bar, the command, the curve, the heads and the drawing are the page and the core; the new fields go through the codec that already writes `document.json`. No IPC, preload, menu or Electron change. Not touchy: the desktop smoke is skipped.

### D13. Parity fixtures

`SetConnectorStyle` and `Route::Curve` are new variants; no recorded session uses them, and the connectors of the fixtures hold no head field, which is still written as absent, so the fixtures replay unchanged and none is regenerated. Adding the field `normal` to `EndGeom` changes no elbow route (the elbow reads `dir`).

### D14. The decision record

During apply: `docs/decisions/0076-connector-style.md` (next free number) with the bar, the model fields and their defaults, the default end arrow on older connectors (D9), the curve and its constants, the arrowhead constant and its drawing over the line, and the specs changed beyond the brief; its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [Every connector saved before this change gains an end arrow] → the brief's defaults; one choice of none removes it; recorded (D9) and in the decision record.
- [The curve pull (half the distance, 20 to 200) may not match the owner's taste] → two constants in `connectors.rs`; the scenario values follow them.
- [The head sizes (5w by 5w) may look too large or too small] → one constant in `arrowheads.ts`, read by the tests.
- [A filled head's round join pokes `w/2` beyond the anchor, into the outline stroke of the shape] → hidden by the outline of the shape, whose own stroke is wider; no shortening of the line, which would be costly on a curve.
- [A flattened curve for the hit test differs from the drawn curve] → 64 steps keep the gap well under the band; the box is exact.
- [Two style bars with different rules] → shared parts (`ListPalette`, `LineSample`, `ColorPalette`, `placeStyleBar`, the dash palette) and the same session pattern.

## Migration Plan

No data migration: the head fields are new and optional, `curve` is a new word of an existing field, the format version stays 2. Rollback is a revert of the change; a file saved with heads would then be drawn with no head (fields ignored), and a curve as an elbow.

## Open Questions

None blocking. To check by the owner after apply (in the decision record): the pull of the curve, the head sizes, and the end arrow added to the connectors saved before this change.

## Choices made during apply

- **The delta flag `connecting`.** `delta.dragging` does not cover the gesture `Connecting` (and
  adding it there would change every bar that reads `dragging`), so the delta gained `connecting`,
  true while a connector is drawn or an end is dragged; only the connector style bar reads it (D7).
- **Shared parts of the two bars.** `ListPalette`, `LineSample`, `DASHES`, `BAR`, `DIVIDER` and
  `ENTRIES` are exported from `ShapeStyleToolbar.tsx` rather than moved to a new module: one source,
  the smallest change. The connector bar adds `HeadSample` (built with `headAt`) and `RouteSample`.
- **What a test reads of a head.** Each head element carries `data-head` (its kind) and
  `data-points` (its vertices in document units, the centre of a circle), so that the board and the
  SVG tests read the geometry, not pixels. The export keeps these attributes like `data-part`.
- **The reach of the heads in the export box.** `Part` gains the optional `line` (the width of a
  connector line); `exportBox` widens such a part by the larger of its shadow extent and
  `headReach(line)` = 3 widths (2.5 for the widest head, half a width for its outline).
- **"The style bar marks the defaults of a new connector"** opens every palette of the bar, so its
  e2e test is written with group 9, when the path palette, the last one, holds its entries; the
  other scenarios of the bar appearing stay in group 5.
- **The Red command of group 2** is `cargo test -p board-core --test connectors` with no filter:
  `moving_and_settling_keep_the_heads` does not contain the word `curve`.
- **The names in both languages** are written with the values of the spec in group 5, where the
  accessible names are first needed; the tests of group 11 are guards that pin them.

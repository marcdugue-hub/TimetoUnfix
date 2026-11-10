# Design

## Context

- See `proposal.md` for the owner's decisions (issue #142) and the scope; the requirements are in `specs/shapes/spec.md` and the deltas beside it.
- **Free shapes** (`shapes-core`, decision 0072): four rows of `crates/board-model/src/definitions.rs` with a `draw: Some(DrawSpec { ratio, corner_radius })` part, role `ANNOTATION`, `FREE_LAYER`, `style.stroke = "#000000"`, `style.fill = Some("#ffffff")`, `style.stroke_width = 2.0`, `fill_source: ShapeOrKind`. `Shape` (`crates/board-model/src/lib.rs`) holds `fill`, `stroke`, `stroke_width`, `dash: Option<Dash>` and `radius`, each `skip_serializing_if = "Option::is_none"` with a lenient reader. No control sets them; a free shape selected shows no toolbar (shapes-core D9).
- **Drawing** (`src/app/board/figure.ts`, `src/app/board/shapes.ts`): `freeShapeAttributes(def, fill, style)` gives the stroke, the width, the dash (`dashPattern`: `3w 2w`, `0 2w` with round caps), the fill and `rx`/`ry` for a kind with `draw.cornerRadius`; `figure()` adds `vector-effect: non-scaling-stroke`, so the width is a screen width. The export draws through the same `figure()` (spec `export`, "The file holds the whole drawing and nothing else").
- **Shadow** (`src/app/board/shadow.ts`): one filter on the body element of a shape; with `fill="none"` a drop shadow follows the painted outline only.
- **Hit test** (`Editor::hit`, `crates/board-core/src/editor.rs`): `point_in_convex` or `distance_to_outline <= HIT_MARGIN / zoom` (3 screen pixels). **Brush** (`crates/board-core/src/brush.rs`): `touches_surface` for every kind but a Base, `touches_outline` for a Base (a region wholly inside it leaves it out).
- **Toolbars**: `gateway.ts` builds one session per toolbar from each delta (`BaseSession`, `ShapeSession`, `TextSession`, `CompositionSession`…), each chosen by family or definition data; `PostItToolbar.tsx` is the model of a floating bar (placement above or below the anchor with a 12-pixel gap, `clearOfZoomCluster`, one open sub-palette at a time). `ColorPalette` already takes `light` (colors-palette D4) and `testId`. The composition palette (`selection-composition`) is placed above the selection box for two or more units or one group.
- **Single-shape commands** (`SetFill`, `SetIconFill`, … in `crates/board-core/src/input.rs`, `editor_base.rs` `change_shape`): each acts on the only selected shape and records one `Op::Modify` entry, nothing when the shape does not change.

## Goals / Non-Goals

**Goals:**

- One command for every style choice, applied to every selected free shape in one history entry, with a preview mode for the slider.
- One shared constant for the stroke styles that the connectors will import.
- Document-unit outlines for the free shapes, so that the thickness levels mean what the brief says, in the board and in the exports.
- The transparent fill and its outline-only hit in the core, where the hit test and the brush live.

**Non-Goals:**

- No font or text color controls in the bar: the text toolbar of an open label holds them (spec `shapes`, "A free shape carries a label edited like a Crew label").
- No arrow heads, no connectors (`connector-style` will import the constant), no gradient, no opacity slider, no free numeric width.
- No change to the outline of unFIX elements (still a screen width).
- No new `HostAdapter`, IPC, preload or menu entry (D13).

## Decisions

### D1. Where the requirements live

The brief lists `shapes`, `shape-toolbar`, `export` and "`colors` (the palette capability, if one exists; otherwise `text-style`)". No `colors` capability exists: the shared palette is the requirement "The color palette holds three neutrals and twelve hues in a strong and a light tone" of `shape-toolbar`, so that requirement is modified (the fill picker of the bar asks for the light block), and `text-style` gets no delta. The bar itself is a set of requirements of `shapes`, the capability of the free shapes, rather than of `shape-toolbar`, whose toolbar is the one of a Crew, a Forum or a Turf. The four specs added beyond the list are explained in D12.

### D2. One input for every choice: `SetShapeStyle`

```rust
pub enum StyleChange {
    Stroke(Option<String>),   // None or the default removes the field
    Fill(Option<String>),     // also turns no fill off
    NoFill(bool),
    Width(f64),
    Dash(Dash),
    Radius(f64),
}
Input::SetShapeStyle { change: StyleChange, #[serde(default)] preview: bool, t: f64 }
```

A new `crates/board-core/src/editor_shape_style.rs` applies a change to every selected shape whose definition has a `draw` part (the radius only when `draw` takes a corner radius), and does nothing when the selection is empty, holds a shape without a `draw` part, or a gesture runs. For each shape, a value equal to the default of its row removes the field (`stroke == style.stroke`, `fill == style.fill`, `width == style.stroke_width`, `Dash::Solid`, `radius == draw default`, `no_fill == false`), so that the document holds only what differs (spec `document-file`). A width or a radius that is not finite or is negative is ignored (the page only sends the three levels and 0 to 32; the core does not know the levels). One entry with one `Op::Modify` per changed shape; nothing when no shape changes, which makes "the value every shape already holds adds no step" free, as `change_shape` does. A shape inside a selected group is in `selection` already (groups D2), so a group is covered with no rule.

Alternatives: one input per field (rejected: six inputs with the same selection, history and default rules); extending `SetFill` to several shapes (rejected: the Post-it and the Base keep their single-shape rule, and a free-shape fill also turns no fill off).

### D3. The slider: a preview recorded as one entry

`preview: true` applies the change to the document and the delta with **no** history entry, and keeps the shapes as they were before the first preview in `Editor.style_preview: Option<Vec<Shape>>` (set once, kept across previews). `preview: false` applies the change and records one entry whose `before` are the kept shapes (or the current ones when no preview ran) and whose `after` are the shapes now, then clears the field; when `before == after` no entry is recorded. Any other input that arrives while a preview is pending first finalises it as one entry (the page always commits, see below; this keeps the document and the history consistent if a commit is lost). The page sends a preview on each `input` event of the range and a commit on its `change` event (fired at the release of a drag and at each keyboard step), so a drag is one step and each key press is one step, as the spec says. No new gesture, no `Input` for Escape: a native range has no cancel.

Alternatives: the page draws the preview with a local override and sends one command at the release (rejected: the board, the selection outline and the export path would each need the override, and shapes-core D5 already rejected a page-side preview); one step per `input` event (rejected by the brief).

### D4. No fill: a field of the shape, the fill color kept

`Shape.no_fill: Option<bool>` (JSON `noFill`), written only when `Some(true)`, read leniently (anything but a boolean is ignored, `false` is read as absent). It is a switch beside the fill color, so the fill is kept while the shape is transparent and comes back when the switch is turned off (spec `document-file`). A `Fill` change sets `no_fill` to absent in the same `Op::Modify`. `freeShapeAttributes` returns `fill: 'none'` when `noFill`. The shadow filter is on the body, so with `fill="none"` it is the shadow of the outline with no extra code (proven by a test).

Alternative: `fill: "none"` in the existing field (rejected: the color would be lost, and the Post-it and the Base read the same field).

### D5. Outline-only hit and brush for a transparent shape

In `Editor::hit`, a shape whose definition has a `draw` part and that holds `no_fill == Some(true)` is hit when `distance_to_outline(p, poly) <= max(4 / zoom, width / 2)`, where `width` is its stroke width or the row's (document units, D6): a band of 8 screen pixels while the stroke is thinner than 8 on the screen, the stroke itself when it is wider. `point_in_convex` is not used for it, so a click inside reaches the shapes behind (the loop goes on to the next shape). The label is not a hit area (simplest reading of "hit by its outline only"); the double click on the outline opens the text as for every shape, and a click on the text of the selected shape selects its text box, which is tested before the hit (`press_inside_selected_text_box`). In the brush, the same shapes use `touches_outline` (the rule a Base already has), so a rectangle or a lasso wholly inside a transparent frame selects what it holds and not the frame. The polygon is the one of the shape (the rectangle's rounded corners are ignored as before, shapes-core D2).

Alternative: a hit area of the stroke width only (rejected: a thin line is 1.5 units, unhittable at a low zoom; the brief asks for about 8 screen pixels).

### D6. Document-unit outlines and the new defaults

`figure()` stops setting `vector-effect: non-scaling-stroke` for a kind with a `draw` part, so the width of a free shape is in document units and follows the zoom, the export scale and the PNG raster; the selection outline drawn over it stays a screen width (it is interface). The four rows get `style.stroke_width = 3.0` (medium). `DrawSpec` keeps `corner_radius: bool` and gains `radius: f64`, the default radius of a kind that takes one: 4 for the rectangle, 0 for the three others (a field beside the switch rather than a change of its type, so the existing readers and tests of `cornerRadius` stay as they are); `freeShapeAttributes` reads `style.radius ?? def.draw.radius` (only when `cornerRadius`) and draws `rx = ry = min(radius, w / 2, h / 2)` (the cap; the stored value is untouched), with no `rx` when the result is 0. A file written by `shapes-core` with no field is now drawn 3 units wide with rounded rectangle corners; a file holding `strokeWidth: 2` is drawn 2 units wide. The change shipped the day before and the brief sets the new defaults; no migration (D11).

Alternative: keep the screen width and map the levels to screen pixels (rejected: the brief says document units, and an exported diagram at x2 would have hairlines).

### D7. The shared stroke style constant

A new pure module `src/app/board/strokes.ts`:

```ts
export const STROKE_STYLES = {
  solid: null,
  dashed: { on: 10, off: 6, cap: 'butt' },
  dotted: { on: 1, off: 4, cap: 'round' },
} as const
export function dashArray(style, width): { dasharray?: string; linecap?: string }
```

The lengths are multiples of the stroke width ("scaled with the thickness"), the convention of draw.io, whose dotted line is `1 4` in widths: at medium (3) dashed is `30 18` and dotted `3 12` with round ends (a short rounded dot); at thick (5) dashed is `50 30`. This reading is the only one under which the dotted pattern draws dots at every width (read as lengths at the medium width, `1 4` with round ends of a 3-wide stroke would leave a gap of 1 unit, a nearly solid line). `shapes.ts` `dashPattern` is replaced by `dashArray`; the palette entries of the bar draw their sample line with it; `connector-style` will import it. The values live in one place, so the owner can tune them with one edit.

Alternative: the constant in the Rust model (rejected: the pattern is a drawing concern of the page; the core stores the word only).

### D8. The bar: `ShapeStyleToolbar` and its session

`gateway.ts` builds a `ShapeStyleSession` when every selected shape has a definition with `draw` and no gesture runs and no text is open: the anchor (union of the turned boxes in screen pixels), the values of each control (`stroke`, `fill`, `noFill`, `width`, `dash` each as the shared value or `mixed`, `strokeShown` and `fillShown` the colors of the first selected shape), `radius` (of the first selected rectangle, or absent when the selection holds no rectangle), `textBox` (true when exactly one shape is selected and it carries a text box), and whether the composition palette is shown. Same object while nothing changed, as the other sessions. `ShapeStyleToolbar.tsx` follows `PostItToolbar.tsx`: `ColorPalette` for the stroke (`testId="shape-stroke"`, no `light`, Black as the default), `ColorPalette` for the fill (`testId="shape-fill"`, `light`, White as the default), a switch button (`role="switch"`), two small list palettes (`ThicknessPalette`, `DashPalette`, `data-testid` `thickness-palette` and `dash-palette`, entries `thickness-thin|medium|thick` and `dash-solid|dashed|dotted`, each drawn as a sample line with `aria-pressed`) in the `SubPalette` of the other toolbars, a native `<input type="range" min=0 max=32 step=1>` with an `<output>` for the value, and the existing reset button. The thickness levels `[1.5, 3, 5]` and the radius range are constants of the page (view choices); the core accepts any non-negative width. A choice calls the gateway, which sends `SetShapeStyle`.

Placement: as `PostItToolbar` (above, below when no room, 12-pixel gap, inside the board, clear of the zoom cluster), except when the composition palette is shown, where the bar goes below the box first and above that palette when there is no room below (the composition palette keeps its place, spec `selection-composition`). Placement is page-only and pure: a function `placeStyleBar(anchor, barSize, room, compositionBox?)` in a new `src/app/styleBarPlacement.ts`, unit-tested.

Alternatives: thickness and stroke style as inline toggle buttons (rejected: six more buttons widen the bar past a small shape; the brief says "the same kind of floating toolbar", whose choices sit in sub-menus); the slider in a sub-palette (rejected: a palette closes on a choice, and the brief wants the value displayed with the slider).

### D9. Marking with a mixed selection

An entry is pressed only when every selected shape has its value (the default when the field is absent). A color button shows the color of the first selected shape (the selection order of the core, as `selection-composition` uses for its reference). The slider shows the radius of the first selected rectangle; a move gives that value to every rectangle. Simplest reading of the brief, which says nothing of mixed values.

### D10. Choosing a fill turns no fill off

Choosing a fill swatch while no fill is on sets the fill and turns no fill off for every selected shape, in one step: a user who picks a color wants to see it. The switch alone turns the transparency on or off. Recorded in the spec (`shapes`, "Choosing a fill turns no fill off").

### D11. The reset button of a text box joins the bar

`shapes-core` deferred the reset button of a free shape's text box to "the edit bar of `shape-style`" (spec `text-box`). The bar shows it, last, when exactly one free shape carrying a text box is selected, with the existing button and command (`ResetTextBox`). No new rule.

### D12. Specs changed beyond the list of the brief

`document-file` ("The style of a free shape travels in the file" holds the old defaults, the screen-width unit and five fields; a sixth, `noFill`, is added), `shape-definitions` ("Every kind has a definition" gives the width 2 and no radius in a scenario), `text-box` (the reset button deferred to this change) and `i18n` (every new name). A MODIFIED requirement keeps every scenario name of the current spec, as the validator requires; the scenarios whose values change (the width 2 becomes 3, the square corners of "The rectangle is its box" become radius 4, the width -3 is read as the default 3) keep their names. Looked at and left unchanged: `shape-shadows` (the shadow is on the body; the no-fill case is a scenario of `shapes`), `clipboard` and `undo-redo` (generic; the free-shape scenarios are in `shapes`), `selection-composition` (the composition palette keeps its place; the bar moves), `rotation`, `groups`, `legend`, `text-style` (D1).

### D13. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the bar, the command, the hit test and the drawing are the page and the core; the new field goes through the codec that already writes `document.json`. No IPC, preload, menu or Electron change. Not touchy: the desktop smoke is skipped.

### D14. Parity fixtures

`SetShapeStyle` is a new `Input` variant; no recorded session uses it, and no recorded session holds a free shape, so the fixtures replay unchanged and none is regenerated. Adding a variant to the enum changes no serialised fixture.

### D15. The decision record

During apply: `docs/decisions/0073-shape-style.md` (next free number) with the bar, the document-unit outlines and the new defaults, the stroke style constant and its reading, the no-fill field and its hit band, the preview of the slider, the mixed-selection marking, and the specs changed beyond the brief; its row in `docs/decisions/README.md`.

### D16. Choices made during apply

- **The hit band** is a constant `TRANSPARENT_BAND` of 4 screen pixels in `editor.rs`, beside `HIT_MARGIN`; `transparent_width` (in `editor_shape_style.rs`) gives the width of a free shape with no fill, read by the hit test and the brush.
- **The slider commit** listens to the native `change` event of the range (React's `onChange` is the `input` event); the gateway method `setShapeStyle(change, preview)` carries the flag.
- **Mixed colours**: `ColorPalette` takes an optional `marked` colour apart from the colour its button shows, `null` marking no swatch (D9). The e2e scenario "Mixed values press no entry" covers the thickness, the stroke, the fill and the line style palettes.
- **Pictures**: the no fill switch (a square crossed by a red diagonal) and the sample lines of the thickness and line style entries are drawn inline by `ShapeStyleToolbar.tsx`; no pictogram is added to `assets/pictos/`.
- **Placement order**: the bar is mounted after the composition palette in `BoardPage.tsx`, so that its layout effect reads the box of that palette once placed; when that palette itself went below the box, the bar goes below the palette.
- **Tooltips**: the bar uses the `useTooltip` of the interface (a `role="tooltip"` element), also on the range input; the e2e tests hover each control to read it.
- **Test runs**: every Playwright command of the history carries `TTUFX_PORT=5196`, a port of this checkout only.

## Risks / Trade-offs

- [The new defaults change the look of free shapes saved during the one day `shapes-core` was on `main` (width 2 → 3, square → radius 4)] → no migration (files are not rewritten); recorded in the decision record; a user can set the radius to 0.
- [The dash reading (multiples of the width) may give longer dashes than the owner pictured] → one constant to tune; the tests read the constant, the scenario values follow it in one edit.
- [A pending slider preview could leave a change outside the history if the commit never arrives] → any other input finalises the preview as one entry (D3).
- [Two floating bars for a multi-selection (style bar and composition palette)] → the bar goes below the box; a pure placement function with unit tests.
- [A transparent shape with a thin stroke is hard to hit at a low zoom] → the band is at least 8 screen pixels at every zoom (D5).
- [The non-scaling stroke removed for free shapes only: two width conventions on one board] → the spec says so; unFIX outlines keep the visual norm's constant width, free shapes behave like draw.io shapes.

## Migration Plan

No data migration: the `noFill` field is new and optional, the five other fields keep their names and readers, the format version stays 1. Rollback is a revert of the change; a file saved with `noFill` would then be drawn filled (the field is ignored by an older reader), a width and a radius drawn by the rules of `shapes-core`.

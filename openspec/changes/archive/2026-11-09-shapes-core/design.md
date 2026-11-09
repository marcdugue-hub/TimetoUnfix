# Design

## Context

- See `proposal.md` for the owner's decisions (issue #141) and the scope; the requirements are in `specs/shapes/spec.md` and the deltas beside it.
- **Table of definitions** (`crates/board-model/src/definitions.rs`): one `ShapeDef` row per kind, read by the core and the page through its `role`, `primitive`, `style`, `text`, `resize` and the optional parts (`icon`, `avatar`, `marker`, `image`, `layout`), never through its key. `DEFINITIONS` is ordered back to front by `layer`; the free kinds share `FREE_LAYER` (100, `stacking-order`) and `legacy_layer` (the rank before the free stack, read only to normalise an older file). The table holds 45 rows today (the spec said 44: the legacy `avatarSmiling` row of `robot-avatars` was never counted; the tests read 45).
- **Primitives**: `Ellipse`, `RoundedRect`, `Rect`, `Star8`, `Badge`, `Team`. The core turns a primitive into a convex polygon in `kind_polygon` / `shape_polygon` (`editor.rs`), which the hit test (`point_in_convex`, `distance_to_outline`), the brush (`touches_surface`), the export box and the rotation read; the page draws it in `primitive()` of `src/app/board/figure.ts`, shared by the board, the palette tiles and the legend miniatures. `figure()` draws every outline with `vector-effect: non-scaling-stroke`, so a stroke width is a width on the screen at every zoom (the outline of a Crew is 2).
- **Fill**: `Shape.fill` exists (Bases, Post-its). `Style.fill_source` says how the kind and the shape combine; `ShapeOrKind` (the Post-it) also derives a darker border from the fill (`darkerTone`).
- **Creation** (`editor.rs`, `editor_lifecycle.rs`): an armed tool turns a press into `Gesture::Creating`; a move past `DRAG_DISTANCE` (4 screen pixels) turns it into `Gesture::Canceled` ("a press that becomes a drag creates nothing"); the release calls `create_shape(kind, centre)`, which issues the id, snaps to the grid, finds the parent (`parent_for`), inserts at `paint_index(def.layer)`, records one entry, disarms and selects.
- **Resize** (`resize.rs` `resized`, `Limits { min_w, min_h, ratio }`; `editor_resize.rs` `kept_ratio`, `apply_turned_resize`): Shift on a corner keeps the ratio of the box at the press; a `ratio` in the limits is kept with or without Shift; a turned shape is resized in its own frame.
- **Text** (`textbox.rs`, `src/app/text/area.ts`): the default text area of a kind is its box less the fixed insets `TextSpec.area`, in document units; `can_have_box` gives the movable text box to every kind whose text does not grow its shape; `vertical_align` in the `TextSpec` opts a kind into the vertical alignment with its default. The text toolbar of an open text reads the definition.
- **Palette** (`src/app/paletteGroups.ts`): one ordered list `GROUPS`, each group a list of families; a tile (`src/app/Tile.tsx`) draws the figure of its kind, or its pictogram for the annotations.
- **Toolbars of a selected shape** (`gateway.ts` sessions): chosen by family (Base, Crew/Forum/Turf, avatar, star, badge, team, Post-it); a family that none of them names shows no toolbar.

## Goals / Non-Goals

**Goals:**

- The four free shapes are four rows and two primitives: every rule (hit, brush, export box, rotation, containment, free stack, shadow, legend, clipboard, file) reaches them through data it already reads, plus three new pieces of data (`DrawSpec`, `TextSpec.area_share`, `tile_icon`).
- One new gesture, the drawing by a drag, in the core, recorded as one step, replayed from the same inputs.
- One new resize rule, Shift forcing a ratio, as a field of the limits.
- The style fields exist in the model, the codec and the drawing, with their defaults, so that `shape-style` only adds the controls.

**Non-Goals:**

- No control for the style (colors, thickness, dashes, corner rounding, transparent fill): `shape-style`. No toolbar for a selected free shape, so no reset button for its text box yet (spec `text-box`, "A free shape has the text box of a label").
- No hit by the outline only for a transparent fill (`shape-style`).
- No connectors, no other free shape (hexagon, arrow): a later kind is a new row.
- No alignment guides while drawing (the magnet applies, the guides do not); no Alt while drawing.
- No new `HostAdapter`, IPC, preload or menu entry (D16).

## Decisions

### D1. Four rows of the table, one new family

Four rows appended after `text` (they share `FREE_LAYER`, so the back-to-front order of the table holds): `shapeOval`, `shapeRect`, `shapeDiamond`, `shapeTriangle`, with `name_key` `kind.shapeOval` … `kind.shapeTriangle`, a new `Family::Shape` (pure data: the palette groups and the toolbars read it; no rule does), `in_palette: true`, `legacy: false`, `role: ANNOTATION` (contained, contains nothing, hit on its surface, no footprint — the role of the image, which the brief names: "contained like images"), `layer: FREE_LAYER`, `legacy_layer: 100` (no older file holds them), `style.shadow: true`, `rotatable: true`, `legend_heading: None`, `icon: None`, `avatar`, `marker`, `layout`, `image`: `None`, `unique: false`, `numbered: false`, `letter: None`. Default sizes (brief: "of your choice close to"): exactly 160 by 100 (oval, rectangle), 140 by 100 (diamond), 120 by 104 (triangle; equilateral would be 103.92, a whole number is easier to read and to test). `resize`: `min_w 20`, `min_h 20` (small enough for a marker-like dot, large enough to grab; the brief gives none), no kept ratio.

Alternatives: a role of their own (rejected: `ANNOTATION` is exactly "contained, contains nothing, no footprint", and a new constant would duplicate it); the `Note` family (rejected: the palette groups by family and the Post-it toolbar is chosen by it).

### D2. Two new primitives; the rectangle reuses `Rect`

`Primitive::Diamond` (vertices at the middles of the sides) and `Primitive::Triangle` (apex at the middle of the top side, base on the bottom side) in the model; their polygons in `geometry.rs` (`diamond_polygon`, `triangle_polygon`) used by `kind_polygon`, so the hit test, the brush, the turned outline and the export box follow them with no other change (both are convex, as `point_in_convex` needs). The oval is `Primitive::Ellipse` (the existing `ellipse_polygon`), the rectangle `Primitive::Rect`; its corner radius is a field of the shape (D4) drawn as `rx`/`ry`, and the hit test keeps the box (the corners a radius cuts off are a few units at most; a rounded hit polygon is not worth its cost). The page draws the two new primitives as `polygon` elements in `primitive()` of `figure.ts` (points from a pure function `polygonPoints(primitive, w, h)` in a new `src/app/board/shapes.ts`, unit-tested), and the selected outline follows the polygon, as for the ellipse.

### D3. One new part of a row: `DrawSpec`

```rust
pub struct DrawSpec {
    /// Width over height that Shift forces while the shape is drawn and on a corner of a resize.
    pub ratio: f64,
    /// The shape may carry a corner radius (the rectangle).
    pub corner_radius: bool,
}
pub draw: Option<DrawSpec>,   // on ShapeDef
```

Its presence says: the kind is drawn by a drag of its tool (D5), Shift forces `ratio` (D6), and the shape takes the style fields of D4 (the radius only with `corner_radius`). Ratios: 1 for the oval, the rectangle and the diamond (a square box gives a circle, a square, and a square standing on a corner), `2 / √3` for the triangle (equilateral: height = width · √3 / 2). The brief says "for these kinds Shift forces the proportion (the other kinds keep the ratio they have)": the forcing is read from this part, so the other kinds keep `shape-resize` as it is.

Alternatives: three separate booleans on `ShapeDef` (rejected: they always go together); a `shift_ratio` in `ResizeSpec` only (rejected: the drawing gesture and the style fields need the same switch).

### D4. The style fields of a shape and their defaults

Four new optional fields on `Shape`, each `skip_serializing_if` absent, beside the existing `fill`:

| Field (JSON) | Rust | Default (from the row) | Notes |
|---|---|---|---|
| `fill` | `fill: Option<String>` (exists) | `style.fill = Some("#ffffff")` | `fill_source: ShapeOrKind` |
| `stroke` | `stroke: Option<String>` | `style.stroke = "#000000"` | kept as written |
| `strokeWidth` | `stroke_width: Option<f64>` | `style.stroke_width = 2.0` | a number ≥ 0, else ignored on reading |
| `dash` | `dash: Option<Dash>` (`solid`, `dashed`, `dotted`) | `style.dash = None` (solid) | an unknown word is ignored on reading |
| `radius` | `radius: Option<f64>` | 0 | drawn only when `draw.corner_radius` |

The stroke width is in the unit `figure()` draws every outline in (non-scaling, a screen width): 2 is the outline of a Crew, which is what "medium" means here; `shape-style` maps its thickness levels onto numbers. The dash patterns are editor choices in multiples of the width `w`: `dashed` = `3w 2w`, `dotted` = `0 2w` with round caps (a dot every two widths). The `figure()` of a kind with a `draw` part reads the shape's fields with the defaults of the row, and derives **no** darker border from the fill (that is the Post-it's rule, `fill_source: ShapeOrKind` without `draw`). The model holds the values and no rule; the codec reads them tolerantly (a wrong type or an unknown dash word is dropped, as `verticalAlign` is); the clipboard and the duplicate copy every field of a shape already. A field on a kind without `draw` is kept and not drawn. The format version stays 1 (spec `document-file`, "The style of a free shape travels in the file").

Alternative: one nested `style` object on the shape (rejected: every other optional field of a shape is flat, and a flat field reads unchanged by an older reader that ignores unknown keys).

### D5. The drawing gesture

`Gesture::Creating` keeps its press. On the first move past `DRAG_DISTANCE`, when the armed kind has a `draw` part, it becomes `Gesture::Drawing { kind, press_doc, id, index, counter }` instead of `Canceled`: the id is issued (`issue_id`), the shape is inserted at `paint_index(def.layer)` (top of the free stack) with no parent and **no history entry**, and the delta draws it. Each move recomputes the box from the press and the pointer (`drawn_box(press, pointer, shift, ratio, min, snap)`, a pure function of a new `crates/board-core/src/drawing.rs`, unit-tested): the two corners normalised to a positive box; with the magnet, both corners snapped (only the press corner with Shift); with Shift, the forced ratio of D6; then grown to the minimum from the press corner towards the pointer. The release sets the parent (`parent_for` at the centre, as `create_shape` does), records **one** entry (the insertion with its final box and parent, the same `Op` as a creation, so redo gives back the same id and box), disarms the tool and selects the shape. Escape removes the shape, gives the document its id counter back as it was at the press (so the ids of a session do not depend on a cancelled drawing and a replay gives the same ids), disarms the tool and turns the gesture into `Canceled`. No new `Input`: the pointer events and their `Mods` already carry Shift, so the parity of `board-core` holds and no fixture is regenerated (D17).

Alternatives: a preview drawn by the page with the shape created at the release (rejected: the label, the shadow and the figure would be drawn twice, by two paths); creating at the press (rejected: a click must still place the default size).

### D6. Shift forces the ratio, at drawing and at resize

`Limits` gains `shift_ratio: Option<f64>` (from `def.draw`). In `resized`, when `shift && handle.is_corner()` and `shift_ratio` is set, the size is `w = max(w', h' · r)`, `h = w / r` where `w', h'` are the width and height the pointer gives (with Alt from the centre, as today), then the minimum; the anchor is the opposite corner (or the centre with Alt). An edge handle ignores Shift (spec). `apply_turned_resize` passes the same limits in the frame of the shape, so a turned shape gets its proportion in its own axes. The drawing uses the same formula through `drawn_box`. A box that already has the proportion keeps it (the formula is a fixed point).

Alternative: project on the diagonal as Shift does today (rejected: the diagonal of the current box keeps the current ratio, which is the opposite of forcing).

### D7. Text: a label with a text area in shares of the box

The four rows carry a label `TextSpec`: fonts 8 to 16 (the free text's default size is 16; a Crew label stops at 14, a free shape is larger and is often a title), padding 4, line height 1.3, `align: Center`, `color: "#000000"` (brief: black), `grow: false`, `opens_on_create: false` (a click creates the shape and selects it, as a Crew; the brief says "a double click edits"), `placement: Inside`, `plain: false`, `auto_font: None`, `vertical_align: Some(Middle)`, `area: insets(0, 0, 0, 0)` and a new optional `area_share: Option<Insets>`: fractions of the width (left, right) and of the height (top, bottom) removed before the fixed insets. Values: oval `0.1464` on the four sides (`(1 − 1/√2) / 2`, the largest rectangle of the ellipse's proportion inscribed in it); diamond `0.25` on the four sides (the rectangle through the middles of the four sides); triangle top `0.5`, left and right `0.25`, bottom `0` (the largest rectangle inscribed in an isosceles triangle on its base is half its width and half its height); rectangle none. `textbox::area_of` and `textArea()` in `src/app/text/area.ts` apply the shares then the insets, so the core and the page agree; every other kind has no share and is unchanged. Everything else of the label — the auto box, the optional box of four fractions, the click that selects it, its move and resize, the fit, the editor overlay, the text toolbar with the font, the colour and the vertical alignment — reads `TextSpec` and `can_have_box` already.

Alternatives: compute the inscribed rectangle from the primitive in a rule (rejected: the table is data and a later kind, a hexagon, would need a code change); fixed insets (rejected: they do not follow a resize and go negative on a small shape).

### D8. Palette: the Shapes group and its pictogram tiles

`GROUPS` gains one entry after `facilitation`: `{ key: 'shapes', families: ['shape'], testId: 'palette-group-shapes', label: 'palette.family.shapes', commands: [] }`. A tile of a kind with `tile_icon` (a new optional `&'static str` on `ShapeDef`, data of the view, set on the four rows) draws that pictogram from `assets/pictos/` instead of the figure, in the colour of the interface text, like the annotation tiles draw theirs. Four original drawings, `shape-oval.svg`, `shape-rect.svg`, `shape-diamond.svg`, `shape-triangle.svg` (24 by 24, stroke 2, no fill, `currentColor`, the Lucide grid so they sit with the other pictograms), with one row each in `assets/pictos/README.md` ("original drawing", TimeToUnfix, MIT); `assets/README.md` already points to that table. The unit test of `src/app/icons/icons.test.ts` checks every pictogram has its row.

Alternative: draw the tile from the figure, as a Crew tile is (rejected: the brief asks for outline pictograms; a white filled figure on the white palette would read badly).

### D9. No toolbar for a selected free shape in this change

`Family::Shape` is named by no toolbar session of `gateway.ts`, so a selected free shape shows the selection, the handles and the rotation handle and no toolbar; the text toolbar of an open text is shown as for every kind that carries text. The reset button of the text box and the style controls come with the edit bar of `shape-style`. The Delete key, the Arrange commands and the context menu work as for every free element.

### D10. Hit area and selection outline

The hit test and the brush read the polygon of D2, so "the whole filled area selects" needs no new rule; the margin of `HIT_MARGIN` around the outline applies as for every shape. The selected outline is the primitive drawn in the selection colour, dashed for the polygons as for the rectangles. Transparent fills, hit by the outline only, are `shape-style`'s.

### D11. Shadows, rotation, containment, free stack, export, legend, groups: no new rule

- Shadow: `bodyOf` returns `'figure'` for these kinds (a figure that paints), so the figure is the body and the label is drawn after it, unfiltered; the counter-rotated wrapper of `image-shadow-rotation` keeps the shadow straight down.
- Rotation: `rotatable: true`; the handle, the gesture, the turned polygon, the turned resize read it.
- Containment: `role.contained` and `parent_for` at the centre, as an image; `ANNOTATION` keeps them out of the footprint and contains nothing; the member scaling of `shape-resize` scales them (they keep no ratio).
- Free stack: `FREE_LAYER`.
- Export: the export copies the board's groups; nothing to add.
- Legend: `legend_heading: None`.
- Groups and clipboard: generic.
Each is proven by a test written first; a test that passes as soon as it is written is kept as a guard and its commit says so (TDD protocol).

### D12. Escape, magnet, guides while drawing

Escape cancels and disarms (the brief says nothing; disarming is what Escape does to an armed tool, and a half-drawn shape left armed would surprise). The magnet snaps both corners (a drawn box on the grid, as a created shape's corner is); with Shift only the press corner, as a resize with Shift does not snap. The guides do not apply (they snap a moving box to other boxes; a later change may add them).

### D13. Specs changed beyond the list of the brief, and specs left unchanged

The brief lists `shapes`, `shape-definitions`, `icon-toolbar`, `rotation`, `shape-shadows`, `text-box`, `export`, `legend`, `groups`, `i18n`. Five more get a delta because their current text contradicts the brief: `shape-lifecycle` ("a press that becomes a drag SHALL create nothing"), `shape-resize` ("Shift keeps the ratio"), `text-style` and the `text-box` requirement on the vertical alignment ("the default of every kind is top"), `stacking-order` (the list of the free elements) and `document-file` (four new optional fields). Looked at and left unchanged, because their wording is a description that the rank or the data already extends: `unfix-shapes` ("Layer ranks follow…": the free kinds at 100), `shape-lifecycle` "Created shapes take their place in the paint order" (lists the free kinds of before; the rule is the rank), `legend` "The legend lists the symbols actually used" (the new requirement says the free shapes add no row), `export` "The file holds the whole drawing" ("a kind added to the table is exported with no change"), `clipboard`, `undo-redo`, `board-core`, `base-non-overlap`, `shape-icons`, `selection-composition`. A MODIFIED requirement keeps every scenario name of the current spec, as the validator requires; a scenario whose name no longer matches its outcome says so in a note (as `image-shadow-rotation` D10 did).

### D14. The count of the table

The modified `shape-definitions` says 49 kinds, 32 shown and 17 hidden, and names the legacy Smiling avatar, which the spec forgot (the tests already read 45). The Rust tests and the Playwright test of "The table holds 32 kinds" read 49 / 32 / 17.

### D15. Fluidity

Two new cases in `e2e/fluidity.spec.ts` (project `chromium-fluidity`), on a `shapesBaseline()` variant of `baselineDocument()` in which a share of the 190 members are free shapes of the four kinds holding a word: "The free shapes keep the board fluid › Free drag with free shapes at baseline size" (drag of Base `D`, 120 moves) and "› Drawing a shape at baseline size" (arm the rectangle, 120 moves, Shift for the last 60). Same thresholds (p95 ≤ 8 ms, median frame ≤ 1.1 × idle). Measured before any implementation (three runs; the drawing case cannot run before the gesture exists: its first run is its Red) and after; numbers in the table below. If a case breaks the budget, the polygon computation and the redraw of the drawn shape are profiled first (the drawn shape is one dirty shape per move).

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag at baseline size | 0.8 / 0.3 / 16.7 / 16.7 | 0.7 / 0.3 / 16.7 / 16.7 |
| Free drag with every shadow at baseline size | 1.0 / 0.4 / 16.7 / 16.7 | 0.9 / 0.4 / 16.7 / 16.7 |
| Free drag with free shapes at baseline size (new) | – (the kinds did not exist) | 0.7 / 0.3 / 16.7 / 16.7 |
| Drawing a shape at baseline size (new) | – | 0.3 / 0.2 / 16.7 / 16.7 |

### D16. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the drawing gesture, the Shift rule, the hit test and the text are the page and the core; the file fields go through the codec that already reads and writes `document.json`. No IPC, preload, menu or Electron change. The gate runs with `--desktop` (the brief marks the change touchy: new gestures shared by the two builds), so `npm run test:desktop` must stay green.

### D17. Parity fixtures

No new `Input` variant; the recorded sessions of `crates/board-core/tests/fixtures/` never arm a free shape, and adding rows to the table changes no delta of theirs. No fixture is regenerated; if a replay differs, it is a regression to fix, not a fixture to record.

### D18. The decision record

During apply: `docs/decisions/0072-shapes-core.md` (next free number) with the four kinds, the default sizes and the minimum, the style fields and their defaults, the drawing gesture, the forced ratio, the text area in shares, and the measured fluidity; its row in `docs/decisions/README.md`. `unfix/` is not edited: the free shapes are not unFIX symbols.

## Risks / Trade-offs

- [The drawing gesture inserts a shape outside the history] → the release records one entry from the state at the press; Escape removes the shape and restores the id counter; Rust tests cover undo, redo and Escape (task group 4).
- [A forced ratio surprises a user who expects Shift to keep the ratio] → the brief asks for it; it is limited to the kinds with a `draw` part and written in `shape-resize`.
- [The text area in shares makes the label of a small triangle tiny] → the fit stops at 8 and cuts, as for any label; the user may move the text box into the whole box.
- [Four more kinds of the palette lengthen the palette] → the panel scrolls (`icon-toolbar`); the Shapes group sits last.
- [Tests that count kinds, tiles or groups] → updated with the same intention (counts in the modified specs), the reason in the commit.
- [The hit test ignores the corner radius] → a few units at the corners; recorded.

## Migration Plan

No data migration: a file written before this change holds no free shape and opens unchanged; the four new fields are optional and absent by default; the format version stays 1. Rollback is a revert of the change; a file saved with free shapes would then hold kinds that the reverted table does not define, handled as any undefined kind is today.

## Choices made during apply

- Fluidity before (task 1.1, `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`, three runs, ms: p95 move / p95 draw / median frame / idle): free drag 0.7/0.3/16.7/16.7, 0.9/0.3/16.7/16.7, 0.8/0.3/16.7/16.7; free drag with every shadow 0.9/0.4/16.7/16.7, 1.0/0.4/16.7/16.7, 1.0/0.4/16.7/16.7. The table holds the medians. The measure was taken before the first commit of the apply step and committed after it, because the first commit of the step must be a test commit (TDD protocol).
- Fluidity after (task 10.2, the whole file three times, same command; every case within its thresholds each time): free drag 0.7/0.3, 0.7/0.3, 0.7/0.3; free drag with every shadow 0.9/0.4, 0.9/0.4, 0.8/0.4; free drag with free shapes 0.7/0.3, 0.8/0.3, 0.7/0.3; drawing a shape 0.4/0.2, 0.3/0.2, 0.3/0.2 (p95 move / p95 draw, ms); median frame 16.7 ms for an idle frame of 16.7 ms in every case. The "Before" column of the free-shape row is empty: the baseline cannot hold the free shapes before their rows exist. No profiling was needed.
- Unit tests of the figure attributes (task 5.3): the Vitest environment is `node`, with no DOM, so `figure()` cannot be called there. The attributes of a free shape come from a pure function, `freeShapeAttributes(def, fill, style)` in `src/app/board/shapes.ts`, which `figure()` uses; the unit tests read it, and the Playwright tests read the elements `figure()` returns.
- The label colour is written `#000000` in the rows (the brief's value), where the unFIX labels keep `#000`; the test of the label colours says so.
- `the_free_shapes_opt_in_with_middle` lives in `crates/board-model/tests/vertical_align.rs`, the home of that requirement, rather than in the tests module of `definitions.rs`.
- The fields of a new shape and the recording of a creation are shared by the click and the drawing (`new_shape`, `finish_creation` in `editor_lifecycle.rs`).
- The Shift rule of a resize: the larger of the asked width and the asked height read in the proportion, then the minimum read in the proportion; while drawing, the same from the press corner.
- A label seeded by a test carries the centre marker (`::center::`), as the app writes a label typed in a kind that centres its paragraphs; a text with no marker is drawn left-aligned, as for every label.
- Group 9 (design D11) needed no code: every scenario passed when written. Tasks 7.5, 8.4 and 8.6 needed none either.
- The Escape of a drawing gives the id counter of the document back as it was at the press (`Drawing.counter`).

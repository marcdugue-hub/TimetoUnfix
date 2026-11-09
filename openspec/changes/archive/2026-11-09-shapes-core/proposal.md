# Proposal

## Why

A workshop board needs more than unFIX symbols and notes: an oval to circle a topic, a box to frame a zone, a diamond for a decision, a triangle for a warning. Today the user can only draw unFIX elements, Post-its, texts, images and cards. The owner decided on 2026-11-04 (issue #141) to add four free shapes, drawn in the free stack of `stacking-order` above every unFIX element, now that the free stack (`stacking-order`), the shadow of every element and the rotation of free elements (`image-shadow-rotation`), the vertical alignment (`text-vertical-align`) and the palette order (`palette-order`) are in place. Their edit bar (colors, thickness, dashes, corner rounding) is the next change, `shape-style`; this change gives the shapes their style fields with defaults.

## What Changes

- **Four new kinds**, four rows of the table of definitions (data only; the rules read the role, the primitive and the parts of a row, never the key): oval `shapeOval`, rectangle `shapeRect`, diamond `shapeDiamond`, triangle `shapeTriangle`. Default sizes: 160 by 100 (oval and rectangle), 140 by 100 (diamond), 120 by 104 (triangle). Two new primitives: the diamond (its vertices are the middles of the sides of its box) and the isosceles triangle with its apex up.
- **Free elements of the free stack** (`stacking-order`, rank 100): always above every unFIX element, reordered with the four Arrange commands. **Contained like an image**: the topmost container under the centre, so that a shape travels with a Base, a Turf, a Crew or a Forum; it contains nothing and takes no part in the footprint of a Base.
- **Default look**: black stroke `#000000`, white fill `#ffffff`, medium stroke (2, the width of the outline of a Crew), solid; the fixed shadow of every element; **rotatable** like a Post-it; resizable (minimum 20 by 20); copied, pasted, duplicated, grouped, saved, opened and exported (SVG and PNG) like any shape; **not listed in the legend**.
- **Style fields with defaults**: the fill (the existing `fill` field) and four new optional fields of a shape — `stroke` (color), `strokeWidth` (the width of an outline), `dash` (`solid`, `dashed`, `dotted`) and `radius` (corner radius of the rectangle) — read with their defaults when absent, written only when they differ, so that a file without them reads unchanged and the format version stays 1. No control sets them in this change (that is `shape-style`); a file that holds them is drawn with them.
- **Creation**: a new **Shapes** palette group, after the Facilitation tools group, with four tiles (original outline pictograms recorded in `assets/pictos/README.md`, tooltips and accessible names in English and French). A click places the shape at its default size, centred on the pointer, as every tool does. **New gesture**: a drag with the tool armed **draws** the shape to the dragged box, the press setting one corner and the pointer the opposite one. **BREAKING for one rule**: for these four kinds a press that becomes a drag no longer creates nothing (`shape-lifecycle`); the other kinds keep it. Creation is one undo step; arming is not.
- **Shift forces the canonical proportion** of these kinds, while drawing and on a corner during a resize: the oval becomes a circle, the rectangle a square, the diamond a square box (a square standing on a corner), the triangle equilateral. The other kinds keep Shift as it is (it keeps the ratio they have).
- **Text**: a double click edits the text of the shape like a Crew label (the same editor overlay, the same text toolbar, the same movable text box of `text-box`), centred, vertical alignment **middle** by default, black by default; the default text area is the rectangle inscribed in the figure; a label never changes the size of its shape.
- **Hit test on the whole filled figure**: inside the oval, the diamond or the triangle, not in the empty corners of their box.
- **Fluidity**: the 8 ms p95 budget holds with the free shapes on a baseline document and while drawing one.

## Capabilities

### New Capabilities

- `shapes`: the four free shapes, their geometry, their default look and style fields, their creation by click and by drag, Shift and the canonical proportions, their text, their hit area, their containment and their place in the free stack, undo, copy and files, fluidity.

### Modified Capabilities

- `shape-definitions`: "Every kind has a definition" (49 rows, 32 shown, the four free shapes in the free stack, rotatable, not in the legend; the two new parts of a row: drawn by a drag with a canonical proportion, a text area given as shares of the box) and "A definition says whether the text of a kind offers a vertical alignment" (the four free shapes say middle).
- `icon-toolbar`: "The palette is a side panel of tiles grouped by family" (seven groups, the Shapes group last, 32 tiles); added "The Shapes tiles show the outline of their shape".
- `rotation`: "Only a Post-it, a free text, an image and a card rotate" renamed and extended to the free shapes; added "A free shape turns like a note".
- `shape-shadows`: "Every element casts the same soft shadow" (the free shapes cast the shadow of their figure; 32 kinds of the palette).
- `text-box`: "The text sits at the top, the middle or the bottom of its text frame" (the default is the one of the kind: top for the unFIX labels, middle for the free shapes); added "A free shape has the text box of a label".
- `text-style`: "The vertical alignment belongs to the shape and not to its text" (the default is the one of the definition, middle for a free shape). Not in the list of the brief: the current text says that the default of every kind is top, which the brief contradicts (design D13).
- `export`: added "The free shapes are in the file".
- `legend`: added "The legend does not list the free shapes".
- `groups`: added "A free shape is grouped like any shape".
- `i18n`: "The Turf types, the palette groups and the Turf toolbar are named in both languages" (seven groups); added "The free shapes and the Shapes group are named in both languages".
- `shape-lifecycle`: "Creating a shape with an armed tool" (a drag with the tool of a kind drawn by a drag draws it). Not in the list of the brief: the current text forbids it (design D13).
- `shape-resize`: "Modifier keys while resizing" (Shift forces the canonical proportion of a kind that has one). Not in the list of the brief, same reason.
- `stacking-order`: "The free elements form one stack above every unFIX element" (the four free shapes are free elements). Not in the list of the brief, same reason.
- `document-file`: added "The style of a free shape travels in the file". Not in the list of the brief: the four optional fields are new fields of the format (design D13).

## Impact

- Model (`crates/board-model`): four rows in `definitions.rs`; `Primitive::Diamond` and `Primitive::Triangle`; a part `DrawSpec` (drawn by a drag, the ratio Shift forces, whether the shape takes a corner radius) on `ShapeDef`; `TextSpec.area_share` (a text area given as shares of the box); four optional fields on `Shape` (`stroke`, `stroke_width`, `dash`, `radius`) and a `Dash` enum.
- Codec (`crates/board-file`): the four fields written only when set, read with tolerance (an unknown dash word is ignored).
- Core (`crates/board-core`): the polygons of the two new primitives (`geometry.rs`, `kind_polygon`); a `Drawing` gesture beside `Creating` (`editor.rs`, `editor_lifecycle.rs`); Shift forcing the ratio of a `DrawSpec` in `resize.rs` / `editor_resize.rs`; the text area from shares in `textbox.rs`.
- Page: `figure.ts` (the two polygons, the stroke, width, dash and radius of the shape, no darker tone for these kinds), `paletteGroups.ts` (a `shapes` group), `Tile.tsx` (pictogram tiles), `src/app/text/area.ts` (shares), four pictograms in `assets/pictos/` and their rows in `assets/pictos/README.md`, names in `src/i18n/en.ts` and `fr.ts`.
- Tests: `cargo test` (model rows, codec fields, a new `crates/board-core/tests/shapes.rs`), Vitest (palette groups, figure geometry, text area, dictionaries), Playwright (a new `e2e/shapes.spec.ts`, and the scenarios of the modified specs in their files), a fluidity case in `e2e/fluidity.spec.ts`; the gate runs with `--desktop` (new gestures shared by the two builds).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; format version unchanged.
- Docs: decision record `docs/decisions/0072-shapes-core.md` (next free number) and its row.

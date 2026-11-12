# Design

## Context

- See `proposal.md` for the owner's decisions (issue #149, 2026-11-04) and the scope; the requirements are in `specs/frames/spec.md` and the deltas beside it.
- **Table** (`crates/board-model/src/definitions.rs`): one `ShapeDef` row per kind (`family`, `in_palette`, `role: Role { contains, contained, hit: HitArea, peer, footprint }`, `primitive`, `layer`, `legacy_layer`, `default_size`, `style.shadow`, optional parts `text`, `resize: ResizeSpec { min_w, min_h, keep_ratio, keep_own_ratio }`, `draw: DrawSpec`, `layout` (the legend), `legend_heading`, `rotatable`, `connectable`, …). 50 rows, in layer order; ranks: Bases 20, Forums 30, Turfs 40, Crew bars 50 to 70, avatars and annotations 80, `FREE_LAYER` 100. `HitArea` is `Outline`, `Surface` or `Line`.
- **Settings** (`crates/board-model/src/lib.rs`, `Settings`): seven booleans with serde defaults; `Document` also holds `language: Option<String>` and `export: Option<ExportSettings>`, read leniently. Each setting has an `Input::SetX` that is never an undo step and marks the document modified.
- **Core**: `Editor::hit` (`editor.rs`) walks the shapes front to back and matches `effective_role(s).hit`; a free shape with no fill is already hit on a band of its outline only (`transparent_width`, `editor_shape_style.rs`), and the brush (`editor_brush.rs`) mirrors it. A text drawn outside its shape is hit from a size the page measures and sends as data (`Input::TextExtent`, `editor_avatar.rs`, `name_hit`). Creation: `Gesture::Creating` → `create_shape` (default size centred on the press) or, past the drag distance and when `def.draw` is present, `Gesture::Drawing` with `drawing::drawn_box(press, pointer, shift, ratio, min, snap)`. Insertion by `paint_index(layer)`. The legend size is settled after every input by `settle_legend` (derived data, never a history operation). The resize uses `resize::resized` with `Limits { ratio, shift_ratio }`: with a ratio, a corner follows the pointer projected on the diagonal. Every kind with a `resize` part shows eight handles (`editor_resize.rs`, `scene.ts` `HANDLES`). Page rename (`editor_pages.rs`, `pages::clean_page_name`) trims, cuts at 80 and records one step.
- **Stacking** (`stacking.rs`, `membership.rs`): `is_free` = effective layer 100; `normalise` puts the unFIX elements before the free ones when a file is opened.
- **Export** (`src/app/export/`): `scene.exportParts()` gives the drawn groups of the current page in paint order; `exportBox` unions their rects (shadow, heads, labels) plus `MARGIN = 32`; `assembleSvg` sets the view box; the PNG is rasterized from the SVG; `exportFileName({ title, file, extra }, format)` already appends a cleaned `-<extra>` (decision 0063); the host has `saveExport(file, format)` and `saveExports(files, format)`. `ExportDialog.tsx` holds the format, scale, background, grid and All pages.
- **Selection bars**: the gateway publishes one session object per bar (`shapeSession`, `shapeStyleSession`, …) and `BoardPage.tsx` renders the matching toolbar.
- **Palette**: `src/app/paletteGroups.ts` maps each group to families and commands; the Facilitation tools group draws the family `note` (Post-it, Text) then the commands Legend, Cards, Import image.

## Goals / Non-Goals

**Goals:**

- A frame is one new row of the table and a few new parts read by the rules (the hit on a band, the ratio from the document, the corners only, no export), so that no rule reads the key `frame`.
- Every decision of a gesture (hit, creation, resize, ratio, name, rename, history) stays in the core, so that the replay and the parity hold; the page draws what the delta says and builds the export files.
- The export scopes reuse the one drawing path of the board and the existing single file host call.

**Non-Goals:**

- No presentation sequence panel, no presentation mode, no PDF (later changes `presentation-sequence`, `presentation-mode`, `presentation-pdf`); the frame keeps no order of its own beyond the paint order.
- No rotation, no style, no color, no fill, no label formatting for a frame; no other ratio than 16:9 and 4:3.
- No `HostAdapter`, IPC, preload or menu change (D16).
- No keyboard path to create a frame on the board other than the tile with Enter then a click (the board content is not exposed to screen readers, as decided for the batch).

## Decisions

### D1. The row of the frame (`board-model`)

A new `Family::Frame` and one row `frame` (name key `kind.frame`), inserted **first** in `DEFINITIONS` (the table is in layer order, back to front):

- `in_palette: true`, `legacy: false`, `role: FRAME = Role { contains: false, contained: false, hit: HitArea::Band, peer: false, footprint: false }`, `primitive: Rect`, `layer: 10`, `legacy_layer: 10`, `default_size: 1280 × 720`, `style.shadow: false`, `rotatable: false`, `connectable: false`, `legend_heading: None`, `text: None`, `draw: None`, `unique: false`.
- `resize: Some(ResizeSpec { min_w: 160, min_h: 90, keep_ratio: None, keep_own_ratio: false, corners_only: true })`: a new boolean `corners_only` (false on every other row) says that the edge handles are neither drawn nor hit.
- A new optional part `frame: Option<FrameSpec { default_height: 720.0, min_width: 160.0, band: 6.0 }>` (band in screen pixels). Its presence is what makes a kind a frame for the rules: the ratio comes from the document, the creation by a drag forces it, the height is settled from it, the export draws nothing of it, the name is hit.
- A new `HitArea::Band`: the shape is hit within `band / zoom` of its outline on either side, and on its name box (D4).

Alternative: reuse `HitArea::Surface` with the no-fill band of the free shapes (rejected: that band is tied to `def.draw` and the stroke width, and the frame needs its name hit as well).

### D2. Model fields

- `Shape.name: Option<String>` (`skip_serializing_if = "Option::is_none"`), read leniently: a value that is not a string reads as `None`. Written only for a frame (the rules write it only when `def.frame` is present). An empty name is written as no field.
- `Settings.frame_ratio: FrameRatio` (`Wide` = 16:9, the default, and `Standard` = 4:3), serialized as `"frameRatio": "4:3"` only for `Standard` (`skip_serializing_if = "FrameRatio::is_wide"`), and deserialized leniently: every value but the string `"4:3"` reads as `Wide`, with no error, so that a file never fails on it and the next save writes nothing (spec `document-file`). `FrameRatio::value()` gives `16.0 / 9.0` or `4.0 / 3.0`.
- No format version change: two optional fields that an older reader ignores.

### D3. The height is derived data (`editor_frames.rs`, new)

`settle_frames(&mut self)` runs where `settle_legend` runs (after every input, after an undo or a redo, after the open of a document): for every shape of every page whose definition has the `frame` part, `h = w / ratio`, the top left corner kept; a shape already right is not touched and nothing is recorded. Consequences: a change of ratio re-fits every frame with no history operation (spec "Changing the ratio is not an undo step"); an undo of a resize restores the recorded width and the settle gives the height of the current ratio (spec "An undone resize takes the current ratio"); a frame pasted from a document of the other ratio or read from a hand-written file takes the right height; the settle at open marks nothing modified. The history keeps recording whole shapes; the recorded height may be stale and is corrected by the settle in the same call, as for the legend.

### D4. The hit (`editor.rs`, `editor_brush.rs`, `editor_frames.rs`)

- **Line**: `distance_to_outline(point, rect) <= band / zoom`, the band 6 screen pixels on either side (spec "A frame is selected by its border and its name").
- **Name**: the core has no text layout, so the page measures the drawn name (12 screen pixels, the font of the interface) and sends `Input::NameExtent { id, name, width, height, t }` in **screen pixels**, as `TextExtent` is sent for the name of an avatar: recorded in the log, kept as transient state keyed by the id and the name, used only while the shape still has that name. The box in document units is `x = frame.x`, `bottom = frame.y − 4 / zoom`, `width / zoom` by `height / zoom`. Before a measure arrives, the name is not hit.
- **Order**: `Editor::hit` walks front to back, so every other shape is tried before a frame (rank 10); a press inside a frame, off the band and the name, falls through to the background.
- **Brush** (rectangle and lasso): the surface of a frame is the band and the name box (spec). A rectangle touches the frame when it meets the band (it crosses the line, or contains the frame) or the name box; a rectangle wholly inside the inner rectangle of the frame does not. The lasso uses the same two areas.
- **Double click**: a double click whose press hits the name box opens the frame for editing (D7); one on the line selects it and opens nothing (the frame has no `text` part, so the existing double click does nothing).

### D5. Creation (`editor_lifecycle.rs`)

- **Click**: `create_shape` reads the `frame` part: the size is `(default_height × ratio, default_height)` (1280 × 720 or 960 × 720), centred on the press, then the magnet as for every created shape. Insertion by `paint_index(10)`: after the frames already there, before every other shape. No parent (`contained: false`).
- **Drag**: `start_drawing` accepts a kind with the `frame` part as well as one with `draw`; `draw_to` calls `drawn_box(press, pointer, shift = true, ratio, (min_width, min_width / ratio), snap)`, so that the ratio is forced whatever Shift is, and the width is the larger of the horizontal distance and the vertical one times the ratio, as the spec says.
- **Name**: D6. **Selection** and **tool**: the new frame alone, the tool disarmed. **Escape**: as for a drawn free shape (removed, tool disarmed, nothing recorded). **History**: one `Op::Create`.

### D6. The default name (`board-model`, `editor_frames.rs`)

The core needs the word, so the model holds it as document data keyed by the language code, beside `default_page_name`: `frame_word(language: Option<&str>) -> &'static str` gives `"Cadre"` for `fr` and `"Frame"` otherwise. `default_frame_name(page, language)` = `"<word> N"`, N the smallest whole number from 1 such that no frame of the page has exactly that name. The dictionaries of `src/i18n/` hold the same words under `frame.defaultName` for the tile and the bar; a Vitest test in `src/app/board/gateway.test.ts` (the gateway being the one module that imports values from `core-pkg`) checks that the two agree, so the word lives in two places with a guard. `i18n` "The document holds no interface text" is modified to allow this one text (spec delta).

Alternative: the page sends the word with the tool (rejected: the name would depend on the interface language of the session and not on the document language, and the replay would need it in a new input anyway).

### D7. Renaming (`editor_frames.rs`, page `src/app/frames/FrameNameField.tsx`)

- A double click on the name sets `editing = Some(id)` (session state, as for a text). The page, seeing `editing` on a kind with the `frame` part, shows a single-line `<input>` over the name (12 screen pixels, its text selected, an accessible name from `frame.nameField`) instead of the TipTap overlay, built like `pages/RenameField.tsx` (Enter applies, Escape cancels, blur applies, `stopPropagation` on the keys so that the board takes none).
- Apply sends `Input::RenameFrame { id, name, t }`: `clean_frame_name` = trim, cut at 80 characters (counted in characters, as `clean_page_name`), and an empty result keeps the former name; a name equal to the former one records nothing; otherwise one `Op::Modify`. The input also closes the editing. Escape sends the existing close of an edit with nothing applied.
- `presentation-sequence` will send the same input from its panel.

### D8. Resize (`editor_resize.rs`, `scene.ts`)

- `kept_ratio()` returns the document ratio for a kind with the `frame` part; `Limits { min_w: 160, min_h: 160 / ratio, ratio: Some(ratio) }`, so that `resized` makes a corner follow the diagonal (with Alt about the centre).
- `press_on_handle` skips the four edge handles when `resize.corners_only`; the delta keeps `handles: bool` and the page draws the four corners only when the definition says `cornersOnly` (the page reads the definitions already).

### D9. Stacking (`stacking.rs`)

Rank 10 places a new frame by `paint_index` behind every other shape. `is_free` stays `layer == 100`, so the four commands and the context menu never move a frame. `normalise` (run when a file is opened) gets a first stable partition: the shapes of effective layer below 20 (the frames) first, then the unFIX elements, then the free ones, so a hand-written file that lists a frame after a Base still draws it behind. A paste or a duplicate inserts by `paint_index(effective_layer)` already.

### D10. Drawing (`scene.ts`, `figure.ts`)

- A new **frame layer** under the shapes layer, in **screen coordinates** (so that the line, the dashes and the name keep their screen size), rebuilt when its signature (the frames of the page, their names, the camera) changes, like the handle layers: per frame a group `data-part="frame"`, `data-shape`, with a `rect` (no fill, stroke `#2f80ed`, width 1, `stroke-dasharray="6 4"`) and a `text` (12 px, the interface font, fill `#2f80ed`, `x` on the left edge, baseline 4 px above the top edge). The group carries the tooltip and the accessible name of the kind, as every shape does. The selection outline and the corner handles come from the existing overlay.
- The frame is not a group of the shapes layer, so `scene.exportParts()` never sees it: the export draws no frame without a filter (spec `export`, "Frames are not drawn and do not widen the box"); a guard test asserts it.
- The page measures each name with the `text` element it draws and sends `NameExtent` when the name or the measure changes (not on a zoom: the size is in screen pixels).
- The tile: a figure in `figure.ts` (a 16:9 dashed rectangle in `#2f80ed` and a short bar above its top left corner), drawn by the page like the Steady Team tile; no file of `assets/pictos/` is needed. The Export frame button reuses the pictogram of the Export button.

### D11. The ratio setting (`input.rs`, `PropertiesDialog.tsx`)

`Input::SetFrameRatio { ratio: "16:9" | "4:3", t }`: a setting like the seven switches (no history entry, the redo stack kept, the modified state computed against the saved settings), then `settle_frames` re-fits every page. The Properties dialog gets a Presentation section after the Description: a heading and a `<select>` named `properties.frameRatio` with the two options; Apply sends `setFrameRatio` only when the value differs from the one shown at opening, as the Language selector does.

### D12. The export scopes (`src/app/export/`, `ExportDialog.tsx`, `gateway.ts`)

- **Dialog state**: `scope: 'page' | 'selection' | 'frame'` and `frameId`, never recorded (`choices.ts` unchanged). Opened by the Export button or the key: `page`. Opened by the Export frame button: `frame` with that id. Choosing `frame` preselects the first selected frame in the order of the selection, else the first frame of the page in paint order. `selection` is disabled when the selection holds no shape without the `frame` part; `frame` when the page has no frame. Any scope but `page` unchecks and disables All pages. The PNG size line uses the box of the scope.
- **Selection** (`scope.ts`, new, pure, Vitest): the ids to export are the selected shapes (a selected group gives its shapes, as the selection already holds them) and, at every depth, the shapes whose parent chain reaches one of them, minus the frames; the parts of `exportParts()` are filtered by these ids, in paint order; the box is `exportBox` of those parts (margin 32). The gateway gives the selection and the parent of every shape of the page from the delta it already holds.
- **Frame** (`scope.ts`): the parts whose part rect (the rect `exportBox` would add, shadow and heads included) intersects the frame rect; the box is the frame rect with **no margin**; `assembleSvg` gets an optional `clip` rect: it writes `<clipPath id="ttufx-frame-clip"><rect …/></clipPath>` in the `defs` and wraps the shape groups in `<g clip-path="url(#ttufx-frame-clip)">`, the background and the grid rectangles covering the view box. Fonts are collected from the kept parts only (the existing collection reads the parts it is given). The PNG path is unchanged (rasterized from that SVG at `ceil(w × scale)` by `ceil(h × scale)`), and the size limits apply to it.
- **Names**: `exportFileName({ title, file, extra: frame.name }, format)` for a frame (it already cleans and appends `-<extra>`, and an empty extra gives the base alone); `exportFileName({ title, file }, format)` for a selection. One file through the existing `host.saveExport`.
- **Nothing to export**: `canExport` becomes "the page holds a shape without the `frame` part"; `snapshotPages` skips a page that holds only frames.

### D13. The selection bar of a frame (`gateway.ts`, `FrameToolbar.tsx`)

`frameSession`: exactly one selected shape, with the `frame` part, no gesture, not editing → `{ id, box }`. `BoardPage.tsx` renders `FrameToolbar` (placed by `styleBarPlacement` as the other bars) with one icon button `frame-export` named `frame.export`; it opens the Export dialog with `{ scope: 'frame', frameId: id }`.

### D14. Choices made where the brief is silent

- **Palette place**: the Frame tile is the third tile of the Facilitation tools group, after the Text tile and before the Legend button (tiles before commands; the group lists families, and the family `frame` comes after `note`).
- **Default name number**: the smallest whole number free on the page for the current word (not a counter), so that names stay short and a deleted "Frame 1" is reused.
- **Empty rename**: keeps the former name (a page gets a default instead; a frame has no position to number it by).
- **A frame read with no name**: opens unnamed and draws no name; only its line is hit.
- **Copies keep the name** (two frames may share a name, as two pages may).
- **Rectangle and lasso**: the frame's surface is its band and its name, so the rules of `board-interaction` apply unchanged (a rectangle drawn inside a frame never selects it). Select all includes the frames.
- **Groups, alignment guides, the magnet, the composition commands**: unchanged; a frame takes part in them as any shape (no rule reads the kind). A frame in a group is drawn behind every shape all the same.
- **Minimum size**: 160 wide (90 high in 16:9, 120 in 4:3).
- **The Selection scope and connectors**: a connector is exported only when it is selected (or inside a selected group), like any shape; its attachments do not bring it.
- **The Frame scope** draws every shape that meets the rectangle, selected or not, and writes no shape that lies wholly outside it.
- **The file name of a selection** is the name of the document alone.
- **Scope with All pages**: All pages is for the whole drawing only.
- **The name of the field** and the bar are named in both languages (spec `i18n`).

### D15. Specs changed, and specs left unchanged

Changed: `frames` (new), `export`, `document-properties`, `document-file`, `icon-toolbar`, `shape-definitions`, `shape-resize`, `stacking-order`, `legend`, `pages`, `undo-redo`, `i18n`. The brief lists `export`, `document-properties`, `icon-toolbar`, `shape-definitions`, `legend`, `pages`, `i18n`; `document-file` (the new fields in the file), `shape-resize` (four handles instead of eight), `stacking-order` (a third zone; its definition of the unFIX elements by rank would otherwise take the frame in) and `undo-redo` (the frame ratio marks the document) are added because their current text would contradict the frame. Left unchanged: `board-interaction` (the surface of a frame is defined in `frames`, so its rules for a click, a rectangle and a lasso apply as written), `clipboard` (no rule names a kind; the frame scenarios are in `frames`), `connectors` (a non-connectable kind is never a target), `rotation` and `shape-shadows` (the row says no), `base-non-overlap` (no footprint), `desktop-shell` (the single file export is unchanged; the desktop scenario of the name is in `export`), `shape-lifecycle` (a tile arms a tool as before).

### D16. Shell and HostAdapter

Nothing new goes through the `HostAdapter`: the frame and its gestures are pointer input handled by the core; the export of a frame or of a selection is one file given to the existing `saveExport` with its suggested name (the native save dialog in the desktop app, a download in the web build). No IPC, preload, menu or Electron change. The gate runs with `--desktop` (a new gesture in the shared pointer path, and the name of the native save dialog checked by a desktop scenario).

### D17. Replay and fluidity

- **Replay**: three new `Input` variants (`NameExtent`, `RenameFrame`, `SetFrameRatio`) are data of the log; a new fixture `crates/board-core/tests/fixtures/frames.json`, recorded on purpose (`UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "frames"`), replayed by `crates/board-core/tests/replay.rs`. Every existing fixture is replayed unchanged first: no existing fixture holds a frame, and the new row is the first of the table (the index of every other row moves by one), so a fixture that depends on a table index would show it.
- **Fluidity**: two new cases in `e2e/fluidity.spec.ts` on the baseline plus 40 frames (`framesBaseline()`, frames of 1280 × 720 tiled over the baseline): "Dragging a shape across a page of many frames" and "Drawing a frame on a page of many frames". Measured before (the existing free drag case, three runs) and after; the numbers go in the table below. The hit of a frame is one distance per frame, after every other shape; the frame layer is rebuilt on a camera change only.

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag at baseline size | 0.8 / 0.3 / 16.7 / 16.7 | 0.7 / 0.3 / 16.7 / 16.7 |
| Dragging a shape across a page of many frames (new) | – | 0.7 / 0.3 / 16.7 / 16.7 |
| Drawing a frame on a page of many frames (new) | – | 0.7 / 0.5 / 16.7 / 16.7 |

### D18. The decision record

During apply: `docs/decisions/0080-frames.md` (next free number): the frame as a marker (look, place, no export), the hit by the band and the name, the locked ratio as a document setting with the height as derived data, the default name in the language of the document (the one exception to "no interface text"), the export scopes and their names, the fluidity measured. Its row in `docs/decisions/README.md`. `unfix/` is not edited: the frame is outside the unFIX norm (it is a presentation aid, not a symbol).

## Risks / Trade-offs

- [The default name writes a word of the language in the document] → the owner decided it; the exception is written in `i18n` and the word is guarded by a test that compares the core and the dictionaries.
- [The height is not recorded faithfully in the history] → the settle corrects it in the same call; tests cover an undo of a resize after a change of ratio.
- [A new first row shifts the index of every row] → nothing should index the table by position; the replay of every fixture and the full suites show it if something does.
- [A press near the line of a frame now selects the frame where it used to hit the background] → the band is 6 screen pixels; a shape in front still wins; existing tests have no frame.
- [The frame layer in screen coordinates is redrawn on every camera move] → a handful of elements per frame; the fluidity cases guard it.
- [Clipping in the SVG] → a `clipPath` defined in the file, no external reference; tested on the SVG and on the PNG pixels.

## Migration Plan

No migration: two optional fields with defaults, the format version unchanged; a document without a frame and in 16:9 is written exactly as before. Rollback is a revert of the change; a file that holds a frame is refused by an older build, which has no definition for the kind (`document-file`, "Files that are refused"), as a file with a connector was before `connectors-model`; a file without a frame opens in an older build as before.

## Choices made during apply

- **Fluidity before** (task 1.1): `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps -g "Free drag at baseline size"`, three runs, measured after the model row of group 2 (the board-core of the first Red commit does not build, the shape literals lacking the new `name` field; the row changes no behaviour, the frame being absent from the baseline): move p95 0.8 / 0.8 / 0.7 ms, draw p95 0.3 / 0.3 / 0.3 ms, median frame 16.7 ms each, idle frame 16.7 ms each.
- **Nothing to export** (tasks 5.1 and 5.2): no code was needed. The frame layer of group 4 keeps every frame out of the shapes layer, so `scene.shapeCount()` (the `canExport` of the Export button) and `snapshotExport` (which gives no snapshot for a page with no part, so `snapshotPages` skips it) already count no frame. The four scenarios of group 5 are guards. The scenario "Frames are not drawn and do not widen the box" and the modified "A new kind needs no change to the export" live in `e2e/export-more.spec.ts`, where the requirement "The file holds the whole drawing and nothing else" already is.
- **Moving a frame** (tasks 7.1 and 7.2): no code was needed; the role of the row (`contains: false`, `contained: false`, `footprint: false`) already makes a frame move alone, never a parent, and no obstacle for a Base. The eight tests of group 7 are guards.
- **The frames in the file** (tasks 13.1 and 13.2): `settle_frames` at the open of a document was written with the rest of design D3 in task 9.2 (the open is where `settle_legend` already ran), so the tests of group 13 pass at once and are guards; the serde of `name` and `frameRatio` came with group 2. The clipboard scenarios run while another Playwright run wrote `test-results/` failed on a missing trace file (ENOENT) and pass alone.
- **The legend and the pages** (tasks 14.1 and 14.2): no code was needed; the row states no legend heading and the page duplicate copies every shape in paint order. The five tests of group 14 are guards.
- **A list of frames needs a shape to export**: the spec scenarios "The frames are listed in the order of the page" seed frames only, but a page of frames only disables the Export button ("A page of frames only disables the button"); the tests add a Post-it. The desktop scenario of task 15.3 (`e2e-desktop/export.spec.ts`, "Desktop: the save dialog proposes the name of the frame") was written after the Scope of task 15.4 (a resumed apply): it passes on its own commit and was seen failing on 4bebe46b, the commit before the Scope (no `export-scope-frame` in the dialog); its commit says so.
- **The words in both languages** (tasks 17.1 and 17.2): every key was added with the group that uses it (9, 10, 11, 15, 16), so the five Playwright scenarios and the Vitest test of group 17 pass at once (guards) and task 17.2 needs no code. A modal dialog owns the window in the web build (the language command does nothing while one is open), so "The scope is named in both languages" switches the language between two openings of the Export dialog.
- **Fluidity after** (tasks 19.1 and 19.2): the two frame cases passed at once (guards), so no profiling or fix was needed. The whole `e2e/fluidity.spec.ts` ran three times on port 5191 (`TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`), 12 cases passed in each run. Free drag: move p95 0.7 / 0.7 / 0.8 ms, draw p95 0.3 ms each, median frame and idle frame 16.7 ms each. Dragging a shape across a page of many frames: move p95 0.7 / 0.7 / 0.8 ms, draw p95 0.3 ms each, 16.7 ms each. Drawing a frame on a page of many frames: move p95 0.7 ms each, draw p95 0.5 ms each, 16.7 ms each. The first full run failed on the case "Free drag with every shadow at baseline size", which checks that every kind of the table is drawn by reading the shape groups only; the frame is drawn by its own layer (D10), so the check reads that layer too (a test commit with the same intention; only the chromium-fluidity project runs it).
- **The whole suites** (task 20.1): `npm run test:unit` passed (888 tests). The full `npm run test:e2e` (port 5191) showed three failures. Two are expectations that the specs of this change legitimately changed and that only the full run reaches: the Facilitation tools order and the 33 shape tiles in `e2e/unfix-cards.spec.ts` (spec `icon-toolbar`), and the 51 kinds with 51 names in `e2e/image-import-more.spec.ts` (spec `shape-definitions`); both edited with the same intention in one test commit. The third, "The measure and the fit follow the font › A font that fails to load leaves the board usable" (`e2e/text-style.spec.ts`), is not caused by this change: the test aborts every `woff2` and expects `document.fonts.check('16px "Caveat"')` to be false, but a Caveat font is installed on the machine of this run (`~/Library/Fonts/Caveat-400.ttf`, since 2026-11-09), so the check is true whatever the page loads. It touches no frame code and fails the same way alone; the test is left unchanged, and it should pass on CI and on a machine without that font.
- **Decision record** (task 21.1): `docs/decisions/0080-frames.md` was written during the apply and completed at its end (the replay and the fluidity measured, the "Not done yet" list removed); its row in `docs/decisions/README.md` names what the owner should check.
- **Final checks** (task 21.2): `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` (1936 passed), `npm run test:unit` (888 passed) and `openspec validate frames --strict` are green; the history passes `tdd-check.sh` (TDD: OK). The full `npm run test:e2e` gave 3854 passed and one failure, the Caveat font test above; the 13 cases of the chromium-fluidity project depend on the chromium project and were run on their own three times (12 passed each run, task 19.2). `npm run test:desktop` gave 228 passed, 6 skipped and one failure, "The application is called TimeToUnfix › macOS: the system names the development launch TimeToUnfix" (`lsappinfo` finds no application for the pid of the launch). Both failures were replayed on the merge base with `main` (7448fb32) in a temporary worktree and fail there the same way: they come from the machine of this run, not from this change, which touches nothing in `electron/` or `scripts/`.

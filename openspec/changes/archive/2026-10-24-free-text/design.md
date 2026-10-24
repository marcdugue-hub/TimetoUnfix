# Design

## Context

See `proposal.md` - Why for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- Every kind is one row of `crates/board-model/src/definitions.rs`; the rules read `role`, `primitive` and the optional `TextSpec` / `ResizeSpec`, never the key. A free shape is hit on its whole surface, has no parent and no footprint, and is inserted by its layer rank (`crates/board-core/src/editor_lifecycle.rs`, `placement.rs`).
- `TextSpec` already carries the fit of a text: a range of whole font sizes (`min_font`, `max_font`), a padding, a line height, an area given by insets, the color and the alignment, `grow` (the text may change the shape's height) and `opens_on_create` (the post-it). The font size is derived by `src/app/text/fit.ts` from the text and the box and is never stored; the page measures with the browser (`measure.ts`), because the core has no layout.
- The post-it is the model of a text that opens on creation and grows: `commit_text` stores the text and `max(h, minHeight)`, the overlay draws the growth while typing (`setGrowth`), and the resize asks the page for the height the text needs at the smallest font (`TextMeasured`), which only raises the minimum height (`editor_resize.rs`).
- The free text needs the opposite in its auto mode: the height must equal the wrapped text, so it must be able to shrink, and the font must be fixed at 16 instead of fitted.
- `Handle` (`crates/board-core/src/resize.rs`) already tells a left/right edge from a top/bottom edge and a corner, but nothing reads it besides the arithmetic: the resize applies the same limits whatever the handle.
- A shape carries optional fields written only when set (`text`, `avatar`, `fill`), read with a default and serialized as a whole by the codec and the clipboard; the document settings follow the same rule with no format version bump (decision 0012, `base-toolbar` design D1).
- `figure()` draws a shape and its palette tile from the definition; `Tile.tsx` adds a note pictogram for the Note family when the definition has none. `src/layering.test.ts` and `crates/board-core/tests/layering.rs` keep the layers apart: only the gateway imports values from `src/core-pkg`.

## Goals / Non-Goals

**Goals:**
- One new row and one new optional field: the kind, the role, the mode and the height fit the table and the shape data, with no branch on the key in any rule.
- The height of the auto mode is data, measured by the page and stored by the core, exactly as the post-it's growth already is, with one meaning for the existing measure input.
- The resize enters the fit mode from the handle that changes the height, as one gesture and one history entry, Escape included.
- A drawing rule that a kind with no fill and no outline draws no surface, so the text and the selection outline are all that is shown, and a tile that shows it.
- No change to the `HostAdapter`, the file format version or the replays of the sessions already recorded.

**Non-Goals:**
- No rotation, no text box that widens by itself, no font choice by the user, no padding control.
- No way back from the fit mode to the auto mode, no third layout, no stored font size.
- No change to the Post-it, the labels or the avatar name; no new family, no new pictogram asset.
- No new palettes count of unFIX symbols (the free text and the Post-it stay editor kinds, outside `unfix/`).

## Decisions

### D1: The kind is a row, the mode is a shape field, the auto font is a definition part

`definitions.rs` gains one row after `postIt`:

- key `text`, name key `kind.text`, family `Family::Note`, role `Role::Free`, primitive `Rect`, layer **110** (in front of the Post-it at 100; 90 stays free for the stars and badges, L8 in `unfix/02-lire-le-schema.md`);
- default size **200 × 20.8** (one line: 16 × 1.3);
- style `fill: None`, `stroke: "none"`, `stroke_width: 2` (the width of the selection outline, as for the avatar), no dash, no rim;
- no pictogram, no avatar; `resize: Some({ min_w: 40, min_h: 20.8 })`;
- `text: Some(TextSpec { min_font: 8, max_font: 72, padding: 0, line_height: 1.3, area: zero insets, align: Left, color: "#1f1f1f", grow: true, opens_on_create: true, placement: Inside, plain: false, auto_font: Some(16) })`.

`TextSpec` gains `auto_font: Option<f64>`, `None` for every existing row. Its presence is what says "this kind has a second layout": the fitted range stays `min_font..max_font`, and the auto mode draws at `auto_font` with the height of the wrapped text. The mode itself belongs to the shape, not to the kind, because the same kind is in auto or in fit: `Shape.text_fit: bool`, `#[serde(default, skip_serializing_if = "is_false")]`, written as `textFit: true` only in the fit mode (D8). An absent field reads as auto, and `is_false` already exists for the avatar's `lead`.

Alternative rejected: two kinds (`text` and `textFit`) would duplicate the row and make the palette show two tiles; a `TextSpec` with a second range would say nothing about which one the shape uses.

### D2: The auto height is the page's measure, applied exactly; the fit height keeps the post-it's growth

The existing measure input `TextMeasured { id, width, minHeight }` already carries "the height the text needs at that width" and is sent after each step of a resize. Its meaning becomes mode-aware, with no new input and no change for the post-it or the existing replays:

- the gateway asks the scene for `neededHeight(id, width)`, which uses the **effective spec** of the shape (D4): the height at 16 in auto, the height at 8 in fit;
- `editor_resize.rs` applies it per mode: for an auto free text it **sets** `h` to the reported height (bounded below by the definition's one line, 20.8), so the box may shrink; for a fitted text and for the post-it it raises the minimum height as it does today (`r.text_min`);
- `commit_text` applies the same rule at the end of an edit session: exact for an auto free text, `max` for a fitted one. The reported height is the measure at the session's last text, so the session's single `Entry` carries the text and the final height together.

The overlay and the scene work out the mode from the effective spec: `exact = grow && minFont === maxFont` (the auto free text). An exact text is drawn at the reported height, smaller or larger; a grow-only text keeps `max(box.h, needed)` as today (`overlay.ts`, `scene.setGrowth`). An empty auto text reports `line_height × auto_font` = 20.8, not the zero height of an empty measure.

The stored auto height is refreshed when the shape is created (the model's 20.8), when a session commits, and after each width-resize step. It is not recomputed on open or on camera moves: a file's stored height is kept until the next of those gestures (D10).

### D3: The resize reads the handle to enter the fit mode

`apply_resize` already receives the handle. For a shape whose definition has `auto_font`:

- when the gesture has started (4 screen pixels travelled) and the handle is `T`, `B` or a corner, set `text_fit = true` on the shape before applying the box;
- for `L` and `R`, never touch `text_fit`; the height is left to the measure (D2), so a width drag keeps the mode and the text re-wraps.

The flag lives in the shape's `before`/`after` of the gesture: `Entry::between` and `cancel_resize` compare and restore the whole shape, so the mode change is part of the same undo step, the same Escape and the same redo, with no code of its own. A press released before 4 pixels never starts a gesture, so it never changes the mode.

The minimum size of the kind is `40 × 20.8`; in the fit mode the text at the smallest font raises the minimum height through the existing `text_min` path (`text_grows` is true for the free text). Shift, Alt and the clamp of `resize.rs` are unchanged: a free shape is not clamped by the non-overlap rules.

Alternative rejected: a separate input to enter the fit mode. It would split one gesture into two history entries and could leave the mode set after Escape.

### D4: The page derives the effective text spec from the mode

A function in `src/app/text/` turns a definition and a shape into the spec the drawing and the editor use: when the kind has `autoFont` and the shape is not fitted, `minFont = maxFont = autoFont`; otherwise the definition's spec. `scene.textNodes`, `scene.fitFor`, `scene.neededHeight`, `overlay.open` and the tile use it, so no drawing code branches on the kind. The existing fit and measure caches key on the spec values already (`FitCache.key`), so the two modes never share an entry. Headings scale through the em sizes of `rich-text.css`, as in a Post-it.

A free text is drawn with the text area equal to its whole box (`area` is zero insets, `padding` 0): with no background, a padding would only shrink the writing area for no visual reason.

### D5: A kind with no fill and no outline draws no figure; the selection outline stays

`figure()` returns no element for a definition whose style has no fill, no stroke and no rim when the shape is not selected, and only the blue selection outline when it is selected. Nothing else changes: the scene still applies the existing signature and `data-*` attributes, and the hit test is the box of a free shape, not its drawing. The free text therefore shows its text and, while selected, the usual outline. This rule is read from the definition, not the key, so any future kind with no surface behaves the same and the tile can reuse it (D6).

### D6: The Text tile is three plain lines on a transparent square

The brief allows a letter or lines drawn with plain SVG, or a pictogram from `assets/pictos/` with its license. Three lines need no asset, no license row and no font, and they differ clearly from the Post-it tile, which keeps its pale yellow square and its note pictogram.

`Tile.tsx` appends the elements of `figure()`; when the figure drew nothing (the free text, by D5) it appends three short lines in the color of the kind's text (`#1f1f1f`) and skips the note-pictogram fallback. The rule is "a tile whose figure draws nothing shows writing", so no key is tested and the free text stays a definition.

### D7: The palette lists 25 tiles, the Note group is named "Notes"

The palette filters the table by family and keeps the table order, so appending the row after `postIt` puts the Text tile right after the Post-it tile in the Note group with no palette code change. The group label `palette.family.note` becomes "Notes" / "Notes": the group no longer holds only a Post-it, and calling a Text tile a Post-it would be wrong. The counts of the specs and of the palette tests change from 24 to 25; the order of the families and of the tiles is otherwise untouched. The i18n dictionaries gain `kind.text` ("Text" / "Texte") with the other kind names; the document holds only the key.

### D8: The file carries one optional boolean and the kind, with no version bump

`Shape.text_fit` is serialized as `textFit` only when true, read with a default of false, and carried by the codec and the clipboard with no code of their own (they serialize the shape as a whole). The format version stays 1, as for `fill` and `avatar`: the field is additive and optional, a document with no fitted free text is written exactly as before, and two saves of the same document at the same time stay byte for byte identical. The kind travels as the `kind` key of every shape; a file that names a kind with no definition is still refused by the codec.

### D9: Shell-dependent parts

**None through the `HostAdapter`.** The kind, the mode and the height are written and read by the Rust codec inside the bytes the host already moves; the tile, the drawing, the editor and the measure are page code. No IPC handler, dialog, window, menu entry, preload function or native surface changes. The web build and the desktop shell behave identically.

### D10: Choices made where the brief leaves a point open

Recorded here because the run cannot ask the owner:

- "At the click" is read with the rule of `shape-lifecycle`: the box is **centered on the click** like every created shape. A one-line-high box makes the reading harmless.
- One line is **20.8 document units** (16 × 1.3), which is the created height and the floor of the auto height; the brief gives only the minimum width of 40, so the minimum height of the definition is that same line.
- The text area is the **whole box**, padding 0 (D4).
- A height drag that would make a fitted box shorter than its text at 8 grows the box **downwards**: the top edge stays and only the bottom moves, as for the Post-it's growth. The reverse would move the box under the pointer.
- In the fit mode, erasing text never shrinks the box and a later edit re-fits the font; a width drag in the fit mode keeps the dragged height and the mode.
- A file whose auto free text carries a height that does not match its text is **not corrected on open** (no gesture happens); the next edit or width resize stores the right height. Correcting on open would change the document without a gesture and without a history step.
- The Note family label is renamed "Notes" (D7).
- The layer rank is **110** rather than an equal 100: the brief allows both, and a later rank cannot be inserted between two equal ones, while a free text over a Post-it is the common case that must stay readable.
- The Text tile is drawn as three plain lines rather than a letter or a new pictogram (D6): no asset, no license row, and a clear difference from the Post-it tile.

## Risks / Trade-offs

- [A height that depends on the browser's layout, rounded to a fraction of a unit, so 20.8 can be stored as 20.796875] → The created and empty heights are the model's 20.8 and the page reports `line_height × auto_font` for an empty text; the e2e comparisons allow a tolerance of 0.1 on measured heights, as the Post-it tests already do. Undo and redo compare stored values, so they stay exact.
- [A feedback loop between the width, the measure and the height during a resize] → The auto height depends on the width only, and the measure is applied once per pointer move before the frame is painted, as for the Post-it's growth; a repeated measure for the same width is idempotent (`text_measured` checks the width).
- [The fit mode can never be undone by a gesture other than undo, which may surprise] → It is the owner's decision for this change; Escape and undo both give the auto mode back when the gesture was the last action.
- [Old parity fixtures] → The kinds and the inputs they record are untouched (`TextMeasured` keeps its field and its meaning for the post-it); no fixture is regenerated for this change. A new scenario recorded on purpose would be committed with its diff explained.
- [The palette count changes in tests that assert 24 tiles] → Those assertions follow the spec change (25 tiles); no other test is weakened.

## Migration Plan

None for the data: no format version bump, no setting, no asset. An older application opening a file that holds a free text refuses it, as it refuses any unknown kind (see `document-file`); a newer application opens every older file unchanged.

## Open Questions

None that would change the specs, the approach or the tasks. The choices about the Note family label, the created height, the fit growth and the tile are recorded in D10 and D6.

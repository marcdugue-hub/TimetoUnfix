# Design

## Context

See proposal.md for the why. The change `text-size` (archived 2026-11-24, decision 0091) left the hook this change fills: `src/app/text/size.ts` `effectiveTextSize(shape, familySize)` and `documentFamilySize()`, which returns `undefined`; `src/app/text/spec.ts` `textSpecFor(def, shape)` turns an effective size into a fixed spec (`minFont = maxFont = size`, `imposed`, `exact`) used by the scene, the overlay, the gateway measures and the exports. In the core, `one_line(shape)` reads `font_size` for the floor of an auto free text, and `editor_text_size.rs` applies the heights the page measured (`h = max(h, min_height)`, exact for the auto free text). The document settings (`board_model::Settings`, `crates/board-model/src/lib.rs`) are lenient, optional members; their changes are not undo steps today, but the document colors, which live beside them on `Document`, are one step through `Input::SetDocumentColors` and `Op::DocumentColors`, a history entry that belongs to no page (`editor_document_colors.rs`). The Properties dialog (`src/app/properties/PropertiesDialog.tsx`, `DocumentColorsSection.tsx`) hands its values to `BoardPage.applyProperties`, which calls the gateway once per kind of value. `ShapeDef` already has a `family: Family` (the palette family: Base, Forum, Turf, Crew, Person, Note…), which does not separate a Base from a marker, joins nothing of Base and Turf, and has no frame name or legend text. The frame name is drawn at `FRAME_NAME_SIZE = 12` screen pixels in `scene.ts`; the legend draws its header at 14 and its names at 12 (`legend-layer.ts`), its names cut by a clip path of the card. `doc.shapes` holds the shapes of every page.

## Goals / Non-Goals

**Goals:**
- One new column (the text family), one optional settings member, one core input that makes the colors and the sizes of an Apply one history entry, one function that gives the family size of a shape, shared by every drawing path.
- Nothing changes for a document with no family size: the parity fixtures replay unchanged.

**Non-Goals:**
- A family size per page: the sizes belong to the document.
- Changing the layout of the legend or the place of a frame name with their size.
- A size for the description of the document, the miniatures of the legend, the letters of the stars or the numbers of the badges.

## Decisions

### D1. The family is a column: `TextFamily`, `ShapeDef.text_family`, `MarkerSpec.text_family`

`board-model` gains `enum TextFamily { AvatarName, MarkerName, BaseTitle, CrewTitle, ForumTitle, PostIt, FreeText, ShapeLabel, ConnectorLabel, FrameName, Legend }` (camelCase, exported to the page), `ShapeDef.text_family: Option<TextFamily>` (`tsify(optional)`) and `MarkerSpec.text_family: TextFamily` (`MarkerName` on the four Base rows). The family of a shape is read through its definition and its mode: `marker.text_family` when the shape is drawn as a marker, `text_family` otherwise; never through the key. A Rust test of `definitions.rs` (and a Vitest on the definitions the binding returns) checks that every row with `text`, `frame` or `layout` has a family, no other row has one, 40 rows have one, and every marker part names `MarkerName`. Alternatives considered: reusing `Family` — refused, it is the palette grouping and mixes concerns (no marker, Base and Turf apart, no frame name); putting the family inside `TextSpec` — refused, the frame and the legend have no `TextSpec`, so two homes would be needed anyway.

### D2. The values: `Settings.text_sizes: TextSizes`, a struct of eleven optional members

`TextSizes { avatar_name: Option<u16>, marker_name, base_title, crew_title, forum_title, post_it, free_text, shape_label, connector_label, frame_name, legend }`, camelCase, each member `skip_serializing_if = "Option::is_none"` and read by the lenient reader of `fontSize` (round, clamp 6..200, a value that is not a number reads as `None`); unknown members are ignored (no `deny_unknown_fields`). `Settings.text_sizes` is `#[serde(default, skip_serializing_if = "TextSizes::is_empty", deserialize_with = "text_sizes")]`, the reader giving `TextSizes::default()` for a value that is not an object. `TextSizes::get(TextFamily) -> Option<u16>` and `set` keep the mapping in one `match`. The struct field order fixes the order of the members in the file, so saving stays repeatable. Format version stays 1. Alternative considered: a `BTreeMap<TextFamily, u16>` — refused: Tsify gives the page a `Map` type rather than a plain object, and the lenient per-value reading is simpler with fields.

### D3. One core input for the undoable part of the dialog: `ApplyDocumentStyle`

`Input::ApplyDocumentStyle { colors: Option<Vec<DocumentColor>>, text_sizes: Option<TextSizes>, heights: Vec<TextHeight>, t }`, `TextHeight { id: ShapeId, min_height: f64 }`, handled in a new `editor_document_style.rs`. With no gesture running (the guard of `set_document_colors`), it builds one list of ops: the ops of the colors (the body of `set_document_colors` is split into a function that returns its ops and the new slots, so that `SetDocumentColors` keeps its behaviour and the recorded sessions replay unchanged), then `Op::TextSizes { before, after }` when the sizes differ (each `Some` re-clamped in Rust), then, for each `TextHeight` whose shape exists on any page, holds no `font_size`, has a growing text part and belongs to a changed family, the height rule of `set_text_size` at its new effective size (D4): grow only for the Post-it and the fitted free text, exact with the one-line floor for the auto free text; a non-finite or non-positive `min_height` is ignored. One history entry when the list is not empty, belonging to no page like `Op::DocumentColors`; nothing otherwise, the redo stack kept. Undo and redo of `Op::TextSizes` swap the settings member. Alternative considered: a separate `SetTextSizes` input sent after `SetDocumentColors` — refused, it would make one Apply two steps; folding sizes into `SetDocumentColors` — refused, the name would lie and the recorded sessions carry that input.

### D4. One effective size in the core

`one_line(shape)` becomes `one_line(shape, &settings.text_sizes)`: the line height of the kind times `shape.font_size`, else the family size of the shape (D1, with `is_marker` for the mode), else the default height of the kind. It is the only size-dependent rule of the core; every other height still comes from the page measured at the effective size (`TextMeasured`, `CommitText.min_height`, `SetTextSize.min_height`, `TextHeight`). Its callers in `editor_edit.rs`, `editor_text_style.rs` and `editor_text_size.rs` pass the settings.

### D5. The page reads the sizes from the delta

The delta carries `textSizes` on every delta, as it carries the other settings. The page function becomes `documentFamilySize(textSizes, def, shape)` (`size.ts`): the family from D1 (`isMarker` chooses the marker part) and its size, `undefined` for a family with none, for the frame and for the legend (those two are drawn by their own code, D7 and D8). `textSpecFor(def, shape, textSizes)` takes the sizes; the scene holds the last sizes and passes them, the overlay, the gateway measures and the exports read them from the scene. The content key of a drawn shape gains its effective size, so a change of a family redraws exactly the shapes of that family; the scene redraws every frame name and every legend when `frameName` or `legend` changes. The toolbar placeholder needs no new code: it already shows the drawn effective size (`textSizeOf`).

### D6. The heights of every page are measured by the gateway

`BoardGateway.applyDocumentStyle({ colors?, textSizes? })` reads `board.document()`, and for every shape of every page with no `fontSize`, a growing text part and a family whose size changes, measures `layout.needed` at its width and its new effective size (the scene's layout measures a text from data, without drawing the shape), and sends one `ApplyDocumentStyle`. `setDocumentColors` stays for its other callers and tests.

### D7. Frame names

`scene.ts` draws the name at `textSizes.frameName ?? FRAME_NAME_SIZE` screen pixels (the size is divided by the zoom like the 12 of today); `frameNameExtents` measures the drawn name, so the hit area follows. No export draws it.

### D8. Legend

`legendLayer` takes `nameSize` (`textSizes.legend ?? 12`) and draws the header at `Math.round(nameSize * 14 / 12)`; the board and the exports pass the same value. The layout (`LegendLayout`: width 300, header 32, row 28) does not change. The clip path keeps the horizontal cut of a long name (spec `legend`) and is extended vertically so that a size taller than a row is not cut.

### D9. The Text sizes section

A new `src/app/properties/TextSizesSection.tsx`, after `DocumentColorsSection`, one row per family in the order of D1, each a `TextSizeControl` (the component of `text-size`) driven by local state: `set` stores the clamped value in the row, `step` steps from the value or the placeholder, `auto` empties the row; nothing reaches the gateway before Apply. The placeholder of an empty row is the reference size of the family, a pure function `familyReferenceSize(family, definitions)` (Vitest): 12 for the frame names and the legend (the page constants of D7 and D8), otherwise the largest `autoFont ?? maxFont` of the text part of the kinds of the family (the marker part for `markerName`), which gives 8, 8, 14, 14, 14, 72, 16, 16, 14. `TextSizeControl` gains an option that lets Escape reach the dialog (in a toolbar it stays stopped), so that Escape closes the dialog, as the spec states; Enter stays inside the row. The dialog's `onApply` gains `textSizes` (only when a row differs from what the dialog showed at opening), and `BoardPage.applyProperties` calls `applyDocumentStyle` when the colors or the sizes changed, instead of `setDocumentColors`.

### D10. Choices made on the brief

- "Free texts and text boxes" is one family, the free text kind in both modes (auto and fit); "text box" in this project also names the label box of `text-box`, which belongs to the family of its shape. The row is named "Free texts" / "Textes libres" so that it does not suggest the label box.
- "Written on Apply with the rest of the dialog as one undoable step" is read as: the undoable part of an Apply (the document colors and the text sizes) is one step; the title, the author, the description, the language and the frame ratio keep their rule (no step).
- The empty field of the dialog shows a greyed number, like the toolbar control, not the word "Auto": the control has no visible word (`text-style`), and the pressed Auto button says the row is automatic. The number is the size a short text of the family takes with no size.
- The legend keeps its layout; only its text sizes change. The header ratio 14/12 is rounded to the nearest whole number.
- Base and Turf titles are one family, as the brief lists them; a Base drawn as a marker leaves it for the Base marker names.

### D11. HostAdapter

Nothing goes through the shell: no HostAdapter, IPC or preload change. The change is not touchy (`npm run test:desktop` is not required).

### D12. Existing tests that the change alters

Every Rust literal of `Settings` and of `MarkerSpec` gains the new member (compile-level, in the Red commit as `Stub:`). The e2e tests of the Properties dialog that walk the focus with Tab from the last control (document-properties › "The focus stays inside the Properties dialog", › "The document color controls work with the keyboard") keep their intention; any assertion on the last control before Apply is edited with the reason in the commit. The parity fixtures are not regenerated: no recorded session sets a family size, `SetDocumentColors` is unchanged, and an element with no family size measures as before; a replay failure is a bug.

### D13. Decision record

During apply, `docs/decisions/0092-text-size-defaults.md` (next free number; check at apply) records D1, D2, D3 and D10, with its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [The page measures shapes of pages that are not drawn] → the measure reads data only (`layout.needed` with text, width and spec); a Rust test covers the core side and an e2e test checks a Post-it of another page grows (document-properties › "Avatar names at 12 draw every avatar name at 12" covers the other page for names; the tasks add a Rust test for a Post-it of another page).
- [The core and the page disagree on the family of a marker] → both read the marker part and the same threshold (`is_marker` / `isMarker`), tested on both sides.
- [A change of family redraws many shapes] → only the shapes whose effective size changed get a new content key.
- [Escape inside a dialog field closes the dialog where a toolbar field only cancels] → the option is explicit on the control and tested in both places.

## Migration Plan

None: an older file reads with no text size and draws as before; the format version stays 1. A file with `textSizes` opened by an older build ignores the unknown member (serde default) and draws at today's sizes.

## Apply notes

- The e2e tests seed the family sizes through the hook (`seed` with `settings.textSizes`, read as a
  file reads them) rather than through a built file, until the dialog writes them; the dialog and
  the file paths have their own scenarios.
- The README of the archive is unchanged (D12): it names "the settings" without listing them, and a
  new sentence would change the bytes of every file.
- The Text sizes section is drawn only while the dialog is open: its controls carry the test ids of
  the toolbar control (`text-size-input`…), which stays the only one on the page otherwise.
- The field of a row is named "<row>, Text size"; minus, plus and Auto keep the names of the
  toolbar control.
- `FRAME_NAME_SIZE` and `LEGEND_NAME_SIZE` (12) live in `src/app/text/size.ts`, read by the scene,
  the legend layer and the placeholders of the dialog.
- The keyboard scenario of the section ("The text size controls work with the keyboard") was
  written with the Apply scenarios (group 9), since it ends with the document holding the size.

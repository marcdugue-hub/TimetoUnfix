# Proposal

## Why

The editor now draws many symbols: four Base types, Turf types, seven Crews, ten Forums, Investment Horizon stars, lifecycle badges, Teaming Options, the Lead marker and the Base marker. A board shared with someone who does not know unFIX is hard to read, and drawing a key by hand means copying each symbol and keeping it in step with the diagram. A legend that the editor generates from the document, in the language of the document, removes that work and cannot go out of date.

## What Changes

- A **Legend button** joins the Notes group of the side palette, right after the Text tile. It is a command, not a tile. It inserts the legend at the center of the visible board; when the document already holds a legend it selects it and centers the view on it instead. **One legend per document.** Inserting is one undo step; deleting is a deletion like any shape.
- The legend lists **one row per symbol actually used**: a miniature drawn by the same figure code as the shape, and its name. Order: Base types, Turf types, Crew types, Forum types, stars, lifecycle stages (one row per number used, with the stage name for 1 to 10), Teaming Options, the Lead marker, the Base marker. Post-its, texts, images, cards and ordinary avatars are not listed; a Base drawn as a marker is listed as a marker only. A header "Legend" and, when nothing is listed, a line "No symbol yet".
- The rows are **derived, never recorded**: a pure function of the document in the core, recomputed at every change, undo, redo and open. The file holds the legend shape (kind, place, size) and no row.
- The names come from the dictionaries, in the **language of the document** (`document-language`); the unFIX terms stay in English and the French type names are those of the French cards already in the dictionaries. Switching the language relabels the legend at once.
- The legend is a **free shape** (no container, no parent, hit on its whole surface, in the Post-it layer), **movable**, of **automatic size** (300 wide, 56 plus 28 per row high; no resize handle, no rotation, the size commands leave it alone), on one column.
- A legend is part of **copy and cut**, but a **paste or a duplicate while a legend exists adds no second one** (silent; the other shapes of the same copy are added).
- New kind `legend` in the table of definitions (42 kinds, 14 of them hidden from the palette), with two new properties of a definition: "the size is automatic" and "at most one per document", and the heading of the legend under which a kind is listed.
- New interface text (`kind.legend`, `legend.empty`, `legend.baseMarker`, `legend.lead`, `legend.stage`) in `fr` and `en`; one pictogram for the button.

## Capabilities

### New Capabilities

- `legend`: the Legend button, the rows (what is listed, in which order, never recorded), the live update, the language of the document, the drawing with the figures of the shapes, the free shape of automatic size, deletion.

### Modified Capabilities

- `icon-toolbar`: the Notes group gains the Legend button; the palette holds the 28 tiles plus that one command.
- `shape-definitions`: 42 kinds (14 hidden), the legend is a kind that cannot have a parent, the definition says the heading of the legend, whether the size is automatic and whether a kind is unique.
- `i18n`: the legend is named in both languages (button, header, empty line, row names, stage rows); the 42 kinds have 42 different names.
- `document-file`: the legend travels as a shape of kind `legend` with no row and no text; its size is recomputed from its rows when a file is opened; format version stays 1.
- `undo-redo`: inserting, moving and deleting the legend are steps; row and size changes are part of the step that caused them; pressing the button again is not a step.
- `clipboard`: a legend can be copied and cut; a second legend is never added by a paste or a duplicate.

## Impact

- `crates/board-model`: the `legend` row of the table, `LegendSpec` (layout numbers), `LegendHeading`, the `unique` and `auto_size` properties.
- `crates/board-core`: new `legend.rs` (pure rows function, box, settle), `Input::ShowLegend`, the refusal in paste and duplicate, the size commands skipping an automatic size; Rust tests.
- `crates/board-wasm`: expose the rows to the page.
- `src/`: `BoardGateway` relays the input and the rows; scene and figure draw the legend with the miniatures; `Palette.tsx` gets the button; `src/i18n/` gets the keys; one pictogram in `assets/pictos/` with its row in `assets/pictos/README.md`.
- Tests: new `e2e/legend.spec.ts`; existing tests that count 41 kinds, 13 hidden kinds and the palette items change with the same intention. No change in `electron/` and no `HostAdapter` function. No parity fixture is regenerated.
- Docs: decision record `docs/decisions/0051-legend.md` and its row in the index, written during apply.

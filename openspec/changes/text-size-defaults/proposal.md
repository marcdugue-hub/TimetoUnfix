# Proposal

## Why

The change `text-size` lets the user impose a size on one element, but a workshop board often needs one size for a whole family of elements: every name under the avatars, every Base title, every Post-it. Setting it element by element is slow and drifts as the board grows. The owner decided (issue #196, 2026-11-22) to let the document impose a text size per family of elements, in the Properties dialog, on top of the effective size rule that `text-size` prepared.

## What Changes

- Eleven **text size families**: avatar names; Base marker names; Base and Turf titles; Crew titles (the seven Crew types, Crew Capability included); Forum titles; Post-its; free texts (both modes); free shapes; connector labels; frame names; the legend. The family of a kind is a new column of the table of shape definitions (`crates/board-model`), and the name below the ring of a Base marker has the family of the marker part; rules read the column, never the key. Every kind that carries text, the frame and the legend have a family; a test checks that no kind is left out.
- The document holds an optional size per family, a whole number of document units from 6 to 200, in its settings (`settings.textSizes`, one optional member per family, lenient reader; an older file reads with none; the format version stays 1).
- The effective size rule of `text-style` gains its middle step: the element's own size; otherwise the document size of its family; otherwise today's behaviour. A family size is fixed and never fitted, with the overflow rule of `text-size` (the Post-it and the free text grow, the other kinds draw their text beyond their box, never clipped). The toolbar's greyed placeholder shows the family size when one applies.
- Frame names are drawn at a screen size: their family size replaces the 12 screen pixels and stays the same on the screen at every zoom. The legend's family size is the size of its row names, the header being drawn at that size times 14/12, rounded; the layout of the legend (its width and the height of its header and rows) does not change.
- A new **Text sizes** section of the Properties dialog, after the Document colors section: one row per family with the text size control of `text-style` (minus, a numeric field, plus, Auto; step 1; bounds 6..200; empty = Auto, the greyed placeholder giving the size the family takes without a value). The frame names row is labelled "(on screen)".
- Apply writes the sizes with the rest of the dialog. A change of the text sizes is **one undo step**, shared with a change of the document colors made by the same Apply; it belongs to no page. Every element of a changed family that holds no size of its own follows at once on every page, on the board, in the open editor and in the exports, and the growing elements take the height they need in the same step.
- Labels in English and French ("Text sizes" / "Tailles de texte").

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-properties`: the Text sizes section of the dialog and the rules of its Apply.
- `text-style`: the effective size rule reads the document size of the family; the families take their size; the placeholder of the toolbar shows it.
- `shape-definitions`: a definition names the text size family of its kind and of its marker name.
- `frames`: the name of a frame is drawn at the frame names size of the document, a screen size.
- `legend`: the names and the header of the legend follow the legend size of the document.
- `avatars`: the name of an avatar follows the avatar names size of the document.
- `base-marker`: the name below the ring of a marker follows the Base marker names size of the document.
- `document-file`: the text sizes of the document travel in the file.
- `undo-redo`: a change of the text sizes is one undo step, the one setting that is.
- `i18n`: the Text sizes section and its eleven rows are named in both languages.

## Impact

- `crates/board-model` (the `TextFamily` enum, the `text_family` column of `ShapeDef` and of `MarkerSpec`, `Settings.text_sizes` with its lenient reader), `crates/board-core` (a new input that applies the colors and the text sizes of the dialog as one history entry with the heights the page measured, an `Op::TextSizes`, the effective size in the height rules, the text sizes in the delta), `crates/board-wasm` (binding), `src/app/text/size.ts` and `spec.ts` (the family size in the effective rule), `src/app/board/scene.ts` (frame names, the content key), `src/app/board/legend-layer.ts`, `src/app/board/gateway.ts` (the measures of every page), `src/app/properties/` (the new section), `src/app/BoardPage.tsx`, `src/i18n/`.
- No HostAdapter, IPC or preload change. The parity fixtures replay unchanged (no recorded session sets a family size, and `SetDocumentColors` stays).

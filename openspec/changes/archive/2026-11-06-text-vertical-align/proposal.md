# Proposal

## Why

Every label of a Base, a Turf, a Crew or a Forum sits at the top of its shape (V4, "The label is anchored at the top" in `shape-icons`) and the user cannot move it down except by dragging its text box (`text-box`). The owner wants to choose, while typing, where the text sits vertically in the shape: top, middle or bottom (issue #134, decisions of 2026-11-04). A choice made with one click in the text toolbar is faster and more regular than placing a box by hand, and it follows the shape when the shape is resized.

## What Changes

- **A vertical alignment of the text**, one of `top`, `middle`, `bottom`, held by the shape in an optional field `verticalAlign`, written only when it differs from the default of its kind, so that every existing document and every drawing is unchanged and the format version stays 1. The default of every kind is its present behavior: `top`.
- **Which kinds have it**: the definition of a kind opts in (a new optional part of the text specification of `shape-definitions`, no key is read anywhere else). The Base, the four Turf types, the seven Crews and the ten Forums opt in; the Post-it, the free text (whose height follows their text) and the name of an avatar do not; a Base drawn as a marker draws its name below its ring and ignores the field. The future free shapes of `shapes-core` only have to opt in.
- **Where the text sits**: the alignment places the text block vertically inside its frame, which is the text box of the shape when the user gave it one and the default text area of its kind otherwise. The font size, the wrapping and the horizontal alignment do not change. In the auto mode the tight box that hugs the text is computed where the aligned text sits (still never stored, still no undo step).
- **The control**: three icon-only buttons (top, middle, bottom; one pressed) in the text toolbar shown while the text is being edited, after the left, center and right buttons, for the kinds that opt in. Tooltips and accessible names in French and English; open-license pictograms recorded in `assets/README.md` and `assets/pictos/README.md`. Nothing is added to the toolbars of the selected shapes and no shortcut is added.
- **One click is one undo step**, with the rule of the font and the text color of `text-style` (a change made while editing is its own step, recorded when made); choosing the value the shape already has changes nothing.
- **Drawn everywhere**: in the board, in the editor overlay while typing (the overlay and the drawing agree), in the SVG and PNG exports; it survives copy, paste, duplicate, save and open.
- A decision record (written at apply, next free number) and its row in `docs/decisions/README.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `text-box`: added requirement "The text sits at the top, the middle or the bottom of its text frame" (the frame, the place of the text block, the tight box that follows the aligned text, the manual box, the marker, the kinds that carry none).
- `text-style`: added requirement "The vertical alignment belongs to the shape and not to its text" (the three values, the default of the kind, the default removes the field, independent of the font and the color, the text format does not change).
- `rich-text`: added requirement "The formatting toolbar offers the vertical alignment of a label" (the three buttons, their test ids, which texts show them, pressed state, keyboard, stays open and keeps the selection).
- `export`: added requirement "The vertical alignment of a label is exported" (SVG and PNG draw the label where the board does).
- `unfix-shapes`: added requirement "The labels of the unFIX shapes can be aligned vertically, top by default".
- `shape-definitions`: added requirement "A definition says whether the text of a kind offers a vertical alignment" (the opt-in part of the table).
- `document-file`: added requirement "The vertical alignment of a label travels in the file" (optional field, default, repeatable saves, an older file reads unchanged).
- `clipboard`: added requirement "A copy keeps the vertical alignment".
- `undo-redo`: added requirement "Changing the vertical alignment is one undo step".
- `i18n`: added requirement "The vertical alignment control is named in both languages".

## Impact

- Rust: `crates/board-model` (the `VerticalAlign` value, the optional `Shape` field, the opt-in part of `TextSpec`, the table rows), `crates/board-core` (a command, its history, `textbox::auto`, the copy), `crates/board-wasm` (the generated types only). `crates/board-file` needs no code: it serializes the model.
- Page: `src/app/board/` (scene and figure place the text block, gateway relays the command and the current value), `src/app/text/` (overlay placement, `TextToolbar.tsx` and `FormattingRow.tsx` control), `src/app/export/` (`text.ts`, `svg.ts`), `src/app/icons/`, `src/i18n/` (fr, en), `assets/pictos/` and the two README files of `assets/`.
- Tests: `cargo test` (model, core, codec), Vitest (export text, i18n dictionaries, definitions), Playwright (`e2e/text-box.spec.ts`, `rich-text.spec.ts`, `text-style.spec.ts`, `undo-redo.spec.ts`, `clipboard.spec.ts`, `document-file.spec.ts`, `export.spec.ts`, `unfix-shapes.spec.ts`, `i18n.spec.ts`). No parity fixture is expected to change: none holds a vertical alignment.
- Shell: none. No `HostAdapter` call, no IPC, no menu entry, no packaging change. Not touchy (no text toolbar shortcut is touched), so the desktop smoke is skipped.

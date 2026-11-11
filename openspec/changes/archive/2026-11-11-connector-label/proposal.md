# Proposal

## Why

A connector says that two elements are related, but not how: a workshop board needs "funds", "reports to", "weekly" written on the line itself, not in a free text placed beside it that stays behind when an element moves. The owner decided on 2026-11-04 (issue #146) how a connector carries a text, now that the connectors can be drawn (`connectors-draw`) and styled, with the curve and the final route functions in the core (`connector-style`). Connectors stay a free annotation layer outside the unFIX norm (V9, `unfix/02-lire-le-schema.md`), with no warning.

## What Changes

- **A connector carries one text**, its **label**. A double click on a connector (on its line or on its label), or Enter while it is the only selected shape, opens the label in the shared text editor overlay. The formatting toolbar of a label is a **short toolbar**: the text color (the shared palette with Automatic), bold, italic, underline and the three horizontal alignments; no font, no headings, no bullet list, no link and no vertical alignment. The text is stored in the format of `rich-text`.
- **The label is captive to its line**: the centre of its field is always on the route of the connector, at a fraction `t` of the length of the route, 0.5 by default. The field stays horizontal (it never turns with the line). When the connector is re-routed — an element moves, is resized or turned, a path or a style is chosen, an end is dragged, an undo — the field stays at the same fraction and is placed again, live during the gesture, for the right angle, the straight and the curve routes.
- **The user drags the label along the line**: a press on the label moved 4 screen pixels or more slides it, the centre of the field following the projection of the pointer offset on the nearest point of the route; only `t` changes. Escape during the drag gives `t` back. A click on the label selects the connector.
- **Size**: the field wraps its text at a width of at most 200 document units and grows to fit it, at a fixed font size of 14 document units.
- **The line is cut behind the label**: neither the line nor its arrowheads are drawn over the box of the field grown by 4 document units on each side; the board shows through (a mask, never a filled rectangle).
- **Emptying the label removes it**, with its position and the cut. The label casts no shadow.
- **Undo**: editing the label is one undo step, sliding it is one undo step with its redo, a canceled slide adds none.
- **Copy, paste, duplicate, file, export**: the label and its position are copied, pasted and duplicated with the connector, saved in the file as optional fields (the text in the `text` field of the shape, the position in an optional `labelAt` of the `connector` field, written only when it is not 0.5; older files open unchanged and the format version stays 2), and drawn in the SVG and PNG exports with the cut, as the board draws the text of every other shape.
- **BREAKING (spec only)**: the connector, which carried no text and opened none on a double click or Enter, now carries a label (the definition of its kind gains a text part).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `connectors`: modified "The connector is a free element of the table" (the connector carries a label), "A selected connector shows a handle on each end" (a double click and Enter now open the label), "Every change of a connector is one undo step" (editing and sliding the label); added "A double click on a connector opens its label", "The label of a connector sits on its line", "The label of a connector wraps at 200 units", "The line of a connector is cut behind its label", "Emptying the label of a connector removes it", "A click on the label of a connector selects the connector", "Editing and sliding the label of a connector are one undo step each", "The label of a connector is copied with it".
- `text-box`: added "Dragging the label of a connector slides it along its line" (the movable text of a shape, applied to the field of a connector, which carries no text box).
- `rich-text`: added "The label of a connector has a short formatting toolbar".
- `export`: added "The label of a connector is exported with its cut".
- `document-file`: added "The label of a connector travels in the file". Not in the list of the brief: the file fields of the label are written there, as for every other field (design D1).
- `shape-definitions`: modified "Every kind has a definition" (its connector scenario said "carries no text", and a text may now sit on a line). Not in the list of the brief (design D1).

## Impact

- Model (`crates/board-model`): the text part of the `connector` row (fixed font 14, line height 1.3, centred, `#000000`, a new placement on the line with the maximum width 200, the short toolbar), and `Connector.label_at: Option<f64>` (`labelAt`), read leniently.
- Core (`crates/board-core`): pure functions in `connectors.rs` for the point at a fraction of the length of a route and the fraction of the nearest point of a route (the curve read through its flattening of `connector-style`); the field of a label from its measured extent (`TextExtent`, as the name of an avatar) for the hit test; a new gesture that slides a label, with its threshold, Escape and one history entry; the double click and Enter that open the text of a connector; emptying a label removes `labelAt`.
- Binding (`crates/board-wasm`): the point of a label, for the page to draw it.
- Page: `scene.ts` draws the label in a `foreignObject` at its point and the mask that cuts the line and the heads; the editor overlay (`src/app/text/overlay.ts`, `area.ts`) places an open label centred on its point and lets it grow to 200 wide; `TextToolbar.tsx` and `FormattingRow.tsx` show the short toolbar; the layout measures the label; the export box (`src/app/export/box.ts`) holds the field.
- Tests: `cargo test` (model, codec, core), Vitest (the field and the mask, the edit box, the toolbar subset), Playwright (a new `e2e/connector-label.spec.ts`; the modified scenarios in `connectors.spec.ts` and `shape-definitions`).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; no new word to translate; the format version stays 2. Not touchy: the shared text overlay keeps its key handling (design D9), so the desktop smoke is skipped. The parity fixtures replay unchanged.
- Docs: decision record `docs/decisions/0077-connector-label.md` and its row, written during apply.

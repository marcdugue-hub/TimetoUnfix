# Proposal

## Why

A diagram needs sentences that are not a coloured block: a title, a caption under a group, a note beside a Crew. The Post-it is the only shape that holds free text today, and it imposes its pale yellow square and its fitted font, so a board cannot carry plain text (issue #30). A free text is the missing kind: text alone on the canvas, which wraps at its width and keeps its height equal to what it holds, or, once the user has dragged its height, keeps the box and fits its font like a Post-it.

## What Changes

- **A new kind `text`**, family Note, role Free: hit on its whole box, no parent, no footprint, the Base non-overlap rule does not apply. It has **no fill and no outline**: only the text and the usual selection outline are drawn. Its layer rank is 110, in front of the Post-it (100), and the rank 90 stays free for the stars and badges of the norm (L8 in `unfix/02-lire-le-schema.md`).
- **Creation**: the tile is armed, a click creates the box centered on the click, **200 wide and one line high**, with the edit mode open and the caret in it, as for a Post-it. The same rich text, formatting toolbar, links, keys and edit mode as the Post-it (`rich-text`, `post-it`), left aligned by default, in the color `#1f1f1f`. An empty free text left after creation is kept.
- **Two layout modes**, stored on the shape by a flag (absent means auto):
  - **Auto** (default): the font size is fixed at **16** document units with a line height of 1.3 (headings scale as usual); the text wraps at the stored width and the height always equals the wrapped text, one line at least. It grows and shrinks with the text. Words stay whole; only a word longer than the width breaks at the edge.
  - **Fit**: entered when the user drags a handle that changes the height (top, bottom or any corner). The box is frozen at the dragged size and the font is fitted like the Post-it (the largest whole size from 8 to 72 at which every word stays whole; if even 8 does not fit, the height grows and never shrinks). There is no way back to auto.
  - The **left and right middle handles** change the width only and keep the mode: in auto the text re-wraps and the height follows, in fit the font is fitted again.
- **Eight handles**, a minimum width of 40, Shift keeping the ratio on a corner, Alt resizing about the center, Escape canceling, as for every resizable kind (`shape-resize`).
- **One undo step per creation, per edit session (height growth included) and per resize**, the change of mode included in the resize that causes it (`undo-redo`).
- **The mode travels in the file**: a new optional field on the shape, written only in fit mode, so an auto free text is written exactly as a shape with no such field and the format version stays 1 (`document-file`).
- **One palette tile right after the Post-it tile**, drawn as plain lines on a transparent square (no fill, no outline, no pictogram), and a name in French and in English (`icon-toolbar`, `i18n`).

## Capabilities

### New Capabilities

- `free-text`: the free text kind — its role and drawing, its creation that opens for editing, its two layout modes (auto wrapping with a fixed font, and the fit mode entered by dragging a height handle), its handles and the undo steps of its gestures.

### Modified Capabilities

- `shape-definitions`: the table gains a kind whose text is laid out by a mode rather than always fitted, whose figure draws no fill and no outline, and whose created height is one line.
- `unfix-shapes`: the layering gains the free text at rank 110, in front of the Post-it.
- `icon-toolbar`: the palette lists 25 tiles, the Text tile right after the Post-it in the Note family, whose group is renamed "Notes"; the tile draws plain lines on a transparent square.
- `shape-resize`: the free text is resizable with a minimum width of 40, its left and right handles change the width only, and its height handles enter the fit mode.
- `rich-text`: every formatting command, toolbar, key and link behaves in a free text as in a Post-it.
- `document-file`: the kind and the layout mode of a free text travel in `document.json`, with no format version bump.
- `clipboard`: a copy, a duplicate and a paste keep the layout mode of a free text.
- `i18n`: the kind is named "Text" and "Texte", its family is named "Notes", and every palette tile keeps a name of its own.

## Impact

- `crates/board-model/src/definitions.rs`: a `text` row; a way for a text spec to say its auto font and its fit range (the two layout modes); `default_size` 200 by one line at font 16.
- `crates/board-model/src/lib.rs`: one optional shape field for the fit mode, written only when set.
- `crates/board-core`: the kind is Free, so hit test, membership, paint order and the non-overlap rules need no branch; a fit flag change on a resize and the new layout mode reach `editor_resize.rs` (which handle may enter fit), the height of an auto free text is set from the page's measure (`TextMeasured`-style input), one entry per gesture.
- `src/app/text/fit.ts`, `area.ts`, `layout.ts`, `scene.ts`, `overlay.ts`: the fixed size of the auto mode, the height that follows the wrapped text, the fit mode's range from 8 to 72, and the drawing of a box with no fill and no outline.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Palette.tsx`, `src/app/Tile.tsx`: the measurement of the wrapped height, the fit flag, the 25th tile and its plain-lines drawing; the Note family label.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the kind name and the family name.
- Tests: `e2e/free-text.spec.ts` (new), `e2e/shape-resize.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/unfix-shapes.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/rich-text.spec.ts`, `e2e/document-file.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/i18n.spec.ts`, `e2e/undo-redo.spec.ts`, plus Rust tests for the model and the core.
- No change to the `HostAdapter`, the Electron shell, the palette count of unFIX symbols or the camera.

# Proposal

## Why

A facilitator who presents an unFIX board walks through it one area at a time, and today has no way to mark those areas or to take one of them out as a picture: the Export dialog only gives the whole page. The owner decided on 2026-11-04 (issue #149) to add the **frame**, a named rectangle that marks one slide on a page and is the unit of the later presentation changes (`presentation-sequence`, `presentation-mode`, `presentation-pdf`), and to let the Export dialog give a frame or the selection as well as the whole drawing.

## What Changes

- **A frame is a discreet marker, not a drawn element**: a new kind `frame`, a row of the table of definitions. It sits behind every other shape (below the Base outlines), outside the reorderable free stack of `stacking-order`; it casts no shadow, does not turn, is not connectable, is never contained and contains nothing, takes no part in the footprint of a Base and is not listed in the legend. It is drawn while editing only, as a thin dashed rectangle in the blue of the interface with its name above its top left corner, the line and the name keeping a fixed screen size at every zoom. It is not drawn in an export of the whole drawing, of a selection or of a frame (nor in the later presentation).
- **Creation**: a **Frame tile** in the Facilitation tools group of the palette, right after the Text tile and before the Legend button. With the tile armed, a click places a frame of the default size (1280 by 720 in 16:9, 960 by 720 in 4:3) centred on the click; a drag draws it with the locked ratio (the pointer sets the opposite corner, the box follows the ratio). One undo step; the new frame is selected.
- **Selecting and moving**: a frame is hit on its border (a band of a few screen pixels on each side of its line) and on its name only; a press inside it goes to what lies under it, so the board stays usable inside a frame. A rectangle or a lasso selects it as any shape, Select all includes it. Moving, the arrow keys, delete, copy, cut, paste, duplicate and the drag with Alt work as for any shape and are one undo step each.
- **Ratio locked**: every frame of a document has one ratio, **16:9** by default or **4:3**, a new document setting `frameRatio` chosen in a new **Presentation** section of the Properties dialog. A selected frame shows its four corner handles only; a resize keeps the ratio. Changing the ratio re-fits the height of every frame, width and top left corner unchanged; like every setting it is not an undo step and marks the document modified. A file without the field reads 16:9; the format version stays 1.
- **Name**: a new frame is named "Frame N" in English or "Cadre N" in French, in the language of the document at its creation, N the smallest whole number that no frame of its page already uses with that word. Double clicking the name opens an inline field (Enter applies, Escape cancels); the name is trimmed and cut at 80 characters, an empty name keeps the former one. Renaming is one undo step. A frame lives on one page (`pages`): a page duplicate copies its frames.
- **Export scope**: the Export dialog gains a **Scope** choice: **Whole drawing** (default, as today), **Selection** (the selected elements with their members, in a box around them with the margin of 32 units) and **Frame** (everything that lies in the rectangle of the chosen frame, clipped at its edge, the box being the rectangle of the frame with no margin; the frame is chosen from a list of the frames of the page, preselected when one is selected). The selection bar of a selected frame offers **Export frame**, which opens the dialog on that frame. The file of a frame is named `<document name>-<frame name>.<ext>` with the rule of `cards-export-polish`; the file of a selection takes the name of the document. SVG and PNG, with the scale, the background and the grid of the dialog. The All pages checkbox is for the whole drawing only. Frames are never drawn in a file and do not count in the box; a page that holds only frames has nothing to export.
- **Fluidity**: dragging across a page of many frames keeps the 8 ms p95 budget of `board-core`.

## Capabilities

### New Capabilities

- `frames`: the frame kind and its look, the Frame tile and its creation by click and by drag, the hit by the border and the name, the corner handles and the locked ratio, the default name and the inline rename, copy, paste, duplicate and delete, the undo steps, the frames on their page, the export of a frame from its selection bar, the replay and the fluidity.

### Modified Capabilities

- `export`: modified "The Export button opens the Export dialog" (a page of frames only has nothing to export; the selection and the frame are now offered), "The Export dialog offers the format, the scale, the background and the grid" (the Scope choice, the list of frames, All pages for the whole drawing only), "The file holds the whole drawing and nothing else" (frames are never drawn nor in the box), "The All pages checkbox exports every page, one file each" (a page of frames only gives no file); added "The Selection scope exports the selected elements", "The Frame scope exports the rectangle of a frame, clipped at its edge", "The file of a frame is named after the document and the frame".
- `document-properties`: added "The Properties dialog sets the frame ratio of the document" (the Presentation section).
- `document-file`: added "The frames and the frame ratio travel in the file".
- `icon-toolbar`: modified "The palette is a side panel of tiles grouped by family" (33 tiles, the Frame tile after the Text tile).
- `shape-definitions`: modified "Every kind has a definition" (51 kinds, 33 shown; the frame row: border hit, rank below every other kind, no shadow, no rotation, not connectable, not contained, no legend heading, a ratio taken from the document).
- `shape-resize`: modified "Eight handles on a selected resizable shape" (a frame shows its four corners only).
- `stacking-order`: modified "The free elements form one stack above every unFIX element" (the frames form a zone of their own behind every unFIX element and are never reordered).
- `legend`: added "The legend does not list the frames".
- `pages`: added "A frame belongs to its page".
- `undo-redo`: modified "The document knows whether it has changed since it was saved" (the frame ratio is a setting that marks the document). The undo steps of the frame gestures are written in `frames` ("Every frame gesture is one undo step"), as `connectors` did for its gestures.
- `i18n`: modified "The document holds no interface text" (the default name of a frame is the one text written in the language of the document, once, at its creation); added "The frames and the export scope are named in both languages".

## Impact

- Model (`crates/board-model`): a new row `frame` (family `frame`, a new hit area for the border, the lowest layer rank, a ratio read from the document), an optional `name` on the shape, an optional `frameRatio` setting on the document.
- Core (`crates/board-core`): the hit on the border and on the measured name, the ratio-locked resize (corners only) and drawing, the height settled from the document ratio, the default name, the rename command and its history entry, the setting command, a frame never a parent and never in a footprint, the stacking zone of the frames.
- File (`crates/board-file`): nothing beyond the serde of the new optional fields (written only when present, so an older file reads unchanged).
- Page: the frame drawing in `scene.ts` (a layer under every shape, dashed line and name in screen units), the Frame tile (`figure.ts` and a pictogram of `assets/pictos/`), the inline name field, the Presentation section of `PropertiesDialog.tsx`, the Scope control and the frame list of `ExportDialog.tsx`, the box, the selection and the clipping in `src/app/export/`, the Export frame button of the selection bar, the dictionaries.
- Host: no new `HostAdapter` method; the export of a frame or a selection goes through the existing single file export with its suggested name.
- Tests: `cargo test` (rows, hit, resize, settle, name, rename, setting, replay), Vitest (export names, the box of a scope), Playwright (`e2e/frames.spec.ts` and the scenarios of the modified specs in their files), a fluidity case, a parity fixture `frames.json`, the desktop smoke (the gate runs with `--desktop`).
- Docs: decision record `docs/decisions/NNNN-frames.md` and its row (at apply).

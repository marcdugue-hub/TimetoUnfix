# Proposal

## Why

The user builds an unFIX diagram to show it: in a slide, a document, a chat. Today the only way out of the editor is the `.ttufx` file, which only this application reads, so a diagram cannot leave it as a picture. The product intent already lists the export of diagrams, with SVG and PNG as the priority (`docs/prd.md`). Issue #88.

## What Changes

- **An Export button** in the File group of the top bar, after Import image, and **an Export entry** in the File menu of the desktop app (with the key Cmd/Ctrl+Shift+E, which the menu entry presses like the other commands) open a modal **Export dialog**: Escape closes it, it is operable with the keyboard and it is bilingual. It holds the **format** (SVG or PNG), the **scale** (x1, x2, x4; PNG only; default x2), a **Background** toggle (on: the color of the board; off: transparent; default on) and a **Grid** toggle (include the dot grid; default: the grid setting of the document at that moment). Confirm gives the file through the host: the native Save dialog on the desktop, a download in the web build. The suggested name is the title of the document, or "diagram", plus the extension. **Exporting the selection, a frame, or a PDF is not part of this change.**
- **The choices travel in the document**: an optional field `export` (`format`, `scale`, `background`, `grid`), written only once the user has changed a choice and confirmed, read back as the initial values of the dialog. The format version stays 1. Recording the choices is not an undo step.
- **What is exported**: the bounding box of all shapes (the outline of a turned shape, the footprint of its text, the shadows when they are on) plus a 32-unit margin, and nothing of the interface (no handle, guide, toolbar, laser, text editor, selection outline or camera). The legend, the images, the stars, the badges and the Teaming Options are exported; a kind added later (the official cards and their banner, change `unfix-cards`) is exported with no change here, because the export reuses the drawing of the board and not a second one. An empty document disables the button, with a tooltip.
- **SVG** is self-contained: the fonts actually used are embedded (base64 `@font-face`), the images are embedded as data URIs, the text stays text, and the file holds no script and no external reference. **PNG** is rasterized from that same SVG at the chosen scale; a size over 16 384 pixels on a side or 100 megapixels is refused with a message.
- **The page builds the bytes and the host only writes them**: a new `HostAdapter` function (decision 0018, the page never sees a path) with a native save dialog on the desktop and a download on the web.
- New interface text in `fr` and `en`, one pictogram for the button, a row in the Shortcuts tab of the Help dialog, and a decision record at apply.

## Capabilities

### New Capabilities

- `export`: the Export button and command, the Export dialog and its choices, what the file contains, the SVG and the PNG files, the refusal of a PNG that is too large, the suggested name, the cancel and the failure, and the guarantee that an export changes nothing in the document.

### Modified Capabilities

- `document-file`: the optional `export` field of `document.json` (the choices of the dialog), read back unchanged, absent by default.
- `desktop-shell`: the native save dialog for an export (a new function of the preload, a filter by format, no path to the page), the Export entry of the File menu with its key, and the Content Security Policy left as it is.
- `rotation`: the box of the export follows the turned outline of a Post-it or a free text, not its bounding box before the turn.
- `image-import`: an image is exported with its picture embedded (SVG pictures too); the Import image button is no longer the last of the File group.
- `legend`: the legend is part of the export, drawn by the same figure code as on the board.
- `icon-toolbar`: the File group holds seven commands with Export after Import image, its pictogram, its name and the one-row width.
- `help-dialog`: the Files group of the Shortcuts tab gains the export row.
- `i18n`: the Export button, its states, the dialog, the messages, the menu entry and the native dialog are named in both languages.

## Impact

- `crates/board-model`, `crates/board-core`, `crates/board-file`, `crates/board-wasm`: the `export` setting of the document (data, a core input that sets it without an undo step, written and read by the codec; Rust tests first). No new kind and no new shape.
- `src/app/export/` (new): the dialog, the pure computation of the box, the size limits and the file name (Vitest), the building of the SVG from the nodes the board draws, the embedding of fonts and pictures, the PNG rasterizer. `src/app/board/scene.ts` exposes the drawn shapes for the export and nothing else; `src/app/board/gateway.ts` stays the only importer of values from `src/core-pkg`.
- `src/host/` (`HostAdapter`, web and desktop), `electron/` (preload, IPC handler, menu template, key table, labels): one new function and one menu entry.
- `src/i18n/` (fr, en), `src/app/topBar.ts`, `src/app/Toolbar.tsx`, `src/app/help/shortcuts.ts`, `assets/pictos/` and its README (one pictogram).
- Tests that count the buttons of the File group (six to seven) or move the one-row width of the top bar change with the same intention.
- No new dependency is planned (design D5, D6). No parity fixture changes: the export is not part of a replayed session.

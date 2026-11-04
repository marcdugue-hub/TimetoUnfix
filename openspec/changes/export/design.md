# Design

## Context

See `proposal.md` for the motivation. Three facts about the current code shape the approach:

- The board is drawn as SVG by `src/app/board/scene.ts`: one group per shape, in the layer of the camera, in document coordinates. The text of a shape is a `foreignObject` that holds an XHTML `div.rich-text` (rich text, fitted font size). The legend, the pictograms and the avatars are SVG (`legend-layer.ts`, `figure.ts`). An image is an SVG `image` from a blob URL (`image-layer.ts`, whose header already says that the export reads it, `image-import` design D12). The grid is a screen-space pattern, and the shadows are one shared filter.
- The page cannot reach the system (decision 0018) and the CSP of the desktop page is strict: `img-src 'self' blob:`, `font-src 'self'`, `connect-src 'self'`, no `data:` anywhere (`electron/csp.ts`, `desktop-shell`).
- The `.ttufx` codec is Rust (decision 0012); a document setting is an optional field that reads absent as its default, so the format version stays 1 (`document-file`).

Shell-dependent parts, all through the `HostAdapter` (and, on the desktop, the preload, the IPC handler and the menu): writing the file (a native save dialog on the desktop, a download on the web) and the File menu entry with its key. Everything else (the box, the SVG, the PNG, the dialog) is in the page and identical in both builds.

## Goals / Non-Goals

**Goals:**

- One export path for the SVG and the PNG, built from the drawing the board already has, so that a kind added later (the official cards) is exported with no change here.
- A file that is the same on every machine: fonts and pictures embedded, no external reference.
- A PNG whose text is exact, with no new dependency and no widening of the CSP.

**Non-Goals:**

- Export of a selection, of a frame, or of a PDF (the proposal). No batch export, no copy to the clipboard as a picture, no export from the command line.
- Embedding the system font: a text with no font of its own keeps the system stack (D6).
- Recording the choices as an undo step or as a reason for the "modified" dot (D9).

## Decisions

### D1. The export builds its file from the drawn shapes of the board

`Scene` gets one read-only method that returns, in paint order, a deep copy of the group of each drawn shape (the shapes layer only: no selection outline, handle, guide, laser or editor, which live in other layers), plus the shared `defs` the shapes use (the shadow filter). The export module then rewrites the copy and never draws a shape itself:

- strip the attributes that only serve the page (`data-testid`, `pointer-events` styles) and keep the `data-*` that say what a part is;
- replace the `href` of an `image` by a `data:` address built from the bytes of its asset (read from the session through the gateway, which already holds them; no `fetch` of a blob URL, since `connect-src` does not list `blob:`);
- write the `.rich-text` rules the text needs into one `<style>` (D3), embed the fonts (D6).

*Alternatives.* (a) A second renderer for the export: two codes for each kind, they drift (the legend and the next kinds would each need two). (b) `outerHTML` of the whole board SVG: carries the camera, the grid and the interface layers, which must then be removed by selectors. The copy of the shape groups is the smallest piece that is the board's drawing by construction. Scenario "A new kind needs no change to the export" pins it: every kind of the palette, one group each, equal to the board's group.

### D2. The box is measured on the drawn groups

The box is the union of the boxes of the shape groups in document coordinates, computed from the drawn nodes (`getBBox` and the transform of the group), so that it includes what is drawn and nothing else: a turned Post-it counts by its turned outline (the group carries the rotation), the text areas (a name below an avatar, a free text that grew) count, the pictogram overhang counts. The shadow extent is added for a group that carries the shadow filter, from the constants of the filter (`SHADOW` in `scene.ts`, exported to be shared): 3 standard deviations on each side plus the `dy` below. Then 32 units on each side. The parts a group draws only for the hit test, and the stroke of an outline, are not counted (the margin covers half a stroke); if a hit-test part is found inside the box at apply, it is tagged and skipped, and the numbers of the spec (for instance `68 168 364 108` for a 300 by 44 bar at (100, 200)) stay the contract.

The union, the margin and the shadow extent are pure functions with Vitest tests (`src/app/export/box.ts`).

*Alternative.* Compute the box in `board-core` from the shape boxes and angles. That is `cargo test`-able and headless, but the core has no layout (no text extent), so the name below an avatar and the shadows would have to be passed in by the page anyway. Measuring the drawn thing has one source of truth and follows new kinds for free. The cost: the box needs a browser; the e2e scenarios cover it.

### D3. Text stays text: the `foreignObject` goes into the SVG as it is

The text of a shape is XHTML inside `foreignObject`. The SVG keeps it (the brief wants text, not paths; the layout is the board's, identical), with the `.rich-text` rules of the page copied into the file's `<style>`: the rules of the application's style sheets whose selector starts with `.rich-text`, read from `document.styleSheets` (same origin, so `cssRules` is readable). The font size is already written inline by the scene.

*Alternatives.* Inline the computed style of every element of every text (robust, but large and noisy). Convert the text to `<text>` and `<tspan>` (a text layout of our own: lists, headings, wraps: it would not match the board). The rule extraction is small and readable.

**Known limit.** A `foreignObject` is displayed by browsers and by Inkscape's recent versions, but not by every SVG consumer (some slide software). The PNG path is the one for those, and the spec asks for the SVG to be self-contained, not for it to be portable to every viewer. This is written in the README of the export, not hidden.

### D4. The PNG is the same SVG drawn through an image

The PNG path is: build the SVG string (D1 to D3), make a `Blob` of it with the type `image/svg+xml`, an `ObjectURL` (the CSP allows `blob:` for images), load it in an `Image`, `decode()` it, draw it into a canvas of the size of the box times the scale, and `canvas.toBlob('image/png')`; the bytes are those of the blob. The transparent background is the canvas default; the opaque one is the rectangle already in the SVG.

Why this keeps the PNG exact. A canvas is tainted when it draws a document that can leak cross-origin data; Chromium treats an SVG image whose only resources are embedded as clean, `foreignObject` included, and Electron is Chromium on all three systems (decision 0017). The rasterization needs the fonts and the pictures inside the SVG (an SVG image loads nothing external), which is exactly what the SVG already carries: the PNG and the SVG cannot disagree. Because the file is rasterized from the SVG that is written, a bug in one shows in both.

*Alternatives.* `html-to-image` or `canvg` (a dependency, a second renderer, and the same limits on `foreignObject`); drawing the shapes on the canvas by hand (a third drawing path per kind, and no rich text). Rejected.

**Risks verified first at apply (task 2.1, a spike that ends in a test).** (1) Whether the embedded fonts are ready when `drawImage` runs: a font in an SVG image can load after the image's `load` event. If the first draw uses a fallback face, the code draws once to prime, awaits `decode()` again and draws the second time; the test "The PNG draws the shapes and their text" and its Lora variant on the desktop catch a miss. (2) Whether the `data:` pictures inside the SVG image are blocked by the CSP of the desktop page (`img-src` has no `data:`). The scenario "A PNG is exported under the policy" decides; the decision is not to widen the CSP (`desktop-shell`, "Exporting widens no policy of the page"). If they are blocked, the fallback is to cut the drawing into layers: runs of non-image shapes become SVG layers (with their text and fonts), the pictures are drawn on the canvas from their blob URL between the layers, in the paint order. An image is never rotated (`rotation`), so this is exact. The outcome (the plain way or the layered way) is recorded in this file at apply and in the decision record.

### D5. Sizes, limits and scales are pure

`src/app/export/size.ts` holds: the pixel size (`ceil(box * scale)`), the checks (16 384 on a side, 100 000 000 pixels), and the list of scales (1, 2, 4). The dialog shows the size and the message from the same function that the build uses, so the dialog and the builder cannot disagree. The decision for "refuse or reduce" is: refuse, visibly, in the dialog, and keep the choice with the user (the Export button of the dialog stays disabled until the scale or the format changes). A silent reduction would give a picture the user did not ask for, which is worse for slides. Vitest first.

### D6. Fonts: the four bundled families, all their faces, fetched at export time

The families used are read from the drawn text (`data-font` on each `.rich-text`, written by the scene). For each family used, all its faces (the Latin subset woff2 that `fonts.css` already bundles: four faces, two for Caveat) are read and written as base64 `@font-face`. The font files are taken with `fetch` of their Vite URL (`?url` imports in `src/app/export/fonts.ts`): same origin, so `connect-src 'self'` allows it, and nothing is added to the main bundle (`?inline` would add about 450 KiB to every load). A document that uses no bundled font embeds none.

The system font is not embedded. A text with no `font` keeps the stack `system-ui, ...` that the board draws it with, so on another machine the exported SVG may use another face. Embedding Inter in its place would change the look of the exported text compared with the board, which is worse for a tool whose point is that the picture is the board. This is a limit, written here and in the doubts of the report; the owner can decide to make Inter the default font later. The Latin subset also means that a character outside it falls back, as on the board.

### D7. One new `HostAdapter` function, `saveExport`

`saveExport(file: { name: string; bytes: Uint8Array }, format: 'svg' | 'png'): Promise<SavedFile | null>` follows `saveFile` and `openImages` (decision 0018): the page gives a name and bytes; the answer is the name written or `null` on cancel; it rejects when the file cannot be written. Web: a download of a `Blob` of the right type, under the name given. Desktop: a new preload entry `saveExport` and a handler in `electron/handlers.ts` / `ipc.ts` that checks the sender, the format (`svg` or `png`), the name (a file name alone, no separator), the bytes (a `Uint8Array` of at most 512 MiB), then `dialog.showSaveDialog` on the window that asked, with one filter, the extension added if missing, and an atomic write like `saveFile`. It touches none of the window's file, the recent files or the title. `src/host/electron.ts` wraps it; the web test bench keeps working. The page never sees a path.

### D8. The menu entry presses a key; the key is Cmd/Ctrl+Shift+X 

Every menu entry that stands for a page command sends its key to the focused window, so the command has one path (`desktop-shell`, "The File menu starts a new document"). The Export entry does the same: `export` joins the table of `electron/keys.ts` (Cmd/Ctrl+Shift+X), `electron/menu-template.ts` adds the entry after Save As with the accelerator shown and not registered, `electron/labels.ts` gets the two labels. The page binds the same key in `src/app/board/key-bindings.ts`, handled by the gateway like Save As. The key is therefore also a shortcut in the web build, and a row of the Shortcuts tab of the Help dialog (`help-dialog`, one extra row in the Files group; the table is checked against the bindings by a test). The alternative, a new message from the shell to the page, would need a subscription in the preload and the adapter for one command; the key already works.

The shell does not know whether the document is empty, so the menu entry is always enabled, and the page ignores the key on an empty document. Recorded in the spec.

### D9. The choices: a field of the document, not an undo step

`board-model` gets `ExportSettings { format: ExportFormat, scale: u8, background: bool, grid: bool }` and `Document.export: Option<ExportSettings>`, serialized as `export` and skipped when `None`. `board-core` gets one input, `SetExport`, that sets or clears it without a history entry (like the properties of the document, `document-properties`), and a query. `board-file` reads it leniently: anything that is not an object with four members of the right type and value reads as `None`, with no error, as the language field does. `crates/board-core/tests/layering.rs` and `determinism.rs` stay green (no clock, no random).

The page records the choices only when the user confirms with a value different from what the dialog started with (the spec's wording): the dialog compares its four values with the four it started from, which come from the document or, for a document with none, from the defaults (SVG, x2, background on, the grid setting of the document). This avoids writing a field for a user who just exports with the defaults. Because the grid default is the grid setting "at that moment", a document with no record and the grid switch on starts with the Grid toggle on; confirming without a change records nothing; changing the switch later changes the next dialog. A recorded choice wins over the switch.

Recording the choices does not mark the document as modified by itself. Marking it would make the window ask to save after an export, which is surprising for a command that "reads" the drawing. The cost is that the choices reach the file only when the user saves for another reason. Written as a limit in the spec; the owner can reverse it.

*Defaults.* The brief fixes the scale (x2), the background (on) and the grid (the setting) but not the format. The format starts at SVG (first of the two named, and the lossless one); a user who exports PNG once keeps PNG in the document.

### D10. Pure pieces and where the code lives

`src/app/export/` holds: `box.ts`, `size.ts`, `name.ts` (the suggested name: title or `diagram`, forbidden characters to `-`, 120 characters), `svg.ts` (build the file from the copy and the options), `fonts.ts`, `png.ts` (the rasterizer), `ExportDialog.tsx`. It imports types only from `src/core-pkg`; the only values come through `BoardGateway` (the number of shapes, the bytes of an asset, the title, the language, the grid setting, the stored choices and `SetExport`), in line with `src/layering.test.ts`, which already checks every file of `src/` (the new directory needs no change there). `scene.ts` only exposes the copy of the shape groups (types only).

The dialog follows `PropertiesDialog.tsx` and `HelpDialog.tsx`: modal, focus trap, Escape, focus back on the button. While the file is built and written the controls are disabled.

### D11. Interface

The button uses a Lucide pictogram (`image-down`, ISC) recorded in `assets/pictos/README.md`. The File group gains a seventh button: the one-row scenario moves from 620 to 660 pixels with the same intention (the apply step measures the real width, as `image-import` D11 did, and says so in the commit). The tooltip of the disabled button reads "Nothing to export" (`i18n`).

### D12. What the card change finds ready

`unfix-cards` adds a kind and its banner, and its own export scenario. The export needs nothing from it as long as the card is drawn by the scene (D1): the banner is part of the group, the picture is an `image` with an asset (embedded as the images are). The test "A new kind needs no change to the export" fails if a kind is drawn outside the shapes layer.

## Risks / Trade-offs

- [Text in a `foreignObject` is not read by every SVG viewer] -> Document it; PNG is the portable format (D3).
- [Embedded fonts not ready when the PNG is drawn] -> Prime and redraw; a pixel test on Lora catches it (D4).
- [The CSP blocks `data:` pictures inside the SVG image on the desktop] -> The layered fallback, no CSP change (D4).
- [The system font differs between machines] -> A limit recorded (D6).
- [The box includes a part drawn only for the hit test] -> Tag and skip it; the exact numbers of the spec are the contract (D2).
- [A very large drawing exhausts memory] -> The 100 megapixel limit (D5) and the 512 MiB cap of the host (D7).
- [Choices not reaching the file unless the user saves] -> D9; reversible.
- [The one-row width of the top bar grows again] -> Measured at apply (D11).

## Migration Plan

No migration: the `export` field is optional and absent in every existing file; a file written by this version opens in an older one with the field ignored (no struct of the model denies unknown fields). Nothing to roll back but the change itself.

## Decisions taken in this proposal (to review)

1. Format starts at SVG. 2. Rotated outline, text areas and shadows counted; the stroke is covered by the margin. 3. Refuse (not reduce) an oversize PNG, in the dialog. 4. The system font is not embedded. 5. The menu entry is always enabled and its key, Cmd/Ctrl+Shift+X, is a documented shortcut. 6. Choices do not mark the document modified. 7. The PNG goes through an image of the SVG, with a layered fallback only if the spike shows the CSP blocks the pictures. 8. `icon-toolbar` and `help-dialog` change too (the brief's list did not name them, but the button and the shortcut row need them).

## Decisions at apply

What the build showed, and the choices made without the owner (nobody could answer). Each is reversible.

1. **A blob SVG image with a `foreignObject` taints the canvas in Chromium** (checked in the web build and the
   desktop shell; a `data:` address does not taint, but the desktop policy lets an image load no `data:`). D4's
   assumption was wrong. The PNG is therefore rasterized from the same file in which each text `foreignObject` is
   replaced by SVG `<text>` runs (`src/app/export/text.ts`): one run per line, one `x` per character, read from a copy
   of the drawn text in an unturned, unzoomed element, so a turned or zoomed shape reads the same; the list markers
   are discs; a label cut by the board is cut by a clip path. The SVG file keeps the `foreignObject` (D3). The PNG is
   exact to the layout of the browser; the bullets are placed by a rule of thumb (0.6 em left of the first line).
2. **The embedded pictures are blocked by the desktop policy inside an SVG image** (measured: the picture was missing
   from the PNG when drawn through the SVG, and was drawn once it was drawn from its blob URL). The layered way of D4 is
   used for every PNG, on the web too (one path): a run of shapes is one SVG layer, a picture is drawn on the canvas from
   its blob URL between two layers, in paint order. The background and the grid are in the first layer. No change to
   the policy.
3. **The embedded fonts need the families of the live drawing**: the families used are read from the drawn text before
   the `foreignObject` is replaced. A font embedded in the SVG layer is read by the canvas on the desktop too (checked
   with Lora under the policy). The first draw can meet a face still being decoded: each PNG is drawn twice, with a frame
   between, on a clean canvas.
4. **The export key is Cmd/Ctrl+Shift+X, not Shift+E.** The proposal chose Cmd/Ctrl+Shift+E, which is the center alignment of an open text (`text-style`, `rich-text` tests): the menu entry, which presses the key, would have centered the text instead of exporting. X was chosen because no shortcut of the editor (`src/app/text/*`: Mod+B, I, U, Mod+Shift+L, E, R, J, Mod+Shift+8, Mod+Alt+1 to 3, the undo keys and the ProseMirror base keymap), no shortcut of the page (`key-bindings.ts`: N, O, S, Shift+S, Z, Y, Shift+Z, D, G, Shift+G, A) and no menu accelerator of `electron/keys.ts` uses it, on macOS and on Windows and Linux; it is the X of eXport, and it needs no Alt (dead keys on macOS). The key works while a text is open: the gateway ends the edit first, as Save does. The proposal, D8 and the specs were rewritten with X.
5. **Records the choices only once the host wrote the file.** A canceled native dialog and a failed write leave the
   document as it was. The record is a setting (no history, no modified mark): the Export button is the only place that
   writes it.
6. **The Export button stays focusable when disabled** (`aria-disabled`, not `disabled`), so its tooltip says why
   ("Nothing to export") on hover and on keyboard focus; its accessible name stays "Export". `IconButton` got a `hint`.
7. **Shadows.** One distance (3 deviations plus the offset, 18 units) on the four sides, for every shape that casts one,
   which also covers a turned shape.
8. **Links in a text** keep their text and lose their address in the file (the file holds no web address).
9. **No jsdom.** The project has none and the brief asks for no new dependency: the Vitest tests of `svg.ts` cover the
   string assembly (root, background, grid, style, embedding, rules, the scan for what a file must not hold); the
   rewriting of the shape groups (`shapes.ts`) and the PNG (`png.ts`, `text.ts`) are covered by the Playwright specs.
10. **Measured one-row width of the top bar**: 646 pixels with seven File buttons; the test uses 660 (design D11).
11. The sender check of `saveExport` is the same `handle()` wrapper as every channel (`isOwnPage`, unit tested); no
    separate desktop scenario was written for a foreign frame.

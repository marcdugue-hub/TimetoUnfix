# Tasks

Test names are `<Requirement> › <Scenario>` exactly as in the specs of this change. For every group, write the tests first, run them one by one and watch them fail for the right reason, then implement. Run `npx playwright test e2e/<file>.spec.ts --project=chromium` on a port of your own (`TTUFX_PORT`) if 5173 is taken. Before each group is closed run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and `npm run test:unit`. No parity fixture is regenerated. The decision record is written in group 12. Test files: `e2e/export.spec.ts` and `e2e/export-more.spec.ts` for the export, `e2e-desktop/export.spec.ts` for the shell; the scenarios of the other capabilities go in their own spec files.

## 1. The setting in the model and the file (Rust, `cargo test` first)

- [x] 1.1 Write failing Rust tests in `crates/board-model/src/lib.rs`: `Document.export` is `None` by default and writes no field; a document with `ExportSettings { format, scale, background, grid }` writes `"export"` with four members and reads back equal; an older document reads unchanged. Run them and see them fail
- [x] 1.2 Add `ExportFormat`, `ExportSettings` and `Document.export` (optional, skipped when `None`, `tsify(optional)`) and make the tests pass. Verify `npm run test:core` and that `npm run build:core` regenerates the types
- [x] 1.3 Write failing Rust tests in `crates/board-file/tests/codec.rs` and `crates/board-wasm/src/file.rs` for "The export choices travel in the file": the four members are written; a document without a choice writes no field; a format `pdf`, a scale 3, a missing member, a member of the wrong type and a field that is not an object read as no choice, with no error and no field at the next save; two saves are byte for byte identical; the manifest version stays 1. Run them and see them fail
- [x] 1.4 Make `encode` and `decode` handle the field (lenient read) and make the tests pass. Verify `npm run test:core` and `npm run lint:rust`
- [x] 1.5 Write failing Rust tests in `crates/board-core` for `Input::SetExport` (sets and clears the choice, adds no history entry, changes no shape, selection or camera, is deterministic) and for the query of the choice; implement them with the binding in `crates/board-wasm`; keep `tests/layering.rs` and `tests/determinism.rs` green. Verify `npm run test:core`

## 2. Pure pieces of the page (Vitest first)

- [x] 2.1 Write failing Vitest tests in `src/app/export/*.test.ts`: `box.ts` (union of rectangles, 32 units of margin, the shadow extent from the filter constants, an empty list gives none), `size.ts` (the size is the box times the scale rounded up; the checks at 16 384 on a side and 100 000 000 pixels, both limits; the scales 1, 2 and 4), `name.ts` (the title or `diagram`, the nine forbidden characters and the control characters to a hyphen, 120 characters, the extension), and the rule of "record only a change" (four values against the four it started with). Run them and see them fail
- [x] 2.2 Implement the four modules and make the tests pass. Verify `npm run test:unit` and `npm run typecheck`
- [x] 2.3 Write failing Vitest tests for `svg.ts` on a small fake drawing (jsdom or the project's DOM helper): the root has the view box, width and height; the background rectangle is first when on and absent when off; the grid pattern and its rectangle come second when on and are absent when off; `data-testid` is stripped; an `image` gets a `data:` address; a `foreignObject` keeps its text and the `.rich-text` rules are written in one `<style>`; no `script`, no `on*`, no outside address; only the families used are embedded. Implement `svg.ts` and `fonts.ts` and make them pass

## 3. The host (Vitest first)

- [x] 3.1 Write failing Vitest tests: `src/host/web.test.ts` for `saveExport` (a download named as given, of the right media type, `null` never on web, a rejection when the download cannot start), `src/host/electron.test.ts` and `electron/ipc.test.ts` for the new channel (the sender is checked, a format other than `svg` and `png`, a name with a separator, bytes of the wrong kind and bytes over 512 MiB are refused, the answer is a file name alone). Run them and see them fail
- [x] 3.2 Add `saveExport` to `HostAdapter`, the web implementation, the preload entry, the IPC handler (`dialog.showSaveDialog` on the window that asked, one filter by format, the extension added, an atomic write like `saveFile`, the file of the window, the recent files and the title untouched), the dialog title and the two filter names in `electron/labels.ts`, and make the tests pass. Verify `npm run test:unit` and `npm run build:electron`
- [x] 3.3 Write failing Vitest tests for the File menu: `electron/keys.test.ts` (the `export` key is Cmd/Ctrl+Shift+E) and `electron/menu-template.test.ts` (Export follows Save As, shows `CmdOrCtrl+Shift+E`, registers no accelerator, its label is "Export" and "Exporter"); add the entry to `electron/keys.ts`, `electron/menu-template.ts` and `electron/labels.ts` and make them pass

## 4. The button, the shortcut and the dialog (Playwright first)

- [x] 4.1 Write failing Playwright tests in `e2e/export.spec.ts` for "The Export button opens the Export dialog" (every scenario) and "The Export dialog offers the format, the scale, the background and the grid" (every scenario). Edit with the same intention the tests that count six File buttons or the Tab stops (`e2e/icon-toolbar.spec.ts`, `e2e/document-properties.spec.ts`, `e2e/image-import.spec.ts`, `src/app/topBar.test.ts`) and say why in the commit; write failing tests for the changed scenarios of `icon-toolbar` ("The File group holds New, Open and Save in order", "The keyboard path crosses both groups", "The Export button comes just after Import image", "Every button has a name") and for "The Files group has a row for export" in `e2e/help-dialog.spec.ts`
- [x] 4.2 Add `assets/pictos/ui-export.svg` (Lucide `image-down`, ISC; check `assets/pictos/LICENSE-lucide.txt`) with its row in `assets/pictos/README.md`; add the entry to `FILE_COMMANDS` (`export-button`), the key `export` to `src/app/board/key-bindings.ts` and the row to `src/app/help/shortcuts.ts`; add `src/app/export/ExportDialog.tsx` (modal, focus trap, Escape, focus back, toggles with `aria-checked`, scale for PNG only, the size line, the disabled state while writing); measure the one-row width and move the scenario of D11 with the same intention. Verify `npx playwright test e2e/export.spec.ts e2e/icon-toolbar.spec.ts e2e/help-dialog.spec.ts --project=chromium` for these scenarios
- [x] 4.3 Write failing Playwright tests for "The choices of the dialog are kept in the document" (every scenario) and for "The export choices travel in the file" in `e2e/document-file.spec.ts` (every scenario, with `e2e/helpers/files.ts`); wire the dialog to `SetExport` through the gateway (record only a change, no undo step, no modified mark) and make them pass

## 5. The SVG file (Playwright first)

- [x] 5.1 Write failing Playwright tests for "The file holds the whole drawing and nothing else", "The SVG file is self-contained" and "The bundled fonts used are embedded" (every scenario; the file is read from the download and parsed with `DOMParser`; the exact view boxes of the spec for a 300 by 44 bar at (100, 200) and a 300 by 84 legend at (0, 0))
- [x] 5.2 Expose the copy of the shape groups from `Scene` (types only, paint order, defs), export the shadow constants, give the gateway the bytes of an asset and the facts the dialog needs, build the file with `svg.ts` and the box with `box.ts`, and make the tests pass. Verify `npx playwright test e2e/export.spec.ts --project=chromium`. If a part drawn only for the hit test appears in the box, tag it in the scene and skip it (D2)
- [x] 5.3 Write failing Playwright tests for "The legend is part of the export", "An image is exported with its picture embedded" and "The box of the export follows the turned outline" (every scenario of the three capabilities) and make them pass; check that "A new kind needs no change to the export" holds for every kind the palette offers

## 6. The PNG file (Playwright first)

- [x] 6.1 Write failing Playwright tests for "A PNG is rasterized from the same SVG at the chosen scale" (signature, the size at x1 and x2 read from the header, alpha 0 at a corner, the board color at a corner, the Crew color at a pixel, a text pixel, a red picture) and "A PNG that would be too large is refused" (the message, the disabled button, the megapixel limit, the SVG unaffected, the message cleared at a smaller scale)
- [x] 6.2 Implement `png.ts` (the image of the SVG blob, `decode`, the canvas, `toBlob`), with the priming redraw if the first draw uses a fallback face (D4), and the limits in the dialog from `size.ts`; make the tests pass. Verify `npx playwright test e2e/export.spec.ts --project=chromium`

## 7. Giving the file to the host

- [x] 7.1 Write failing Playwright tests for "The file is given to the host with a suggested name" (the title, `diagram`, the cleaned title, a cancel, a write failure with its alert, an export that is not a save) with a host stub that records the name and the bytes, and make them pass
- [x] 7.2 Write failing desktop tests in `e2e-desktop/export.spec.ts` (dialogs stubbed with `e2e-desktop/helpers/dialogs.ts`) for "Export uses the native save dialog of the shell" (every scenario) and for "Exporting widens no policy of the page" (the CSP string, and a PNG with a Lora text and an image exported under it with no violation). Make them pass; if the pictures are blocked inside the SVG image, apply the layered fallback of D4 and say so in the commit. Verify `npm run build` then `npm run test:desktop`
- [x] 7.3 Write failing desktop tests for "The File menu opens the Export dialog" (the menu entry opens one dialog, shows the accelerator after Save As, is "Exporter" in French, does nothing on an empty document) and make them pass; add the same under `TTUFX_OS_KEYS=1` if the menu specs of the other commands do

## 8. No change to the document, and undo

- [x] 8.1 Write failing Playwright tests for "An export is not an undo step" and for the scenario "An export changes nothing in the document" of "The file holds the whole drawing and nothing else" (the document, selection, camera, history and modified state are as they were; an undo after an export undoes the previous gesture; redo is kept), and make them pass. Every new gesture (the button, the key, the confirm) is covered by an undo and redo check in `e2e/undo-redo.spec.ts`
- [x] 8.2 Check "The command ends an open text edit" and the interaction with the laser mode and the text editor (the key and the button do nothing harmful while a text is open in the Properties dialog or the Help dialog)

## 9. Interface text

- [x] 9.1 Write failing Vitest tests in `src/i18n/i18n.test.ts` (the two dictionaries hold the same keys, every export key has a French and an English text, no export text in the document) and failing Playwright tests in `e2e/i18n.spec.ts` for "The export is named in both languages" (every scenario, including the switch with the dialog open and the desktop menu and native dialog names)
- [x] 9.2 Add the keys (button, empty tooltip, dialog title, labels, formats, scales, buttons, size line, the two messages, the Help row) to `src/i18n/` in `fr` and `en`, and the labels of the shell in `electron/labels.ts`; make the tests pass. Verify `npm run test:unit` and `npx playwright test e2e/i18n.spec.ts --project=chromium`

## 10. Documentation of the feature

- [x] 10.1 Add the export to `README.md` (what it gives, the PNG limits, the limit of the system font and of `foreignObject` in other SVG viewers), the pictogram row to `assets/pictos/README.md`, and the Export entry of `docs/prd.md` (the export is no longer TBD for SVG and PNG; selection, frame and PDF stay open in `docs/open-questions.md`)

## 11. Full gate

- [ ] 11.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e` (the full suite, parity fixtures unchanged), `npm run build` and `npm run test:desktop`; fix what the change broke without weakening a test
- [ ] 11.2 Verify by hand on the desktop build (`npm run dev:desktop`): export an SVG and a PNG of a board with text in two fonts, an image, the legend and a turned Post-it, open the SVG in a browser and the PNG in a viewer, and compare them with the board

## 12. Decision record

- [x] 12.1 Write `docs/decisions/NNNN-export.md` (the next free number) with the decisions of `design.md` as they stand after apply (the PNG path and whether the fallback was needed, the system font, the refusal of an oversize PNG, the key, the modified state) and add its row to `docs/decisions/README.md`

# Design

## Context

See `proposal.md` for the why. What exists:

- The export (`src/app/export/`) builds a self-contained SVG per scope from a snapshot of the drawn groups of the board (`snapshotExport`, `buildFromSnapshot`, `build.ts`): fonts embedded as base64 `@font-face`, pictures as `data:` addresses, texts as HTML in `foreignObject` (the PNG path swaps them for SVG text, `shapes.ts`). Three scopes exist (`ExportScope`: page, selection, frame); the frame scope sets an explicit box and a clip (`scopedSource`, `gateway.ts`).
- `snapshotPages` (`gateway.ts`, change `pages-export`) reads several pages in one synchronous pass through the normal `switchPage` and returns to the original page; nothing is painted in between.
- The sequence of slides is in every delta (`SlideInfo`: frame id, name, page id, page name, box), kept by the gateway (`presentationSlides()`).
- The host (`HostAdapter`, `src/host/index.ts`) has `saveExport` (one file, native save dialog) and `saveExports` (folder chooser). The shell checks every call (`electron/ipc.ts`: `parseExport`, `isOwnPage`), writes with `writeAtomic`, labels its dialogs from `electron/labels.ts` and names files with `withExportExtension` (`electron/files.ts`).
- The recorded export choices are the Rust `ExportSettings` (`format` is `svg | png`, `crates/board-model`), written in `document.json` (`document-file`, whose scenario "A value the application does not know reads as no choice" uses the format `pdf` as its unknown value).

## Goals / Non-Goals

**Goals:**

- A PDF of each of the four scopes, vector and searchable, from the one SVG renderer, with no new dependency and no change of the core, the model or the file format.
- Every shell-dependent part goes through the `HostAdapter`: the page builds the SVG pages and their sizes; only the shell prints and writes.

**Non-Goals:**

- No PDF in the web build (the owner's decision: the format is disabled there).
- No PDF of all pages, no per-page PDF files, no PDF of a mixed page size in one file from the page (the shell accepts sizes per page, the page always sends one size per file except for the single page scopes, which have one page).
- No change of the rule that disables the Export button on a page with frames only: exporting the presentation from such a page is not possible, as for every export (`export`, "The Export button opens the Export dialog"). Lifting it is a later product question.
- No Export PDF button in the Presentation panel (not asked); the panel is unchanged.
- No bookmarks, links, metadata or slide titles in the PDF.

## Decisions

### D1. The technique: Chromium's own PDF printing in the shell (challenged)

The brief asks to challenge the technique. Three ways were weighed:

1. **A PDF library on top of the SVG renderer** (for example `jsPDF` with `svg2pdf.js`, MIT, or `pdf-lib`, MIT, with a hand-made SVG walker). The texts of the export are HTML in `foreignObject`, which `svg2pdf.js` does not draw; the PNG path's SVG text (`text.ts`) could be reused, but the fonts would then have to be given to the library as TrueType files, while the application bundles WOFF2 (`@fontsource`), so a second font pipeline would be needed; filters (the shadow), `clipPath`, masks (the cut behind a connector label), dash patterns and embedded SVG images are each a partial feature of those libraries. It would add a dependency of several hundred kilobytes to the page and a second drawing in practice (every unsupported feature becomes a special case), which the brief forbids.
2. **A raster PDF**: the PNG of each page (the existing path) wrapped in a minimal PDF written by hand (an image XObject per page, no dependency). Robust and available in the web build, but heavy (a 1280 by 720 slide at x2 is several megabytes per page), not searchable, and blurry when zoomed: it fails the owner's scenario "a text of the drawing is searchable".
3. **Chromium's PDF printing** (`webContents.printToPDF`) in the main process, on a hidden window that loads the export SVG of each page. Chromium draws the SVG exactly as the board does (same engine, filters, clips, masks, `foreignObject` HTML), Skia writes vector paths and real text with embedded font subsets and a `ToUnicode` map (searchable, copyable), the bundled fonts come from the `@font-face` rules the SVG already embeds, and nothing is added to `package.json`.

**Choice: 3**, the brief's default. Its costs are accepted: it needs the desktop shell (the web build disables the format, as the owner decided), it creates a hidden window per export (a few hundred milliseconds), and the page size is in the hands of Chromium's print layout (tolerance of one point in the tests, D4). No new dependency, so no license or size line is needed.

### D2. The host method: `exportPdf`, optional

`HostAdapter` gains an optional method:

```ts
exportPdf?(pages: PdfPage[], name: string): Promise<SavedFile | null>
interface PdfPage { svg: string; width: number; height: number } // points
```

It answers the file name written, `null` when the save dialog was canceled, and rejects when the print or the write fails, like `saveExport`. The web host does not define it; the dialog reads `host.exportPdf !== undefined` (passed in `ExportInfo` as `pdf: boolean`) to enable or disable the format (D6). An optional member keeps the web host honest (it has no fake that could be called) and needs no capability flag. The desktop host (`src/host/electron.ts`) wraps `window.ttufx.exportPdf`; the preload exposes `exportPdf: (pages, name) => ipcRenderer.invoke('ttufx:export-pdf', pages, name)`, and `ipc.test.ts` keeps the two channel lists equal. The SVG goes as text (the page has it as text; one encoding less than bytes), the sizes in points.

### D3. The print window

A new `electron/pdf.ts` holds the pure parts, tested by Vitest: `printHtml(pages)`, `PRINT_CSP` and `PRINT_OPTIONS`; `handlers.ts` holds the IPC handler and `printPdf(pages)`.

- **The document**: one HTML page, its `<meta http-equiv="Content-Security-Policy">` being `default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'` (no script, no network, no file), one `@page p<i> { size: <w>pt <h>pt; margin: 0 }` rule per distinct size, and one `<section>` per page with `page: p<i>`, `width: <w>pt; height: <h>pt; overflow: hidden; break-after: page` holding the SVG inline (its XML declaration removed), at `width="100%" height="100%"`, its view box unchanged, so that the drawing is scaled to the page. The SVG is not escaped or parsed by the shell: it is put in the HTML as the page gave it, in a window that can run nothing and reach nothing.
- **The window**: `new BrowserWindow({ show: false, webPreferences: { partition: 'ttufx-print' (in memory, never `persist:`), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } })`, no preload. Its session cancels every request that is not the print document or a `data:` address (`session.webRequest.onBeforeRequest`), `will-navigate` is prevented and `setWindowOpenHandler` denies. The document is served from memory by the session's own protocol handler (`ses.protocol.handle('app', …)` on that partition only, answering `app://print/document.html` and 404 for anything else): a `data:` URL is limited to 2 MB by Chromium, which embedded fonts and pictures exceed, and a temporary file would make the window read a file.
- **Waiting for the fonts**: after `did-finish-load`, the shell runs `document.fonts.ready` through `webContents.executeJavaScript` (a main-process call, not a script of the document; the CSP keeps the document itself from running any), then calls `printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { marginType: 'none' }, displayHeaderFooter: false })`.
- **Closing**: the window is destroyed in a `finally`, after success or failure; the handler then writes with `writeAtomic` to the path with `.pdf` (`withExportExtension` gains the `pdf` format) and answers `{ name: basename(target) }`.
- **The order**: the save dialog first, then the print: a canceled dialog prints nothing (the spec says so), and the dialog shows at once.
- **Checks** (`parsePdfExport` in `ipc.ts`): a list of 1 to 1 000 pages, each an object with a string `svg` and finite `width` and `height` in `(0, 14 400]`, the SVG texts at most 512 MiB in all (`MAX_EXPORT_BYTES`), a name that is a file name alone (the rule of `parseExport`) ending with `.pdf`; anything else refuses the call before any dialog. The sender is checked with `isOwnPage` like every channel.
- **Labels**: the dialog title reuses `labels.export`; a new `pdfDocument` label ("PDF document", "Document PDF") names the filter.

### D4. The page sizes

A pure function in a new `src/app/export/pdf.ts`, tested by Vitest:

- `framePageSize(ratio)`: `{ width: 960, height: 540 }` for `16:9`, `{ width: 960, height: 720 }` for `4:3`. Every frame of a document has the document ratio (`frames`), so the page of a frame is filled exactly by the frame's view box.
- `boxPageSize(box)`: `{ width: 0.75 w, height: 0.75 h }` (a document unit is a CSS pixel, 96 per inch, 72 points per inch), scaled by `14 400 / max(width, height)` when that side passes 14 400 points.

The shell prints at these sizes through `@page size` in points. Chromium rounds the page size to its device units; the tests compare the `MediaBox` of the file to within one point.

### D5. The pages of each scope (gateway)

`BoardGateway.exportPdf(choices, started, scope)` (called by `exportFile` when the format is `pdf`):

- Whole drawing, Selection, Frame: the snapshot of `scopedSource(scope)` with the format `svg`, built by `buildFromSnapshot` with `format: 'svg'` and the Background and Grid of the dialog; one page, sized by D4.
- Presentation: `snapshotSlides()`, modelled on `snapshotPages`: in one synchronous pass, for each slide of `presentationSlides()` in order, `switchPage` to its page when it is not current, then the snapshot of `scopedSource({ type: 'frame', frameId })`; the original page is entered again at the end. A frame that meets no shape gives `null` from `snapshotExport`; the PDF path then uses an empty snapshot of the frame rectangle (`{ box: rect, clip: rect, layers: [an empty run] }`), so that the page holds the background and the grid only. The SVG Frame scope keeps its current behavior.
- The pages are all built before `host.exportPdf` is called; the name comes from D8; a rejection gives the `exportFailed` alert with the name; `null` is `canceled`; a written file goes through `exportWritten` with the recorded choices of D7.

### D6. The dialog

- The dialog holds a format of type `ExportFormat | 'pdf'` (a local `DialogFormat`) and the other three choices; `onConfirm` receives them; `ExportScope` gains `{ type: 'presentation' }`; `ExportInfo` gains `slides: number` (the length of the sequence) and `pdf: boolean` (D2).
- The format group gets a third radio button, `export-format-pdf`, labeled "PDF" in both dictionaries. Disabled when `info.pdf` is false; its label wraps the tooltip of `useTooltip` (`Tooltip.tsx`), since a disabled input takes no pointer event, with the new key `export.pdfNeedsDesktop`.
- The scope group gets a fourth radio button, `export-scope-presentation` (key `export.scopePresentation`, "Presentation", « Présentation »), enabled while the format is PDF and `info.slides > 0`. Choosing SVG or PNG while it is chosen sets the scope back to `page`.
- The scale group stays PNG only; the All pages checkbox is disabled and unchecked while the format is PDF, as it is for another scope.

### D7. What a PDF export records

`recordedChoices(started, chosen)` in `choices.ts` gives the four choices with `format` replaced by `started.format` when it is `pdf`; `shouldRecord(started, recordedChoices(started, chosen))` decides. The model, the codec and `document-file` stay as they are: the recorded format is SVG or PNG, so an older version of the application reads every file this version writes. Alternative rejected: an `ExportFormat::Pdf` variant, which would change `document-file`, its "unknown value" scenario, the Rust model and the parity of the recorded choices, for the small benefit of remembering PDF as the format; the brief lists no `document-file` change.

### D8. The names

`exportFileName` accepts the format `pdf`. The Frame scope passes the frame name as the extra part (existing rule), the Presentation scope passes the fixed extra part `presentation`, not translated, so that the name of the file does not depend on the language of the interface (file names are not translated anywhere else either).

### D9. Undo and redo

A PDF export adds no gesture: it reads the document like every export (`An export is not an undo step`). The undo impact is covered by the scenario "Desktop: a PDF export is not an undo step" (no step added, redo kept by the existing generic requirement) and, for the presentation, by "Desktop: an undone reorder gives back the order of the PDF" (the undo of a reorder is read by the export). No new undo test is needed beyond these.

### D10. Testing a PDF without a new dependency

- **A reader of the produced file**, `e2e-desktop/helpers/pdf.ts`, built on `fflate` (already a dev dependency, used by `e2e/helpers/files.ts`): it splits the objects (`N 0 obj … endobj`), inflates the `FlateDecode` streams, follows `/Root` → `/Pages` → `/Kids` for the page order, reads each `MediaBox` (inherited from the page tree), decodes the text of each page's content streams (`Tj`, `TJ` hex strings mapped through the `ToUnicode` CMap of the font, `bfchar` and `bfrange`), collects the `BaseFont` names and the fill colors set by `rg`. It answers `{ header, endsWithEof, pages: [{ width, height, text, fills }], fonts }`. Skia's PDF writer uses a classic cross-reference table and no object streams; if a version of Electron starts using object streams, the reader handles `/ObjStm` too (a task says so if it is needed).
- **Where each test runs**: only the desktop app writes a PDF, so every scenario that reads a PDF is a Playwright test of `e2e-desktop/export-pdf.spec.ts` (needs `npm run build` and `npm run build:electron`; native dialogs stubbed by `e2e-desktop/helpers/dialogs.ts`); the shapes are seeded through the test hook of the dev desktop app as the other desktop specs do. The web-only scenarios (the disabled format, its tooltip) are in `e2e/export-pdf.spec.ts`. The pure parts are Vitest tests (`src/app/export/pdf.test.ts`, `choices.test.ts`, `name.test.ts`, `electron/pdf.test.ts`, `electron/ipc.test.ts`, `electron/preload.test.ts`, `src/host/electron.test.ts`). The packaged smoke gets one test in `e2e-packaged/packaged.spec.ts`, with real gestures (no test hook in a package).
- **"Loads nothing from outside"**: the test starts a `node:http` server on `127.0.0.1:0`, calls `window.ttufx.exportPdf` with an SVG that refers to it, and checks that the server counted no request.

### D11. The decision record

The apply step writes `docs/decisions/0083-presentation-pdf.md` (the next free number at the time of the proposal; take the next free one then) and its row in `docs/decisions/README.md`: D1 with the three options, D2, D3 and D7.

## Choices made during apply

- **The margins of Electron 45**: `PrintToPDFOptions.margins` no longer has `marginType`; `PRINT_OPTIONS` sets `top`, `bottom`, `left` and `right` to 0 (D3).
- **Each page keeps its own ids** (D3): the export SVG of every page names its clip and its shadow filter alike, and in the one print document `url(#…)` of a later page resolved to the clip of the first page (the second slide printed empty). `printHtml` prefixes the ids of each page (`p<i>-`) and their references (`url(#…)`, quoted or not, and `href="#…"`). This is a textual rewrite of the ids only; the SVG is otherwise put in the document as it was given.
- **A slide is read from the rectangle of the sequence** (D5): the board does not draw a frame outside the view (`framesInOrder`), so `snapshotSlides` takes the rectangle from `SlideInfo` and the parts that meet it, with that rectangle as box and clip, instead of `scopedSource({ type: 'frame' })`.
- **`ExportInfo.pdf` is read by the gateway** from its host (`host.exportPdf !== undefined`), not passed by `BoardPage` (D6): the gateway already holds the host.
- **The copies of an export live in an inert document**: `fileGroup` imports the groups into a document with no browsing context, so that a picture given its `data:` address is never loaded by the page, whose policy refuses `data:` images (the desktop scenario "a PDF export reports no policy violation" showed the console report).
- **The undo scenario of the sequence** reorders with one drag of the row (one gesture), so that one undo gives the order back as the scenario says; the other reorder scenario uses Move up twice.
- **The packaged test answers Don't Save before it closes**: the document it leaves is modified, and the stubbed message box waits for an answer.
- **A test reader of PDF files** (`e2e-desktop/helpers/pdf.ts`, D10): Electron 45's Skia writes no object streams for these files; the reader handles `/ObjStm` anyway, and reads the text of form XObjects too.

## Risks / Trade-offs

- [Chromium may print a text in a fallback font when the print starts before the `@font-face` of `data:` addresses are loaded] → the shell awaits `document.fonts.ready` after `did-finish-load` (D3); the scenario with Lora checks that the font is embedded.
- [The default font of a text is the system font; Skia may embed it as a Type 3 font] → Skia writes a `ToUnicode` map for Type 3 fonts too, so the text stays extractable; the scenario "the text of the drawing is searchable" checks a default-font text. If it does not hold on a system, the apply step reports it rather than changing the test.
- [Chromium rounds the page size, or refuses a very small page] → sizes are compared within one point; the smallest page the scopes give is a margin of 32 units on each side around a shape (at least about 50 points), which Chromium prints.
- [Very large pages (the cap of 14 400 points) may take long to print or hit a memory limit] → the cap bounds the page; the large-drawing scenario uses one page; the 512 MiB limit bounds the input.
- [Pages of different sizes in one call depend on CSS named pages (`page:` with `preferCSSPageSize`)] → the page never sends two sizes in one call in this change (D5); the shell test prints two pages of one size; a mixed-size call is accepted but not relied on.
- [The SVG of the page is put into the HTML of the print window as it is] → the window runs no script of the document (CSP `default-src 'none'`), reaches nothing (the session cancels every request but its document and `data:`), cannot navigate, is never shown, and shares no session with the application; the SVG export already holds no script and no external reference (`export`, "The SVG file is self-contained").
- [A hidden window that is not closed would keep the app alive or show up in `BrowserWindow.getAllWindows()`] → destroyed in a `finally`; the failure scenario checks that only the window of the application is left.

## Migration Plan

None: no file format change, no setting. Rollback is a revert of the change.

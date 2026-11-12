# Proposal

## Why

A facilitator who has prepared the slides of a talk (`frames`, `presentation-sequence`, `presentation-mode`) needs to send them before or after the workshop, to people who do not have the application: a PDF is what they open. The Export dialog gives an SVG or a PNG of one scope, and the presentation gives nothing to send. The owner decided on 2026-11-04 (issue #152) that the Export dialog offers a PDF, of the presentation and of the three existing scopes.

## What Changes

- **A PDF format in the Export dialog**, after SVG and PNG. While it is chosen the Scope offers a fourth choice, **Presentation**: one PDF page per slide, in the order of the sequence, across the pages of the document. The three existing scopes give a PDF of one page: the whole drawing, the selection, a frame. The scale is not shown for a PDF (it is vector), and the All pages checkbox is unchecked and disabled.
- **Page size**: a slide or a frame gives a page of 960 by 540 points when the frame ratio of the document is 16:9 and 960 by 720 when it is 4:3, the frame filling it. The whole drawing and the selection give a page of their box, one document unit for one CSS pixel (0.75 point), scaled down only when a side would pass 14 400 points (the largest page a PDF viewer is sure to open).
- **One drawing**: each page is the SVG that the SVG export of that scope gives (same renderer, stack order, shadows, connectors, texts, embedded fonts and pictures, Background and Grid of the dialog); no frame is drawn. The texts stay text, so that the PDF is searchable.
- **The file name** follows the rule of the export: the base name of the document, `-<frame name>` for a frame, `-presentation` for the presentation, and `.pdf`.
- **Technique (challenged, design D1)**: the desktop shell prints the pages with Chromium's own PDF printing (`webContents.printToPDF`) in a hidden, isolated window: vector output, real text, the bundled fonts as they are embedded in the SVG, and **no new dependency**. A new `HostAdapter` method, `exportPdf`, takes the pages (SVG text, width and height in points) and the suggested name; the shell shows the native save dialog with a PDF filter, prints and writes, and answers the file name alone. The alternatives (a PDF library over the SVG, a raster PDF) are weighed and set aside in design D1.
- **The web build** (a test bench) has no `exportPdf`: the PDF format is shown disabled with a tooltip that says it needs the desktop application.
- **The choices kept in the document** are unchanged in their form: a PDF export records the Background and the Grid like every export, and keeps the recorded format SVG or PNG (the file format of `document-file` does not change, design D7).
- **Validity**: the file starts with `%PDF`, has one page per slide, and its text is extractable; the packaged smoke checks the header and the page count.
- An export to PDF is not an undo step and changes nothing in the document, the page, the selection or the camera, like every export.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `export`: modified "The Export button opens the Export dialog" (a PDF is now offered), "The Export dialog offers the format, the scale, the background and the grid" (the PDF format, the Presentation scope, the scale and All pages for a PDF), "The choices of the dialog are kept in the document" (what a PDF export records), "The suggested name of an export follows the document" (the `.pdf` extension); added "A PDF holds the pages of its scope, drawn as the SVG export draws them", "The pages of a PDF have the size of their scope", "The Presentation scope gives one page per slide", "The PDF file is named after the document, the frame or the presentation", "The PDF format needs the desktop application".
- `presentation`: added "The sequence gives the pages of the PDF of the presentation".
- `desktop-shell`: added "A PDF is printed by the shell from the pages the page built" (the host method, the hidden print window, the native save dialog, the checks of the call, no policy of the page widened).
- `desktop-packaging`: added "The packaged app writes a PDF".

## Impact

- Page: `src/app/export/` (the dialog, a new `pdf.ts` for the page sizes, the name with `.pdf`, the recorded choices), `src/app/board/gateway.ts` (the PDF export of the four scopes, the snapshot of every slide across the pages as `snapshotPages` does), `src/i18n/` (the PDF format, the Presentation scope, the tooltip of the web build, the dialog title and filter of the shell).
- Host: `src/host/index.ts` (`exportPdf` optional on `HostAdapter`), `src/host/electron.ts` (wraps it), `src/host/web.ts` (has none).
- Shell: `electron/ipc.ts` (channel, `parsePdfExport`), `electron/preload.ts` (exposes `exportPdf`), `electron/handlers.ts` (save dialog, print, atomic write), a new `electron/pdf.ts` (the HTML of the print window, its policy, the print options), `electron/labels.ts` (the dialog title and the filter name).
- Tests: Vitest for the pure parts (sizes, names, recorded choices, the call checks, the HTML of the print window), Playwright desktop (`e2e-desktop/export-pdf.spec.ts`) for the PDF content with a small reader of the produced file built on `fflate` (already a dev dependency), Playwright web (`e2e/export-pdf.spec.ts`) for the dialog and the disabled format, and the packaged smoke (`e2e-packaged/packaged.spec.ts`).
- No core, model or file format change; no new dependency; the Content Security Policy of the page is unchanged.

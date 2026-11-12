# 0083 — PDF export: the SVG of each page printed by Chromium in the shell

- **Date**: 2026-11-12
- **Status**: Accepted pending the owner's review (owner's brief of issue #152)
- **Change**: `presentation-pdf` (issue #152, UI batch 2026-11-05)
- **Builds on** the SVG export (`export`), the frames (0080), the sequence of slides (0081), the
  desktop shell (0017) and its host adapter with opaque references (0018).

## Context

The owner decided on 2026-11-04 that the Export dialog writes a PDF of the presentation (one page
per slide, in the order of the sequence, across the pages) and of the three existing scopes, and
asked that the technique be challenged before it is chosen.

## Decisions

1. **Chromium prints the PDF in the main process (design D1).** Three ways were weighed:
   - a PDF library over the SVG renderer (`jsPDF` with `svg2pdf.js`, or `pdf-lib`, MIT): the texts
     of the export are HTML in `foreignObject`, which those libraries do not draw; the bundled
     fonts are WOFF2 and would need a second font pipeline; filters, clips, masks and embedded SVG
     pictures are partial features. In practice a second drawing, and a dependency of several
     hundred kilobytes;
   - a raster PDF (the PNG of each page wrapped in a hand-written PDF): robust and possible in the
     web build, but heavy, blurry when zoomed and not searchable, which fails the owner's scenario;
   - **`webContents.printToPDF` on a hidden window that loads the export SVG of each page**:
     vector output, real text with embedded font subsets and a `ToUnicode` map (searchable), the
     fonts the SVG already embeds, and **no new dependency**. Chosen; the web build disables the
     format, as the owner decided.
2. **One optional host method (design D2)**: `HostAdapter.exportPdf?(pages, name)`, each page an
   SVG document as text with its width and height in points; it answers the name written, `null`
   for a canceled save dialog, and rejects on a failed print or write. The web host does not define
   it, and the dialog reads its presence to enable the format (no capability flag, no fake).
3. **The print window (design D3)**: a hidden `BrowserWindow` on an in-memory partition
   (`ttufx-print`, never `persist:`), sandboxed, no preload, no navigation, no window open, no
   permission; its document is served from memory by that session's own `app` handler (a `data:`
   URL is limited to 2 MB); every request that is not that document or a `data:` address is
   canceled, and the document's own policy is `default-src 'none'; img-src data:; font-src data:;
   style-src 'unsafe-inline'`. The shell waits for `document.fonts.ready`, prints with the CSS page
   size (one named `@page` per size) and no margin, and destroys the window in a `finally`. The
   save dialog comes first, so that a canceled dialog prints nothing. The policy of the page is
   unchanged.
4. **Each page keeps its own ids in the print document** (found during apply): every export SVG
   names its clip and its shadow filter alike, and in one HTML document `url(#…)` of a later page
   resolved to the clip of the first, which printed the second slide empty. The shell prefixes the
   ids of each page and their references (`url(#…)`, `href="#…"`).
5. **The recorded choices do not change form (design D7)**: a PDF export compares and records the
   four choices with the format the dialog started with in place of PDF, so the recorded format
   stays SVG or PNG and `document-file` is unchanged (an older version reads every file). The
   alternative, a `pdf` value of `ExportFormat`, was rejected.
6. **Page sizes (design D4)**: a frame or a slide is 960 by 540 points (16:9) or 960 by 720 points
   (4:3), the frame filling it; the whole drawing and the selection take their box at 0.75 point
   per unit, scaled down when a side passes 14 400 points.

## Consequences

- A small side fix: the copies of the groups of an export now live in a document with no window,
  so that a picture given its `data:` address is never loaded by the page (its policy refused it,
  which the desktop test of the PDF policy showed; the SVG export of a picture had the same
  console report).
- The tests read the PDF files with a small reader on `fflate` (`e2e-desktop/helpers/pdf.ts`), no
  PDF library.

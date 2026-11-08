# 0068 — The export of all pages: one synchronous pass, one host method, one file per page

- **Date**: 2026-11-08
- **Status**: Accepted pending the owner's review (owner's brief of issue #137); see "To check by the owner"
- **Change**: `pages-export` (issue #137, UI batch 2026-11-05)
- **Builds on** 0054 (the export reads the board's own drawing, the native save dialog), 0063 (the
  name of an export and its `extra` part), 0066 (the pages, `switchPage` as session state) and 0067
  (the page control).

## Context

Since `pages-model` and `pages-ui` a document holds several pages, but the export knew one drawing:
the page on display. The owner decided on 2026-11-04 that the Export dialog exports the displayed
page by default and, with an "All pages" checkbox, every page as its own file named
`<document>-<page>.<ext>`, written into a folder the user chooses on the desktop and downloaded one
after the other in the web build. He also asked for tests of the legend, the clipboard and the
window with several pages.

## Decisions

1. **One synchronous pass, then an asynchronous build (D1).** Only the scene draws, and only the
   current page; the export must use that one drawing path. The gateway therefore, in one task with
   no `await`, enters each page through the normal `switchPage` (the scene draws it, its legend and
   its measures, answered in the same task), takes a snapshot of it, and enters the original page
   again. The snapshot (`snapshotExport` in `src/app/export/build.ts`) holds everything that needs a
   live node: the box, the copied groups (with the texts as SVG text read from the live layout for a
   PNG), the font keys, the shadow, and the PNG layers with the picture rectangles. The bytes are then
   built from the snapshots alone (`buildFromSnapshot`: fonts, assembly, rasterization). The
   single-page export goes through the same two functions on the current page, so there is one code
   path and its bytes did not change. Nothing is painted in between and the page control never shows
   another page, because nothing awaits between the first switch and the return.
2. **Why not an off-screen scene.** A second scene fed with another page's shapes from the core would
   be a second drawing path that also needs that page's text measures, legend rows and image URLs, and
   would drift from the board; awaiting the build of each page between switches would paint every
   page behind the dialog. Both were rejected.
3. **Two accepted side effects of the pass (D2).** The pass is ordinary switches: the inputs are in
   the log (a replay stays faithful), the remembered camera and selection of every page come back
   unchanged, the history, the redo steps and the modified mark are untouched. It forgets the cascade
   of a repeated paste, as any switch does, and takes the text measures of the visited pages again
   (same values; the scenario "Exporting all pages changes nothing" compares the documents).
4. **One host method with a structured answer (D3).** `HostAdapter.saveExports(files, format)`
   answers `{ written, failed }` or `null` when the folder chooser is canceled. A failed write is an
   answer and not a rejection, because the page must name the file in its alert and an error crossing
   `ipcRenderer.invoke` is rewritten by Electron. `saveExport` is kept for one file.
5. **The desktop folder chooser replaces files (D3).** `ttufx:save-exports` checks the sender and the
   call (`parseExports`: 1 to 1 000 files, a file name alone ending with the extension of the format,
   no two names equal without case, bytes of 512 MiB at most), shows `showOpenDialog` attached to the
   window with `openDirectory` and `createDirectory`, the title "Export all pages" / "Exporter toutes
   les pages" and the button "Export" / "Exporter", opened in the folder of the window's file, and
   writes each file with `writeAtomic` in order, stopping at the first failure. A file of the same
   name is replaced without asking: re-exporting the slides of a document into the same folder is the
   expected use. Nothing becomes the window's file or a recent file. The web build downloads the files
   with a pause of 100 ms between two.
6. **The names and their collisions (D4).** `exportFileNames` in `src/app/export/name.ts`: the name
   of 0063 with the page name as its extra part (cleaned the same way, not counted in the 120), then,
   in page order, a name equal without regard to case to one already given gets `-2`, `-3`, … before
   its extension, the smallest that makes it free. Case is ignored because two of the three systems
   ignore it.
7. **The dialog (D5).** A native checkbox after the Grid toggle, unchecked at every opening and never
   recorded; the four choices apply to every page and are recorded once, when every file was written.
   A PNG too large on any page stops the export before anything is built, with a message that names
   the first such page (`export.tooLargePage`) and a disabled Export button until the format, the
   scale or the checkbox changes. The Export button keeps its rule (the current page holds a shape);
   the spec now says "current page".

## Choices where the brief is silent (D7)

An empty page gives no file and takes no name; the checkbox is shown for a document of one page too
and then gives one file named `<document>-<page>` through the folder chooser; the suffix rule above;
a file of the same name is replaced; a PNG too large on any page stops the whole export; the checkbox
is never recorded; the window title never shows the page and a switch is not a modification. During
apply, the scenario "Undoing a paste on another page" was corrected: its redo gives the Crew bar back
with nothing selected, because undo and redo select nothing (`undo-redo`), which the core follows and
which this change does not alter.

## To check by the owner

- The checkbox label and place, and the message of a page too large.
- Replacing files of the same name in the chosen folder without asking.
- The folder chooser used even for a document of one page when All pages is checked.
- The collision suffix `-2`, `-3` compared without case.

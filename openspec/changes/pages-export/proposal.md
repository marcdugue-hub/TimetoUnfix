# Proposal

## Why

A document holds several pages since `pages-model` and `pages-ui`, but the export still knows one drawing: it takes the page on display, and a user who prepares one slide per page has to switch, export and rename the file once per page. The owner decided on 2026-11-04 (issue #137) how the existing features become page-aware where they need it: the export of every page in one command, and a few guarantees on the legend, the clipboard, the file and the window that the earlier changes made possible but did not pin down with a test of their own.

## What Changes

- **Export dialog, "All pages" checkbox**: the dialog exports the displayed page by default, under the name it suggests today. A new checkbox **All pages**, off every time the dialog opens and never recorded in the document, exports every page, **one file per page**, named `<document name>-<page name>.<ext>`: the document name follows the rule of `cards-export-polish` (title, else saved file name, else `TimeToUnfix`) and the page part is cleaned the same way. A name that collides with the name of an earlier page (compared without regard to case, since two of the three systems ignore it) gets the smallest numeric suffix `-2`, `-3`, ... that makes it free. The format, the scale, the background and the grid apply to every page. A page without a shape gives no file (the "nothing to export" case of the empty drawing). A PNG that one page would make too large stops the export before anything is written, with a message that names the page.
- **Host: one new method**: `HostAdapter.saveExports(files, format)` writes a set of files. The desktop shell shows the native **folder chooser**, attached to the window, and writes every file into the chosen folder, replacing a file of the same name; the web build downloads the files one after the other. The page never receives a path; it gets back the names written and, when a write fails, the name of the file that failed. The shell checks the sender and the arguments as for every call.
- **Export button**: it is enabled when the **current page** holds a shape (what the code already does); the spec said "the document".
- **Legend**: each exported page carries its own legend, built from the shapes of its page only (a test of the export; the board already does it).
- **Clipboard**: a group copied on one page pastes as a group on another page, and that paste is one undo step of the target page (undo, redo, and undo from another page). The behavior exists; the scenarios are new.
- **Desktop window**: the window title never shows the page; closing a window after a page operation asks as usual, a page switch alone does not, and Save from the question keeps the pages, their order and their names.
- Opening a file shows its first page and saving keeps the order and the names: already specified and tested by `pages-model` (`document-file`, `pages`); not repeated.
- Tests: Vitest for the names of a set (collisions), the web and desktop host methods, the shell's validation and labels; Playwright for every scenario (web), and the desktop suite for the folder chooser, the window title and the close question.
- No change to the Rust crates, the document, the `.ttufx` format, the history or the parity fixtures.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `export`: "The Export button opens the Export dialog" (enabled by the current page), "The Export dialog offers the format, the scale, the background and the grid" (the All pages checkbox) are modified; added: "The displayed page is exported by default", "The All pages checkbox exports every page, one file each", "The files of all pages are named after the document and the page", "A page too large for a PNG stops the export of all pages".
- `pages`: "The board draws the current page and the export takes it" now points to the export of every page instead of excluding it.
- `legend`: added "Each exported page carries its own legend".
- `clipboard`: added "A paste on another page is an undo step of that page".
- `desktop-shell`: added "Exporting all pages uses the native folder chooser of the shell" and "Pages leave the window title and the close question as they are".

## Impact

- Page: `src/app/export/` (the dialog's checkbox and page message, the names of a set in `name.ts`, the build split into a synchronous snapshot of a page and an asynchronous build), `src/app/board/gateway.ts` (the export of every page: one synchronous pass over the pages, then the build and one host call), `src/i18n/` (fr, en: the checkbox, the message of a page too large).
- Host: `src/host/index.ts` (`saveExports` and its result type), `src/host/web.ts` (downloads in turn), `src/host/electron.ts`, `electron/preload.ts`, `electron/ipc.ts` (channel and validation), `electron/handlers.ts` (folder chooser, writes), `electron/labels.ts` (the chooser's title and button in both languages).
- Tests: `e2e/export-pages.spec.ts` (new), `e2e/legend.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/pages.spec.ts`, `e2e/export.spec.ts`, `e2e-desktop/export.spec.ts`, `e2e-desktop/pages.spec.ts`, the Vitest files next to the modules.
- Docs: a decision record `docs/decisions/NNNN-pages-export.md` and its row in the index (at apply).
- Touchy: yes (`HostAdapter` gets a method); the gate runs with `--desktop`.

# 0087 — Export from an empty page: the button follows the whole document

- **Date**: 2026-11-23
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #177)
- **Change**: `export-empty-page` (issue #177, UI batch 2026-11-22)
- **Builds on** the All pages checkbox of `pages-export` (#137) and the Frame and Presentation
  scopes of `frames` and `presentation-pdf` (decision 0083).

## Context

Since `pages-export` the Export dialog can export every page, but the Export button followed the
current page alone: on a page that held no shape other than frames the button, its key and the
File menu entry did nothing, so the user had to switch to another page before exporting all pages.

## Decisions

1. **The button follows any page.** The Export button, Cmd/Ctrl+Shift+X and the Export entry of
   the File menu are enabled while any page of the document holds a shape other than frames, and
   disabled, with the tooltip "Nothing to export", only when no page does. A switch of page never
   changes the button; every change of the document does (a creation, a deletion, a page deleted
   or duplicated, an undo, a redo).
2. **The core tells it: `Delta::exportable`.** `Editor::exportable` scans the current page and the
   parked ones and stops at the first shape whose definition is not a frame (an unknown kind
   counts as a shape). It is set on every delta, like `pages`, so every change follows with no
   extra code. Rejected: serializing the whole document in the gateway on each delta (too costly),
   a per-page count cached by the gateway (it duplicates the core's knowledge of the pages), a
   count in each `PageInfo` (nothing else needs it). `shapeCount` (UI state and `Scene`) is gone.
3. **The dialog on an empty page says why.** `exportInfo` returns no info only when nothing is
   exportable, and a null box for an empty current page. While the Scope is Whole drawing and All
   pages is unchecked (always so for a PDF), the pure rule `givesNoFile` holds: the dialog shows a
   `role="alert"` message, disables its Export button, shows no PNG size, and `confirm()` gives
   nothing to the host. The message reuses the text of the disabled button (`toolbar.exportEmpty`,
   "Nothing to export" / « Rien à exporter »): no new dictionary entry. All pages, the Presentation
   scope of a PDF with a slide, and the Frame scope remove it. All pages is not checked
   automatically: the dialog opens "as usual", as the owner asked.
4. **An empty frame is exported.** The Frame scope of a frame that meets no shape writes its
   rectangle with the background and the grid alone, as an empty slide gives an empty page. The
   planning assumed this already held; it did not (`snapshotExport` answered null for no part even
   when the scope set its box). The fix is in `snapshotExport`: a scope that sets its box gives a
   snapshot of that box. It holds on any page, a page of frames only included.
5. **The menu needs no shell code.** The File menu entry presses the key in the focused window and
   the page decides with the same rule, so the shell still knows nothing of the document and the
   native entry has no enabled state of its own.
6. **The requirement is replaced under a new name.** "The Export button and its shortcut open the
   Export dialog" becomes "... from any page" (REMOVED + ADDED, as the validator requires): its
   scenarios "An empty page disables the button" and "A page of frames only disables the button"
   said the opposite of the rule. They are replaced by "An empty page keeps the button enabled",
   "Every page empty disables the button" and "Deleting the last page that holds a shape disables
   the button"; the other scenarios are kept word for word, and the tests moved to a describe
   block of the new name.

Undo and redo: no new gesture. An export from an empty page is no step (covered by "Exporting from
an empty page is not an undo step"), and the button follows a page deletion, its undo and its redo.
No document format change and no new setting.

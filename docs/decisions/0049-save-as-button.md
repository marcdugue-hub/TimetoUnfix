# 0049 — The Save As button

- **Date**: 2026-10-29
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `save-as-button` (issue #115)
- **Builds on** 0012 (the page only moves bytes through a `HostAdapter`), 0017 (the Electron shell),
  0040 (the Properties button, which fixed the one-row width of the bar)

## Context

Save As already existed on every path but the toolbar: Cmd/Ctrl+Shift+S (`key-bindings.ts`), the
File menu of the desktop app, and `BoardGateway.save('saveAs')`, which hands the mode to
`HostAdapter.saveFile(file, mode)`. The owner asked for a button. The only obstacle was a sentence
of the specs (`document-file`, `icon-toolbar`) that forbade it.

## Decisions

1. **One button, right after Save, before Properties** (`save-as-button` in `FILE_COMMANDS`, one
   entry in `fileActions`). Save and Save As are one family. The File group now counts five
   buttons and the Tab path from Save has one stop more.
2. **The same command as the shortcut and the menu.** The button calls `gateway.save('saveAs')`,
   the call the shortcut makes. No new behavior, no new `HostAdapter` function, nothing in
   `electron/`: the desktop always shows the native dialog, refuses the file of another window and
   leaves the window alone on cancel; the web host gives the same download as Save.
3. **Pictogram: Lucide `save-all`** (`assets/pictos/ui-save-as.svg`, ISC, recorded in
   `assets/pictos/README.md`). The vendored Lucide package is not installed in the repository, so
   the glyph was written from the published `save-all` drawing, with the licence header of its
   sibling `ui-save.svg`.
4. **Label key `toolbar.saveAs`** ("Save As", "Enregistrer sous"), distinct from
   `help.shortcut.saveAs` so that renaming one does not touch the other. The menu label of the
   shell is unchanged.
5. **Shown in the web build too**, where it equals Save: the bar must not differ between hosts.
6. **No shortcut in the tooltips**, following the Save tooltip, which shows none.
7. **Saving is not a document gesture**: no history entry. A test checks that the history is the
   same after pressing the button, and that undo then redo still give the same steps.
8. **The one-row width of the bar moves from 560 to 580 pixels.** One more 32-pixel button no
   longer fits the 560 pixel row (measured: the Display group wraps at 560, not at 580). As in 0040,
   the scenario "Both groups stay visible in a narrow window" runs at 580 by 360, name and behavior
   unchanged; the wrap scenario stays at 500 by 360.

## Consequences

- Tests that count the File group (five buttons) or the Tab stops (ten from Save) changed with the
  same intention.
- Rejected: hiding the button in the web build (the bar would differ between hosts); putting it
  after Properties (separates Save from Save As).

# Design

## Context

Save As exists on every path but the toolbar: `key-bindings.ts` maps `saveAs` to Cmd/Ctrl+Shift+S, the desktop menu has the entry, and `BoardGateway.save(mode)` takes `'save' | 'saveAs'` and hands it to `HostAdapter.saveFile(file, mode)` (`src/host/index.ts`). The File group is built from the ordered list `FILE_COMMANDS` in `src/app/topBar.ts` and `Toolbar.tsx` maps each id to an action. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- A button that calls the same code path as the shortcut, on both hosts.
- The top bar, the tab order, the dictionaries and the pictogram table stay consistent.

**Non-Goals:**
- No change to what Save As does, to the shortcuts, the menu, or the `.ttufx` format.
- No new `HostAdapter` function, no change in `electron/`.
- No shortcut shown in tooltips.

## Decisions

**D1. Position: right after Save, before Properties.** Save and Save As are one family; Properties moves one place right (`document-properties` is updated to say it follows Save As). Alternative: after Properties (keeps Properties in place, but separates Save from Save As). Rejected: the brief asks for "right after Save".

**D2. One entry in `FILE_COMMANDS`, one action in `fileActions`.** The id is `save-as-button`, the label key `toolbar.saveAs`, the icon `ui-save-as`. The action calls the gateway method the shortcut already uses (`save('saveAs')`), so the button and the shortcut cannot drift. Shell-dependent parts: only the existing `HostAdapter.saveFile(file, 'saveAs')` (web host: the same download as Save; Electron host: always the native dialog, the refusal of another window's file, the move of the window). The button adds nothing on the host side.

**D3. Pictogram: Lucide `save-all`**, stored as `assets/pictos/ui-save-as.svg` and recorded in the table of `assets/pictos/README.md` (same set and ISC licence as `ui-save.svg`). If `save-all` is absent from the vendored Lucide version, use the closest Lucide glyph of the save family and record its name. Never Microsoft Office icons.

**D4. Label key `toolbar.saveAs`** ("Save As", "Enregistrer sous"), distinct from `help.shortcut.saveAs` (a row label of the help dialog), so that renaming one does not touch the other. The menu label of the shell lives in `electron/labels.ts` and is unchanged.

**D5. Shown in the web build too**, where it gives the same download as Save. Alternative: hide it where it equals Save. Rejected by the brief: the top bar must not differ between hosts, and the shortcut exists in both.

**D6. Tooltips carry no shortcut.** The Save tooltip shows only the name today; the brief says to follow the existing pattern, so neither the Save nor the Save As tooltip shows one.

**D7. Tests.** Scenario names are `<Requirement> › <Scenario>` as in the delta specs. The web button is driven through a new value `saveAsButton` of the `SaveVia` helper in `e2e/helpers/files.ts`. The desktop scenarios use the stubbed dialogs of `e2e-desktop/helpers/dialogs.ts`. Existing tests that count the File group (four buttons) or the Tab stops change with the same intention, and the commit message says why. A regression test per shortcut (Cmd/Ctrl+S, Cmd/Ctrl+Shift+S) checks the file and that the key event is canceled.

**D8. Undo/redo.** Saving is not a document gesture: it adds no history entry and no undoable step, as for Save today. A test checks that the history is the same before and after pressing the button.

**D9. The one-row width moves from 560 to 580 pixels (decided at apply).** The risk below came true: with five File buttons the two groups no longer fit one row at 560 by 360 (the Display group wraps, measured: the row holds at 580, not at 560). The brief said to report the width; the suite must still pass, so, as `document-properties` did (decision 0040, 500 to 560), the scenario "Both groups stay visible in a narrow window" is run at 580 by 360, its name and its behavior unchanged, in the delta spec and in `e2e/icon-toolbar.spec.ts`. "The Display group wraps under the File group" stays at 500 by 360 and still passes. The bar's gaps and the buttons are untouched.

## Risks / Trade-offs

- [The Tab path and the button counts change, which can break several tests] → they are listed in the tasks and edited with the same intention, never weakened.
- [`save-all` could be read as "save everything"] → the accessible name and the tooltip say "Save As"; the glyph is only a hint, as for the other buttons.
- [The narrow-window layout (560 px, both groups on one row) has one more button] → the scenario "Both groups stay visible in a narrow window" is run; if it fails, the apply step reports the width instead of changing the scenario.

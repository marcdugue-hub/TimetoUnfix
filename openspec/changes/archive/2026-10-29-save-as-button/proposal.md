# Proposal

## Why

The owner asked for a Save As button in the top bar, with the shortcuts Cmd/Ctrl+S (Save) and Cmd/Ctrl+Shift+S (Save As). The shortcuts and the File menu entries already exist (`document-file`: "Saving a document" and "Saving under another name"; `desktop-shell`: "Save, Save As and Open from the File menu"). Only the button is missing, and the requirement "Saving under another name" says Save As SHALL NOT add one. Issue #115.

## What Changes

- **A Save As button in the File group**, right after Save and before Properties, icon only like its neighbours, with an accessible name and a tooltip in the language of the interface ("Save As", "Enregistrer sous"), in the tab order after Save. Its pictogram is taken from the open-license set (Lucide `save-all`) and recorded in `assets/pictos/README.md`.
- **Same command as the shortcut and the menu entry.** Pressing the button does exactly what Cmd/Ctrl+Shift+S does today: it ends an open edit session, produces the same bytes as Save, and on the desktop always shows the native save dialog suggesting the current name, moves the window to the chosen file, refuses the file of another window, and changes nothing when the dialog is canceled. In the web build it gives the same download as Save. No new behavior and no new `HostAdapter` function.
- **The sentence that forbids the button is reversed** ("and SHALL NOT add a button for it to the toolbar" in `document-file`, "The File group SHALL have no button for Save As" in `icon-toolbar`). The rest of both requirements is kept.
- **The shortcuts stay as they are**, and each gets a regression test. The Save tooltip shows no shortcut today, so neither tooltip shows one.
- **The File group counts five buttons** (New, Open, Save, Save As, Properties) and the Tab path from Save has one stop more before the language control. Existing tests that count the buttons or the Tab stops change with the same intention.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-file`: "Saving under another name" offers a button instead of none, and gains scenarios for the button on both hosts.
- `icon-toolbar`: the File group holds five commands with Save As after Save; the button's name, tooltip and pictogram source; the Tab path; the sentence that denied the button is replaced.
- `document-properties`: the Properties button comes after Save As instead of Save.
- `i18n`: the name of the Save As button in both languages (added requirement).

## Impact

- Page: `src/app/topBar.ts` (one entry in `FILE_COMMANDS`), `src/app/Toolbar.tsx` (one action in `fileActions`) and the place that wires `onSave`, `src/app/icons/keys.ts` and the icon registry (one pictogram), `src/i18n/en.ts` and `fr.ts` (one key). `assets/pictos/ui-save-as.svg` and its row in `assets/pictos/README.md`.
- Nothing in `crates/`, `electron/` or the codec; no `HostAdapter` function, no change to the menu or the shortcuts. The format version stays 1.
- Tests: `e2e/icon-toolbar.spec.ts`, `e2e/i18n.spec.ts`, `e2e/document-properties.spec.ts` (if it counts stops), `src/app/topBar.test.ts` and `src/i18n/i18n.test.ts` change for the fifth button; new tests in `e2e/document-file.spec.ts` and `e2e-desktop/save.spec.ts`; `e2e/helpers/files.ts` learns to press the button. The change touches the top bar and the file handling of the desktop app, so `npm run test:desktop` runs before the apply step ends.
- A decision record `docs/decisions/NNNN-save-as-button.md` (next free number) at apply time.

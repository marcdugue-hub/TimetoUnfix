# Proposal

## Why

The language is a property of the document (`document-language`, decision 0041), yet it is changed with a button in the Display group of the top bar, a place the owner wants kept for the switches of the board. The desktop app already has an application menu that is written in the language of the document of the focused window, so the language belongs there, and the web build, which has no native menu, needs another way: the Properties dialog, which already edits the other properties of the document.

## What Changes

- **Remove the language control** (button, menu, pictogram, key `toolbar.language`) from the Display group of the top bar. The group then holds the seven switches and the Help button, in that order; the keyboard path, the one-row widths and the other buttons are unchanged.
- **View menu with a Language submenu** (desktop app). The View menu ("Affichage") exists in every build, not only in an unpackaged app. Its first entry is a **Language** submenu ("Langue") with two radio items, **English** and **Français**, each named in its own language in both languages. The checked item is the language of the document of the focused window (the language it records, else the host's); the menu is rebuilt when the focus moves between windows, as today. Choosing an item changes the language of the document of the focused window.
- **Language selector in the Properties dialog** (all builds). A labelled selector with the same two languages, applied with the dialog's Apply button, so that the web build keeps a way to change the language. Both entries write the same document field, with the same effects as the removed control: no undo step, the document is marked modified, the interface, the menu, the legend and the dialogs of the shell follow at once.
- **A command channel from the shell to the page.** A menu command that has no key cannot reach the page as a key press. Decision 0018 removed the channel "until the first command that has no key"; this is that command. The channel is typed, closed (one command today, `setLanguage`), validated by the shell before it sends and by the page before it acts, reaches only the focused window, and is exposed through the host adapter. The preload still exposes exactly the functions of `HostAdapter`, and the page still never sees a path. A decision record documents it.
- The specs and the tests that name the language control are rewritten for the two new entries. The e2e tests of the web build switch the language through the Properties dialog.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `icon-toolbar`: the Display group loses the language control (the seven switches then Help, eight buttons), the keyboard path, the icons rule and the behavior list no longer mention it.
- `desktop-shell`: a View menu with the Language submenu, a typed command channel from the menu to the page, and the existing language-of-the-menu requirement reworded around the new entry.
- `document-properties`: the Properties dialog holds a Language selector; the first requirement names it.
- `i18n`: the language is changed from the View menu and from Properties; the new strings (selector label, submenu label) are named in both languages; the Properties fields requirement counts four controls; the dialogs of the shell and the Open Recent menu reword "language control".
- `document-file`: the `language` field is written when the user chooses a language with either entry.
- `legend`: the scenario that relabels the legend names the new entries.
- `board-interaction`: the "menu open" arrow scenario uses the zoom menu, since the language menu is gone.
- `help-dialog`: no requirement mentions the language control; no delta (checked, listed in the brief as "if it mentions the control").

## Impact

- Page: `src/app/topBar.ts`, `src/app/Toolbar.tsx` (the language control and its separator go), `src/app/BoardPage.tsx`, `src/app/properties/PropertiesDialog.tsx` (selector), `src/app/board/gateway.ts` (`command`), `src/host/index.ts`, `src/host/web.ts`, `src/host/electron.ts` (with the page-side validation `parseHostCommand`), `src/i18n/en.ts` and `fr.ts`, `src/app/icons/` (the `ui-language` pictogram and its row in `assets/pictos/README.md`).
- Shell (touchy): `electron/menu-template.ts` (View menu, Language submenu), `electron/menu.ts` (current language, forced rebuild after a click), `electron/labels.ts`, `electron/ipc.ts` (channel and `parseHostCommand`), `electron/preload.ts`, `electron/handlers.ts` or `main.ts` (sending to the focused window), with their unit tests.
- Tests: `e2e/icon-toolbar.spec.ts`, `e2e/i18n.spec.ts` and the other specs that press `language-button` move to a Properties helper; `e2e-desktop/locale.spec.ts` and `e2e-desktop/export.spec.ts` use the menu; a new desktop spec for the View menu; the smoke list of preload keys.
- Docs: a decision record (next free number) and its row in `docs/decisions/README.md`; `docs/open-questions.md` line on the command channel closed.
- No change to the document format (the `language` field and its rules are unchanged, the format version stays 1), to the core, to the history or to `unfix/`.

## Why

The owner finds the boards management page "not at all in the style of the site" (issue #309, epic #316). Change `design-tokens` (decision 0132) moved the rules of the documents page onto the `--ttufx-` tokens and change `server-theme` (decision 0135) gives the page header the theme's logo, but the page still reads as a plain stack of browser-default buttons: every board row holds seven identical grey buttons, New board and Import a board look like any other button, and Delete, Delete forever and Delete my account sit next to harmless actions in the same style. This change restyles the documents page and its dialogs on the tokens so that the page reads as a list of boards with clear primary actions and destructive actions set apart.

## What Changes

- **Primary actions**: New board is a primary token button (`--ttufx-button-primary-*`) and Import a board a secondary token button (`--ttufx-button-*`), both at the top of the page before the first section, the search field after them.
- **Board rows**: each board of My boards, Shared with me and the Trash is one row on one line at a desktop width: title, date of last change (muted), then its actions grouped at the right end of the row as secondary token buttons; Delete is the last action and set apart from the others by a wider gap.
- **Destructive actions**: Delete, Delete forever, Delete my account and the confirmation Delete my account of the dialog wear the danger colour (`--ttufx-color-danger`).
- **Sections as cards**: My boards, Shared with me, Trash and Account are cards on the surface colour with the border and radius of the theme, on the alternate background of the page (as the sign-in screen).
- **Dialogs**: in the Versions dialog, Create a version is a primary button and Restore a secondary one; in the Delete my account dialog, Cancel is a secondary button.
- **Focus**: every button of the page and of these dialogs shows the token focus ring when focused from the keyboard.
- **Header**: unchanged in structure: the sticky strip with the theme's logo first, the backup banner and the Privacy link, in the notice colours (spec `screen-theme`, "The documents banner keeps its colours").
- **Unchanged**: texts and i18n keys, routes, the order of controls, accessible names, confirmations, the behaviour of every gesture; the existing e2e tests pass unchanged.
- **Docs**: decision 0138.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `documents-page`: three new requirements, "The documents page shows each board as a row", "The documents page sets its primary and destructive actions apart" and "The documents page and its dialogs wear the tokens".
- `screen-theme`: the requirement "The default theme keeps the current look" excepts the documents page and its dialogs, restyled by decision 0138.

## Impact

- Page: `src/app/documents/DocumentsPage.tsx` (class names, a wrapper `documents-actions` around the actions of a row), `src/app/documents/VersionsDialog.tsx` and `src/app/account/DeleteAccountDialog.tsx` (class names), `src/app/theme/screens.css` (rules of the page and its dialogs, tokens only); a new Playwright file `e2e/themed-documents-page.spec.ts`.
- No change to the server, the core, the document, the history, the HostAdapter, the desktop app (it has no documents page), the i18n dictionaries or the token list of decision 0132. No user gesture is added: no undo/redo impact.

## Why

Issue #310 (epic #316): the privacy page, the Share dialog and the account menu must read only the `--ttufx-` tokens, so that a server theme restyles them, with a neutral default consistent with the board's toolbars, and the privacy page must show the theme's logo. Changes `design-tokens` (decision 0132), `server-theme` (decision 0135) and `online-top-bar` already moved their rules into `src/app/theme/screens.css` on the tokens and put the logo on the privacy page. What remains are the controls these rules never styled: the e-mail field of the Share dialog and the name field of the account menu are browser-default fields, the buttons of the Share dialog and the account menu and the Privacy link show the browser's focus outline instead of the token focus ring, and the link My boards of the account menu is in the text colour instead of the link colour.

## What Changes

- **Share dialog**: the e-mail field of the owners wears the field tokens (`--ttufx-field-*`); its buttons show the token focus ring when focused from the keyboard and the hover colour (`--ttufx-color-hover`) when hovered.
- **Account menu** (the panel as #305 left it, under the owner's avatar): the name field wears the field tokens; Sign out shows the token focus ring and the hover colour; My boards is in the link colour (`--ttufx-color-link`) and shows the focus ring.
- **Privacy link**: shows the token focus ring when focused from the keyboard, on every screen that has it.
- **Privacy page**: unchanged; it already reads only tokens and shows the theme's logo (spec `server-theme`, "The logo shows on the privacy page").
- **Unchanged**: texts, i18n keys, routes, focus order, accessible names, behaviour; the existing e2e tests pass unchanged.
- **Docs**: decision 0139.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `sharing`: new requirement "The Share dialog wears the tokens".
- `owner-auth`: new requirement "The account menu wears the tokens".
- `privacy`: new requirement "The Privacy link shows the focus ring".
- `screen-theme`: the requirement "The default theme keeps the current look" also excepts the fields and focus rings of decision 0139.

## Impact

- `src/app/theme/screens.css` only (rules on tokens, existing class names; a class `account-menu-field` already wraps the name field and `share-email` is the e-mail field), and a new Playwright file `e2e/themed-dialogs.spec.ts`. No TSX change expected.
- No change to the server, the core, the document, the history, the HostAdapter, the i18n dictionaries or the token list of decision 0132. No user gesture is added: no undo/redo impact.

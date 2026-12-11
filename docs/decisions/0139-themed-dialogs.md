# 0139 - The Share dialog, the account menu and the Privacy link wear the tokens

**Status**: Proposed (coordinator's decisions of issue #310, 2026-12-10; change `themed-dialogs`, applied 2026-12-11). Seventh change of epic #316; builds on the token contract of 0132, the server logo of 0135 and the account menu under the owner's avatar (#305).

## Context

The Share dialog, the account menu and the privacy page already read the tokens (0132) and the privacy page already shows the theme's logo (0135). What the browser still drew by default: the e-mail field of the owners in the Share dialog, the name field of the account menu, the focus rings of their buttons and of the Privacy link, and the colour of My boards.

## Decision

- **Finish, not redesign**: only these browser-default controls move to the tokens, in `src/app/theme/screens.css`. No behaviour, text, focus order or accessible name changes.
- **Fields**: `.share-email` and `.account-menu-field input` wear the field tokens (`--ttufx-field-background`, `--ttufx-field-text`, `--ttufx-field-border`, `--ttufx-field-radius`), like the name screen of a guest and the search field of the documents page.
- **Focus and hover**: the buttons of the Share dialog, My boards, Sign out and the Privacy link show the token focus ring on `:focus-visible` (offset 2px); the enabled buttons of the Share dialog and Sign out take the hover colour. My boards joins the motion rule.
- **My boards** is in the link colour (`--ttufx-color-link`).
- **No primary or danger kind in the Share dialog**: it stays all-neutral, consistent with the board's toolbars it is drawn over (unlike the documents page, 0138). Left to the owner.
- **Privacy page and its logo unchanged**: already on the tokens and the logo (covered by `e2e/server-theme.spec.ts`).
- **Tests**: `e2e/themed-dialogs.spec.ts` (computed styles in the default theme). The token check of `src/app/theme/screens.test.ts` keeps raw values out of the new rules.

## Consequences

- A server theme now restyles these fields and focus rings too.
- The fields have no focus rule of their own: the browser outline stays on them.
- Desktop unchanged: these screens exist only online.

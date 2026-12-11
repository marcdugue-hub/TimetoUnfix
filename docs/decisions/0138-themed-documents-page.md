# 0138 - The documents page wears the tokens

**Status**: Proposed (coordinator's decisions of issue #309, 2026-12-10; change `themed-documents-page`, applied 2026-12-11). Sixth change of epic #316; builds on the token contract of 0132 and the server logo of 0135.

## Context

The owner found the boards management page "not at all in the style of the site": every board row held seven identical browser-default buttons, New board and Import a board looked like any other button, and Delete, Delete forever and Delete my account sat next to harmless actions in the same style.

## Decision

- **Rows, not cards**: each board of My boards, Shared with me and the Trash is one row (title, muted date, then its actions grouped at the right end in a `documents-actions` wrapper without role), divided by the divider colour, hovered in the hover colour; it wraps at a narrow width. The texts, the order of the controls, their accessible names and every behaviour are unchanged.
- **Three button kinds, as classes on the elements** of `src/app/theme/screens.css`, tokens only: `documents-button` (secondary, `--ttufx-button-*`), `documents-button-primary` (`--ttufx-button-primary-*`) and `documents-button-danger` (text and border `--ttufx-color-danger`, hover `--ttufx-color-danger-soft`). New board is primary, Import a board and the row actions secondary, Delete, Delete forever and Delete my account danger; in the Versions dialog Create a version is primary and Restore secondary; in the Delete my account dialog Cancel is secondary and the confirmation keeps its danger background. No descendant selector on `button`: the rename form and the Share dialog keep their rules.
- **Delete set apart**: the danger action of a row gets `margin-left: var(--ttufx-space-7)` on top of the `--ttufx-space-3` gap (24 against 8 pixels by default).
- **Sections as cards** (surface, border, card radius and shadow) on the alternate background of the page, as the sign-in screen; the toolbar (New board, Import a board, then the search field on the field tokens at the right) above them.
- **Header kept**: the sticky strip with the theme's logo first, the backup banner and the Privacy link, in the notice colours (two existing tests pin it).
- **Focus**: the three kinds and the confirmation of the deletion show the token focus ring (`:focus-visible`); reduced motion stops their transition.
- **Tests**: `e2e/themed-documents-page.spec.ts` (computed colours, borders, outline and positions at 1280 by 800). No scenario for "a theme restyles the page": `src/app/theme/screens.test.ts` already refuses any raw colour in these rules and `e2e/screen-theme.spec.ts` "A token restyles the documents page" covers the mechanism.

## Consequences

- A server theme restyles the documents page and its dialogs through the public tokens only.
- Seven buttons per row stay seven buttons; an overflow menu would change the focus order (left to the owner).

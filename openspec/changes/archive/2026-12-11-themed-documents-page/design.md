## Context

See proposal.md (Why). The documents page (`src/app/documents/DocumentsPage.tsx`) and its two dialogs of its own (`documents/VersionsDialog.tsx`, `account/DeleteAccountDialog.tsx`) are styled by the `.documents-*`, `.versions-*` and `.account-delete-*` rules of `src/app/theme/screens.css`, which read only `--ttufx-` tokens (decision 0132, checked by `src/app/theme/screens.test.ts`, which also forbids these selectors in `ui.css`). The line numbers of the brief (`ui.css:2098-2190`) predate decision 0132: the rules now live in `screens.css`. The page's buttons have no rule at all (browser defaults); the logo of the theme already sits first in the sticky header `.documents-top` (decision 0135). The Share dialog was restyled by `design-tokens` and is out of scope.

Two existing tests fix the header: `e2e/screen-theme.spec.ts` "The documents banner keeps its colours" reads the notice colours on the parent of the banner (`.documents-top`), and `e2e/server-theme.spec.ts` "The logo shows in the documents page header" wants the logo in the first child of `.documents-top`. Both must pass unchanged.

## Goals / Non-Goals

**Goals:**
- The page reads as a list of boards: one row per board, title, date, actions.
- New board and Import a board lead the page; Delete, Delete forever and Delete my account are set apart and in the danger colour.
- Only tokens; the theme of a server restyles all of it.
- Zero change of behaviour, text, route, i18n key, focus order or accessible name; existing e2e tests unchanged and green.

**Non-Goals:**
- Cards with thumbnails, a new header bar above the banner, icons on the buttons, new tokens, a mobile layout beyond wrapping, the Share dialog, the screens before a board (change `themed-sign-in-screens`).

## Decisions

### D1. Rows, not cards (owner's decision of #309)

Each `li.documents-row` stays a flex row: the title (`flex: 1 1 200px`, strong weight), the date (`--ttufx-color-text-muted`), then a new wrapper `<div className="documents-actions">` holding the buttons in their current order, `margin-left: auto`, `display: flex`, gap `--ttufx-space-3`. Rows are divided by `--ttufx-color-divider` and get a padding of `--ttufx-space-3` `--ttufx-space-5`; a row hovered gets `--ttufx-color-hover`. The rename form keeps its place (it replaces the title). At a narrow width the row wraps (`flex-wrap: wrap`), the actions below the title: no scenario, no new behaviour. The wrapper changes no accessible name nor focus order (a `div` without role).

### D2. Three button kinds as classes of `screens.css`

`documents-button` (secondary: `--ttufx-button-background|text|border|radius|padding`, hover `--ttufx-color-hover`), `documents-button-primary` (`--ttufx-button-primary-*`) and `documents-button-danger` (text and border `--ttufx-color-danger` on `--ttufx-button-background`, hover `--ttufx-color-danger-soft`). New board: primary; Import a board and every row action: secondary; Delete, Delete forever and the Account section's Delete my account: danger. The existing `.account-delete-confirm` (danger background) is kept as it is. In the Versions dialog, Create a version is primary and Restore secondary; in the Delete account dialog, Cancel is secondary. Buttons are classes on the elements, not descendant selectors on `button`, so the rename form's OK button and the Share dialog keep their rules. Contrast with the default theme: danger `#b3261e` on white 6.5:1, primary white on `#0b57d0` 6.4:1, secondary border `#8a8a8a` on white above 3:1 (already in the WCAG lists of `screen-theme`).

### D3. Delete set apart

`documents-button-danger` inside `.documents-actions` gets `margin-left: var(--ttufx-space-7)` on top of the gap (8px gap, 24px before Delete): "at least twice" holds with the default tokens and with any theme that keeps `space-7 >= space-3`. Delete forever in the Trash takes the same rule (it is already the last action).

### D4. Sections as cards, header unchanged

`.documents-page` takes `--ttufx-color-background-alt` (as `.account-screen`). Each `.documents-section` (My boards, Shared with me, Trash, Account) becomes a card: `--ttufx-color-surface`, 1px `--ttufx-color-border`, `--ttufx-radius-card`, `--ttufx-shadow-card`, padding `--ttufx-space-5` `--ttufx-space-7`, `max-width: 880px` centred with `--ttufx-space-7` between cards; its `h2` uses `--ttufx-font-size-section`. The toolbar sits above the cards, same width: New board, Import a board, then the search field pushed to the right (`margin-left: auto`) with the field tokens. The sticky `.documents-top` keeps its structure and notice colours (two tests pin it, see Context); only its padding and the logo's height are adjusted. Decision taken by the simplest reading: the brief asks for the logo "in the page header", which is already true; a separate surface header above a notice strip would move the banner's parent and break an existing test.

### D5. Focus ring

`.documents-button:focus-visible`, `.documents-button-primary:focus-visible`, `.documents-button-danger:focus-visible`, `.account-delete-confirm:focus-visible` get `outline: var(--ttufx-focus-ring-width) solid var(--ttufx-focus-ring-color)` with `outline-offset: 2px`. The motion rule at the top of `screens.css` gains the new classes (reduced motion stops their transition).

### D6. Tests

Playwright only (visual, needs the server and a signed-in owner): a new file `e2e/themed-documents-page.spec.ts`, its own fake provider and server (`startFake`, `startSignedIn` of `e2e/helpers/auth.ts`, the helpers `onDocuments`, `row`, `section`, `callServer` of `e2e/helpers/documents.ts`), its own whitelisted owners, a viewport of 1280 by 800. Computed styles through `getComputedStyle`, colours as `rgb()` strings, positions by `boundingBox()`. No scenario for "a theme restyles the page": `screens.test.ts` already fails on any raw colour in these rules and on any of these selectors in `ui.css`, and `e2e/screen-theme.spec.ts` "A token restyles the documents page" covers the mechanism; a Playwright scenario would pass from its first run (no honest Red). Each Red of tasks.md fails on an assertion today, because the buttons have no rule (browser defaults: `buttonface` background, `auto` outline) and the sections no background.

### D7. HostAdapter

Nothing goes through the HostAdapter: the documents page exists only on the online server; the desktop app is unchanged.

## Risks / Trade-offs

- [Seven buttons per row stay seven buttons] → the brief keeps every action and text; a "more" menu would change the focus order and the tests. Set apart by colour and gap only. Doubt for the owner: an overflow menu later.
- [Yellow header kept] → pinned by two existing tests; a theme changes it through the `--ttufx-color-notice*` tokens.
- [A theme with a tiny `space-7`] → Delete could sit closer than "twice"; acceptable, it remains in the danger colour.

## Migration Plan

None: a page change shipped with the next release of the server image.

## Open Questions

None blocking. Doubts for the owner: an overflow menu for the row actions; a separate surface header above the banner (needs the banner test to read the banner itself instead of its parent).

## Choices made while applying (2026-12-11)

- **Title basis 120px, not 200px** (D1): inside a card (its padding plus the row's) a row of six actions no longer held on one line at 1280 pixels with a 200px basis; the row scenario caught it.
- **Cancel of the Delete my account dialog became secondary in 3.2, not 5.2**: the scenario "The destructive actions wear the danger colour" wants its text `#1a1a1a`, which the browser default (`#000000`) is not; 5.2 then only touched the Versions dialog.
- **Row danger buttons carry both classes** (`documents-button documents-button-danger`): the danger rule comes later in `screens.css` and overrides the colours; Delete my account of the Account section carries `documents-button-danger` alone.
- **The Account card** is as wide as the cards of the list (`max-width: calc(880px - 2 * space-7)`, `width: calc(100% - 2 * space-7)`), since it sits outside `documents-list`.
- **Section headings** use `--ttufx-font-size-section` (17px) and lose their top margin (the card's padding replaces it).

## Context

See proposal.md (Why). The line numbers of the brief (`ui.css:306-420`, `ui.css:2030`, `ui.css:2213`) predate decision 0132: the rules of the Share dialog (`.share-*`), the account menu (`.account-menu*`, `.account-avatar*`) and the privacy page and link (`.privacy-*`) now live in `src/app/theme/screens.css`, read only tokens (checked by `src/app/theme/screens.test.ts`, which also forbids these selectors in `ui.css`), and the privacy page shows the logo of the theme (decision 0135, e2e `server-theme.spec.ts` "The logo shows on the privacy page"). `e2e/screen-theme.spec.ts` already covers "A token restyles the Share dialog" and "A token restyles the account menu". The account menu was moved under the owner's avatar by `online-top-bar` (#305, merged).

## Goals / Non-Goals

**Goals:** the remaining browser-default controls of these three screens on the tokens: two fields, focus rings, hover, the link colour of My boards. Zero change of behaviour, text, focus order or accessible name.

**Non-Goals:** a primary or danger kind for the buttons of the Share dialog (the brief keeps the neutral default consistent with the board's toolbars, whose buttons are all neutral); a card layout for the privacy page; new tokens; the Help dialog (shares the `help-*` classes but is a desktop and board dialog, out of the token contract of decision 0132).

## Decisions

### D1. Simplest reading of #310: finish, not redesign

The three screens already wear the tokens and the logo; this change styles only what the browser still draws by default. Alternative rejected: primary Add and danger Remove in the Share dialog, as on the documents page (decision 0138): it would set the Share dialog apart from the board's toolbars, which the brief asks to stay consistent with. Doubt left to the owner.

### D2. Fields on the field tokens

`.share-email` and `.account-menu-field input` get `padding: var(--ttufx-space-2) var(--ttufx-space-3)`, `font: inherit`, `color: var(--ttufx-field-text)`, `background: var(--ttufx-field-background)`, `border: 1px solid var(--ttufx-field-border)`, `border-radius: var(--ttufx-field-radius)`. No focus rule on the fields (no scenario; the browser outline stays). The border `#8a8a8a` is already in the WCAG 1.4.11 list of `screen-theme`.

### D3. Focus ring and hover

`.share-button:focus-visible`, `.account-menu-sign-out:focus-visible`, `.account-menu-documents:focus-visible` and `.privacy-link:focus-visible` get `outline: var(--ttufx-focus-ring-width) solid var(--ttufx-focus-ring-color)` with `outline-offset: 2px`. `.share-button:hover:not(:disabled)` and `.account-menu-sign-out:hover` get `--ttufx-color-hover`. `.account-menu-documents` and `.share-email` join the motion rule at the top of `screens.css`.

### D4. My boards in the link colour

`.account-menu-documents` changes from `color: inherit` to `color: var(--ttufx-color-link)` (`#0b57d0`, 6.4:1 on white, already in the AA list).

### D5. Tests

Playwright only (visual): a new file `e2e/themed-dialogs.spec.ts` with its own fake provider and signed-in server (`startFake`, `startSignedIn` of `e2e/helpers/auth.ts`), `signedInOn` and `openShare` of `e2e/helpers/owners.ts`, `onDocuments` of `e2e/helpers/documents.ts`. Computed styles through `getComputedStyle`, colours as `rgb()` strings. Each Red fails on an assertion today: the fields have the browser border (`rgb(118, 118, 118)`, 2px inset or similar), the focus outline style is `auto`, My boards is `rgb(26, 26, 26)`. No scenario for the logo of the privacy page or for "a theme restyles": both are covered by existing tests and would pass from their first run (no honest Red). Hover is not a scenario (no reliable computed hover state beyond what `screens.test.ts` checks); it is added with the focus ring of the same task.

### D6. HostAdapter and desktop

Nothing goes through the HostAdapter. The Share dialog, the account menu and the privacy page exist only online; the selectors touched are classes of these screens only (not `help-dialog`), so the desktop app is unchanged and `test:desktop` is not needed (brief: "Touchy: no").

## Risks / Trade-offs

- [The fields of other screens differ] → the name screen of a guest already uses the field tokens; these two fields join it.
- [The Share dialog stays all-neutral] → doubt for the owner: a primary Add or a danger Remove later.

## Open Questions

None blocking. Doubts for the owner: primary and danger kinds in the Share dialog; a card layout for the privacy page.

## Choices made during apply

- `.share-email` was not added to the motion rule (D3): the field has no hover or colour change to animate, and no scenario asks for it; only `.account-menu-documents` joined it (task 2.4).
- Task 3.3: no refactor. The new `:focus-visible` rules stay next to the rules of their screen; grouping them with the existing ones would only move lines.

## Context

See proposal.md (Why). Today the rules of the screens of epic #313 sit in `src/app/ui.css` next to the board's rules, with raw values: three near-identical text greys (`#1f1f1f`, `#1a1a1a`, `#1d1d1f`), two fallback variables that nothing sets (`var(--panel-bg, #fff)`, `var(--text, #1d1d1f)`), three font stacks, and sizes from 13 to 24 pixels. The Share, Versions and Delete account dialogs reuse the chrome of the Help dialog (`.help-dialog`, `.help-header`, `.help-title`, `.help-close`) and add a class of their own (`share-dialog`, `versions-dialog`, `account-delete-dialog`). The account menu panel and the own avatar button live inside the top bar of the board. Decision 0131 gave `html` the font `system-ui, sans-serif`. One bundle (`src/app/main.tsx`) serves the web page and the desktop page.

## Goals / Non-Goals

**Goals:**
- A complete, named token set that a server theme (#307) can override to restyle every screen of the epic: colours, fonts, sizes, spacing, radii, shadows, motion, buttons, fields, focus ring.
- The screens read only tokens; their look and layout are unchanged by default.
- Machine checks that keep it so (no raw colour, contract complete, AA pairs).

**Non-Goals:**
- Restyling the screens (#308 to #310), loading a theme from the server, a logo (#307).
- Any change to the board, its toolbars, the Help dialog or the desktop app; no dark mode.

## Decisions

### D1. Two stylesheets under `src/app/theme/`

`tokens.css` holds only `:root { --ttufx-…: … }`, the default theme. `screens.css` receives the rules of the screens moved out of `ui.css` (`.account-screen*`, `.account-menu*`, `.account-avatar-button:focus-visible`, `.share-*`, `.documents-*`, `.versions-*`, `.privacy-*`, `.account-delete-*`, `.account-menu-documents`). Both are imported by `main.tsx` after `ui.css`. `src/app/theme/tokens.ts` exports the list of public token names (`THEME_TOKENS`), the single source the Vitest checks and #307's theme validation read. Alternatives: tokens in `ui.css` (rejected: the raw-colour check needs a file with only the screens), CSS modules per screen (rejected: markup changes, larger diff).

### D2. The shared dialog chrome is overridden per dialog class, not changed

`.help-dialog`, `.help-header`, `.help-title`, `.help-close` stay raw in `ui.css` for the Help dialog. `screens.css` restates their colours, border, font and radius for `.share-dialog`, `.versions-dialog` and `.account-delete-dialog` (same specificity, later stylesheet wins, plus `::backdrop` and `:hover`). No markup change. Alternative: tokenise `.help-dialog` (rejected: a theme would reach the Help dialog, which belongs to the board).

### D3. The base font: `--ttufx-font-base`, outside the contract

`html { font-family: var(--ttufx-font-base) }`, default `system-ui, sans-serif`, so the board, its toolbars and the desktop page keep their font under any theme. Each screen root (`.account-screen`, `.documents-page`, `.privacy-page`, the three dialogs, `.account-menu-panel`, `.account-menu-button`) sets `font-family: var(--ttufx-font-body)`. `--ttufx-font-base` is not in `THEME_TOKENS`: a theme is not meant to set it (#307 may refuse it). Alternative: `html` reads `--ttufx-font-body` (rejected: a theme font would reach the board chrome).

### D4. The token set (decision 0132 lists it; 75 public tokens)

- Colours (24): `background` `#ffffff`, `background-alt` `#f4f4f4`, `surface` `#ffffff`, `border` `#d0d0d0`, `border-strong` `#8a8a8a`, `divider` `#e0e0e0`, `text` `#1a1a1a`, `text-muted` `#6b6b70`, `text-disabled` `#767676`, `link` `#0b57d0`, `accent` `#0b57d0`, `accent-text` `#ffffff`, `accent-soft` `#f0f4ff`, `hover` `#eef2f8`, `success` `#1b5e20`, `danger` `#b3261e`, `danger-text` `#ffffff`, `danger-soft` `#fdecea`, `danger-soft-text` `#611a15`, `danger-soft-border` `#f5c6c2`, `notice` `#fff4ce`, `notice-text` `#3d2f00`, `notice-border` `#e6d48a`, `backdrop` `rgba(0, 0, 0, 0.28)`; each named `--ttufx-color-<name>`.
- Typography (15): `--ttufx-font-heading`, `--ttufx-font-body` (`system-ui, sans-serif`), `--ttufx-font-mono` (`ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`); `--ttufx-font-weight-strong` 600, `--ttufx-font-weight-heading` 700; `--ttufx-line-height-body` 1.4, `--ttufx-line-height-reading` 1.5; sizes `--ttufx-font-size-small` 13px, `-body` 14px, `-reading` 15px, `-title` 16px, `-section` 17px, `-dialog-heading` 18px, `-screen-heading` 20px, `-page-heading` 24px.
- Spacing (12): `--ttufx-space-1` to `-12` = 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 48 px (every gap, padding and margin of the screens today).
- Radii (4): `--ttufx-radius-control` 6px, `-card` 8px, `-pill` 16px, `-round` 50%.
- Shadows (3): `--ttufx-shadow-card`, `-dialog`, `-menu`, all `none`.
- Motion (2): `--ttufx-motion-duration` 0s, `--ttufx-motion-easing` ease; buttons and links of the screens transition their background, border and colour with them (no visible change at 0s; `prefers-reduced-motion: reduce` forces 0s).
- Buttons (8): `--ttufx-button-background` (surface), `-text` (text), `-border` (border-strong), `-radius` (control), `-padding` (`6px 12px`), `-primary-background` (accent), `-primary-text` (accent-text), `-primary-border` (accent). Fields (5): `--ttufx-field-background`, `-text`, `-border`, `-radius`, `-padding` (`8px 10px`). Focus ring (2): `--ttufx-focus-ring-color` (accent), `--ttufx-focus-ring-width` 2px.

Component tokens default to `var()` of the base tokens, so a theme can set only the palette. No rule uses the primary button tokens yet (no primary button exists today); they are in the contract so that #308 to #310 and a theme agree on them.

### D5. Merges and the AA adjustment (the only visible differences)

- Text `#1f1f1f` (dialog chrome), `#1d1d1f` (documents and privacy pages) and the browser's black that the sign-in screens and the account menu inherit today become `#1a1a1a`.
- Divider `rgba(0, 0, 0, 0.08)` (documents rows) becomes `#e0e0e0` (dialog header).
- The Share confirmation box `#fff8e1` / `#f0d58c` takes the notice tokens `#fff4ce` / `#e6d48a`.
- The dialogs' font stack `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` becomes `system-ui, sans-serif` (same rendered font in Chromium, Firefox and WebKit).
- Disabled text `#8a8a8a` (3.45:1 on white) becomes `#767676` (4.54:1). WCAG 1.4.3 exempts inactive controls, but the brief asks every pair at AA; the darkest grey that still reads as disabled next to `#1a1a1a` was chosen.
- Control boundaries (coordinator's decision, last comment of #312): field borders, button borders and the focus ring meet 3:1 against their background (WCAG 1.4.11). `border-strong` (the default of `--ttufx-field-border` and `--ttufx-button-border`) goes from `#b0b0b0` (2.1:1 on white) to `#8a8a8a` (3.45:1 on white, 3.14:1 on `background-alt`); the focus ring `#0b57d0` is already 6.39:1. The Vitest check reads `BOUNDARY_PAIRS` from `tokens.ts`.
- Found at apply: the account pill of another owner's board (`.account-menu-button`) had the card border `#d0d0d0` (1.6:1); as a control it takes `--ttufx-button-border` (`#8a8a8a`). The close button of the Share, Versions and Delete account dialogs takes the focus ring tokens (`#0b57d0`, was the Help dialog's `#2f80ed`). The Share, sign-out and provider buttons take `--ttufx-button-text` (`#1a1a1a`, was the browser's black).
- `.versions-kind` keeps `opacity: 0.75` (≈ 7:1 on white), not a colour.

Checked pairs (ratio): text on surface 17.4, text on background-alt 15.8, text on notice 15.8, text on hover 15.5, text on accent-soft 15.8, text-muted on surface 5.30, text-muted on background-alt 4.82, text-disabled on surface 4.54, link on surface 6.39, link on accent-soft 5.81, accent-text on accent 6.39, success on surface 7.87, danger-text on danger 6.54, danger-soft-text on danger-soft 11.0, notice-text on notice 11.9. The Vitest check reads this list from `tokens.ts` (`TEXT_PAIRS`). Boundary pairs (3:1): field-border on field-background and on surface, button-border on button-background and on surface, focus-ring-color on surface and on background-alt, button-primary-border on surface.

### D6. Checks

- `src/app/theme/screens.test.ts` (Vitest): parses `screens.css` with a small regex reader (declarations only, comments stripped) and fails on a hex colour, `rgb(`/`rgba(`/`hsl(`/`hsla(`, a CSS named colour other than `transparent`, `currentColor` and `inherit`, a `font-family` or `font` shorthand family that is not a `var(--ttufx-…)` or `inherit`, and a `var(--ttufx-…)` not in `THEME_TOKENS`.
- `src/app/theme/tokens.test.ts` (Vitest): `tokens.css` defines exactly `THEME_TOKENS` plus `--ttufx-font-base`; every `TEXT_PAIRS` pair, resolved through `var()` chains, is at least 4.5:1, and every `BOUNDARY_PAIRS` pair at least 3:1.
- `e2e/screen-theme.spec.ts` (Playwright): the UI scenarios, setting tokens with `page.addStyleTag({ content: ':root { … }' })` and reading `getComputedStyle`. The signed-in scenarios use the fake provider (`e2e/helpers/auth.ts`), the name screen a guest link (`e2e/helpers/links.ts`).
- Scenario names are those of the spec; the two source checks are Vitest by the brief's choice, not gestures.

### D7. Shells

No HostAdapter part: the change is CSS only. The desktop page loads the same stylesheets; nothing of its UI uses a screen class, so `npm run test:desktop` must stay green unchanged.

## Risks / Trade-offs

- [A rule of a screen left in `ui.css` escapes the check] → the apply greps `ui.css` for every class prefix of D1 after the move; the e2e scenarios cover one element per screen family.
- [Specificity: moved rules now load after `ui.css`] → moved rules keep their selectors; the dialog overrides of D2 rely on order, checked by the Share and Help e2e scenarios.
- [The merges of D5 are visible to a careful eye] → listed in decision 0132; each is under 2 % luminance except the Share confirmation box, a slightly deeper yellow.
- [`--ttufx-font-base` is settable by a theme] → outside the contract; #307 decides whether to refuse it.

## Migration Plan

CSS only, shipped with the page; rollback is a revert. #307 builds on the names of decision 0132.

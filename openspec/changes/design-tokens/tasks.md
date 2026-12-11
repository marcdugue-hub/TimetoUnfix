Ports for every Playwright run: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. E2E command: `npx playwright test e2e/screen-theme.spec.ts --project=chromium -g "<scenario>"`. Vitest command: `npx vitest run src/app/theme`.

## 1. The token contract

- [x] 1.1 Write the failing tests `The token names are a public contract › Every listed token has a default` in `src/app/theme/tokens.test.ts`, with the stubs declared by a `Stub:` line (`tokens.ts` exporting an empty `THEME_TOKENS`, an empty `tokens.css`); run `npx vitest run src/app/theme/tokens.test.ts`, expected failure: `THEME_TOKENS` does not hold the 75 names. Commit with its `Red:` line.
- [x] 1.2 Implement it: write `src/app/theme/tokens.css` (`:root`, the default values of D4 and `--ttufx-font-base: system-ui, sans-serif`), imported by `src/app/main.tsx` after `ui.css`; the test of 1.1 passes. Commit with its `Green:` line.

## 2. AA contrast of the default theme

- [x] 2.1 Write the failing test `Text colours of the default theme meet WCAG AA › Every text pair reaches 4.5 to 1` in `tokens.test.ts`, with an empty `TEXT_PAIRS` stub in `tokens.ts` (`Stub:` line); the list of design D5 is written in 2.2; run `npx vitest run src/app/theme/tokens.test.ts`, expected failure: the list is empty; with the list, `text-disabled on surface` is at 3.45 (`#8a8a8a`, today's value, written in 1.2). Commit with its `Red:` line.
- [x] 2.2 Implement it: `TEXT_PAIRS` of D5 and `--ttufx-color-text-disabled: #767676`; the test passes. Commit with its `Green:` line.

- [x] 2.3 Write the failing test `Control boundaries of the default theme meet WCAG 1.4.11 › Every control boundary reaches 3 to 1` in `tokens.test.ts`, with an empty `BOUNDARY_PAIRS` stub in `tokens.ts` (`Stub:` line); run `npx vitest run src/app/theme/tokens.test.ts`, expected failure: the list is empty; with the list, `field-border on field-background` is at 2.17 (`border-strong` `#b0b0b0`). Commit with its `Red:` line.
- [x] 2.4 Implement it: `BOUNDARY_PAIRS` and `--ttufx-color-border-strong: #8a8a8a`; the test passes. Commit with its `Green:` line.

## 3. The screens read only tokens

- [x] 3.1 Write the failing tests `Design tokens style the online screens › The screens stylesheet holds no raw colour` and `The token names are a public contract › The screens use only listed tokens` in `src/app/theme/screens.test.ts`, with an empty `src/app/theme/screens.css` stub (`Stub:` line); the first test also fails while `ui.css` still holds a rule of the screens of D1; run `npx vitest run src/app/theme/screens.test.ts`, expected failure: the rules of the screens still in `ui.css` and a stylesheet with no declaration. Commit with its `Red:` line.
- [x] 3.2 Write the failing e2e tests `Design tokens style the online screens › A token restyles the sign-in screen`, `› A token restyles the documents page`, `› A token restyles the Share dialog`, `› A token restyles the account menu`, `› A theme font reaches the screens`, `The default theme keeps the current look › The sign-in card keeps its colours`, `› The documents banner keeps its colours` `Text colours of the default theme meet WCAG AA › A disabled button reads at AA` and `Control boundaries of the default theme meet WCAG 1.4.11 › The name field border reads at 3 to 1` in `e2e/screen-theme.spec.ts` (fake provider and signed-in server of `e2e/helpers/auth.ts`, guest link of `e2e/helpers/links.ts`, tokens set with `page.addStyleTag`); run the e2e command, expected failures: the computed colour or font family is still today's raw value (for example `rgb(255, 255, 255)` instead of `rgb(16, 32, 48)`, the sign-in card text `rgb(0, 0, 0)` instead of `rgb(26, 26, 26)`, the Join button `rgb(138, 138, 138)` instead of `rgb(118, 118, 118)`); the documents banner scenario may already pass (its colours do not change): say so in the commit. Commit with its `Red:` line.
- [x] 3.3 Implement it: remove the rules of D1 from `ui.css`, rewrite them in `screens.css` on tokens (colours, fonts, sizes, spacing, radii, shadows, motion, button, field and focus-ring tokens), add the dialog overrides of D2 and the font roots of D3, import `screens.css` from `main.tsx` after `tokens.css`; the tests of 3.1 and 3.2 pass. `grep -nE 'account-screen|account-menu|share-|documents-|versions-|privacy-|account-delete' src/app/ui.css` finds no rule left. Commit with its `Green:` line.

## 4. The board keeps its look

- [x] 4.1 Write the e2e tests `The board keeps its look under a theme › A theme leaves the top bar unchanged` and `› A theme leaves the Help dialog unchanged`, and switch `html` to `font-family: var(--ttufx-font-body)` in a scratch edit (not committed) to see the first fail for the right reason (the top bar font becomes `monospace`); the Help dialog one guards D2 and passes once 3.3 is in: show its failure the same way by pointing `.help-dialog` at `--ttufx-color-surface` in a scratch edit. Revert the scratch edits; commit the tests alone with a `Red:` line that names the scratch edits.
- [x] 4.2 Implement it: `html { font-family: var(--ttufx-font-base) }` in `ui.css` (decision 0131's base font on a token outside the contract); the Help dialog's chrome stays raw; the tests pass. Commit with its `Green:` line.

## 5. Decision, verification

- [ ] 5.1 Set decision 0132 to its final token list if the apply changed any name or value; `npx vitest run src/app/theme` passes.
- [ ] 5.2 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, the existing e2e of the screens (`e2e/owner-auth.spec.ts`, `e2e/guest-links.spec.ts`, `e2e/documents-page.spec.ts`, `e2e/document-versions.spec.ts`, `e2e/account-deletion.spec.ts`, `e2e/privacy.spec.ts`, `e2e/co-owners.spec.ts`, `e2e/online-top-bar.spec.ts` if present, `e2e/help-dialog.spec.ts` if present) and the full `npm run test:e2e`; all green.
- [ ] 5.3 The stylesheets load in the desktop page too: `npm run build` then `npm run test:desktop`; green.
- [ ] 5.4 Compare screenshots of the sign-in, name, documents, privacy, Share and account menu screens before and after (from `main`); the only differences are those of design D5.

## Workflow follow-up

- Pull request by the coordinator, then archive of the change (`/openspec-archive-change design-tokens`), which creates `openspec/specs/screen-theme/`.

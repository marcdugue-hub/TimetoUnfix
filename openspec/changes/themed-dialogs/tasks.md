Ports for Playwright in this worktree: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. Every test is named `<Requirement> › <Scenario>` as in the delta specs and lives in the new file `e2e/themed-dialogs.spec.ts` (its own fake provider and signed-in server, its own whitelisted owner, design D5). Each Red commit holds the test alone with its `Red:` line, each Green the implementation alone with its `Green:` line. No implementation adds a rule ahead of its scenario (in particular no `:focus-visible` rule before its own Red), so that every Red below fails on an assertion. Below, `PW` stands for `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-dialogs.spec.ts --project=chromium`.

## 1. Share dialog

- [ ] 1.1 Write the failing test `The Share dialog wears the tokens › The e-mail field of the Share dialog uses the field tokens` (create the spec file with its `beforeAll`/`afterAll`; `signedInOn` and `openShare` of `e2e/helpers/owners.ts`); run `PW -g "e-mail field"`, expected failure: the border width or colour of the field is the browser default (for example `rgb(118, 118, 118)` or `2px`), not `1px` `rgb(138, 138, 138)`. Commit with its `Red:` line.
- [ ] 1.2 Implement it: the rule of `.share-email` of design D2 in `screens.css` (tokens only). Verify `npm run test:unit` (token check of `screens.css`). Commit with its `Green:` line.
- [ ] 1.3 Write the failing test `The Share dialog wears the tokens › A button of the Share dialog focused from the keyboard shows the focus ring` (Tab from the opened dialog until Copy link of the guest link is `document.activeElement`; read `outline-width`, `outline-style`, `outline-color`); run `PW -g "Share dialog focused"`, expected failure: the outline style is `auto`, not `solid`. Commit with its `Red:` line.
- [ ] 1.4 Implement it: `.share-button:focus-visible` and `.share-button:hover:not(:disabled)` of design D3. Commit with its `Green:` line.

## 2. Account menu

- [ ] 2.1 Write the failing test `The account menu wears the tokens › The name field and My boards of the account menu use the tokens` (open the menu by its trigger, the avatar of the top bar); run `PW -g "My boards of the account menu"`, expected failure: the border of the name field is the browser default, not `1px` `rgb(138, 138, 138)` (and My boards is `rgb(26, 26, 26)`, not `rgb(11, 87, 208)`). Commit with its `Red:` line.
- [ ] 2.2 Implement it: the rule of `.account-menu-field input` of design D2 and the link colour of `.account-menu-documents` of design D4. Commit with its `Green:` line.
- [ ] 2.3 Write the failing test `The account menu wears the tokens › Sign out focused from the keyboard shows the focus ring` (the field has the focus once the menu opens; Tab to My boards, then to Sign out); run `PW -g "Sign out focused"`, expected failure: the outline style of My boards is `auto`, not `solid`. Commit with its `Red:` line.
- [ ] 2.4 Implement it: `.account-menu-documents:focus-visible`, `.account-menu-sign-out:focus-visible`, `.account-menu-sign-out:hover` of design D3, and `.account-menu-documents` in the motion rule. Commit with its `Green:` line.

## 3. Privacy link

- [ ] 3.1 Write the failing test `The Privacy link shows the focus ring › The Privacy link of the documents page focused from the keyboard shows the focus ring` (`onDocuments` of `e2e/helpers/documents.ts`; Tab until the link Privacy is `document.activeElement`); run `PW -g "Privacy link of the documents page"`, expected failure: the outline style is `auto`, not `solid`. Commit with its `Red:` line.
- [ ] 3.2 Implement it: `.privacy-link:focus-visible` of design D3. Commit with its `Green:` line.
- [ ] 3.3 Refactor if needed (group the new `:focus-visible` selectors with the existing ones of `screens.css` only if no selector of an existing test changes); run `PW`: all green.

## 4. Checks and documentation

- [ ] 4.1 Run `npm run test:unit`, `npm run lint`, `npm run typecheck` and `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-dialogs.spec.ts e2e/screen-theme.spec.ts e2e/server-theme.spec.ts e2e/co-owners.spec.ts e2e/privacy.spec.ts e2e/online-top-bar.spec.ts e2e/owner-auth.spec.ts --project=chromium` (drop a file name that does not exist): all green, no existing test changed.
- [ ] 4.2 Write decision 0139 `docs/decisions/0139-themed-dialogs.md` (finish, not redesign: the two fields on the field tokens, the token focus ring and hover on the buttons of the Share dialog and the account menu and on the Privacy link, My boards in the link colour, no primary or danger kind in the Share dialog, privacy page and its logo unchanged) and its row in `docs/decisions/README.md`, status Proposed. Commit as `docs:`.

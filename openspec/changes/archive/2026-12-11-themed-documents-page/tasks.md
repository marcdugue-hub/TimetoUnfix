Ports for Playwright in this worktree: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. Every test is named `<Requirement> › <Scenario>` as in the delta specs and lives in the new file `e2e/themed-documents-page.spec.ts` (its own fake provider and signed-in server, its own whitelisted owners, viewport 1280 by 800; design D6). Each Red commit holds the test alone with its `Red:` line, each Green the implementation alone with its `Green:` line. No implementation adds a rule ahead of its scenario (in particular no `:focus-visible` rule before 6.1), so that every Red below fails on an assertion.

## 1. Primary actions

- [x] 1.1 Write the failing test `The documents page sets its primary and destructive actions apart › New board and Import a board lead the page` (create the spec file with its `beforeAll`/`afterAll`, a board "Plan" made through `callServer`); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "lead the page"`, expected failure: the background of New board is `rgb(239, 239, 239)` (browser default), not `rgb(11, 87, 208)`. Commit with its `Red:` line.
- [x] 1.2 Implement it: the classes `documents-button-primary` (New board) and `documents-button` (Import a board) with their rules in `screens.css` (design D2, tokens only), the search field on the field tokens pushed to the right. Verify `npm run test:unit` (token check of `screens.css`). Commit with its `Green:` line.

## 2. Board rows

- [x] 2.1 Write the failing test `The documents page shows each board as a row › A board row holds its title, its date and its actions on one line` (a board "Plan" and a board "Old" moved to the trash through `callServer`; vertical centres within 2px, right edges within the row's padding, the order by `boundingBox().x`); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "one line"`, expected failure: the background of Rename is `rgb(239, 239, 239)`, not `rgb(255, 255, 255)`. Commit with its `Red:` line.
- [x] 2.2 Implement it: the wrapper `documents-actions` around the actions of a board row and of a trash row, the class `documents-button` on every row action, the row rules of design D1. Commit with its `Green:` line.
- [x] 2.3 Write the failing test `The documents page sets its primary and destructive actions apart › Delete is set apart at the end of a board row`; run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "set apart at the end"`, expected failure: the space between Download and Delete (8) is not at least twice the space between Rename and Duplicate (16). Commit with its `Red:` line.
- [x] 2.4 Implement it: the class `documents-button-danger` on Delete and Delete forever with only the `margin-left` of design D3 (no colour yet). Commit with its `Green:` line.

## 3. Destructive actions

- [x] 3.1 Write the failing test `The documents page sets its primary and destructive actions apart › The destructive actions wear the danger colour` (a board "Plan", a board "Old" in the trash, then Delete my account opens the dialog; Cancel closes it at the end); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "danger colour"`, expected failure: the text colour of Delete is `rgb(26, 26, 26)`, not `rgb(179, 38, 30)`. Commit with its `Red:` line.
- [x] 3.2 Implement it: the colours of `documents-button-danger` (design D2), the class on Delete my account of the Account section. Commit with its `Green:` line.

## 4. Sections as cards

- [x] 4.1 Write the failing test `The documents page and its dialogs wear the tokens › The board sections are cards on the page background`; run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "cards on the page background"`, expected failure: the background of `documents-page` is `rgb(255, 255, 255)`, not `rgb(244, 244, 244)`. Commit with its `Red:` line.
- [x] 4.2 Implement it: the page and section rules of design D4 (header unchanged). Commit with its `Green:` line.

## 5. Dialogs

- [x] 5.1 Write the failing test `The documents page and its dialogs wear the tokens › The dialogs of the documents page use the buttons of the page` (a version made by hand through the dialog's Create a version or `callServer`, as in `e2e/document-versions.spec.ts`); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "dialogs of the documents page"`, expected failure: the background of Create a version is `rgb(239, 239, 239)`, not `rgb(11, 87, 208)`. Commit with its `Red:` line.
- [x] 5.2 Implement it: `documents-button-primary` on Create a version, `documents-button` on Restore of `VersionsDialog.tsx` and on Cancel of `DeleteAccountDialog.tsx`. Commit with its `Green:` line.

## 6. Focus ring

- [x] 6.1 Write the failing test `The documents page and its dialogs wear the tokens › A button of the documents page focused from the keyboard shows the focus ring` (Tab until New board, then until Rename of "Plan", has the focus; read `outline-width`, `outline-style`, `outline-color`); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium -g "focus ring"`, expected failure: the outline style is `auto` (browser default), not `solid`. Commit with its `Red:` line.
- [x] 6.2 Implement it: the `:focus-visible` rules and the motion rule of design D5. Commit with its `Green:` line.
- [x] 6.3 Refactor if needed (merge the three button rules with the token buttons of the other screens only if no selector of an existing test changes); run `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts --project=chromium`: all green.

## 7. Checks and documentation

- [x] 7.1 Run `npm run test:unit`, `npm run lint`, `npm run typecheck` and `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/themed-documents-page.spec.ts e2e/documents-page.spec.ts e2e/document-versions.spec.ts e2e/account-deletion.spec.ts e2e/screen-theme.spec.ts e2e/server-theme.spec.ts e2e/online-import-export.spec.ts e2e/i18n.spec.ts --project=chromium` (drop a file name that does not exist): all green, no existing test changed.
- [x] 7.2 Write decision 0138 `docs/decisions/0138-themed-documents-page.md` (rows not cards, three button kinds as classes on tokens, Delete set apart by gap and danger colour, sections as cards on `background-alt`, header kept in notice colours, no theme scenario beyond the token check) and its row in `docs/decisions/README.md`, status Proposed. Commit as `docs:`.

# Tasks

Ports for Playwright in this worktree: `TTUFX_PORT=5293 TTUFX_SERVER_PORT=7293 TTUFX_SERVED_PORT=7294`. Every test is named `<Requirement> › <Scenario>` as in the delta spec and lives in `e2e/privacy.spec.ts` under `test.describe('The privacy page shows its sections as cards')` (design D5). The three scenarios form one small group of one requirement: one CSS change satisfies all three, so they get one Red commit (the three tests alone, with a `Red:` line naming each) and one Green commit (the CSS alone, with its `Green:` line). Each test must fail on an assertion against `main` as it is (computed styles of the privacy page and its sections, from the tokens the documents page uses), never on a syntax, compile or missing-server error.

## 1. The privacy sections as cards

- [x] 1.1 Write the failing tests `The privacy page shows its sections as cards › The privacy sections are cards on the page background`, `The privacy page shows its sections as cards › The privacy cards stay readable under the example theme` and `The privacy page shows its sections as cards › The privacy cards fit a phone screen` (a server with `theme_dir = resolve('deploy/theme')` added to the file's `beforeAll`/`afterAll`; a `computed` helper and a WCAG 2.1 contrast function local to the file; contexts with `locale: 'en-US'` and the viewport of each scenario, 1280×800 and 390×844). Run `TTUFX_PORT=5293 TTUFX_SERVER_PORT=7293 TTUFX_SERVED_PORT=7294 npx playwright test e2e/privacy.spec.ts --project=chromium -g "shows its sections as cards"`, expected failures: the background of `privacy-page` is `rgb(255, 255, 255)`, not `rgb(244, 244, 244)` (first test); the background of the section "What is stored" is `rgba(0, 0, 0, 0)`, not `rgb(255, 255, 255)` (second and third tests). Run the whole file to check the existing tests still pass. Commit the test file alone with its `Red:` lines.
- [x] 1.2 Implement it: in `src/app/theme/screens.css`, `.privacy-page` on `--ttufx-color-background-alt` and the card rules of `.privacy-section`, its `h2` and its last child (design D2, D3), tokens only. Verify: the command of 1.1 passes, the whole `e2e/privacy.spec.ts` passes, `npm run test:unit` passes (token check of `screens.css` in `src/app/theme/screens.test.ts`, contrast pairs in `tokens.test.ts`), `npm run lint` is clean. Commit the CSS alone with its `Green:` line.
- [x] 1.3 (skipped: nothing to tidy, the CSS comment already points at `.documents-section`) Refactor if needed (for example a shared comment pointing at `.documents-section`), with the command of 1.1 and `npm run test:unit` still green; skip when nothing to tidy.

## 2. Visual check (decision 0141; review tool, never in CI)

- [x] 2.1 Capture the declared screen at 1280×800 in both looks: `TTUFX_PORT=5293 TTUFX_SERVER_PORT=7293 TTUFX_SERVED_PORT=7294 TTUFX_SCREENS_CHANGE=privacy-cards npm run screenshots -- privacy documents`, expected: exit 0 and `screenshots/privacy-cards/` holds `privacy.png`, `privacy--themed.png` (the privacy page, default and example theme of `deploy/theme/`) and `documents.png`, `documents--themed.png` (for the side-by-side comparison).
- [x] 2.2 Capture the privacy page at a phone width (390×844) in both looks with a throwaway Playwright script in the scratch folder, never committed (design D6: a signed-in server without, then with, `theme_dir = deploy/theme`, as the e2e helpers start them), into `screenshots/privacy-cards/privacy-phone.png` and `screenshots/privacy-cards/privacy-phone--themed.png`.
- [x] 2.3 Look at the six pictures: the eight sections are white cards with a grey border and rounded corners on the grey page, the logo and the title above them, the texts and their order unchanged, no horizontal overflow at the phone width; the privacy and documents cards look alike. List the pictures in the report for the pull request, which links them for a look before merge.

## 3. Gate

- [x] 3.1 Run `npm run lint`, `npm run typecheck`, `npm run test:unit` and `TTUFX_PORT=5293 TTUFX_SERVER_PORT=7293 TTUFX_SERVED_PORT=7294 npx playwright test e2e/privacy.spec.ts e2e/themed-documents-page.spec.ts e2e/server-theme.spec.ts --project=chromium`; all pass. No desktop suite (online page only).

## Workflow follow-up

- Archive the change after merge (`openspec archive privacy-cards`), which adds the requirement to `openspec/specs/privacy/spec.md`.

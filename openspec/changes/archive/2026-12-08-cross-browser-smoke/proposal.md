# Proposal

## Why

Since decision 0101 the web build is a deliverable: guests of a live workshop open the board in whatever browser they have, often Firefox or Safari, while the whole Playwright suite runs on Chromium only. The owner wants a frugal guarantee (issue #244) that these guests get the same board, without a full browser matrix. `mobile-touch` also left the WebKit runs of its tap-only tests (iPhone and iPad) to this change.

## What Changes

- A new requirement of `online-client`: the online board behaves the same in Firefox and Safari (WebKit) as in Chromium for the guest's main path: join by link, create, move, undo and redo, edit the text of a Post-it (its fit and wrapping compared with Chromium within a tolerance), paste a text, follow the facilitator's page, follow the presentation, the reconnection banner. The tap-only touch scenarios (spec `touch-input`) and the phone scenarios of `online-client` also hold in WebKit with the iPhone and iPad profiles.
- A small smoke suite of about ten Playwright tests (`e2e/cross-browser.spec.ts`) and three new Playwright projects: `firefox` and `webkit` (the smoke suite), `webkit-touch` (the tap-only tests of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts`, selected by a tag that leaves test names unchanged). The three projects exist only under `TTUFX_CROSS_BROWSER=1`, so `npm run test:e2e`, the CI shards and `gate.sh` stay Chromium-only. The full suite stays on Chromium; the smoke runs locally on the Mac (`npm run test:smoke`) and once on GitHub Actions before a production release (a manual workflow), not on every pull request.
- Every difference the smoke finds is fixed in this change, test first. Only a difference the app truly cannot fix (a browser bug) is written in `docs/open-questions.md` for the owner's review, and its test then asserts that browser's documented behavior through an explicit per-browser expectation; never a skipped or expected-fail test.
- `README.md`: how to run the smoke, the browsers it covers, and its place in the release steps.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `online-client`: adds the requirement "The online board works the same in Firefox and Safari" (browser support of the online page).

## Impact

- Tests and configuration: `playwright.config.ts` (three projects), `e2e/cross-browser.spec.ts` (new), tags on existing tests of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts`, possibly small helpers in `e2e/helpers/`.
- Scripts and CI: `package.json` (`test:smoke`), `.github/workflows/cross-browser.yml` (manual, `workflow_dispatch`); `ci.yml` and `e2e.yml` unchanged (Chromium only).
- Page code under `src/` only where the smoke reveals a difference that is fixed here.
- Docs: `README.md`, `docs/open-questions.md`, decision record `docs/decisions/0126-cross-browser-smoke.md` (next free number at apply).
- Machine: Playwright's Firefox and WebKit builds (`npx playwright install firefox webkit`; installed on the owner's Mac by the review on 2026-12-08).
- No change to the server, the file format, the desktop shell or the `HostAdapter`.

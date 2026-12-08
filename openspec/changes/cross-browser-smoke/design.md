# Design

## Context

See proposal.md (Why). Today `playwright.config.ts` has two projects, `chromium` (every spec but `fluidity.spec.ts`) and `chromium-fluidity`; `e2e.yml` installs and runs Chromium only. The online helpers are browser-agnostic: `e2e/helpers/participants.ts` (`joinBoard`, the address roles of the e2e server), `e2e/helpers/auth.ts` (fake provider, signed-in server per worker), `e2e/helpers/links.ts` (guest links, `joinAs`), `e2e/helpers/link.ts` (`linkOf`: the test cuts and restores the WebSocket of a page, as `e2e/online-client.spec.ts` does), `e2e/helpers/clipboard.ts` (`pasteText`, a synthetic paste event), `e2e/helpers/presentation-mode.ts`, the facilitation helpers of `e2e/facilitation.spec.ts`. `e2e/helpers/touch.ts` (from `mobile-touch`, design D11) gives `PHONE` (iPhone 13) and `TABLET` (iPad gen 7) descriptors without `defaultBrowserType`; `tap` and `doubleTap` use `page.touchscreen`, `swipe`, `pinch` and `secondFinger` use the Chromium DevTools protocol and so cannot run in WebKit.

Browsers on the owner's Mac (checked 2026-12-08, Playwright 1.64.0): `~/Library/Caches/ms-playwright/` holds `webkit-2370` (the build Playwright 1.64 wants) but no `firefox-1555`: Firefox must be installed (`npx playwright install firefox`) before the first run.

The `HostAdapter` is not involved: the smoke drives the web page in a browser, the online page has no desktop-specific part, and the Electron shell stays on its own Chromium.

## Goals / Non-Goals

**Goals:**
- About ten scenarios on the guest's main path, run in Firefox and WebKit, locally on the Mac and on demand on GitHub Actions.
- The tap-only tests of `mobile-touch` run in WebKit with the iPhone and iPad profiles.
- Each difference found is fixed here (with its test) or recorded in `docs/open-questions.md`.

**Non-Goals:**
- No full matrix: the rest of the suite stays on Chromium; `ci.yml` and `e2e.yml` are unchanged.
- No Firefox touch runs: Playwright's Firefox does not support `isMobile`, and mobile Firefox is not a target.
- No multi-touch (swipe, pinch) in WebKit: Playwright has no multi-touch API outside the DevTools protocol of Chromium.
- No pixel comparison of renderings; only the text fit is compared with Chromium, by numbers.

## Decisions

### D1. One spec file, three new projects

`e2e/cross-browser.spec.ts` holds the scenarios of the new requirement, one `test.describe('The online board works the same in Firefox and Safari')` with one `test` per scenario, titles exactly as in the spec. New projects of `playwright.config.ts`:
- `firefox`: `testMatch: '**/cross-browser.spec.ts'`, `devices['Desktop Firefox']`;
- `webkit`: same match, `devices['Desktop Safari']`;
- `webkit-touch`: `testMatch` `touch.spec.ts` and `phone-follow.spec.ts`, `grep: /@tap-only/`, `devices['Desktop Safari']` (the contexts set their own device from `PHONE` and `TABLET`; since `defaultBrowserType` is dropped, the project's browser, WebKit, is used).

The `chromium` project keeps matching every spec, so `e2e/cross-browser.spec.ts` also runs there, with the full suite (it is the reference and costs about ten tests). Alternative rejected: tagging existing tests of many spec files with `@smoke` and running them in Firefox and WebKit; the existing tests seed through the e2e hook and assert internal readouts in many ways, and a dedicated file keeps the smoke small, readable and tied to one requirement.

### D2. Tags for the tap-only tests

The tap-only tests of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts` get the Playwright tag `@tap-only` through the details argument (`test(title, { tag: '@tap-only' }, fn)`), which keeps their titles `<Requirement> › <Scenario>` unchanged. A test is tap-only when it and its helpers call none of `swipe`, `pinch`, `secondFinger`, `endTouches` and no mouse gesture on a touch page. Candidates, to be confirmed by reading each test at apply: in `touch.spec.ts`, the three tests of "The page knows whether it runs on a phone, a tablet or a desktop", "A tap on the background clears the selection", "A tap on a phone selects nothing", "A double tap on a phone opens no text", "A phone stays view only after a reconnection", "A tap on a shape selects it on a tablet", "A double tap opens the text of a Post-it", "Undo takes back a text typed on a tablet", "The Post-it button creates a Post-it at the next tap", "Undo removes the created Post-it and Redo brings it back", "Edit text opens the text of the selected shape", "Edit text is disabled with no selection", "Undo and Redo are disabled with nothing to take back", and the three tests of "The touch input is named in both languages"; in `phone-follow.spec.ts`, its four tests. A test that turns out to need a swipe is left untagged and listed in the decision record.

### D3. The participants of a scenario share the browser

Every page of a scenario is a context of the project's browser (Ada and Bob both in Firefox, or both in WebKit). It tests both sides (an owner on Safari is as likely as a guest) with the existing helpers and no second browser launch. Exception: the fit scenario (D4).

### D4. Fit and wrapping compared with Chromium

The fit scenario opens the same Post-it (default size, a fixed text of about twenty words, seeded through the e2e hook, the default font) in a page of the project's browser and in a page of a Chromium browser that the test launches itself (`chromium.launch()` from `@playwright/test`; the Chromium build is installed on every machine that runs the suite). It reads, in both, the fitted font size and the number of rendered lines of the text (from the rendered text element: line boxes by `Range.getClientRects`, or the readout of the e2e hook if one already gives them; chosen at apply, written in the decision record) and the bounding box of the text against the Post-it. Tolerance: same number of lines, font size within 10%, no line outside the Post-it. On the `chromium` project it compares Chromium with itself (it then guards the readout). The text is chosen far from a wrapping limit so that a sub-pixel difference of font metrics does not change the line count.

### D5. Joining by a guest link

Scenarios that need a guest link or a name ("joins by its link", "follows the facilitator's page", "follows the presentation") use a signed-in server of their own per worker, as `e2e/phone-follow.spec.ts` does (`startFake`, `startSignedIn`, Ada signed in through the fake provider, Bob by `linkAddress` and `joinAs`). The other scenarios may use the same pair for simplicity; one `beforeAll` for the file.

### D6. TDD for a smoke of existing behavior

The scenarios describe behavior that already holds in Chromium. Per scenario: write the test, run it on the three projects (`npx playwright test e2e/cross-browser.spec.ts --project=firefox --project=webkit -g "<Scenario>"`). If it fails in Firefox or WebKit for a real difference, that failure is the Red: commit the test alone with its `Red:` line, then fix the page in its own `fix` commit with its `Green:` line, or, when the fix is out of reach, record the difference in `docs/open-questions.md` (owner's review) and mark the test `test.fail(browserName === '<browser>', '<entry of docs/open-questions.md>')` for that browser only: the test still runs with its assertions unchanged, Playwright reports it as an expected failure, and it turns red the day the difference disappears (never `skip`, `fixme`, a deleted or a weakened assertion). If it passes at once, it is a guard of behavior that already holds: commit it with `Red: n/a (behavior already holds on Chromium; the scenario guards it on Firefox and WebKit)` and the run result in the body, as the protocol allows for regression tests. Each test is first seen failing once by breaking its own expectation locally (not committed) to prove it is not vacuous, noted in the commit body. The tags of D2 follow the same rule (`Red: n/a`, existing tests now run in WebKit), except where WebKit fails, which is a real Red.

The first apply commit is the `test` commit that adds the projects to `playwright.config.ts` (a test configuration file, not implementation) together with the first scenario.

### D7. Scripts and GitHub Actions

`package.json`: `"test:smoke": "playwright test --project=firefox --project=webkit --project=webkit-touch"`. A new workflow `.github/workflows/cross-browser.yml`, `workflow_dispatch` only, on `macos-latest` (closest to Safari, the repository is public so the minutes are free): checkout, Node, Rust toolchain 1.98.0 with the WASM target, `npm ci`, `npx playwright install --with-deps chromium firefox webkit` (Chromium for D4), `npm run test:smoke`, upload the report on failure. It is not triggered by pull requests or pushes. `README.md` (Releasing): run the workflow "Cross-browser smoke" on the commit to tag before pushing the `v<version>` tag; plus a section "Cross-browser smoke" (install the browsers, `npm run test:smoke`, browsers covered: Firefox and WebKit desktop, WebKit iPhone and iPad for the tap-only tests).

### D8. Ports

Playwright runs of this change use the ports the coordinator gives the run (`TTUFX_PORT`, `TTUFX_SERVER_PORT`, `TTUFX_SERVED_PORT`), so that a dev server on 5173 that belongs to another checkout is never reused.

### D9. Layering and decision record

No new module of `src/`, no new crate: `src/layering.test.ts` and `crates/board-core/tests/layering.rs` are unchanged unless a fix needs a module (then stated in the decision record). During apply, `docs/decisions/0126-cross-browser-smoke.md` (next free number when apply starts) with D1 to D8, the differences found and their outcome, and its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [The fit differs in a browser by font metrics] → a tolerance (10%, same line count) and a text far from wrapping limits; a residual difference goes to `docs/open-questions.md`.
- [The synthetic paste event behaves differently (`DataTransfer` constructor, `clipboardData`)] → the helper is checked in both browsers; a helper difference is fixed in the helper, a page difference in the page.
- [WebKit on Linux CI is not Safari] → the CI workflow runs on macOS; the local run on the Mac stays the reference.
- [Flaky timing in WebKit or Firefox (WebSocket, fonts loading)] → assertions poll (`expect.poll`, `toHaveCount` with a timeout), never fixed sleeps.
- [The smoke rots since it does not run on pull requests] → the release step of the README runs it, and `npm run test:smoke` is cheap to run locally.
- [A local `firefox` is missing] → task 1.1 installs it; `README.md` says so.

## Migration Plan

None: tests, configuration and docs only, plus page fixes for differences found. Rollback: drop the three projects and the workflow.

## Choices made with no one to ask

- The scenarios run with every participant in the same browser (D3), not Chromium owner and Firefox guest: simpler and covers both sides.
- The GitHub workflow is manual and runs on macOS (D7).
- "With the owner's review" is satisfied by writing the entry in `docs/open-questions.md` in the change's pull request, which the owner reviews.

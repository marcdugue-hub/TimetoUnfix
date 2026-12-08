# Design

## Context

See proposal.md (Why). Today `playwright.config.ts` has two projects, `chromium` (every spec but `fluidity.spec.ts`) and `chromium-fluidity`; `e2e.yml` installs and runs Chromium only. The online helpers are browser-agnostic: `e2e/helpers/participants.ts` (`joinBoard`, the address roles of the e2e server), `e2e/helpers/auth.ts` (fake provider, signed-in server per worker), `e2e/helpers/links.ts` (guest links, `joinAs`), `e2e/helpers/link.ts` (`linkOf`: the test cuts and restores the WebSocket of a page, as `e2e/online-client.spec.ts` does), `e2e/helpers/clipboard.ts` (`pasteText`, a synthetic paste event), `e2e/helpers/presentation-mode.ts`, the facilitation helpers of `e2e/facilitation.spec.ts`. `e2e/helpers/touch.ts` (from `mobile-touch`, design D11) gives `PHONE` (iPhone 13) and `TABLET` (iPad gen 7) descriptors without `defaultBrowserType`; `tap` and `doubleTap` use `page.touchscreen`, `swipe`, `pinch` and `secondFinger` use the Chromium DevTools protocol and so cannot run in WebKit.

Browsers on the owner's Mac (checked 2026-12-08, Playwright 1.64.0): `~/Library/Caches/ms-playwright/` held `webkit-2370` (the build Playwright 1.64 wants) but no Firefox; the review installed `firefox-1555` (Firefox 157.0) with `npx playwright install firefox webkit`. A fresh machine needs the same command before the first run.

Probe of the review (2026-12-08, a throwaway script against `npx vite --port 5191` and a local `board-server` started by `e2e/live-sync/start-server.sh`; not committed):
- Chromium 156, Firefox 157 and WebKit 27.2 all load `/?e2e=1`, instantiate the WASM core (`window.__e2e.ready`), and two contexts of each join a board over `ws://` and receive the server's `welcome`; no page error.
- `window.__e2e.fit('postIt', text, 200, 200[, 'inter'])` gives the same sizes in the three browsers for a short, a ten-word and a twenty-word text, in the default font and in Inter (for example 19 and 18 for the twenty-word text).
- In WebKit with the `iPhone 13` and `iPad (gen 7)` descriptors (without `defaultBrowserType`), the page loads, `page.touchscreen.tap` works and `matchMedia('(pointer: coarse)')` is true (the page's device class, `src/app/touch/useDeviceClass.ts`, reads it); `navigator.maxTouchPoints` stays 0 under Playwright's WebKit emulation, so no test or page code may rely on it.

The `HostAdapter` is not involved: the smoke drives the web page in a browser, the online page has no desktop-specific part, and the Electron shell stays on its own Chromium.

## Goals / Non-Goals

**Goals:**
- About ten scenarios on the guest's main path, run in Firefox and WebKit, locally on the Mac and on demand on GitHub Actions.
- The tap-only tests of `mobile-touch` run in WebKit with the iPhone and iPad profiles.
- Each difference found is fixed here, test first; only a browser bug the app cannot work around is recorded in `docs/open-questions.md` with a per-browser expectation (D6).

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

The three projects exist only when the environment variable `TTUFX_CROSS_BROWSER=1` is set (`...(process.env.TTUFX_CROSS_BROWSER === '1' ? [firefox, webkit, webkitTouch] : [])` in `projects`). Without it, `npm run test:e2e` (`playwright test`, every project), a bare `npx playwright test`, the Chromium shards of `e2e.yml` and `gate.sh` (both pass `--project=chromium` anyway) see exactly the two projects of today, and `--project=firefox` fails loudly with "project not found" instead of running silently. Alternative rejected: leave the projects always defined and change `test:e2e` to `--project=chromium --project=chromium-fluidity`; a bare `npx playwright test` or any other caller would then run Firefox and WebKit by surprise.

The `chromium` project keeps matching every spec, so `e2e/cross-browser.spec.ts` also runs there, with the full suite and in the CI shards (it is the reference and costs about ten tests). Alternative rejected: tagging existing tests of many spec files with `@smoke` and running them in Firefox and WebKit; the existing tests seed through the e2e hook and assert internal readouts in many ways, and a dedicated file keeps the smoke small, readable and tied to one requirement.

### D2. Tags for the tap-only tests

The tap-only tests of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts` get the Playwright tag `@tap-only` through the details argument (`test(title, { tag: '@tap-only' }, fn)`), which keeps their titles `<Requirement> › <Scenario>` unchanged (never `@tap-only` in the title string). The apply proves it: the output of `npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts --project=chromium --list` is the same before and after the tags. A test is tap-only when it and its helpers call none of `swipe`, `pinch`, `secondFinger`, `endTouches` and no mouse gesture on a touch page. Candidates, to be confirmed by reading each test at apply: in `touch.spec.ts`, the three tests of "The page knows whether it runs on a phone, a tablet or a desktop", "A tap on the background clears the selection", "A tap on a phone selects nothing", "A double tap on a phone opens no text", "A phone stays view only after a reconnection", "A tap on a shape selects it on a tablet", "A double tap opens the text of a Post-it", "Undo takes back a text typed on a tablet", "The Post-it button creates a Post-it at the next tap", "Undo removes the created Post-it and Redo brings it back", "Edit text opens the text of the selected shape", "Edit text is disabled with no selection", "Undo and Redo are disabled with nothing to take back", and the three tests of "The touch input is named in both languages"; in `phone-follow.spec.ts`, its four tests. A test that turns out to need a swipe is left untagged and listed in the decision record.

### D3. The participants of a scenario share the browser

Every page of a scenario is a context of the project's browser (Ada and Bob both in Firefox, or both in WebKit). It tests both sides (an owner on Safari is as likely as a guest) with the existing helpers and no second browser launch. Exception: the fit scenario (D4).

### D4. Fit and wrapping compared with Chromium

The default font of a Post-it is the system stack (`SYSTEM_STACK` of `src/app/text/fonts.ts`), not a bundled face; the four bundled faces are `@fontsource` woff2 files (`src/app/text/fonts.css`, `font-display: block`), which Firefox and WebKit read too. So the scenario runs twice in one test, once in the default font and once in Inter (`font: 'inter'`): Inter is the same file in every browser and on every machine, so its comparison is deterministic; the default font checks what guests actually see (on the Mac all three engines resolve the stack to the same system face, the probe gave identical sizes).

The test seeds the same Post-it (default size 200 x 200, a fixed text of about twenty words) through the e2e hook in a local page (`/?e2e=1`, no server: the fit is the same code online and offline) of the project's browser and in a local page of a Chromium browser that the test launches itself (`chromium.launch()` from `@playwright/test`; Chromium is installed on every machine that runs the suite). Before reading, both pages await `document.fonts.ready` and the gateway's font loading (the page already awaits `loadFonts` before its first draw), then poll the readout until two reads agree; no fixed sleep. It reads in both: the fitted font size of the rendered text, the number of rendered lines (line boxes of the rendered text element by `Range.getClientRects`, merged by their top), and the box of every line against the Post-it.

Tolerance: the fitted font size within 10% of Chromium's; the same number of lines when the two sizes are equal, at most one line apart when they differ (the fit takes the largest whole size that fits the height, so the text sits at a wrapping limit by construction, and one size step can move one word); no line box outside the Post-it, no word broken across two lines. Today's numbers are equal (probe), so the test passes with the strict branch; the tolerance only keeps a one-pixel metric change of a future browser from failing a release. On the `chromium` project it compares Chromium with itself (it then guards the readout).

### D5. Joining by a guest link

Scenarios that need a guest link or a name ("joins by its link", "follows the facilitator's page", "follows the presentation") use a signed-in server of their own per worker, as `e2e/phone-follow.spec.ts` does (`startFake`, `startSignedIn`, Ada signed in through the fake provider, Bob by `linkAddress` and `joinAs`). The other scenarios may use the same pair for simplicity; one `beforeAll` for the file.

### D6. TDD for a smoke of existing behavior, and what to do with a difference

The scenarios describe behavior that already holds in Chromium. Per scenario: write the test, run it on the three projects (`TTUFX_CROSS_BROWSER=1 npx playwright test e2e/cross-browser.spec.ts --project=chromium --project=firefox --project=webkit -g "<Scenario>"`).

- **It passes at once** in every browser: it is a guard of behavior that already holds. Before committing, break its own expectation locally (for example the expected text or position), run it, see it fail on that assertion, restore it; this run is not committed. Commit the test alone with `Red: n/a (behavior already holds on Chromium; the scenario guards it on Firefox and WebKit)` and, in the body, the broken expectation, the failing assertion seen and the passing run.
- **It fails in Firefox or WebKit for a real difference**: that failure is the Red, provided it fails on an assertion (not a timeout of a helper that does not work in that browser, not a syntax or launch error; a helper that does not work in a browser is fixed in the helper first, in a `test` commit). Commit the test alone with its `Red:` line. The default is to FIX the difference in this change: the minimum page fix in its own `fix` commit with its `Green:` line, the test unchanged and now passing in every browser.
- **Only if the difference truly cannot be fixed in the app** (a browser bug or a missing browser feature, with the reason stated): record it in `docs/open-questions.md` for the owner's review (browser and version, scenario, what differs, why the app cannot fix it, a link to the browser's bug when one exists), and make the test assert the current, documented behavior of that browser through an explicit per-browser expectation, for example `const expected = browserName === 'webkit' ? <documented WebKit value> : <value of the other browsers>`, with a comment that cites the open question by its title. The test keeps running and asserting in every browser and turns red if that browser's behavior changes. `test.fail`, `test.skip`, `test.fixme`, a deleted or a weakened assertion are forbidden (the review gate refuses them).

The tags of D2 follow the same rule: existing tests that pass in WebKit are guards (`Red: n/a`, each seen failing once with a broken expectation), a WebKit failure on an assertion is a real Red followed by a fix.

The first apply commit is the `test` commit that adds the projects to `playwright.config.ts` (a test configuration file, not implementation) together with the first scenario.

### D7. Scripts and GitHub Actions

`package.json`: `"test:smoke": "node scripts/test-smoke.ts"`. The script (pure `smokeRun`, tested by Vitest in `scripts/test-smoke.test.ts`) sets `TTUFX_CROSS_BROWSER=1` in the environment of `npx playwright test --project=firefox --project=webkit --project=webkit-touch` plus the arguments it is given, through `npx.cmd` and a shell on Windows. Decided at apply (coordinator): a POSIX `VAR=1 cmd` prefix does not run on Windows, and the repository already runs its `.ts` scripts with Node. A new workflow `.github/workflows/cross-browser.yml`, `workflow_dispatch` only, on `macos-latest` (closest to Safari, the repository is public so the minutes are free): checkout, Node, Rust toolchain 1.98.0 with the WASM target, `npm ci`, `npx playwright install --with-deps chromium firefox webkit` (Chromium for D4), `npm run test:smoke`, upload the report on failure. It is not triggered by pull requests or pushes. `README.md` (Releasing): run the workflow "Cross-browser smoke" on the commit to tag before pushing the `v<version>` tag; plus a section "Cross-browser smoke" (install the browsers, `npm run test:smoke`, browsers covered: Firefox and WebKit desktop, WebKit iPhone and iPad for the tap-only tests).

### D10. Test helpers that differ by browser (found at apply)

- Playwright's WebKit drops a `Secure` cookie of `http://localhost` (Chromium and Firefox keep it), and the server sets its session cookies `Secure`: an owner signed in on a loopback test server was never welcomed. `keepLoopbackCookies(context, origin)` of `e2e/helpers/auth.ts`, used for WebKit contexts only, routes the sign-in routes (`/auth/**`) through the test: it fetches each answer, writes its cookies into the context without `Secure` (or clears them), and turns a redirect into a page that follows it (WebKit cannot be handed a redirect). Not a difference of the app: a real server is served over TLS.
- Firefox gives a constructed `ClipboardEvent` an empty `clipboardData` whatever its init says: `pasteText` defines `clipboardData` on the event.
- D2's rule "no mouse gesture on a touch page" is read as "no API WebKit lacks": Playwright's mouse works in WebKit, so the candidates that pair a mouse with a phone stay tagged.

### D8. Ports

Playwright runs of this change use the ports the coordinator gives the run (`TTUFX_PORT`, `TTUFX_SERVER_PORT`, `TTUFX_SERVED_PORT`), so that a dev server on 5173 that belongs to another checkout is never reused.

### D9. Layering and decision record

No new module of `src/`, no new crate: `src/layering.test.ts` and `crates/board-core/tests/layering.rs` are unchanged unless a fix needs a module (then stated in the decision record). During apply, `docs/decisions/0126-cross-browser-smoke.md` (next free number when apply starts) with D1 to D8, the differences found and their outcome, and its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [The fit differs in a browser by font metrics] → the comparison also runs in the bundled Inter, and the tolerance of D4 (10%, one line when the sizes differ); a difference beyond it is fixed, or, if it is a browser bug, documented as D6 says.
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
- "With the owner's review" is satisfied by writing the entry in `docs/open-questions.md` in the change's pull request, which the owner reviews; per the coordinator's ruling an entry is only for a difference the app cannot fix (D6), every other difference is fixed here.
- The three projects are gated by `TTUFX_CROSS_BROWSER=1` (D1), so no Chromium run can pick them up.
- The fit is compared in the default font and in the bundled Inter, with a tolerance of one line when the fitted sizes differ by a step (D4).
- `npm run test:smoke` goes through `node scripts/test-smoke.ts` so that it runs on Windows too (D7, coordinator's note at apply).
- The WebKit cookie and Firefox paste differences of the helpers are fixed in the helpers, in `test` commits (D10).

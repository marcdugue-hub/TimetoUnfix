# 0126 - A cross-browser smoke: Firefox and Safari on the guest's main path

**Status**: Proposed (owner's decisions of issue #244, 2026-12-02; change `cross-browser-smoke`). Follows 0101 (two products on one engine, the web page used in a browser) and 0125 (phones and tablets).

## Context

Guests of a live workshop open the online board in whatever browser they have, often Firefox or Safari, while the whole Playwright suite runs on Chromium. The owner wants a frugal guarantee, not a browser matrix: about ten tests of the guest's main path, run in Firefox and WebKit locally on the Mac and once on GitHub Actions before a production release. `mobile-touch` left the WebKit runs of its tap-only tests to this change.

## Decision

- **D1. One spec file, three projects.** `e2e/cross-browser.spec.ts` holds the ten scenarios of the requirement "The online board works the same in Firefox and Safari" (spec `online-client`). `playwright.config.ts` adds `firefox` and `webkit` (that file, `Desktop Firefox` and `Desktop Safari`) and `webkit-touch` (the `@tap-only` tests of `e2e/touch.spec.ts` and `e2e/phone-follow.spec.ts`, `Desktop Safari`, the contexts set their own iPhone or iPad device), only under `TTUFX_CROSS_BROWSER=1`: `npm run test:e2e`, the CI shards and `gate.sh` see only `chromium` and `chromium-fluidity`. The `chromium` project also runs the smoke file, as the reference.
- **D2. Tags, titles unchanged.** `test(title, { tag: '@tap-only' }, fn)`; the chromium `--list` of both files gives the same titles before and after. Tagged: the 18 candidates of `touch.spec.ts` and the 4 tests of `phone-follow.spec.ts`. Left untagged: every test that calls `swipe`, `pinch`, `secondFinger` or `endTouches` (DevTools protocol, Chromium only), and the mouse-and-pen tests of a tablet page. Two tagged tests pair a mouse with a phone ("A phone stays view only after a reconnection", "A phone follows the presentation"): Playwright's mouse works in WebKit, so they stay tagged and pass.
- **D3. Every participant of a scenario in the same browser** (Ada and Bob both in Firefox, or both in WebKit).
- **D4. The fit compared with Chromium by numbers.** The same Post-it (200 by 200, twenty words) is seeded in a local page of the project's browser and of a Chromium the test launches, in the default font then in Inter; fonts awaited, two equal reads; the fitted size within 10 %, the same number of lines at equal sizes (one apart otherwise), every line box inside the Post-it, no word broken. On the owner's Mac (Firefox 157, WebKit 27.2, Chromium 156) the sizes and line counts are equal.
- **D5. Joining by a guest link**: a signed-in server and the fake provider per worker, Ada signed in, Bob by `linkAddress` and `joinAs`.
- **D6. TDD and differences.** A scenario that passes at once is a guard (`Red: n/a`), seen failing once with its expectation broken. A real difference is fixed in the page, test first; only a browser bug the app cannot work around would go to `docs/open-questions.md` with a per-browser expectation. `test.fail`, `skip` and `fixme` are forbidden.
- **D7. Scripts and workflow.** `npm run test:smoke` is `node scripts/test-smoke.ts`: Node sets `TTUFX_CROSS_BROWSER=1` and runs `npx playwright test --project=firefox --project=webkit --project=webkit-touch` (with the arguments given), so the script also works on Windows, where a `VAR=1 cmd` prefix does not. `.github/workflows/cross-browser.yml` runs it by hand only (`workflow_dispatch`, `macos-latest`, Chromium, Firefox and WebKit installed); README, Releasing: run it on the commit to tag.
- **D8. Ports**: the runs use `TTUFX_PORT`, `TTUFX_SERVER_PORT`, `TTUFX_SERVED_PORT`.

## Differences found

- **The touch toolbar of a tablet did nothing in Safari** (WebKit, iPad profile): its buttons canceled `pointerdown` to keep the focus of an open text, and WebKit then drops the click of the tap. Fixed in the page: they cancel `mousedown`, as every other toolbar does (`src/app/touch/TouchToolbar.tsx`); found by four tap-only tests ("The Post-it button creates a Post-it at the next tap", "Undo removes the created Post-it and Redo brings it back", "Edit text opens the text of the selected shape", "Undo takes back a text typed on a tablet").
- **Two differences of the test helpers, not of the page**, fixed in the helpers: Playwright's WebKit drops a `Secure` cookie of `http://localhost`, so an owner signed in on a loopback test server was never welcomed; `keepLoopbackCookies` (`e2e/helpers/auth.ts`) writes the cookies of the sign-in routes into WebKit contexts without `Secure` (a real server is served over TLS). Firefox gives a constructed `ClipboardEvent` an empty `clipboardData`; `pasteText` now defines it on the event.
- Every scenario of `e2e/cross-browser.spec.ts` and every tap-only test passes in Firefox and WebKit; no entry in `docs/open-questions.md`.

## Consequences

- The smoke does not run on pull requests: it can rot between releases; the release step and a cheap local run are the safeguard.
- No new module of `src/`, no new crate; the layering tests are unchanged. No change to the server, the file format, the desktop shell or the `HostAdapter`.

# Tasks

Ports: every Playwright command below runs with the ports the coordinator gives the run, written `P=` here (`TTUFX_PORT=… TTUFX_SERVER_PORT=… TTUFX_SERVED_PORT=…`, design D8). `SMOKE` stands for `--project=firefox --project=webkit`; every command that names `SMOKE` or `--project=webkit-touch` runs with `TTUFX_CROSS_BROWSER=1` (design D1), written `X=` here. Requirement R = "The online board works the same in Firefox and Safari". Red and Green follow design D6: a real failure in Firefox or WebKit is the Red and gets a fix by default; only a difference the app truly cannot fix (a browser bug) gets an entry in `docs/open-questions.md` and an explicit per-browser expectation whose comment cites it. `test.fail`, `test.skip` and `test.fixme` are forbidden; a scenario that passes at once is committed as a guard with `Red: n/a (behavior already holds on Chromium; the scenario guards it on Firefox and WebKit)`, after being seen failing once with its expectation broken locally.

## 1. Browsers on the Mac

- [x] 1.1 Make sure Playwright's Firefox and WebKit are installed (the review installed `firefox-1555` on 2026-12-08; WebKit `webkit-2370` was present): `npx playwright install firefox webkit`, then check that `npx playwright install --dry-run` points to folders that exist in `~/Library/Caches/ms-playwright/` for chromium, firefox and webkit (`ls` them). No commit.

## 2. Projects and joining by a link

- [x] 2.1 Write the failing test R › A guest joins by its link in every browser in a new `e2e/cross-browser.spec.ts` (signed-in server per worker, design D5), and add the projects `firefox`, `webkit` and `webkit-touch` to `playwright.config.ts` (design D1) in the same `test` commit (the first commit of apply), the three projects defined only under `TTUFX_CROSS_BROWSER=1`. Verify: `npx playwright test --list | grep -cE '\[(firefox|webkit|webkit-touch)\]'` prints 0 and `X= npx playwright test e2e/cross-browser.spec.ts SMOKE --list` lists the test in both browsers. Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest joins by its link in every browser"`; expected: an assertion fails in a browser with a real difference, or a guard (D6).
- [x] 2.2 Implement it: fix the difference found in 2.1 in the page (its own `fix` commit with its `Green:` line), or, only for a browser bug, record it with a per-browser expectation (design D6, task 9.1). Same command passes.

## 3. Create, move, undo

- [x] 3.1 Write the failing test R › A guest creates a Post-it in every browser. Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest creates a Post-it in every browser"`; expected: a real difference (the Post-it missing or at another place on Ada's page) or a guard.
- [x] 3.2 Implement it (fix by default; record only a browser bug, design D6). Same command passes.
- [x] 3.3 Write the failing test R › A guest moves a Post-it in every browser. Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest moves a Post-it in every browser"`; expected: a real difference (position on Ada's page) or a guard.
- [x] 3.4 Implement it (fix by default; record only a browser bug, design D6). Same command passes.
- [x] 3.5 Write the failing test R › Undo and Redo of a guest work in every browser (Undo and Redo shortcuts, positions on both pages). Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "Undo and Redo of a guest work in every browser"`; expected: a real difference (the shortcut ignored, the position unchanged) or a guard.
- [x] 3.6 Implement it (fix by default; record only a browser bug, design D6). Same command passes.

## 4. Text

- [x] 4.1 Write the failing test R › A guest edits the text of a Post-it in every browser. Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest edits the text of a Post-it in every browser"`; expected: a real difference (editor not focused, text not received by Ada) or a guard.
- [x] 4.2 Implement it (fix by default; record only a browser bug, design D6). Same command passes.
- [x] 4.3 Write the failing test R › The text of a Post-it fits and wraps as in Chromium (local pages seeded through the hook, a second browser launched with `chromium.launch()`, default font then Inter, fonts awaited, font size within 10%, lines equal at equal sizes or one apart, every line inside the Post-it, design D4). Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "The text of a Post-it fits and wraps as in Chromium"`; expected: a different line count or font size out of tolerance in a browser, or a guard.
- [x] 4.4 Implement it (fix the fit by default; record only a browser bug, design D6). Same command passes.
- [x] 4.5 Write the failing test R › A guest pastes a text in every browser (`pasteText` of `e2e/helpers/clipboard.ts`, pointer over the board). Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest pastes a text in every browser"`; expected: no free Text created in a browser, or a guard. A difference of the helper itself is fixed in the helper, in a `test` commit.
- [x] 4.6 Implement it (fix by default; record only a browser bug, design D6). Same command passes.

## 5. Facilitation

- [x] 5.1 Write the failing test R › A guest follows the facilitator's page change in every browser (Lead button, page list). Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest follows the facilitator's page change in every browser"`; expected: Bob stays on "Today" or no follow status in a browser, or a guard.
- [x] 5.2 Implement it (fix by default; record only a browser bug, design D6). Same command passes.
- [x] 5.3 Write the failing test R › A guest follows the presentation in every browser. Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "A guest follows the presentation in every browser"`; expected: no presentation or a wrong slide on Bob's page in a browser, or a guard.
- [x] 5.4 Implement it (fix by default; record only a browser bug, design D6). Same command passes.

## 6. Reconnection

- [x] 6.1 Write the failing test R › The reconnection banner shows and goes in every browser (`linkOf` cut and restore, as `e2e/online-client.spec.ts` does). Run `X= P= npx playwright test e2e/cross-browser.spec.ts SMOKE --project=chromium -g "The reconnection banner shows and goes in every browser"`; expected: no banner within one second, or the banner stays, in a browser, or a guard.
- [x] 6.2 Implement it (fix by default; record only a browser bug, design D6). Same command passes.

## 7. Tap-only touch tests in WebKit (iPhone and iPad)

- [x] 7.1 Write the failing tests: tag `@tap-only` (details argument, titles unchanged) the tap-only tests of `e2e/touch.spec.ts` (requirements "The page knows whether it runs on a phone, a tablet or a desktop", "One finger on the background pans the board" for its tap test only, "A phone is view only", "A finger edits on a tablet", "A tablet has a minimal touch toolbar", "The touch input is named in both languages": the candidates of design D2, each confirmed by reading it). Run `X= P= npx playwright test e2e/touch.spec.ts --project=webkit-touch`; expected: a real WebKit difference in a test (the Red), or all pass (a guard, `Red: n/a`, D6).
- [x] 7.2 Implement it: fix each WebKit difference of 7.1 in the page, or, only for a browser bug, record it with a per-browser expectation (design D6, task 9.1). Same command passes.
- [ ] 7.3 Write the failing tests: tag `@tap-only` the four tests of "A participant follows an online board from a phone" in `e2e/phone-follow.spec.ts`. Run `X= P= npx playwright test e2e/phone-follow.spec.ts --project=webkit-touch`; expected: a real WebKit difference (page wider than the phone, slide outside the screen, follow missing) or a guard.
- [ ] 7.4 Implement it (fix by default; record only a browser bug, design D6). Same command passes.
- [ ] 7.5 Check that the tags change nothing on Chromium: the output of `npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts --project=chromium --list`, saved before 7.1, is identical after 7.3 (titles `<Requirement> › <Scenario>` unchanged), and `P= npx playwright test e2e/touch.spec.ts e2e/phone-follow.spec.ts --project=chromium` passes.

## 8. Scripts, workflow and README

- [ ] 8.1 `package.json`: script `test:smoke` (design D7, with `TTUFX_CROSS_BROWSER=1`). Verify: `P= npm run test:smoke` runs the three projects and passes, with no skipped and no expected-failure test in its summary.
- [ ] 8.2 `.github/workflows/cross-browser.yml`, `workflow_dispatch` only, on `macos-latest` (design D7). Verify: the file parses as YAML (`ruby -ryaml -e 'YAML.load_file(ARGV[0])' .github/workflows/cross-browser.yml`) and `grep -E 'pull_request|push:' .github/workflows/cross-browser.yml` finds nothing.
- [ ] 8.3 `README.md`: section "Cross-browser smoke" (install the browsers with `npx playwright install firefox webkit`, `npm run test:smoke`, browsers covered: Firefox and WebKit desktop, WebKit iPhone and iPad for the tap-only tests, not on pull requests) and the step "run the Cross-browser smoke workflow on the commit to tag" in Releasing. Verify by reading; `npx vitest run scripts/old-name.test.ts` passes.
- [ ] 8.4 `AGENTS.md`, Commands: one line for `npm run test:smoke` (projects only under `TTUFX_CROSS_BROWSER=1`) and the first-run `npx playwright install firefox webkit`. Verify by reading.

## 9. Differences, decision record and gate

- [ ] 9.1 `docs/open-questions.md`: one entry per difference the app truly cannot fix (a browser bug: browser and version, scenario, what differs, why the app cannot fix it, the browser's bug when one exists, the test and its per-browser expectation), for the owner's review in the pull request; or no entry when every difference was fixed (the default). Verify: `grep -nE 'test\.(fail|skip|fixme)|\.fixme\(|\.skip\(' e2e/cross-browser.spec.ts e2e/touch.spec.ts e2e/phone-follow.spec.ts` finds nothing, and each per-browser expectation's comment names an entry that exists.
- [ ] 9.2 Decision record `docs/decisions/0126-cross-browser-smoke.md` (next free number at apply) with design D1 to D8, the differences found and their outcome, the tests left untagged in D2 and why, and its row in `docs/decisions/README.md`. Verify by reading.
- [ ] 9.3 Gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `P= npm run test:smoke`, and the full `P= npm run test:e2e` (Chromium, `e2e/cross-browser.spec.ts` included) all pass; `npx playwright test --list` (no environment variable) still lists only the `chromium` and `chromium-fluidity` projects, so `npm run test:e2e`, the CI shards and `gate.sh` stay Chromium-only.

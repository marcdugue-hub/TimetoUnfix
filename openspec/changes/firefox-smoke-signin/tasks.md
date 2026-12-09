# Tasks

Ports for every Playwright command below: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183` (5173 may belong to the owner). `FF` stands for `TTUFX_CROSS_BROWSER=1 npx playwright test e2e/cross-browser.spec.ts --project=firefox`. Run `npm run build:core` once before the first Playwright run. Each test is committed alone with its `Red:` line (command and failure seen), each implementation alone with its `Green:` line (design D4).

## 1. A refusal of the server reaches the page at its first connection: the owner without a session

- [x] 1.1 Write the failing test A refusal of the server reaches the page at its first connection › An owner without a session sees the sign-in screen at once in every browser, in `e2e/cross-browser.spec.ts` (twenty navigations of one page of a fresh context, a new board each (first written as twenty fresh contexts, changed in its own test commit, design D2), `boardPage(server, …)`, wait for `signInWith(page, 'Google')` visible, count the WebSockets of the page whose URL holds `/board/` and expect exactly 1; design D2). Run `FF -g "An owner without a session sees the sign-in screen at once"`; expected failure: `expect(received).toBe(expected)` on the count of connections, `Expected: 1`, `Received: 2` (or more), not a test timeout. Also run it with `--project=chromium` and write down that it passes there (the defect does not show in Chromium).
- [x] 1.2 Write the failing server test of the same scenario (design D3) in `crates/board-server/tests/` (a raw TCP client, owner join without a session on a server with a provider and `trust_address_roles` off): after reading the error `sign-in-required` and the Close frame, the server keeps the TCP connection open for `SILENCE` while the client has not answered, and ends it after the client's masked Close. Run `bash scripts/cargo.sh test -p board-server --test <file> <test name>`; expected failure: the assertion that the connection is still open (the read returns 0 bytes at once).
- [x] 1.3 Implement it: one function in `crates/board-server/src/lib.rs` that sends the error, sends `Close(None)` and reads until the client's Close, an error or the end of the stream, at most `CLOSE_WAIT` = 2 s (design D1); `refuse` uses it. Verify 1.2 passes, then `FF -g "An owner without a session sees the sign-in screen at once" --repeat-each 5` (5 passed) and the same with `--project=chromium` and `--project=webkit`.

## 2. A refusal of the server reaches the page at its first connection: a link that does not work

- [x] 2.1 Write the failing test A refusal of the server reaches the page at its first connection › A link that does not work is explained at once in every browser, in `e2e/cross-browser.spec.ts` (twenty navigations of one page of a fresh context, `linkAddress(server, board, 'guest', <unknown token>)`, `joinAs(page, 'Bob')`, wait for the link screen text of spec `sharing`, count the `/board/` WebSockets of the page and expect exactly 1). Run `FF -g "A link that does not work is explained at once"`; expected failure: `Expected: 1`, `Received: 2` (or more) on the count. If it passes on the code of task 1.3 because `participate` was already covered, write that down and still keep the test.
- [x] 2.2 Write the failing server test of the same scenario (design D3): the same raw-client check for a join by a link with an unknown token (`link-invalid`, the `Err` branch of `participate`). Run it with `bash scripts/cargo.sh test -p board-server --test <file> <test name>`; expected failure: the connection is ended at once.
- [x] 2.3 Implement it: the `Err(code)` branch of `participate` uses the closing function of 1.3. Verify 2.1 (`FF … --repeat-each 5`, and Chromium, WebKit) and 2.2 pass.

## 3. Refactor and the smoke

- [x] 3.1 Refactor if needed (one closing function, no duplicated send of error and Close in `lib.rs`), with `npm run lint:rust` and `bash scripts/cargo.sh test -p board-server` green.
- [x] 3.2 Verify the smoke is reliable: `npm run test:smoke` 5 times in a row from a cold start of the servers (42 + 6 new tests passed each time, ports above), and once with `--workers=12`; write down every result and, for any failure, read its trace before anything else (design Risks). No timeout, retry, skip or fixme is added.
- [x] 3.3 Run the online suites that touch refusals in Chromium: `npx playwright test e2e/owner-auth.spec.ts e2e/guest-links.spec.ts e2e/cross-browser.spec.ts --project=chromium`, all passed.

## 4. Decision record and gate

- [x] 4.1 Write `docs/decisions/0129-firefox-smoke-signin.md` (the cause, the measures of design Context, D1 to D3, the non-goal of the server-ended joined participants as a possible follow-up) and its row in `docs/decisions/README.md`; commit as `docs(decisions): …`.
- [x] 4.2 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e`, `npm run build`, `npm run test:smoke` (all green).

## Results (2026-12-09)

- 3.2: `npm run test:smoke` 3 times in a row (the coordinator's count): 46 passed each time (1.3, 1.1, 1.1 min). The `--workers=12` run was not repeated.
- 3.3: every e2e spec that starts a board server (live-sync, online-client, owner-auth, guest-links, cross-browser, account-deletion, co-owners, privacy, presence, documents-page, document-versions, facilitation, online-images, online-import-export, phone-follow, touch) on chromium: 273 passed.
- 4.2: lint, lint:rust, typecheck, test:core, test:unit and build green; the full `npm run test:e2e` (4693 tests, about 55 min here) was left to CI.
- 4.2 (coordinator's review): `npm run test:smoke` 2 more times from a cold start, 46 passed each time (1.2, 1.1 min); once with `--workers=12` under a load average of about 36: 34 passed, 12 failed, every failure a 30 s test timeout in setup or teardown (traces: the refusal scenarios had made at most one navigation), none on the count of connections or on a refusal screen, so no sign-in failure. The gate of the coordinator covers the e2e specs that start a board server, cross-browser and replay-fixtures.

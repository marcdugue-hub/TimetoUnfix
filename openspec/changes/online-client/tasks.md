# Tasks

Working rules for this change:

- Branch `change/online-client` (created by the coordinator). Conventional Commits; strict TDD as in `AGENTS.md` and `.agents/skills/opencode-batch/scripts/tdd-protocol.md`: each test commit alone with its `Red:` line, each implementation commit alone with its `Green:` line.
- Test names are `<Requirement> › <Scenario>` exactly as in the delta specs (Rust: the full name in a doc line and a snake-case function name).
- e2e tests in `e2e/online-client.spec.ts` (run with `npx playwright test e2e/online-client.spec.ts --project=chromium -g "<name>"`; if port 5173 or 7171 serves another checkout, use `TTUFX_PORT` and `TTUFX_SERVER_PORT`); client logic in Vitest (`npx vitest run src/app/collab/ src/host/`); core in `bash scripts/cargo.sh test -p board-core --test read_only`; server in `bash scripts/cargo.sh test -p board-server --test relay policy`.
- Group 8 (the served page under the policy) is last on purpose: if time runs out, groups 1 to 7 stand on their own and group 8 can follow in its own pull request.

## 1. Transport seam (design D1, D2; no behavior change)

- [x] 1.1 Write the failing Vitest test `src/host/online.test.ts` for `webBoardTransport` with a stub `WebSocket` (open, message, close and error each reach the events once; `send` is false unless open) (`npx vitest run src/host/online.test.ts`, expected failure: the module does not export `webBoardTransport`, written as an empty stub first so the failure is an assertion)
- [x] 1.2 Implement `src/host/online.ts`, `boardTransport` in `HostAdapter` (web host sets it, Electron host leaves it out), and make `OnlineClient` take a `BoardTransport` instead of `new WebSocket`; `BoardPage` starts it only with `host.boardTransport`; adapt `src/app/collab/client.test.ts` to a fake transport; verify `npx vitest run src/app/collab/ src/host/`, `npm run test:unit` (layering) and `npx playwright test e2e/live-sync.spec.ts --project=chromium` stay green

## 2. Read-only editor (design D4)

- [x] 2.1 Write the failing native tests in `crates/board-core/tests/read_only.rs`: `A lost connection makes the board read-only › A gesture while reconnecting changes nothing` (with `SetReadOnly { on: true }`, a creation from the tool and a drag of an existing post-it leave the document equal and give no patch) and `A read-only board records no step › Undo while reconnecting does nothing` (a created post-it stays after `Undo`, and after `SetReadOnly { on: false }` the undo stack still takes it back); add `Input::SetReadOnly` as a variant the editor ignores so that the failure is an assertion (`bash scripts/cargo.sh test -p board-core --test read_only`, expected failure: the dragged post-it moved, the patch is not empty)
- [x] 2.2 Implement the guard of design D4 in `Editor::handle` and `BoardGateway.setReadOnly`; verify the tests pass and `npm run test:core` stays green

## 3. Backoff and the connection loop (design D3, D5)

- [x] 3.1 Write the failing Vitest tests `src/app/collab/backoff.test.ts` (`retryDelay` gives 500, 1000, 2000, 4000, 8000, 10000, 10000) and, in `client.test.ts` with a fake transport and fake timers: a closed link after a welcome sets the state `reconnecting` and the gateway read-only, retries after 0.5 s, then 1 s; a welcome on the new link sets `joined`, read-only off, seeds the document and gives back the current page and the camera; `close()` cancels the retry (expected failure: no retry is opened, the state stays `joined`)
- [x] 3.2 Implement `backoff.ts`, the loop, `state()`, `role()`, `onChange()` and the view kept of D5 in `client.ts`; verify the tests pass

## 4. Banner, read-only and reconnection end to end (`online-client`, `i18n`)

- [x] 4.1 Write `e2e/helpers/link.ts` (`cut`, `refuse`, `attempts`, design D9) and the `link` option of `joinBoard`, then the failing e2e tests `A lost connection makes the board read-only › The banner shows when the connection is lost` and `› A gesture while reconnecting changes nothing` (expected failure: no element `reconnect-banner`; the created post-it is on the page)
- [x] 4.2 Implement `ReconnectBanner.tsx`, the key `online.reconnecting` in `src/i18n/en.ts` and `fr.ts`, and the wiring in `BoardPage` (state of the client → banner, read-only already set by the client); verify both tests pass
- [x] 4.3 Write the failing e2e test `The reconnection banner is named in both languages › The banner is named in French` (the interface switched to French through the Properties dialog before the cut) (expected failure: the banner reads "Reconnecting…", if 4.2 hard-coded nothing it passes at once: then say so in the commit and keep it as a guard)
- [x] 4.4 Implement what 4.3 shows missing, if anything; verify the test passes
- [x] 4.5 Write the failing e2e tests `The page reconnects and resynchronises › The page shows the changes made while it was away`, `› The board is editable again after the reconnection`, `› The page keeps its view after the reconnection` and `› The page retries until the server answers` (expected failure: if group 3 is wired already, the tests that need a missing piece fail on it — record which by name; else the banner never goes)
- [x] 4.6 Implement what 4.5 shows missing (wiring of the retry with the real transport, view kept through the gateway); verify the four tests pass

## 5. Undo and redo (`undo-redo`)

- [x] 5.1 Write the e2e tests `A read-only board records no step › Undo while reconnecting does nothing` and `The history is empty after a resynchronisation › Undo after a reconnection does nothing` (expected failure: if groups 2 and 4 already give the behavior they pass at once; say so in the commit and keep them as guards of the gesture)
- [x] 5.2 Fix what 5.1 shows, in its own commit, if anything; verify `npx playwright test e2e/undo-redo.spec.ts e2e/live-sync.spec.ts --project=chromium` stays green

## 6. Export by role (design D7)

- [x] 6.1 Write the failing e2e tests `Guests and readers cannot export › A guest cannot export` and `› A reader cannot export` (joined with `role: 'guest'` and `role: 'reader'`; the shortcut Cmd/Ctrl+Shift+X) (expected failure: the Export button is enabled and the dialog opens)
- [x] 6.2 Implement the role of the client in `BoardPage` (`canExport`, the early return of `openExport`); verify the tests pass and `npx playwright test e2e/export.spec.ts --project=chromium` stays green

## 7. The policy header (`sync-server`, design D8)

- [x] 7.1 Write the failing tests `The server sends a content security policy with the web page › The page carries the policy` and `› The health check carries no policy` in `crates/board-server/tests/relay.rs`, beside `The server serves the web page › The root gives the page` (expected failure: no `Content-Security-Policy` header on `/`; the second passes at once: say so in the commit and keep it as a guard)
- [x] 7.2 Implement the header layer on the fallback service (`tower-http` feature `set-header`); verify the tests pass and `npm run lint:rust` is clean

## 8. The served page under the policy (`online-client`, design D9; last on purpose)

- [ ] 8.1 Write `e2e/online-client/start-served.sh` and its `webServer` entry in `playwright.config.ts` (port `TTUFX_SERVED_PORT`, 7172), then the e2e test `The online page runs under the content security policy of the server › The served page works under the policy`. Since 7.2 already sends the header, its expected failure is whatever the built page does not yet do under the policy or as a served page (a violation, the bare board name, the PNG download); if it passes at once, say so in the commit and keep it as the guard of the policy
- [ ] 8.2 Fix what 8.1 shows (a directive widened, recorded in the decision), each fix in its own commit; verify the test passes

## 9. Closing

- [ ] 9.1 Write `docs/decisions/0108-online-client.md` (design D11) and its row in `docs/decisions/README.md`; add `?board=` and the reconnection to the online section of `README.md` if it has one
- [ ] 9.2 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, then the full `npm run test:e2e`; stop every background process started

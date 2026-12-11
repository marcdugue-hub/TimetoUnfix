# Tasks

Order: strict TDD (`.agents/skills/opencode-batch/scripts/tdd-protocol.md`). The behaviour is server-only: its tests are Rust tests in `crates/board-server/tests/relay.rs`, beside "The server serves the web page › The root gives the page" (design D2). Work on the branch `change/assets-not-found`.

## 1. A missing file under /assets/ is not found (design D1, D3)

- [x] 1.1 Write the failing test `The server serves the web page › A missing file of the assets folder is not found` in `crates/board-server/tests/relay.rs` (a web folder with `index.html` and an `assets/` folder, `GET /assets/app-old.js`, function `serves_a_missing_file_of_the_assets_folder_is_not_found`; extend `get_with_web` to take extra files if needed); run `bash scripts/cargo.sh test -p board-server --test relay serves_a_missing_file` and see it fail on the status assertion (200 with the content of `index.html` received, 404 expected); commit it alone with its `Red:` line.
- [x] 1.2 Implement it: nest a `ServeDir` on `<web_root>/assets` at `/assets` without fallback, wrapped by the `Content-Security-Policy` and `Referrer-Policy` headers, in `crates/board-server/src/lib.rs`; run the same command until it passes; commit alone with its `Green:` line.

## 2. Existing assets and page routes keep today's answers

- [ ] 2.1 Write the tests `The server serves the web page › A file of the assets folder is served` (status 200, the file's content, the page's `Content-Security-Policy`) and `The server serves the web page › A page route still gives the page` (`/privacy` and `/some/page` give 200 and `index.html`); run `bash scripts/cargo.sh test -p board-server --test relay serves_` and check they pass already (guards of today's behaviour, no new behaviour: if one fails, it is a regression of 1.2 to fix before going on); commit them as a `test(server):` commit.
- [ ] 2.2 Refactor: one helper applies the two header layers to both file services (design D1); run `bash scripts/cargo.sh test -p board-server` and check all pass; commit as a `refactor(server):` commit.

## 3. Decision and full checks

- [ ] 3.1 Write decision record `docs/decisions/0133-assets-not-found.md` (Proposed, issue #314) and its row in `docs/decisions/README.md`; verify the row links the file; commit as `docs(decisions):`.
- [ ] 3.2 Run `npm run lint:rust`, `npm run test:core` and the online e2e specs that load the served page (`TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/live-sync.spec.ts --project=chromium`); verify all pass.

## Workflow follow-up

- The coordinator pushes, opens the pull request, merges once CI is green, then archives the change.

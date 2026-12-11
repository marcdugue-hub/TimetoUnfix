Ports for every Playwright run: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`. Rust command: `bash scripts/cargo.sh test -p board-server --test <file> <filter>`. E2E command: `npx playwright test e2e/server-theme.spec.ts --project=chromium -g "<scenario>"` (needs `npm run build` first: the signed-in servers of `e2e/helpers/auth.ts` serve the built page). Vitest command: `npx vitest run <file>`. Rust test functions are named from `<Requirement> › <Scenario>` in snake case with a doc comment holding the exact name, as in `crates/board-server/tests/relay.rs`. No user gesture is added: no undo/redo task.

Sections 1 to 4 are the server part: they can be applied, verified (4.4) and merged alone. **Stop point after 4.4.** Sections 5 to 8 are the page part.

## 1. Configuration

- [x] 1.1 Write the failing tests `The theme comes from the configuration › The theme fields take their defaults` and `› The theme fields are read` in `crates/board-server/tests/config.rs`; run `bash scripts/cargo.sh test -p board-server --test config theme_fields`, expected failure: the TOML with `theme_dir` is refused as an unknown field (`Config::parse` returns `Err`), and the defaults test fails to find the fields: declare the three fields on `Config` with wrong defaults (`None`, 0, 0) in a `Stub:` line so that the failure is an assertion, not a compile error. Commit with its `Red:` line.
- [x] 1.2 Implement it: `theme_dir`, `max_theme_file_bytes` (1 048 576), `max_theme_bytes` (5 242 880) in `Config` and `Default`, documented in `crates/board-server/board-server.example.toml` (`the_example_file_holds_the_defaults` keeps passing). Commit with its `Green:` line.
- [x] 1.3 Write the failing tests `The theme comes from the configuration › A theme directory over the data directory stops the server` and `› A theme cap of zero stops the server` in `config.rs` (through `refused_by_the_binary`); run `bash scripts/cargo.sh test -p board-server --test config stops_the_server`, expected failure: the binary starts (no error naming the field). Commit with its `Red:` line.
- [x] 1.4 Implement it: the checks of design D1 in `Config::check` (canonical paths when both exist, else normalised text). Commit with its `Green:` line.

## 2. Serving the theme files

- [x] 2.1 Write the failing tests `The server serves the files of its theme › A theme stylesheet is served`, `› Each allowed extension has its content type` and `› A theme SVG carries a restrictive policy` in a new `crates/board-server/tests/theme.rs` (raw TCP requests like `relay.rs`, a temporary web root, data directory and theme directory per test); run `bash scripts/cargo.sh test -p board-server --test theme serves_the_files`, expected failure: the status is 200 with the content of `index.html` (the web page fallback) instead of the file. Commit with its `Red:` line.
- [x] 2.2 Implement it: `crates/board-server/src/theme.rs` with the name rule, the extension table and the headers of design D2 and D4 (`MEDIA_POLICY`, `nosniff`, `no-cache`, `no-referrer`), routes `GET`/`HEAD` `/theme/{*path}` and `/theme/` in `lib.rs`; files read at each request. Commit with its `Green:` line.
- [x] 2.3 Write the failing tests `› A disallowed extension is not found`, `› A path traversal is not found`, `› A hidden file and a symbolic link are not found` and `› The theme directory is not listed`; run `bash scripts/cargo.sh test -p board-server --test theme not_found`, expected failure: the ones still answered by the `index.html` fallback (`/theme/`, `/theme/sub/theme.css`) or served (the symbolic link, if 2.2 used plain `metadata`) fail on their status; a scenario that already passes after 2.2 is named in the commit message as a guard with the scratch edit that showed it fail (for example removing the extension check). Commit with its `Red:` line.
- [x] 2.4 Implement it: whatever 2.3 showed missing (the `/theme/` route, `symlink_metadata`, the one-segment rule), every refusal an empty 404, never `index.html`. Commit with its `Green:` line.
- [x] 2.5 Write the failing tests `› A file over the file cap is not found` and `› A theme over the theme cap is not served` (through `tests/common/process.rs` to read the log lines); run `bash scripts/cargo.sh test -p board-server --test theme cap`, expected failure: the oversized file answers 200 and no `theme-refused` line is logged. Commit with its `Red:` line.
- [x] 2.6 Implement it: the per-file and per-theme caps of design D2 and D3 with their `theme-refused` warnings (`log::warn`). Commit with its `Green:` line.
- [x] 2.7 Write the failing tests `› No theme serves nothing`, `› A changed theme file is served at the next request` and `The theme comes from the configuration › A missing theme directory leaves the neutral default`; run `bash scripts/cargo.sh test -p board-server --test theme`, expected failure: no `theme-missing` warning at start (the other two may already pass after 2.2: name them as guards in the commit with the scratch edit that showed each fail, such as caching the file at start). Commit with its `Red:` line.
- [x] 2.8 Implement it: the `theme-missing` warning at start. Commit with its `Green:` line.

## 3. The theme description

- [x] 3.1 Write the failing tests `The server describes its theme › Without a theme the description is empty`, `› The description names the stylesheet and the logo` and `› A logo without a link is described without one` in `tests/theme.rs`; run `bash scripts/cargo.sh test -p board-server --test theme describes`, expected failure: `/theme` answers `index.html` (no route), not JSON. Commit with its `Red:` line.
- [x] 3.2 Implement it: `GET /theme` of design D5 (`serde` struct of `theme.json` with `deny_unknown_fields`, the logo checked by the file rule of 2.2), `Cache-Control: no-cache`. Commit with its `Green:` line.
- [x] 3.3 Write the failing tests `› An invalid theme description drops the logo only` and `› A theme stylesheet cannot set the base font`; run `bash scripts/cargo.sh test -p board-server --test theme describes`, expected failure: the `http` and `javascript:` links and the `theme.css` logo are accepted, `theme.css` with `--ttufx-font-base` is described and served, no `theme-refused` line. Commit with its `Red:` line.
- [x] 3.4 Implement it: the checks of `logoAlt` (trimmed, 1 to 200 characters), `logoLink` (absolute `https`, a host, no credentials), the logo extension, the `font-base` refusal of design D6 shared by both routes, each refusal logged. Commit with its `Green:` line.
- [x] 3.5 Refactor if needed: one function judges a theme file for both routes (D2, D3, D6); tests unchanged and green.

## 4. Deployment example, README, decision (end of the server part)

- [x] 4.1 Write the failing tests `The deployment example holds a placeholder theme › The example theme is served whole` in `crates/board-server/tests/deploy.rs` (a server with `theme_dir` on `deploy/theme`) and `› The example theme sets only public tokens` in a new `src/app/theme/deploy-theme.test.ts` (reads `deploy/theme/theme.css`, compares with `THEME_TOKENS`); run `bash scripts/cargo.sh test -p board-server --test deploy example_theme` and `npx vitest run src/app/theme/deploy-theme.test.ts`, expected failure: `deploy/theme` does not exist (a missing-file assertion, not a panic of `include_str!`: read the files at run time). Commit with its `Red:` line.
- [x] 4.2 Implement it: `deploy/theme/theme.css` (a few public colour tokens, a comment pointing at decision 0132), `theme.json` (`logo.svg`, `Example organisation`, `https://example.org`), a plain geometric `logo.svg`; `theme_dir` and the caps commented in `deploy/board-server.toml`; no brand, no personal data (the existing check of the deployment files keeps passing). Commit with its `Green:` line.
- [x] 4.3 Docs: README, "Deploying the online server": a "Theme" subsection (design D9); decision `docs/decisions/0135-server-theme.md` (written at propose) and its line in `docs/decisions/README.md` brought to what the apply built. Commit `docs:`.
- [x] 4.4 Verify the server part: `npm run test:core`, `npm run lint:rust`, `npx vitest run src/app/theme`; all green. **Stop point**: the server part may be reviewed and merged here; the page part follows.

## 5. Reading the theme on the page

- [x] 5.1 Write the failing Vitest tests of `readTheme` in `src/app/collab/theme.test.ts` (an answer with stylesheet and logo kept; a logo `src` outside `/theme/`, a `link` that is not `https`, a non-OK status, an HTML body, a network error each give `{ stylesheet: null, logo: null }` or drop the bad part, design D7), with a `Stub:` line for a `theme.ts` whose `readTheme` returns the empty theme; run `npx vitest run src/app/collab/theme.test.ts`, expected failure: the kept stylesheet and logo are null. Commit with its `Red:` line.
- [x] 5.2 Implement it: `readTheme` of design D7. Commit with its `Green:` line.
- [x] 5.3 Write the layering guards `names /theme in src/app/collab/theme.ts only` and `src/app/theme/ takes only types from src/app/collab/` in `src/layering.test.ts`; they pass once written (nothing else names `/theme`): show each failing for the right reason with a scratch edit (a line naming `'/theme'` in `src/app/main.tsx`, a value import from `../collab/theme` in a file of `src/app/theme/`), revert it, run `npx vitest run src/layering.test.ts` green, and commit the tests alone with a `Red:` line naming the scratch edits (a guard, no `Green:` commit).

## 6. The stylesheet of the theme on the page

- [x] 6.1 Write the failing e2e tests `The online screens wear the theme of their server › A theme stylesheet restyles the sign-in screen`, `› A theme font reaches the documents page and not the board font`, `› Without a theme the screens keep the default look` and `› A broken theme leaves a working page` in `e2e/server-theme.spec.ts` (a temporary theme directory per test, `startSignedIn` with `theme_dir`, the fake provider; a `woff2` font from the repository's own fonts copied under another name, a `securitypolicyviolation` listener and `pageerror` collected); run the e2e command, expected failure: the sign-in card is `rgb(255, 255, 255)` instead of `rgb(16, 32, 48)`, the documents page font is the default; the default and broken scenarios may already pass: name them as guards in the commit. Commit with its `Red:` line.
- [x] 6.2 Implement it: `main.tsx` reads the theme in the online mode only (privacy page, documents page, `?board=`; never under `window.ttufx`) and appends the stylesheet link at the end of `<head>`. Commit with its `Green:` line.

## 7. The logo on the page

- [ ] 7.1 Write the failing e2e tests `The online screens show the logo of the theme › The logo shows on the sign-in screen`, `› The logo shows in the documents page header`, `› The logo shows on the privacy page`, `› A logo without a link is an image only` and `› A logo that fails to load leaves nothing` in `e2e/server-theme.spec.ts`; run the e2e command, expected failure: no image with the alt text `Example organisation` is found. Commit with its `Red:` line.
- [ ] 7.2 Implement it: `src/app/theme/ServerLogo.tsx` (design D8, hidden on `error`), the logo prop through `main.tsx` to `SignInScreen` (board page and documents page), the documents header and `PrivacyPage`; `.server-logo` rules in `src/app/theme/screens.css` (the raw-colour check of `screen-theme` keeps passing). Commit with its `Green:` line.
- [ ] 7.3 Refactor if needed (one place passes the theme to the three screens); tests unchanged and green.

## 8. Verification

- [ ] 8.1 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:core`, the e2e of the screens (`e2e/screen-theme.spec.ts`, `e2e/owner-auth.spec.ts`, `e2e/documents-page.spec.ts`, `e2e/privacy.spec.ts`, `e2e/guest-links.spec.ts`) and the full `npm run test:e2e`; all green.
- [ ] 8.2 The desktop app never asks for a theme: `npm run build` then `npm run test:desktop`; green.
- [ ] 8.3 Update decision 0135 if the page part changed a choice; README checked against what was built.

## Workflow follow-up

- Pull request(s) by the coordinator (the server part may go first, after 4.4), then archive of the change (`/openspec-archive-change server-theme`), which creates `openspec/specs/server-theme/`.

# Engineering guide

Load only the section relevant to the task. Run commands from the repository root.

## Layers

- Model, behavior and view are separate, and tests enforce it (`crates/board-core/tests/layering.rs`, `apps/editor/src/layering.test.ts`):
  - `crates/board-model`: the document and the table of shape definitions (role, primitive, layer, default size, style). Data only. A new unFIX shape is a new row; rules read the role, never the key.
  - `crates/board-file`: the `.ttufx` codec (`zip`, `sha2`, `serde_json`). The editor cannot reach it.
  - `crates/board-core`: the editor (gestures, history, rules, ids, placement, the text format in `richtext.rs`). No file library, no clock, no random source.
  - `crates/board-io`: the glue between editor and codec that the shells share (save, open, check, images taken in, `encode_base64`). Plain Rust, no binding.
  - `crates/board-wasm`: the binding; it re-exports `board-io` as `file`.
  - `crates/board-cli`: the command line `ttufx` (decision 0095), a shell like the binding: `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version`, `mcp` (the MCP server of the live mode, decision 0098). It may use the editor, the codec and `board-io`; the editor still cannot reach the codec (`layering.rs` lists every crate of the workspace).
  - `crates/board-server`: the server of the online mode (decisions 0101, 0102, 0107, 0111): `axum` and `tokio`, one room per open document, patches numbered, validated, checked against the roles of the join (an owner signs in with Google or Microsoft through `openidconnect`, decision 0111; guests and readers by a guest or reader link of the board, decision 0112, or by the address only under `trust_address_roles`) and applied last writer wins with `board_model::patch::apply`, documents and the folders of the owners in SQLite (`data_dir`, decision 0149), every limit and the owner whitelist in its TOML configuration file, JSON log lines; the read-only catalogue of page templates (decision 0145) read and checked once at start from `templates_dir` (`assets/templates/` of the repository, `/srv/templates` in the image) and served to signed-in owners at `/catalogue`; the personal templates of each owner (decision 0147) under `/templates`, checked like an import, owner-only and erased with the account. It may use `board-model` and `board-file`, never `board-core`. `crates/board-oidc-fake`: the fake OpenID Connect provider of the tests (a dev-dependency of `board-server` and a binary for Playwright), never shipped. `crates/board-load`: its headless load tool. Neither is built for WASM, and neither `board-core` nor `board-wasm` may depend on them (`layering.rs`). The page reaches a server only through `apps/editor/src/app/collab/` (started by `?board=<ws url>`, types only from `apps/editor/src/core-pkg`, the core through the gateway); `apps/editor/src/app/collab/auth.ts` is the only module that calls the `/auth/` routes and `apps/editor/src/app/collab/links.ts` the only one that calls the `/board/<name>/links` routes (decision 0112), `apps/editor/src/app/collab/documents.ts` the only one that calls the `/folders` and `/board/<name>/folder` routes (decision 0149), `apps/editor/src/app/collab/templates.ts` the only one that calls the `/templates` routes (decision 0147), `apps/editor/src/app/collab/catalogue.ts` the only one that calls the `/catalogue` routes (decision 0148), `apps/editor/src/app/collab/thumbnails.ts` the only one that calls the `/board/<name>/thumbnail` route (decision 0151), the screens and account menu of `apps/editor/src/app/account/` and the Share dialog, name screen and link screen of `apps/editor/src/app/share/` make no network call, the presence views of `apps/editor/src/app/presence/` (list of participants, pointers, lock badge) and the facilitation views of `apps/editor/src/app/facilitation/` (Lead button, follow status, decision 0117) make none either and take only types from `apps/editor/src/app/collab/` (`apps/editor/src/layering.test.ts`). Presence (pointers, selections, the list of participants, decision 0116) travels through `apps/editor/src/app/collab/client.ts` only; `board-server` relays it and holds the selection locks without storing, numbering or logging any of it.
  - `apps/editor/src/app/touch/` (decision 0125): the device class (`device.ts`, `useDeviceClass.ts`), the finger tracker (`gestures.ts`, used by the gateway only), the touch toolbar of a tablet and the notice of a view-only phone; types only from `apps/editor/src/core-pkg` and `apps/editor/src/app/collab/`, no network call (`apps/editor/src/layering.test.ts`). The toolbar reaches the core through callbacks of `BoardPage.tsx` on the gateway.
  - `apps/desktop/`: the desktop shell (main process, IPC handlers, preload, application menu, windows, `app://` protocol), compiled by `tsc` alone to `apps/desktop/dist/` (CommonJS). The renderer never imports from it and it never imports from `apps/editor/src/` (`apps/editor/src/layering.test.ts`). The preload exposes exactly the functions of `HostAdapter` as `window.ttufx`; `apps/editor/src/host/electron.ts` wraps it. The page never sees a file path: it holds an opaque reference (decision 0018).
  - `apps/editor/src/app/board/gateway.ts` (class `BoardGateway`): the only module of the page that imports values from `apps/editor/src/core-pkg`. It relays input and applies deltas. `scene.ts` and `figure.ts` (how a kind is drawn, shared with the palette tiles), `apps/editor/src/app/icons/`, `apps/editor/src/i18n/` (fr, en dictionaries) and `apps/editor/src/host/` (`HostAdapter`, web and desktop implementations) import types only. `apps/editor/src/app/text/` (TipTap overlay, fit, toolbar) gets the text codec from the gateway and imports types only.

## Where things are

- Skills: `.agents/skills/` (symlinked from `.claude/skills`). `unfix-model` covers unFIX semantics and the visual norm.
- Decisions: `docs/decisions/` (indexed, not loaded by default).
- Build and test outputs: the git-ignored `temp/` folder holds `temp/dist/` (the page of `npm run build`), `temp/target/` (Cargo, set by `.cargo/config.toml`), `temp/test-results/` and `temp/blob-report/` (Playwright). `node_modules/` stays at the root. Older decisions that name `dist/` or `target/` predate this layout.
- `README.md`: install per system, unsigned builds (Gatekeeper, SmartScreen), releasing. Packaging config: `electron-builder.yml`, `tooling/build/` (icon), `tooling/scripts/release-tag.ts`.
- Agent skill (decision 0097): `assets/agent/skill/timetounfix/` (SKILL.md, `references/`, tested `recipes/`), shipped as `skill/timetounfix` in the resources and installed from the Agent skill button.
- Assets and their licenses: `assets/README.md` (pictograms, avatar collections).
- Commands (run from the repository root):
  - `npm run build:core`: builds the WASM package into `apps/editor/src/core-pkg/` (git-ignored; types are generated from Rust). `dev`, `build` and `typecheck` run it first.
  - `npm run test:core`: `cargo test` on the workspace. `npm run lint:rust`: `cargo fmt --check` and `cargo clippy -D warnings`.
  - `npm run build`: typecheck then production build. `npm run typecheck`: TypeScript `strict` only.
  - `npm run dev`: Vite dev server on http://localhost:5173 (e2e hook needs `?e2e=1`).
  - `npm run dev:desktop`: builds the page and the shell, names the Electron bundle, starts Electron on `app://` through `tooling/scripts/start-desktop.ts` (on macOS from `node_modules/electron/dist/TimeToUnfix.app` when it exists). `npm run name:electron` (`tooling/scripts/name-electron.ts`, run by `dev:desktop` and `test:desktop`): on macOS only, writes `CFBundleName` and `CFBundleDisplayName` = `TimeToUnfix` into the Electron bundle of `node_modules` (the menu bar and the application switcher) and makes `node_modules/electron/dist/TimeToUnfix.app`, a relative link to `Electron.app` (the Dock labels an app by the file name of the bundle it was started from, decision 0085); idempotent, tolerates a missing binary, git-ignored. `npm run build:electron`: compiles `apps/desktop/`. `npm run test:desktop`: builds it and runs the Playwright `_electron` smoke (`tests/desktop/`, config `tooling/playwright/playwright.desktop.config.ts`, started on macOS through `TimeToUnfix.app` like `dev:desktop`, native dialogs stubbed by `tests/desktop/helpers/dialogs.ts`, starts with `--lang=en-US`; needs `npm run build` first; under `xvfb-run -a` on Linux). `TTUFX_OS_KEYS=1 npm run test:desktop` adds the macOS specs that press real OS keys and menu items (the terminal needs the Accessibility permission, the app must stay in front). The Electron binary is downloaded at its first launch, not by `npm ci`.
  - `npm run build:cli`: builds `ttufx` in release for the machine (`-- --arch x64|arm64` on macOS for the other architecture) into `temp/target/cli/<os>-<arch>/`, where packaging takes it as `bin/ttufx`.
  - `npm run package -- <flags>`: electron-builder on a built page, shell and command line (`npm run build`, `npm run build:electron` and `npm run build:cli` first; it never rebuilds, and its afterPack hook refuses a package without `bin/ttufx`), output in `release/`. `--dir` gives the unpacked app only, `--mac`, `--win`, `--linux` the installers (dmg, NSIS, AppImage and deb); `prepackage` downloads Electron if needed. On a Mac keep the output outside iCloud Drive (`-c.directories.output=<folder>`). `TTUFX_APP=<executable of the package> npm run test:packaged`: the packaged smoke (`tests/packaged/`, config `tooling/playwright/playwright.packaged.config.ts`; the AppImage on Linux under `xvfb-run -a`, `Contents/MacOS/TimeToUnfix` of the unpacked app on macOS, `win-unpacked/TimeToUnfix.exe` on Windows).
  - Releasing (README, decision 0019): a pull request bumps `version` in `package.json`, then tag the merge commit `v<version>` and push the tag; workflow `Package` builds, smoke-tests and drafts the GitHub Release (never published by the workflow). Workflows: `ci.yml`, `e2e.yml`, `guard.yml`, `package-smoke.yml` (Linux packaging on `main` and on packaging pull requests), `package.yml` (tags and manual dry run, macOS and Windows), `package-linux.yml` (reusable).
  - Online boards (decisions 0102, 0107): `npm run dev:online` (`tooling/scripts/dev-online.ts`, `TTUFX_PORT` moves the page) builds and starts `board-server` with `tooling/scripts/dev-online.toml` (data in the git-ignored `.online-data/`) and Vite, and prints the address of a board; open it in two browsers, `&role=guest&pages=<id>` or `&role=reader` for another role (address roles, honoured only under `trust_address_roles`; once a signed-in owner made a link in the Share dialog, `&guest=<token>` or `&reader=<token>` opens it, decision 0112) (`tooling/scripts/dev-online.toml` sets `trust_address_roles = true`, the old trust of the address for the owner role, refused unless `listen` is a loopback address; a real server signs its owners in, decision 0111, deployment notes there). `npm run build` then `docker build -f crates/board-server/Dockerfile -t ttufx-board-server .` builds its image (the page in `/srv/web`, non-root), run with `docker run --read-only --tmpfs /tmp -v ttufx-data:/data -p 7171:7171 ttufx-board-server`; its configuration is `/data/board-server.toml`. `bash tooling/scripts/cargo.sh run --release -p board-load -- --url 'ws://127.0.0.1:7171/board/load?role=guest' --clients 20 --rate 20 --duration 60 [--delay-ms 50]` loads a board (as guests: owners sign in); `node tooling/scripts/collab-measure.ts` measures the server's CPU and RAM under the caps with Docker (the image refuses address roles: it joins by the guest links that `board-server link --config <path> <board> <guest|reader>` prints in the container, decision 0112). The e2e config starts its own server (`tests/e2e/live-sync/start-server.sh`, a fresh temporary data directory, `trust_address_roles = true`, which also builds the fake provider `temp/target/debug/board-oidc-fake`) on `TTUFX_SERVER_PORT` (default 7171); `tests/e2e/owner-auth.spec.ts` starts the fake provider and a server of its own that signs its owners in (`tests/e2e/helpers/auth.ts`).
  - `npm run lint` / `npm run lint:fix`: Biome check (and write).
  - `npm run test:unit`: Vitest, pure logic in `apps/editor/src/**/*.test.ts` (dictionaries, TypeScript layering).
  - `npm run test:e2e`: Playwright, `tests/e2e/*.spec.ts`, on `chromium` only (shards in CI). One test: `npx playwright test tests/e2e/<file>.spec.ts --project=chromium`.
  - `npm run test:e2e:linux -- tests/e2e/<file>.spec.ts[:<line>]` (`tooling/scripts/e2e-linux.sh`, change `ci-online`): the same tests in the Chromium of the GitHub Ubuntu runner (Playwright's Linux image with DejaVu Sans, the runner's `system-ui`), in Docker, against a dev server on port 5174; replays a failure seen only in CI. The online tests (those that join a server) are not run this way.
  - `npm run test:smoke` (`tooling/scripts/test-smoke.ts`, decision 0126): the cross-browser smoke, `tests/e2e/cross-browser.spec.ts` on the projects `firefox` and `webkit` and the `@tap-only` tests of `tests/e2e/touch.spec.ts` and `tests/e2e/phone-follow.spec.ts` on `webkit-touch`; the three projects exist only under `TTUFX_CROSS_BROWSER=1`, which the script sets, so every other run stays on Chromium. Local on the Mac and the manual workflow `cross-browser.yml` before a release, never on pull requests.
  - `npm run screenshots [-- <screen>...]` (`tooling/scripts/screenshots.ts`, decision 0141): captures the declared screens (`tests/e2e/screens/screens.ts`, tests `tests/e2e/screens/*.screen.ts`, config `tooling/playwright/playwright.screens.config.ts`, the ports of the e2e suite) at 1280×800 into the git-ignored `screenshots/<change>/` (`TTUFX_SCREENS_CHANGE`, else the branch without `change/`), `<screen>.png` and, online, `<screen>--themed.png` with `deploy/theme/`; exits non-zero on a missing or wrong picture. A review tool, never in CI: a change touching the interface links its pictures in its pull request and someone looks at them before merge.
  - First run on a machine: `npx playwright install chromium` (and `npx playwright install firefox webkit` for the smoke). Rust: `brew install rustup wasm-bindgen binaryen`, then `rustup toolchain install 1.98.0 -t wasm32-unknown-unknown`. Homebrew's rustup is keg-only: the scripts in `tooling/scripts/` put it first in `PATH`; for a bare `cargo`, run `export PATH="$(brew --prefix rustup)/bin:$PATH"`.
  - Parity fixtures (recorded real sessions, replayed natively by `cargo test` and in Chromium): regenerate only on purpose, with `UPDATE_FIXTURES=1 npx playwright test tests/e2e/replay-fixtures.spec.ts --project=chromium` (add `-g "<scenario>"` to record one), then commit `crates/board-core/tests/fixtures/`.
  - File tests: `tests/e2e/helpers/files.ts` builds and reads `.ttufx` archives (`fflate`), drives Open and Save through the real chooser and download (or the Cmd/Ctrl shortcut), and the hook seeds and reads assets. `openFile` returns the page of the new window that Open opens (read the opened document from it, not from the page that asked); `openFileRefused` is for a file that must open no window. Clipboard tests use `tests/e2e/helpers/clipboard.ts` (`watchClipboard`, `pasteText` for a text the test chooses). Fix the time with `page.clock.setFixedTime`; use Playwright's `locale` option for language tests.

## Local checks and reports

Run npm ci first. Use Node 24, the Rust toolchain pinned in rust-toolchain.toml and its
wasm32-unknown-unknown target. The build reuses a matching wasm-bindgen or installs the
locked CLI under .cache/wasm-bindgen. Cargo checks freshness on every build. The binding
generator runs again if the binary, CLI version or any generated file changes.

Run npm run build before testing in a fresh checkout. Preview focused tests with
`npm run test:focus -- --plan`. Without explicit paths the command considers the branch
against origin/main, tracked edits and untracked non-ignored files. To supply just the
paths of interest use the following examples.

```sh
npm run test:focus -- --plan crates/board-server/src/lib.rs
npm run test:focus -- apps/editor/src/app/text/overlay.ts
npm run test:unit -- layering.test.ts
bash tooling/scripts/cargo.sh test -p board-core --test layering
npx playwright test --project=chromium tests/e2e/replay-fixtures.spec.ts
```

The selection covers file exchange, collaboration, text, desktop and individual browser
suites. Unknown or shared inputs select the full local regression. CI records the selection
and runs the complete checks independently. Compare the first failing scenario with the plan
before relying on a narrower set. A rerun establishes reproducibility, never erases a failure.
Avoid editing watched files during a browser run. For an isolated Linux browser reproduction,
use the Docker helper only for scenarios that need neither native CLI builds nor online servers.

The E2E workflow uploads the page and bindings once per run. Its jobs use those exact
files. Keep TTUFX_PREBUILT_WEB unset for ordinary local work. Download the combined
playwright-report for the four browser shards. Inspect failed trace artifacts separately.

## Coverage baseline

Use the LLVM tools component from the pinned Rust toolchain and cargo-llvm-cov.
Run the following separately from other heavy builds. Keep outputs local.

```sh
mkdir -p .cache/coverage
bash tooling/scripts/cargo.sh llvm-cov --workspace --summary-only --ignore-filename-regex '(/tests/|_tests.rs)' > .cache/coverage/rust.txt
npm run test:unit -- --maxWorkers=3 --testTimeout=30000 --coverage --coverage.include='apps/editor/src/**/*.{ts,tsx}' --coverage.include='apps/desktop/**/*.ts' --coverage.exclude='**/*.test.ts' --coverage.exclude='**/core-pkg/**' --coverage.reportsDirectory=.cache/coverage/v8 --coverage.reporter=json-summary
```

| Scope | Observed baseline | Interpretation |
|---|---|---|
| Rust native workspace after relocation | 32,180 of 35,362 lines (91.00%) | Excludes separate tests and *_tests.rs. Inline test code may remain. The WASM binding alone reached 11.67% natively. |
| Editor and desktop unit tests before relocation | 2,899 of 11,511 lines (25.18%), 2,440 of 8,544 branches (28.55%) | V8 excludes generated bindings and test modules. The paths above reflect the move. |

Neither report measures browser or packaged interactions. Compare like scopes over time.
Keep the original counts with their context. There is no percentage gate.

For the concurrent relay startup check, run the following with default test concurrency.
Check each exit status and look for duplicate-column errors. The baseline completed 20
runs of 37 tests including the workspace pass.

```sh
for i in {1..20}; do
  bash tooling/scripts/cargo.sh test -p board-server --test relay || break
done
```

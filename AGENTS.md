# AGENTS.md

Project context for all coding agents. Keep it short: domain knowledge lives in skills, decisions in `docs/decisions/`.

## Project

- Desktop editor (Mac, Linux, Windows) called **TimeToUnfix** (one word, that capitalisation; the old name is guarded by `scripts/old-name.test.ts`) to build unFIX organization diagrams: an infinite, draw.io-like canvas with an unFIX symbol library. Free, open source, non-commercial.
- Own board engine, no tldraw (decision 0010): a headless Rust core compiled to WASM and a TypeScript web UI that draws SVG. The architecture was validated by the `core-spike` change (decision 0011). The desktop shell is Electron (decision 0017): one Chromium engine on the three systems. Two products on one engine (decision 0101): the desktop app with local files, and the online web application for live workshops, used in a browser and served by a Rust server (Chromium main target, Firefox and WebKit smoke-tested).
- Document file: `.ttufx`, a ZIP archive (manifest, `document.json`, README, assets), written and read by the Rust codec; the page only moves bytes through a `HostAdapter` (decision 0012).
- v1 scope: Base level only. Product intent: `docs/prd.md`. Open product questions: `docs/open-questions.md`.

## Collaboration

- Challenge technical requests. When a request looks suboptimal, say so and propose a better-suited alternative, with its trade-offs, before implementing.
- The user always makes the final call on technical choices. Explain the options clearly; never decide silently and never build on a choice the user has not validated.
- Talk to the user in French. Code, specs, docs and commits are in English.

## Workflow (SDD + TDD)

- Specs drive code: no implementation without an OpenSpec change in `openspec/changes/`. Start with `/openspec-explore`, then `/openspec-propose`.
- Strict TDD, no exception: for every spec scenario, write the test, run it and watch it fail for the right reason (an assertion or a missing element, not a syntax or compile error), commit the test alone with its `Red:` line, then write the minimum implementation, commit it alone with its `Green:` line. No implementation line is written before its failing test exists and is committed; a commit never mixes tests and implementation; extra behavior gets its own failing test first. Batch agents follow `.agents/skills/opencode-batch/scripts/tdd-protocol.md`; the coordinator checks the history (`tdd-check.sh`) and replays the Red commands (`red-check.sh`).
- Name each test `<Requirement> › <Scenario>`, exactly as in the spec.
- Undo/redo (Cmd/Ctrl+Z) is a first-class requirement: one user gesture is one undoable step, and each is covered by an e2e test.
- Never copy unFIX knowledge into specs: cite `unfix/` paths and load the `unfix-model` skill.

## Git

- You manage git; the user does not. One branch per OpenSpec change: `change/<name>`. Tell the user whenever you create or switch a branch.
- Conventional Commits. After the bootstrap commit, never push directly to `main`; merge by pull request once CI is green (a documentation-only pull request runs only the guard check, see decision 0009).
- Never commit a file larger than 20 MB. Big source material goes in a git-ignored `export_miro/` folder.

## Boundaries

- `unfix/` is read-only for agents (maintained separately), except when the owner explicitly asks for a change (for example fiche 17, implicit practice rules). Official unFIX images are documentation only and are never bundled in the app, with one exception: the official cards (EN and FR) in `assets/cards/`, decision 0027.
- App icons come from `assets/pictos/` (open licenses). Never use Microsoft Office icons.

## Layers

- Model, behavior and view are separate, and tests enforce it (`crates/board-core/tests/layering.rs`, `src/layering.test.ts`):
  - `crates/board-model`: the document and the table of shape definitions (role, primitive, layer, default size, style). Data only. A new unFIX shape is a new row; rules read the role, never the key.
  - `crates/board-file`: the `.ttufx` codec (`zip`, `sha2`, `serde_json`). The editor cannot reach it.
  - `crates/board-core`: the editor (gestures, history, rules, ids, placement, the text format in `richtext.rs`). No file library, no clock, no random source.
  - `crates/board-io`: the glue between editor and codec that the shells share (save, open, check, images taken in, `encode_base64`). Plain Rust, no binding.
  - `crates/board-wasm`: the binding; it re-exports `board-io` as `file`.
  - `crates/board-cli`: the command line `ttufx` (decision 0095), a shell like the binding: `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version`, `mcp` (the MCP server of the live mode, decision 0098). It may use the editor, the codec and `board-io`; the editor still cannot reach the codec (`layering.rs` lists every crate of the workspace).
  - `crates/board-server`: the server of the online mode (decisions 0101, 0102, 0107, 0111): `axum` and `tokio`, one room per open document, patches numbered, validated, checked against the roles of the join (an owner signs in with Google or Microsoft through `openidconnect`, decision 0111; guests and readers by the address) and applied last writer wins with `board_model::patch::apply`, documents in SQLite (`data_dir`), every limit and the owner whitelist in its TOML configuration file, JSON log lines. It may use `board-model` and `board-file`, never `board-core`. `crates/board-oidc-fake`: the fake OpenID Connect provider of the tests (a dev-dependency of `board-server` and a binary for Playwright), never shipped. `crates/board-load`: its headless load tool. Neither is built for WASM, and neither `board-core` nor `board-wasm` may depend on them (`layering.rs`). The page reaches a server only through `src/app/collab/` (started by `?board=<ws url>`, types only from `src/core-pkg`, the core through the gateway); `src/app/collab/auth.ts` is the only module that calls the `/auth/` routes, and the screens and account menu of `src/app/account/` make no network call (`src/layering.test.ts`).
  - `electron/`: the desktop shell (main process, IPC handlers, preload, application menu, windows, `app://` protocol), compiled by `tsc` alone to `electron/dist/` (CommonJS). The renderer never imports from it and it never imports from `src/` (`src/layering.test.ts`). The preload exposes exactly the functions of `HostAdapter` as `window.ttufx`; `src/host/electron.ts` wraps it. The page never sees a file path: it holds an opaque reference (decision 0018).
  - `src/app/board/gateway.ts` (class `BoardGateway`): the only module of the page that imports values from `src/core-pkg`. It relays input and applies deltas. `scene.ts` and `figure.ts` (how a kind is drawn, shared with the palette tiles), `src/app/icons/`, `src/i18n/` (fr, en dictionaries) and `src/host/` (`HostAdapter`, web and desktop implementations) import types only. `src/app/text/` (TipTap overlay, fit, toolbar) gets the text codec from the gateway and imports types only.

## Where things are

- Skills: `.agents/skills/` (symlinked from `.claude/skills`). `unfix-model` covers unFIX semantics and the visual norm.
- Decisions: `docs/decisions/` (indexed, not loaded by default).
- `README.md`: install per system, unsigned builds (Gatekeeper, SmartScreen), releasing. Packaging config: `electron-builder.yml`, `build/` (icon), `scripts/release-tag.ts`.
- Agent skill (decision 0097): `agent/skill/timetounfix/` (SKILL.md, `references/`, tested `recipes/`), shipped as `skill/timetounfix` in the resources and installed from the Agent skill button.
- Assets and their licenses: `assets/README.md` (pictograms, avatar collections).
- Telemetry: `ops/telemetry/`. Start agents with `ops/telemetry/launch.sh claude` (or `opencode`).
- Commands (run from the repository root):
  - `npm run build:core`: builds the WASM package into `src/core-pkg/` (git-ignored; types are generated from Rust). `dev`, `build` and `typecheck` run it first.
  - `npm run test:core`: `cargo test` on the workspace. `npm run lint:rust`: `cargo fmt --check` and `cargo clippy -D warnings`.
  - `npm run build`: typecheck then production build. `npm run typecheck`: TypeScript `strict` only.
  - `npm run dev`: Vite dev server on http://localhost:5173 (e2e hook needs `?e2e=1`).
  - `npm run dev:desktop`: builds the page and the shell, names the Electron bundle, starts Electron on `app://` through `scripts/start-desktop.ts` (on macOS from `node_modules/electron/dist/TimeToUnfix.app` when it exists). `npm run name:electron` (`scripts/name-electron.ts`, run by `dev:desktop` and `test:desktop`): on macOS only, writes `CFBundleName` and `CFBundleDisplayName` = `TimeToUnfix` into the Electron bundle of `node_modules` (the menu bar and the application switcher) and makes `node_modules/electron/dist/TimeToUnfix.app`, a relative link to `Electron.app` (the Dock labels an app by the file name of the bundle it was started from, decision 0085); idempotent, tolerates a missing binary, git-ignored. `npm run build:electron`: compiles `electron/`. `npm run test:desktop`: builds it and runs the Playwright `_electron` smoke (`e2e-desktop/`, config `playwright.desktop.config.ts`, started on macOS through `TimeToUnfix.app` like `dev:desktop`, native dialogs stubbed by `e2e-desktop/helpers/dialogs.ts`, starts with `--lang=en-US`; needs `npm run build` first; under `xvfb-run -a` on Linux). `TTUFX_OS_KEYS=1 npm run test:desktop` adds the macOS specs that press real OS keys and menu items (the terminal needs the Accessibility permission, the app must stay in front). The Electron binary is downloaded at its first launch, not by `npm ci`.
  - `npm run build:cli`: builds `ttufx` in release for the machine (`-- --arch x64|arm64` on macOS for the other architecture) into `target/cli/<os>-<arch>/`, where packaging takes it as `bin/ttufx`.
  - `npm run package -- <flags>`: electron-builder on a built page, shell and command line (`npm run build`, `npm run build:electron` and `npm run build:cli` first; it never rebuilds, and its afterPack hook refuses a package without `bin/ttufx`), output in `release/`. `--dir` gives the unpacked app only, `--mac`, `--win`, `--linux` the installers (dmg, NSIS, AppImage and deb); `prepackage` downloads Electron if needed. On a Mac keep the output outside iCloud Drive (`-c.directories.output=<folder>`). `TTUFX_APP=<executable of the package> npm run test:packaged`: the packaged smoke (`e2e-packaged/`, config `playwright.packaged.config.ts`; the AppImage on Linux under `xvfb-run -a`, `Contents/MacOS/TimeToUnfix` of the unpacked app on macOS, `win-unpacked/TimeToUnfix.exe` on Windows).
  - Releasing (README, decision 0019): a pull request bumps `version` in `package.json`, then tag the merge commit `v<version>` and push the tag; workflow `Package` builds, smoke-tests and drafts the GitHub Release (never published by the workflow). Workflows: `ci.yml`, `e2e.yml`, `guard.yml`, `package-smoke.yml` (Linux packaging on `main` and on packaging pull requests), `package.yml` (tags and manual dry run, macOS and Windows), `package-linux.yml` (reusable).
  - Online boards (decisions 0102, 0107): `npm run dev:online` (`scripts/dev-online.ts`, `TTUFX_PORT` moves the page) builds and starts `board-server` with `scripts/dev-online.toml` (data in the git-ignored `.online-data/`) and Vite, and prints the address of a board; open it in two browsers, `&role=guest&pages=<id>` or `&role=reader` for another role (`scripts/dev-online.toml` sets `trust_address_roles = true`, the old trust of the address for the owner role, refused unless `listen` is a loopback address; a real server signs its owners in, decision 0111, deployment notes there). `npm run build` then `docker build -f crates/board-server/Dockerfile -t ttufx-board-server .` builds its image (the page in `/srv/web`, non-root), run with `docker run --read-only --tmpfs /tmp -v ttufx-data:/data -p 7171:7171 ttufx-board-server`; its configuration is `/data/board-server.toml`. `bash scripts/cargo.sh run --release -p board-load -- --url 'ws://127.0.0.1:7171/board/load?role=guest' --clients 20 --rate 20 --duration 60 [--delay-ms 50]` loads a board (as guests: owners sign in); `node scripts/collab-measure.ts` measures the server's CPU and RAM under the caps with Docker. The e2e config starts its own server (`e2e/live-sync/start-server.sh`, a fresh temporary data directory, `trust_address_roles = true`, which also builds the fake provider `target/debug/board-oidc-fake`) on `TTUFX_SERVER_PORT` (default 7171); `e2e/owner-auth.spec.ts` starts the fake provider and a server of its own that signs its owners in (`e2e/helpers/auth.ts`).
  - `npm run lint` / `npm run lint:fix`: Biome check (and write).
  - `npm run test:unit`: Vitest, pure logic in `src/**/*.test.ts` (dictionaries, TypeScript layering).
  - `npm run test:e2e`: Playwright, `e2e/*.spec.ts`, on `chromium` only (shards in CI). One test: `npx playwright test e2e/<file>.spec.ts --project=chromium`.
  - First run on a machine: `npx playwright install chromium`. Rust: `brew install rustup wasm-bindgen binaryen`, then `rustup toolchain install 1.98.0 -t wasm32-unknown-unknown`. Homebrew's rustup is keg-only: the scripts in `scripts/` put it first in `PATH`; for a bare `cargo`, run `export PATH="$(brew --prefix rustup)/bin:$PATH"`.
  - Parity fixtures (recorded real sessions, replayed natively by `cargo test` and in Chromium): regenerate only on purpose, with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` (add `-g "<scenario>"` to record one), then commit `crates/board-core/tests/fixtures/`.
  - File tests: `e2e/helpers/files.ts` builds and reads `.ttufx` archives (`fflate`), drives Open and Save through the real chooser and download (or the Cmd/Ctrl shortcut), and the hook seeds and reads assets. `openFile` returns the page of the new window that Open opens (read the opened document from it, not from the page that asked); `openFileRefused` is for a file that must open no window. Clipboard tests use `e2e/helpers/clipboard.ts` (`watchClipboard`, `pasteText` for a text the test chooses). Fix the time with `page.clock.setFixedTime`; use Playwright's `locale` option for language tests.

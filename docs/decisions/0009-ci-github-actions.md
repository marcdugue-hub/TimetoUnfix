# 0009 - Continuous integration on GitHub Actions

**Status**: Accepted (2026-10-11); amended (2026-10-19), see "Amendment: three workflows and path filters"; amended (2026-10-21), see "Amendment: no WebKit, a desktop job"; amended (2026-10-22), see "Amendment: packaging workflows"

## Context

The repository is private on the GitHub Free plan: 2,000 included minutes per month, counted 1x on Linux, 2x on Windows and 10x on macOS. Branch protection is not available for private repositories on this plan (to confirm in Settings > Branches). `AGENTS.md` asks to merge by pull request once CI is green, and the file-size hook in `.githooks/` is opt-in per clone. Until now there was no CI.

## Decision

- One workflow, `.github/workflows/ci.yml`, on GitHub-hosted `ubuntu-latest` only. It runs on pull requests and on pushes to `main`, and cancels superseded runs of the same ref.
- Two jobs, running the commands of `AGENTS.md`:
  - `quality`: 20 MB file guard, `npm run lint`, `npm run build` (typecheck then build), `npm run test:unit`.
  - `e2e`: `npm run test:e2e` on `chromium` and `webkit`, Playwright browsers cached, traces uploaded when a test fails.
- The Node version comes from `.nvmrc`. Actions are pinned to their current major.
- "CI is green" is enforced by discipline, not by the platform: the agent merges a pull request only after `gh pr checks` is green.
- Playwright does not retry: a flaky test is a defect to fix (see 0003), not to hide.

## Consequences

- macOS and Windows runners are kept for the packaged-app smoke test of the desktop shell (0003). They are added with the shell choice and run less often (manual trigger or `main` only), because of the minute multipliers.
- Playwright's WebKit on Linux is neither WKWebView nor WebKitGTK (see 0008, R4): CI does not answer the shell question.
- Revisit if the repository becomes public (free minutes, branch protection available) or if the quota runs short.
- Automatic updates of actions and dependencies (Dependabot or Renovate) are not set up yet.

## Amendment: three workflows and path filters (2026-10-19)

A pull request that only touches documentation ran the full CI (about 5 minutes) for nothing. The workflow is split in three, and the checks no longer run when no file they read has changed.

- `guard.yml`: the 20 MB file guard, a few seconds, on every pull request and every push to `main`. It never skips, because big files arrive through `assets/` and `docs/`, which the other two ignore.
- `ci.yml`: lint, typecheck, build, unit and core tests (about 40 s). It skips when every changed file is under `docs/`, `openspec/`, `unfix/`, `ops/`, `assets/`, `.claude/`, `.agents/`, `.opencode/` or is a Markdown file.
- `e2e.yml`: the end-to-end tests, one job per browser, running in parallel (the fluidity measures stay alone in their job, after that browser's scenarios). It skips on the same list plus `biome.json`, `.gitignore`, `.githooks/` and the two other workflow files.
- The filters are deny-lists on purpose: a new, unknown folder runs the checks instead of skipping them. If `assets/` pictograms are bundled into the app, take `assets/**` out of both lists.
- Filters apply to the whole diff of a pull request, so a pull request with one code commit and later documentation commits still runs everything. On a push they apply to the pushed commits.
- A documentation-only pull request now shows only the `Guard` check. "CI is green" then means every check that was reported is green.
- Cost: the browsers each pay the setup (about 60 s) instead of once, in exchange for about 1.5 minutes less waiting on a code pull request. Revisit if the quota runs short.

## Amendment: no WebKit, a desktop job (2026-10-21)

WebKit left the tests and the CI in the change `drop-webkit`: `e2e.yml` runs Chromium only, in two Playwright shards, and the fluidity measures once, alone. The sentences above that speak of one job per browser describe the state before that change. The change `electron-spike` adds a job `desktop` (ubuntu, `xvfb-run`, the unpackaged Electron app, Playwright's `_electron`), see [0017](0017-electron-shell-findings.md) for what it needed on the runner. macOS and Windows runners are still not used on pull requests (cost multipliers above); they come with `desktop-packaging`, on version tags and manual dispatch only.

## Amendment: packaging workflows (2026-10-22)

The change `desktop-packaging` adds three workflows (decision [0019](0019-desktop-packaging.md)) and, with them, the first macOS and Windows runners.

- `package-linux.yml` is reusable: one `build` job (Rust, `npm run build`, `npm run build:electron`, artifact `app-build`), then a Linux job with no Rust that packages (AppImage and deb), checks the deb structurally and runs the packaged smoke on the AppImage under `xvfb-run -a`.
- `package-smoke.yml` calls it: on pushes to `main` (the deny-list of `e2e.yml` plus the workflows that cannot change what is packaged), and on pull requests that touch a packaging file (an allow-list: `electron-builder.yml`, `package.json`, `package-lock.json`, `build/`, `electron/`, `e2e-packaged/`, `playwright.packaged.config.ts`, `scripts/`, `vite.config.ts` and the packaging workflows). The pull request trigger is one step beyond "a smoke on `main`": a change to packaging files would otherwise first fail after the merge. `e2e.yml` skips a change that only touches the packaging workflows.
- `package.yml` runs on tags `v*` and by hand (`workflow_dispatch`, a full dry run that publishes nothing): tag check, the Linux half, then `package-mac` (two dmg, packaged smoke on the unpacked arm64 app) and `package-windows` (NSIS, smoke on `win-unpacked`) with no Rust, then `collect` (`SHA256SUMS.txt`) and, for tags only, `release` (a draft GitHub Release, the only job with `contents: write`). macOS and Windows wait for the Linux half, so a Linux failure costs nothing at 10x or 2x.
- Cost: see 0019 for the measured billed minutes. The macOS and Windows runners are never used on pull requests or on `main`.
- Dependabot or Renovate (Electron, electron-builder, actions) are still not set up.

The change `ci-online` (2026-12-09) re-enables `ci.yml`, `e2e.yml` and `guard.yml`, disabled by hand since 2026-10-25, before the first deployment of the online server. The workspace and the suite now hold that server (the e2e `webServer` compiles and starts `board-server` and the fake provider): `e2e.yml` runs four shards with 40 minutes each, `ci.yml` 30 minutes, and both may also be started by hand (`workflow_dispatch`), for example on `main` before a production release.

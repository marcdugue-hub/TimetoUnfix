# 0009 - Continuous integration on GitHub Actions

**Status**: Accepted (2026-10-11)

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

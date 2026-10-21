# Tasks

Order: this is a tooling change with one wording delta, so there is no new behavior and no new test. The existing suite is the test: it must stay green on Chromium at every step. Work on the branch `change/drop-webkit`.

## 1. Branch and baseline

- [ ] 1.1 Verify with `git branch --show-current` that the work is on `change/drop-webkit` (created from `main` when the change was proposed) and tell the user if it had to be recreated.
- [ ] 1.2 Record the baseline: run `npx playwright test --project=chromium` and `npx playwright test --project=chromium-fluidity --no-deps` and note that both pass before any edit.

## 2. Playwright projects and fluidity accommodations

- [ ] 2.1 In `playwright.config.ts` remove the `webkit` and `webkit-fluidity` projects and keep `chromium` and `chromium-fluidity` with their dependency; verify `npx playwright test --list` shows no `webkit` project and every Chromium test.
- [ ] 2.2 In `e2e/fluidity.spec.ts` remove `expectFramesFluid`, `TEXT_RESIZE_CI_WEBKIT_P95_MS` and `textResizeLimit`: assert `median(stats.frames) <= idle * FRAME_TOLERANCE` inline and `MOVE_P95_MS` for the text resize; drop the `testInfo` parameters that only fed them (keep the one `report` uses); verify `npm run typecheck`, `npm run lint` and `npx playwright test --project=chromium-fluidity --no-deps` pass.

## 3. WebKit comments and tolerances

- [ ] 3.1 In `e2e/replay-fixtures.spec.ts`, `e2e/helpers/editor.ts` and `crates/board-core/tests/replay.rs` remove the WebKit wording ("both engines", WebKit rounding, WebKit stroke in the SVG box). Per design D3, try the exact comparison for `sameWithin` and the smallest passing default for `expectDrawnAsDocument`, run `npx playwright test e2e/replay-fixtures.spec.ts e2e/board-core.spec.ts --project=chromium` and `npm run test:core`, and keep a tolerance only if Chromium needs it, with a comment that states that reason; verify those commands and `npm run lint` pass and nothing else was loosened (read the diff).

## 4. CI workflow

- [ ] 4.1 In `.github/workflows/e2e.yml` replace the browser matrix by a `shard: ["1/2", "2/2"]` matrix on the `e2e` job (`--project=chromium --shard=${{ matrix.shard }}`, per-shard cache key and artifact name) and add a `fluidity` job that runs `--project=chromium-fluidity --no-deps` alone; update the header comment; keep `paths-ignore`, `concurrency`, `permissions` and the guard untouched; verify with `npx playwright test --project=chromium --shard=1/2 --list` and `--shard=2/2 --list` that the shards split the tests, and that the workflow file parses (`python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/e2e.yml'))"`).

## 5. Documentation

- [ ] 5.1 In `AGENTS.md` change the `test:e2e` line to `chromium` only, `npx playwright install chromium`, and "replayed natively by `cargo test` and in Chromium"; verify with `grep -n -i "webkit" AGENTS.md` that nothing is left.
- [ ] 5.2 Verify with `grep -rniE "webkit|every browser|each browser" playwright.config.ts .github e2e crates AGENTS.md` that no mention is left outside history, and that archived changes and decisions 0008 to 0016 are unchanged (`git diff --stat`).

## 6. Full local checks and CI

- [ ] 6.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:core` and `npx playwright test --project=chromium`; verify all pass.
- [ ] 6.2 Push, open the pull request, run `gh pr checks <n> --watch`; verify the three checks (two shards, fluidity) are green and note the durations against the previous WebKit job. If a test is flaky or a measure fails, fix it, do not retry or relax.

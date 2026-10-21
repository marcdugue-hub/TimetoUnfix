# Design

## Context

See proposal.md for motivation. Today `playwright.config.ts` has four projects (`chromium`, `webkit`, and a fluidity project for each, the WebKit one depending on both Chromium projects) and `e2e.yml` runs one job per engine from a matrix, each running the scenarios and then the fluidity measures with `--no-deps`. `e2e/fluidity.spec.ts` skips the frame-interval check and relaxes the text-resize p95 to 16 ms when `CI` is set and the project name starts with `webkit`. The replay comparison (`sameWithin`, tolerance 1) and `expectDrawnAsDocument` (tolerance 3) have comments that blame WebKit.

Nothing here touches the HostAdapter or any shell-dependent code: the change is tests, CI and docs. The web host and its `postMessage` hand-over stay as live code (the web build remains the dev and test bench).

## Goals / Non-Goals

**Goals:**
- One engine in tests and CI; the pull-request wait is the longest Chromium shard, not the WebKit job.
- Every limit of the fluidity spec asserted as written, on every run.

**Non-Goals:**
- No change to the app, the Safari-specific code in the page (the Backspace guard in `gateway.ts`, the Tab-order note in `IconButton.tsx`), the `webHost()` adapter or its "blocked window" scenario. They are harmless on Chromium and belong to the web bench.
- No Electron work (changes 2 to 4). No decision record edit (0008 to 0016 are history; amendments come with `electron-spike`).
- No tightening of anything not justified by WebKit.

## Decisions

### D1. Two shards of the scenarios, one separate fluidity job

The `e2e` job gets a matrix of `shard: [1/2, 2/2]` and runs `npx playwright test --project=chromium --shard=${{ matrix.shard }}`. The fluidity measures move to a second job, `fluidity`, which runs `npx playwright test --project=chromium-fluidity --no-deps` alone on its own runner. Both jobs share the same steps (checkout, Node, `npm ci`, Rust setup, Playwright Chromium cache and install), kept in each job rather than factored out, as the file is small and a composite action is out of scope.

Alternatives: (a) run the fluidity measures at the end of one shard: rejected, the measures need a machine with no parallel workers and that shard would be longer than the other; (b) a single job with no shard: rejected by the owner (waiting time); (c) more than two shards: rejected, the fixed cost of `npm ci`, Rust and the WASM build is paid per job and the owner chose 2.

Trace upload on failure stays, with a per-job artifact name (`playwright-test-results-shard-1`, `-shard-2`, `-fluidity`).

### D2. The fluidity project keeps its dependency on `chromium`

`chromium-fluidity` still depends on `chromium` in the config, so that a local `npm run test:e2e` runs the measures after the scenarios and alone. CI passes `--no-deps`, as before.

### D3. Tolerances justified by WebKit: measured, then removed or kept with a true comment

Two tolerances were set for WebKit: `sameWithin(..., 1)` in the replay comparison (WebKit rounds fractional client positions) and the `3` default of `expectDrawnAsDocument` (covers the 2 px stroke that WebKit on Linux includes in an SVG box). The apply step first removes the WebKit wording. It then tries the exact comparison (tolerance 0 for the replay, and for the drawn box the smallest default that passes on Chromium) on this machine and on CI. It keeps a value only if Chromium itself needs it (for example, fixtures recorded on macOS and re-recorded on a Linux runner), and then the comment says that real reason. If a value is kept, it is not loosened. Recommendation: this order; it costs nothing and keeps the suite honest. This is not an open question for the owner: it only decides how much of an existing tolerance can go, and the brief forbids loosening.

### D4. Spec wording

Only the replay parity requirement says "every browser" and "each browser". It becomes "Chromium" (delta in `specs/board-core/spec.md`). Scenario names do not change, so no test is renamed.

## Risks / Trade-offs

- [One engine: a WebKit-only defect in the web build goes unnoticed] → accepted by the owner; Safari is not supported and the shell ships Chromium.
- [Removing the CI relaxations makes a fluidity test red on the shared runner] → the relaxations were WebKit-only; Chromium passed without them in the same CI runs (`chromium` was never relaxed). If a measure still fails on CI, it is a defect to fix, not to relax (decision 0009).
- [Two shards each pay the build cost, so total minutes grow] → Linux minutes only, 1x; the owner chose waiting time over minutes. The WebKit job is removed, so the total is close to before.
- [Check names change] → no branch protection on this plan, nothing to update.

# Proposal

## Why

The end-to-end suite runs twice, on Chromium and on Playwright's WebKit, and the WebKit job is the slow one: it sets the waiting time of every pull request. It also carries three accommodations for WebKit on a CI runner (software rendering) and a few comments and tolerances that exist only because of that engine. The owner has decided to abandon WebKit (the desktop shell will be Electron, which ships Chromium on all three systems, so there is one engine). Playwright's WebKit is neither WKWebView nor WebKitGTK (decision 0008, R4), so it never answered the shell question anyway. This change removes WebKit from tests and CI and shortens the wait by sharding the Chromium run.

## What Changes

- Remove the `webkit` and `webkit-fluidity` Playwright projects. `chromium` and `chromium-fluidity` stay, with the same dependency between them.
- `.github/workflows/e2e.yml`: drop the browser matrix. The scenarios run in one Chromium job split in two Playwright shards (`--shard=1/2` and `--shard=2/2`); the fluidity measures run once, alone, in their own job, never per shard. The 20 MB guard and the path filters are untouched.
- `e2e/fluidity.spec.ts`: remove the three "CI + WebKit" accommodations (`expectFramesFluid`, `TEXT_RESIZE_CI_WEBKIT_P95_MS`, `textResizeLimit`). Every limit becomes the limit of the spec on every run.
- Remove the comments and tolerances whose only justification is WebKit in `e2e/replay-fixtures.spec.ts`, `e2e/helpers/editor.ts` and `crates/board-core/tests/replay.rs`. Nothing else is loosened or tightened.
- `AGENTS.md`: commands say `chromium` only (`npx playwright install chromium`, `test:e2e` on `chromium`, fixtures replayed in Chromium).
- Spec text: "every browser" and "each browser" become "Chromium" where the replay parity requirement means the only supported engine.
- Not touched: archived changes and decisions 0008 to 0016 (history). The decision records, the decisions index and `docs/open-questions.md` get their status notes in the next change (`electron-spike`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-core`: the requirement "Text edits and resizes replay identically" names Chromium, the only engine of the test bench, instead of "every browser". No behavior of the product changes.

## Impact

- `playwright.config.ts`, `.github/workflows/e2e.yml`, `e2e/fluidity.spec.ts`, `e2e/replay-fixtures.spec.ts`, `e2e/helpers/editor.ts`, `crates/board-core/tests/replay.rs`, `AGENTS.md`, `openspec/specs/board-core/spec.md` (at archive).
- No source of the app, no dependency, no document format changes. The web build stays as a dev and test bench in Chromium; Safari is not supported (not a deliverable).
- CI: the checks `End-to-end (chromium)` and `End-to-end (webkit)` are replaced by `End-to-end (shard 1/2)`, `End-to-end (shard 2/2)` and `Fluidity measures`. Branch protection is not available on this plan (decision 0009), so no required-check setting needs an update.

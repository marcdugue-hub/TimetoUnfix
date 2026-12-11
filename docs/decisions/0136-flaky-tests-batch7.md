# 0136 - Three flaky tests of the batch 2026-12-10 fixed at their cause

**Status**: Proposed (coordinator's decisions of issue #323, 2026-12-11; change `flaky-tests-batch7`).

## Context

Three tests failed intermittently during the batch run of 2026-12-10/11: `crates/board-server/tests/relay.rs` ("the server starts: duplicate column name"), `e2e/shape-shadows.spec.ts` "A single camera step keeps the shadows" (once in CI on PR #319), and `e2e-desktop/recent-files.spec.ts` "A recent file that no longer exists is removed with a message" (once in each of two full `test:desktop` runs).

## Decision

- **relay.rs.** Its `config()` named the data directory from the process id and the clock alone; two tests of one process could share a directory and the second server ran the schema migration again. It now takes `common::fresh_dir("relay")` (atomic counter, directory created empty), and `config.rs` does the same. Stated in `e2e-harness` ("Every test server gets its own data directory") and tested by a thousand `config()` calls. Before: 8 failing runs of 20; after: 0 of 20.
- **Shadow test.** A probe showed that the seed draws no camera step and the click exactly one (30/30 under load): no product defect. The reproduced failure was the count of samples: one Playwright round trip per sample gives only 5 samples in 300 ms under CPU load. The page now records the last camera step, the click and a sample at every frame; the test waits until the camera has rested longer than the rest delay instead of a fixed 300 ms. Assertions unchanged. Before: 0/30 alone, 2/30 under load (8 busy loops, 4 workers); after: 30/30 and 30/30.
- **Desktop test.** The entry was chosen right after asking the window that held the file to close; until that window is destroyed it still holds the file, and the entry brings it to the front instead of reporting the missing file. The test now waits until the window is gone (as its sibling "Choosing a recent file opens it" does). The unchanged test passed 10/10 alone, 130/130 (file x10), 20/20 under load; a probe choosing the entry right after the close failed 2/10, 20/20 with the wait. Not treated as a product defect: no user can choose a menu entry within the instant a window takes to close.
- No retry, no longer fixed delay, no weaker assertion, no skip.

## Consequences

- Test code only; the product, the document format and the `HostAdapter` are unchanged.
- The desktop flake was not reproduced as such; the race shown by the probe is the cause retained. If it comes back, read its failing assertion first.

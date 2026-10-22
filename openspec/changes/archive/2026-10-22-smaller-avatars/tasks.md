# Tasks

Order: failing tests first for every scenario (Rust or Vitest where no browser is needed, Playwright for what the user does), then the data change. Test names are `<Requirement> › <Scenario>` exactly as in the spec. Work on the branch `change/smaller-avatars` (already created; tell the user when switching).

## 1. Branch and failing tests

- [x] 1.1 Verify the branch with `git branch --show-current` (expected `change/smaller-avatars`); do not switch.
- [x] 1.2 Rust tests first in `crates/board-model/src/definitions.rs`: the `avatar` row is created at 20 by 20 (rename the test that says 40), its name is font 8 (`min_font` and `max_font`), and the Lead ring is 1.0 wide with an inset of 2.0, the rule `ring_inset < default_size.w / 2` still holding; verify `cargo test -p board-model` fails on the new values.
- [x] 1.3 Rust tests first in `crates/board-core/tests/avatars.rs`: a created avatar is 20 by 20 and the "size never changes" test expects 20; verify `cargo test -p board-core --test avatars` fails.
- [x] 1.4 Playwright tests first in `e2e/avatars.spec.ts`: the creation, edge-drag and "nothing changes the size" scenarios expect 20; the two `TextExtent` tests expect a line of 10.4 (`8 × 1.3`); add the two new scenarios "An avatar read from a file keeps its size" and "A name read from a file is drawn at 8"; verify `npx playwright test e2e/avatars.spec.ts --project=chromium` fails on the new size, the new font and the new height (the stored-size scenario passes already and is kept as a non-regression guard, as design D5 says).
- [x] 1.5 Update the comment of `avatar()` in `e2e/helpers/fixtures.ts` to say that 40 by 40 is the size of an avatar written before this change (the helper keeps 40 on purpose); verify no seed changes size.

## 2. Model (`board-model`, data only)

- [x] 2.1 Set `default_size` of the `avatar` row to 20 by 20, `text.min_font` and `text.max_font` to 8, and `ring_width` / `ring_inset` to 1.0 / 2.0; update the row comment (no new field, no `resize` part); verify `cargo test -p board-model` and `npm run lint:rust` pass.
- [x] 2.2 Verify the layering tests still pass (`cargo test -p board-core --test layering`, `npm run test:unit`): the change is data only.

## 3. Core, page and the scenarios

- [x] 3.1 Run `npm run test:core`: the creation and size tests pass with no behavior change (creation copies `default_size`); fix only a test that assumed 40 for a created avatar, never a seeded one.
- [x] 3.2 Run `npx playwright test e2e/avatars.spec.ts --project=chromium`: creation at 20, no resize, nothing changes the size, the name at 10.4, and the new stored-size and stored-name scenarios pass; the disc, face, ring, toolbar, grid and name scenarios stay green.
- [x] 3.3 Check the Lead ring at 20 by eye in `npm run dev` against `unfix/images/kit/kit-avatars-p1.png` (grey disc, two black rings clear of the face); if the pair looks wrong, change only `ring_width` and `ring_inset` (rule `ring_inset < width / 2`), re-run 2.1 and 3.2, and record the final values in design D4.

## 4. Undo and redo

- [x] 4.1 Verify the undo/redo impact: no gesture is added, so the existing scenarios of "Avatar gestures are undo steps" and the avatar steps of `e2e/undo-redo.spec.ts` must stay green; run `npx playwright test e2e/avatars.spec.ts e2e/undo-redo.spec.ts --project=chromium` and do not add a new undo test.

## 5. Parity fixture

- [x] 5.1 Record only the avatar session again with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "avatars"`; verify `git diff --stat crates/board-core/tests/fixtures/` names only `avatars.json`, and explain in the commit that the created avatar is now 20 and the measured name height 10.4.
- [x] 5.2 Verify the recorded session replays natively (`npm run test:core`) and in Chromium (`npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`); the other fixtures are replayed unchanged.

## 6. Decision record

- [x] 6.1 Update `docs/decisions/0015-avatars.md`: the size of a created avatar (20 by 20, stored sizes kept), the name font 8, and the Lead ring values (1.0 / 2.0) with the date 2026-10-22, keeping the note that these are editor values and not unFIX rules (`unfix/02-lire-le-schema.md` establishes no absolute size); verify the file has no other stale value and the link in `docs/decisions/README.md` still holds.

## 7. Wrap up

- [x] 7.1 Run the whole suite and verify everything is green: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e`.
- [x] 7.2 Run `openspec validate smaller-avatars` and fix every error.
- [x] 7.3 Commit with Conventional Commits on `change/smaller-avatars` (never push, never merge); report the commands run, the results and the files changed.

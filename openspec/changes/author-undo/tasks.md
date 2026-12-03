# Tasks

Working rules for this change:

- Branch `change/author-undo` (created by the coordinator). Conventional Commits; strict TDD as in `AGENTS.md` and `.agents/skills/opencode-batch/scripts/tdd-protocol.md`: each test commit alone with its `Red:` line, each implementation commit alone with its `Green:` line.
- Test names are `<Requirement> › <Scenario>` exactly as in the delta specs (Rust: the full name in a doc line and a snake-case function name, as in `crates/board-core/tests/shape_patches.rs`).
- Native tests go in `crates/board-core/tests/author_undo.rs` (new, `mod common;`; helpers it shares with `shape_patches.rs` move to `tests/common` in the test commit that first needs them). Run them with `bash scripts/cargo.sh test -p board-core --test author_undo <filter>`.
- E2E tests go in `e2e/author-undo.spec.ts` (new): two pages of one browser context, patches handed with the hook's `patches` and `applyPatch`, numbered in one sequence like the `relay` of `e2e/shape-patches.spec.ts` (moved to `e2e/helpers/patches.ts` in the first test commit that needs it). Run one with `npx playwright test e2e/author-undo.spec.ts --project=chromium -g "<scenario>"`.
- The spike's `Input::RemoteShapes`, `src/app/collab/` and `crates/board-server` are not touched (design D7); `e2e/live-sync.spec.ts` and `e2e/shape-patches.spec.ts` must keep passing.

Red rule for this change: every test is written and committed before the implementation it drives, and run against the code before that implementation. A scenario whose behavior already holds today (a change of another shape, a dropped deferred operation, a setting that leaves the text sizes) is a regression guard: it is committed with `Red: n/a (<why it already holds>)`, as the protocol allows, never to hide a test written late.

## 1. The stale order of the slides (coordinator's note; requirement "A remote patch marks the own steps it overtakes" of `board-core`, its last sentence, and "Undo keeps the order of the slides another participant changed" of `undo-redo`)

- [x] 1.1 Write the failing native test `A remote patch marks the own steps it overtakes › The next own step records the order of the slides a remote patch left` (two frames "A", "B", a remote `slides` patch "B", "A", a frame created by a drag, one undo; `bash scripts/cargo.sh test -p board-core --test author_undo order_of_the_slides`, expected failure: the sequence after the undo is "A", "B" instead of "B", "A")
- [x] 1.2 Write the failing e2e test `Undo keeps the order of the slides another participant changed › Undo after a remote reorder of the slides keeps the remote order` (Move up on the row "B" of the Presentation panel of the second page, relay, a frame drawn with the frame tool and Cmd/Ctrl+Z on the first, relay; `npx playwright test e2e/author-undo.spec.ts --project=chromium -g "Undo after a remote reorder"`, expected failure: the sequence on both pages is "A", "B")
- [x] 1.3 Implement design D5 (`commit_slides` takes the order the document holds after a remote patch as committed); verify both commands pass

## 2. Skipping a step of shapes (requirements "Undo skips a step another participant changed since" of `undo-redo` and "A remote patch marks the own steps it overtakes" of `board-core`)

- [ ] 2.1 Write the failing native tests `A remote patch marks the own steps it overtakes › A remote move of a shape of my step marks it`, `Undo skips a step another participant changed since › Undo skips a move of a shape another participant moved since`, `› The same undo goes on below a skipped step`, `› A step over several shapes is skipped whole` and `› Redo skips a step another participant changed since` (`bash scripts/cargo.sh test -p board-core --test author_undo skip`, expected failure: after the undo (or redo) the Post-it is at the own step's position instead of where the remote patch put it)
- [ ] 2.2 Write the regression guards `A remote patch marks the own steps it overtakes › A remote move of another shape marks nothing` and `Undo skips a step another participant changed since › A change of another shape does not skip the step` (native, filter `marks_nothing` and `does_not_skip`; `Red: n/a (an unrelated remote change already leaves the undo alone)`)
- [ ] 2.3 Write the failing e2e tests `Undo skips a step another participant changed since › Undo skips a move of a shape another participant moved since`, `› The same undo goes on below a skipped step`, `› A step over several shapes is skipped whole` and `› Redo skips a step another participant changed since`, and the guard `› A change of another shape does not skip the step` (two pages, real drags, a palette creation, a Shift selection, Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z, relay after each gesture; `npx playwright test e2e/author-undo.spec.ts --project=chromium -g "Undo skips a step"`, expected failure: both pages draw the Post-it at the first user's former place after the undo; the guard passes, said in the `Red:` line)
- [ ] 2.4 Implement design D1 for shapes and groups (`Stamped.overtaken`, `Key`, `Touched`, `Entry::keys`, `History::overtake`, `remote_op` returning its keys), D2 (`History::drop_overtaken` first in the undo and redo path of `key_down`, before the page switch, nothing sent for a dropped entry, the same press going on) and D3 (saved depth); verify the native and the e2e commands pass and `npm run test:core` stays green
- [ ] 2.5 Write the regression guard `A remote patch marks the own steps it overtakes › A remote change held aside and dropped marks nothing` (native, filter `held_aside`; `Red: n/a (a dropped deferred operation is never applied, so it marks nothing)`), then mark the deferred operations that `follow_gesture` does apply (design D1, last paragraph) only if a test shows it is missing; verify the command passes

## 3. Skipping a page step (same requirements, partial case of a page)

- [ ] 3.1 Write the failing native tests `Undo skips a step another participant changed since › A step on a page another participant deleted is skipped` and `› Undoing a page creation is skipped when another participant drew on it` (filter `page`, expected failure: the undo recreates the deleted page of the board, or deletes the page holding the remote Post-it)
- [ ] 3.2 Write the failing e2e tests of the same two scenarios (page menu and page tabs, palette, relay; `-g "A step on a page another participant deleted"` and `-g "Undoing a page creation is skipped"`, expected failure: the same as 3.1)
- [ ] 3.3 Implement the page keys of design D1 (`PageGone`, `PageContent`, `Page`, `PageName`, `PagePlace`, `PageBackground`) for remote page and shape operations and for own page steps; verify both commands pass

## 4. Skipping a document-level step and the order of the slides (partial cases)

- [ ] 4.1 Write the regression guard `A remote patch marks the own steps it overtakes › A remote setting that leaves the text sizes marks no text size step` (native, filter `text_sizes`; `Red: n/a (no document-level part is marked yet, the undo works)`), so that 4.4 is held to the per-part comparison
- [ ] 4.2 Write the failing native tests `Undo skips a step another participant changed since › A reorder of the slides another participant changed since is skipped` and `Undo keeps the order of the slides another participant changed › Undo of a frame creation overtaken by a remote reorder keeps the remote order` (filter `slides`, expected failure: the undo gives back "A", "B", "C", or "A", "B")
- [ ] 4.3 Write the failing e2e tests of the same two scenarios (Presentation panel Move up and Move down, frame tool, relay; `-g "A reorder of the slides another participant"` and `-g "Undo of a frame creation overtaken"`, expected failure: the same as 4.2)
- [ ] 4.4 Implement the document-level keys of design D1 (`Slides` for an entry of `Slides` alone, `DocumentColors`, `TextSizes`, `Settings`, `Properties`, marked only when the value changed) and design D4 (`slides_overtaken`, `Entry::apply` and `History::send` leaving the `Slides` operation out, reconciliation in `take_delta`); verify 4.1, 4.2 and 4.3 pass

## 5. Local behaviour unchanged

- [ ] 5.1 Run the existing undo and redo tests and the online guards: `npm run test:core`, `npx playwright test e2e/shape-patches.spec.ts e2e/live-sync.spec.ts --project=chromium` and every e2e spec whose file name holds `undo`, `pages` or `presentation`; all green, nothing changed in them

## 6. Decision record and gate

- [ ] 6.1 Write `docs/decisions/NNNN-author-undo.md` (next free number, 0105 when proposed): the skip rule, the keys and the partial cases, the slide order exception, the stale `slides_committed` fix, and `RemoteShapes` marking nothing until `sync-server`; add its row to `docs/decisions/README.md`
- [ ] 6.2 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/author-undo.spec.ts e2e/shape-patches.spec.ts e2e/live-sync.spec.ts --project=chromium`, then the full `npm run test:e2e`; all green, no test skipped or weakened

## Workflow follow-up

- The coordinator reviews, merges by pull request, and archives the change (`openspec archive author-undo`).

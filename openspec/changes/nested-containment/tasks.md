# Tasks

## 1. The definition properties

- [x] 1.1 Write the failing model tests in `crates/board-model/src/definitions.rs`: every kind exposes `contains`, `contained` and `hit`; the four Bases, the Turf, the seven Crews and the ten Forums contain; every kind but the Post-it can be contained; only the Base is hit by its outline; run `npm run test:core` and see them fail
- [x] 1.2 Replace `Role` by the three properties of design D1 and fill the rows of the 25 kinds; run `npm run test:core`, the new tests pass and the existing table tests (layer ranks, family, primitives) still pass
- [x] 1.3 Move the call sites that used `Role::Container` to mean "is a Base" (`editor_base.rs`, `BaseToolbar.tsx`) to `Family::Base`, and the hit-test and brushing call sites to `Role.hit`, so a Turf, a Crew and a Forum stay hit on their whole surface; run `npm run test:core` and `npx playwright test e2e/shape-definitions.spec.ts e2e/shape-toolbar.spec.ts e2e/base-toolbar.spec.ts --project=chromium`
- [x] 1.4 Update the three toolbar predicates of `src/app/board/gateway.ts` (Base toolbar, shape toolbar, text toolbar) to the families of design D1; run `npm run typecheck` and `npm run test:unit`

## 2. The tree module

- [x] 2.1 Write the failing `cargo test` cases of `crates/board-core/src/membership.rs` on a Base > Turf > Crew > avatar document: `parent_for` takes the topmost container below the center, never the shape itself nor a descendant; `descendants_of` and `closure` walk every depth in paint order; `base_owner` is the shape itself for a Base, the nearest Base ancestor otherwise, none for a Post-it
- [x] 2.2 Implement `parent_for`, `descendants_of`, `closure`, `base_owner` and `children_of` as pure functions (design D2); run `npm run test:core` until green, and `npm run lint:rust`

## 3. Membership of a created shape

- [x] 3.1 Write the failing Playwright tests of "Membership of a created shape" in `e2e/nested-containment.spec.ts` (the ten scenarios: Crew in a Base, Crew outside, the Turf on a Forum, the Turf in a Base with nobody below it, the member follows, avatar on a Crew, topmost of two Crews, Post-it on a Crew, Forum on a Turf, Base on a Base) and reseed the existing tests of `e2e/shape-lifecycle.spec.ts` whose case the new rule replaces; rename the removed free-text requirement's test in `e2e/free-text.spec.ts` with the same intention, and run each new test alone to watch it fail
- [x] 3.2 Make creation use the generic `parent_for` on the paint index of the new shape (design D3.1); run the new tests and `e2e/shape-lifecycle.spec.ts`, `e2e/avatars.spec.ts`, `e2e/free-text.spec.ts`, `e2e/shape-definitions.spec.ts`
- [x] 3.3 Add the failing tests of the definition-level scenarios in `e2e/shape-definitions.spec.ts`, `e2e/avatars.spec.ts`, `e2e/free-text.spec.ts`, `e2e/post-it.spec.ts` and `e2e/unfix-shapes.spec.ts` (a Turf contains what is drawn in it, a contained shape moves without its container, the Post-it has no parent, an avatar on a Crew, a free text in a Base, a Crew and a Forum carry their avatars); run them, then make them pass with the definition rows alone — no rule change

## 4. Moving a whole subtree

- [x] 4.1 Write the failing Playwright tests of `board-interaction` (a Base moves its whole tree, a Turf moves its Crews and their avatars but not its Base, a shape selected with its ancestor moves once) in `e2e/board-interaction.spec.ts`; run them one by one and see them fail
- [x] 4.2 Make `moving_set` the selection closed under descent (`closure`) so that a move, the magnet, the guides and the clamp work on the whole set by one offset (design D4); run `e2e/board-interaction.spec.ts`, `e2e/alignment-guides.spec.ts`, `e2e/grid-snap.spec.ts`
- [x] 4.3 Write the failing Playwright tests of "The parent of a shape is recomputed when a move ends" (drop on another container, drop outside every container, a Post-it keeps no parent, a container keeps the parent of what it contains, a shape moved with its parent keeps it) in `e2e/nested-containment.spec.ts`
- [x] 4.4 Recompute the parents at the drop, before the undo entry is built, for the moved shapes whose parent did not move with them (design D3.2); run the new tests until green
- [x] 4.5 Verify that a move that reparents is one undo step, with the undo-redo tests of group 8, and that no gesture gains a step: run `e2e/undo-redo.spec.ts`

## 5. Deleting a subtree

- [x] 5.1 Write the failing Playwright tests of `shape-lifecycle` "Deleting shapes" (a Crew deletes the avatars it contains, a Turf deletes its Crews and their avatars) in `e2e/shape-lifecycle.spec.ts`; run them and see them fail
- [x] 5.2 Delete the whole subtree in `delete_selection` through the closure, in the same history entry as today (design D4); run `e2e/shape-lifecycle.spec.ts` and `e2e/groups.spec.ts`

## 6. The Base footprint at every depth

- [x] 6.1 Write the failing Playwright tests of `base-non-overlap` (a grandchild that overhangs stops the move and the creation, a nested shape dragged alone stops at contact) in `e2e/base-non-overlap.spec.ts`; run them and see them fail
- [x] 6.2 Build the clamp parts and the creation footprints from `base_owner` and the closure (design D4), so that a Base's footprint is its outline plus every descendant; run `e2e/base-non-overlap.spec.ts`
- [x] 6.3 Write the failing Playwright tests of the member resize rule (a Turf contained by a Base stops at contact, a Turf with no Base ancestor is resized freely over a Base) in `e2e/base-non-overlap.spec.ts` and see them fail
- [x] 6.4 Apply the resize clamp to every shape that has a Base ancestor, whatever its kind (design D5); run `e2e/base-non-overlap.spec.ts` until green

## 7. Resizing a Base scales its children only

- [x] 7.1 Write the failing Playwright tests of `shape-resize` (a grandchild keeps its size and place) in `e2e/shape-resize.spec.ts`, then run them and see them fail
- [x] 7.2 Scale `children_of` instead of the members of a Base, in the resize and in the composition resize (design D5); run `e2e/shape-resize.spec.ts`, `e2e/selection-composition.spec.ts`, `e2e/base-non-overlap.spec.ts`

## 8. Undo and redo of the new tree

- [x] 8.1 Write the failing Playwright tests of `undo-redo` (undo of a move that reparented gives back the former parent and redo the new one, undo restores a nested tree, undo of a Crew deletion restores its avatars) in `e2e/undo-redo.spec.ts`; run them and see them fail
- [x] 8.2 Make the drop recomputation and the subtree deletion part of their single existing entry, and check that no new step appears; run `e2e/undo-redo.spec.ts` until green
- [x] 8.3 Cover the re-parenting gesture for undo and redo end to end: one move, one undo, one redo, on a document where the parent changes — the test of 8.1 named "The new parent is undone with the move", plus its redo, run alone

## 9. Composition commands carry what a container contains

- [x] 9.1 Write the failing Playwright tests of `selection-composition` (a Turf carries the Crew it contains when it is aligned, a shape carried through two depths is not aligned on its own) in `e2e/selection-composition.spec.ts`; run them and see them fail
- [x] 9.2 Make `carried` the closure of the selected containers and skip every carried shape as a reference or a target (design D4); run `e2e/selection-composition.spec.ts` until green

## 10. Opening a document recomputes the parents

- [x] 10.1 Write the failing tests of `document-file` "The parents of an opened document are recomputed" in `e2e/document-file.spec.ts` (an older file gives the Base as parent, an unknown parent is replaced, a parent the place does not give is replaced, saving writes the recomputed parents, the recomputation is not an undo step); run them and see them fail
- [x] 10.2 Recompute the parents once in `Editor::open`, after the group normalization (design D3.4), and add a `cargo test` in `crates/board-wasm/src/file.rs` for the same rule on the decoded document; run the new tests and `npm run test:core`
- [x] 10.3 Verify that the format is untouched: the file version stays 1, `parent` keeps its meaning, `e2e/document-file.spec.ts` and `e2e/replay-fixtures.spec.ts` pass, and two saves of the same document at a fixed clock are byte for byte identical

## 11. Copy, paste and duplicate keep today's reach

- [x] 11.1 Write the failing Playwright tests of `clipboard` that pin the current reach: a copy of a Base copies its direct children and not what those children contain, a copy of a Turf copies the Turf alone, a cut of a Base whose child holds an avatar brings the avatar back when it is pasted, and a pasted shape with no parent among the copies takes the parent its place gives; run them in `e2e/clipboard.spec.ts` and see them fail where the rule changed
- [x] 11.2 Read `Family::Base` where `editor_copy.rs` meant "is a Base", give `copy_fragment` its own set (the selection plus the direct children of the selected Bases) instead of the widened `moving_set`, use the generic parent rule for a pasted shape with no parent among the copies, and add the cut fragment built from the closure so that the cut holds every shape it deletes (design D6); run `e2e/clipboard.spec.ts` and `e2e/undo-redo.spec.ts` until green

## 12. Parity fixtures

- [x] 12.1 Run `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` and `npm run test:core`, list the scenarios that now differ and check each one against the specs: only a scenario where a member now follows its Crew or its Turf may change
- [x] 12.2 Regenerate those scenarios one by one with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "<scenario>"`, commit `crates/board-core/tests/fixtures/`, and explain each diff in the commit message

## 13. Verification and record

- [x] 13.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and fix every failure
- [x] 13.2 Run the full `npm run test:e2e` and fix every failure; no test is skipped, weakened or deleted, and every test renamed for a replaced requirement says why in the commit
- [x] 13.3 Write `docs/decisions/0028-nested-containment.md` and its row in `docs/decisions/README.md`, recording the container and contained properties, the topmost-below rule, the paint-order invariant, the children-only scaling and the copy/paste reach left to `nested-copy-resize`
- [x] 13.4 Run `openspec validate nested-containment` and commit the implementation with Conventional Commits on `change/nested-containment`

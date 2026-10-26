# Tasks

## 1. The copy of a subtree in the core

- [x] 1.1 Add the failing `cargo test` cases of the subtree copy in `crates/board-core/tests/clipboard.rs`: the copy of a Base holding a Turf holding a bar holds the three shapes with their parents, the copy of a Turf holding a bar holding an avatar holds the three, a shape selected with its container is copied once, and a cut of the same selection gives the same fragment; run `npm run test:core` and see them fail against the current narrow `copy_fragment`
- [x] 1.2 Make `copy_fragment` the closure of the selection, remove `cut_fragment`, and read the same set in `duplicate_selection` (`crates/board-core/src/editor_copy.rs`, design D1); `npm run test:core` passes 1.1 and the existing clipboard tests
- [x] 1.3 Add the failing `cargo test` cases of the pasted parent (a parent that is not in the copy, one that comes after its child, one of a kind that cannot contain, a two-shape loop) in `crates/board-core/tests/clipboard.rs`; run `npm run test:core` and see them fail
- [x] 1.4 Sanitize the parents in `insert_copies` as design D2 states and give a dropped parent the parent its place gives; `npm run test:core` passes, and no pasted document holds a parent that is not earlier in the paint order
- [x] 1.5 Add the failing `cargo test` case of the placement of a copied Base that holds a Turf that holds a bar: the whole copied tree stays clear of the Bases it would overlap (design D3); implement the footprint of the group of copies from the copies' own parents; `npm run test:core` passes
- [x] 1.6 Drop `cut_text` from `crates/board-wasm/src/lib.rs` and `file::cut_text` from `crates/board-wasm/src/file.rs`, and call `copyText()` in the cut handler of `src/app/board/gateway.ts`; `npm run build:core`, `npm run typecheck` and `npm run test:core` pass

## 2. Duplicate and copy through the UI

- [x] 2.1 Write the failing tests of `clipboard` › `Duplicating the selection` in `e2e/clipboard.spec.ts`: "A copy of a Crew brings its avatars", "A copy of a Turf brings its Crews and their avatars", "A shape selected with its container is copied once", "A copied Base keeps its whole tree beside the Bases it would overlap"; run `npx playwright test e2e/clipboard.spec.ts --project=chromium -g "Duplicating the selection"` (on a port of your own if 5173 serves another checkout) and see them fail
- [x] 2.2 Make those four tests pass with the core of section 1, and rerun them red-free together with the existing scenarios of the same requirement
- [x] 2.3 Write the failing tests of `clipboard` › `Copying and cutting shapes`: "Copying a Crew copies its avatars", "Copying a Turf copies its whole tree", "A copy and a cut of the same selection carry the same shapes"; run them and see them fail
- [x] 2.4 Make those three tests pass with the copy of section 1, and check that "Copying a Base copies its members", "A copy holds only the groups whose children are all inside it" and "A cut shape of a group normalizes the group" still pass unchanged
- [x] 2.5 Rewrite the two tests of `e2e/clipboard.spec.ts` that state the old reach ("A copy of a Base copies its direct children and not what those children contain", "A copy of a Turf copies the Turf alone") as the tests of the whole tree, under a describe name that states the new reach (spec `clipboard`, design D7); `npx playwright test e2e/clipboard.spec.ts --project=chromium` passes

## 3. Paste through the UI

- [x] 3.1 Write the failing tests of `clipboard` › `Pasting shapes` in `e2e/clipboard.spec.ts`: "Pasting a Turf brings its Crews and their avatars" (also checks the center of the pasted tree under the pointer and the selection), "A copy with an unknown parent joins the container under its center" and "A copy whose parent comes after it is pasted without it", the last two with `pasteText` and a hand-built version-1 text of `e2e/helpers/clipboard.ts`; run them and see them fail
- [x] 3.2 Make those three tests pass with sections 1 and 2, and check that "Paste works from another document", "A pasted Base is placed beside the Bases it would overlap" and "A pasted nested group keeps the nesting" still pass unchanged
- [x] 3.3 Write and pass "A copy written by an older build is pasted with its parents" with a version-1 text that holds a Turf, a bar and an avatar and no group, and confirm the clipboard text of a copy still carries the mark and the version 1 (`crates/board-file/tests/clipboard.rs` unchanged)

## 4. A resize scales the whole tree

- [x] 4.1 Add the failing `cargo test` cases of `crates/board-core/src/resize.rs` (or a new module) for scaling a subtree: a container's descendant at depth two takes both factors, a non-resizable descendant keeps its box and scales its center, and a descendant at its minimum keeps the minimum with its scaled center
- [x] 4.2 Add the failing `cargo test` cases of the editor resize: resizing a Turf scales its bar and its avatar, the entry of the gesture holds every scaled shape, Escape restores them, and a resize with the setting off moves none of them; implement the snapshot of the subtree, the flat walk with the gesture's factors and the clamps of design D4 in `crates/board-core/src/editor_resize.rs`; `npm run test:core` passes
- [x] 4.3 Write the failing tests of `shape-resize` › `The shapes a container holds are scaled with it` in `e2e/shape-resize.spec.ts`: rename the describe block of the old requirement, turn "A grandchild keeps its size and place" into "A grandchild scales with its container" (spec changed, design D7), and add "Resizing a Turf scales its Crews and moves their avatars" and "A Crew resized alone scales its avatars"; run `npx playwright test e2e/shape-resize.spec.ts --project=chromium` and see the new ones fail
- [x] 4.4 Make those tests pass and check that "Members grow with the Base", "Members keep their position relative to the Base", "Shrinking the Base shrinks its members", "An avatar keeps its size and follows by its center", "A member stops at its minimum size", "Members of another Base do not move" and "The members scale with the snapped box" pass unchanged
- [x] 4.5 Write and pass the tests of `shape-resize` › `The member scaling is a document setting` ("With the setting off a resized Turf leaves its tree still") and of `shape-resize` › `Escape cancels a resize` ("Escape restores a Turf and its tree")
- [x] 4.6 Write and pass "The name box follows an avatar scaled by a Turf" of `shape-resize` › `The text box of a shape scales with the shape`, and check that the four other scenarios of that requirement pass unchanged
- [x] 4.7 Run the tests of `base-non-overlap` and confirm that the Base cases of `base-resize` pass unchanged: `npx playwright test e2e/base-non-overlap.spec.ts --project=chromium` and the `shape-resize` Base scenarios

## 5. Same width and same height

- [ ] 5.1 Write the failing test "Same width on a Turf scales its Crews" of `selection-composition` › `Same width and same height copy one side of the reference` in `e2e/selection-composition.spec.ts`; run it and see it fail
- [ ] 5.2 Scale the subtree of every container in `apply_target` and `footprint_at` of `crates/board-core/src/editor_compose.rs` (design D5); the test passes and every other scenario of the requirement still passes

## 6. Save and open

- [ ] 6.1 Write the failing test "A copied nested tree survives a save and an open" of `document-file` › `Opening a document in a new window` in `e2e/document-file.spec.ts`, using `e2e/helpers/files.ts`; run it and see it fail
- [ ] 6.2 Make it pass with the placement of the copies and the parents the file already carries, and check that `npm run test:core` still passes the codec tests without any change to `board-file`

## 7. Undo and redo of every command

- [ ] 7.1 Write and pass the tests of `undo-redo` › `Duplicating, pasting and cutting are undo steps`: "Undo of a duplicate of a Turf removes its whole tree", "Undo of a paste of a Turf removes its whole tree", "Undo of a cut of a Turf brings its whole tree back with the same ids", "Redo of a paste of a Turf gives the same tree back"
- [ ] 7.2 Write and pass the tests of `undo-redo` › `Editing text and resizing are undo steps` ("A nested resize is one step", "Redo restores the scaled tree") and of `undo-redo` › `Canceled gestures leave no step` ("A canceled Turf resize restores its tree")
- [ ] 7.3 Run `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and check that the four older duplicate, paste, cut and resize scenarios of those requirements still pass unchanged

## 8. Whole suite and fixtures

- [ ] 8.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and `npm run test:unit`; all pass with no warning
- [ ] 8.2 Run `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`; regenerate only a recorded scenario whose behavior this change legitimately alters, with `UPDATE_FIXTURES=1` and `-g "<scenario>"`, and commit the diff with the reason
- [ ] 8.3 Run the whole `npm run test:e2e` (on a port of your own if 5173 serves another checkout) and check that no other test changed

## 9. Decision record and review

- [ ] 9.1 Write `docs/decisions/0029-nested-copy-resize.md` (the subtree copy, the sanitized pasted parent, the flat scaling with the gesture's factors and its minimum convention, nothing shell-dependent) and add its row to `docs/decisions/README.md`
- [ ] 9.2 Re-run `openspec validate nested-copy-resize`, read `git diff main --stat`, and commit the whole change in Conventional Commits

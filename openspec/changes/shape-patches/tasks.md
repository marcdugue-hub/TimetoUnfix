# Tasks

Working rules for this change:

- Branch `change/shape-patches` (created by the coordinator). Conventional Commits; strict TDD as in `AGENTS.md` and `.agents/skills/opencode-batch/scripts/tdd-protocol.md`: each test commit alone with its `Red:` line, each implementation commit alone with its `Green:` line.
- Test names are `<Requirement> › <Scenario>` exactly as in the delta specs (Rust: the full name in a doc line and a snake-case function name, as in `crates/board-core/tests/author_seed.rs`).
- Native tests go in `crates/board-core/tests/shape_patches.rs` (one file, `mod common;`) unless said otherwise; e2e tests in `e2e/shape-patches.spec.ts` (two pages of one context, patches handed with `page.evaluate`, no server). Run one Rust test file with `bash scripts/cargo.sh test -p board-core --test shape_patches <filter>`, one e2e file with `npx playwright test e2e/shape-patches.spec.ts --project=chromium -g "<name>"`.
- The spike's `Input::RemoteShapes`, `src/app/collab/` and `crates/board-server` are not touched (design D9); `e2e/live-sync.spec.ts` must keep passing.

## 1. Skeleton (no behavior)

- [x] 1.1 Add `crates/board-model/src/patch.rs` with `Patch`, `PatchOp` (every variant of design D2), `DocumentState` for `properties`, `PATCH_VERSION = 1`, serde attributes of D2 and `tsify` under `ts`; add `patch: Option<Patch>` to `Delta` (always `None`), `Input::RemotePatch { patch, seq, t }` (a no-op arm), and the hook functions `patches()` (returns `[]`) and `applyPatch(patch, seq)` (sends the input) through `BoardGateway`; verify `npm run build:core`, `npm run typecheck`, `npm run test:core` and `npm run test:unit` pass unchanged

## 2. Wire format (requirement "A patch has a versioned wire format")

- [x] 2.1 Write the failing test `A patch has a versioned wire format › A patch written and read back is the same patch` (a hand-built patch holding one operation of each variant, written with `serde_json` and read back; asserts equality, `"v":1`, every `op` tag of D2; plus the session part: creating a Post-it, grouping, creating a page and setting the document colours gives a non-empty patch) (`bash scripts/cargo.sh test -p board-core --test shape_patches versioned`, expected failure: the session's delta has no patch, `assert!(patch.is_some())` fails)
- [x] 2.2 Implement the `History` outbox (`record`, `record_on`, `record_unpaged`, `undo`, `redo`, `amend_last`, `clear`) and `patch::build` for `Create`, `Delete`, `Modify`, `Reorder`, `Groups`, `PageShape` and the page operations, reading the current document (design D3), and fill `Delta.patch` at the end of `take_delta`; verify 2.1 passes and `npm run test:core` stays green

## 3. Patch of a step (requirement "A recorded step gives a patch")

- [x] 3.1 Write the failing tests `A recorded step gives a patch › A drag gives one patch with the shape after`, `› A canceled drag gives no patch`, `› A created shape carries its place in the paint order` and `› Moving a Base gives the Base and its members` (native, `bash scripts/cargo.sh test -p board-core --test shape_patches recorded_step`, expected failure: author missing or `index` missing, or an extra operation, whichever 2.2 left)
- [x] 3.2 Implement what they need (author seed and base version on the patch, `index` for created and restored shapes, one operation per key, order of the operations of D3); verify the command passes
- [x] 3.3 Write the failing tests `A recorded step gives a patch › A setting gives a patch and no step` and `› Switching the page gives no patch` (native, same command with filter `step_gives`, expected failure: no `settings` operation in the patch of the grid switch)
- [x] 3.4 Implement the document-level snapshot of design D4 (`settings`, `properties`, `documentColors`, `slides`; skipped for `PointerMove` and `Wheel`); verify the command passes
- [x] 3.5 Write the e2e test `A recorded step gives a patch › A drag gives one patch with the shape after` in `e2e/shape-patches.spec.ts` (page opened with `authorSeed=ab`, real mouse drag, `patches()` read through the hook; `npx playwright test e2e/shape-patches.spec.ts --project=chromium -g "A drag gives one patch"`, expected failure: `patches()` returns `[]`)
- [x] 3.6 Implement the hook's `patches()` (collects `delta.patch` since the last seed or `clearLog`); verify the e2e test passes

## 4. Remote apply (requirement "A remote patch applies without history")

- [x] 4.1 Write the failing native tests `A remote patch applies without history › A remote change of a parked page is drawn when the page is entered`, `› A remote patch applies no rule`, `› A remote delete leaves the selection` and `› The next own patch carries the base version`, and `A patch has a versioned wire format › A patch of another version is ignored` (applies a version 2 patch that puts a Post-it, asserts the board unchanged and no patch, then the same `put` at version 1 as the control that proves the input is wired, asserted applied; `bash scripts/cargo.sh test -p board-core --test shape_patches remote_patch`, expected failure: the board is unchanged after the remote patch)
- [x] 4.2 Implement `patch::apply_op` on `Document` (shape, group, page and document operations of design D6, page-addressed) and the editor arm of `Input::RemotePatch` (version check, base version, dirty and order, selection, `take_delta`); verify the command passes
- [x] 4.3 Write the e2e test `A remote patch applies without history › A remote move is drawn on the other page` (two pages, real drag on the first, `applyPatch` on the second, read the drawn position of the Post-it on the second and its undo button disabled; expected failure: the Post-it is drawn at its old position)
- [x] 4.4 Implement what remains for it (hook wiring, gateway apply of the delta); verify the e2e test passes

## 5. Remote change during a gesture (requirement "A remote change of a shape under a gesture waits for its end")

- [x] 5.1 Write the failing native tests `A remote change of a shape under a gesture waits for its end › My drag is the last writer`, `› A remote change wins at the end of a canceled drag`, `› A remote change of another shape applies during my drag` and `› A remote change of the text being edited waits for the end of the edit` (`bash scripts/cargo.sh test -p board-core --test shape_patches under_a_gesture`, expected failure: the remote position shows during the drag, or the remote put is lost after a cancel)
- [x] 5.2 Implement the held ids, the deferred list and its settlement at the end of the gesture (design D7); verify the command passes

## 6. Undo and redo (requirements "Undo and redo give a patch", "A remote patch is never an undo step" of `undo-redo`)

- [x] 6.1 Write the failing native tests `Undo and redo give a patch › Undo of a creation gives a delete`, `› Redo of a creation puts the shape back at its place`, `› Undo of a step of another page names that page` and `› Undo of a change of a shape another participant deleted gives no put`, and `A remote patch is never an undo step › A remote patch keeps the redo stack` (`bash scripts/cargo.sh test -p board-core --test shape_patches undo`, expected failure: a missing `index` on the redo, a wrong page, or a `put` of the deleted Post-it, whichever 2.2 and 4.2 left; if all already pass, say so in the commit and keep the tests as regression guards)
- [x] 6.2 Implement what they need in `patch::build` (page of the stamped entry, presence check after the apply); verify the command passes
- [x] 6.3 Write the e2e test `A remote patch is never an undo step › Undo after a remote patch takes back the own step only` (two pages exchanging patches both ways, real creation from the palette on each, Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z on the first; this is the undo/redo e2e coverage of the change; expected failure: the Base stays on the second page after the undo, until the hand-off of undo patches works)
- [x] 6.4 Implement what remains for it; verify the e2e test passes

## 7. Commands per shape (requirement "The step of a command is recorded shape by shape" of `agent-commands`)

- [x] 7.1 Write the failing native tests `The step of a command is recorded shape by shape › The patch of a command names only the shapes it changed`, `› Undo of a command keeps a shape another participant created` and `› Undo and redo of a command give back the paint order` in `crates/board-core/tests/commands_undo.rs` (`bash scripts/cargo.sh test -p board-core --test commands_undo shape_by_shape`, expected failure: the undo removes the remote Post-it, `PageShapes` restoring the whole list)
- [x] 7.2 Implement design D5 in `record_command` (Delete, Modify, Create, Reorder from the simulated id list) and remove `Op::PageShapes` with its arms; verify the command passes, then `npm run test:core` (the command fixtures and `commands_undo.rs` stay green)

## 8. Pages (requirement "Page operations travel as patch operations" of `pages`)

- [ ] 8.1 Write the failing native tests `Page operations travel as patch operations › A duplicated page is one operation with its content`, `› A remote created page does not become current`, `› A remote rename, move and background change the page list` and `› A remote deletion of the current page shows the previous one` in `crates/board-core/tests/shape_patches.rs` (filter `page_operations`, expected failure: the current page changes on a remote creation, or the remote deletion leaves an index out of range)
- [ ] 8.2 Implement the page operations of `apply_op` and the editor's handling of the current page (design D6, step 3); verify the command passes

## 9. Round trip (requirement "The patches of a session rebuild its document")

- [ ] 9.1 Move the fixture loader of `crates/board-core/tests/replay.rs` into `tests/common` (refactor, no behavior); verify `bash scripts/cargo.sh test -p board-core --test replay` passes
- [ ] 9.2 Write the failing test `The patches of a session rebuild its document › Each parity session rebuilds its document natively` with the `content` helper of design D8 (`bash scripts/cargo.sh test -p board-core --test shape_patches rebuilds`, expected failure: the content differs for the first fixture whose session the earlier tasks do not cover yet, named in the message; if none differs, write the commit's `Red:` line from a run before 9.1's loader is used, or say in the commit that the property already holds)
- [ ] 9.3 Implement the fixes the round trip shows; verify the command passes
- [ ] 9.4 Write the failing e2e test `The patches of a session rebuild its document › Each parity session rebuilds its document in Chromium` in `e2e/replay-fixtures.spec.ts` (the content folding helper in `e2e/helpers`; `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "rebuilds its document in Chromium"`, expected failure: the content after applying the patches differs, or `applyPatch` was not wired for a variant)
- [ ] 9.5 Implement what remains; verify the e2e test passes

## 10. Decision record and gate

- [ ] 10.1 Write `docs/decisions/NNNN-shape-patches.md` (next free number, 0104 when proposed): the wire format, the outbox, the deferral rule, the removal of `PageShapes`, and what `sync-server` inherits (design D9); add its row to `docs/decisions/README.md`
- [ ] 10.2 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/shape-patches.spec.ts e2e/replay-fixtures.spec.ts e2e/live-sync.spec.ts --project=chromium`, then the full `npm run test:e2e`; all green, no test skipped or weakened

## Workflow follow-up

- The coordinator reviews, merges by pull request, and archives the change (`openspec archive shape-patches`).

# Tasks

Working rules for this change:

- Branch `change/shape-lock` (created by the coordinator). Conventional Commits; strict TDD as in `AGENTS.md` and `.agents/skills/opencode-batch/scripts/tdd-protocol.md`: each test commit alone with its `Red:` line, each implementation commit alone with its `Green:` line.
- Test names are `<Requirement> › <Scenario>` exactly as in the delta specs (Rust: the full name in a doc line and a snake-case function name).
- Native tests go in `crates/board-core/tests/shape_lock.rs` (run with `bash scripts/cargo.sh test -p board-core --test shape_lock <filter>`), file codec tests in the existing tests of `crates/board-file`, e2e tests in `e2e/shape-lock.spec.ts` (run with `npx playwright test e2e/shape-lock.spec.ts --project=chromium -g "<name>"`) unless a task names another file.

## 1. Skeleton (no behavior)

- [x] 1.1 Add `Shape.locked: bool` to `board-model` (serde default, `skip_serializing_if = "is_false"`, `tsify(optional)`, plain `bool` deserialisation for now), `Input::SetLocked { locked: Option<bool>, t }` as a no-op arm, `crates/board-core/src/lock.rs` with `editable` returning its input and `guard` changing nothing, and `Editor::record_step` delegating to the history unchanged; verify `npm run build:core`, `npm run typecheck`, `npm run test:core` and `npm run test:unit` pass unchanged

## 2. The lock command (requirement "The selection is locked and unlocked with one command" of `shape-lock`)

- [ ] 2.1 Write the failing native tests `The selection is locked and unlocked with one command › The shortcut locks the selected Post-it`, `› The shortcut unlocks a locked selection`, `› A mixed selection is locked whole` and `› The shortcut does nothing with no selection`, driving `Input::SetLocked { locked: None }` (filter `locked_and_unlocked`, expected failure: the Post-it's `locked` is still false)
- [x] 2.2 Implement `SetLocked` (toggle and set, groups give their elements, one `Modify` per changed element, no step when nothing changes, refused while editing or during a gesture) and the selection's `lockState` in the delta (design D3); verify the command passes
- [ ] 2.3 Write the failing e2e tests `The selection is locked and unlocked with one command › The shortcut locks the selected Post-it`, `› The shortcut unlocks a locked selection`, `› A mixed selection is locked whole` and `› The shortcut does nothing with no selection` (real Cmd/Ctrl+Shift+L, lock read through the hook, padlock read by its test id; expected failure: the Post-it is not locked, the key has no binding)
- [x] 2.4 Implement the `lock` binding of `key-bindings.ts`, the gateway call and the padlock in an interface layer of `scene.ts` (16 screen pixels, top right corner, no press, named by `lock.locked`), with the glyphs `assets/pictos/ui-lock.svg` and `ui-unlock.svg` (Lucide `lock`, `lock-open`, ISC) listed in `assets/pictos/README.md` and `assets/README.md`; verify the e2e tests pass

## 3. No change to a locked element (requirement "A locked element is selected but not changed" of `board-interaction`)

- [ ] 3.1 Write the failing native tests `A locked element is selected but not changed › A drag on a locked Post-it moves nothing`, `› A drag of a mixed selection moves the unlocked elements only`, `› A locked member stays when its Base moves` and `› The arrow keys leave a locked element` (pointer and key inputs; filter `not_changed`, expected failure: the locked Post-it moved)
- [x] 3.2 Implement the filter of the move set, of the members a moved Base carries and of the arrow keys (design D2, layer 1); verify the command passes
- [ ] 3.3 Write the failing native tests `A locked element is selected but not changed › A locked shape has no handle`, `› A double press opens no text of a locked Post-it`, `› Delete leaves a locked element` and `› A locked element keeps its place in the paint order` (filter `not_changed`, expected failure: the resize changed the Crew, or the text opened, or the Post-it was deleted, or it moved in the paint order)
- [x] 3.4 Implement the filters of the handles (resize, rotation, connector ends), of the text open, of `DeleteSelection`, of `Arrange`, and of the style, composition and group inputs listed in design D2; verify the command passes
- [ ] 3.5 Write the failing native sweep test `A locked element is selected but not changed › A selection of locked elements gives no step to any command` (a locked Post-it, Crew, Base, connector and frame selected; each style, composition, group, stacking and delete input of design D2 in turn; asserts every record and the paint order unchanged and no step; filter `sweep`, expected failure: the first input still unfiltered changes a record, named in the message; if 3.4 left none, write the `Red:` line from a run against a guard disabled by the test's own control case and say so in the commit)
- [x] 3.6 Implement `lock::guard` in `Editor::record_step` and route every user step of the input arms through `record_step` (not undo, redo, remote patches, `record_command`); verify the command passes and `npm run test:core` stays green (parity fixtures unchanged)
- [x] 3.7 Write the failing e2e tests `A locked element is selected but not changed › A drag on a locked Post-it moves nothing`, `› A drag of a mixed selection moves the unlocked elements only`, `› A locked shape has no handle`, `› A double press opens no text of a locked Post-it`, `› Delete leaves a locked element`, `› The arrow keys leave a locked element`, `› A locked member stays when its Base moves` and `› A locked element keeps its place in the paint order` (real mouse and keys; expected failure: the page still draws the handles of the locked Crew, or any behavior the core of 3.2–3.6 does not yet reach in the page)
- [x] 3.8 Implement what remains in the page (no handles drawn for a locked element, no text overlay opened); verify the e2e tests pass

## 4. Toolbars and context menu (requirements "The shape toolbar holds the lock button" of `shape-toolbar`, "A locked element shows no style toolbar" of `shape-lock`, "The selection has a context menu with the four commands" of `stacking-order`)

- [x] 4.1 Write the failing e2e tests `The shape toolbar holds the lock button › The lock button locks the Crew` and `› The unlock button gives the whole toolbar back`, and `A locked element shows no style toolbar › A locked Post-it shows no toolbar` (expected failure: no element `shape-toolbar-lock`, and the Post-it toolbar is shown for the locked Post-it)
- [x] 4.2 Implement the lock button of `ShapeToolbar.tsx` (divider, button, Unlock alone for a locked shape) and the hiding of the style toolbars in `BoardPage.tsx` (design D4); verify the e2e tests pass
- [x] 4.3 Update the existing e2e test `The selection has a context menu with the four commands › A right click on the selection opens the menu` to the modified scenario (the Lock item follows the four), and write the failing e2e tests `The selection has a context menu with the four commands › The lock item reads Unlock on a locked selection` and `The selection is locked and unlocked with one command › A connector and a frame are locked from the context menu` (expected failure: the menu holds four items only)
- [x] 4.4 Implement the lock item in `stack-menu.ts` (label from `lockState`, platform shortcut, always enabled) and its choice in the page; verify the e2e tests pass, and `npx playwright test e2e/stacking-order.spec.ts --project=chromium` stays green

## 5. Padlock and copies (requirements "A locked element shows a padlock" and "Copies of a locked element are unlocked" of `shape-lock`)

- [x] 5.1 Write the failing e2e tests `A locked element shows a padlock › The padlock follows the element and the zoom` and `› The padlock is not exported` (expected failure: the padlock's width follows the zoom, or the exported SVG holds it, whichever 2.4 left; if both pass, say so in the commit and keep them as regression guards)
- [x] 5.2 Implement what they need (constant screen size, interface layer only); verify the e2e tests pass
- [x] 5.3 Write the failing native tests `Copies of a locked element are unlocked › A duplicate of a locked Post-it is unlocked` and `› A cut leaves the locked element in place` (filter `copies`, expected failure: the copy is locked)
- [x] 5.4 Implement the clearing of `locked` on every new record of a paste, duplicate and Alt-drag, and the cut through the filter (design D5); verify the command passes
- [x] 5.5 Write the failing e2e tests `Copies of a locked element are unlocked › A duplicate of a locked Post-it is unlocked` and `› A cut leaves the locked element in place` (real shortcuts and clipboard helpers; expected failure, if any, named; else keep them as regression guards and say so in the commit)
- [x] 5.6 Implement what remains; verify the e2e tests pass

## 6. Undo and redo (requirement "Locking and unlocking are undo steps" of `undo-redo`)

- [x] 6.1 Write the failing native tests `Locking and unlocking are undo steps › Undo unlocks and redo locks again`, `› Locking a selection of three elements is one step` and `› Undo goes back past a lock` (filter `undo`, expected failure: the undo of 2.2's step leaves the lock if recorded outside `record_step`, or the guard blocks the undo of the drag; if all pass, say so and keep them)
- [x] 6.2 Implement what they need (undo and redo bypass the guard); verify the command passes
- [x] 6.3 Write the failing e2e tests `Locking and unlocking are undo steps › Undo unlocks and redo locks again` and `› Undo goes back past a lock` (real Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z, then a real drag; this is the undo/redo e2e coverage of the new gesture), and `› The lock step gives a patch with the field` in `e2e/shape-lock.spec.ts` (two pages of one context, patches handed through the hook as in `e2e/shape-patches.spec.ts`; expected failure: the second page draws no padlock until the padlock follows remote records)
- [x] 6.4 Implement what remains; verify the e2e tests pass

## 7. File (requirement "The lock of an element travels in the file" of `document-file`)

- [x] 7.1 Write the failing codec tests `The lock of an element travels in the file › An unlocked element writes no lock field` and `› A lock that is not a boolean reads as unlocked` in `crates/board-file` (expected failure: `"locked": "yes"` refuses the file)
- [x] 7.2 Implement the lenient deserialisation of `locked` (design D1); verify `npm run test:core`
- [x] 7.3 Write the failing e2e tests `The lock of an element travels in the file › A lock survives a save and an open` and `› An older file opens unlocked` in `e2e/shape-lock.spec.ts` (real Save and Open through `e2e/helpers/files.ts`; expected failure: the opened connector or frame shows no padlock, if the padlock does not cover every kind yet; otherwise keep as regression guards and say so)
- [x] 7.4 Implement what remains; verify the e2e tests pass

## 8. Help and languages (requirements "The Shortcuts tab lists the commands in groups" of `help-dialog`, "The lock is named in both languages" of `i18n`)

- [x] 8.1 Write the failing Vitest test in `src/app/help/shortcuts.test.ts` and the e2e test `The Shortcuts tab lists the commands in groups › The Selection group lists the lock shortcut` in the existing Help e2e file (expected failure: no row `lock`)
- [x] 8.2 Implement the `lock` row of `shortcuts.ts` and `help.shortcut.lock` in `fr` and `en`; verify both tests and the existing Help tests pass
- [x] 8.3 Write the failing e2e tests `The lock is named in both languages › The lock is named in French` and `› The lock is named in English` (expected failure: the French labels are missing, if 2.4 and 4.x used English literals; otherwise keep as regression guards and say so)
- [x] 8.4 Implement the keys `lock.lock`, `lock.unlock`, `lock.locked` in `src/i18n` (fr, en) and use them everywhere; verify the e2e tests and `npm run test:unit` pass

## 9. Desktop (requirement "The lock works in the desktop app" of `shape-lock`)

- [ ] 9.1 Write the failing desktop test `The lock works in the desktop app › A shape locked in the desktop app stays locked after a save and an open` in `e2e-desktop/` (dialogs stubbed by `e2e-desktop/helpers/dialogs.ts`; `npm run build && npm run test:desktop -- -g "stays locked"`; expected failure: named from the run, or kept as a regression guard if every part already works, said in the commit)
- [ ] 9.2 Implement what remains, if anything; verify `npm run test:desktop` passes

## 10. Closing

- [ ] 10.1 Write the decision record `docs/decisions/NNNN-shape-lock.md` (next free number) with design D1–D7 and the open choice of D6, and add its row to `docs/decisions/README.md`
- [ ] 10.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, the full `npm run test:e2e` and `npm run test:desktop`; all green

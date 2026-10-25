# Tasks

The tests of a scenario that a modified requirement keeps already exist under the same name (`<Requirement> › <Scenario>`), so no new failing test is written for them; the tasks below write the failing test of every new scenario and of every scenario whose expectation changes, then keep the existing tests green. One gesture is one undo step, and every gesture this change adds has its undo and redo covered below.

## 1. The groups in the model, and their ids

- [ ] 1.1 Write the failing Rust tests in `crates/board-model/src/lib.rs` for `GroupId`, `Group`, `Shape.group`, `Document.groups` and `Fragment.groups`: a shape and a document with no group write neither `group` nor `groups`, a group and a shape that points to it round-trip exactly, a nested group keeps its parent, an absent `groups` field reads as no group, and a fragment with no group writes no `groups` field; run `npm run test:core` and watch them fail
- [ ] 1.2 Write the failing Rust tests in `crates/board-core/src/ids.rs` for `issue_group_id`: it issues `group-0`, shares the counter with shape ids, skips an id already held by a group or a shape, and the same document and inputs give the same ids; run `npm run test:core` and watch them fail
- [ ] 1.3 Implement the fields, `GroupId`, `Group` and `issue_group_id` (design D1), with `#[serde(default, skip_serializing_if = …)]` everywhere the field is optional; run `npm run test:core` until 1.1 and 1.2 pass and `npm run lint:rust` stays clean

## 2. The unit of the selection, the level of a click and normalization

- [ ] 2.1 Write the failing Rust tests in a new `crates/board-core/src/groups.rs` (module `tests`) for the pure rules: `chain`, `shapes_of`, `outermost`, `unit`, `units`; the level rule of a click (outermost by default, one level down when the selection equals a group of the chain, the shape alone at the last level, a nested group, a multi-selection that contains the whole group); and `normalize` (a shape pointing to an unknown group, an unknown parent, a cycle of two and of three groups, a group of one child promoted to its parent, an empty group removed, a cascade of two groups, idempotence); run `npm run test:core` and watch the module fail to compile
- [ ] 2.2 Implement `groups.rs` (design D2, D3); run `npm run test:core` until 2.1 passes and `cargo clippy` stays clean

## 3. The Group and Ungroup commands, one history entry each

- [ ] 3.1 Write the failing Rust tests in `crates/board-core/src/history.rs` and `editor_tests.rs` for `Op::Groups`: an undo restores the group list and redo restores it exactly, `Entry::between_with_groups` records one `Groups` and one `Modify` per changed shape, and an entry that changes no shape still records; run `npm run test:core` and watch them fail
- [ ] 3.2 Write the failing Rust tests in `crates/board-core/src/editor_tests.rs` for the `GroupUnits` and `UngroupUnits` inputs of design D3: two units make one group, existing groups become children, the selection is untouched, fewer than two units records nothing, the Ungroup removes only the outer level, it needs a whole outermost group, undo and redo restore the same ids, and neither runs during a gesture or with a text open; run `npm run test:core` and watch them fail
- [ ] 3.3 Implement `Op::Groups`, `Entry::between_with_groups`, `editor_groups.rs` and the two inputs in `input.rs` / `editor.rs` (design D3, D8); run `npm run test:core` until 3.1 and 3.2 pass

## 4. The group is the unit of the selection

- [ ] 4.1 Write the failing Playwright tests in a new `e2e/groups.spec.ts` for `A group is the unit of the selection`: `A click on a shape of a group selects the whole group`, `A click on a shape outside every group selects the shape alone`, `A click inside an already selected group goes down one level`, `A click at the last level selects the shape alone`, `A click on a shape of an inner group selects the outermost group first`, `A Shift-click adds the whole group at the end of the selection`, `A Shift-click removes the whole group from the selection`, `A rectangle that reaches a shape selects its whole group`, `A region selection of a group is live`, `A group leaves the selection when the rectangle retreats`, `A lasso that reaches a shape selects its whole group` and `A click on empty canvas clears a selected group` (the fixtures seed groups through the document; run one test at a time and watch each fail)
- [ ] 4.2 Make 4.1 pass in the core: expand the hit target to its unit at the press, apply the level selection on release while keeping the drag path, expand Shift-click to the whole outermost group, and expand `touched_by` to units sorted by their box (design D2); rerun the file and the existing `e2e/board-interaction.spec.ts` until both are green

## 5. The dashed outline and the absence of a group's own text and handles

- [ ] 5.1 Write the failing Playwright tests in `e2e/groups.spec.ts` for `A selected group is drawn with one dashed outline`: `A selected group draws one dashed outline around its box`, `Each selected outermost group draws its own dashed outline`, `A dashed outline keeps its width at every zoom`, `A selected group offers no resize handles`, `Enter with a group selected opens nothing`, `A double click inside a group opens the text of the shape under the pointer` and `The toolbar of a single shape is hidden for a group`; watch them fail
- [ ] 5.2 Add `GroupOutline` and `Delta.group_outlines` in `crates/board-core/src/delta.rs` and compute the selected outermost groups in `take_delta`; draw the dashed boxes in `src/app/board/scene.ts` (design D7); run the tests of 5.1 until they pass, and check that the handles of a single descended shape still show

## 6. The composition palette and its two new buttons

- [ ] 6.1 Write the failing Vitest cases in `src/i18n/i18n.test.ts` for `compose.group` and `compose.ungroup`: present in both languages, no empty value, the two differ from each other and from the eight other composition names, and the French values are "Grouper" and "Dégrouper"; run `npm run test:unit` and watch them fail
- [ ] 6.2 Add the two keys to `src/i18n/en.ts` and `src/i18n/fr.ts` and two pictograms `ui-compose-group` / `ui-compose-ungroup` to `src/app/icons/` with their rows in `assets/pictos/README.md` (design D11); run `npm run test:unit` until it passes
- [ ] 6.3 Write the failing Playwright tests in `e2e/selection-composition.spec.ts` for `The composition palette shows for several selected shapes`: `One selected group shows the Ungroup button only`, `The palette shows Group for two units`, `The palette shows Group and Ungroup when a group is selected with another unit` and `Group and Ungroup are named in the language`; update the two scenarios whose count changed (`The eight buttons are in order and named in English`, `The names of the buttons follow the language`) to read the first eight buttons and the Group button after them, and keep every other existing scenario in the file green
- [ ] 6.4 Add `Composition { units, groups }` to `Delta` (design D6), derive the session in `BoardGateway`, give `CompositionSession` its two counts, and render the two buttons in `src/app/CompositionPalette.tsx`; add `groupSelection()` and `ungroupSelection()` to the gateway; run the file until 6.3 passes

## 7. Composition on units

- [ ] 7.1 Write the failing Playwright tests in `e2e/selection-composition.spec.ts` for `The first selected shape is the reference` (`A group is the reference by the box of its shapes`, `A rectangle reads a group from the top-left of its box`), for `Same width and same height copy one side of the reference` (`A group is left as it is by same width and same height`) and for `The alignment commands put one edge or center on the reference` (`Align left moves a whole group to the reference`, `Align top moves every shape of a group by the same offset`, `A Base in a moving group carries its member once`); watch them fail
- [ ] 7.2 Write the failing Rust tests in `crates/board-core/src/compose.rs` and `editor_compose.rs` for the unit plan: the reference is the first unit, a group is one target with one offset, a group is skipped by the two size commands and can be the reference by its box, a member carried by a Base of the moving group moves once, and the non-overlap sweep of a group's Bases stays rigid; watch them fail
- [ ] 7.3 Implement the unit plan and its application (design D5) in `compose.rs` and `editor_compose.rs`; run `npm run test:core` then the Playwright tests of 7.1 until they pass, and keep the existing composition and `base-non-overlap` suites green

## 8. Deleting, cutting, copying and pasting with groups

- [ ] 8.1 Write the failing Playwright tests in `e2e/groups.spec.ts` for `A group keeps at least two children`: `Deleting a shape of a group dissolves a group left with one child`, `Undo of a deletion gives the dissolved group back`, `Cutting a shape of a group dissolves a group left with one child`, `Deleting every shape of a group removes its groups` and `A pasted fragment does not create a group of one child`; watch them fail
- [ ] 8.2 Write the failing Playwright tests in `e2e/clipboard.spec.ts` for `Duplicating the selection` (`A duplicated group gets a new group id`, `A duplicated group is selected as a whole`), `Copying and cutting shapes` (`The copy of a group holds its group`, `A copy holds only the groups whose children are all inside it`, `A cut shape of a group normalizes the group`) and `Pasting shapes` (`A pasted group gets a new group id`, `A pasted nested group keeps the nesting`); watch them fail
- [ ] 8.3 Write the failing Rust tests in `crates/board-file/src/clipboard.rs` and `crates/board-wasm/src/file.rs` for the groups of a fragment: the text holds the groups, a group whose subtree is not fully copied is dropped, a malformed group refuses the whole text, and a copy of a plain shape writes no `groups` field; watch them fail
- [ ] 8.4 Implement the groups of the fragment, their local ids, new ids on paste, the selection of the pasted units and the normalization after delete, cut, paste and duplicate (design D9, D3); run `npm run test:core`, then the Playwright tests of 8.1 and 8.2 and the existing `e2e/clipboard.spec.ts` suites until all pass

## 9. Moving a group

- [ ] 9.1 Write the failing Playwright tests in `e2e/groups.spec.ts` for `Moving a group moves all of its shapes`: `Dragging a group moves every shape of the group`, `A Base in a group carries its members with it`, `A member of a Base in a group is not moved twice`, `Escape puts every shape of the group back`, `Dragging a group is one undo step` and `Selecting a group does not move it`; run them (most fail only before task 4; a failure after it is a bug of the move and is fixed in the core, never in the test)
- [ ] 9.2 Make 9.1 pass: the move of a group is the existing move of a multi-selection, so the fix is in `moving_set` or the selection of task 4 if a shape is missed or moved twice (design D4); keep `e2e/board-interaction.spec.ts` and `e2e/undo-redo.spec.ts` green

## 10. The group gestures are undo steps

- [ ] 10.1 Write the failing Playwright tests in `e2e/undo-redo.spec.ts` for `Grouping, ungrouping and the normalization of the groups are undo steps`: `Undo of a group gives the free shapes back`, `Undo of an ungroup restores the group`, `Undo of a deletion restores the group it dissolved`, `Undo of a cut restores the group it dissolved`, `Undo of a paste removes the pasted groups` and `A group command that does nothing keeps the redo stack`; run the file and watch them fail
- [ ] 10.2 Make the six pass without touching the tests; if one fails, fix the entry of `Op::Groups` or the normalization, never the test (design D8)

## 11. The file keeps the groups

- [ ] 11.1 Write the failing Playwright tests in `e2e/document-file.spec.ts` for `The groups of the document travel in the file`: `A group survives a save and an open`, `A nested group survives a save and an open`, `A document with no group is written as before`, `An older file opens without groups`, `Saving a document with groups is repeatable`, `A shape pointing to an unknown group opens without it`, `A cycle of groups opens dissolved` and `A group with one child opens dissolved`; watch them fail
- [ ] 11.2 Write the failing Rust tests in `crates/board-file/tests/codec.rs` and `crates/board-wasm/src/file.rs` for the round trip of the groups, the absent fields of a document without groups, the repeatable bytes and the normalization at open; watch them fail
- [ ] 11.3 Implement the normalization in `Editor::open`, the README line of the archive (design D10), and check that `check_file` and `open` agree on a file with faulty groups; run `npm run test:core`, then the Playwright tests of 11.1 and the existing `e2e/document-file.spec.ts` until all pass

## 12. Group and Ungroup in the desktop menu

- [ ] 12.1 Write the failing Vitest cases in `electron/menu-template.test.ts`, `electron/keys.test.ts` and `electron/labels.test.ts` for the two commands: ids `group` and `ungroup` after `duplicate` in the Edit menu, accelerators `CmdOrCtrl+G` and `Shift+CmdOrCtrl+G` shown and not registered, the click sends the id, and the words "Group"/"Ungroup" and "Grouper"/"Dégrouper"; run `npm run test:unit` and watch them fail
- [ ] 12.2 Write the failing desktop tests in `e2e-desktop/edit-menu.spec.ts` (or a new `e2e-desktop/groups-menu.spec.ts`) for `Group and Ungroup reach the board from the Edit menu`: `Group and Ungroup from the Edit menu`, `The menu shows the accelerators of Group and Ungroup`, `The French menu names Group and Ungroup` and `A group command from the menu is one undo step`; run `npm run test:desktop` and watch them fail
- [ ] 12.3 Implement `keys.ts`, `labels.ts` and `menu-template.ts` (design D12); run `npm run test:unit` and `npm run test:desktop` until 12.1 and 12.2 pass

## 13. The keys of the group commands in the page

- [ ] 13.1 Write the failing Playwright test in `e2e/groups.spec.ts` for `Grouping the selection`: `Grouping does not ask the browser to find` (the keydown is canceled, as the duplicate and save keys are), together with the scenarios `Grouping two shapes makes one group`, `Grouping keeps the same shapes selected`, `Grouping a group and a shape nests the group`, `A group may mix a Base, its member and a free shape`, `The Group button of the palette creates the group`, `Grouping is one undo step`, `Redo gives the same group back`, `Grouping fewer than two units does nothing` and `Grouping does not change the paint order`, plus the `Ungrouping the selection` scenarios `Ungrouping frees the shapes`, `Ungrouping removes one outer level only`, `Ungrouping needs a whole outermost group`, `The Ungroup button of the palette removes the group`, `Ungrouping is one undo step` and `Ungrouping with nothing to ungroup does nothing`; watch them fail
- [ ] 13.2 Handle `g` with `accel`, with and without Shift, in `Editor::key_down`, cancel the key in `BoardGateway.attach` (design D11), and run the file until the tests of 13.1 pass and the existing `e2e/board-interaction.spec.ts` and `e2e/selection-composition.spec.ts` stay green

## 14. Checks before the apply step ends

- [ ] 14.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and `npm run test:unit` and fix every failure
- [ ] 14.2 Run the new and modified Playwright files one by one (`e2e/groups.spec.ts`, `e2e/board-interaction.spec.ts`, `e2e/selection-composition.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts`) and then the full `npm run test:e2e`; fix every failure without skipping or weakening a test
- [ ] 14.3 Check that the parity fixtures are unchanged (`git status` shows no file under `crates/board-core/tests/fixtures/`), that `src/layering.test.ts` and `crates/board-core/tests/layering.rs` pass with `groups.rs` and `editor_groups.rs`, and that `docs/open-questions.md` needs no update for grouping

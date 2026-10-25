# Tasks

Order: failing tests first for every scenario (Vitest or `cargo test` where no browser is needed, Playwright for what the user does), then the model, the core geometry, the core gestures, the drawing, the gateway and the toolbars, the file and the clipboard, the full checks and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/text-box` (already created; do not switch).

## 1. Branch, icon and the failing unit tests

- [x] 1.1 Verify the branch with `git branch --show-current` (expected `change/text-box`); do not switch.
- [x] 1.2 Add `assets/pictos/ui-text-box-reset.svg` (Lucide `move`, ISC) with its row in `assets/pictos/README.md` and its key in `UI_ICON_KEYS`; run `npm run test:unit` and see the icon key test fail only because the button is not wired yet.
- [x] 1.3 Add the model tests first in `crates/board-model/src/lib.rs`: `a_text_box_is_written_only_when_set` (four numbers under `textBox`, none when absent), `a_text_box_reads_back_number_for_number` (including a fraction above 1 written by hand) and `a_shape_without_a_text_box_writes_no_field`; run `npm run test:core` and see them fail because the field does not exist.
- [x] 1.4 Add the geometry tests first in `crates/board-core/src/textbox.rs` (module declared but empty of implementation): `the_default_box_of_a_label_is_the_area_of_its_kind` (Base `(100, 50, 216, 70)`, horizontal Crew `(4, 2, 400, 40)`, Forum, Turf, vertical Crew, Capability), `the_default_box_of_an_avatar_is_its_field` (`(-38, 24, 96, 10.4)`), `the_frame_of_an_avatar_is_the_union_of_the_disc_and_its_field` (`(-38, 0, 96, 34.4)`), `a_move_keeps_the_size_and_stops_at_each_edge`, `a_resize_stops_at_the_minimum_of_the_box` (24 x 10.4), `a_resize_stops_at_the_edge_of_the_frame`, `a_resize_never_flips`, `shift_and_alt_change_nothing`, `an_avatar_box_resizes_in_width_only`, and `resolve_and_store_are_inverse`; run `npm run test:core` and see them fail.
- [x] 1.5 Add the core gesture tests first in `crates/board-core/src/editor_tests.rs`: `a_click_on_the_text_of_the_selected_shape_selects_its_text_box`, `a_click_on_the_text_of_an_unselected_shape_selects_the_shape`, `a_shift_click_never_selects_the_text_box`, `the_text_box_selection_is_cleared_by_a_press_on_the_shape`, `the_text_box_selection_is_cleared_by_escape_and_by_a_click_on_the_canvas`, `the_text_box_selection_is_cleared_when_the_selection_changes`, `a_text_box_move_is_one_entry`, `a_text_box_move_stops_at_the_edge`, `a_canceled_text_box_move_records_nothing_and_keeps_redo`, `a_text_box_resize_is_one_entry`, `a_canceled_text_box_resize_restores_the_box`, `a_post_it_and_a_free_text_have_no_text_box`, `reset_text_box_removes_the_field_and_records_one_entry`, `reset_text_box_does_nothing_without_a_box_or_for_two_shapes` and `a_text_box_copies_with_the_shape` (the fragment); run `npm run test:core` and see them fail.
- [x] 1.6 Add the codec test first in `crates/board-file/tests/codec.rs`: a document with a moved label box and a moved name box survives a save and an open exactly, and a document with no box is byte for byte the same as before; run `cargo test -p board-file` and see it fail.
- [x] 1.7 Add the Vitest tests first in `src/app/text/area.test.ts`: a stored label box replaces the insets and is multiplied by the size of the shape, a stored avatar box is used in document units, and a shape with no box keeps the default of its kind; run `npm run test:unit` and see them fail.

## 2. Failing Playwright tests for every scenario

- [x] 2.1 Extend the helpers first: `e2e/helpers/editor.ts` gains `textBoxOf(page)` (the drawn `data-text-box` group and its eight handles), `textBoxHandle(page, name)` and the shaped `boxOf` of the drawn label (`letterBox` already exists); the test hook `fit(kind, text, w, h, font?, box?)` takes the box; verify `npm run typecheck` and `npx playwright test e2e/helpers.spec.ts --project=chromium`.
- [x] 2.2 Create `e2e/text-box.spec.ts` with the four tests of `The text box of a shape is an optional field`: `A new shape has no text box`, `A Post-it and a free text carry no text box`, `The document holds the box as four fractions`, `A shape with a text box draws its text there`.
- [x] 2.3 Add to `e2e/text-box.spec.ts` the three tests of `The text box stays inside the shape and keeps a minimum size`: `A moved box stays inside the shape`, `The box keeps a minimum width and a minimum height`, `A resize that leaves the shape stops at the edge`.
- [x] 2.4 Add to `e2e/text-box.spec.ts` the eleven tests of `A click on the text of a single selected shape selects its text box`: `A click on the text of an unselected shape selects the shape`, `A click on the text of the selected shape selects the text box`, `The toolbar of the shape stays while the text box is selected`, `Selecting the text box adds no undo step`, `A shift-click does not select the text box`, `A press on the shape outside the text box moves the shape`, `A click elsewhere clears the text box selection`, `Escape clears the text box selection`, `A double click on the text still edits it`, `Enter still edits the text`, `A click on the name of an avatar selects its text box`.
- [x] 2.5 Add to `e2e/text-box.spec.ts` the five tests of `Dragging inside the text box moves it`: `The text box follows the pointer during the drag`, `The shape does not move with the text box`, `The toolbar hides during the drag and is back after the drop`, `Escape cancels the move of the text box`, `A move of the text box is one undo step`.
- [x] 2.6 Add to `e2e/text-box.spec.ts` the seven tests of `The eight handles resize the text box`: `A corner handle changes both sides`, `An edge handle changes one side`, `The fit follows the resize`, `The shape keeps its size when the box is resized`, `Shift and Alt change nothing`, `Escape cancels the resize and the fit`, `A resize of the text box is one undo step`.
- [x] 2.7 Add to `e2e/text-box.spec.ts` the four tests of `The text is fitted to the text box and never grows the shape`: `The label is fitted to the text box`, `A label larger than the box is cut at the smallest size`, `A text box over the pictogram is allowed`, `An empty label draws nothing`.
- [x] 2.8 Add to `e2e/text-box.spec.ts` the six tests of `The name of an avatar has a text box under its disc`: `The name box moves inside the rectangle of the disc and its field`, `The name is resized in width only`, `The name is cut at the width of its box`, `The clickable box follows the moved name`, `The name moves with its avatar`, `The avatar keeps its size`.
- [x] 2.9 Add to `e2e/text-box.spec.ts` the six tests of `A shape with a text box offers to reset it`: `The Base toolbar shows the reset button only with a text box`, `The Base toolbar resets the text box`, `The shape toolbar resets the text box`, `The avatar toolbar resets the name box`, `The reset button follows the language`, `Resetting is one undo step`.
- [x] 2.10 Add to `e2e/shape-resize.spec.ts` the five tests of `The text box of a shape scales with the shape`: `The label box of a resized Base scales`, `A member's label box scales with its Base`, `The avatar name keeps its place when its Base is resized`, `A shape narrowed keeps its box inside`, `The fit follows the scaled box`.
- [x] 2.11 Add to `e2e/shape-toolbar.spec.ts` the three tests of `The shape toolbar holds the reset text position button`: `The reset button comes after the text color`, `The reset button is shown only with a text box`, `The reset button changes no other field`.
- [x] 2.12 Add to `e2e/document-file.spec.ts` the six tests of `The text box of a shape travels in the file`: `A text box survives a save and an open`, `An avatar name box survives a save and an open`, `A shape with no text box writes no field`, `Resetting removes the text box field`, `A document with no text box is written as before`, `Saving a text box is repeatable`.
- [x] 2.13 Add to `e2e/clipboard.spec.ts` the six tests of `A copy keeps the text box`: `A duplicate keeps the text box`, `The copy holds the text box`, `A pasted shape keeps the text box`, `A copy of a Base member keeps its text box`, `A copy does not change the original`, `A shape with no text box copies as none`.
- [x] 2.14 Add to `e2e/undo-redo.spec.ts` the five tests of `Moving, resizing and resetting a text box are undo steps`: `Selecting the text box is not a step`, `A canceled text box drag keeps the redo stack`, `Undo of a reset gives the text box back`, `Undo of a text box gesture keeps the other fields and the paint order`, `A text box gesture and a shape move are two steps`.
- [x] 2.15 Run the new tests and record that each fails for the expected reason (no `textBox` field, no selection state, no handles, no reset button, no box in the drawing) and not for a missing helper or a bad selector: `npx playwright test e2e/text-box.spec.ts e2e/shape-resize.spec.ts e2e/shape-toolbar.spec.ts e2e/document-file.spec.ts e2e/clipboard.spec.ts e2e/undo-redo.spec.ts --project=chromium`.

## 3. Model: the optional field

- [x] 3.1 Add `TextBox { x, y, w, h }` and `text_box: Option<TextBox>` to `Shape` in `crates/board-model/src/lib.rs` with the serde attributes of design D1; verify the model tests of 1.3 pass.
- [x] 3.2 Add `text_box: None` to every Rust `Shape` literal that builds one (`crates/board-core/src/history.rs`, `ids.rs`, `membership.rs`, `editor_tests.rs`, `crates/board-core/tests/*.rs`, `crates/board-file/tests/*.rs`, `crates/board-wasm/src/file.rs`) and verify `npm run test:core` compiles and runs.
- [x] 3.3 Run `npm run build:core` and check that `textBox` is in the generated TypeScript types; run `npm run typecheck`.

## 4. Core: the geometry, pure and tested

- [x] 4.1 Write `crates/board-core/src/textbox.rs` with `frame`, `default_box`, `resolve`, `store`, `clamp`, `moved` and `resized` (design D2 and D3), reusing `resize::{Handle, Limits, Rect, resized}`; verify the ten tests of 1.4 pass.
- [x] 4.2 Export the module from `crates/board-core/src/lib.rs` and keep it free of any page concern (no string, no color, no i18n); verify `cargo clippy -D warnings`.

## 5. Core: the selection state and the two gestures

- [x] 5.1 Add `text_box: Option<ShapeId>` to `Editor`, reset it in `new`, `seed`, `open` and `replace_session`, and add `Delta.text_box` computed as design D4 says; verify `npm run test:core` still passes.
- [x] 5.2 Route the press of `pointer_down` in the order of design D4: handle of the box, inside the box, then the existing rules, with the box state cleared by any other press; add `MovingTextBox` and `ResizingTextBox` to `Gesture` (a new `crates/board-core/src/editor_text_box.rs`) applying `textbox::moved` and `textbox::resized` from the state at the press, marking the shape dirty, recording one `Op::Modify` at the release, and restoring the box on Escape while keeping the redo stack; verify the gesture tests of 1.5 that do not need the reset.
- [x] 5.3 Select the box on the release of a click, after the existing `register_click`, only when the selection holds exactly the pressed shape, its text is not empty and the press point is inside the resolved text area (the reported extent for an avatar); the box state is cleared by Shift, by a click that changes the selection and by a press on a handle of the shape; verify `a_click_on_the_text_of_the_selected_shape_selects_its_text_box` and the clearing tests.
- [x] 5.4 Clear the box state on Escape in the idle state, keeping the shape selected; verify `the_text_box_selection_is_cleared_by_escape_and_by_a_click_on_the_canvas`.
- [x] 5.5 Add `Input::ResetTextBox { t }` to `crates/board-core/src/input.rs` and its handler in `editor_text_box.rs` (design D7); verify the reset tests of 1.5 and `npm run test:core`.
- [x] 5.6 Make the extent bookkeeping and `name_polygon` read the resolved avatar box (design D5 and D6) so that a moved name is hit where it is drawn and a box change asks for a new measure; verify `npm run test:core` and the avatar tests of `e2e/avatars.spec.ts`.

## 6. Undo and redo

- [x] 6.1 Verify that the two drags and the reset each record exactly one entry, that Escape records none and keeps the redo stack, that the box selection records none, and that undo and redo restores the four numbers without touching the other fields or the paint order; run the core gesture tests and the undo-redo scenarios of 2.14.
- [x] 6.2 Run `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and verify every earlier scenario of the capability still passes.

## 7. Page: the box in the drawing, the fit and the editor

- [x] 7.1 `src/app/text/area.ts`: accept the optional stored box and return the converted rectangle (design D5); verify the Vitest tests of 1.7.
- [x] 7.2 `src/app/board/scene.ts`: pass `s.textBox` to every `textArea` call (`textNodes`, `fitFor`, `extentOf`, `neededHeight`), draw the text in the box, and draw the `data-text-box` outline and the eight `text-box-handle-<name>` handles when `delta.text_box` is true, hidden while a drag runs (design D4 and D5); verify the drawing scenarios of 2.2, 2.6 and 2.7.
- [x] 7.3 `src/app/text/overlay.ts`: carry the optional `textBox` of the open shape in `EditBox` and use it in `place`, `refit` and `commit` (design D5); verify the edit scenarios of 2.4 and 2.8.
- [x] 7.4 `src/app/e2e-hook.ts` and `BoardGateway.fitFor`: the hook's `fit` takes the optional box, so that a scenario can compare the drawn fit with a fresh one in the same box.

## 8. Gateway, toolbars and the icon

- [x] 8.1 `src/app/board/gateway.ts`: expose `textBox: boolean` on `BaseSession`, `ShapeSession` and `AvatarSession` (compared in the "same object" checks), add `resetTextBox()` sending `{ type: 'resetTextBox' }`, and keep it available while the box is selected; run `npm run typecheck`.
- [x] 8.2 `src/app/BaseToolbar.tsx`, `src/app/ShapeToolbar.tsx` and `src/app/AvatarToolbar.tsx`: add the reset button as the last button, after a divider, only when the session has a text box, with the icon, the test id, the name and the tooltip of design D7 and D10; verify the toolbar scenarios of 2.9 and 2.11 and the updated counts of `e2e/base-toolbar.spec.ts` and `e2e/avatars.spec.ts`.
- [x] 8.3 `src/i18n/en.ts` and `src/i18n/fr.ts`: add `textBox.reset` and the missing keys of the icon; verify `npm run test:unit` (dictionaries) and `The reset button follows the language`.
- [x] 8.4 Verify that the three toolbars hide during a text box drag and come back after the drop (design D4), and that a press on the reset button keeps the selection.

## 9. File and clipboard

- [x] 9.1 Run `cargo test -p board-file`: the field travels with no codec code of its own; the codec test of 1.6 passes.
- [x] 9.2 Run the clipboard core test of 1.5 and the six Playwright scenarios of 2.13; the fragment is the shape clone and needs no change.
- [x] 9.3 Run `npx playwright test e2e/document-file.spec.ts --project=chromium` and verify the six scenarios of 2.12 and every earlier scenario of the capability.

## 10. Full checks

- [x] 10.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`.
- [x] 10.2 Run the full `npm run test:e2e` and fix every regression without weakening a test.
- [x] 10.3 Run the parity fixtures unchanged (`npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`) and confirm that no recorded scenario changed; if a session legitimately changes, regenerate only it and explain the diff in the commit (never to make a failing test pass).
- [x] 10.4 Run `npm run build` and, if the machine can, `npm run test:desktop` (the change touches no shell part, so a failure there is a regression elsewhere). Build green. `test:desktop`: 55 passed, 5 skipped, 1 pre-existing failure in `e2e-desktop/undo-menu.spec.ts` "The shortcut is not run twice" (the alignment guides of an earlier change snap the drag from 250 to 245); it predates this change, touches no text box, and is left untouched.

## 11. Commit

- [x] 11.1 Commit locally with a Conventional Commit that names the change and its issue (#53), explaining that the text box is an optional fraction field, that the selection, the move, the resize and the reset are the new gestures, and that the file, the clipboard and the specs changed; never `git push`, never merge, never touch `main`.

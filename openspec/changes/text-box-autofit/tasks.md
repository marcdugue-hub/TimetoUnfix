# Tasks

Order: failing tests first — `cargo test` where no browser is needed, Vitest for the pure page measure, Playwright for what the user does — then the core geometry, the extent bookkeeping, the gestures, the page measure, the undo and redo, the file and the clipboard, the checks and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/text-box-autofit` (already created; do not switch). No model, codec, binding or shell file is expected to change: the auto box is computed, never stored.

## 1. Branch and the failing tests without a browser

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/text-box-autofit`); do not switch it.
- [ ] 1.2 Add the geometry tests first in `crates/board-core/src/textbox.rs` (functions declared but unimplemented): `the_auto_box_hugs_the_letters` (width `mw + 2 * padding`, height `mh + 2 * padding`, inside the default area), `the_auto_box_is_anchored_by_the_alignment` (left at the left edge of the area for a horizontal bar, centred in the area for a Base, a Forum, a Turf, a vertical Crew and an avatar name), `the_auto_box_keeps_the_minimum_size` (a one-letter label is 24 wide and at least 10.4 high), `the_auto_box_is_never_larger_than_the_default_area` (a text wider or higher than the area gives the area), `the_auto_box_does_not_exist_for_a_manual_box_or_an_empty_text` (`None`), `the_first_gesture_stores_the_auto_box` (`store` of the resolved box gives the fractions of the tight box, and back) and `the_auto_box_matches_the_left_of_an_avatar_name` (padding 0, one line, centred under the disc, never wider than 96). Run `npm run test:core` and see them fail because `auto`, `area` and `resolved` do not exist.
- [ ] 1.3 Add the core gesture tests first in `crates/board-core/src/editor_tests.rs`: `a_label_without_a_text_box_gets_an_extent_and_a_tight_box` (select a Governor Crew holding "Ops", report `TextExtent`, read `Delta.text_box` with the tight numbers), `the_extent_of_a_label_is_asked_only_while_it_is_the_only_selected_shape` (a deselected label is not in `Delta.measure`), `the_extent_is_asked_again_when_the_shape_is_resized` (the key holds the width and the height) and `a_move_from_the_tight_box_starts_from_the_tight_box` (the first press seeds `text_box` with the tight fractions, then the drag moves them). Run `npm run test:core` and see them fail.
- [ ] 1.4 Add the Vitest tests first in `src/app/text/measure.test.ts` and `src/app/text/layout.test.ts`: `used_is_the_widest_line_and_the_used_height` (a text that wraps: the width is the widest line, not the whole text and not the box), `used_with_one_line_is_the_letters` and `the_extent_of_a_label_is_the_used_rectangle_of_the_default_area` (a shape with no `textBox` reports it, a shape with one reports nothing). Run `npm run test:unit` and see them fail.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 Extend the helpers first: `e2e/helpers/editor.ts` keeps `textBoxOf(page)` as it is (the group and its `data-x/y/w/h` do not change) and gains `lettersOf(page, id)` used by the auto-box tests; the test hook `fit(kind, text, w, h, font?, box?)` stays as it is (an auto label is fitted like the default area). Verify `npm run typecheck` and `npx playwright test e2e/helpers.spec.ts --project=chromium`.
- [ ] 2.2 Add to `e2e/text-box.spec.ts` the eleven tests of `A shape without a text box hugs its text`: `The box hugs the text after the first edit`, `The box hugs a centred label`, `The box of a vertical bar hugs its text`, `The name of an avatar hugs its name`, `The tight box of every kind can be moved at once`, `The box follows a later text change`, `A manual box stops following the text`, `The reset gives the auto box back`, `The box never exceeds the default area`, `The box follows a resized shape`, `The auto box is not an undo step`. Assert relations, never a pixel width: the box is inside the default area, the letters lie in it, the drawn font size is the one the default area gives.
- [ ] 2.3 Add to `e2e/text-box.spec.ts` the test `A click beside the text selects the shape only` of `A click on the text of a single selected shape selects its text box`, and edit the tests that assume the box fills the area: `The document holds the box as four fractions` (the `x` is compared with the tight box), `A click on the text of the selected shape selects the text box` (the box hugs the letters), `An empty label draws nothing` (no box to select). Write the reason of each edit in the commit message.
- [ ] 2.4 Add to `e2e/avatars.spec.ts` the tests of the name box that follow from the tight default: the name box hugs "Alice" and is narrower than the field, and the existing scenarios of `An avatar has an optional name under its disc` still pass (in particular `A double click on the name opens the field`, `A drag from the name moves the avatar` and `An emptied name is no longer clickable`, which the tight box must keep true).
- [ ] 2.5 Add to `e2e/shape-toolbar.spec.ts` the test `The auto box shows no reset button`, and to `e2e/base-toolbar.spec.ts` the assertion that a Base whose label hugs its text shows fourteen buttons (the scenario `The Base toolbar shows the reset button only with a text box` already covers the appearance after the move).
- [ ] 2.6 Add to `e2e/document-file.spec.ts` the test `An auto label opens hugging its text`, and to `e2e/clipboard.spec.ts` the assertions of `A shape with no text box copies as none` and `A copy does not change the original` (the pasted and the original label are drawn in the box of their text).
- [ ] 2.7 Add to `e2e/rich-text.spec.ts` the test `Leaving the edit mode fits the box to the stored text` of `Text is stored as one string in a Markdown-inspired format`.
- [ ] 2.8 Run the new tests one by one and record that each fails for the expected reason (the box is the default area, no `data-text-box` on the tight numbers, no reset-button change, no tight name box) and not for a missing helper or a bad selector: `npx playwright test e2e/text-box.spec.ts e2e/avatars.spec.ts e2e/shape-toolbar.spec.ts e2e/base-toolbar.spec.ts e2e/document-file.spec.ts e2e/clipboard.spec.ts e2e/rich-text.spec.ts --project=chromium`.

## 3. Core: the geometry of the auto box

- [ ] 3.1 Make `area` public in `crates/board-core/src/textbox.rs` (today's `area_of`) and add `auto`, `resolved` and the `store`/`resolve` pair of design D2; verify the seven tests of 1.2 pass.
- [ ] 3.2 Keep the module free of any page concern (no string, no i18n) and run `cargo clippy -D warnings` through `npm run lint:rust`.

## 4. Core: the extent of a label and the delta

- [ ] 4.1 Extend `Extent` and `settle_extents` (`crates/board-core/src/editor_avatar.rs`) with the width and the height of the shape in the key, the drop rule of design D4, and the request for the only selected label; keep an avatar name asked as today; verify the two extent tests of 1.3.
- [ ] 4.2 Replace `Delta.text_box: bool` with `Option<TextBoxView>` (`crates/board-core/src/delta.rs`, `editor.rs`), computed from `textbox::resolved` with the extent the editor holds, and regenerate the TypeScript types with `npm run build:core`; verify `npm run typecheck` after the page change of 6.
- [ ] 4.3 Add the resolved box as the one helper of the editor (`fn resolved_box`) and use it in `text_box_click`, `press_inside_selected_text_box`, `press_on_text_box_handle` and `name_polygon`; verify the avatar tests of `npm run test:core` and `npx playwright test e2e/avatars.spec.ts --project=chromium`.

## 5. Core: the first gesture and the reset

- [ ] 5.1 Seed `start_moving_text_box` and `press_on_text_box_handle` from the resolved box (design D6), so that the first gesture stores the tight box; verify `a_move_from_the_tight_box_starts_from_the_tight_box` and the five scenarios of `Dragging inside the text box moves it`.
- [ ] 5.2 Verify that `reset_text_box` needs no change (it clears the field and refuses without one) and that it gives the auto box back through `textbox::resolved`; verify the six scenarios of `A shape with a text box offers to reset it`.
- [ ] 5.3 Verify that a press released under 4 screen pixels stores nothing, so that selecting the box keeps it auto; verify `Selecting the text box adds no undo step` and `A click on the text of the selected shape selects the text box`.

## 6. Page: the measure, the report and the drawing

- [ ] 6.1 Add `used` to `DomMeasure` (`src/app/text/measure.ts`) with the line rects of design D3 and `used`/`extentOf` to `TextLayout` and `Scene` (`src/app/text/layout.ts`, `src/app/board/scene.ts`); verify the three Vitest tests of 1.4.
- [ ] 6.2 Verify that `BoardGateway` sends `Input::TextExtent` for the ids of `Delta.measure` with the used rectangle of a label and the natural extent of a name, in the same task (`src/app/board/gateway.ts`); no new command.
- [ ] 6.3 Draw the text box outline and its handles from `Delta.text_box` in `Scene.drawTextBox` (`src/app/board/scene.ts`) instead of `textArea(spec, w, h, s.textBox)`, keeping `data-testid="text-box"` and `data-x/y/w/h`; put the four numbers in the signature so a box that follows the text is redrawn.
- [ ] 6.4 Verify that a label in the auto mode is still drawn in the default area (no change to `Scene.textNodes` and to `TextOverlay`), so that the text does not move when the box tightens; verify `Leaving the edit mode fits the box to the stored text`.

## 7. Undo and redo

- [ ] 7.1 Verify that the auto box adds no step, that the first move or resize of the auto box is one step with its tight seed, that the reset is one step, and that undo and redo give the auto box back without touching the text or the paint order; run `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and the text box scenarios of `e2e/text-box.spec.ts`.
- [ ] 7.2 Verify that Escape during a move or a resize of the tight box restores the tight box and records nothing, and that the redo stack is kept.

## 8. File, clipboard and parity fixtures

- [ ] 8.1 Verify that no `textBox` is written for an auto shape and that an opened shape hugs its text again (the test of 2.6); no codec, model or README change, format version 1.
- [ ] 8.2 Verify that a copy of a shape without a box carries none and that the pasted shape hugs its own text; no clipboard code change, the fragment already carries the shape whole.
- [ ] 8.3 Replay every parity fixture with `cargo test -p board-core --test replay` and `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`; no fixture stores a `textBox` and the auto box is never stored, so no expected document changes. Regenerate nothing; if a fixture changes, stop and explain the diff in the commit rather than hide it.

## 9. Decision record, checks and commit

- [ ] 9.1 Write `docs/decisions/0034-text-box-autofit.md` (context, the auto mode, the measure as data, the tight box and why the text does not move, the delta, the readings of the brief) and add its row to `docs/decisions/README.md`.
- [ ] 9.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`; fix every failure without weakening a test.
- [ ] 9.3 Commit with Conventional Commits, naming the tests edited from the old assumption (the box fills the area) and the reason; the coordinator opens the pull request.

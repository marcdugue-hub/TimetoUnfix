# Tasks

Order: failing tests first — `cargo test` where no browser is needed, Vitest for the pure page geometry, Playwright for what the user does — then the model, the core (mode, effective role, paint order, clamps, commands), the drawing and the text of the page, the toolbar, undo and redo, the file and the clipboard, the decision record, the checks and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/base-marker` (already created; do not switch). If the port 5173 is taken by another checkout, run the dev server of this branch on another port and never stop a process you did not start.

## 1. The branch and the tests without a browser

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/base-marker`); do not switch it.
- [ ] 1.2 Add the definition tests first in `crates/board-model/src/definitions.rs`: `only_the_four_bases_state_a_marker` (the `marker` part is present on the four Base rows and on no other row, its threshold is 96, its size is 64 and its text is plain and placed below), and extend the existing table tests for the new part. Run `npm run test:core` and see them fail because the part does not exist.
- [ ] 1.3 Add the pure tests first in `crates/board-core/src/membership.rs`: `a_marker_is_a_box_under_the_threshold` (95.9 on one side is a marker, 96 on both is not, 40 by 40 is, 200 by 90 is), `the_effective_role_of_a_marker_contains_nothing_and_is_contained`, `the_effective_layer_of_a_marker_is_the_one_of_the_avatars`, `parent_for_never_takes_a_marker_as_parent`, `is_base_is_false_for_a_marker` and `base_owner_still_finds_the_base_of_a_marker`. Run `npm run test:core` and see them fail.
- [ ] 1.4 Add the reorder test first in `crates/board-core/src/history.rs`: `a_reorder_gives_the_former_place_back_on_undo_and_the_new_one_on_redo` (one entry that reorders a shape; undo puts it back at its old index, redo at the new one). Run `npm run test:core` and see it fail.
- [ ] 1.5 Add the Vitest tests first in a new `src/app/board/marker.test.ts`: `the_mode_is_a_box_under_the_threshold_on_either_side` (95.9 is a marker, 96 is not, both sides under is, one side over is not) and `the_name_of_a_marker_is_plain_and_below` (`markerTextSpec` is plain, placed below, one line high and 96 wide). Run `npm run test:unit` and see them fail.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 Extend the helpers first: `e2e/helpers/editor.ts` gains `markerOf(page, id)` (the `data-marker` attribute of the drawn group) and `nameBoxOf(page, id)` (the box of the name drawn below the ring, from `part(page, id, 'label')`). Verify `npm run typecheck` and `npx playwright test e2e/helpers.spec.ts --project=chromium`.
- [ ] 2.2 Add `e2e/base-marker.spec.ts` with the seven tests of `A Base under the threshold is drawn as a marker` (`An empty Base shrunk under the threshold is drawn as a marker`, `The pattern of the type is drawn on the ring`, `The fill of the Base is drawn inside the ring`, `The name of a marker is one plain line under the ring`, `Growing a marker back restores the Base drawing`, `A double click on the name of a marker opens it`, `The name of a marker follows the font and the text colour`), reading the drawing by `data-marker`, `data-part` and the name box, never a pixel.
- [ ] 2.3 Add the four tests of `The mode is a function of the box and nothing is stored` to `e2e/base-marker.spec.ts` (`No field records the mode`, `A duplicated marker is a marker`, `A saved marker opens as a marker`, `A composition command that takes a Base under the threshold makes a marker`), the file ones through `e2e/helpers/files.ts` and the composition one through the composition palette.
- [ ] 2.4 Add the three tests of `A marker plays the role of a member, not of a Base` to `e2e/base-marker.spec.ts` (`A marker is drawn in front of the Bases`, `A marker of an opened document is drawn in front of the Bases`, `A Base grown back stops at contact again`), the second one seeded with `seed` and read with `drawnOrder`.
- [ ] 2.5 Add the three tests of `Resizing a Base across the threshold` to `e2e/base-marker.spec.ts` (`An empty Base goes down to 40 by 40 as a marker`, `A marker cannot regrow over another Base with the rule on`, `With the rule off a marker regrows over another Base`), and the five of `The Base toolbar reduces a Base to a marker and enlarges it back` (`Reduce sets a Base to 64 by 64 around its centre`, `Enlarge gives a marker the default size around its centre`, `Enlarge stops at the threshold over another Base`, `A type change on a marker keeps the marker`, `The fill of a marker is chosen with its toolbar`).
- [ ] 2.6 Add to `e2e/shape-resize.spec.ts` the three tests of `The definition of a kind says whether it can be resized, and its minimum size` (`A Base that holds a shape has a minimum of 96 by 96`, `A Base that holds a Turf stops at 96`, `A composition command stops a Base that holds a shape at 96`).
- [ ] 2.7 Add to `e2e/base-non-overlap.spec.ts` the two tests of `Bases do not overlap by default` (`A marker may overlap another Base`, `A marker adds nothing to the footprint of its Base`).
- [ ] 2.8 Add to `e2e/base-toolbar.spec.ts` the four tests of `Selecting one Base shows its toolbar` (`The toolbar holds the marker button after the text color button`, `A Base that holds a shape shows no marker button`, `A marker offers Enlarge in the same slot`, `The marker button works with the keyboard`).
- [ ] 2.9 Add to `e2e/shape-lifecycle.spec.ts` the seven tests of `The membership of a marker` (`A Base shrunk into a marker takes the container under it as parent`, `A marker dropped on a Base follows it`, `A marker dropped on a Turf follows it`, `A marker dropped on a Crew follows it`, `A marker dropped on a Forum follows it`, `A shape created on a marker belongs to the container below`, `A Base grown back contains again`).
- [ ] 2.10 Add to `e2e/text-box.spec.ts` the three tests of the marker (`A marker keeps the text box of its Base`, `A click on the name of a marker selects no text box`, `A marker offers no reset button`), one in each of the three requirements they belong to.
- [ ] 2.11 Add to `e2e/shape-definitions.spec.ts` the test `Only a kind whose definition says so draws a marker`, to `e2e/shape-definitions.spec.ts` the two drawing tests (`A Base under the threshold is drawn as its marker`, `Crossing the threshold changes no field of a Base`), and to `e2e/shape-icons.spec.ts` the test `A marker draws its house inside the ring`.
- [ ] 2.12 Add to `e2e/undo-redo.spec.ts` the five tests of the two new requirements (`Undo of a resize across the threshold gives the Base its place back`, `Undo of a shrink gives the former parent back`, `A resize across the threshold canceled with Escape adds no step`, `Undo of a reduce gives the Base back`, `Undo of an enlarge gives the marker back`). Undo and redo are a group of their own for the new gestures, as every change that adds one.
- [ ] 2.13 Run the new tests one by one and record that each fails for the expected reason (the marker is not drawn, the size does not move the place in the paint order, the parent is not recomputed, the button does not exist, the threshold does not clamp) and not for a missing helper or a bad selector: `npx playwright test e2e/base-marker.spec.ts e2e/shape-resize.spec.ts e2e/base-non-overlap.spec.ts e2e/base-toolbar.spec.ts e2e/shape-lifecycle.spec.ts e2e/text-box.spec.ts e2e/shape-definitions.spec.ts e2e/shape-icons.spec.ts e2e/undo-redo.spec.ts --project=chromium`.

## 3. Model and definitions

- [ ] 3.1 Add `MarkerSpec` and `ShapeDef.marker` in `crates/board-model/src/definitions.rs` (design D1), fill the four Base rows (threshold 96, size 64, icon share 0.5, the text part of an avatar name), and verify the test of 1.2 with `npm run test:core`.
- [ ] 3.2 Build the binding and fix every call site the new part touches: `npm run build:core`, `npm run typecheck` and `npm run lint:rust`.

## 4. Core: the mode and the effective role

- [ ] 4.1 Add `is_marker`, `effective_role` and `effective_layer` in `crates/board-core/src/membership.rs`, and make `role_of`, `contains`, `contained` and `is_base` read them (design D2); verify the six tests of 1.3 with `npm run test:core`.
- [ ] 4.2 Audit every reader of a role with `grep -rn "role\.\|is_base\|contains(" crates/board-core/src` and make each read the effective one: the hit test and the moving set (`editor.rs`), creation, footprints and the paint index (`editor_lifecycle.rs`), the member clamp and the Base clamp (`editor_resize.rs`), the composition (`editor_compose.rs`, `compose.rs`), the copies that count as a Base (`editor_copy.rs`), the text box (`textbox.rs`, `editor_text_box.rs`); no rule tests a kind key. Verify `npm run test:core` and `npm run lint:rust`.
- [ ] 4.3 Make the footprints skip markers (`footprints()` and the clamp parts) and keep `base_owner` answering the membership question, with a core test that a marker overhanging its Base adds no part to its footprint; verify `npm run test:core`.

## 5. Core: the place in the paint order and the parent at a mode change

- [ ] 5.1 Add `Op::Reorder { id, from, to }` in `crates/board-core/src/history.rs` (apply, undo, the ids it touches) and verify the test of 1.4 with `npm run test:core`.
- [ ] 5.2 Add one function of the core that, for a shape whose mode changed, moves it to the index of its effective layer by the creation rule and recomputes its parent (design D3), and call it at the end of a resize gesture and of a composition command, recording the `Reorder` in the same entry; verify `Undo of a resize across the threshold gives the Base its place back` and `Undo of a shrink gives the former parent back`, and the core tests of `npm run test:core`.
- [ ] 5.3 Normalize the place of the markers in `Editor::open`, before `recompute_parents`, in memory only (design D3.3); verify `A marker of an opened document is drawn in front of the Bases` and that a document without a marker opens with the same paint order as before (`npm run test:core`, and the existing tests of `e2e/document-file.spec.ts`).

## 6. Core: the threshold clamps

- [ ] 6.1 Add the helper that gives a Base that holds at least one shape a minimum of 96 by 96 (design D4), use it in `editor_resize.rs` and in the composition resize of `editor_compose.rs`; verify `A Base that holds a shape has a minimum of 96 by 96`, `A Base that holds a Turf stops at 96` and `A composition command stops a Base that holds a shape at 96`.
- [ ] 6.2 Make the resize clamp of a marker free while its box stays under the threshold, and stop it at the threshold when the Base it becomes would overlap another Base with the rule on; with the rule off nothing stops it. Verify `An empty Base goes down to 40 by 40 as a marker`, `A marker cannot regrow over another Base with the rule on`, `With the rule off a marker regrows over another Base` and the existing tests of `e2e/base-non-overlap.spec.ts` and `e2e/shape-resize.spec.ts`.

## 7. Core: the two commands and the Delta

- [ ] 7.1 Add `reduce_to_marker()` and `enlarge_base()` in `crates/board-core/src/editor_base.rs` with the guard, the size around the centre, the mode change and the one entry (design D6); verify `Reduce sets a Base to 64 by 64 around its centre`, `Enlarge gives a marker the default size around its centre`, `Enlarge stops at the threshold over another Base` and `A type change on a marker keeps the marker`.
- [ ] 7.2 Add `Delta.base_marker: Option<BaseMarkerCommand>` in `crates/board-core/src/delta.rs` (`Reduce` for a Base that holds no shape, `Enlarge` for a marker, none otherwise) and regenerate the TypeScript types with `npm run build:core`; verify `A Base that holds a shape shows no marker button` and `A marker offers Enlarge in the same slot`.

## 8. Core: the hit area and the text box of a marker

- [ ] 8.1 Make the hit test of `editor.rs` read the effective role and, for a marker, the box of the name below (`name_hit`, with the marker text spec); verify `A click on the name of a marker selects no text box`, `A double click on the name of a marker opens it` and the existing tests of `e2e/board-interaction.spec.ts`.
- [ ] 8.2 Make `textbox::spec_of` return the marker text spec for a marker and `textbox::storable` false for it, so that no box is selected, no handle is drawn and no reset is offered, the four numbers staying in the document; verify `A marker keeps the text box of its Base`, `A marker offers no reset button` and `npm run test:core`.

## 9. Page: the drawing of a marker

- [ ] 9.1 Add `markerLayer` to `src/app/board/figure.ts` (the disc of the icon colour and the house at the share of the marker, centered) and the marker branch of `drawShape` in `src/app/board/scene.ts`: the fill layer, the ellipse figure, the marker layer, the name below, and `data-marker="true"` on the group (design D5); verify `An empty Base shrunk under the threshold is drawn as a marker`, `The pattern of the type is drawn on the ring`, `The fill of the Base is drawn inside the ring`, `A marker draws its house inside the ring` and `Growing a marker back restores the Base drawing`.
- [ ] 9.2 Make the page read the mode from one function: `src/app/board/marker.ts` (`isMarker`, `markerTextSpec`) and the marker branch of `textSpecFor` and of the extents in `src/app/text/spec.ts` and `scene.ts`; verify the Vitest tests of 1.5 with `npm run test:unit`.
- [ ] 9.3 Ignore the stored text box of a marker in the scene, the text-box session of the gateway and the extents, so that the name is not the box and the box comes back with the Base (design D5); verify `A click on the name of a marker selects no text box`, `The name of a marker is one plain line under the ring` and the existing tests of `e2e/text-box.spec.ts`.

## 10. Page: the toolbar, the strings and the pictograms

- [ ] 10.1 Add `marker` and `baseMarker` to `BaseSession` in `src/app/board/gateway.ts`, from `Delta.base_marker` and `isMarker`, with the reset button false for a marker; verify `npm run typecheck`.
- [ ] 10.2 Add the button to `src/app/BaseToolbar.tsx` after the text colour button and after a divider, with `data-testid="base-marker"`, the name of the command and one `UiIcon`; add `base.reduceToMarker` and `base.enlarge` to `src/i18n/en.ts` and `fr.ts`; verify `The toolbar holds the marker button after the text color button`, `A marker offers Enlarge in the same slot`, `The marker button works with the keyboard` and `npm run test:unit` (the dictionaries).
- [ ] 10.3 Add the two pictograms `ui-marker-reduce` and `ui-marker-enlarge` to `assets/pictos/` with their row in `assets/pictos/README.md`, and their keys in `src/app/icons/keys.ts`; verify the test of `Every pictogram is declared` in `e2e/shape-icons.spec.ts`.

## 11. Membership of a marker in the page

- [ ] 11.1 Verify the seven tests of `The membership of a marker` after the core work of section 5: the parent taken at the mode change, the four containers, the child of a marker and the Base grown back; run `npx playwright test e2e/shape-lifecycle.spec.ts --project=chromium`.

## 12. Undo and redo

- [ ] 12.1 Verify that one resize across the threshold is one step restoring the box, the place in the paint order and the parent, that Escape cancels it and keeps the redo stack, and that the two toolbar commands are one step each; run `npx playwright test e2e/undo-redo.spec.ts e2e/base-marker.spec.ts --project=chromium`.

## 13. File, clipboard and parity fixtures

- [ ] 13.1 Verify that a marker is written as a Base of its size, that the file holds no mode, that a fresh page draws it as a marker, and that a duplicate and a paste keep it; verify `No field records the mode`, `A saved marker opens as a marker`, `A duplicated marker is a marker`, and extend `e2e/clipboard.spec.ts` with `A pasted marker is a marker` if the duplicate test does not cover the paste.
- [ ] 13.2 Replay every fixture with `cargo test -p board-core --test replay` and `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`; no fixture is regenerated (no recorded session draws a marker). If a fixture legitimately changes, stop and explain the diff in the commit instead of hiding it.

## 14. Decision record, checks and commit

- [ ] 14.1 Write `docs/decisions/0044-base-marker.md` (the mode read from the box and its `marker` part, the reading of the 96 threshold on either side, the effective role and layer in one function, the place in the paint order and the parent at a mode change with the new reorder operation, the threshold clamps, the two commands and their slot, the name below with no text box, the mode exposed for the legend, nothing shell-dependent) and add its row to `docs/decisions/README.md`; if a change of the batch has taken 0044, use the next free number and adjust the file name.
- [ ] 14.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`; fix every failure without weakening a test, and name in the commit any test edited from an older assumption with the reason.
- [ ] 14.3 Commit with Conventional Commits (`feat(base-marker): ...`), the tests edited from the old assumption and the reading of the threshold named in the body; the coordinator opens the pull request.

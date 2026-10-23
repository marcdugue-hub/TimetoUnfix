# Tasks

Order: failing tests first for every scenario (Rust where no browser is needed, Playwright for what the user does), then the model, then the core, then the page. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/base-resize` (already created; do not switch).

## 1. Branch and the failing core tests

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/base-resize`); do not switch.
- [ ] 1.2 Add Rust tests first in `crates/board-core/src/resize.rs`: `scale_box_takes_the_factors_of_the_base`, `a_member_keeps_its_relative_place`, `an_avatar_keeps_its_size_and_scales_its_center`, `a_member_stops_at_its_minimum`, `a_zero_size_base_does_not_divide`. Run `npm run test:core` and see them fail because the scaling functions do not exist.
- [ ] 1.3 Add Rust tests first in `crates/board-core/src/geometry.rs`: `a_footprint_clamp_stops_on_the_overhanging_part` (a candidate of two polygons where the second one touches first) and `a_footprint_already_overlapping_does_not_constrain`. Run `npm run test:core` and see them fail because the clamp takes one polygon.
- [ ] 1.4 Add the model tests first in `crates/board-model/src/lib.rs`: `scale_members_is_on_by_default_and_missing_fields_take_defaults` (a document without the field reads `true`, a document with `"scaleMembers":false` reads `false`) and in `crates/board-model/src/definitions.rs`: `the_base_is_resizable_with_a_minimum_of_40` (the `base` row has a `resize` part of 40 by 40, and so has each of the four Base types). Run `npm run test:core` and see them fail.
- [ ] 1.5 Add Rust tests first in `crates/board-core/src/editor_tests.rs`: `a_base_resize_scales_its_members` (drag a Base handle with members at known relative places), `a_base_resize_records_one_entry_for_the_base_and_its_members`, `escape_restores_the_members_of_a_resized_base`, `the_member_scaling_setting_keeps_the_members_still` (send `Input::SetScaleMembers` then drag). Run `npm run test:core` and see them fail because the Base is not resizable and the setting does not exist.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 In `e2e/shape-resize.spec.ts`, add or adapt the tests of `shape-resize`: `A selected Base of each type shows eight handles`, `Shapes that cannot be resized show none` (now the avatar), `Which kinds are resizable` (every kind shows handles), `The minimum size of a Base is 40 by 40`, `A Base is not locked to a circle`, `The house keeps its size and anchor when the Base is resized`; the new requirement `The members of a Base are scaled with it`: `Members grow with the Base`, `Members keep their position relative to the Base`, `Shrinking the Base shrinks its members`, `An avatar keeps its size and follows by its center`, `A member stops at its minimum size`, `Escape restores the Base and its members`, `Members of another Base do not move`; the new requirement `The member scaling is a document setting`: `The member scaling is on by default`, `Turning it off keeps the members still`, `Turning it on moves nothing`, `The setting does not change the non-overlap switches`.
- [ ] 2.2 In `e2e/base-non-overlap.spec.ts`, add the tests of `Resizing a Base respects the footprint`: `A Base stops growing at contact with another Base`, `The footprint after scaling counts`, `A Base resize contact is the same at every zoom level`, `A stopped Base resize does not slide`, `A Base follows the pointer again after retreating`, `A Base resize that overlaps nothing is free`, `A Base stops at contact with the member scaling off`, `With the rule off a Base is resized freely`, `An overlapping pair can be resized without constraint`, `Escape cancels a stopped Base resize`.
- [ ] 2.3 In `e2e/icon-toolbar.spec.ts`, adapt `Every button has a name` (six toolbar buttons and three switches), `The names follow the language` (three switch names in English), `The two switches are two controls` (the two non-overlap switches), and add `The member scaling switch shows its state with the icon`, `The member scaling switch turns the rule off`, `The three switches are three controls`.
- [ ] 2.4 In `e2e/document-file.spec.ts`, add the tests of `The document settings are written in the file`: `The member scaling setting survives a save and an open`, `A file without the setting opens with it on`, `The three settings travel together` (build the file without the field with `e2e/helpers/files.ts`).
- [ ] 2.5 In `e2e/undo-redo.spec.ts`, add the tests of `One gesture is one undo step`: `Undo restores a resized Base and its members`, `Redo restores the scaled members`; of `Canceled gestures leave no step`: `A canceled Base resize restores the members`; of `Selection, camera and settings are not undo steps`: `The member scaling switch is not an undo step`.
- [ ] 2.6 In `e2e/shape-definitions.spec.ts`, add the tests of `The Base keeps its ellipse in any box`: `A resized Base keeps the outline pattern of its type`, `A Base made tall keeps its house at the bottom`, `A resized Base keeps its place in the layering`.
- [ ] 2.7 Review every existing test that drags a selected Base by a point on its bounding box (the middle of each edge is now a handle): move the press point to the outline between handles or update the assertion, never weaken the test. Run `npx playwright test e2e/shape-resize.spec.ts e2e/base-non-overlap.spec.ts e2e/icon-toolbar.spec.ts e2e/document-file.spec.ts e2e/undo-redo.spec.ts e2e/shape-definitions.spec.ts --project=chromium` and record that each new test fails for the expected reason (no Base handles, no scaling, no third switch, no setting) and not because of a missing helper or a bad selector.

## 3. Model: the Base definition and the setting

- [ ] 3.1 Give the `base` row of `crates/board-model/src/definitions.rs` `resize: Some(MIN_SIZE)`, with a doc comment citing V5 and V8 (`unfix/02-lire-le-schema.md`) and saying the ellipse has no circle lock; verify the definition test of 1.4 passes.
- [ ] 3.2 Add `scale_members: bool` to `Settings` in `crates/board-model/src/lib.rs`, with `#[serde(default = "enabled")]` and `Settings::default` set to `true`, next to `member_non_overlap`; verify the model test of 1.4 and `cargo test -p board-model` pass.

## 4. Core: the scaling arithmetic and the footprint clamp

- [ ] 4.1 Implement `Scale`, `scale_box`, `scale_fixed_center` and `scale_member` in `crates/board-core/src/resize.rs` (design D2); verify the five unit tests of 1.2 pass.
- [ ] 4.2 Generalize `ResizeClamp` in `crates/board-core/src/geometry.rs` so that its candidate returns `Vec<Poly>` and the member call site wraps its polygon (design D4); keep the exemption rule and the bisection; verify the two tests of 1.3 and `cargo test -p board-core` pass.

## 5. Core: the Base resize gesture and the setting input

- [ ] 5.1 Extend `Resizing` in `crates/board-core/src/editor_resize.rs` with the member snapshots and the setting read at the press; on each move, apply the scaling from the snapshots when the setting is on, mark the Base and every changed member dirty, and record one `Entry::between` over all of them at the release (design D3); `cancel_resize` restores every snapshot. Verify the four tests of 1.5 pass and `npm run test:core` is green.
- [ ] 5.2 Build the container footprint clamp when `non_overlap` is on: the candidate footprint of a delta is the Base ellipse at the next box plus every member box the scaling gives for that delta (or the members as they are when the scaling is off), and the own parts of the exemption are the Base and its members at the press (design D4). Keep the member clamp gated by `member_non_overlap` only. Verify the footprint tests of 2.2 pass once the page is built, and `npm run test:core` stays green.
- [ ] 5.3 Add `Input::SetScaleMembers { enabled, t }` in `crates/board-core/src/input.rs`, its arm in `Editor::handle` (`crates/board-core/src/editor.rs`) writing only `doc.settings.scale_members`, and `scale_members` to `Delta` (`crates/board-core/src/delta.rs`); no history call. Verify `npm run test:core`, then `npm run build:core` and `npm run typecheck` expose the new input and field.
- [ ] 5.4 Run the layering and determinism suites (`cargo test -p board-core --test layering`, `--test determinism`, `--test replay`) and fix anything the new gesture broke without weakening a test.

## 6. Page: the third switch and its names

- [ ] 6.1 Add the `ui-scale-members-on` and `ui-scale-members-off` pictograms (Lucide 1.55.0 `link` and `unlink`, ISC) to `assets/pictos/`, with their rows in `assets/pictos/README.md` and their keys in `UI_ICON_KEYS` (`src/app/icons/keys.ts`); verify `npm run test:unit` (the icon tests resolve every key and every row).
- [ ] 6.2 Add `scaleMembers` to `UiState` and `setScaleMembers(enabled)` to `BoardGateway` (`src/app/board/gateway.ts`), publish it from the delta, and pass it from `src/app/BoardPage.tsx`; verify `npm run typecheck`.
- [ ] 6.3 Add the third `IconButton` to `src/app/Toolbar.tsx` (test `scale-members-switch`, `checked`, the two icons), after the member resize switch; add `toolbar.scaleMembers` to `src/i18n/en.ts` ("Scale members with the Base") and `src/i18n/fr.ts` ("Mettre les membres à l'échelle de la Base"); verify the icon-toolbar scenarios of 2.3 and `npm run test:unit` (the dictionaries).
- [ ] 6.4 Verify the setting scenarios of 2.1 and the three document-file scenarios of 2.4 with `npx playwright test e2e/shape-resize.spec.ts e2e/document-file.spec.ts --project=chromium`.

## 7. Undo and redo

- [ ] 7.1 Verify the undo scenarios of 2.5: a Base resize with its members is one step, redo restores every scaled box, Escape restores all of them and adds no step, and the switch is not a step; run `npx playwright test e2e/undo-redo.spec.ts --project=chromium`.
- [ ] 7.2 Confirm with a Rust test in `crates/board-core/tests/resize.rs` (or `editor_tests.rs`) that one Base resize records exactly one entry covering the Base and its members, and that Escape records none; run `npm run test:core`.

## 8. Parity fixtures

- [ ] 8.1 Run `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` and list every session the new Base behavior changes. Regenerate **only** those with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "<scenario>"`, and verify with `git status` that no other fixture file changed.
- [ ] 8.2 Verify every fixture replays natively (`npm run test:core`) and in Chromium (`npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`); record in the commit which sessions were regenerated and why the Base resize legitimately changed them.

## 9. Decision record and product docs

- [ ] 9.1 Write `docs/decisions/0022-base-resize.md`: the Base definition opt-in, the member scaling arithmetic (relative positions, avatars fixed, member minimum), the footprint clamp after scaling, the third setting and its pattern, the no-circle-lock choice, and the shell-independence; add its row to `docs/decisions/README.md`.
- [ ] 9.2 Update `docs/prd.md` (the Base is resizable, the third setting and the three switches) and `docs/open-questions.md` (the answered Base resize and member-following questions); verify no page still says the Base is not resizable.

## 10. Wrap up

- [ ] 10.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`, and verify everything is green.
- [ ] 10.2 Run `openspec validate base-resize --strict` and fix every error.
- [ ] 10.3 Commit with Conventional Commits on `change/base-resize` (never push, never merge) and report the commands run, the results and the files changed.

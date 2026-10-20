# Tasks

Conventions: every spec scenario gets its Playwright test first, named `<Requirement> › <Scenario>`, run and seen failing before the code. Pure logic gets a Vitest or a `cargo test` first. Run commands from the repository root.

## 1. Branch and baseline

- [x] 1.1 Create the branch `change/unfix-shapes-icon-toolbar` from `main`, tell the user, and verify `npm run test:core`, `npm run test:unit` and `npm run test:e2e -- --project=chromium` are green before any change (baseline recorded in the commit message).

## 2. Model: the table of definitions

- [x] 2.1 Write failing `cargo test` cases in `crates/board-model/src/definitions.rs` for the new table: 23 unique keys and name keys, the keys of design D1, layer ranks `20/30/40/50/60/70/100` in non-decreasing order with no rank 80 or 90 used, default sizes of every row, fills of the seven Crews, the ten distinct Forum rims, the four Base dash patterns ordered long > short > dots, `family` of every row, the post-it at layer 100; and, in `crates/board-model/src/lib.rs`, that `Settings` has `member_non_overlap` on by default, and that `Settings::default()` has it on. Run and see them fail.
- [x] 2.2 Add `Family`, `IconSpec`, `IconAnchor`, the new `TextSpec` fields (`area`, `align`, `color`, `grow`, `opens_on_create`) and `Style.rim` / `Style.linecap`, and `Settings.member_non_overlap` (serde default on), with `tsify` exports, and verify `npm run build:core` regenerates the TypeScript types.
- [x] 2.3 Add the 22 new rows (three Bases, ten Forums, six Crews) and update the four existing ones (names, renumbered layers 20, 40, 50 and the post-it at 100, post-it `grow` and `opens_on_create` true, labels on Base, Turf, Crews and Forums, `resize` on Turf, Crews and Forums with minimum 40 by 40) and verify the tests of 2.1 pass and `npm run lint:rust` is clean.
- [x] 2.4 Verify the layering guard `crates/board-core/tests/layering.rs` still passes (the model stays data only).

## 3. Core: flags and the member resize

- [x] 3.1 Write a failing native test in `crates/board-core/tests` that creating a Governance Crew does not open the edit mode while creating a post-it still does, then make the creation path read `opens_on_create`; verify both pass.
- [x] 3.2 Write a failing native test that a Crew with a long label committed with a `min_height` is not grown and that a resize cannot go below 40 by 40 whatever `TextMeasured` says, then make `CommitText` and the resize minimum read `grow`; verify they pass and that the existing post-it tests are unchanged.
- [x] 3.3 Write failing native tests for the member resize clamp (Crew resized toward another Base stops at contact; follows the pointer back; free when no overlap; Turf and post-it unconstrained; Escape cancels; the setting off leaves it unconstrained), then implement it by reusing the move clamp on the footprint of the member's Base, reading only `member_non_overlap`; verify they pass.
- [x] 3.4 Write failing native tests for the setting: `SetMemberNonOverlap` changes only `member_non_overlap`, adds no history step and does not touch the redo stack, the two settings are independent in both directions (Base rule off with the member rule on still clamps a resize; member rule off with the Base rule on still stops a Base move), and `Delta` carries it; then add the input, the field in `Delta` and the binding; verify they pass.
- [x] 3.5 Verify `npm run test:core` is green and the three older parity fixtures replay unchanged (the new setting is absent from recorded sessions and defaults to on, as it does in `Settings::default()`).

## 4. Assets and names

- [ ] 4.1 Write a failing Vitest (`src/app/icons/icons.test.ts`) that every file of `assets/pictos/` has a row in `assets/pictos/README.md` with a set and a license, and that every `icon.key` of the table resolves to a file. Run and see it fail.
- [ ] 4.2 Add the Lucide pictograms for Open, Save, the two states of each of the two switches (four glyphs, the Bases switch and the member resize switch looking different), language and Post-it to `assets/pictos/` with their license rows in `assets/pictos/README.md` and a summary line in `assets/README.md`; verify the Vitest of 4.1 passes.
- [ ] 4.3 Write a failing Vitest in `src/i18n/i18n.test.ts`: every `kind.*` key of the table exists in both dictionaries, the 23 names are different in each language, the name of a Base kind contains "Base", of a Crew "Crew", of a Forum "Forum", of the Turf is "Turf". Then add the `kind.*` and `toolbar.*` keys in `en.ts` and `fr.ts` and verify `npm run test:unit` and `npm run typecheck` pass.

## 5. Drawing on the canvas

- [ ] 5.1 Write the failing e2e tests of `unfix-shapes › The four Base types are four outlines` (six scenarios) in `e2e/unfix-shapes.spec.ts`, then draw a dash on an ellipse and verify they pass in chromium and webkit.
- [ ] 5.2 Write the failing e2e tests of `The seven Crew types differ by fill, orientation and size` (eight scenarios, including carrying by the Base), then verify they pass with the new rows.
- [ ] 5.3 Write the failing e2e tests of `The ten Forum types are white cards with a double outline` (four scenarios), then draw the double outline (design D4) and verify they pass.
- [ ] 5.4 Write the failing e2e tests of `Layer ranks follow the layering of the norm` and `Creating each new kind is one undo step` (six scenarios, the ranks of the spec being those of design D1), then verify they pass.
- [ ] 5.5 Write the failing e2e tests of `shape-icons › Every unFIX shape shows its pictogram` and `The pictogram has a fixed size and an anchor` (ten scenarios), then add `src/app/icons/` (design D5) and the anchored drawing in `scene.ts`; verify they pass.
- [ ] 5.6 Write the failing e2e tests of `shape-icons › Bases, Turfs, Crews and Forums carry an editable label` and `The label is anchored at the top and avoids the pictogram` (sixteen scenarios, including the default alignment of each kind, the return to left and the second paragraph) and the modified `post-it › Entering the edit mode of a text` and `shape-definitions › Every kind has a definition` scenarios, then add the label area (design D6) to the drawn text, the fit and the editor overlay; verify they pass, with the default alignment given to new paragraphs by the editor (design D6) and no change to the text format.
- [ ] 5.7 Write the failing e2e tests of `The label fits its area and never changes the shape` (four scenarios), then verify they pass with the label font range.
- [ ] 5.8 Verify a Facilitation label typed in a 56 wide bar fits at a whole size and keeps every word whole.

## 6. Resize of the new kinds

- [ ] 6.1 Write the failing e2e tests of the modified `shape-resize` requirements (handles on a Crew, none on a Base of any type, minimum 40 by 40, the label does not raise it, the kind is kept, one undo step), then verify they pass.
- [ ] 6.2 Write the failing e2e tests of `base-non-overlap › Resizing a member respects the footprint` (six scenarios) and `The member resize rule is a document setting of its own` (six scenarios: on by default, off lets a member overlap, independent of the Base switch in both directions, not an undo step, travels with the file), then add the member resize switch to the toolbar with its `data-testid`; verify they pass.
- [ ] 6.3 Add the undo/redo e2e tests of this change in `e2e/undo-redo.spec.ts`: a Crew resize, the clamped resize (undo goes back to the size before the gesture), a label edit on a Crew and on a Base (one step), creation of each family (one step), and the member switch (not a step); verify they pass.

## 7. Icon toolbar and side palette

- [ ] 7.1 Write the failing e2e tests of `icon-toolbar › The toolbar shows icons, not text` (seven scenarios, including tooltip on rest and on keyboard focus and the Enter key on a tile), then add `Tooltip` and the icon `Toolbar` (Open, Save, switch, language button) and verify they pass.
- [ ] 7.2 Write the failing e2e tests of `The palette is a side panel of tiles grouped by family` (nine scenarios, including the 400 px window and the post-it left open by a tile), then add `Palette.tsx` (design D8) and clamp the text toolbar to the board less the palette; verify they pass.
- [ ] 7.3 Write the failing e2e tests of `A tile looks like its shape` (five scenarios), then generate the tiles from the definitions with one function shared with the scene's drawing; verify they pass.
- [ ] 7.4 Write the failing e2e tests of `The toolbar commands keep their behavior` (eleven scenarios: Save, Open, the Base switch icon and its rule, the member resize switch icon, the two switches as two controls, language menu, Escape, session kept, open text kept), then add the language menu with `data-text-ui`; verify they pass.
- [ ] 7.5 Update the existing e2e tests that read palette text or select the language: `e2e/i18n.spec.ts` (names by accessible name, menu instead of `selectOption`), the modified `i18n` requirements (the five scenarios, plus `Forum keeps its name` and `Every kind has a different name`), and any helper in `e2e/helpers/`; verify `npm run test:e2e` is green in chromium and webkit with no test skipped or weakened.

## 8. Parity fixture and fluidity

- [ ] 8.1 Record the fixture `unfix-shapes` (one Crew of each family, a label, a resize, a clamped resize, the member resize switch off and on, undo and redo) with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "unfix-shapes"`, commit `crates/board-core/tests/fixtures/`, and verify it replays bit for bit natively, in chromium and in webkit, with the older fixtures unchanged (if one of them changes, stop and report why before regenerating it).
- [ ] 8.2 Run `e2e/fluidity.spec.ts` with Crews and Forums mixed into the baseline and verify the thresholds of decision 0011 still hold.

## 9. Documents and closure

- [ ] 9.1 Write `docs/decisions/0014-unfix-shapes-and-icon-toolbar.md` (data-only table with new parts and layer ranks in steps of 10, kept keys, member resize clamp and its own setting, side palette, values chosen by the editor) and add it to `docs/decisions/README.md`.
- [ ] 9.2 Update `docs/prd.md` section 9 (sequencing) and `docs/open-questions.md` (Forum formats, French names, default alignment of labels to try, Base resize, whether the two switches should become one document settings menu), and verify no document still says the toolbar has text buttons.
- [ ] 9.3 After the main specs are synced, update the Purpose lines of `openspec/specs/shape-definitions/spec.md` ("the other unFIX shapes are added later") and `openspec/specs/shape-resize/spec.md` ("only the Post-it opts in") by editing them directly, and verify `openspec validate --specs` passes.
- [ ] 9.4 Verify the whole suite once: `npm run lint`, `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, `npm run build`, `npm run test:e2e` (chromium and webkit), and `openspec validate unfix-shapes-icon-toolbar`; open a pull request and merge it once CI is green (never a direct push to `main`).

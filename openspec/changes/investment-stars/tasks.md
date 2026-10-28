# Tasks

Order: failing tests first (`cargo test` where no browser is needed, Vitest for the pure page logic, Playwright for what the user does), then the model, the core, the drawing and the names of the page, the toolbar, undo and redo, the file and the clipboard, the decision record, the checks and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/investment-stars` (already created; do not switch). If the port 5173 is taken by another checkout, run the dev server of this branch on another port (`TTUFX_PORT`) and never stop a process you did not start. Load the `unfix-model` skill before drawing the star.

## 1. The branch and the tests without a browser

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/investment-stars`); do not switch it.
- [ ] 1.2 Add the definition tests first in `crates/board-model/src/definitions.rs`: `the_table_holds_36_kinds_and_26_in_the_palette`, `the_four_stars_are_rows_of_one_family` (kinds, letters, fills `#c20606`, `#c29506`, `#1cc206`, `#0633c2`, layer 80, size 28 by 28, no text, not a container, contained, surface hit, `keep_square`, minimum 16 by 16, `footprint` false), `only_the_maintenance_star_is_in_the_palette` and `only_the_stars_keep_a_square_and_leave_the_footprint`; update the existing table tests that count the kinds. Run `npm run test:core` and see them fail because the rows do not exist.
- [ ] 1.3 Add the geometry tests first in `crates/board-core/src/resize.rs`: `a_square_corner_follows_the_diagonal`, `a_square_edge_grows_the_other_axis_on_both_sides`, `a_square_stops_at_its_minimum` and `a_square_ignores_shift`. Run `npm run test:core` and see them fail.
- [ ] 1.4 Add the membership tests first in `crates/board-core/src/membership.rs`: `a_star_adds_nothing_to_the_footprint_of_its_base`, `a_star_is_contained_and_contains_nothing` and `parent_for_never_takes_a_star_as_parent`. Run `npm run test:core` and see them fail.
- [ ] 1.5 Add the Vitest tests first: in `src/app/paletteGroups.test.ts` `the_sixth_group_holds_the_annotations_tile` (six groups in order, 26 tiles, the last group holds `starMaintenance`), and in a new `src/app/board/star.test.ts` `the_star_polygon_has_eight_points_and_the_letter_is_fixed` (the points of the figure, the letters M, I, E, D for the four kinds). Run `npm run test:unit` and see them fail.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 Extend the helpers first: `e2e/helpers/editor.ts` gains `makeStar(page, kind, at)` (the Annotations tile for a Maintenance star, then the type button for another kind) and `starToolbar(page)` (the toolbar and its four buttons by test id). Verify `npm run typecheck` and `npx playwright test e2e/helpers.spec.ts --project=chromium`.
- [ ] 2.2 Add `e2e/investment-stars.spec.ts` with the tests of `The four Investment Horizon stars are four kinds of one table` (`The table holds the four star kinds`, `A Maintenance star is a red 8-point star with a white M`, `The four stars differ by colour and letter`, `The letters do not depend on the language`, `A star has no text`, `A star casts no shadow and does not rotate`), reading the drawing by `data-part` and the fill, never a pixel.
- [ ] 2.3 Add to the same file the tests of `A star is created small and keeps its square` (`A star is created at 28 by 28`, `A corner handle keeps the square`, `An edge handle keeps the square`, `A star stops at 16 by 16`, `Resizing a star is one undo step`, `A size command leaves a star as it is`) and of `A star is contained like an avatar and is placed freely` (`A star dropped on a Crew bar follows it`, `A star does not follow a Crew bar below its own`, `A star is placed freely`, `Several stars on one Crew`, `A star is hit on its whole surface`, `A star dragged out of its Crew changes parent`, `A star is drawn in front of a Crew`).
- [ ] 2.4 Add to the same file the tests of `A star takes no part in the footprint of a Base` (`The footprint of a Base ignores a star`, `A star keeps its size when its Base is resized`) and of `The Annotations tile creates a Maintenance star` (`The Annotations tile creates a Maintenance star`, `Pressing the Annotations tile twice creates nothing`, `Creating a star is one undo step`).
- [ ] 2.5 Add to the same file the twelve tests of `Selecting one star shows its toolbar` (from `The toolbar appears on selection` to `The toolbar works with the keyboard`) and the five of `The type buttons change the kind in place` (`A button changes the type in place`, `The four buttons reach the four kinds`, `A type change is one undo step`, `Pressing the current type adds no step`, `A star keeps its parent when its type changes`).
- [ ] 2.6 Add to the same file the tests of `Copy, paste and duplicate keep the stars` (`Copying a Crew copies its stars`, `Duplicating a star keeps its kind and size`, `Pasting a star is one undo step`, `Pasting a star on a Crew gives it that parent`) and of `Creating, moving and changing a star are covered by undo and redo` (`Undo and redo of a move that changes parent`, `Undo and redo of a deletion`, `Selecting a star adds no step`). Undo and redo are a group of their own for the new gestures.
- [ ] 2.7 Add to `e2e/shape-definitions.spec.ts` the tests `Every kind has a definition › The table holds 32 kinds` (the body now says 36 and 26), `› The palette lists the defined kinds`, `› A star is a contained shape that contains nothing and is hit on its whole surface`, `› A star is the only kind whose box stays square` and `› Only a kind whose definition says so draws a marker`, the drawing test `Kinds are drawn from their definition › A star is an 8-point star with a white letter`, `Created shapes have the default size of their kind › A star is created at its default size` and `A definition says whether a kind is a Crew or a Forum for the carrying rule › Every Crew and every Forum says it` (the body now says 36). The edited tests keep their intention; the reason is written in the commit message.
- [ ] 2.8 Add to `e2e/unfix-shapes.spec.ts` the three tests `A star is in front of every Crew`, `A star and an avatar share a layer` and `A Post-it is in front of a star`; to `e2e/shape-lifecycle.spec.ts` the tests `A star goes in front of existing Crews`, `A Crew created later stays behind a star`, `A star created on a Crew takes it for parent`, `A shape created over a star belongs to the container below`, `A star dropped on a Crew bar changes its parent` and `A star dragged off a Crew bar leaves it`; to `e2e/base-non-overlap.spec.ts` the test `A star adds nothing to the footprint of its Base`.
- [ ] 2.9 Add to `e2e/icon-toolbar.spec.ts` the edited `The palette lists every kind in groups`, `The palette shows the five groups in order` (the body now says six groups), `The palette holds no laser pointer tile`, `The Text tile follows the Post-it tile`, `A tile without a pictogram shows no disc` and the new `The Annotations group closes the palette`, `The Annotations tile arms the star tool` and `The Annotations tile shows a red star`.
- [ ] 2.10 Add to `e2e/i18n.spec.ts` the edited `Every kind has a different name` and `The palette groups are named in both languages`, and the five tests of `The Investment Horizon stars and the Annotations group are named in both languages`; add to `e2e/document-file.spec.ts` the six tests of `The Investment Horizon stars travel in the file`, through `e2e/helpers/files.ts`.
- [ ] 2.11 Run the new tests one by one and record that each fails for the expected reason (no star kind, no Annotations tile, no toolbar, no square clamp, the footprint counts the star) and not for a missing helper or a bad selector: `npx playwright test e2e/investment-stars.spec.ts --project=chromium`, then the other files of this group.

## 3. Model and definitions

- [ ] 3.1 Add `Family::Annotation`, `Primitive::Star8`, `ResizeSpec.keep_square`, the `footprint` property of the role and the optional `letter` of a row in `crates/board-model/src/definitions.rs` (design D1 to D4), the four star rows and their name keys, and verify the tests of 1.2 with `npm run test:core`.
- [ ] 3.2 Build the binding and fix every call site the new fields touch: `npm run build:core`, `npm run typecheck` and `npm run lint:rust`.

## 4. Core

- [ ] 4.1 Implement the square clamp in `crates/board-core/src/resize.rs` and `editor_resize.rs` (design D3), before the minimum, the magnet and the guides; verify the tests of 1.3.
- [ ] 4.2 Make the footprint code of `crates/board-core/src/membership.rs` skip a shape whose definition says `footprint: false`, replacing the special case of the marker by the same test, and audit every reader (`grep -rn "footprint" crates/board-core/src`); verify the tests of 1.4 and the marker tests of `base-marker` still pass.
- [ ] 4.3 Add the command `SetStarKind` to the input, `Editor::set_star_kind` in `editor_base.rs` through `change_kind(Family::Annotation, false, wanted)`, and a core test that it keeps the id, position, size and parent and adds one history entry (none for the current kind).
- [ ] 4.4 Make the size commands of `editor_compose.rs` leave a shape whose definition has `keep_square`, as they leave an avatar; add the core test.
- [ ] 4.5 Verify the layering test (`crates/board-core/tests/layering.rs`) and `npm run test:core` and `npm run lint:rust`.

## 5. The page

- [ ] 5.1 Add the star pictogram `assets/pictos/star.svg` from an open-license set and its row in `assets/pictos/README.md` (design D7); register it in `src/app/icons/keys.ts`.
- [ ] 5.2 Draw the 8-point star and its white letter in `src/app/board/figure.ts` and `scene.ts` (design D2), shared by the board and the tile; verify the Vitest of 1.5.
- [ ] 5.3 Add the sixth group to `src/app/paletteGroups.ts` and `Palette.tsx` (design D6) and the tile of `starMaintenance` with the pictogram tinted `#c20606` and no disc.
- [ ] 5.4 Add `src/app/StarToolbar.tsx` (design D5): placement like the Base toolbar, four type buttons, `aria-pressed`, `data-testid` as in the spec, the gateway command `setStarKind` and the session built from the `Delta`; mount it in `BoardPage.tsx`.
- [ ] 5.5 Add the keys in `src/i18n/en.ts` and `fr.ts` (the four kinds, the group, the toolbar name) and verify the dictionary tests of `npm run test:unit`.
- [ ] 5.6 Keep the layers: `src/layering.test.ts` still passes, the toolbar imports types only from the core package.

## 6. Undo and redo, file and clipboard

- [ ] 6.1 Verify undo and redo of creation, type change, resize, move with the change of parent and deletion with the tests of 2.6; fix what fails (the type change is one `Modify`).
- [ ] 6.2 Verify that copy, paste, duplicate, save and open keep the stars (no new field, format version 1) with the tests of 2.6 and 2.10; fix what fails.

## 7. Decision record and checks

- [ ] 7.1 Write the decision record `docs/decisions/NNNN-investment-stars.md` (next free number) with the choices of `design.md` (D1 to D8) and add its row to `docs/decisions/README.md`.
- [ ] 7.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, every `npx playwright test e2e/<file>.spec.ts --project=chromium` of this change, and then the full `npm run test:e2e`. Regenerate no parity fixture unless a recorded session legitimately changes, and explain the diff in the commit.
- [ ] 7.3 Commit with Conventional Commits (`feat(stars): ...`), the edited tests of 2.7 to 2.10 explained in the message, ending with the Co-Authored-By line.

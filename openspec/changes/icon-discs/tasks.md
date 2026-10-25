# Tasks

Order: failing tests first for every scenario (Rust or Vitest where no browser is needed, Playwright for what the user does), then the model, the core, the page, the drawing, the toolbars, the undo step, the file and the clipboard. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/icon-discs` (already created; do not switch).

## 1. Branch, and the failing unit tests

- [x] 1.1 Verify the branch with `git branch --show-current` (expected `change/icon-discs`); do not switch.
- [x] 1.2 Add the model tests first in `crates/board-model/src/lib.rs`: `an_icon_fill_is_written_only_when_set` (a shape with `#7a487c` writes `"iconFill":"#7a487c"`, a shape without one writes no `iconFill` key), `an_icon_fill_reads_back_exactly` (`#123456` comes back character for character), `a_white_icon_fill_reads_as_the_default` (`"iconFill":"#ffffff"` reads as `None` and is written with no field) and `a_document_without_icon_fill_reads_and_writes_unchanged` (a document written before the field reads with none and is written back identical). Run `npm run test:core` and see them fail because the field does not exist.
- [x] 1.3 Add the core tests first in `crates/board-core/src/editor_tests.rs`: `setting_the_icon_fill_records_one_entry` (one entry, the shape keeps its id, kind, fill and position), `setting_the_current_icon_fill_records_nothing`, `white_clears_the_icon_fill` (a color, then white, then no field), `the_icon_fill_input_ignores_a_kind_without_a_pictogram` (a Post-it, a free text and an avatar), `the_icon_fill_input_ignores_two_shapes_a_gesture_and_a_text` and `a_copy_carries_the_icon_fill` (the fragment and its JSON hold the color). Run `npm run test:core` and see them fail because the input does not exist.
- [x] 1.4 Add the codec test first in `crates/board-file/tests/codec.rs`: a document with one shape holding `iconFill` survives a save and an open exactly, and a save with no color is byte for byte the same as before. Run `cargo test -p board-file` and see it fail.
- [x] 1.5 Add the Vitest tests first in `src/app/icons/contrast.test.ts`: `relativeLuminance` of the twelve swatches (White 1, Light grey 0.6308, Grey 0.1779, Black 0, and the eight hues between 0.10 and 0.13), the threshold (a color just under 0.4 gives white, a color just over keeps the definition color), an unreadable color taken as dark, and `pictogramColor` returning white or the color of the definition. Add `src/app/colors.test.ts`: twelve swatches in the order of the brief, one `nameKey` each, every key present in `en.ts` and `fr.ts`, and twelve different names per language. Run `npm run test:unit` and see them fail because the modules do not exist.

## 2. Failing Playwright tests for every scenario

- [x] 2.1 Add to `e2e/shape-icons.spec.ts` the tests of `Every kind with a pictogram draws a disc behind it`: `A Base has a disc behind its house`, `A Crew has a disc behind its pictogram`, `A Forum has a disc behind its pictogram`, `A Turf has a disc behind its fence`, `The disc keeps its size when the shape is resized`, `The disc has no outline`, `A Post-it, a Text and an avatar draw no disc`, `A press on the disc selects the shape`.
- [x] 2.2 Add to `e2e/shape-icons.spec.ts` the tests of `The disc is drawn above its shape and under the pictogram`: `The disc is drawn over the outline and under the pictogram`, `The disc hides the outline where it crosses`, `A shape in front covers the disc`, `The disc casts no shadow`, `The disc leaves the members in front`.
- [x] 2.3 Add to `e2e/shape-icons.spec.ts` the tests of `The pictogram follows the color of the disc`: `A dark disc gives a white pictogram`, `A black disc gives a white house`, `A light grey disc keeps the black pictogram`, `A white disc keeps the black pictogram`, `A tinted Forum pictogram turns white on a dark disc`, `A color outside the palette follows the same rule` (seed the disc color through the test hook).
- [x] 2.4 Add to `e2e/shape-icons.spec.ts` the tests of `The label is anchored at the top and avoids the pictogram` that this change adds: `The label of a bar ends before the disc`, `The label of a vertical bar stays above the disc`, `The label of a Turf stays above the disc`. Keep the existing label tests; update one only where a spec scenario legitimately changed, and say why in the commit.
- [x] 2.5 Create `e2e/shape-toolbar.spec.ts` with the tests of `Selecting one Crew, Forum or Turf shows its toolbar`: `The shape toolbar appears on selection`, `The toolbar is shown for a Forum and a Turf`, `The shape toolbar goes under the shape when there is no room`, `The toolbar stays inside the board`, `The toolbar leaves the top handles reachable`, `The toolbar has no visible text`, `The toolbar is not shown for a Base`, `The toolbar is not shown for a kind without a pictogram`, `The toolbar is not shown for two shapes`, `The toolbar is not shown with no selection`, `The toolbar hides while the shape is dragged and follows it after the drop`, `The toolbar hides while the shape is resized and follows the new top edge`, `The toolbar hides while the label is open`, `The toolbar follows the camera`, `A press on the toolbar keeps the selection`, `The toolbar works with the keyboard`.
- [x] 2.6 Add to `e2e/shape-toolbar.spec.ts` the tests of `The color sub-menu opens the disc colors`: `The button shows the current color`, `The palette lists the twelve swatches`, `The palette lies in four columns and three rows`, `The current color is marked`, `Choosing a swatch closes the palette`, `Escape closes the palette only`, `A press outside closes the palette`, `The palette stays inside the board`, `The palette scrolls in a short window`, `A swatch is chosen with the keyboard`.
- [x] 2.7 Add to `e2e/shape-toolbar.spec.ts` the tests of `The disc color is chosen among twelve swatches`: `The twelve swatches are in order`, `A new shape has the white disc`, `Choosing a swatch colours the disc`, `The current color is marked`, `Choosing White gives the default disc`, `Choosing the current color adds no step`, `A color outside the palette keeps no swatch pressed` (build the file with `e2e/helpers/files.ts`), `The palette follows the selected shape`.
- [x] 2.8 Add to `e2e/base-toolbar.spec.ts` the tests of `The Base toolbar holds the icon color sub-menu`: `The Base toolbar holds the icon color button`, `The button opens the same palette as the shape toolbar`, `Choosing a color colors the disc of the Base`, `The current disc color is marked`, `A Base with no disc color marks White`, `Choosing White removes the color of the Base`, `The icon color button changes no fill`. Update the two scenarios of `Selecting one Base shows its toolbar` that the spec changes: `The toolbar appears on selection` (the button list ends with `shape-icon-color`) and `The toolbar has no visible text` (twelve buttons).
- [x] 2.9 Add to `e2e/document-file.spec.ts` the tests of `The disc color of a shape travels in the file`: `A disc color survives a save and an open`, `A shape with no disc color writes no iconFill field`, `Choosing White removes the iconFill field`, `A document with no disc color is written as before`, `A color read from a file is kept and drawn`, `A white read from a file is the default`, `Saving a disc color is repeatable` (build the files with `e2e/helpers/files.ts`).
- [x] 2.10 Add to `e2e/clipboard.spec.ts` the tests of `A copy keeps the disc color`: `A duplicate keeps the disc color`, `The copy holds the disc color`, `A pasted shape keeps the disc color`, `A copy does not change the original`, `A shape with no disc color copies as none`.
- [x] 2.11 Add to `e2e/undo-redo.spec.ts` the tests of `Changing the disc color is one undo step`: `Undo gives back the previous disc color`, `Redo gives back the new disc color`, `Undo of White gives the color back`, `The current disc color is no step`, `A disc color and a fill are two steps`, `Selecting a shape and the palette are not steps`, `A no-step color press keeps the redo stack`, `Undo of a disc color keeps the members and the place in the paint order`.
- [x] 2.12 Add to `e2e/icon-toolbar.spec.ts` the tests of `A palette tile shows the default disc of its kind`: `A Crew tile shows a white disc behind its pictogram`, `A Base tile shows a white disc behind its house`, `A Forum and a Turf tile show a white disc`, `A tile without a pictogram shows no disc`.
- [x] 2.13 Add to `e2e/i18n.spec.ts` the tests of `The shape toolbar and the disc colors are named in both languages`: `The icon color button follows the language`, `The swatches are named in both languages`, `The twelve swatch names are different`, `Switching the language keeps the palette open`, `The stored disc color does not depend on the language`; and to the modified `The Base toolbar names are translated`: `The icon color button is named in both languages`, and update `The Base toolbar follows the language` to keep the type, the fill and the disc color.
- [x] 2.14 Run `npx playwright test e2e/shape-icons.spec.ts e2e/shape-toolbar.spec.ts e2e/base-toolbar.spec.ts e2e/document-file.spec.ts e2e/clipboard.spec.ts e2e/undo-redo.spec.ts e2e/icon-toolbar.spec.ts e2e/i18n.spec.ts --project=chromium` and record that each new test fails for the expected reason (no disc, no shape toolbar, no palette, no `iconFill` field, no white pictogram) and not for a missing helper or a bad selector.

## 3. Model: the optional disc color

- [x] 3.1 Add `icon_fill: Option<String>` to `Shape` in `crates/board-model/src/lib.rs` with `#[serde(default, skip_serializing_if = "Option::is_none")]` and a deserializer that maps `#ffffff` to `None` (design D1); verify the four tests of 1.2 pass.
- [x] 3.2 Add `icon_fill: None` to every Rust `Shape` literal that builds one (`crates/board-core/src/history.rs`, `ids.rs`, `membership.rs`, `editor_tests.rs`, `crates/board-core/tests/*.rs`, `crates/board-file/tests/*.rs`, `crates/board-wasm/src/file.rs`) and verify `npm run test:core` compiles and runs.
- [x] 3.3 Grow the label insets of the table by the 4 units of the disc (bottom inset of the Forum, the Turf, the Capability block and the two vertical bars, right inset of the three horizontal bars; the Base is unchanged) and add a model test that every label area still leaves room for the disc; verify `cargo test -p board-model`.

## 4. Core: one command, one entry

- [x] 4.1 Create `crates/board-core/src/editor_icon.rs` with the helper of design D2 (idle gesture, exactly one selected shape, a definition with a pictogram, one `Op::Modify`, no entry when nothing changes, white and empty read as no color); declare the module in `crates/board-core/src/editor.rs`; verify the six tests of 1.3 pass.
- [x] 4.2 Add `SetIconFill { fill: Option<String>, t }` to `crates/board-core/src/input.rs` with `#[serde(default)]` on `fill`, route it in `Editor::handle`, and add it to the list of inputs that a text open for editing swallows; verify `npm run test:core` and `cargo test -p board-file` (1.4).
- [x] 4.3 Run `npm run build:core` and check that `iconFill` is in the generated TypeScript types; run `npm run typecheck`.

## 5. Page: the color table, the pure function and the names

- [x] 5.1 Create `src/app/colors.ts` with the constant table of the twelve swatches (hex and `nameKey`) in the order of the brief, and `src/app/icons/contrast.ts` with `relativeLuminance` and `pictogramColor` (design D4); verify the Vitest tests of 1.5 pass.
- [x] 5.2 Add `shape.toolbar`, `shape.iconColor`, `shape.iconColors` and the twelve `color.*` keys to `src/i18n/en.ts` and `src/i18n/fr.ts` with the names of design D9; verify `npm run test:unit` (dictionaries, keys, layering).

## 6. Drawing: the disc, the pictogram color and the tiles

- [x] 6.1 Add `DISC_PADDING`, `discDiameter` and the disc to `iconLayer` in `src/app/board/figure.ts` (design D3), with the backing of a Base in the disc color and `data-part="icon-disc"`; pass the disc color and the computed pictogram color from `Scene.drawShape`, add both to the content signature, write `data-icon-fill` on the shape group and `data-icon-color` on the pictogram; verify the scenarios of 2.1, 2.2 and 2.3 pass with `npx playwright test e2e/shape-icons.spec.ts --project=chromium`.
- [x] 6.2 Draw the disc of a palette tile in `src/app/Tile.tsx` with the same formula and `data-part="icon-disc"` (design D6), from `def.icon` only; verify the four scenarios of 2.12 and that the other tile scenarios of `e2e/icon-toolbar.spec.ts` still pass.
- [x] 6.3 Verify the label scenarios of 2.4 (the text ends before the disc) and that no other label test of `e2e/shape-icons.spec.ts` regressed; run `npx playwright test e2e/shape-icons.spec.ts --project=chromium`.

## 7. Toolbars, palette and commands

- [x] 7.1 Add `ShapeSession` and `UiState.shape` to `src/app/board/gateway.ts`, add `iconFill` to `BaseSession`, and add `setIconFill(color)` (design D8); run `npm run typecheck`.
- [x] 7.2 Write `src/app/ColorMenu.tsx` following `AvatarToolbar.tsx` (design D7): the trigger with the current color, the popover of four columns and three rows, the optional first swatch, the placement, the closing rules and the test ids `shape-icon-color`, `color-palette` and `color-<hex>`.
- [x] 7.3 Write `src/app/ShapeToolbar.tsx` following `BaseToolbar.tsx` (design D8), with `data-testid="shape-toolbar"` and one `ColorMenu`; mount it in `src/app/BoardPage.tsx` with a `key` by shape id and wire the command; verify the sixteen scenarios of 2.5 and the ten of 2.6.
- [x] 7.4 Add the divider and the `ColorMenu` to `src/app/BaseToolbar.tsx` after the seven swatches; verify the seven scenarios of 2.8 and that the Base toolbar tests still pass: `npx playwright test e2e/base-toolbar.spec.ts --project=chromium`.
- [x] 7.5 Verify the eight scenarios of 2.7 (order, current color, default white, color outside the palette): `npx playwright test e2e/shape-toolbar.spec.ts --project=chromium`.

## 8. Undo and redo

- [x] 8.1 Run the eight scenarios of 2.11: each color change is one step, White is a step, the current color adds none and keeps the redo stack, the palette and the selection are no steps, a disc color and a fill are two steps, and a Base keeps its members and its place in the paint order; `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and `npm run test:core`.

## 9. Clipboard and file

- [x] 9.1 Run the five scenarios of 2.10 and check that the clipboard text holds `iconFill`: `npx playwright test e2e/clipboard.spec.ts --project=chromium` and `cargo test -p board-file`.
- [x] 9.2 Run the seven scenarios of 2.9, including the hand-built files with `"iconFill":"#123456"` and `"iconFill":"#ffffff"`: `npx playwright test e2e/document-file.spec.ts --project=chromium`.

## 10. Names and language

- [x] 10.1 Run the five scenarios of 2.13 and the modified Base toolbar scenarios: the shape toolbar, the icon color button, the grid and the twelve swatches follow the language without a reload, the palette stays open, and the stored color does not change; `npx playwright test e2e/i18n.spec.ts --project=chromium` and `npm run test:unit`.

## 11. Fixtures and the whole suite

- [x] 11.1 Run `npm run test:core` and `cargo test -p board-file`; explain every change to an existing Rust test.
- [x] 11.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck` and `npm run test:unit`.
- [x] 11.3 Run `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` without `UPDATE_FIXTURES`; if a fixture changes, treat it as a regression to explain, and regenerate only a scenario that the spec legitimately alters, with the diff explained in the commit.
- [ ] 11.4 Run the whole `npm run test:e2e` and fix every failure without skipping, weakening or deleting a test.
- [ ] 11.5 Commit with Conventional Commits on `change/icon-discs` and report the commands run, their results, the files changed and any doubt.

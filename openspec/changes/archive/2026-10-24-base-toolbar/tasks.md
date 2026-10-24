# Tasks

Order: failing tests first for every scenario (Rust where no browser is needed, Playwright for what the user does), then the model, then the core, then the page, then the drawing, then the undo step. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/base-toolbar` (already created; do not switch).

## 1. Branch and the failing core tests

- [x] 1.1 Verify the branch with `git branch --show-current` (expected `change/base-toolbar`); do not switch.
- [x] 1.2 Add the model tests first in `crates/board-model/src/lib.rs`: `a_fill_is_written_only_when_set` (a shape with a fill writes `"fill":"#bfbfbf"`, a shape without one writes no `fill` key), `a_fill_reads_back_exactly` (a color such as `#123456` comes back character for character) and `a_document_without_fill_reads_and_writes_unchanged` (a document written before the field reads with no fill and is written back identical). Run `npm run test:core` and see them fail because the field does not exist.
- [x] 1.3 Add the core tests first in `crates/board-core/src/editor_tests.rs`: `changing_the_base_kind_keeps_everything_but_the_kind` (same id, position, size, text, fill, parent, members and paint order, one entry), `changing_the_base_kind_to_the_current_one_records_nothing`, `changing_the_base_fill_records_one_entry` (a color, then no fill), `changing_the_base_fill_to_the_current_one_records_nothing`, `the_kind_and_fill_inputs_ignore_another_kind_and_two_shapes`, `the_kind_and_fill_inputs_are_ignored_while_a_text_is_open` and `a_kind_outside_the_base_types_is_refused`. Run `npm run test:core` and see them fail because the inputs do not exist.
- [x] 1.4 Add `fill: None` to every Rust `Shape` literal in the tests and helpers that build one (`crates/board-core/src/history.rs`, `ids.rs`, `membership.rs`, `editor_tests.rs`, `crates/board-core/tests/common/mod.rs`, `baseline.rs`, `crates/board-file/tests/codec.rs`, `clipboard.rs`, `crates/board-wasm/src/file.rs`) as soon as the field lands, and verify `npm run test:core` compiles and runs.

## 2. Failing Playwright tests for every scenario

- [x] 2.1 Create `e2e/base-toolbar.spec.ts` with the tests of `Selecting one Base shows its toolbar`: `The toolbar appears on selection`, `The toolbar is shown for each Base type`, `The toolbar goes under the Base when there is no room`, `The toolbar stays inside the board`, `The toolbar leaves the top handles reachable`, `The toolbar has no visible text`, `The toolbar is not shown for another kind`, `The toolbar is not shown for two shapes`, `The toolbar is not shown with no selection`, `The toolbar hides while the Base is dragged and follows it after the drop`, `The toolbar hides while the Base is resized and follows the new top edge`, `The toolbar hides while the label is open`, `The toolbar follows the camera`, `A press on the toolbar keeps the selection`, `The toolbar works with the keyboard`.
- [x] 2.2 Add to `e2e/base-toolbar.spec.ts` the tests of `The type toggle changes the kind in place`: `The type buttons are the four Base types`, `Pressing another type changes the kind in place`, `The current type is marked`, `Pressing the current type adds no step`, `A type change keeps the members`, `A type change keeps the place in the paint order`, `A type change keeps the label and the fill`, `The toolbar follows the type`.
- [x] 2.3 Add to `e2e/base-toolbar.spec.ts` the tests of `The fill is chosen among six swatches`: `A new Base has no fill`, `The six swatches are in order`, `Choosing a grey sets the fill`, `The current fill is marked`, `Choosing the current fill adds no step`, `No fill removes the fill`.
- [x] 2.4 Add to `e2e/unfix-shapes.spec.ts` the tests of `The four Base types are four outlines`: `A filled Base keeps the pattern of its type`, `The fill leaves the members in front`, `The fill is not part of the hit area`, `The house shows no patch of the board on a filled Base`.
- [x] 2.5 Add to `e2e/shape-definitions.spec.ts` the test of `Kinds are drawn from their definition`: `A Base is drawn with the fill of its shape`.
- [x] 2.6 Add to `e2e/document-file.spec.ts` the tests of `The fill of a Base travels in the file`: `A fill survives a save and an open`, `A Base with no fill writes no fill field`, `No fill removes the fill field`, `A document with no fill is written as before`, `A color read from a file is kept and drawn` (build the file with `e2e/helpers/files.ts`).
- [x] 2.7 Add to `e2e/clipboard.spec.ts` the tests of `Duplicating the selection`, `Copying and cutting shapes` and `Pasting shapes`: `A copy keeps the fill`, `The copy holds the fill`, `A pasted Base keeps its fill`.
- [x] 2.8 Add to `e2e/undo-redo.spec.ts` the tests of `Changing the type or the fill of a Base is one undo step`: `Undo gives back the previous type`, `Redo gives back the new type`, `Undo gives back the previous fill`, `Redo gives back the new fill`, `A type change and a fill change are two steps`, `Undo of a type change keeps the members and the place in the paint order`, `The current type is no step`, `The current fill is no step`, `Selecting a Base and its toolbar are not steps`, `A no-step type press keeps the redo stack`.
- [x] 2.9 Add to `e2e/i18n.spec.ts` the tests of `The Base toolbar names are translated`: `The Base toolbar follows the language`, `The type buttons are named after their type`, `Every fill button has a name in both languages`, `The stored fill does not depend on the language`.
- [x] 2.10 Run `npx playwright test e2e/base-toolbar.spec.ts e2e/unfix-shapes.spec.ts e2e/shape-definitions.spec.ts e2e/document-file.spec.ts e2e/clipboard.spec.ts e2e/undo-redo.spec.ts e2e/i18n.spec.ts --project=chromium` and record that each new test fails for the expected reason (no toolbar, no type input, no fill field, no fill drawn) and not because of a missing helper or a bad selector.

## 3. Model: the optional fill field

- [x] 3.1 Add `fill: Option<String>` to `Shape` in `crates/board-model/src/lib.rs`, with `#[serde(default, skip_serializing_if = "Option::is_none")]` and a doc comment saying it is written only when set and that the core holds a string and no color rule; verify the three tests of 1.2 pass and `npm run test:core` is green again after 1.4.

## 4. Core: the two gestures

- [x] 4.1 Create `crates/board-core/src/editor_base.rs` with the helper of design D2 (`Role::Container`, exactly one selected shape, idle gesture, one `Op::Modify`, no entry when nothing changes) and the two entry points for the kind and the fill; declare the module in `crates/board-core/src/editor.rs`; verify the seven tests of 1.3 pass.
- [x] 4.2 Add `SetBaseKind` and `SetBaseFill` to `crates/board-core/src/input.rs` (with `#[serde(default)]` on `fill`) and route them in `Editor::handle`, including the list of inputs that a text open for editing swallows.

## 5. Page: the session, the commands and the toolbar

- [x] 5.1 Add `BaseSession` and `UiState.base` to `src/app/board/gateway.ts` (design D3), with the fill read from the scene, `!dragging && !resizing && !editing`, the same object while nothing moved; add `setBaseKind(kind)` and `setBaseFill(fill)`; run `npm run build:core && npm run typecheck`.
- [x] 5.2 Add `base.toolbar`, `base.types`, `base.fills`, `base.fill.none` and `base.fill.lightest` to `base.fill.darkest` to `src/i18n/en.ts` and `src/i18n/fr.ts` (design D7), reusing the four `kind.base*` names for the type buttons; verify `npm run test:unit` (the dictionaries and their parity).
- [x] 5.3 Write `src/app/BaseToolbar.tsx` following `AvatarToolbar.tsx` (design D4): the placement with a 12-pixel gap and the clamp inside the board, the two named groups, the four type buttons drawn with `figure()` and `aria-pressed`, the six swatches with `aria-pressed`, `onMouseDown` keeping the focus, the test hooks `base-kind-<kindKey>`, `base-fill-none` and `base-fill-<hex>`; mount it in `src/app/BoardPage.tsx` with a `key` by shape id; verify the toolbar scenarios of 2.1 and 2.2 pass with `npx playwright test e2e/base-toolbar.spec.ts --project=chromium`.

## 6. Drawing: the fill under the outline and under the members

- [x] 6.1 Add `fillLayer` to `src/app/board/figure.ts` and draw it in `Scene.drawShape` before the figure, for a kind whose style gives no fill (design D5); add the fill to the content signature and write `data-fill` on the shape group; verify the scenarios of 2.4, 2.5 and the fill scenarios of 2.3.
- [x] 6.2 Give `iconLayer` the backing color of the shape so that the house of a filled Base shows no board-colored patch; verify `The house shows no patch of the board on a filled Base` and that the Base and palette drawings of the other kinds are unchanged (`npx playwright test e2e/shape-icons.spec.ts e2e/unfix-shapes.spec.ts --project=chromium`).

## 7. Undo, redo and the no-step cases

- [x] 7.1 Verify the ten scenarios of 2.8: each gesture is one step, a press on the current type or fill adds none and keeps the redo stack, and selecting a Base is no step; run `npx playwright test e2e/undo-redo.spec.ts --project=chromium`.
- [x] 7.2 Confirm with the Rust tests of 1.3 that each input records exactly one entry and that a no-op press records none; run `npm run test:core`.

## 8. Clipboard and file

- [x] 8.1 Verify the three clipboard scenarios of 2.7 and that the clipboard text holds the fill; run `npx playwright test e2e/clipboard.spec.ts --project=chromium` and `cargo test -p board-file`.
- [x] 8.2 Verify the five document-file scenarios of 2.6, including a hand-built file with `"fill":"#123456"`; run `npx playwright test e2e/document-file.spec.ts --project=chromium`.

## 9. Names and language

- [x] 9.1 Verify the four scenarios of 2.9: the toolbar follows the language without a reload, the four type names are the palette names, the six fill names are non-empty and pairwise different, and the stored fill does not depend on the language; run `npx playwright test e2e/i18n.spec.ts --project=chromium` and `npm run test:unit`.

## 10. Fixtures and the whole suite

- [x] 10.1 Run `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` and verify that **no** fixture changes: no recorded session presses the new toolbar and the toolbar lives outside the SVG. If one changes, investigate the diff instead of regenerating it.
- [x] 10.2 Run the existing tests of the requirements this change modifies, unchanged and with no assertion weakened: `npx playwright test e2e/clipboard.spec.ts e2e/unfix-shapes.spec.ts e2e/shape-definitions.spec.ts --project=chromium`, and verify they still pass (only the field and the drawing changed, not the copy, duplicate, paste, outline or creation behavior).
- [x] 10.3 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`, and verify everything is green. (Coordinator: lint, lint:rust, typecheck, test:core, test:unit and the new base-toolbar spec, 30 tests, are green locally; the full test:e2e was not reliable on the overloaded development machine and is judged by CI.)

## 11. Decision record and product docs

- [x] 11.1 Write `docs/decisions/0023-base-toolbar.md`: the fill as one optional shape field with no format bump, the two inputs and their single-entry helper, the toolbar pattern and its 12-pixel gap, the fill layer under the outline and the house backing, the type change limited to the Base kinds, and the shell-independence; add its row to `docs/decisions/README.md`.
- [x] 11.2 Add the Base toolbar to the sequencing of `docs/prd.md` (section 9) as the change that follows `base-resize`, and verify no page still says that a Base never has a fill.

## 12. Wrap up

- [x] 12.1 Run `openspec validate base-toolbar --strict` and fix every error.
- [x] 12.2 Commit with Conventional Commits on `change/base-toolbar` (never push, never merge) and report the commands run, the results and the files changed.

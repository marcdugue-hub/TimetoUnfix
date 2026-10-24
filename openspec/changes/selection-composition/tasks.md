# Tasks

## 1. The order of the selection

- [ ] 1.1 Write the failing Playwright tests in `e2e/board-interaction.spec.ts` for `Selecting shapes › Shift-click appends the shape at the end of the selection`, `Selecting shapes › Removing a shape keeps the order of the others` and `Selecting shapes › A click without Shift starts a new selection`, using `selectedIds` (it reads the delta order); run `npx playwright test e2e/board-interaction.spec.ts --project=chromium` and watch them fail
- [ ] 1.2 Add the failing Rust unit tests of the brush order in `crates/board-core/src/editor_tests.rs`: a rectangle over two shapes gives them top-edge-then-left-edge order, the same with a lasso and with Shift, and a click on a shape already selected by a brush keeps the order; run `npm run test:core` and watch them fail
- [ ] 1.3 Sort the ids `Editor::brush_move` builds by `(y, x)` (top edge, then left edge), run `npm run test:core` then the Playwright tests of 1.1, and check the existing rectangle and lasso scenarios stay green

## 2. The arithmetic of the eight commands

- [ ] 2.1 Write the failing Rust unit tests in `crates/board-core/src/compose.rs` (module `tests`) for the plan of a command: the reference is the first eligible shape, a carried member is skipped and cannot be the reference, the target box of each of the eight commands, the top-left anchoring of a size, a size floored at the minimum of the kind, an avatar skipped by the two size commands, and the text minimum used for a Post-it when it is given; run `npm run test:core` and watch the module fail to compile
- [ ] 2.2 Implement `compose.rs` (D3) with `ComposeCommand`, the reference rule, the target boxes, the minimum floor and the text minimum, and add `ComposeCommand`, `TextMin` and `Input::Compose` to `crates/board-core/src/input.rs` (D2); run `npm run test:core` until the tests of 2.1 pass and `cargo clippy` stays clean

## 3. One compose input, one history entry

- [ ] 3.1 Write the failing Rust unit tests in `crates/board-core/src/editor_tests.rs` for the input: a command changes the shapes and records exactly one entry, undo restores every changed shape and redo restores them exactly, a command that changes nothing records no entry and keeps the redo stack, a command sent during a drag or with a text open changes nothing, the members of a selected Base follow it (offset for a move, `Scale` for a size with `scale_members` on, still when off), and the selection is untouched; run `npm run test:core` and watch them fail
- [ ] 3.2 Implement `crates/board-core/src/editor_compose.rs` (D5, D6): the guard, the snapshot of the selection and of the members of the selected Bases, the apply and the single `Entry::between`; run `npm run test:core` until 3.1 passes
- [ ] 3.3 Add the `compose` relay to `src/app/board/gateway.ts` (`compose(command)`, one recorded input, the text minima of D4 measured through `Scene::neededHeight` for the selected Post-its and free texts) and run `npm run typecheck`

## 4. The composition palette

- [ ] 4.1 Write the failing Vitest cases in `src/i18n/i18n.test.ts` for the nine new keys (`compose.toolbar` and the eight commands): present in both languages, no empty value, the eight labels different from each other and different between French and English; run `npm run test:unit` and watch them fail
- [ ] 4.2 Add `compose.toolbar`, `compose.sameWidth`, `compose.sameHeight`, `compose.alignLeft`, `compose.alignCenter`, `compose.alignRight`, `compose.alignTop`, `compose.alignMiddle` and `compose.alignBottom` to `src/i18n/en.ts` and `src/i18n/fr.ts` with the English and French names the spec gives, and the eight `ui-compose-*` pictograms to `assets/pictos/` with their rows in `assets/pictos/README.md`; run `npm run test:unit` until it passes
- [ ] 4.3 Write the failing Playwright tests in `e2e/selection-composition.spec.ts` for `The composition palette shows for several selected shapes`: appears for two selected shapes, appears after a rectangle selection, the eight buttons in order and named in English, the names follow the language, a button is named by its tooltip too, under the selection when there is no room above, inside the board at the right edge, not shown for one shape, gone with the selection, hidden while dragged and back after the drop, hidden while a text is open, follows the camera, keeps its size when the camera zooms, a press keeps the selection, and works with the keyboard; run the file and watch the fifteen fail
- [ ] 4.4 Build `src/app/CompositionPalette.tsx` on the pattern of `BaseToolbar` (D8) and add the `composition` session to `UiState`/`BoardGateway` and to `BoardPage`; run the Playwright file of 4.3 until the fifteen tests pass, plus `npm run lint` and `npm run typecheck`

## 5. The commands end to end

- [ ] 5.1 Write the failing Playwright tests for `The first selected shape is the reference`: the first clicked shape is the reference, a removed shape leaves the order of the others, a rectangle selection reads its reference from the top-left, a lasso selection reads its reference from the top-left, and a carried member is not the reference; run them and watch them fail
- [ ] 5.2 Write the failing Playwright tests for `Same width and same height copy one side of the reference`: same width, same height, an avatar left as it is, a shape stopped at the minimum width of its kind, and a Post-it that keeps the height its text needs; run them and watch them fail
- [ ] 5.3 Make 5.1 and 5.2 pass with the palette of 4.4 and the core of 2 and 3, checking that the reference test of 5.1 needs no page change (the order is already read by the core)
- [ ] 5.4 Write the failing Playwright tests for `The alignment commands put one edge or center on the reference`: the six commands, each asserting the edge or center and that the size and the other coordinate did not change; run them and watch them fail, then make them pass
- [ ] 5.5 Write the failing Playwright tests for `A Base selected with a member carries that member`: a member follows its Base when the Base is aligned, a selected member of a selected Base is not aligned on its own, and a member whose Base is not selected is aligned alone; run them and watch them fail, then make them pass

## 6. The non-overlap rules while composing

- [ ] 6.1 Write the failing Rust unit tests for `farthest_free_scalar` in `crates/board-core/src/geometry.rs`: a free interval gives the target, a blocked start gives the start, a block in the middle gives the contact within `BISECT_TOLERANCE`; run `npm run test:core` and watch them fail
- [ ] 6.2 Implement `farthest_free_scalar` and the ordered sweep of D7 in `editor_compose.rs`, with the footprint after scaling, the pair exemption and the nearest-first order; run `npm run test:core`
- [ ] 6.3 Write the failing Playwright tests for `A composition command stops Bases at contact`: an alignment stops a Base at contact, the Bases are placed from the nearest to the farthest, the footprint of a stopped Base counts its members, with the rule off an alignment is exact, same width stops a Base at contact, a Base stopped by same width uses the members at their current size, and Bases that already overlap are not constrained; run them and watch them fail, then make them pass on the core of 6.2
- [ ] 6.4 Write the failing Playwright tests for `A member resized by a composition command respects the member resize rule` and `Same width scales the members of a Base horizontally` / `With the member scaling off a composed resize keeps the members still` in `e2e/base-non-overlap.spec.ts` and `e2e/shape-resize.spec.ts`; run them and watch them fail, then make them pass (the member sweep and `member_non_overlap`, the `Scale` of `shape-resize`)

## 7. Undo and redo of every command

- [ ] 7.1 Write the failing Playwright tests in `e2e/undo-redo.spec.ts` for `A composition command is one undo step`: one per command (same width, same height, align left, align center, align right, align top, align middle, align bottom, each undone and redone), the members carried by a Base, a command that changes nothing adds no step, and a command that changes nothing keeps the redo stack; run the file and watch the eleven fail
- [ ] 7.2 Make the eleven pass without touching the tests: the single `Entry::between` of 3.2 must already cover them; if one fails, fix the core, never the test

## 8. Checks before the apply step ends

- [ ] 8.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and `npm run test:unit` and fix every failure
- [ ] 8.2 Run the full `npm run test:e2e` and fix every failure without skipping or weakening a test
- [ ] 8.3 Update `docs/open-questions.md` if it still lists alignment or composition as open, and check that `src/layering.test.ts` and `crates/board-core/tests/layering.rs` still pass with the new modules

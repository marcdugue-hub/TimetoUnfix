# Tasks

Test names are `<Requirement> › <Scenario>` exactly as in the specs of this change. For every group, write the tests first, run them one by one and watch them fail for the right reason, then implement. Run `npx playwright test e2e/<file>.spec.ts --project=chromium` on a port of your own (`TTUFX_PORT`) if 5173 is taken by another checkout.

## 1. The kind in the table of definitions

- [x] 1.1 Write failing Rust tests in `crates/board-model/src/definitions.rs`: the table holds 42 keys with `legend`; only the legend has a `layout`; only the legend is `unique`; the headings listed in "Every kind has a definition" are stated by the right kinds and by no other; the role of the legend equals the role of the Post-it (not contained, not a container, surface hit, outside the footprint, not a peer) and its layer is 100; no resize, no text, not rotatable. Verify with `npm run test:core` that they fail
- [x] 1.2 Add the `legend` row, `LegendHeading`, `LegendLayout` (width 300, padding 12, header 32, row 28, cell 24), `legend_heading`, `layout` and `unique` to `ShapeDef`, and give each listed kind its heading. Verify `npm run test:core` passes and `src/core-pkg` types regenerate (`npm run build:core`)
- [x] 1.3 Update the tests that count the kinds with the same intention (41 to 42, 13 hidden to 14): `e2e/shape-definitions.spec.ts` (scenarios "Every kind has a definition › The table holds 32 kinds", "› The palette lists the defined kinds", "A definition says whether a kind is a Crew or a Forum for the carrying rule › Every Crew and every Forum says it"), `src/i18n/i18n.test.ts`, `e2e/i18n.spec.ts`; add the scenarios "Every kind has a definition › The legend is the other kind that has no parent", "› Only the legend has an automatic size" and "› The legend lists the kinds that stand for a symbol". Watch the new ones fail, then pass

## 2. The rows (pure function, `cargo test` first)

- [x] 2.1 Write failing unit tests in `crates/board-core/src/legend.rs` for each scenario of "The legend lists the symbols actually used" that needs no browser: order of the headings; one row for two shapes of a kind; one row per lifecycle number including 12; a Base drawn as a marker adds the marker row and no type row; a marker next to a Base; the Lead row from `avatar.lead`; Post-it, free text and Member avatar not listed; the old `turf` kind; the legend does not list itself; an empty list. Verify they fail with `npm run test:core`
- [x] 2.2 Implement `rows(doc)` and `LegendRow` (a key and numbers, no text) and make the unit tests pass; export `legend_rows()` from `crates/board-wasm` and check the generated type. Verify `npm run test:core` and `npm run lint:rust`
- [x] 2.3 Add a Rust test that `rows` is a function of the shapes only: the same shapes in another paint order, another parent or another group give the same rows. Verify it passes

## 3. The box, the input and the settle

- [x] 3.1 Write failing Rust tests for "The legend is a free shape of automatic size": an empty legend is 300 by 84, three rows 300 by 140, one more row adds 28 to the height with the top left corner kept, the settle runs after undo, redo and open, and a replay of a session with a legend checks the size after every step (design D4). Verify they fail
- [x] 3.2 Implement `layout` sizing and `settle_legend` (no history operation), called after each `handle`, undo, redo, `open` and `seed`. Verify the Rust tests pass and `crates/board-core/tests/determinism.rs` and the replay tests still pass with no fixture regenerated
- [x] 3.3 Write failing Rust tests for `Input::ShowLegend`: with no legend it creates one centered on the viewport center at any camera, selects it, records one entry, and the shape is in front of the Post-its created before; with a legend it selects it, recenters the camera at the same zoom and records nothing and leaves the modified flag as it was; with two legends it takes the first in the paint order. Verify they fail
- [x] 3.4 Implement `Input::ShowLegend { width, height, t }` and its wasm binding, and keep `crates/board-core/tests/layering.rs` green. Verify `npm run test:core`
- [x] 3.5 Make the size commands of `selection-composition` skip a shape whose definition has a `layout`, after a failing Rust test and then the Playwright test "The legend is a free shape of automatic size › A size command leaves the legend as it is"

## 4. The page: names, button, drawing

- [x] 4.1 Write failing Vitest tests in `src/i18n/i18n.test.ts`: `kind.legend`, `legend.empty`, `legend.baseMarker`, `legend.lead`, `legend.stage` exist in `fr` and `en`, with the texts of "The legend is named in both languages", no two kinds share a name (42 names), and the stage text keeps `{n}` and `{name}` in both languages. Verify they fail
- [x] 4.2 Add the keys to `src/i18n/en.ts` and `src/i18n/fr.ts` and make the Vitest tests pass
- [x] 4.3 Write failing Playwright tests in `e2e/legend.spec.ts` for "The Legend button inserts the legend or finds it": "The Legend button follows the Text tile", "The button inserts a legend on an empty board", "The legend is inserted at the center of the view", "A second press selects the existing legend", "The button is not a pressed tile". Verify each fails
- [x] 4.4 Add `assets/pictos/ui-legend.svg` (Lucide `list`, ISC, check `assets/pictos/LICENSE-lucide.txt`) with its row in `assets/pictos/README.md`; add the Legend button to the Notes group of `src/app/Palette.tsx` (`data-testid="palette-legend"`, icon only, name and tooltip from `kind.legend`, never pressed) and the `showLegend` method to `BoardGateway`. Verify the tests of 4.3 pass and `npm run lint` and `npm run typecheck` pass
- [x] 4.5 Write failing Playwright tests for "The legend is drawn from its rows with the figures of the shapes" (every scenario, reading the `data-part` and fill of the miniatures) and a Vitest test for the pure part of the layout (positions of the lines from the `layout` numbers, the clip of a long name)
- [x] 4.6 Draw the legend in `scene.ts` with the miniatures from `figure.ts`, `star.ts`, `badge.ts`, `team.ts` and `marker.ts` called with the 24 by 24 cell, the Lead disc and the marker without a name; let the gateway read `legend_rows()` when a delta touches the shapes and the scene holds a legend. Verify the tests of 4.5 pass, with no shadow when the switch is on

## 5. What is listed, live, and the language

- [x] 5.1 Write failing Playwright tests for "The legend lists the symbols actually used" (all scenarios: three rows in order, French names, the headings in order, one row for two shapes, one per lifecycle number, the marker rows, the Lead row, notes not listed, the empty legend, a hidden shape) and verify each fails
- [x] 5.2 Make them pass (the code of 2.2 and 4.6 should already do it); fix whatever is left. Verify `npx playwright test e2e/legend.spec.ts --project=chromium`
- [x] 5.3 Write failing Playwright tests for "The legend follows the document as it changes" (delete the last Crew, delete one of two, change the Base type, create a symbol, change the badge number, undo and redo, open a file) and make them pass
- [x] 5.4 Write failing Playwright tests for "The legend is named in the language of the document" and for the scenarios of "The legend is named in both languages" in `e2e/i18n.spec.ts` (button, header, empty line, rows like the tiles, marker rows, stage rows, switching relabels, name on the board, no text editing) and make them pass

## 6. The free shape

- [x] 6.1 Write failing Playwright tests for the remaining scenarios of "The legend is a free shape of automatic size": created at its size, the height follows the rows, a new row grows it downward, moving is one undo step, no handles, no parent, a Base is not stopped, in front of the Crews, hit on its whole surface. Verify each fails, then fix what does not already pass
- [x] 6.2 Write failing Playwright tests for "Deleting the legend is a deletion like any other" (Delete removes it, undo gives it back with the current rows, deleting a listed shape keeps it) and make them pass

## 7. Copy, cut, paste, duplicate

- [x] 7.1 Write failing Rust tests in `crates/board-core/tests/clipboard.rs` for the refusal (D9): the legend of a fragment is dropped while one exists, the other shapes are added, a fragment of only the legend adds no entry and keeps the selection, a duplicate and an Alt drag add no second legend, a paste after a cut adds one, a legend pasted into a document lists that document. Verify they fail
- [x] 7.2 Write the failing Playwright tests of the `clipboard` delta in `e2e/clipboard.spec.ts` with the real shortcuts ("A document holds one legend, so a legend is not pasted or duplicated beside it" › every scenario). Verify they fail
- [ ] 7.3 Implement the filter on `unique` in the paste, the duplicate and the Alt drag, and make 7.1 and 7.2 pass; check that the clipboard text holds the kind and no row. Verify `npm run test:core` and the clipboard spec

## 8. Undo and redo (own task)

- [x] 8.1 Write the failing Playwright tests of the `undo-redo` delta in `e2e/undo-redo.spec.ts` with the real shortcuts, one per scenario of "Inserting, moving and deleting the legend are undo steps" (undo removes, redo brings back the same id, a second press adds no step, a second press keeps the redo stack, the change of rows is part of its gesture, undo of a type change restores the row, undo of a deletion, a second press leaves the document unchanged). Verify each fails
- [x] 8.2 Fix whatever the tests find (the settle after undo and redo, the entry of the insertion, the unchanged modified flag) and make them pass

## 9. The file

- [x] 9.1 Write the failing Playwright tests of the `document-file` delta in `e2e/document-file.spec.ts` with the helpers of `e2e/helpers/files.ts` (a legend survives a save and an open, writes only its kind, a document without a legend is unchanged, the size comes from the rows when the file is opened, the language of the file, a repeatable save, both languages give the same file, two legends open). Verify they fail
- [x] 9.2 Fix whatever the tests find in `crates/board-wasm/src/file.rs` and the open path, with no new field and the format version 1, and make them pass. Verify `npm run test:core`

## 10. Close the step

- [x] 10.1 Write `docs/decisions/0051-legend.md` (context, the decisions D1 to D12 in short, consequences) and add its row to `docs/decisions/README.md`; check `AGENTS.md` and `README.md` need no change
- [x] 10.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, then the full `npm run test:e2e`, and verify all pass with no test skipped, weakened or deleted and no fixture regenerated (`git diff --stat crates/board-core/tests/fixtures` is empty)

# Tasks

## 1. The model behind the fill of a Post-it, without a browser

- [x] 1.1 Write the failing Rust tests of `crates/board-model` first: the fill source of every
      kind (the four Bases `Shape`, the Post-it `ShapeOrKind`, every other kind `Kind`), the
      `outline()` helper deriving the source from its fill, and the Post-it row keeping its default
      `#fff3a0` and its border `#d9c24a`; run `npm run test:core` and watch them fail
- [x] 1.2 Implement `FillSource` in `Style`, the derivation in `outline()` and the Post-it
      override; make `npm run test:core` pass and `npm run lint:rust` clean
- [x] 1.3 Write the failing Rust tests of `crates/board-core` next: `SetFill` gives and clears the
      fill of the only selected Post-it as one history entry, refuses a Crew, a Turf, a Forum, an
      avatar and a free text, adds nothing for the fill it already holds, nothing during a gesture,
      and is swallowed while a text is open; run `npm run test:core` and watch them fail
- [x] 1.4 Rename `Input::SetBaseFill` to `Input::SetFill` and `Editor::set_base_fill` to
      `set_fill`, replace `change_shape_of_family` with one `change_shape` taking a predicate on the
      definition, and read the fill source of the definition in it; make `npm run test:core` and
      `npm run lint:rust` pass
- [x] 1.5 Write `src/app/colors.test.ts` first (Vitest, it fails): the six entries of the table in
      order with the default yellow first and no hex of its own, the five other hexes, `darkerTone`
      returning the expected border of each of them, a border darker than its fill, a contrast of at
      least 7:1 with `#1f1f1f`, and no tone for a value that is not `#rrggbb`; run
      `npm run test:unit` and watch it fail
- [x] 1.6 Implement `POST_IT_COLORS` and `darkerTone` in `src/app/colors.ts` and make
      `npm run test:unit` pass, `src/layering.test.ts` included

## 2. The drawing of a colored Post-it (`shape-definitions` and `post-it`)

- [ ] 2.1 Write the failing Playwright tests of the two capabilities in `e2e/post-it.spec.ts` and
      `e2e/shape-definitions.spec.ts`, named exactly: "The six colors are offered in order", "A new
      Post-it is yellow and marks the default", "The current color is marked", "Choosing a color
      changes the fill and the border and closes the palette", "The border is a darker tone of the
      fill", "Choosing the default removes the color", "The text stays readable on every color",
      "Escape closes the color palette and keeps the color", "The color is not in the text", "A
      color keeps the other fields of the Post-it" and "A Post-it is drawn with the fill of its
      shape"; run
      `npx playwright test e2e/post-it.spec.ts e2e/shape-definitions.spec.ts --project=chromium` and
      watch them fail
- [ ] 2.2 Draw the fill of the shape in `src/app/board/scene.ts` and the computed border in
      `figure.ts` (the fill source, the surface the shadow reads, `data-fill` on the group, the fill
      and the stroke of `data-part="body"`), and make the drawing scenarios pass
- [ ] 2.3 Carry the current fill, the default fill of the kind and the fillable flag in the
      `TextSession` of `src/app/board/gateway.ts` (with its memoization) and wire `setFill` for the
      new toolbar button
- [ ] 2.4 Add the i18n keys of the button, the palette and the six names to `src/i18n/en.ts` and
      `fr.ts`, and verify `npm run typecheck` and `npm run test:unit` pass
- [ ] 2.5 Draw `src/app/PostItColorPalette.tsx` on `SubPalette`, `IconButton` and `FillSwatch`, and
      put its Color button first in `PostItToolbar.tsx`, shown for a Post-it only; make every
      scenario of 2.1 pass
- [ ] 2.6 Update the two existing assertions of the Post-it toolbar that follow the third button
      ("The text toolbar appears on selection" and "The text toolbar has no visible text"), with the
      same intention and the same names, and verify the free text keeps its two buttons with
      `npx playwright test e2e/post-it.spec.ts e2e/free-text.spec.ts --project=chromium`

## 3. One color choice is one undo step (`undo-redo`)

- [ ] 3.1 Write the failing Playwright tests in `e2e/undo-redo.spec.ts`, named exactly: "Undo gives
      back the previous color", "Redo gives back the new color", "The current color is no step", "A
      color and a text style are separate steps" and "Undo of a color moves nothing"; run
      `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and watch them fail
- [ ] 3.2 Verify that the generalized command records one history entry per choice, that a press on
      the current color adds none and keeps the redo stack, and that opening, closing or leaving the
      palette adds none; make the five scenarios pass

## 4. The fill of a Post-it and the text style stay apart (`text-style`)

- [ ] 4.1 Write the failing Playwright tests in `e2e/text-style.spec.ts`, named exactly: "A fill
      choice keeps the font and the text color", "A text color choice keeps the fill" and "The fill
      of a Post-it is not a text color"; run
      `npx playwright test e2e/text-style.spec.ts --project=chromium` and watch them fail
- [ ] 4.2 Verify that the two sub-menus change only their own choice, that the text color palette
      keeps its twelve swatches and Automatic, and make the three scenarios pass

## 5. The color travels through the clipboard (`clipboard`)

- [ ] 5.1 Write the failing Playwright tests in `e2e/clipboard.spec.ts`, named exactly: "A duplicate
      keeps the color", "The copy holds the color", "A pasted Post-it keeps the color" and "A copy
      does not change the original"; run
      `npx playwright test e2e/clipboard.spec.ts --project=chromium` and watch them fail
- [ ] 5.2 Verify that the copied record, the paste in the same window and the paste in another
      window keep the field, and make the four scenarios pass

## 6. The color travels in the file (`document-file`)

- [ ] 6.1 Write the failing Playwright tests in `e2e/document-file.spec.ts`, named exactly: "A
      Post-it color survives a save and an open", "A Post-it with no color writes no fill field", "A
      file without a Post-it color opens in the default yellow", "A color read from a file is kept
      and drawn" and "Saving a colored Post-it is repeatable"; run
      `npx playwright test e2e/document-file.spec.ts --project=chromium` and watch them fail
- [ ] 6.2 Verify that the codec writes the `fill` field only when it is set, reads it back exactly,
      keeps the format version at 1 and stays byte for byte repeatable, and make the five scenarios
      pass

## 7. Undo, parity and layering

- [ ] 7.1 Task of its own for undo/redo: verify with the shortcut that one color choice is undone
      and redone in one step each, that the color the note already shows adds no step, and that the
      history after a palette opened and closed is the one before it
      (`npx playwright test e2e/undo-redo.spec.ts --project=chromium`)
- [ ] 7.2 Check that no parity fixture changes: `npm run test:core` replays
      `crates/board-core/tests/fixtures/` unchanged, and `npx playwright test e2e/replay-fixtures.spec.ts
      --project=chromium` passes without a regeneration
- [ ] 7.3 Check the layers: `src/layering.test.ts` (no page module but the gateway reads a value of
      the WASM package) and `crates/board-core/tests/layering.rs` pass in `npm run test:unit` and
      `npm run test:core`

## 8. Full verification and the decision record

- [ ] 8.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and
      `npm run test:unit`, and make every one of them pass
- [ ] 8.2 Run `npm run test:e2e` and make the whole Playwright suite pass; the only tests edited are
      the two assertions of 2.6, whose intention does not change (the toolbar now holds a third
      button), and the commit message says so
- [ ] 8.3 Write `docs/decisions/0037-post-it-colors.md` (the field reused, the fill source of a
      kind, the six colors and their contrast, the computed border, the removal of the default on
      Yellow, nothing shell-dependent) and add its row to `docs/decisions/README.md`
- [ ] 8.4 Verify the commit: Conventional Commits, on `change/postit-colors`, no push, no file
      larger than 20 MB

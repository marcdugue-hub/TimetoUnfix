# Tasks

## 1. The placement arithmetic, without a browser

- [ ] 1.1 Write `src/app/palette/place.test.ts` first (Vitest, it fails): the palette opens above the
      toolbar with an 8-pixel gap when it fits, below it when it does not, its left edge is centred on
      the trigger and stays inside the board on both sides, and `maxHeight` is the room left on the
      chosen side; run `npm run test:unit` and watch it fail
- [ ] 1.2 Implement `src/app/palette/place.ts` (`placeSubPalette`) and make `npm run test:unit` pass,
      including the 1-pixel border of the toolbar so that the measured gap is exactly 8 pixels
- [ ] 1.3 Check that `src/layering.test.ts` still passes: the new module imports no value of
      `src/core-pkg` (`npm run test:unit`)

## 2. The shared secondary palette (`shape-toolbar`)

- [ ] 2.1 Write the failing Playwright tests of "Every sub-menu of a toolbar opens in a secondary
      palette" in `e2e/shape-toolbar.spec.ts`, named exactly:
      "A sub-menu palette opens above its toolbar", "A sub-menu palette goes below the toolbar when
      there is no room above", "A sub-menu palette stays inside the board", "The toolbar keeps its
      size when a sub-menu palette opens", "The button that opened a sub-menu palette stays marked",
      "A choice closes the sub-menu palette and is one undo step", "Escape closes the sub-menu palette
      and returns the focus", "A press outside the sub-menu palette closes it", "A press on the
      sub-menu palette keeps the selection", "Opening a second sub-menu palette closes the first",
      "A sub-menu entry is chosen with the keyboard", "A change of the selection closes the sub-menu
      palette", "A gesture closes the sub-menu palette", "The sub-menu palette follows the toolbar
      when the camera pans"; run `npx playwright test e2e/shape-toolbar.spec.ts --project=chromium`
      and watch them fail
- [ ] 2.2 Implement `src/app/SubPalette.tsx` (position from 1.2, `role="group"`, accessible name,
      `data-testid`, Escape captured on `window` with the focus returned to the trigger, outside
      press ignoring the palette and the toolbar, arrows moving between the entries) and make the
      fourteen tests pass
- [ ] 2.3 Replace `ColorMenu` and `FontMenu` with palettes built on `SubPalette`, keeping the trigger
      markup, `aria-expanded`, the entries, their order, their test ids and their marking; run
      `npx playwright test e2e/shape-toolbar.spec.ts e2e/text-style.spec.ts --project=chromium` and
      verify that every existing scenario of the two files still passes once the fill and the
      palette test ids are updated
- [ ] 2.4 Replace the per-menu booleans of `ShapeToolbar`, `BaseToolbar`, `PostItToolbar`,
      `AvatarToolbar` and `TextToolbar` with one open-palette state each, so that opening one closes
      the other; verify with "Opening a second sub-menu palette closes the first"
- [ ] 2.5 Task of its own for undo/redo: verify that a choice made in a palette is one undo step and
      one redo, that closing a palette (Escape, outside press, second palette, selection change,
      gesture) adds no step, by running "A choice closes the sub-menu palette and is one undo step"
      and the undo tests of `e2e/undo-redo.spec.ts` that press a sub-menu entry

## 3. The fill of a Base behind one button (`base-toolbar`)

- [ ] 3.1 Write the failing Playwright tests in `e2e/base-toolbar.spec.ts`: "The toolbar holds one
      fill button", "The Base toolbar keeps its width when the fill palette opens", "The no-fill
      swatch carries the diagonal mark", and update the ten fill scenarios to open the palette
      first ("A new Base has no fill", "The seven swatches are in order", "Choosing a grey sets the
      fill", "Choosing White sets a white fill", "The current fill is marked", "Choosing White is one
      undo step", "Choosing the current fill adds no step", "Pressing White again adds no step", "No
      fill removes the fill", "No fill removes a white fill"); watch them fail
- [ ] 3.2 Add `data-testid="base-fill"` with the current fill, move the seven swatches into
      `base-fill-palette`, and draw the "no fill" mark with the shared SVG swatch
      (`data-part="fill-none-bar"`) on the button and in the palette; make the file pass
- [ ] 3.3 Task of its own for undo/redo: a fill choice is one step, redo gives it back, and choosing
      the current fill adds none; verify with the three scenarios above and the undo of a fill in
      `e2e/document-file.spec.ts`

## 4. The font and the text color everywhere (`text-style`, `post-it`, `free-text`, `rich-text`)

- [ ] 4.1 Write the failing Playwright tests "The sub-menus of the text toolbar open in a palette"
      (`e2e/post-it.spec.ts`), "The free text toolbar keeps its size when a palette opens"
      (`e2e/free-text.spec.ts`), "The formatting toolbar keeps its size when a palette opens" and
      "Escape closes the palette and keeps the text open" (`e2e/rich-text.spec.ts`); watch each fail
- [ ] 4.2 Wire `PostItToolbar`, `TextToolbar` and the shared text toolbar to `FontPalette` and
      `ColorPalette`; verify the four new scenarios and every existing scenario of
      `e2e/text-style.spec.ts`, `e2e/post-it.spec.ts`, `e2e/free-text.spec.ts` and
      `e2e/rich-text.spec.ts` pass, with `font-menu` read as `font-palette`
- [ ] 4.3 Verify that a font or a text color chosen while a text is open keeps the edit mode, the
      text, the selection and the caret, with the scenarios "A font chosen while editing shows at
      once", "A text color chosen while editing shows at once" and "A style choice keeps the
      selection", and that Escape in the palette does not close the edit mode

## 5. The faces of an avatar (`avatars`)

- [ ] 5.1 Write the failing Playwright test "The face grid opens in a palette" in
      `e2e/avatars.spec.ts` and update the face tests to read `avatar-face-palette`; watch the new
      test fail
- [ ] 5.2 Move the 125 faces into `SubPalette` inside `AvatarToolbar`, keeping the ids, the marking,
      the scroll and the choice that closes the palette; verify the nine face scenarios and the
      undo/redo scenarios of the file pass

## 6. The names (`i18n`)

- [ ] 6.1 Write the failing Playwright tests "The fill button is named in both languages", "The
      palettes are named in both languages" and "Switching the language keeps a palette open" in
      `e2e/i18n.spec.ts`; watch them fail
- [ ] 6.2 Add `base.fill` to `src/i18n/en.ts` and `fr.ts`, use the existing plural keys as the
      accessible names of the five palettes, and make the three scenarios pass; `npm run typecheck`
      and `npm run test:unit` stay green (the dictionary and layout tests)

## 7. The tests this change changes, and the checks

- [ ] 7.1 Update every remaining e2e test that pressed a menu entry or read an old test id
      (`e2e/document-file.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/i18n.spec.ts`,
      `e2e/avatars.spec.ts`, `e2e/base-toolbar.spec.ts`, and the helpers under `e2e/helpers/`), with
      the same intention, and run each changed file on its own
- [ ] 7.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` and
      `npm run test:unit`, then the full `npm run test:e2e`, and fix what fails without weakening a
      test
- [ ] 7.3 Write the decision record `docs/decisions/0036-sub-palettes.md` (the palette as an
      absolutely positioned child of the toolbar, one open state per toolbar, the fill mark, the
      test ids that changed) and add its row to `docs/decisions/README.md`
- [ ] 7.4 Commit on `change/sub-palettes` with Conventional Commits, the last message naming the
      test ids that changed (`font-menu` → `font-palette`, `avatar-grid` →
      `avatar-face-palette`, new `base-fill-palette`) and why the updated tests changed

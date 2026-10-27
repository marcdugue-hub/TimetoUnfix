# Tasks

Every test is named `<Requirement> › <Scenario>`, exactly as the spec states it, and is written and
seen failing before the code it covers. Set `TTUFX_PORT` when the dev server on 5173 belongs to
another checkout: never test against another checkout's server, and never kill it.

## 1. The field, the input and its normalization, without a browser

- [x] 1.1 Write the Rust tests first (they fail): `crates/board-model` writes `language` only when
      the document holds one, writes no field otherwise and reads a document without it;
      `crates/board-core` answers `SetDocumentLanguage` by writing one of the two codes, pushes no
      history entry, leaves the undo and redo stacks as they were and changes no shape, ignores a
      code it does not know, and drops an unknown code when a document is seeded or opened;
      `crates/board-wasm` gives the page the language of the document; `crates/board-file`
      round-trips the field, writes no field without one and keeps two saves byte for byte
      identical. Run `npm run test:core` and watch them fail
- [x] 1.2 Implement them: `Document.language` (design D1), the normalization at `seed` and `open`,
      `Input::SetDocumentLanguage` and its arm in the editor (design D2), and `Board::language()` in
      `crates/board-wasm` (design D3). Make `npm run test:core` pass
- [x] 1.3 Write the failing Vitest test of `isLanguage` in `src/i18n/i18n.test.ts` (the two codes
      true; `"de"`, `""`, `undefined` and a number false), run `npm run test:unit`, then implement
      it and make the file pass

## 2. The interface follows the document (`i18n`, `icon-toolbar`)

- [x] 2.1 Write the failing Playwright tests of the modified and new scenarios, named exactly:
      `e2e/i18n.spec.ts` — "A French locale starts in French" and "Any other locale starts in
      English" (the document also records no language), "Switching leaves the session as it is" (the
      shapes and the settings are unchanged and the document records the chosen language), "A file
      brings its language to its window", "A file without a language follows the host locale", "The
      language of a document is remembered by its file"; `e2e/icon-toolbar.spec.ts` — "Switching the
      language leaves the session as it is" (same change of `THEN`). Seed the French file with
      `e2e/helpers/files.ts` (`buildTtufx`); run
      `npx playwright test e2e/i18n.spec.ts e2e/icon-toolbar.spec.ts --project=chromium` and watch
      them fail
- [x] 2.2 Implement the language of the window (design D3): the gateway reads `board.language()`,
      resolves it against `host.locale()`, publishes it in the `UiState` and gives the stored
      language to the host; `setLanguage` sends the input and reads it back; `BoardPage` starts from
      the host locale, follows the subscription and calls `setLanguage` from the control. Add
      `HostAdapter.setDocumentLanguage` and its web implementation (design D4). Make 2.1 pass, then
      run `npx playwright test e2e/i18n.spec.ts e2e/icon-toolbar.spec.ts --project=chromium` green

## 3. The language in the file (`document-file`)

- [x] 3.1 Write the failing tests of "The language of the document travels in the file" in
      `e2e/document-file.spec.ts`, named exactly: "The chosen language is written in the file", "A
      document that never chose a language writes no field", "An older file opens with no language",
      "A language the application does not know reads as absent", "The language survives a save and
      an open", "Saving the language is repeatable"; and restate "The language does not change the
      file" of "Saving is repeatable" for a document that records no language, saved from a French
      window and from an English one. Read the archives with `e2e/helpers/files.ts` (`readTtufx`,
      `buildTtufx`, `manifestOf`); run the file and watch them fail
- [x] 3.2 Make them pass (the codec and the normalization of 1.2, the control of 2.2), then run
      `npx playwright test e2e/document-file.spec.ts --project=chromium` green

## 4. The language is not an undo step (`undo-redo`)

- [x] 4.1 Write the failing tests of "Selection, camera and settings are not undo steps" in
      `e2e/undo-redo.spec.ts`, named exactly: "Switching the language is skipped" (the drag is
      reverted and the document still records the chosen language) and "Switching the language keeps
      the redo stack" (a drag, its undo, a language change, and one redo gives the drag back); run
      the file and watch them fail
- [x] 4.2 Make them pass (the input of 1.2 records no history entry and clears no redo stack), then
      run `npx playwright test e2e/undo-redo.spec.ts --project=chromium` green

## 5. The menu of the desktop app (`desktop-shell`)

- [x] 5.1 Write the failing tests first, without Electron: `electron/labels.test.ts` for
      `languageFor` and `menuLanguage` (a French document, an English document, no document on a
      French host, no document on a German host, a value that is not a language),
      `electron/ipc.test.ts` for `parseLanguage` (`null`, both codes, a refused value) and for the
      channel list of the preload, and `electron/registry.test.ts` for `setLanguage`/`languageOf`;
      run `npm run test:unit` and watch them fail
- [x] 5.2 Write the failing scenarios of "The menu follows the language of the document of the
      focused window" in `e2e-desktop/locale.spec.ts`, named exactly, and keep the two carried-over
      ones: "Desktop: the menu follows the language of the document", "Desktop: an opened file
      brings its menu language", "Desktop: the menu of a window without a language is the host's",
      "Desktop: two windows show two menus in turn" (focus the window each assertion is about, open
      the file with `openThrough`, the dialogs stubbed by `e2e-desktop/helpers/session.ts`); run
      `npm run build` and `npm run test:desktop` and watch them fail
- [x] 5.3 Implement design D4 and D5: the `ttufx:set-document-language` channel and its parser, the
      preload function and its repetition in `TtufxApi`, the language of the window record, the
      `refreshMenu` of the `Shell`, the pure choice of `electron/labels.ts`, the rebuild with the
      remembered language in `electron/menu.ts`, and `app.on('browser-window-focus', refreshMenu)`
      in `electron/main.ts` with `installMenu(windows)`. Make 5.1 and 5.2 pass

## 6. Finish

- [x] 6.1 Write `docs/decisions/0041-document-language.md` with the choices of `design.md` and add
      its row to `docs/decisions/README.md`
- [x] 6.2 Run `npm run lint`, `npm run lint:fix` if needed, `npm run lint:rust`, `npm run typecheck`,
      `npm run test:core`, `npm run test:unit`, then the whole `npm run test:e2e` and
      `npm run test:desktop` (after `npm run build`), green
- [x] 6.3 Commit with Conventional Commits, on `change/document-language` only, and report

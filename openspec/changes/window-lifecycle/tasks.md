# Tasks

## 1. The saved revision marker in the core (`undo-redo`)

- [ ] 1.1 Write the failing core tests first: in `crates/board-core/src/history.rs` the saved depth
      survives a record, an undo and a redo and is moved by `mark_saved`; in
      `crates/board-core/src/editor_tests.rs` the document is modified after a step, after a change of
      a setting, of a property and of the language, unmodified at a seed and at an open, unmodified
      after an undo back to the saved depth and modified again after an undo past it or a redo; run
      `npm run test:core` and watch them fail
- [ ] 1.2 Implement design D1: the saved revision marker in `History`, the snapshot of the settings,
      the properties and the language in `Editor`, `Editor::modified()`, `Delta.modified` in every
      delta and in `full_delta()`, and `Board.mark_saved()` on the wasm binding; `npm run test:core`
      passes, and `crates/board-core/tests/layering.rs` still passes

## 2. The modified state in the page and the dot in the web title (`undo-redo`)

- [ ] 2.1 Write the failing Playwright tests of "The document knows whether it has changed since it
      was saved" in `e2e/undo-redo.spec.ts`, named exactly: "A change marks the document as
      modified", "Saving clears the modified state", "Save As clears the modified state", "Opening a
      file starts unmodified", "Undoing back to the saved state clears the marker", "Undoing past the
      saved state marks the document again", "Redo marks the document again", "A change of a setting
      marks the document", "A setting brought back to its saved value leaves no marker", "A change of
      the language marks the document", "A change of the properties marks the document"; run
      `npx playwright test e2e/undo-redo.spec.ts --project=chromium` and watch them fail
- [ ] 2.2 Write the failing Vitest tests of the two hosts: `src/host/web.test.ts` (the page title
      with the dot, `setDocumentModified` before and after `setDocumentTitle`, and the dot cleared
      again) and a TypeScript assertion that the gateway publishes `state.modified`; run
      `npm run test:unit` and watch them fail
- [ ] 2.3 Implement design D2 and D11: `HostAdapter.setDocumentModified(boolean)`, the web
      `applyTitle`, `UiState.modified` read from the delta, the gateway's report on change and at the
      end of every save attempt, and `board.mark_saved()` called only after the host confirms a
      write; the scenarios of 2.1 and the tests of 2.2 pass
- [ ] 2.4 Run `npx playwright test e2e/undo-redo.spec.ts e2e/document-file.spec.ts
      e2e/document-properties.spec.ts e2e/i18n.spec.ts --project=chromium` and check that the marker
      changes no existing assertion (an unmodified document shows no dot)

## 3. The shell's words, its title rule and its path index, without a browser

- [ ] 3.1 Write the failing Vitest tests: `electron/window.test.ts` (`titleFor` with the dot, with a
      document title, with a file, with neither), `electron/registry.test.ts` (the path index: set,
      move a window to another path, forget a closed window, two windows on two paths, one path
      never given twice), `electron/labels.test.ts` (the five new words in both tables) and
      `electron/ipc.test.ts` (the new channel in `CHANNELS` and in the preload's copy,
      `parseModified`); run `npm run test:unit` and watch them fail
- [ ] 3.2 Implement design D3, D4 and D10: `titleFor(..., modified)`, the path index and `forget` in
      `Windows`, the words `dontSave`, `cancel`, `saveQuestion`, `fileInUse`, `acknowledge` in both
      tables of `electron/labels.ts`, `CHANNELS.setDocumentModified` with `parseModified`, and the
      same list in `electron/preload.ts`; `npm run test:unit` passes

## 4. The desktop title and the macOS edited state (`desktop-shell`)

- [ ] 4.1 Write the failing desktop tests of "A modified window shows it in its title" in a new
      `e2e-desktop/window-lifecycle.spec.ts`, named exactly: "Editing marks the title of the
      window", "Saving clears the dot", "Opening a file shows no dot", "A failed save keeps the
      dot", "The edited state of the window follows the dot"; add the `modifyWindow` and
      `editedStateOf` helpers of `e2e-desktop/helpers/session.ts`; run `npm run build`, then
      `npx playwright test -c playwright.desktop.config.ts e2e-desktop/window-lifecycle.spec.ts`
      and watch them fail
- [ ] 4.2 Implement the rest of design D2 and D3 in the shell: the `set-document-modified` handler
      (validated, ignored when it is not from the page), the flag in `Windows`, `nameWindow`
      composing the dot and calling `setDocumentEdited` on macOS, and the page's `electronHost`
      wrapper; the scenarios of 4.1 pass, and "The edited state of the window follows the dot"
      asserts the platform state only where the platform has one

## 5. One window per file (`desktop-shell`, `document-file`)

- [ ] 5.1 Write the failing desktop tests of "A file is open in at most one window", named exactly:
      "Opening a file that is already open focuses its window", "A closed window releases its file",
      "Save As onto a file another window holds is refused", "Save As works again once a free path is
      chosen"; add to `e2e-desktop/helpers/session.ts` the `askOpen` helper (answers the dialog
      without waiting for a window) and to `e2e-desktop/helpers/dialogs.ts` the
      `dialog.showMessageBox` stub with its queue of answers and its recorded calls; add the
      `document-file` scenario "Desktop: Save As refuses the file of another window" to
      `e2e-desktop/save.spec.ts`; run the two files and watch them fail
- [ ] 5.2 Edit the one existing scenario the rules replace, with the same intention and the reason
      in the commit: "A window is never blocked" (`e2e-desktop/windows.spec.ts`) opens ten
      **different** valid files instead of the same one ten times, and still asserts ten windows,
      no alert and each document; watch it pass again after 5.3
- [ ] 5.3 Implement design D4, D5, D6 and D10: `Windows.forget` called from the `closed` event, the
      path check of the open handler that restores and focuses the window and answers `null`, the
      Save As check that shows the refusal and answers `null`, and the index kept by `setPath`; the
      scenarios of 5.1 and 5.2 pass

## 6. Close and quit ask about unsaved work (`desktop-shell`)

- [ ] 6.1 Write the failing desktop tests of "Closing a modified window asks", named exactly:
      "Closing a modified window asks for its changes", "Save in the question writes and closes",
      "Don't Save in the question closes without writing", "Cancel in the question keeps the
      window", "Save in the question of a window without a file asks where", "Canceling the save
      dialog of the question keeps the window", "An unmodified window closes without asking"; add
      the `closeWindow` helper of `e2e-desktop/helpers/session.ts`; run the file and watch them fail
- [ ] 6.2 Write the failing desktop tests of "Quitting with modified windows asks for each", named
      exactly: "Quitting with two modified windows asks for each", "Cancel on a window stops the
      quit", "Quitting without changes asks nothing"; add the `quitApp` helper (quit from the main
      process, as the system asks, and wait for the application to end or to stay); watch them fail
- [ ] 6.3 Implement design D7 and D10: the `close` handler with the three answers, the Save path that
      presses the window's own save key and waits for its next modified report (a resolver per
      window, dropped with the window), the `before-quit` walk in creation order with its Cancel, and
      the closing and quitting flags; the scenarios of 6.1 and 6.2 pass, and no close or quit opens a
      window, adds an undo step or touches a document it does not save

## 7. The language of the dialogs (`i18n`)

- [ ] 7.1 Write the failing desktop tests of "The dialogs of the shell speak the language of the
      window" in `e2e-desktop/locale.spec.ts`, named exactly: "A French host asks in French", "The
      question follows the language of the document", "The refusal of a file in use follows the
      language of the window", "Two windows ask in their own language as the quit goes"; run
      `npx playwright test -c playwright.desktop.config.ts e2e-desktop/locale.spec.ts` and watch them
      fail
- [ ] 7.2 Implement the rest of design D10: the dialog language taken from `menuLanguage` with the
      document's language of the window and the host locale as the fallback, the title of the window
      as the question's detail and the file name as the refusal's detail; the scenarios of 7.1 pass,
      and no key is added to `src/i18n/en.ts` or `fr.ts`

## 8. Undo and redo, the checks and the record

- [ ] 8.1 Task of its own for undo and redo: verify that the new life cycle adds no gesture and no
      step — saving, Save As, closing and quitting leave the counts of `readHistory` as they were,
      and pressing undo after a change that was saved still undoes it — with the scenarios of 2.1,
      4.1, 6.1 and the existing `e2e/undo-redo.spec.ts`; report any scenario that cannot pass without
      weakening a test instead of weakening it
- [ ] 8.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`,
      `npm run test:unit`, then the full `npm run test:e2e`, and fix what fails without weakening,
      skipping or deleting a test
- [ ] 8.3 Run the desktop smoke whole: `npm run build`, `npm run build:electron`, then
      `npm run test:desktop` (under `xvfb-run -a` on Linux), and check that every desktop test of
      this change and of the windows, save and locale files passes
- [ ] 8.4 Write the decision record `docs/decisions/0042-window-lifecycle.md` (the saved revision
      marker and the modified state it feeds, the path index and the one-window-per-file rule, the
      dot of the title and the macOS edited state, the close and quit questions that press the page's
      own Save, the dialog words kept in the shell, no reuse of the blank window, no file
      association) and add its row to `docs/decisions/README.md`
- [ ] 8.5 Commit on `change/window-lifecycle` with Conventional Commits, the message naming the one
      scenario that changed and why ("A window is never blocked" now opens ten different files,
      because a file another window holds is no longer opened again)

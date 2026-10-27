# Tasks

Every test is named `<Requirement> › <Scenario>`, exactly as the spec states it, and is written and
seen failing before the code it covers. Set `TTUFX_PORT` when the dev server on 5173 belongs to
another checkout: never test against another checkout's server, and never kill it.

## 1. The document field, the input and the README, without a browser

- [x] 1.1 Write the Rust tests first (they fail): `crates/board-model` writes `description` only
      when the document holds one and reads a document without it; `crates/board-core` answers
      `SetDocumentProperties` by writing the three properties of the document, pushes no history
      entry, leaves the undo and redo stacks as they were and keeps the shapes, the selection and
      the camera untouched; `crates/board-wasm` gives the page the three properties; `crates/board-file`
      writes the description into `document.json` and into `README.md`, writes no section without a
      description, and keeps two saves at the same time byte for byte identical. Run
      `npm run test:core` and watch them fail
- [x] 1.2 Implement them: `Document.description` (D1), `Input::SetDocumentProperties` and its arm in
      the editor (D2), `Board::properties()` in `crates/board-wasm`, and `readme(description)` in
      `crates/board-file` (D7). Make `npm run test:core` pass

## 2. The Properties button in the top bar (`icon-toolbar`)

- [ ] 2.1 Write the failing Playwright tests of the modified scenarios in
      `e2e/icon-toolbar.spec.ts`, with the same intention and the reason in the commit message: "The
      File group holds New, Open and Save in order" (four buttons, Properties after Save), "Both
      groups stay visible in a narrow window" (560 by 360, one row), "The Display group wraps under
      the File group" (500 by 360, wrapped, palette below), "The keyboard path crosses both groups"
      (Save → Properties → language control), "Every button has a name" and "The names follow the
      language" (Properties); run
      `npx playwright test e2e/icon-toolbar.spec.ts --project=chromium` and watch them fail
- [ ] 2.2 Implement `properties-button` in `FILE_COMMANDS`, the `onProperties` prop of `Toolbar`, the
      pictogram `assets/pictos/ui-properties.svg` (Lucide `settings-2`, ISC) with its row in
      `assets/pictos/README.md`, and the dictionary key `toolbar.properties` in both languages; make
      2.1 pass

## 3. The Properties dialog (`document-properties`)

- [ ] 3.1 Create `e2e/document-properties.spec.ts` with the failing tests of "The Properties dialog
      opens from the File group", named exactly: "The Properties button opens the dialog", "The
      dialog shows the current values", "A file without properties opens the dialog empty", "A
      second Properties command opens nothing new", "Escape closes the Properties dialog", "The focus
      stays inside the Properties dialog", "The keyboard of the board does nothing while the
      Properties dialog is open", "Opening the Properties dialog leaves the session as it is"; seed
      the file of the second scenario with `e2e/helpers/files.ts`; run `npx playwright test e2e/document-properties.spec.ts --project=chromium`
      and watch them fail
- [ ] 3.2 Implement the dialog shell (design D4): `src/app/properties/PropertiesDialog.tsx` as a
      native `<dialog>` opened with `showModal()`, the Title and Author fields, the Description
      editor (design D5) with the codec from `gateway.textCodec()`, the open state and the focus
      back on the button in `src/app/BoardPage.tsx`, the gateway cache and input (design D3), the
      dictionary keys of the dialog, and the styles in `src/app/ui.css`; make 3.1 pass
- [ ] 3.3 Write the failing tests of "The properties are written when the dialog is applied", named
      exactly: "Apply writes the three fields", "Apply writes the description in the format of a
      text", "Cancel changes nothing", "Escape changes nothing", "An emptied field is absent", "The
      title and the author are single-line fields", "The description is drawn nowhere"; watch them
      fail, then implement Apply, Cancel and Escape with the trimming and absent rules (design D5)
      and make them pass
- [ ] 3.4 Write the failing tests of "The description is formatted with the text toolbar", named
      exactly: "The toolbar of the dialog formats the description", "A heading button makes a
      heading in the description", "A link is created in the description", "The description has no
      font or text colour menu", "A description read from a file shows its formatting"; extract the
      marks, headings, bullet, link and alignments of `src/app/text/TextToolbar.tsx` into a
      `FormattingRow` with an `idPrefix`, render it in the dialog with `properties-` ids (design D5),
      and make them pass — then run `npx playwright test e2e/rich-text.spec.ts e2e/post-it.spec.ts
      e2e/free-text.spec.ts --project=chromium` and check that the board's toolbar is unchanged
- [ ] 3.5 Write the failing tests of "The window title shows the title of the document", named
      exactly: "The window title follows the title", "Removing the title restores the window title",
      "An opened file names the window"; add `setDocumentTitle` to the `HostAdapter` and its web
      implementation (design D6), call it from the gateway after an input and after a seed or an
      open, and make them pass
- [ ] 3.6 Undo/redo, a task of its own: write the failing test "Selection, camera and settings are
      not undo steps › Editing the properties is not an undo step" in `e2e/undo-redo.spec.ts`
      (a drag, the three properties applied, undo once: the Base is back, the properties stay, one
      step is left to redo), run it and watch it fail, then make it pass and run the file

## 4. The properties in the file (`document-file`)

- [ ] 4.1 Write the failing tests of "The properties of the document travel in the file" in
      `e2e/document-file.spec.ts`, named exactly: "The title and the author reach the manifest",
      "The description travels in document.json", "A document without a description writes no
      field", "The description is copied into the README", "The properties survive a save and an
      open", "A file without properties opens without them", "Saving the properties is repeatable";
      read the archives with `e2e/helpers/files.ts` (`readTtufx`, `buildTtufx`, `manifestOf`);
      run the file and watch them fail
- [ ] 4.2 Make them pass (the codec of 1.2, the dialog of 3.2 and the save path as they are), then
      run `npx playwright test e2e/document-file.spec.ts --project=chromium` green

## 5. The description is a text (`rich-text`)

- [ ] 5.1 Write the failing tests of "The description of the document uses the formatting of a
      text" in `e2e/rich-text.spec.ts`, named exactly: "The description is stored in the format of a
      text", "A marker typed at the start of a description paragraph makes a heading", "A bullet by
      marker works in the description", "An unsafe address is refused in the description", "The
      description of a file is written back unchanged"; run the file and watch them fail, then make
      them pass — the editor and the row of 3.2 and 3.4 carry them

## 6. The words (`i18n`)

- [ ] 6.1 Write the failing tests of "The Properties command and its dialog are translated" in
      `e2e/i18n.spec.ts`, named exactly: "The Properties dialog follows the language", "The
      Properties button is named in both languages", "The description toolbar follows the language",
      "A property is not translated"; run the file and watch them fail, then complete the two
      dictionaries (dialog name, the three fields, Apply, Cancel, the toolbar names, the pictogram
      row) and make them pass

## 7. The window title of the desktop app (`desktop-shell`)

- [ ] 7.1 Write the failing tests first: `electron/window.test.ts` for `titleFor(documentTitle,
      fileName)` and the four combinations of design D6, `electron/ipc.test.ts` for the parser of the
      title (a text of at most 200 characters, or nothing) and the channel of the preload, and the
      scenarios of "The document title reaches the window title" in `e2e-desktop/windows.spec.ts`
      (where "The title names the file" already lives), named exactly: "Desktop: the window title
      follows the document title", "Desktop: an opened file names its window after its title",
      "Desktop: a save keeps the document title", "Desktop: removing the title restores the file
      name", "Desktop: the shell ignores a title it cannot use"; run `npm run build` and
      `npm run test:desktop` and watch them fail
- [ ] 7.2 Implement the preload function, the `ttufx:set-document-title` channel and its handler, the
      title of the window record in `electron/registry.ts` and the composition of
      `electron/window.ts` (design D6), and make 7.1 pass

## 8. Finish

- [ ] 8.1 Write `docs/decisions/0040-document-properties.md` with the choices of `design.md` and add
      its row to `docs/decisions/README.md`
- [ ] 8.2 Run `npm run lint`, `npm run lint:fix` if needed, `npm run lint:rust`, `npm run typecheck`,
      `npm run test:core`, `npm run test:unit`, then the whole `npm run test:e2e` and
      `npm run test:desktop` (after `npm run build`), green
- [ ] 8.3 Commit with Conventional Commits, on `change/document-properties` only, and report

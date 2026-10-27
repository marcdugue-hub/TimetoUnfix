# Tasks

## 1. The parts of the shell that need no browser

- [x] 1.1 Write the failing Vitest tests first: `electron/recent.test.ts` (a missing, an unreadable and
      a malformed file read as an empty list; `push` puts a path first, moves a path already there,
      normalizes with `resolve`, keeps ten and drops the oldest; `without` removes one and only it),
      `electron/arguments.test.ts` (`fileFromArgs` takes the first non-switch `.ttufx` argument,
      whatever its case, strips quotes, and ignores the executable, the main script, other
      extensions and switches), `electron/registry.test.ts` (`Windows.isBlank`: a window opened for
      no document with no path and no modification is blank; a window prepared with a document, one
      that was saved, one that reports modified, and one that has not been opened are not),
      `electron/labels.test.ts` (the four new words in both tables) and
      `electron/menu-template.test.ts` (the Open Recent submenu after Open and before Save, one entry
      per file with its id, the separator, the clear entry disabled when empty, `&` doubled in a
      label, and the recent list absent from the template when empty); run `npm run test:unit` and
      watch them fail
- [x] 1.2 Implement design D3, D4, D5 and D8 without Electron in the tested modules: the `Recent`
      functions of `electron/recent.ts` over an injected `fs`, `fileFromArgs` in
      `electron/arguments.ts`, `Windows.isBlank`, the four words of `electron/labels.ts`, and the
      `recent` submenu of `menuTemplate` (data in, items out, `refreshMenu` gaining its forced
      rebuild); `npm run test:unit` passes

## 2. The package declares the document type (`desktop-packaging`)

- [x] 2.1 Write the failing Vitest test of "The package declares the .ttufx type" in
      `electron/associations.test.ts`: read `electron-builder.yml` as text, take the block under
      `fileAssociations:` and check the extension `ttufx`, the name and the description, the editor
      role and the mime type `application/x-ttufx`, that the association is declared once (no
      `CFBundleDocumentTypes`, no `mimeTypes`, no per-platform `fileAssociations`), and that no icon
      path points at a missing file; run `npm run test:unit` and watch it fail
- [x] 2.2 Implement design D2: the `fileAssociations` entry of `electron-builder.yml`, and
      nothing else in the NSIS block (`nsis.perMachine` stays `false`: the macro writes under
      `SHELL_CONTEXT`, the current user for a per-user install, see the design); a Vitest check pins
      `perMachine: false`; `npm run test:unit` passes, and `npm run package -- --dir` on this machine produces a
      package whose `Info.plist` names `ttufx` (checked by 8.4)
- [x] 2.3 Document the association in the README (install section): the `.ttufx` type, how a double
      click reaches the application on each system (the Windows installer stays per-user, no
      administrator), and how to make the application the default of the type after an unsigned install

## 3. The application receives the files of the system (`desktop-shell`)

- [x] 3.1 Extend the desktop helpers without changing one assertion: `launch` in
      `e2e-desktop/helpers/app.ts` gains a `userData` folder (`mkdtemp`, passed as
      `--user-data-dir`, returned to the test) and extra `args`; add `secondInstance(path, userData)`
      (the Electron binary of the project started with `spawn`, the file and the same user data
      folder, awaited and closed whatever happens) and `handOver(app, path)` (emits `open-file` in
      the main process); run any existing desktop spec
      (`npx playwright test -c playwright.desktop.config.ts e2e-desktop/window.spec.ts`) and check it
      still passes
- [x] 3.2 Write the failing unit test of `PendingOpens` in `electron/arguments.test.ts`: a path
      collected before ready is kept, drained once in the order it arrived, and a path handed twice
      is kept once; run `npm run test:unit` and watch it fail
- [x] 3.3 Write the failing desktop tests of "The application receives the files of the system" in a
      new `e2e-desktop/file-association.spec.ts`, named exactly: "A launch argument opens the file",
      "An open-file event opens the file", "A file handed before the start is opened once", "A second
      launch opens its file in the running instance", "A launch with no file opens one window"; run
      `npm run build`, `npm run build:electron`, then
      `npx playwright test -c playwright.desktop.config.ts e2e-desktop/file-association.spec.ts` and
      watch them fail
- [x] 3.4 Implement design D6: `requestSingleInstanceLock` with its early quit, the `second-instance`
      handler reading the second launch's arguments, the `open-file` event registered before ready
      with `PendingOpens` drained at ready, the launch arguments read at start, and the order of the
      start (lock, collection, menu, paths, blank window); the scenarios of 3.3 pass

## 4. A file handed to the application opens in a window (`desktop-shell`)

- [x] 4.1 Write the failing desktop tests of "A file handed to the application opens in a window" in
      `e2e-desktop/file-association.spec.ts`, named exactly: "The only blank window takes the file",
      "A window that holds a document is not replaced", "A modified window is not replaced", "A file
      already open comes to the front", "A path that cannot be read opens no window", "The window of
      an invalid file says why"; watch them fail
- [x] 4.2 Implement design D1 and D3: `openHandedPath` (normalize, focus a window that holds the
      path, reuse the only blank window by `prepare` + `nameWindow` + `reload`, otherwise read and
      `openWindow`), the size limit and the native message (missing file, unreadable file, too large),
      and the removal of a missing path from the recent list; the scenarios of 4.1 pass, and no path
      reaches the page (`window.ttufx` still exposes exactly the host adapter's functions)

## 5. The recent files (`desktop-shell`, `document-file`)

- [x] 5.1 Write the failing desktop tests of "The File menu opens the recent files" in a new
      `e2e-desktop/recent-files.spec.ts`, named exactly: "Open Recent lists the file of an Open",
      "Open Recent lists the file of a Save", "Choosing a recent file opens it", "A recent file that
      is already open focuses its window", "A recent file that no longer exists is removed with a
      message", "Clear menu empties the recent files"; watch them fail
- [x] 5.2 Write the failing desktop tests of "The host remembers the recent files" in the same file,
      named exactly: "An opened file enters the recent files", "A saved file enters the recent files",
      "The list keeps the ten latest files", "A canceled save changes no recent file", "A failed save
      changes no recent file", "A refused file enters no recent file", "The recent files survive a
      restart"; watch them fail
- [x] 5.3 Implement design D4 and D5: the list read at start and written on change in the user data
      folder, the path recorded by `openInNewWindow`, by `openHandedPath` and by a successful save,
      the menu items built from the list with their clicks, the forced rebuild after a change, and
      the removal of a path that cannot be read; the scenarios of 5.1 and 5.2 pass

## 6. The macOS life cycle (`desktop-shell`)

- [x] 6.1 Write the failing desktop tests of "The application outlives its windows on macOS" in a
      new `e2e-desktop/macos-lifecycle.spec.ts`, named exactly: "macOS: the last window closed keeps
      the application running", "macOS: a Dock click opens a blank window", "macOS: New works with no
      window", "macOS: a recent file opens with no window", "Windows and Linux quit with the last
      window"; the macOS ones are guarded by the platform like the edited-state test, and the last
      one runs on Linux and Windows only; watch them fail
- [x] 6.2 Write the failing desktop test of the new sentence of "The menu follows the language of the
      document of the focused window", named exactly "macOS: the menu with no window speaks the host
      language", in the same file; watch it fail
- [x] 6.3 Implement design D7: a `window-all-closed` that quits everywhere but macOS, the `activate`
      event, New with no window, the recent entry with no window, and the menu rebuilt in the host
      language when the last window closes; the scenarios of 6.1 and 6.2 pass

## 7. The words of the recent menu (`i18n`)

- [x] 7.1 Write the failing desktop tests of "The Open Recent menu speaks the language of the window"
      in `e2e-desktop/locale.spec.ts`, named exactly: "The recent menu follows the language of the
      window", "A missing file is reported in the language of the window", "A file that cannot be
      opened is reported in the language of the window", "Two windows show their own recent words in
      turn"; watch them fail
- [x] 7.2 Implement the last part of design D8: the language of the submenu and of the messages taken
      from `menuLanguage` with the document's language of the focused window and the host locale as
      the fallback, and the menu rebuilt on a language change; the scenarios of 7.1 pass, and no key
      is added to `src/i18n/en.ts` or `fr.ts`

## 8. Undo and redo, the checks, the package and the record

- [x] 8.1 Task of its own for undo and redo: verify that none of the new gestures adds a step —
      opening a file by the system, choosing a recent file, clearing the menu and replacing the only
      blank window leave the step counts of `readHistory` as they were, the document of a reused
      window starts with an empty history, and undo after a change that was saved still undoes it —
      with the scenarios of 4.1, 5.1 and the existing `e2e/undo-redo.spec.ts`; report a scenario that
      cannot pass without weakening a test instead of weakening it
- [x] 8.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`,
      `npm run test:unit`, then the full `npm run test:e2e`, and fix what fails without weakening,
      skipping or deleting a test
- [x] 8.3 Run the desktop smoke whole: `npm run build`, `npm run build:electron`, then
      `npm run test:desktop` (under `xvfb-run -a` on Linux), and check that every desktop test of
      this change and the existing window, save and locale files passes
- [x] 8.4 Add the failing check of "The macOS app declares its document type" to
      `e2e-packaged/packaged.spec.ts` (the `Info.plist` of `Contents/`, guarded by the platform),
      then `npm run package -- --dir` and
      `TTUFX_APP="release/mac-arm64/unFIX board.app/Contents/MacOS/unFIX board" npm run test:packaged`
      (or the equivalent on this machine); the whole packaged smoke passes
- [x] 8.5 Write the decision record `docs/decisions/0043-file-association.md` (the single entry point
      that opens a handed path, the reload of the only blank window, the recent list in the user data
      folder and its menu, the single-instance lock and the launch arguments, the declaration of the
      document type, the macOS life cycle as an amendment of 0019), add its row to
      `docs/decisions/README.md`, and note the amendment in `docs/decisions/0019-desktop-packaging.md`
- [x] 8.6 Commit on `change/file-association` with Conventional Commits, naming any existing test
      that changed and why, and check that no document field, no format version and no parity
      fixture changed (`git diff --stat crates/`)

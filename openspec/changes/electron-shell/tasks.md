# Tasks

Test names are `<Requirement> › <Scenario>`, as in the delta specs. Each task starts from a failing test, seen failing before the code. Desktop tests live in `e2e-desktop/` and run with `npm run test:desktop`; web tests in `e2e/` run with `npx playwright test --project=chromium`.

## 1. Contract of the host and layering (Vitest first)

- [x] 1.1 Write the failing `src/layering.test.ts` cases: no file under `src/` imports from `electron/` or the `electron` package, no file under `electron/` imports from `src/` (with a sample for the import reader); see them fail on a throwaway offender, then pass on the tree
- [x] 1.2 Write the failing Vitest tests of `src/host/electron.ts` with a fake `window.ttufx`: each adapter method calls its function with the right arguments, `initialFile()` asks once for any number of callers, `saveFile` passes the mode and returns `{ name }` or `null`, `openExternal` returns nothing; then add `ref?` to `HostFile`, the mode and the answer to `HostAdapter` in `src/host/index.ts`, make `webHost().saveFile` answer `{ name }` (extend `src/host/web.test.ts`), and write `src/host/electron.ts`
- [x] 1.3 Make `src/app/main.tsx` choose `electronHost()` when `window.ttufx` exists, else `webHost()`, and pass it to `BoardPage`; verify with `npm run typecheck` and that `npx playwright test --project=chromium e2e/document-file.spec.ts` still passes

## 2. Save As and the new alerts in the page (web build)

- [x] 2.1 Write the failing e2e test `Saving under another name › Save As from the keyboard gives the same file in the browser` in `e2e/document-file.spec.ts` (same bytes as Save at a fixed time, key event canceled) and see it fail; add the Shift variant of `s` to the gateway's keydown handler, calling the save with mode `saveAs`
- [x] 2.2 Write the failing dictionary test (`src/i18n`) for `error.saveFailed` and `error.readFailed` in French and English; add the keys and the two codes to `Alert`; make `save()` and `open()` catch a rejected host call into those alerts and clear them on the next success, and set `fileName` from the host's answer (a `null` answer changes nothing); verify with `npm run test:unit` and `npm run typecheck`
- [x] 2.2b Check that `Saving a document › Save keeps the name of the opened file` and `Opening a document in a new window › The new window remembers the name of the file` still pass on the web build

## 3. Pure modules of the shell (Vitest first, one file each in `electron/`)

- [x] 3.1 `files.test.ts` then `files.ts`: `withExtension` (adds `.ttufx` when missing, any case, keeps a name that has it), `writeAtomic` with an injected file system (writes a temporary file beside the target then renames; a failure at write or at rename removes the temporary file and leaves the target's content; keeps the target's mode)
- [x] 3.2 `ipc.test.ts` then `ipc.ts`: `isOwnPage` (main frame only, origin `app://ttufx`), argument validators (name, bytes and the size limit, mode, ref, url) with accepted and rejected samples, and a test that reads `preload.ts` and `ipc.ts` and checks that the channel lists are equal
- [x] 3.3 `external.test.ts` then `external.ts`: allow-list of `http:`, `https:`, `mailto:` (case, userinfo, `javascript:`, `file:`, `ftp:`, `data:`, malformed, too long)
- [x] 3.4 `labels.test.ts` then `labels.ts`: French for `fr` and `fr-*`, English otherwise, same keys in both tables, the locale tag validator of the launch argument
- [x] 3.5 `registry.test.ts` then `registry.ts`: the per-window record (path, pending document, one pull) and the token table (single use, 16 newest kept, unknown token gives nothing)
- [x] 3.6 `window.test.ts` then `window.ts`: `cascade` (offset from the focused window, wraps inside the work area) and the window title from a file name

## 4. Desktop helpers and the first desktop tests

- [x] 4.1 Write `e2e-desktop/helpers/dialogs.ts` (queue answers for `showOpenDialog` and `showSaveDialog` through `electronApp.evaluate`, record each call's options, a temporary folder per test); replace the spike's page-level `spyDialogs` in `undo-menu.spec.ts` and the other specs that use it, and see that they fail while the shell still lets the page show its own chooser
- [x] 4.2 Update `isolation.spec.ts` to the new API list and write the failing `The page is isolated from the system › The page never receives a path` and `› A malformed call is ignored`

## 5. Main process: IPC, dialogs, windows (each group starts with its failing desktop test)

- [x] 5.1 Write failing `Save and Open use the native dialogs of the shell › The dialogs offer .ttufx files`, `› A name without the extension gets it` and `› A canceled dialog changes nothing`; implement `ipc` registration in `main.ts` (sender and argument checks), `openFile`, `saveFile` with the registry and the pure modules, and the preload API of D2 (remove `platform` and `onMenuCommand`)
- [x] 5.2 Write failing `Saving a document › Desktop: the first Save asks where`, `› Desktop: Save writes in place`, `› Desktop: Save twice asks once`, `› Desktop: Canceling the save dialog writes nothing` (files built with `e2e/helpers/files.ts`, read back with its reader); make them pass with the record of D1
- [x] 5.3 Write failing `Saving under another name › Desktop: Save As asks even when the window has a file`, `› Desktop: Save As moves the window to the new file`, `› Desktop: Canceling Save As keeps the file of the window`; make them pass
- [x] 5.4 Write failing `Windows are real windows that know their file › Open gives a real window`, `› A window is never blocked`, `› A window opened without a document starts blank`, `› The title names the file`, and `Opening a document in a new window › Desktop: Open shows the native dialog and a real window`, `› Desktop: A refused file opens no window`; implement `openInNewWindow`, the pull of `initialFile()`, the cascade, the title and the `page-title-updated` guard
- [x] 5.5 Write failing `A file that cannot be written or read is reported › Desktop: A file that cannot be written is reported`, `› Desktop: A failed Save keeps the file of the window`, `› Desktop: A file that cannot be read is reported`, `› Desktop: The alert goes away`; make them pass (rejected IPC calls reach the gateway's alerts)
- [x] 5.6 Write the failing `Saving a document › Desktop: Saving in place keeps the session` (undo after Save removes the shape and the selection is kept) and the toolbar scenario `The toolbar commands keep their behavior › Desktop: The buttons use the native dialogs`; make them pass
- [x] 5.7 Write failing `Links open outside the application › A link opens outside` (stubbed `shell.openExternal`, accelerator press on a link of a text, no second window) and `› Another scheme is refused by the shell` (the preload's function called with `file:`, `javascript:`, `ftp:`); implement `openExternal` in main with the allow-list

## 6. Menu and locale

- [x] 6.1 Write failing `The menu and the page follow the language of the host › A French host gives a French menu and page` and `› Another locale gives English` (launch with `--lang=fr` and `--lang=de`; verify the switch moves `app.getLocale()`, else apply the fallback of design D6); implement the locale argument, `locale()` in the preload and the French and English menu tables
- [x] 6.2 Write failing `Undo and redo work from the menu and the keyboard › Save, Save As and Open from the File menu` (File menu items by id, stubbed dialogs, history unchanged) and update `› Duplicate, Save and Open from the keyboard` to count the stubbed dialogs; add Save As to the File menu and to `keys.ts` (Cmd or Ctrl and Shift and S, a pure test per platform); make them pass
- [x] 6.3 Add a View menu with a role entry that toggles the developer tools, present only when the app is unpackaged (pure switch tested in Vitest like `hookAllowed`)

## 7. Undo and redo impact

- [ ] 7.1 Check and write down that this change adds no gesture on the document: Save, Save As and Open leave no step (covered by `Undo and redo work from the menu and the keyboard › Save, Save As and Open from the File menu` and `Desktop: Saving in place keeps the session`), and that the undo e2e suite of the web build and the desktop undo specs pass unchanged

## 8. Dev command, docs, decision

- [ ] 8.1 Add `npm run dev:desktop` (build the page and the shell, start Electron) and verify it by running it and checking that the window shows the board
- [ ] 8.2 Write decision 0018 (the file-in-place model, the opaque reference, the IPC checks, the pull of the document, the menu locale, what was measured at apply) and its row in `docs/decisions/README.md`; add a status note to 0017 pointing to it
- [ ] 8.3 Update `AGENTS.md` (the layers paragraph: `src/host/electron.ts` and `electron/`, the layering rules; the commands: `dev:desktop`, `test:desktop`), `docs/open-questions.md` (auto-update, language of the menu, lifecycle on macOS, same file in two windows), and the context of `openspec/config.yaml` if it still says that Open and Save are the web's

## 9. Verification

- [ ] 9.1 Run the full local checks: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:core`, `npx playwright test --project=chromium`, `npm run test:desktop`; the main suite must not list a desktop test
- [ ] 9.2 Push the branch, open the pull request, and watch the checks until the `desktop` job is green on the Linux runner with the larger smoke (record its duration in decision 0018)
- [ ] 9.3 Owner checkpoint on a Mac (not an agent task, stays unchecked until the owner answers): the real native dialogs (Open, Save, Save As; Cmd+S then Cmd+S writes in place; Cmd+Shift+S), the title and the proxy behavior of the window, a French macOS menu, a link opened with Cmd+click, two windows, and a file saved in a folder without write permission

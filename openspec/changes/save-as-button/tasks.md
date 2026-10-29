# Tasks

Order: failing tests first (Vitest for the lists and the dictionaries, Playwright for what the user does), then the page, then checks, the decision record and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs of this change. Work on the branch `change/save-as-button` (already created; do not switch). If port 5173 is taken by another checkout, run the dev server of this branch on another port (`TTUFX_PORT`) and never stop a process you did not start.

## 1. Tests without a browser

- [x] 1.1 Edit `src/app/topBar.test.ts` so that the File group is New, Open, Save, Save As, Properties (`save-as-button` after `save-button`); run `npm run test:unit` and see it fail.
- [x] 1.2 Add to `src/i18n/i18n.test.ts` a check that `toolbar.saveAs` exists in both dictionaries with "Save As" and "Enregistrer sous"; run `npm run test:unit` and see it fail.

## 2. Failing Playwright tests for every scenario

- [x] 2.1 In `e2e/helpers/files.ts` add the value `saveAsButton` to `SaveVia` (it clicks `save-as-button`); the helper keeps capturing the download.
- [x] 2.2 Edit `e2e/icon-toolbar.spec.ts` with the same intention (reason in the commit message): `The top bar holds a File group and a Display group › The File group holds New, Open and Save in order` (five buttons, Save As after Save), `› The keyboard path crosses both groups` (from Save, ten Tab presses: Save As, Properties, language, seven switches), and the name lists of `The toolbar shows icons, not text › Every button has a name` and `› The names follow the language`. Add `The toolbar shows icons, not text › The Save As button comes just after Save` and `› A tooltip shows on the Save As button`, and `The toolbar commands keep their behavior › The Save As button downloads the document in the web build`. Run each one by one and see it fail for the right reason.
- [x] 2.3 Add to `e2e/i18n.spec.ts` the three tests of `The Save As button is named in both languages`; run them and see them fail. Check `e2e/document-properties.spec.ts` for a count or an order that names Save and edit it with the same intention if needed.
- [x] 2.4 Add to `e2e/document-file.spec.ts` the tests `Saving under another name › Save As from the button gives the same file in the browser`, `› Pressing Save and Save As from the keyboard each do their command` (regression of both shortcuts, event canceled) and `› Save As from the button ends an open edit session`. Run them and see the first and the third fail; the second passes as a regression.
- [x] 2.5 Add to `e2e-desktop/save.spec.ts` (and `e2e-desktop/toolbar.spec.ts` for the dialog test) the desktop tests: `Saving under another name › Desktop: The Save As button asks even when the window has a file`, `› Desktop: The Save As button moves the window and leaves the previous file`, `› Desktop: Canceling the Save As button keeps the file of the window`, `› Desktop: The Save As button refuses the file of another window`, `› Desktop: The modified marker follows the Save As button`, and `The toolbar commands keep their behavior › Desktop: The Save As button uses the native dialog`. Run them with `npm run test:desktop` filtered by name and see them fail for the missing button.
- [x] 2.6 Add the undo/redo check of design D8 to `e2e/undo-redo.spec.ts`: pressing the Save As button after a gesture leaves the history as it was, and undo then redo still give the same steps.

## 3. Page

- [x] 3.1 Take the Lucide `save-all` pictogram into `assets/pictos/ui-save-as.svg`, add its row to `assets/pictos/README.md`, and register `ui-save-as` in `src/app/icons/keys.ts` and the icon registry; verify with the pictogram checks of `npm run test:unit`.
- [x] 3.2 Add `toolbar.saveAs` to `src/i18n/en.ts` and `src/i18n/fr.ts`; verify the i18n tests of 1.2 pass.
- [x] 3.3 Add `save-as-button` after `save-button` in `FILE_COMMANDS` (`src/app/topBar.ts`), its action (the existing `save('saveAs')` call of the gateway) in `fileActions` (`src/app/Toolbar.tsx`) and the wiring of the new handler where `onSave` is passed; verify the tests of 1.1 and, in Playwright, those of 2.2, 2.3 and 2.4.
- [x] 3.4 Verify the desktop tests of 2.5 pass without any change in `electron/` or `src/host/`, and the test of 2.6.

## 4. Checks, decision record and commit

- [x] 4.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/icon-toolbar.spec.ts e2e/i18n.spec.ts e2e/document-file.spec.ts e2e/document-properties.spec.ts e2e/undo-redo.spec.ts e2e/help-dialog.spec.ts --project=chromium`, then the full `npm run test:e2e`. Verify that no parity fixture changed.
- [x] 4.2 The change touches the top bar and the file handling of the desktop app: run `npm run build` then `npm run test:desktop` (and `TTUFX_OS_KEYS=1` if the terminal has the Accessibility permission) and verify all pass.
- [x] 4.3 Write `docs/decisions/NNNN-save-as-button.md` (next free number after 0048 and the other changes of the batch) with the context, decisions D1 to D6 and the consequences, and add its row to `docs/decisions/README.md`.
- [x] 4.4 Commit with Conventional Commits (`feat(toolbar): a Save As button in the File group`), the reasons for the edited tests in the body, ending with the `Co-Authored-By` line of the attribution. Do not push.

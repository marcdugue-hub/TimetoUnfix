# Tasks

## 1. The shortcut table and the binding table, without a browser

- [x] 1.1 Write `src/app/board/key-bindings.test.ts` first (Vitest, it fails): `commandFor` answers
      the command of each binding and nothing for a key it does not know, the file commands need the
      accelerator, the core commands carry their modifiers, and no two commands share a binding; run
      `npm run test:unit` and watch it fail
- [x] 1.2 Write `src/app/help/shortcuts.test.ts` first (Vitest, it fails): the seven groups come in
      the order of the spec, every group and every shortcut has a label in `en.ts` and in `fr.ts`
      with no fallback, the ids are unique, no two rows of a language share a label, the rows are 36,
      `renderKeys` writes "Cmd" on `darwin` and "Ctrl" elsewhere and keeps "Control" for the lasso,
      and every command of `KEY_BINDINGS` has exactly one row with the same keys; run
      `npm run test:unit` and watch it fail
- [x] 1.3 Implement `src/app/board/key-bindings.ts` and make `src/app/board/gateway.ts` read it for
      New, Open, Save, Save As and for the accelerator guard it blocks today (design D4); make
      `npm run test:unit` pass
- [x] 1.4 Implement `src/app/help/shortcuts.ts` (the seven groups, 36 rows, the key tokens and
      `renderKeys`) and make the labels exist in both dictionaries; make `npm run test:unit` pass, then
      run `npx playwright test e2e/document-file.spec.ts e2e/clipboard.spec.ts e2e/groups.spec.ts
      e2e/undo-redo.spec.ts e2e/keyboard-edit.spec.ts --project=chromium` and check that the keys of
      the board are unchanged (use `TTUFX_PORT` if 5173 belongs to another checkout)

## 2. The credits table, without a browser

- [x] 2.1 Write `src/app/help/credits.test.ts` first (Vitest, node, it fails): seven credits in the
      order of the spec, unique ids, every field non-empty, every link over `https`, row 1 carrying
      the `license` and the `homepage` of `package.json`, and the licenses of the fonts, the avatars
      and the two pictogram sets found in `assets/README.md` and `assets/pictos/README.md`; run
      `npm run test:unit` and watch it fail
- [x] 2.2 Implement `src/app/help/credits.ts` with the seven rows of design D5 and make the test pass

## 3. The Help dialog (`help-dialog`)

- [x] 3.1 Write the failing Playwright tests of "The Help dialog opens from the top bar and from the
      question mark key" in `e2e/help-dialog.spec.ts`, named exactly: "The Help button opens the
      dialog", "The question mark key opens the dialog", "A question mark typed in a text stays in
      the text", "A question mark does not open a second dialog", "Opening the dialog leaves the
      session as it is"; run `npx playwright test e2e/help-dialog.spec.ts --project=chromium` and
      watch them fail
- [x] 3.2 Add the Help command to the Display group (design D7): the `button` kind in
      `src/app/topBar.ts` last in `DISPLAY_COMMANDS`, the `onHelp` prop of `src/app/Toolbar.tsx`, the
      open state of `src/app/BoardPage.tsx`, the dictionary keys `toolbar.help`, and the pictogram
      `assets/pictos/ui-help.svg` (Lucide `circle-help`, ISC) with its row in
      `assets/pictos/README.md`; extend `src/app/topBar.test.ts` with the new last id
- [x] 3.3 Write the failing Playwright tests of "The Help dialog is modal and leaves the board and
      its history untouched", named exactly: "Escape closes the dialog", "The close button closes
      the dialog", "The focus stays inside the dialog", "The keyboard of the board does nothing while
      the dialog is open", "A press on the board does not reach it while the dialog is open", "The
      dialog adds no undo step"; watch them fail
- [x] 3.4 Implement `src/app/help/HelpDialog.tsx` as a native `<dialog>` opened with `showModal()`
      (design D1: Escape, close button, focus back on the Help button, a scrollable tab panel), the
      `?` key listener of `BoardPage` (design D2) and the modal guard of
      `src/app/board/gateway.ts` (design D3), with the styles of `src/app/ui.css`; make the scenarios
      of 3.1 and 3.3 pass
- [x] 3.5 Write the failing Playwright tests of "The Help dialog holds two tabs", named exactly: "The
      dialog opens on the Shortcuts tab", "A press switches the tab", "The tabs work with the
      keyboard", "The dialog scrolls in a short window"; implement the tab list and its panel
      (shortcut keys, `role="tablist"`, the arrow keys, the order of the tab path) and make them pass
- [x] 3.6 Write the failing Playwright tests of "The Shortcuts tab lists the commands in groups",
      named exactly: "The seven groups follow one another in order", "Every command of the main
      groups has an entry", "Every row shows a label and its keys"; render the table of 1.3 on the
      tab and make them pass
- [x] 3.7 Write the failing Playwright tests of "The shortcut keys are the ones of the platform",
      named exactly: "The accelerator reads Cmd on macOS and Ctrl elsewhere", "The Control key of the
      lasso stays Control", "Redo shows the combinations of its platform"; read the platform of the
      session in the test, render the keys with `renderKeys` and make them pass
- [x] 3.8 Write the failing Playwright tests of "The Licenses tab credits every part of the
      application", named exactly: "The Licenses tab lists every credit", "Each credit names its
      license and its source", "The application credit names its author and its license", "The unFIX
      credit names unFIX and its license", "The fonts credit names the four fonts", "The avatars
      credit names Fluent Emoji", "The pictograms credit names Lucide, Tabler and the drawings of the
      project", "The credits do not change with the language"; render the table of 2.2 and make them
      pass
- [x] 3.9 Write the failing Playwright tests of "The credits open their links outside the
      application", named exactly: "A link opens outside the page", "Every credit has its own link";
      open every link through `HostAdapter.openExternal` (design D5) and make them pass
- [x] 3.10 Write the failing Playwright tests of "The dialog shows the version of the application",
      named exactly: "The version is the one of the application"; show `__APP_VERSION__` in the
      header shared by the two tabs (design D6) and make it pass, with `package.json` read by the test
- [x] 3.11 The task of its own for undo/redo: the scenario "The dialog adds no undo step" (3.3) plus
      a run of `npx playwright test e2e/undo-redo.spec.ts --project=chromium` prove that opening,
      reading and closing the dialog adds no step and changes nothing in the document, the selection
      or the history; add no step anywhere

## 4. The top bar and the language (`icon-toolbar`, `i18n`)

- [x] 4.1 Write the failing Playwright tests of the modified `icon-toolbar` requirements in
      `e2e/icon-toolbar.spec.ts`, named exactly: "The Display group holds the language control and
      the seven switches in order" (nine buttons, the Help button last), "The Help button closes the
      Display group", "The keyboard path reaches the Help button"; update "Every button has a name"
      (twelve buttons of the bar instead of eleven) and "The names follow the language" (the Help
      button) with the same intention, the reason written in the commit message; watch them fail
- [x] 4.2 Write the failing Playwright tests of "The Help dialog is translated" in `e2e/i18n.spec.ts`,
      named exactly: "The dialog follows the language", "The group headings follow the language",
      "The Help button is named in both languages", "Every shortcut has a label in both languages",
      "The words around the credits follow the language"; watch them fail
- [x] 4.3 Add every dictionary key the dialog needs in `src/i18n/en.ts` and `fr.ts` (`toolbar.help`,
      the dialog's name, the two tabs, the close button, the seven groups, the 36 shortcut labels,
      the column labels and the version label), keeping the license names, the authors, the sources
      and the links out of the dictionaries; make 4.1 and 4.2 pass and `npm run test:unit` pass
- [x] 4.4 Check the bar at 500 by 360 pixels ("Both groups stay visible in a narrow window") and at
      360 pixels wide ("The Display group wraps under the File group"): the Help button is a plain
      32-pixel button with no separator (design D7, risk 1) and the palette still starts below the
      bar

## 5. The application menu (`desktop-shell`)

- [x] 5.1 Write the failing Vitest tests in `electron/keys.test.ts` and
      `electron/menu-template.test.ts`: `keyFor('help')` presses `?` with no modifier, the Help menu
      is the last menu of the bar on every platform, it holds one item with the id `help`, no
      accelerator, `registerAccelerator: false` and the label of `LABELS`; update the test that lists
      the top-level menus with the same intention, the reason in the commit message; run
      `npm run test:unit` and watch them fail
- [x] 5.2 Implement `electron/keys.ts` (`'help'`), `electron/labels.ts` (`help`) and
      `electron/menu-template.ts` (a command with no shown accelerator, design D8); make
      `npm run test:unit` pass
- [x] 5.3 Write the failing desktop Playwright tests in `e2e-desktop/help.spec.ts`, named exactly:
      "Help from the menu opens the dialog", "The Help menu is the last menu of the bar", "The French
      menu names Help", "The dialog of the menu is one dialog"; build (`npm run build`,
      `npm run build:electron`) and run `npm run test:desktop` to watch them fail and then pass,
      checking that the `?` key reaches the page from the menu (design D8, fallback: Shift and `/`)
- [x] 5.4 Run the desktop suite whole and check that no other spec reads the menu bar or the number
      of its menus (`e2e-desktop/helpers/menu.ts` lists every item by id, which does not change)

## 6. The checks and the record

- [x] 6.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`,
      `npm run test:unit`, then the full `npm run test:e2e` (with `TTUFX_PORT` if 5173 belongs to
      another checkout) and fix what fails without weakening, skipping or deleting a test
- [x] 6.2 Run `npm run build`, `npm run build:electron` and `npm run test:desktop` (under
      `xvfb-run -a` on Linux) and check the desktop smoke of the change and of `e2e-desktop/toolbar.spec.ts`
- [x] 6.3 Write the decision record `docs/decisions/0039-help-dialog.md` (the native modal, the `?`
      key as page state, the silent gateway, the two tables and their tests, the version from the
      build constant, the Help menu that presses the key, the Camera group without fit) and add its
      row to `docs/decisions/README.md`
- [x] 6.4 Commit on `change/help-dialog` with Conventional Commits, the message naming the tests that
      changed and why (the bar's button count, the menu bar's menus, the two scenarios of the dialog)

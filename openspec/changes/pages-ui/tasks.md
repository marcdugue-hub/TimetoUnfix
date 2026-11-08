# Tasks

Strict TDD (AGENTS.md, Workflow): each "Write the failing test" task ends with the test run and seen failing for the right reason (an assertion or a missing element, never a syntax or compile error; a new module or export the test names is first added as the smallest stub that compiles, declared with a `Stub:` line in the test commit), is committed alone with its `Red:` line, and only then is the matching "Implement" task done and committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs of this change (Playwright: `test.describe('<Requirement>')` and `test('<Scenario>')`). Commands run from the repository root. Documents of several pages are seeded with the existing `paged(...)` helper of `e2e/helpers`; every operation of a scenario is a real mouse or keyboard gesture, never a hook call. Every gesture of the list has its undo and redo test as a task of its own. No change of the core, of the file format or of the parity fixtures (design D3, D11). The change is touchy (shortcuts, menu): the gate runs with `--desktop`.

## 0. A version 2 file with shapes outside its pages is refused (spec `document-file`, design D13, owner 2026-11-08)

- [x] 0.1 Write the failing `cargo test -p board-file` tests in `crates/board-file/tests/pages.rs`: `Files that are refused › A version 2 document with shapes outside its pages is refused` (a valid list of pages plus a top-level `shapes` holding a Base, and plus an empty top-level `shapes`) and `› A version 2 document with groups outside its pages is refused`; a version 1 file still opens (existing tests). Run `cargo test -p board-file --test pages outside_its_pages`; expected failure: `Ok(..)` instead of `Err(InvalidFile)`.
- [x] 0.2 Write the failing Playwright tests in `e2e/document-file.spec.ts`, `Files that are refused (pages)`: the two scenarios through the real Open chooser (`openFileRefused`, the alert "not a valid document", no window, the session unchanged). Run `npx playwright test e2e/document-file.spec.ts --project=chromium -g "outside its pages"`; expected failure: a window opens (the file is read).
- [x] 0.3 Implement the refusal in `read_version_2` of `crates/board-file/src/lib.rs`. Verify 0.1, 0.2 and `cargo test -p board-file`.

## 1. Pure helpers of the list (design D2, D4, D5, D6, D10)

- [x] 1.1 Write the failing Vitest tests `src/app/pages/navigation.test.ts` for the focus moves of the list (down and up wrap among the page rows and the create row, Home, End, right from a row to its "..." button and left back, the actions menu wraps over five actions), for `canDelete`, `canMoveUp`, `canMoveDown`, for `stepTarget(pages, current, 'previous' | 'next')` (the neighbour, or `null` at the ends: no wrap) and for the drop index of a drag (from a pointer y and the row boxes; the start slot gives "no move"; the index converted to the position after removal). Stub `navigation.ts` with functions that return the input unchanged or `null`. Run `npx vitest run src/app/pages/navigation.test.ts`; expected failure: assertions on the moved focus, the neighbour and the index.
- [x] 1.2 Implement `src/app/pages/navigation.ts` (types only from the core package). Verify the tests of 1.1 and `npx vitest run src/layering.test.ts`.
- [x] 1.3 Write the failing Vitest tests `src/app/pages/width.test.ts` (`min(200, area - 24)` for the control, `min(320, window - 24)` for the list, never negative) and `src/app/pages/colors.test.ts` (the text, highlighted-row, disabled and focus-ring colors of the module against their backgrounds with `src/app/icons/contrast.ts`: at least 4.5:1 for the enabled texts, 3:1 for the focus ring and the pictograms; scenario `The page control and its list are accessible › The colors meet WCAG AA` at the unit level). Stub `width.ts` returning 0 and `colors.ts` with white on white. Run `npx vitest run src/app/pages`; expected failure: assertions on the widths and the ratios.
- [x] 1.4 Implement `src/app/pages/width.ts` and `src/app/pages/colors.ts`. Verify `npx vitest run src/app/pages`.

## 2. Keys of the page (design D6, D8)

- [x] 2.1 Write the failing Vitest tests in `src/app/board/key-bindings.test.ts`: `commandFor` gives `previousPage` for `pageup` and `nextPage` for `pagedown` with no modifier on both platforms, and `null` with Shift, Alt, the accelerator or Control. Stub: the two names added to `KeyCommand` with no binding. Run `npx vitest run src/app/board/key-bindings.test.ts`; expected failure: `null` instead of the command.
- [x] 2.2 Implement the two bindings in `src/app/board/key-bindings.ts` (`accel: false`, `ctrl: false` named). Verify 2.1.
- [x] 2.3 Write the failing Vitest tests in `src/app/board/keyboard-events.test.ts` for `pageKeyOwner(target)`: the page keys belong to the page on the window, the board, a button and the page control; not in an `INPUT`, a `TEXTAREA`, a `SELECT`, a `contenteditable` element, the badge field or inside `[data-page-list]`. Stub returning `false`. Run `npx vitest run src/app/board/keyboard-events.test.ts`; expected failure: assertions.
- [x] 2.4 Implement `pageKeyOwner` in `src/app/board/keyboard-events.ts`. Verify 2.3.
- [x] 2.5 Write the failing Vitest tests in `src/app/help/shortcuts.test.ts`: eight groups in the order Selection, Camera, Pages, History, Clipboard, Move, Text, Files; the Pages group holds `previous-page` and `next-page` with the commands `previousPage` and `nextPage`; `renderKeys` writes "Page Up" and "Page Down" on both platforms; the existing check that a row's keys are the bindings of `key-bindings.ts` covers the two rows. Run `npx vitest run src/app/help`; expected failure: seven groups, no Pages group.
- [x] 2.6 Implement the Pages group and `KEY_NAMES` (`pageup`, `pagedown`) in `src/app/help/shortcuts.ts`, and the keys `help.group.pages`, `help.shortcut.previousPage`, `help.shortcut.nextPage` in `src/i18n/en.ts` and `fr.ts` (the dialog maps the table, so the dialog shows the group at once). Verify `npx vitest run src/app/help src/i18n`.

## 3. The command channel and the menu template (design D7)

- [x] 3.1 Write the failing Vitest tests for the `stepPage` command in `electron/ipc.test.ts` (`parseHostCommand` and `sendCommand`) and in a test of `src/host/index.ts` (`src/host/web.test.ts` or a new `src/host/index.test.ts`): `{ name: 'stepPage', direction: 'previous' | 'next' }` is accepted; `up`, a number, nothing and an extra field are refused (scenario `A menu command with no key reaches the page through a typed command channel › An unknown command is ignored` at the unit level). Stub: the union member added, the parser unchanged. Run `npx vitest run electron/ipc.test.ts src/host`; expected failure: `undefined` for a valid step-page command.
- [x] 3.2 Implement the `stepPage` member and its parsing in `electron/ipc.ts` and `src/host/index.ts`. Verify 3.1 and `npm run typecheck` (the exhaustive switch of `BoardGateway.command` lists the new member: add a no-op arm only, the behavior comes in 15.4).
- [x] 3.3 Write the failing Vitest tests in `electron/menu-template.test.ts` and `electron/labels.test.ts`: `The View menu changes the page › The View menu shows the page entries and their accelerators` (after the Language submenu a separator, `previousPage` and `nextPage` in that order, accelerators `PageUp` and `PageDown`, `registerAccelerator: false`, disabled when `hasWindow` is false, the click calls `stepPage` with the direction and the window), `› The French View menu names the page entries` ("Page précédente", "Page suivante"), and the modified scenarios `The View menu holds a Language submenu › The View menu exists in a packaged application` and `› The developer tools stay in the unpackaged View menu` (edit the existing tests with the same intention, the reason in the commit message: the spec adds the entries). Run `npx vitest run electron/menu-template.test.ts electron/labels.test.ts`; expected failure: the entries are missing.
- [x] 3.4 Implement the two entries in `electron/menu-template.ts` (`MenuOptions.stepPage`), the labels `previousPage` and `nextPage` in `electron/labels.ts`, and `stepPage` in `electron/menu.ts` (the window the item was chosen in, else the focused one, `sendCommand`). Verify 3.3 and `npm run build:electron`.

## 4. Words of the page control (spec `i18n`, design D9)

- [x] 4.1 Write the failing Vitest test in `src/i18n/i18n.test.ts`: `The page control and its menus are named in both languages › The page words are in both dictionaries` (every `pages.*` key of design D9 in `en` and `fr`, non-empty, with the English and French strings of the spec, `{name}` kept in the four keys that take it). Run `npx vitest run src/i18n`; expected failure: the keys are missing.
- [x] 4.2 Implement the `pages.*` keys in `src/i18n/en.ts` and `src/i18n/fr.ts`. Verify 4.1.

## 5. The control (The page control shows the current page)

- [x] 5.1 Write the failing Playwright tests in `e2e/pages-ui.spec.ts` (new) for `The page control shows the current page`: `› The control shows the name of the current page`, `› The control sits at the top left of the board`, `› The tooltip of the control shows the full name`, `› The control follows the keyboard path`; add the helpers of design D11 to `e2e/helpers/pages.ts` (locators by test id and role). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "The page control shows the current page"`; expected failure: the control (`page-control`) is not found.
- [x] 5.2 Implement: `pages` and `currentPage` in `UiState` (gateway `publish`), the pictograms `assets/pictos/ui-chevron-down.svg` and `ui-ellipsis.svg` (Lucide, ISC) with their rows in `assets/pictos/README.md` and their keys in `src/app/icons/`, `src/app/pages/PageControl.tsx` (the button only, with `useTooltip`), mounted in `BoardPage.tsx` right after the top bar, placed in the board area under `--top-bar-bottom` (design D1), styles in `src/app/ui.css`. Verify 5.1, `npx playwright test e2e/icon-toolbar.spec.ts --project=chromium` (the top bar is unchanged) and `npm run typecheck`.

## 6. The list (The page list shows every page and a create row)

- [x] 6.1 Write the failing Playwright tests for `The page list shows every page and a create row`: `› The list shows all the pages and the create row`, `› The row of the current page is checked and highlighted`, `› Escape closes the list`, `› A press outside closes the list`, `› A second press on the control closes the list`, `› Opening the list changes nothing`, `› A long list scrolls inside the window`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "The page list shows every page"`; expected failure: the menu `Pages` is not found.
- [x] 6.2 Implement the list in `PageControl.tsx` (`role="menu"` named "Pages", `menuitemradio` rows keyed by page id, the "..." buttons rendered but inert, the create row with `ui-badge-plus`, closing rules of design D4, `max-height` and scroll, `data-page-list`). Verify 6.1.

## 7. Switching from the list (Choosing a page in the list switches to it)

- [x] 7.1 Write the failing Playwright tests for `Choosing a page in the list switches to it`: `› A click on a row switches the page`, `› A page chosen in the list keeps its view`, `› Choosing the current page changes nothing`, `› An open text ends before the switch`; and `The page control shows the current page › The control follows the current page`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Choosing a page in the list|The control follows the current page"`; expected failure: the current page does not change (assertion).
- [x] 7.2 Implement the click (and Enter / Space on a focused row) on a page row: `gateway.switchPage(id)`, the list stays open. Verify 7.1.

## 8. Creating from the list (Creating a page from the list)

- [x] 8.1 Write the failing Playwright test `Creating a page from the list › Creating a page adds it and switches to it`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Creating a page adds it"`; expected failure: the document still holds one page.
- [x] 8.2 Implement the create row: `gateway.createPage()` with no name, the focus kept on the create row. Verify 8.1.
- [x] 8.3 Undo and redo: write the failing tests `Creating a page from the list › Creating a page from the list is one undo step` and `The page control shows the current page › The control follows an undo` (undo and redo shortcuts). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Creating a page from the list is one undo step|The control follows an undo"`; expected failure: if they already pass because the core step and the published state exist, say so in the commit, keep them as guards, and record "nothing to implement"; otherwise an assertion on the page list or the control name.
- [x] 8.4 Implement only what 8.3 still needs (the control re-rendering from an undo delta). Verify 8.3.

## 9. The menu of actions (Each page row has a menu of its actions)

- [x] 9.1 Write the failing Playwright tests for `Each page row has a menu of its actions`: `› The menu of actions lists five actions`, `› Escape closes the menu of actions only`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Each page row has a menu of its actions"`; expected failure: no menu opens.
- [x] 9.2 Implement the "..." button and the menu of actions (five `menuitem`s in the brief's order, disabled states and tooltips from `navigation.ts`, closing rules), with the actions still inert. Verify 9.1.

## 10. Rename (Renaming a page in the list)

- [x] 10.1 Write the failing Playwright tests for `Renaming a page in the list`: `› Rename by a double click and Enter`, `› Rename from the menu of actions`, `› Escape cancels a rename`, `› A press outside the field validates the rename`, `› An emptied field gives the default name`, `› The keys of the rename field stay in the field`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Renaming a page in the list"`; expected failure: the field `Page name` is not found.
- [x] 10.2 Implement the rename field (design D5): opened by the Rename action and by a double click on the name, value selected, Enter / Escape / blur, `gateway.renamePage(id, value)`, focus back on the row. Verify 10.1.
- [x] 10.3 Undo and redo: write the failing test `Renaming a page in the list › A rename from the list is one undo step`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "A rename from the list is one undo step"`; expected failure: an assertion on the name after undo or redo (or record it as a passing guard with the reason, as in 8.3).
- [x] 10.4 Implement only what 10.3 still needs. Verify 10.3.

## 11. Duplicate (Duplicating a page from the list)

- [x] 11.1 Write the failing Playwright tests for `Duplicating a page from the list`: `› Duplicate from the menu of actions`, `› The copy is named in French` (Playwright `locale` option and a document that records `fr`). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Duplicating a page from the list"`; expected failure: no new page.
- [x] 11.2 Implement the Duplicate action: `gateway.duplicatePage(id, t('pages.copyName') with the name)`. Verify 11.1.
- [x] 11.3 Undo and redo: write the failing test `Duplicating a page from the list › A duplicate from the list is one undo step`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "A duplicate from the list is one undo step"`; expected failure as in 10.3.
- [x] 11.4 Implement only what 11.3 still needs. Verify 11.3.

## 12. Delete (Deleting a page from the list)

- [x] 12.1 Write the failing Playwright tests for `Deleting a page from the list`: `› An empty page is deleted without a question`, `› A page with elements asks before it is deleted` (fail the test on any Playwright `dialog` event), `› Cancel keeps the page`, `› Delete is disabled on the last page`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Deleting a page from the list"`; expected failure: the page is not deleted / the dialog `Delete page` is not found.
- [x] 12.2 Implement `gateway.pageHoldsShapes(id)` (design D3), `src/app/pages/DeletePageDialog.tsx` (native modal `<dialog>`, focus on Cancel, Escape), the Delete action (disabled on the last page with its tooltip), focus back on the row of the current page. Verify 12.1 and `npx playwright test e2e/help-dialog.spec.ts --project=chromium` (one modal dialog at a time still holds).
- [x] 12.3 Undo and redo: write the failing test `Deleting a page from the list › A deletion from the list is one undo step`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "A deletion from the list is one undo step"`; expected failure as in 10.3.
- [x] 12.4 Implement only what 12.3 still needs. Verify 12.3.

## 13. Reorder (Reordering the pages in the list)

- [x] 13.1 Write the failing Playwright tests for `Reordering the pages in the list`: `› A drag moves a row to the front`, `› A drag released at its place changes nothing`, `› Escape cancels a drag` (real `page.mouse` down, moves and up on the rows). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "A drag|Escape cancels a drag"`; expected failure: the order is unchanged.
- [x] 13.2 Implement the drag of a row (design D5: pointer events, 4 px threshold, the drop line, the drop index of `navigation.ts`, Escape, the click suppressed after a drag). Verify 13.1.
- [x] 13.3 Write the failing Playwright tests `› Move up and Move down` and `› Move up and Move down are disabled at the ends`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Move up and Move down"`; expected failure: the order is unchanged.
- [x] 13.4 Implement the Move up and Move down actions (`reorderPage(id, i ∓ 1)`, focus kept on the moved row). Verify 13.3.
- [x] 13.5 Undo and redo: write the failing test `› A reorder from the list is one undo step`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "A reorder from the list is one undo step"`; expected failure as in 10.3.
- [x] 13.6 Implement only what 13.5 still needs. Verify 13.5.
- [x] 13.7 Refactor if needed: one action dispatcher for the five actions shared by the mouse and the keyboard; keep `npx playwright test e2e/pages-ui.spec.ts --project=chromium` and `npx vitest run src/app/pages` green.

## 14. Keyboard of the list (The page list works with the keyboard)

- [x] 14.1 Write the failing Playwright tests for `The page list works with the keyboard`: `› The keyboard opens the list on the current page`, `› The arrows, Home and End move between the rows`, `› Enter chooses the focused page`, `› Enter on the create row creates a page`, `› Tab closes the list` (a scenario added during apply: the requirement already says that Tab closes the list, and its implementation needs a failing test first). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "The page list works with the keyboard"`; expected failure: the focus is not on the expected row.
- [x] 14.2 Implement the roving focus of the list with `navigation.ts` (open keys on the control, arrows, Home, End, Enter, Space, Tab closes). Verify 14.1.
- [x] 14.3 Write the failing Playwright tests `› The actions are reached with the keyboard`, `› Rename with the keyboard`, `› Move up from the keyboard keeps the focus on the page`, `› Escape closes the actions and then the list`, `› The focus is visible in the list` (compare the computed outline or box-shadow with and without focus). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "The page list works with the keyboard"`; expected failure: the right arrow does not reach the "..." button.
- [x] 14.4 Implement the right and left arrows, the keyboard of the menu of actions and the `:focus-visible` styles. Verify 14.3.

## 15. Page Up and Page Down (Page Up and Page Down change the page)

- [x] 15.1 Write the failing Playwright tests for `Page Up and Page Down change the page`: `› Page Down shows the next page and Page Up the previous one`, `› The keys stop at the ends`, `› Changing page with the keys is not an undo step` (the history and the modified marker of the page title), `› The keys belong to an open text`, `› The keys do nothing under a modal dialog`, `› A modifier leaves the keys alone`, `› The keys work from a button of the page`. Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "Page Up and Page Down change the page"`; expected failure: the current page does not change.
- [x] 15.2 Implement in the gateway's `keydown` (design D6): the two commands of `commandFor`, `pageKeyOwner`, `preventDefault`, and `stepPage(direction)` with `stepTarget`. Verify 15.1, `npx playwright test e2e/board-interaction.spec.ts e2e/laser-pointer.spec.ts e2e/rich-text.spec.ts --project=chromium` (no other key changed).
- [ ] 15.3 Write the failing Vitest test in `src/app/board/gateway.test.ts` (or the closest existing test of `command`): a `stepPage` host command switches to the neighbour page, ends an open text first, and does nothing under a modal dialog (scenario `A menu command with no key reaches the page through a typed command channel › A valid step-page command is applied` at the unit level). If the gateway cannot be built without a browser, write it in `e2e/pages-ui.spec.ts` through the test hook's host stub instead and say so. Run the test; expected failure: the current page does not change.
- [ ] 15.4 Implement the `stepPage` arm of `BoardGateway.command`. Verify 15.3.

## 16. Narrow window and accessibility

- [ ] 16.1 Write the failing Playwright tests for `The page control fits a narrow window`: `› A short name is shown whole`, `› A long name is cut with an ellipsis`, `› A narrow window keeps the control and the list whole` (`page.setViewportSize`). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "fits a narrow window"`; expected failure: an assertion on the width or the ellipsis.
- [ ] 16.2 Implement the widths of `width.ts` (CSS variables set from the measured board area), `text-overflow: ellipsis` on the control and the rows, the tooltips of the rows. Verify 16.1.
- [ ] 16.3 Write the failing Playwright tests for `The page control and its list are accessible`: `› The roles and the names are exposed` (`getByRole` with names and states) and `› The colors meet WCAG AA` (computed colors of the rendered control, rows and focus ring, ratio computed in the test). Run `npx playwright test e2e/pages-ui.spec.ts --project=chromium -g "are accessible"`; expected failure: a missing attribute (`aria-controls`, the name of a "..." button) or a ratio under the threshold.
- [ ] 16.4 Implement what 16.3 still needs (attributes, colors from `colors.ts`). Verify 16.3.

## 17. Help dialog and i18n in the browser

- [x] 17.1 Write the failing Playwright tests in `e2e/help-dialog.spec.ts`: edit the existing test `The seven groups follow one another in order` with the same intention so that it expects the seven groups in their order with Pages between Camera and History (a legitimate change of the spec, the reason in the commit message), add `› The Pages group lists the page shortcuts` and `The shortcut keys are the ones of the platform › The page keys keep their names`. Run `npx playwright test e2e/help-dialog.spec.ts --project=chromium`; expected failure: seven groups. This task is done before 2.5 and 2.6 (see the apply order at the end), so that the Playwright tests are seen failing before the table gives the group.
- [x] 17.2 Implement whatever 17.1 still needs in `HelpDialog.tsx` (expected: nothing beyond 2.6). Verify 17.1.
- [ ] 17.3 Write the failing Playwright tests in `e2e/i18n.spec.ts`: `The Help dialog is translated › The group headings follow the language` (edited: eight headings, reason in the commit), `› The page rows of the Help dialog follow the language`, and `The page control and its menus are named in both languages › The control and the list follow the language`, `› The menu of actions follows the language`, `› The confirmation is written in both languages`, `› A page name is not translated`. Run `npx playwright test e2e/i18n.spec.ts --project=chromium -g "Help dialog is translated|page control and its menus"`; expected failure: a missing heading or a name in the wrong language.
- [ ] 17.4 Implement what 17.3 still needs (the language passed to the control, the list and the dialog). Verify 17.3.

## 18. Desktop shell (The View menu changes the page; the command channel)

- [ ] 18.1 Write the failing desktop tests in `e2e-desktop/pages.spec.ts`: `The View menu changes the page › Desktop: Next page and Previous page from the View menu`, `› Desktop: a page entry ends an open text`, `› Desktop: a page entry under a modal dialog changes nothing`, `› Desktop: Previous page on the first page does nothing`, `› macOS: the page entries are disabled with no window` (skipped off macOS like the other `macOS:` tests), and in the test of the channel `A menu command with no key reaches the page through a typed command channel › A valid step-page command is applied` and the edited `› A command carries no path` and `› The web build receives no command` (reason in the commit). Click the items through the helpers of `e2e-desktop/helpers/menu.ts`. Run `npm run build && npm run test:desktop -- e2e-desktop/pages.spec.ts e2e-desktop/view-menu.spec.ts`; expected failure: the current page does not change (or the item is missing if 3.4 is not merged yet).
- [ ] 18.2 Implement what 18.1 still needs (expected: nothing beyond 3.4 and 15.4). Verify 18.1 and the whole `npm run test:desktop`.

## 19. Decision record, spec purpose and gate

- [ ] 19.1 Write the decision record `docs/decisions/0067-pages-ui.md` (next free number after 0066): the place of the control (D1), the module layout (D2), the state and the emptiness check (D3), the menu pattern and the open list (D4), the commands (D5), the keys and the full conflict table (D6), the menu entries through the channel and the HostAdapter (D7), Help (D8), words (D9), look (D10), the choices of D12, and "To check by the owner" (the place and look of the control, the French copy suffix "(copie)", the confirmation text, Page Up / Page Down). Add its row to `docs/decisions/README.md`. Verify `npm run lint` and `npx vitest run scripts/old-name.test.ts`.
- [ ] 19.2 At archive, update the Purpose of `openspec/specs/pages/spec.md`, which still says the controls belong to a later change (the purpose is not carried by a delta). Verify `openspec validate --specs`.
- [ ] 19.3 Run the gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, the full `npm run test:e2e`, `npm run build` then `npm run test:desktop` (and `TTUFX_OS_KEYS=1 npm run test:desktop` on macOS for the real Page Up / Page Down and menu items when the session allows it), and `openspec validate pages-ui`. Record each result in the final report.

Apply order (coordinator note): 0, 1, 2.1 to 2.4, 17.1 (red before 2.5 and 2.6 make the Help dialog show the group), 2.5, 2.6, 17.2, 3, 4, 5 to 16 in order, 17.3, 17.4, 18, 19.

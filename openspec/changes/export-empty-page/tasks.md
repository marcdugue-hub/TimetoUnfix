# Tasks: export-empty-page

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`).

- Each "Write the failing test" task is one `test(...)` commit that holds only tests, with its `Red:` line, after the test has been seen failing for the reason given.
- Several test commits may follow each other (one per command). Each "Implement it" task is one `feat(...)`/`fix(...)` commit that holds only implementation, with its `Green:` line, and ticks its tasks.
- Test names are `<Requirement> › <Scenario>`, exactly as in the delta specs.
- No new user gesture is added, so there is no new undo step. The undo/redo impact has its own tests: the button follows a page deletion, its undo and its redo (4.1), and an export from an empty page is no step (4.2).

Before the first Red command, run `npm run build:core`. A Playwright command that would reuse a server of another checkout on port 5173 runs with `TTUFX_PORT=<free port>`. Each desktop command needs `npm run build && npm run build:electron` first, and is given below with that prefix.

## 1. Rename after the specs (tests only, no assertion change)

- [x] 1.1 In `e2e/export.spec.ts`, rename the describe block "The Export button and its shortcut open the Export dialog" to "The Export button and its shortcut open the Export dialog from any page", with no assertion change. Commit it as `test(export): ...` with the line `Red: n/a (rename after the specs of export-empty-page, no assertion changed)`. Verify that `npx playwright test e2e/export.spec.ts --project=chromium -g "from any page"` passes (the two tests the spec removed are replaced in 4.1).

## 2. The core tells whether the document has something to export

- [x] 2.1 Write the failing test: a new `crates/board-core/tests/export_button.rs`, whose doc comment names the requirement "The Export button and its shortcut open the Export dialog from any page". It reads `delta.exportable` after inputs. Each test checks one state where it must be false and one where it must be true, so that a constant stub fails all of them:
  - `an_empty_page_keeps_the_button_enabled`: false on an empty document; true after a Crew bar is created and then `createPage` makes an empty page current.
  - `every_page_empty_disables_the_button`: false on a page of two frames and on an empty page, after `switchPage` too; true once a Crew bar is created on one of them.
  - `deleting_the_last_page_that_holds_a_shape_disables_the_button`: pages "A" with a Crew bar and "B" empty, "B" current. True before, false after `deletePage` of "A", true after undo, false after redo.

  To compile, add the field `exportable: bool` to `Delta` in `crates/board-core/src/delta.rs`, always `false`, in the same commit, declared with a `Stub:` line. Run `npm run test:core -- --test export_button`. Expected failure: `assertion failed` on the states that expect true, in all three tests. Commit alone.
- [x] 2.2 Implement it: an `Editor` method (in `editor_pages.rs`) returns true at the first shape of the current page or of a parked page whose definition is not a frame (design D1). Set it in the delta built in `editor.rs`. Verify that `npm run test:core -- --test export_button`, `npm run test:core` and `npm run lint:rust` pass. Commit alone with its `Green:` line.

## 3. The pure rule of the dialog (Vitest)

- [x] 3.1 Write the failing test: in `src/app/export/scope.test.ts`, a describe block "The Export dialog opened on an empty page exports the other pages". It checks the helper of design D3, `givesNoFile`:
  - true for the Scope page, All pages unchecked and a null box, in SVG, PNG and PDF;
  - false with All pages checked;
  - false for the Scopes frame and presentation;
  - false for any box that is not null.

  To compile, export `givesNoFile` from `src/app/export/scope.ts` with a body that throws `not implemented`, declared with a `Stub:` line. Run `npx vitest run src/app/export/scope.test.ts -t "empty page"`. Expected failure: `Error: not implemented`. Commit alone.
- [x] 3.2 Implement it: `givesNoFile` in `src/app/export/scope.ts`. Verify that `npx vitest run src/app/export/scope.test.ts` passes. Commit alone with its `Green:` line.

## 4. The button follows every page and the dialog opens on an empty page

- [x] 4.1 Write the failing tests in `e2e/export.spec.ts`, describe "The Export button and its shortcut open the Export dialog from any page". Replace the tests "An empty page disables the button" and "A page of frames only disables the button": the spec removed their scenarios, and the commit body says so. The new tests are:
  - "An empty page keeps the button enabled";
  - "Every page empty disables the button";
  - "Deleting the last page that holds a shape disables the button".

  Run `npx playwright test e2e/export.spec.ts --project=chromium -g "An empty page keeps the button enabled|Every page empty disables the button|Deleting the last page that holds a shape"`. Expected failures: the first and the third fail on `toBeEnabled` (the button is disabled on the empty current page). "Every page empty disables the button" passes today: the commit body says it is a regression check of a rule that is kept (the protocol's justification of a first-run pass). Commit alone.
- [x] 4.2 Write the failing tests in `e2e/export-pages.spec.ts`, a new describe "The Export dialog opened on an empty page exports the other pages":
  - "All pages from an empty page gives the files of the other pages";
  - "All pages as PNG from an empty page";
  - "Exporting from an empty page is not an undo step".

  Run `npx playwright test e2e/export-pages.spec.ts --project=chromium -g "All pages from an empty page|All pages as PNG from an empty page|Exporting from an empty page is not an undo step"`. Expected failure: a timeout waiting for the Export dialog, which does not open while the current page is empty. Commit alone.
- [x] 4.3 Write the failing test in `e2e-desktop/export-pdf.spec.ts`, a new describe "The Export dialog opened on an empty page exports the other pages": "Desktop: the presentation is exported from an empty page". Run `npm run build && npm run build:electron && npx playwright test -c playwright.desktop.config.ts e2e-desktop/export-pdf.spec.ts -g "presentation is exported from an empty page"`. Expected failure: a timeout waiting for the Export dialog. Commit alone.
- [x] 4.4 Implement it:
  - relay `exportable` in the UI state of `src/app/board/gateway.ts`, and pass `canExport={exportable}` in `src/app/BoardPage.tsx`;
  - `exportInfo` returns `null` only when `exportable` is false, and returns `box: null` for an empty current page (`ExportInfo.box` becomes nullable, design D2);
  - `ExportDialog.tsx` accepts the null box and shows no PNG size for it. Nothing more: the message and the disabled Export button come in 5.4.

  Verify that the commands of 4.1, 4.2 and 4.3 pass, and that `npx playwright test e2e/export.spec.ts e2e/export-pages.spec.ts --project=chromium` and `npm run typecheck` pass. Commit alone with its `Green:` line.
- [x] 4.5 Refactor: if `shapeCount` is no longer read anywhere, remove it from the UI state and from `Scene` in a `refactor(export)` commit, with its `Green:` line (`npm run typecheck` and `npx playwright test e2e/export.spec.ts --project=chromium` pass). If something else reads it, tick the task with that note.

## 5. The dialog on an empty page says there is nothing to export

- [x] 5.1 Write the failing tests in `e2e/export-pages.spec.ts`, describe "The Export dialog opened on an empty page exports the other pages":
  - "The dialog opens on an empty page and says there is nothing to export";
  - "Unchecking All pages brings the message back";
  - "The empty page message follows the language";
  - "A page of frames only exports one of its frames".

  Run `npx playwright test e2e/export-pages.spec.ts --project=chromium -g "The dialog opens on an empty page|Unchecking All pages brings the message back|The empty page message follows the language|A page of frames only exports one of its frames"`. Expected failure: a timeout waiting for `getByTestId('export-empty-message')`, which does not exist yet. Commit alone.
- [x] 5.2 Write the failing tests for the desktop app:
  - in `e2e-desktop/export-pdf.spec.ts`, describe "The Export dialog opened on an empty page exports the other pages": "Desktop: a PDF of the empty page exports nothing";
  - in `e2e-desktop/export.spec.ts`, describe "The File menu opens the Export dialog": "The menu entry on an empty page opens the dialog".

  Run `npm run build && npm run build:electron && npx playwright test -c playwright.desktop.config.ts e2e-desktop/export-pdf.spec.ts e2e-desktop/export.spec.ts -g "PDF of the empty page exports nothing|menu entry on an empty page"`. Expected failure: a timeout waiting for `getByTestId('export-empty-message')`. Commit alone.
- [x] 5.3 Before implementing, verify the touchy menu path. Run the 5.2 command and check that the menu test reaches the dialog and fails on the message only, not on the dialog: that shows that the shell needs no code (design D5). If the dialog does not open from the menu, stop and record the cause in design.md before any shell change.
- [x] 5.4 Implement it in `ExportDialog.tsx` (design D3, D4):
  - the message `p.export-message` with `role="alert"` and `data-testid="export-empty-message"`, text `t('toolbar.exportEmpty')`, shown while `givesNoFile` holds;
  - the Export button of the dialog disabled on the same condition;
  - `confirm()` returns early on the same condition.

  Verify that the commands of 5.1 and 5.2 pass. Commit alone with its `Green:` line.

## 6. Record and gates

- [ ] 6.1 Write `docs/decisions/NNNN-export-empty-page.md` (next free number in `docs/decisions/README.md`, 0087 when this was planned). It records:
  - the rule of the button (any page);
  - the message on an empty page and the reuse of the text;
  - the `exportable` delta field;
  - the empty frame of a page of frames only;
  - the requirement replaced under a new name.

  Add its row to `docs/decisions/README.md`. Verify that the file and the row exist.
- [ ] 6.2 Verify that no old name is left outside `openspec/changes/` and the archive: `grep -rn -F -e "An empty page disables the button" -e "A page of frames only disables the button" e2e e2e-desktop src crates electron` returns nothing.
- [ ] 6.3 Run the gates and verify that each passes:
  - `npm run lint`, `npm run lint:rust`, `npm run typecheck`;
  - `npm run test:core`, `npm run test:unit`, the full `npm run test:e2e`;
  - `npm run build && npm run test:desktop` (touchy: the menu entry, `gate.sh --desktop`);
  - `openspec validate export-empty-page --strict`.

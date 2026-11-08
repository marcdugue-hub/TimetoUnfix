# Proposal

## Why

`pages-model` gave a document several pages, with their six operations, their undo steps and the file format, but no control: the pages are reachable only through the test hook. The owner decided how the user drives them (issue #136, decisions of 2026-11-04): a compact page control at the top left of the board in the manner of tldraw, a dropdown list of the pages, the commands of each page, keyboard shortcuts to change page and two entries of the View menu.

## What Changes

- A **page control** at the top left of the board, under the top bar and to the right of the palette: a compact button that shows the name of the current page and a chevron, with `aria-haspopup` and `aria-expanded`, the full name in its tooltip, and a name cut with an ellipsis when the window is narrow.
- The control opens a **dropdown list of the pages** (a keyboard-operable menu): one row per page in order, the current one highlighted and checked, and a last row **"Create a new page"** with a plus pictogram. A click on a row switches to that page; the list stays open until Escape, Tab, a press outside or a press on the control.
- Each page row has a **"..." menu** with **Rename**, **Duplicate**, **Delete**, **Move up** and **Move down**.
  - **Rename** inline, from the menu or by a double click on the name: the field opens with the name selected, Enter validates, Escape cancels, a press outside validates.
  - **Duplicate** sends the translated name "<name> copy" / "<name> (copie)".
  - **Delete** of a page that holds any element asks for a confirmation in a dialog of the page (never `alert` or `confirm`); an empty page is deleted at once; on the last remaining page the item is disabled and its tooltip says why.
  - **Move up / Move down** reorder with the keyboard; **drag and drop** of a row reorders with the mouse.
  - Every command is one undo step (the steps of `pages-model`); switching is not.
- **Keyboard shortcuts** to change page: **Page Up** (previous page) and **Page Down** (next page), with no modifier, no wrap at the ends, ignored while a text is open, in a text field, under a modal dialog and inside the page list. Checked against every existing binding (design D6).
- The **Help dialog** gets an eighth group, **Pages**, after Camera, with the two shortcuts; the key names "Page Up" and "Page Down" join the names the tab writes.
- The **View menu** of the desktop app gets **"Previous page"** and **"Next page"** after the Language submenu and a separator, showing the accelerators `PageUp` and `PageDown` without registering them. They reach the page through the **typed command channel** of `language-menu`, which gets a second command, `stepPage`, whose argument is `previous` or `next`.
- A **version 2 file that also carries top-level `shapes` or `groups` is refused** with the usual "invalid file" alert, as a version 2 document without a page is (owner, 2026-11-08): today `pages-model` reads it and silently drops those entries, which loses them at the next save. A version 1 file still opens as one page.
- Every new word is in the dictionaries of both languages and in the label tables of the shell; the default names "Page N" still come from the core.

No change of the core, of the format version or of the `HostAdapter` interface (the codec only refuses one more malformed version 2 file): the page operations, their rules and their undo steps are those of `pages-model`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pages`: the page control, the list and its create row, switching from the list, rename, duplicate, delete with and without confirmation, reorder by drag and by Move up / Move down, the keyboard operation of the list, the Page Up / Page Down shortcuts, the narrow window, accessibility.
- `help-dialog`: the Shortcuts tab holds eight groups (a Pages group after Camera) and names the Page Up and Page Down keys.
- `desktop-shell`: the View menu holds Previous page and Next page after the Language submenu; the command channel carries a second command, `stepPage`.
- `document-file`: "Files that are refused" also refuses a version 2 document with top-level `shapes` or `groups`.
- `i18n`: the page control, the list, its menus, the rename field, the confirmation dialog, the copy suffix, the Pages group of the Help dialog and the two menu entries are named in both languages.

## Impact

- `crates/board-file/src/lib.rs`: `read_version_2` refuses the top-level `shapes` and `groups` fields (test in `crates/board-file/tests/pages.rs`, scenario in `e2e/document-file.spec.ts`).
- `src/app/pages/` (new): the page control, the list, the actions menu, the rename field, the delete confirmation dialog, the pure helpers (keyboard navigation of the list, the drop index of a drag, the narrow width) with their Vitest tests.
- `src/app/BoardPage.tsx`: mounts the control and the dialog; `src/app/ui.css`: their styles.
- `src/app/board/gateway.ts`: the pages in `UiState`, `stepPage`, `pageHoldsShapes`, the `stepPage` host command; `src/app/board/key-bindings.ts`: `previousPage` and `nextPage`; `src/app/board/keyboard-events.ts`: the rule of ownership of the two keys.
- `src/app/help/shortcuts.ts`: the Pages group and the key names.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the new keys.
- `src/host/index.ts`, `electron/ipc.ts`: the `stepPage` member of `HostCommand`; `electron/menu-template.ts`, `electron/menu.ts`, `electron/labels.ts`: the two View menu entries. The preload and the `HostAdapter` interface do not change.
- Tests: `e2e/pages-ui.spec.ts` (new), `e2e/help-dialog.spec.ts`, `e2e/i18n.spec.ts`, `e2e-desktop/pages.spec.ts`, `e2e-desktop/view-menu.spec.ts`, Vitest files next to the modules, `electron/*.test.ts`.
- Touchy (shortcuts, menu): the gate runs with `--desktop`.
- Documentation: a decision record `docs/decisions/0067-pages-ui.md` and its row in `docs/decisions/README.md`, written during apply.
- No new dependency; the layering tests stay green (the new modules import types only from the core package).

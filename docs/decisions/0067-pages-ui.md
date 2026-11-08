# 0067 — The pages get a control: a page menu at the top left, Page Up and Page Down, two View entries

- **Date**: 2026-11-08
- **Status**: Accepted pending the owner's review (owner's brief of issue #136); see "To check by the owner"
- **Change**: `pages-ui` (issue #136, UI batch 2026-11-05)
- **Builds on** 0066 (the pages, their six operations and their undo steps, `Delta.pages` and
  `Delta.page`), 0017 (a menu entry with a key shows an unregistered accelerator) and the typed
  command channel of `language-menu`.

## Context

`pages-model` gave a document several pages but no control: the six operations were reachable
through the test hook only. The owner decided (2026-11-04) how the user drives them, on the model
of the page menu of tldraw: a compact control at the top left of the board that shows the current
page, a dropdown list of the pages with a create row, a "..." menu of actions per row, keyboard
shortcuts to change page, and two entries of the View menu. He added on 2026-11-08 that a version 2
file that also carries top-level `shapes` or `groups` is refused.

## Decisions

1. **The control is in the board area, not in the top bar (D1).** Absolutely placed 12 px from the
   left edge of the board area and 8 px under `--top-bar-bottom`, over the board, not moved by a pan
   or a zoom. It is rendered as the first child of the board area, so the keyboard path goes from the
   Display group to it. The settings button unfolds its panel on keyboard focus (`icon-toolbar`), so
   the control is the first stop after the last switch of that panel; the spec scenario was worded
   accordingly during apply. Putting it in the top bar would have changed `icon-toolbar`.
2. **Module layout (D2).** `src/app/pages/`: `PageControl.tsx` (the control, the list, the rows, the
   drag), `ActionsMenu.tsx`, `RenameField.tsx`, `DeletePageDialog.tsx`, and three pure modules with
   their Vitest tests: `navigation.ts` (the focus moves of the list and of the menu of actions, the
   enabled actions, the neighbour page of Page Up and Page Down, the drop slot and index of a drag),
   `width.ts` (`min(200, area − 24)` for the control, `min(320, window − 24)` for the list) and
   `colors.ts` (checked against WCAG AA, written as CSS variables). They import types only from the
   core package; `BoardPage.tsx` passes the gateway's methods as callbacks.
3. **State and emptiness (D3).** `UiState` carries `pages` and `currentPage` from every delta, so
   the control and the list follow a switch, a command, an undo, a redo, New and Open. Whether a page
   holds a shape is read once per deletion by `BoardGateway.pageHoldsShapes(id)` from the document;
   the core is not changed.
4. **A WAI-ARIA menu button whose list stays open (D4).** The control is a `button` with
   `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`; the list is a `menu` named "Pages";
   rows are `menuitemradio` buttons keyed by page id (a switch keeps the element, so a double click on
   another row works), each "..." button is a sibling `menuitem` with `aria-haspopup` and
   `aria-expanded`, the create row is a `menuitem`. Opening (press, Enter, Space, down arrow) puts the
   focus on the current row; the up arrow on the create row. The arrows move among the rows and wrap,
   Home and End go to the ends, right and left go to the "..." button and back. Every command leaves
   the list open; it closes on Escape (focus back on the control), Tab, a press outside (which then
   acts normally) and a press on the control.
5. **The commands (D5).** Rename opens a field named "Page name" with the name selected (by Rename
   or a double click): Enter and a press outside validate, Escape cancels; the field stops every key
   at itself, because Backspace and Delete would otherwise reach the core and delete the selection.
   Duplicate sends "<name> copy" / "<name> (copie)". Delete is disabled on the last page with the
   tooltip "A document keeps at least one page"; an empty page is deleted at once, a page with any
   shape asks first in a native modal `<dialog>` (focus on Cancel; never `alert` or `confirm`); the
   focus then goes back to the row of the current page. Reorder by a pointer drag (4 px threshold, the
   row dimmed, a 2 px line at the drop slot, Escape cancels the drag and leaves the list open, the
   click after a drag is swallowed) and by Move up and Move down (disabled at the ends with a
   tooltip); the focus follows the moved page. Every command sends one input, so its undo step is the
   core's.
6. **Page Up and Page Down (D6).** No modifier, no wrap, read by `KeyboardEvent.key` (the same on
   AZERTY and QWERTY; Fn+↑/↓ on a Mac laptop). Two bindings of `key-bindings.ts` (`previousPage`,
   `nextPage`, naming `accel: false` and `ctrl: false` so that Cmd and Ctrl are refused), handled in
   the gateway after the "a text is open" return; `pageKeyOwner` leaves them to text fields, editable
   elements, the badge field and the page list; a modal dialog and the laser pointer silence them
   before. Conflict check:

   | Where | Page Up / Page Down before | Result |
   |---|---|---|
   | Core (`key_down`) | not bound | free |
   | Page table (`key-bindings.ts`) | not bound | free |
   | Nudge (the arrows) | not bound | free |
   | Zoom and pan (wheel, buttons) | no key | free |
   | Selection (click, drag, Cmd/Ctrl+A, Escape) | not bound | free |
   | Help (`?`) | not bound | free |
   | Laser pointer | consumes every key but Escape and Tab | the keys do nothing while it is on |
   | Text editing (TipTap) | moves the caret by a screen | the keys stay in the text |
   | Lists and menus of the page | not bound | free; the page list ignores them |
   | Electron accelerators | none on these keys | free; the View entries show them unregistered |
   | macOS system | none without a modifier | free |
   | Windows, Linux (GNOME, KDE) | Ctrl+Alt+PgUp/PgDn on some desktops, Ctrl+PgUp/PgDn in browsers | free without a modifier |
   | AZERTY, QWERTZ | `key` is `PageUp` / `PageDown` | free |
   | Chromium default | scrolls a scrollable element | prevented when the page acts |

7. **The View menu entries go through the command channel (D7).** "Previous page" and "Next page"
   ("Page précédente", "Page suivante") after the Language submenu and a separator, showing `PageUp`
   and `PageDown` unregistered, disabled with no window. Their click sends the step-page command
   (`{ name: 'stepPage', direction: 'previous' | 'next' }`, a second member of the closed union, parsed
   with exactly its two keys on both sides) to the window of the click, else the focused one. The
   gateway's `command` switches the page (ending an open text, unlike the key) and does nothing under
   a modal dialog. The preload, the IPC channels and the `HostAdapter` interface are unchanged; the web
   host never delivers a command.
8. **Help (D8).** An eighth group, Pages, after Camera, with "Previous page" (Page Up) and "Next
   page" (Page Down); the key names join `KEY_NAMES`. `shortcuts.test.ts` checks that the rows are
   the bindings.
9. **Words (D9).** `pages.*` in both dictionaries ("Page: {name}" / "Page : {name}", "Create a new
   page" / "Créer une nouvelle page", the five actions, the three tooltips, the field, the dialog);
   the default names "Page N" come from the core and are never translated.
10. **Look (D10).** The control has the height and the border of a top-bar button, 13 px text, a
    Lucide `chevron-down`; the list and the menu of actions have the look of the settings panel, the
    current row a light blue background with dark text, the blue focus ring of the bar. New
    pictograms `ui-chevron-down.svg` and `ui-ellipsis.svg` (Lucide, ISC); the create row reuses
    `ui-badge-plus`.
11. **A version 2 file with top-level `shapes` or `groups` is refused (D13).** `read_version_2`
    refuses the key whatever its value, an empty list included: the writer never writes it, so a file
    that holds it was not written by this application, and reading past it would lose its content at
    the next save. A version 1 file is unaffected.

## Choices where the brief is silent (D12)

The actions in the brief's order; the list stays open after every command and a click on a row
switches without closing; creating from the list does not open the rename field; a press outside the
field validates it; no wrap for Page Up and Page Down nor for the menu entries, while the arrows of the
list wrap; the menu entries are enabled whenever a window exists, also at the ends (the shell does not
know the pages); the "..." button is always visible; any shape, the legend and pictures included,
counts as an element for the confirmation; the confirmation does not count the elements; Escape during
a drag cancels the drag only; a scenario "Tab closes the list" was added during apply because the
requirement says so and the implementation needed a failing test.

## To check by the owner

- The place and the look of the control (top left of the board area, under the top bar).
- The French copy suffix "(copie)" and the confirmation text.
- Page Up and Page Down, and the View menu entries.
- The keyboard path: the control comes after the switches of the settings panel, not right after the
  settings button.
- The refusal of a version 2 file whose top-level `shapes` or `groups` is an empty list.

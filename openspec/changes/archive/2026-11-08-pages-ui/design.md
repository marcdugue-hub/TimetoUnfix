# Design

## Context

- `pages-model` (archived, decision 0066) made the document a list of pages. The core holds the six inputs (`createPage`, `renamePage`, `deletePage`, `duplicatePage`, `reorderPage`, `switchPage`), their refusals and their undo steps; every `Delta` carries `pages: PageInfo[]` (`{ id, name }`) and `page` (the id of the current page). `BoardGateway` already exposes `pages()`, `currentPage()` and one method per operation, each ending an open text (`endEdit`) before it sends. The only callers today are the test hook and the Playwright helpers (`e2e/helpers/pages.ts`). See `proposal.md` for the motivation and issue #136 for the owner's decisions.
- The page shows React state published by the gateway (`UiState`, `BoardPage.tsx`). The top bar is two groups (File at the top left, Display at the top right, spec `icon-toolbar`); the palette is a column on the left; the board area starts to the right of the palette (`PALETTE_COLUMN`, 128 px) and the bar lies over it. The bottom of the bar is published as `--top-bar-bottom`.
- Keys: the gateway's `keydown` handler runs the table of `key-bindings.ts` (the commands the page decides, which the Help dialog documents and `shortcuts.test.ts` checks) and sends every other key to the core. `modalDialogOpen()` silences the board under a modal `<dialog>`. `keyboard-events.ts` decides who owns the arrows and Cmd/Ctrl+A. No binding uses Page Up or Page Down today (core, page, laser, text toolbar, menu).
- The shell: `electron/menu-template.ts` is a pure template; a menu command with a key is a shown, unregistered accelerator whose click presses the key (`keys.ts`, decision 0017). The command channel of `language-menu` (`HostCommand` in `electron/ipc.ts` and `src/host/index.ts`, `HostAdapter.onCommand`, `BoardGateway.command`) carries one command, `setLanguage`.
- Modal dialogs of the page (Help, Properties, Export) are native `<dialog>` elements opened with `showModal()`, with their own focus trap and Escape.

## Goals / Non-Goals

**Goals:**

- Every page operation reachable with the mouse and with the keyboard alone, from one control, each one undo step (the steps of `pages-model`); switching never a step.
- No change of the core, of the file format, of the binding or of the `HostAdapter` interface.
- The new keys and menu entries conflict with no existing binding on macOS, Windows and Linux, QWERTY and AZERTY.
- Everything that can be decided without a browser (navigation of the list, drop index, key ownership, the command parser, the menu template) is a pure function with a Vitest test first.

**Non-Goals:**

- No tabs at the bottom of the board, no thumbnails, no page count badge, no type-ahead in the list (optional in the brief), no context menu on the board.
- No "move to page" command and no drag of a shape to another page (`pages`: the clipboard is the way).
- No export of all pages (`pages-export`).
- No change of the File group or of the Display group of the top bar (`icon-toolbar` unchanged).

## Decisions

### D1. Where the control sits: at the top left of the board area, not in the top bar

The control is absolutely placed in the board area (`board-area`), 12 px from its left edge and 8 px under `--top-bar-bottom`, over the board, with the z-index of the top bar. Its list opens under it.

Why: it is "at the top left of the board, next to where a document title would be" (the brief, tldraw's page menu). Putting it inside the top bar, after the File group, would change `icon-toolbar` (the File group holds "no other command", the one-row width of 340 px, the narrow-window scenarios, the Tab path from Help to the settings button), a spec the brief does not list.

Alternatives: in the top bar after the File group (rejected above); at the bottom left of the board like tldraw's older page tabs (rejected: the owner's reference is the top-left control).

The keyboard path: the control is rendered right after the top bar in the DOM, before the board area's own content, so Tab goes from the Display group to the control (spec scenario "The control follows the keyboard path"). The settings button of the Display group unfolds its panel on keyboard focus (`icon-toolbar`, "Keyboard focus unfolds the panel"), so the Tab after the button reaches the first switch of the panel, not the control: the control comes after the last switch. The scenario first said "Tab from the settings button reaches the control", which contradicts `icon-toolbar`; it was corrected during apply to the next stop after the Display group (to check by the owner).

### D2. Module layout and layering

A new folder `src/app/pages/`:

- `PageControl.tsx`: the button, the list, the rows, the "..." buttons, the menu of actions, the rename field, the drag of rows.
- `DeletePageDialog.tsx`: the confirmation, a native modal `<dialog>` like the Help dialog (focus trap, Escape, the board silenced by `modalDialogOpen()` with no extra state).
- `navigation.ts` (pure): the focus moves of the list and of the menu of actions (down, up, wrap, Home, End, right/left between a row and its "..." button), the enabled state of each action (`canDelete`, `canMoveUp`, `canMoveDown`), the neighbour page for Page Up / Page Down (`stepTarget(pages, current, direction)`), and the drop index of a drag from the pointer position and the row boxes.
- `width.ts` (pure): the maximum width of the control for a board-area width (`min(200, area - 24)`) and of the list (`min(320, window - 24)`).

The components import types only from the core package and receive callbacks from `BoardPage.tsx`, which calls the gateway; `src/layering.test.ts` keeps passing with no new exception.

### D3. The state the page needs

`UiState` gets `pages: PageInfo[]` and `currentPage: string`, published from the delta like the other fields, so the control and the list re-render on every switch, creation, rename, deletion, reorder, undo, redo, New and Open (they all come back as a delta).

The deletion needs to know whether a page holds any shape, including a parked page. `PageInfo` carries no count, and the core is not changed for it: the gateway gets `pageHoldsShapes(id): boolean`, which reads the document through the binding (`document()`, the form of `pages-model` D2: the current page's shapes are flat, the others in `pages[i].shapes`). It runs only when Delete is chosen, so its cost does not matter.

Alternative: add `shapes: number` to `PageInfo` in the core. Rejected: a core change, a regenerated type and a cargo test for a value read once per deletion.

### D4. The list is a menu that stays open

- Pattern: WAI-ARIA menu button. The control is a `button` with `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`. The list is `role="menu"` named "Pages". Page rows are `role="menuitemradio"` with `aria-checked` (a radio group: one page is current). Each "..." button is a separate `role="menuitem"` with `aria-haspopup="menu"` and `aria-expanded`, laid out on the same line as its row (a menu item cannot contain another interactive element, so the two are siblings, not nested). The create row is a `menuitem`. The menu of actions is a second `role="menu"` of five `menuitem`s; a disabled one is `aria-disabled="true"` (it stays focusable, as the pattern allows, so its tooltip can be read).
- Focus: roving `tabindex` inside the list. The up and down arrows move among the page rows and the create row (not the "..." buttons) and wrap; the right arrow moves from a row to its "..." button, the left arrow back. This keeps one arrow press per page instead of two.
- The list stays open after every command (switch, create, rename, duplicate, delete, move): an activated `menuitemradio` may keep its menu open in the pattern, and it is what makes a double click on a row possible (the first click switches, the second, on the same row element, opens the rename). It closes on Escape (focus back on the control), Tab, a press outside it and the control, and a press on the control. A press outside then acts normally (the list is a non-modal popover, like the settings panel of the Display group).
- Rows are keyed by page id, so that a switch, a rename or a reorder keeps the same DOM element (the double click and the focus survive the re-render).
- After a move, the focus follows the page that moved; after a deletion, it goes to the row of the current page; after a creation, it stays on the create row.

### D5. Rename, duplicate, delete, reorder

- **Rename**: the name of the row is replaced by an `<input type="text">` named "Page name", focused, its value selected. Enter sends `renamePage(id, value)`; Escape restores and sends nothing; `blur` (a press outside) validates as Enter does, which is what a press on the board does in tldraw's list. The field does not limit the length (the core counts characters, `maxLength` counts UTF-16 units): the core cuts at 80. The field is an `INPUT`, so `boardOwnsKeyEvent` already leaves it Delete, Backspace, the arrows and Cmd/Ctrl+A; Enter and Escape are stopped at the field so they reach neither the list nor the board.
- **Duplicate**: `duplicatePage(id, t('pages.copyName').replace('{name}', name))`. French: "{name} (copie)", which reads better than "{name} copie". The core cleans the name.
- **Delete**: when `pages().length === 1` the action is disabled. Otherwise `pageHoldsShapes(id)` decides: false → `deletePage(id)` at once; true → the dialog of D2; its Delete button sends `deletePage(id)`. The dialog uses `showModal()`, so neither `window.alert` nor `window.confirm` is ever called (the test listens to the `dialog` event of Playwright and fails if one fires). The focus starts on Cancel (the safe answer).
- **Reorder by drag**: pointer events on the row (not HTML drag and drop, which gives no control over the threshold and the indicator and behaves differently under Playwright). `pointerdown` on a page row (not on its "..." button nor in the field) records the start; a vertical move over 4 px starts the drag (pointer capture, the row is dimmed, a 2 px line shows the drop slot between rows); `pointerup` sends `reorderPage(id, index)` where `index` is the pure drop index of `navigation.ts` converted to the index after removal; a release at the start slot sends nothing; Escape during the drag cancels it. A drag that started suppresses the click that follows, so it never switches page.
- **Move up / Move down**: `reorderPage(id, i - 1)` and `reorderPage(id, i + 1)`; disabled at the ends.
- The undo steps are those of `pages-model`; nothing is added. Each gesture sends exactly one input, so each is one step (and a no-op sends nothing or is refused by the core with no step).

### D6. The page keys: Page Up and Page Down

Choice: **Page Up** = previous page, **Page Down** = next page, with no modifier, no wrap. Figma uses the same keys for its pages; Excel and the browsers use them with Ctrl for sheets and tabs.

Conflict check (done in this proposal, recorded for the decision record):

| Where | Page Up / Page Down today | Result |
|---|---|---|
| Core (`editor.rs` `key_down`) | not bound (Escape, Enter, Delete, Backspace, arrows, Cmd/Ctrl+A, D, G, Z, Y) | free |
| Page table (`key-bindings.ts`) | not bound (N, O, S, Shift+S, Shift+X, Z, Shift+Z, Y, D, G, Shift+G, A, all with the accelerator) | free |
| Nudge | the four arrows, with or without Shift | free |
| Zoom and pan | wheel and Control+wheel, zoom buttons; no key | free |
| Selection | click, drag, Control+drag, Cmd/Ctrl+A, Escape | free |
| Help | `?` | free |
| Laser pointer | consumes every key but Escape and Tab while on | the keys do nothing while the laser is on (spec) |
| Text editing (TipTap) | moves the caret by a screen | the keys belong to the text while a shape is open (spec) |
| Lists and menus of the page (`SubPalette`, settings panel) | not bound | free; the page list itself ignores them (spec) |
| Electron menu accelerators (all `CmdOrCtrl+…` or none) | none on Page Up / Page Down | free; the two new entries show them unregistered |
| macOS system shortcuts | none without a modifier (Fn+↑/↓ produces them on laptops) | free |
| Windows, Linux (GNOME, KDE) system shortcuts | none without a modifier (Ctrl+Alt+PgUp/PgDn switch workspaces on some desktops; Ctrl+PgUp/PgDn switch tabs in browsers) | free without a modifier; with a modifier the keys are left to the system (spec) |
| AZERTY, QWERTZ | `KeyboardEvent.key` is `PageUp` / `PageDown` on every layout (not a character) | free |
| Chromium default | scrolls a scrollable element | prevented when the page acts on the key |

Alternatives: Cmd/Ctrl+Alt+Up/Down or Cmd/Ctrl+Shift+[ / ] (rejected: brackets need AltGr or Alt on AZERTY, Cmd+Shift+[ is a macOS tab shortcut in many apps, Ctrl+Alt+arrows rotate the screen or switch workspaces on Windows and Linux drivers); Ctrl+Page Up/Down (rejected: a browser tab shortcut in the web bench, a workspace shortcut on some Linux desktops, and Cmd+Page Up has no meaning on macOS).

Where it is handled: `key-bindings.ts` gets two commands, `previousPage` (`{ key: 'pageup', accel: false, ctrl: false }`) and `nextPage` (`{ key: 'pagedown', accel: false, ctrl: false }`). Naming `accel: false` and `ctrl: false` explicitly makes the match refuse Cmd and Ctrl (the matcher checks them only when the binding names them); Shift and Alt are refused by the matcher already. The gateway's `keydown` handles them after the "a text is open" return and before the core: if the target is an editable element (`INPUT`, `TEXTAREA`, `SELECT`, `contenteditable`, the badge field) or inside the page list (`[data-page-list]`), it returns and leaves the key alone; otherwise it calls `preventDefault()` and `stepPage(direction)`. The modal check at the top of the handler already covers the dialogs; the laser consumes keys in the capture phase before the gateway sees them. A pure function `pageKeyOwner(target)` in `keyboard-events.ts` decides the target rule, with its Vitest test.

`stepPage(direction)` in the gateway: the index of `currentPage()` in `pages()`, plus or minus one; nothing when out of range; else `switchPage(id)`.

### D7. The View menu entries and the command channel

- `HostCommand` (both copies, page and shell) becomes `{ name: 'setLanguage'; language } | { name: 'stepPage'; direction: 'previous' | 'next' }`. `parseHostCommand` accepts `stepPage` only with exactly the keys `name` and `direction` and a direction of the two. `sendCommand` re-parses before sending, as today.
- `BoardGateway.command` handles `stepPage`: under a modal dialog nothing (existing guard); otherwise `endEdit()` if a text is open, then `stepPage(direction)`. That is why the menu acts in a text while the key does not: a menu click is not a key press in the text.
- `menu-template.ts`: after `languageMenu(o)` a separator, then two items `{ id: 'previousPage', label, accelerator: 'PageUp', registerAccelerator: false, enabled: o.hasWindow, click: (_i, win) => o.stepPage('previous', win) }` and the same for `next`/`PageDown`; then the developer tools separator and entry in an unpackaged build. `MenuOptions` gets `stepPage(direction, from?)`; `menu.ts` implements it like `chooseLanguage` (the window the item was chosen in, else the focused one, `sendCommand`). No rebuild of the menu is needed (no state shown).
- `labels.ts`: `previousPage` "Previous page" / "Page précédente", `nextPage` "Next page" / "Page suivante" (the brief's words; the sentence case matches "Open Recent"-style entries closely enough and the owner wrote it so).
- Why the channel and not a key press like Undo: the brief asks for it ("through the command channel of `language-menu`", which exists). It also gives the menu a behavior the key cannot have: it works with a text open. The registered-accelerator risk is avoided as for the other entries: the accelerator is shown, not registered, so the key goes only to the page.

**Shell-dependent parts and the HostAdapter**: the only shell-dependent part is the View menu entries, which reach the page through the existing `HostAdapter.onCommand`; the adapter interface, the preload (still exactly the adapter's functions, frozen) and the IPC channels do not change, only the closed union of commands grows by one member. The web host never delivers a command; in the web build the page changes through the list and the keys only. Everything else (the control, the list, the confirmation dialog, the keys) is the page's own and identical in both shells.

### D8. Help dialog

`shortcuts.ts` gets a group `pages` after `camera`, with rows `previous-page` (`command: 'previousPage'`, keys `[['pageup']]`) and `next-page` (`command: 'nextPage'`, keys `[['pagedown']]`); `KEY_NAMES` gets `pageup: 'Page Up'` and `pagedown: 'Page Down'`. `shortcuts.test.ts` already checks that the documented keys of a row with a `command` are the bindings of `key-bindings.ts`; it covers the new rows with no new mechanism. The existing scenario "The seven groups follow one another in order" keeps its name (OpenSpec cannot drop or rename a scenario of a modified requirement, and the seven groups do still follow one another in order); its text now places Pages between Camera and History, and its test is edited with the same intention in a test commit with the reason (the spec changed).

### D9. Words

New keys in `src/i18n/en.ts` and `fr.ts` under `pages.*` (control name with `{name}`, list name, create row, actions name with `{name}`, the five actions, three disabled tooltips, the field, the dialog title, text with `{name}`, the two buttons, the copy name with `{name}`) and `help.group.pages`, `help.shortcut.previousPage`, `help.shortcut.nextPage`. The French control name is "Page : {name}" with a plain space before the colon, as the spec writes it (the name is an accessible name, never wrapped, so a no-break space would only make the tests harder to read). The default page names come from the core and are never looked up in a dictionary.

### D10. Look and size

- The control: the height of a top-bar button (32 px), white background, the border and radius of the groups of the top bar, text 13 px in the interface font, a 16 px chevron; `max-width` from `width.ts`, `text-overflow: ellipsis` on the name span; the tooltip uses the existing `useTooltip` so it shows on rest and on keyboard focus.
- The list: white, the border and shadow of the settings panel, rows of 32 px, the current row highlighted with a light blue background and its text kept dark (the colors are constants of one module, checked by a Vitest test against `src/app/icons/contrast.ts` for 4.5:1 text and 3:1 focus ring), `max-height: calc(100vh - <top> - 12px)` with `overflow-y: auto`.
- Pictograms: `ui-chevron-down.svg` (Lucide `chevron-down`), `ui-ellipsis.svg` (Lucide `ellipsis`), and the existing `ui-badge-plus.svg` reused for the create row; the two new files are added to `assets/pictos/` and to the table of `assets/pictos/README.md` (ISC).
- Under `prefers-reduced-motion: reduce` nothing animates (there is no animation planned anyway).

### D11. Tests

- Playwright: `e2e/pages-ui.spec.ts` (new) for the scenarios of `pages` added here, one `test.describe` per requirement, test names `<Requirement> › <Scenario>`; documents of several pages are seeded with the existing `paged(...)` helper, and every operation of a scenario is a real mouse or keyboard gesture. `e2e/help-dialog.spec.ts` and `e2e/i18n.spec.ts` get the help and i18n scenarios. New helpers in `e2e/helpers/pages.ts`: `pageControl(page)`, `openPageList(page)`, `pageRow(page, name)`, `pageActions(page, name)`, `pageAction(page, name, action)`, `pageListNames(page)`.
- Desktop: `e2e-desktop/pages.spec.ts` for the menu scenarios ("Desktop: …", "macOS: …"); the template scenarios in `electron/menu-template.test.ts`; the parser in `electron/ipc.test.ts` and `src/host/*.test.ts`.
- Vitest: `src/app/pages/navigation.test.ts`, `width.test.ts`, `colors.test.ts`; `src/app/board/key-bindings.test.ts`, `keyboard-events.test.ts`; `src/app/help/shortcuts.test.ts`; `src/i18n/i18n.test.ts` already checks that both dictionaries hold the same keys.
- No parity fixture changes: no core input is added.

### D12. Choices where the brief is silent

- The order of the actions is the brief's: Rename, Duplicate, Delete, Move up, Move down.
- The list stays open after every command (D4); a click on a row switches but does not close.
- Creating from the list does not open the rename field: the new page gets its default name and the user renames it if they want (simplest reading of "creating adds a page and switches to it").
- A press outside the rename field validates it.
- No wrap for Page Up / Page Down, nor for the menu entries; the arrows of the list do wrap (WAI-ARIA menu pattern).
- The View menu entries are enabled whenever a window exists, also on the first or last page (the shell does not know the pages); they then do nothing.
- The "..." button is always visible (a hover-only button would not work on a touch screen and would hide the actions from a sighted keyboard user).
- Delete with confirmation counts any shape, the legend and pictures included, as an element.
- The confirmation text does not count the elements (no plural rules needed in two languages).
- Choices made during apply: Escape during a drag cancels the drag only and leaves the list open; the rename field stops every key at itself (not only Enter and Escape), because Backspace and Delete would otherwise reach the core and delete the selection of the board; opening the list with the mouse also puts the focus on the row of the current page, as Enter does; a scenario "Tab closes the list" was added to the spec, since the requirement says so and its implementation needed a failing test; the down arrow on a "..." button opens the menu of actions (the requirement), handled by the button before the list's arrows; the rows show their full name in a tooltip (`PageRow`).

### D13. A version 2 file with shapes outside its pages is refused (owner, 2026-11-08)

`read_version_2` removes and ignores top-level `shapes` and `groups` today, so a hand-made or foreign version 2 file that carries them opens with those entries silently dropped, and the next save loses them. The owner chose to refuse such a file with the usual "invalid file" alert. The test is the presence of the key, whatever its value, an empty list included: the writer never writes it (`FileDocument` has no such field), so any version 2 file that holds it was not written by this application, and an empty list is no less a sign of a malformed file. `currentPage` stays ignored as before (it is not content). A version 1 file is read by `read_version_1` and is not affected. The check runs in the codec before any window opens, so the refusal path, the alert and the untouched session are those of the other refused files.

## Risks / Trade-offs

- [A menu item radio with a sibling "..." menu item is less common than a plain menu] → The roles are standard (`menuitemradio`, `menuitem` with `aria-haspopup`), the arrows model is written in `navigation.ts` with its tests, and the accessible names say which page an actions button acts on.
- [The double click on a non-current row: the first click switches page and re-renders] → Rows are keyed by page id (D4) and the list stays open, so the second click lands on the same element; a dedicated scenario covers it.
- [Pointer drag inside a scrolled list] → The drop index is computed from the row boxes in client coordinates at each move (pure function, tested), so scrolling does not shift it; the list does not auto-scroll during a drag (twenty pages fit in most windows; noted for later if needed).
- [Page Up / Page Down are absent from Mac laptop keyboards] → Fn+↑ / Fn+↓ give them, and the View menu entries reach the same command; the Help dialog names the keys.
- [Under the laser pointer the keys do nothing] → The laser consumes every key by design (`laser-pointer`); the menu entries still work (they do not go through the key handler).
- [A press outside the list also acts on the board] → The same as the settings panel; acceptable, and the spec says so.
- [The control covers a corner of the board] → It is compact (at most 200 px by 32 px) and the list is open only on demand.

## Migration Plan

- No data migration: the file format and the core are unchanged.
- Order of the apply step (details in `tasks.md`): the pure helpers with Vitest first; the command channel and the menu template (Vitest); the control and the list (Playwright); each command of the list with its undo test; the keyboard of the list; the page keys; the narrow window and accessibility; the Help dialog and the words; the desktop scenarios; the decision record; the full gate with `--desktop`.
- Rollback: revert the change; the pages stay reachable through the hook only, as after `pages-model`.

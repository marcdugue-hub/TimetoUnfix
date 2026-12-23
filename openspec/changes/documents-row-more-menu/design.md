# Design

## Context

See proposal.md (Why). What exists, read from the code:

- `src/app/documents/DocumentsPage.tsx` draws each board of My boards and Shared with me as `li.documents-row`: the title link (`data-testid="board-title"`, `href` of the board), the date, and `div.documents-actions` holding six `button.documents-button` (the last, Delete, also `documents-button-danger`). The Trash rows (`trash()`) are a title, a date and two buttons. The actions are local functions of the page: `setEditing` (Rename), `duplicate`, `openShare` (opens `ShareDialog` through `sharing` state), `setVersioning` (opens `VersionsDialog`), `download`, `remove` (a native `window.confirm`, then the call).
- Both dialogs are native `<dialog>` opened with `showModal()`; the browser returns the focus to the element that had it before, which is a menu item that no longer exists once the menu is closed.
- The page has no menu yet. The zoom menu of the board (`src/app/ZoomControls.tsx`) is the pattern of the project for a button that opens a `role="menu"`: `aria-haspopup="menu"`, `aria-expanded`, the focus into the menu on opening, a `keydown` handler for Escape (closes, focus back to the button) and the arrows, a `pointerdown` listener in the capture phase for a press outside. Its rules live in `ui.css` (the board chrome); the screens outside the board take their rules from `src/app/theme/screens.css` on the `--ttufx-` tokens (decision 0132; `screens.test.ts` forbids a raw colour there and forbids `.documents-*` selectors in `ui.css`).
- The tokens hold what the menu needs: `--ttufx-color-surface`, `--ttufx-color-border`, `--ttufx-radius-control`, `--ttufx-shadow-menu`, `--ttufx-color-hover`, `--ttufx-color-divider`, `--ttufx-color-danger`, the focus ring tokens. No new token.
- The e2e tests press the row actions through `row(page, section, title).getByRole('button', { name: 'Rename' })` in `documents-page`, `document-versions`, `themed-documents-page`, `online-import-export` and `template-catalogue` (the last scans the names of the actions for a publishing action).

## Goals / Non-Goals

**Goals:**

- A row with its title, its date and one More button; every other action one gesture away and reachable from the keyboard.
- Delete in a destructive group of the menu, still confirmed.
- The items as data in groups, so the folder change adds "Move to" by adding one item.

**Non-Goals:**

- Icons, keyboard shortcuts, a context menu (right click) on the row, a menu on the Trash rows, a change of the server, the Account section, the other screens.
- A menu component shared with the board's `ContextMenu` or `ZoomControls` (reasons in D1 and owner flag 1): the pattern is reused, the component is not.

## Decisions

### D1. The More button is a disclosure button with a `role="menu"` popup

`<button aria-haspopup="menu" aria-expanded>` and a popup `<div role="menu">` of `<button role="menuitem">` and one `<div role="separator">`, the pattern of `ZoomControls`. The popup is absolutely positioned below the button, aligned to its right edge, in a `position: relative` wrapper; the row has no `overflow: hidden`, so it is not clipped. The last rows of a long list open below and the page scrolls: no flipping logic. Alternatives: the native Popover API with `popover` (a top-layer popup that cannot be clipped, but its light dismiss closes on Escape without returning the focus and varies across the browsers of the smoke), a `<details>` disclosure (no menu semantics: a screen reader would not announce a menu). `role="menu"` was chosen: the owner asked for an "accessible menu" and the project already has this pattern.

Why not the generic `ContextMenu` of `src/app/menu/` (decision 0144, #367), the one existing component: it is placed at a client point (`position: fixed`, clamped in the window), with no anchor to a button or right alignment; its press outside is swallowed (`preventDefault` and `stopPropagation` on the document in the capture phase), so pressing More of another row would only close the open menu and the scenario "Only one menu is open" could not hold; it has no danger item; its rules in `ui.css` hold raw colours (`#d0d0d0`, `#ffffff`), which a page of the themed screens must not (decision 0132, `screens.test.ts`: no raw colour in `screens.css`, so a server theme could not restyle it). Making it fit means four new props and a restyle on tokens in a component whose board tests must not move. What is reused is its keyboard model (focus on the first item, arrows with wrap, Home, End, Escape), its data shape (items and separators as data, D6) and its markup (`role="menu"`, `menuitem`, `separator`). Owner flag 1 asks the owner to confirm.

### D2. Names

The button shows "More" and is named "More actions for <title>" (`aria-label`; "Untitled board" for an untitled board): ten identical "More" would be unusable for a screen reader, and the name contains the visible text. The menu has the same name. French "Plus" and "Plus d'actions pour <title>". Two dictionary keys, `documents.more` and `documents.moreFor` (with `{title}`); the six action words reuse the existing keys, so their texts and names are unchanged. The e2e locators `getByRole('button', { name: 'More' })` match by substring inside a row.

### D3. The state is one open menu in the page

`DocumentsPage` keeps `openMenu: string | null`, the name of the board whose menu is open. One value makes "at most one menu is open" true by construction; opening another row sets it, a press outside, Escape or a choice sets it to `null`. The menu closes before the action runs, so a dialog or the rename field takes the focus without a menu behind it. The `pointerdown` listener lives in the menu component and is attached only while it is open.

### D4. Keyboard

On the button: Enter and Space are the native click; Down Arrow opens too (a `keydown` handler on the button), and opening moves the focus to the first item in an effect. In the menu: Down and Up Arrow move with wrap, Home and End jump, Enter and Space are the native press of the focused item; Escape closes, focuses the More button and stops the event (the documents page has no other Escape handler, but the rename field's own Escape must not be reached: the menu and the field are never open together because choosing Rename closes the menu). Tab closes the menu and puts the focus on the More button before the browser moves it on, so it goes to the next control of the page; no scenario of its own (the usual behaviour of a menu), checked by hand while applying. The focus is moved by script, so the items need no tab stop.

### D5. Focus after a dialog or a cancelled confirmation

The menu item that opened Share, Versions or the Delete confirmation is unmounted when the menu closes, so the browser has nowhere to return the focus (it falls to `body`). The page keeps one ref per More button by board name; the `onClose` of the Share and Versions dialogs, and a cancelled `window.confirm`, focus the More button of that board (when it still exists: a deleted board has no row). Rename: the title field takes the focus as today; nothing is added there (its Escape already closes the form).

### D6. The items are data

`src/app/documents/rowMenu.ts` exports `rowMenuGroups(): RowMenuGroup[]`, `{ items: RowMenuItem[] }` with `RowMenuItem = { id, label: Key, danger?: true }`, the first group Rename, Duplicate, Share, Versions, Download, the second Delete. The component draws a separator between two groups and a `danger` class on a `danger` item; the page maps an item id to its function. The folder change adds `move` to the first group and its handler: one row of data and one case. Vitest tests the order, the groups and the danger flag first; the ids are the `data-testid` suffixes (`row-menu-<id>`), and the e2e locators use roles and names, never the test id.

### D7. Delete is a group, in the danger colour as text

A separator and the colour (`--ttufx-color-danger` text, `--ttufx-color-danger-soft` background on hover) set Delete apart; no border, since it is a menu item. The gap rule `.documents-actions > .documents-button-danger` stays: it now serves only Delete forever of the Trash rows, which keep their buttons (`documents-button documents-button-danger`) unchanged.

### D8. Requirement names and the reading rule

The requirements "Each board of the documents page has a Share button" and "An owner downloads a board as a .ttufx file from the documents page" keep their names (stable names, tests reuse them) and are modified in their text. For the other scenarios that say "A presses Rename on "Plan"" (documents-page, document-versions, sharing, and the tests built on them), the requirement "The actions of a board row are named as before" states once that it means choosing the item in the More menu of the row. Alternative: rewrite every such scenario: about twenty edits of requirements whose behaviour did not change. The e2e tests do the same through one helper, `rowAction(row, name)` in `e2e/helpers/documents.ts`, which opens the More menu of the row and returns its menu item.

### D9. Tests

- Vitest: `rowMenu.test.ts` (D6), `rowMenuWords.test.ts` (the two keys in both languages).
- Playwright: a new `e2e/documents-row-more-menu.spec.ts` for the new requirements (it has its own fake provider and server, with `startFake`, `startSignedIn` and `onDocuments`, owners of its own); the existing files that press a row action go through `rowAction` (they change in their Red commit: a test rewritten because the spec changed, not weakened; each keeps its name and its assertions); `themed-documents-page.spec.ts` is rewritten for the modified row and destructive scenarios.
- Screens (decision 0141): `documents-more-menu` (My boards, the menu of a board open) and `documents-more-menu-shared` (Shared with me, the menu open), each also in French (`documents-more-menu-fr`, `documents-more-menu-shared-fr`, the page opened by `onDocuments(..., 'fr-FR')`), declared in `e2e/screens/screens.ts` as online screens (so each is captured with the default look and with the theme of `deploy/theme/`: eight pictures) and captured in `online.screen.ts`; not a test of behaviour. The coordinator links the pictures in the pull request.
- The scenario "The menu speaks French in a French browser" and the single-menu and outside-press scenarios may pass at their Red if an earlier Green already makes them true: they are then guards, named in tasks.md with the scratch edit that shows each fail.

### D10. HostAdapter

Nothing goes through the HostAdapter: the documents page exists only on the online server; the desktop app is unchanged. Download uses the page's existing call, as before.

### D11. Layering

`RowMenu.tsx` and `rowMenu.ts` sit in `src/app/documents/` and make no network call and import no value from `src/core-pkg`; every call stays in `src/app/collab/documents.ts` (`src/layering.test.ts`, "The documents routes of the page"). `src/app/account/` is not touched (it makes no network call, and still makes none); the Share dialog keeps its place in `src/app/share/`, only its `onClose` callback is given by the page.

### D12. Specs left alone

`screen-theme` ("The default theme keeps the current look") already excepts the documents page and its dialogs; the menu is part of the page, so it needs no change. The server specs and `owner-auth` are untouched: no route, no right changes.

## Owner flags (choices the brief left open, taken as hypotheses; flag them in the pull request)

1. The menu is a component of its own, `RowMenu`, on the pattern of the zoom menu and the board context menu, not the generic `ContextMenu` of `src/app/menu/` (D1: anchored below the button, a press outside that does not swallow the click, a danger item, token colours). The alternative is four props on `ContextMenu` and a restyle on tokens.
2. A board of "Shared with me" offers the same six actions as under "My boards" (every owner has the same rights, as today): "role constraints" of the brief read as unchanged.
3. The button reads "More" and is named "More actions for <title>"; French "Plus" and "Plus d'actions pour <title>".
4. Down Arrow on More opens the menu, as Enter and Space do (a common menu-button habit, beyond the brief's "keyboard reachable").
5. Tab closes the menu and moves on to the next control; it is not a scenario.
6. When the Share or Versions dialog closes, or a confirmation of Delete is cancelled, the focus goes back to More of the row (new, since the menu item that held it is gone; the brief names only Escape).
7. Delete is set apart by a separator and the danger colour as text, with no border and no icon; its confirmation stays the native `window.confirm`.
8. The menu opens below the button and does not flip near the bottom of the window; the page scrolls.
9. The Trash rows keep their Restore and Delete forever buttons (the brief: "leave trash rows").
10. Existing scenarios keep their names and their "presses Rename on a board" wording; one requirement states that this means choosing the item in the More menu (D8).
11. Four review screens (My boards and Shared with me, English and French), online and so also themed.

## Risks / Trade-offs

- [One more click for every secondary action] → the owner asked for it; the title and the date stay visible, and the order of the menu is the order of the old row.
- [The old e2e tests changed] → they change only the way they reach the action (one helper); their assertions are untouched, and they fail in their Red commit for the right reason (no More button).
- [The menu clipped by a card on a theme with `overflow: hidden` on cards] → the default rules do not clip; a theme that does clips its own page, as it would a tooltip.
- [A menu near the bottom of a short window] → it opens below and the page scrolls; no flip, accepted for a list page.
- [Native `window.confirm` for Delete] → unchanged (the brief keeps the existing confirmation); the focus returns to More on cancel.

## Migration Plan

None: a page change shipped with the next release of the server image. Rollback is the previous image.

## Open Questions

None blocking. Decisions left to the folder change (`documents-folders`): the place of "Move to" in the first group, and whether the Trash rows get a menu.

## Apply notes

- The component is `src/app/documents/MoreMenu.tsx` (not `RowMenu.tsx`): `RowMenu.tsx` and `rowMenu.ts` collide on a case-insensitive file system (TS1261). The data module keeps `rowMenu.ts`.
- The separator is a `div role="separator"` whose colour is its background (`--ttufx-color-divider`), tested as such.
- A test of the scenario "Down Arrow on More opens the menu" was added (the requirement states it; the task listed no scenario for it).
- The existing test of the documents words (`src/i18n/i18n.test.ts`) and the list of declared screens (`scripts/screenshots.test.ts`) were updated for the new keys and screens, each in its own test commit; the four screens are appended at the end of the list.
- Checked by hand (task 8.3, scratch run of 13 boards in a window 600 pixels high): Tab closes the open menu and the focus goes to the next control (the title link of the next row); the menu of the last row of a long list opens below the button and its last item stays reachable, the page scrolling; a title of 160 characters wraps and More stays at the right end of the row with the menu under it. No choice changed.

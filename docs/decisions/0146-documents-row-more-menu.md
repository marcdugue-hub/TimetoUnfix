# 0146 - A More menu groups the secondary actions of a board row of the documents page

**Status**: Proposed (decisions of issue #333, epic #343, 2026-12-23; change `documents-row-more-menu`).

## Context

Each board row of the documents page showed seven controls: the title and six buttons (Rename, Duplicate, Share, Versions, Download, Delete). The owner of issue #333 (2026-12-11): good idea, for later. The batch brief: keep the title as the action that opens the board, put the secondary actions in an accessible More menu, put Delete in a distinct destructive group of the menu with its existing confirmation, Escape closes the menu and restores the focus to its button, preserve the existing actions and their role constraints, leave the Trash rows with their buttons, and leave room for the folder change to add Move to.

## Decision

- **A disclosure button and a `role="menu"` popup** (D1): `MoreMenu.tsx` in `src/app/documents/`, on the pattern of the zoom menu of the board; absolutely positioned below its button, right-aligned, in a `position: relative` wrapper; no flipping near the bottom of the window (the page scrolls). Not the generic `ContextMenu` of `src/app/menu/` (decision 0144): it is placed at a client point, swallows the press outside (so pressing More of another row could not open it in one press), has no danger item and its rules hold raw colours that a themed screen must not.
- **Names** (D2): the button reads "More" ("Plus") and is named "More actions for <title>" ("Plus d'actions pour <title>", "Untitled board" for an untitled one); the menu has the same name. Two dictionary keys, `documents.more` and `documents.moreFor`; the six action words keep their keys, texts and names.
- **One open menu in the page** (D3): `openMenu` holds the name of the board whose menu is open, so at most one is open by construction; the menu closes before its action runs.
- **Keyboard** (D4): Enter, Space and Down Arrow on the button open the menu with the focus on its first item; the arrows move with wrap, Home and End jump, Escape closes, focuses More and stops the event, Tab closes and goes on to the next control, a `pointerdown` in the capture phase outside the menu closes it (the press still acts where it landed).
- **Focus after a dialog** (D5): the item that opened Share, Versions or the Delete confirmation is gone once the menu closes, so the page keeps one ref per More button; the close of the Share and Versions dialogs and a cancelled confirmation focus the More button of the board.
- **The items are data** (D6): `rowMenu.ts` gives `rowMenuGroups()`, two groups (Rename, Duplicate, Share, Versions, Download; then Delete flagged `danger`); the component draws a separator between two groups. The folder change adds `move` to the first group.
- **Delete is set apart** (D7): a separator and the danger colour as text (`--ttufx-color-danger`, hover `--ttufx-color-danger-soft`); no border, no icon; its confirmation stays the native `window.confirm`.
- **Specs and tests** (D8, D9): the requirement names "Each board of the documents page has a Share button" and "An owner downloads a board as a .ttufx file from the documents page" are kept and modified; one requirement states that "presses X on a board" means choosing X in the More menu; the e2e tests go through `rowAction(page, row, name)`.
- **Left alone**: the Trash rows (Restore, Delete forever), the server, the HostAdapter (the page exists only online), the Account section. No new token, no new route.

## Owner flags (choices the brief left open, taken as hypotheses)

1. A component of its own, not four props on `ContextMenu` (above).
2. A board of Shared with me offers the same six actions as My boards (every owner has the same rights): "role constraints" read as unchanged.
3. The wording "More" / "More actions for <title>".
4. Down Arrow on More opens the menu.
5. Tab closes the menu and moves on; it is not a scenario.
6. The focus returns to More when a Share or Versions dialog closes or a Delete confirmation is cancelled.
7. Delete is set apart by a separator and the danger colour, with no border and no icon.
8. The menu does not flip near the bottom of the window.
9. The Trash rows keep their buttons.
10. The existing scenarios keep their names and their wording.
11. Four review screens (My boards and Shared with me, English and French), online and so also themed.

## Applied (2026-12-23)

- The component file is `MoreMenu.tsx`, not `RowMenu.tsx` as the design had it: `RowMenu.tsx` and `rowMenu.ts` differ only by case and by extension, which TypeScript refuses on a case-insensitive file system (macOS, Windows). The data module keeps `rowMenu.ts`.
- The separator is a `div role="separator"` of 1px on `--ttufx-color-divider` (its colour is its background), as in the board context menu.
- The More menu has the `documents-menu-*` classes in `screens.css`, on tokens only, and the focus ring of an item sits inside the item (`outline-offset: -2px`).
- The press outside, Escape and Tab live on the component; the page holds only `openMenu` and the refs of the More buttons.
- The review pictures are appended to the declared screens (and to the list of `scripts/screenshots.test.ts`) and use six owners of their own.
- Checked by hand (scratch Playwright run, 13 boards, window 600 pixels high): Tab leaves an open menu on the next control (the title link of the next row); the menu of the last row of a long list opens below the button and its last item is reachable with the page scrolled; a title of 160 characters wraps in the row and More stays at its right end with the menu aligned under it.

## Consequences

- One more press for each secondary action; the title and the date stay visible.
- A theme restyles the menu through the `--ttufx-` tokens; a theme that clips its cards with `overflow: hidden` clips the menu, as it would a tooltip.
- The folder change (`documents-folders`) adds `move` to the first group and decides whether the Trash rows get a menu.

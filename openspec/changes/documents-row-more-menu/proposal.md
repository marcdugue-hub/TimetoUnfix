# Proposal

## Why

Each board row of the documents page shows six buttons (Rename, Duplicate, Share, Versions, Download, Delete) after its title: `themed-documents-page` (#309, PR #329) set them in a row and Delete apart, but the owner judged the row still crowded and asked, for later, for the secondary actions in a "More" menu (issue #333, epic #343). This change does it, keeping the primary action visible and Delete set apart.

## What Changes

- **The row**: each board of My boards and Shared with me shows its title (the link that opens the board, unchanged), its date and one **More** button at the right end of the row. The five secondary actions and Delete leave the row.
- **The More menu**: an accessible menu (`role="menu"`) holding Rename, Duplicate, Share, Versions and Download, then a separator, then Delete in a group of its own wearing the danger colour. Delete keeps its confirmation.
- **Keyboard**: Enter, Space or Down Arrow on More opens the menu on its first item; the arrows, Home and End move; Escape closes it and gives the focus back to More; a press outside closes it; one menu open at a time.
- **Focus after a dialog**: when the Share or the Versions dialog of a row closes, the focus returns to the More button of that row (the menu item that opened it no longer exists).
- **Unchanged**: the title link, every action and its result, the role constraints (the page is the owner's; a board of Shared with me offers the same actions, every owner having the same rights), the Trash rows (Restore and Delete forever stay buttons), the texts of the six actions and their accessible names, the confirmations, the server.
- **Room for the folder change**: the items are built from data in groups, so that "Move to" (change `documents-folders`) is one more item of the first group.
- **Reading rule**: "presses Rename on a board" in the existing scenarios of the documents page, the Share dialog and the versions means choosing the item in the More menu of its row (the existing tests keep their names and go through one helper).
- **Words**: "More" and its accessible name "More actions for <title>" in English and French.
- **Docs**: decision 0146 (`docs/decisions/` ends at 0145; this change runs alone).
- **Review**: four screens for `npm run screenshots`, My boards and Shared with me with the menu open, each in English and in French (`-fr`), online so each also has a themed picture.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `documents-page`: new requirements for the More menu, its keyboard use, its destructive group, the focus after a Versions dialog and the French wording; the requirements of the Share and Download buttons, of the row, of the primary and destructive actions and of the focus ring now speak of the More menu and its items.
- `document-versions`: "The documents page shows the versions of a board": Versions becomes an item of the More menu.
- `sharing`: a new requirement, the Share dialog opened from a board row gives the focus back to its More button when it closes.

## Impact

- Page: `src/app/documents/DocumentsPage.tsx` (the row, the menu state), a new `src/app/documents/rowMenu.ts` (the items as data) and `src/app/documents/RowMenu.tsx` (the menu), `src/app/theme/screens.css` (rules of the menu on the tokens, no new token: `--ttufx-shadow-menu` exists), `src/i18n/en.ts` and `fr.ts` (two keys).
- Tests: a new `src/app/documents/rowMenu.test.ts` (Vitest), a new `e2e/documents-row-more-menu.spec.ts`, the helper `rowAction` in `e2e/helpers/documents.ts` and the existing e2e files that press a row action (`documents-page`, `document-versions`, `themed-documents-page`, `online-import-export`, `template-catalogue`); four screens in `e2e/screens/`.
- No change to the server, the core, the document, the history, the HostAdapter, the desktop app (it has no documents page). No board gesture is added: no undo/redo impact (spec `documents-page`, "Managing documents is not an undo step", still holds).

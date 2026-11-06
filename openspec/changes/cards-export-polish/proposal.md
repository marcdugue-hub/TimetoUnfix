# Proposal

## Why

Two defects were found by the owner in use (issue #132, decisions of 2026-11-04). The cards dialog is modal: while it is open the board is inert, so a card that has just been added cannot be moved, selected or undone before the next one is added, and a user who builds a slide card by card has to close and reopen the dialog every time. And the name that an export proposes is the fixed word `diagram` when the document has no title, although the document often has a name already (the file it was saved in), and the same word for every document makes the exports of a workshop hard to tell apart in a folder.

## What Changes

- **Cards dialog, non-blocking**: the dialog is no longer modal. It stays docked to the right edge, but the board behind it keeps its pointer, its keys and its clipboard: the user can move, select, resize, rotate, delete, copy and paste, undo and redo, nudge with the arrow keys, pan and zoom while it is open. It no longer traps the focus and it dims nothing. It is closed by its Close button, by the Cards button (now a toggle) and by Escape when the focus is inside it; Escape with the focus on the board keeps its role on the board (it cancels a running gesture) and leaves the dialog open. Adding a card or the whole deck still does not close it. **BREAKING** for the former scenarios "The keyboard of the board does nothing while the dialog is open", "A press on the board does not reach it while the dialog is open" and "The focus stays inside the dialog", which are replaced by their opposites.
- **Cards dialog, one command at a time**: opening another dialog (Help, Properties, Export) from its button, its key or the menu closes the cards dialog first, so that two dialogs are never open together and the buttons of the top bar keep working while the cards dialog is open.
- **Cards dialog, no single-card "Add" button**: a card is added by clicking its thumbnail; the dialog has no other per-card "Add" control (none exists today, the spec now says so). "Add the whole deck" stays.
- **Export name**: the name proposed for an export is the title of the document (Properties) when it is not empty, else the name of the saved file without its extension, else `TimeToUnfix` for a document that was never saved, cleaned of the characters a file name cannot hold, trimmed and cut to 120 characters, followed by the extension of the format. It is the default name of the native save dialog (desktop) and the download name (web). The rule is one pure function that takes an optional extra part, which the future `pages-export` change will use to append `-<page name>`.
- Tests: Playwright scenarios for each of the above (web), Vitest for the name function, desktop smoke scenarios for the save dialog name and for the menu commands while the cards dialog is open. Several existing scenarios legitimately change with the spec (the three above, and "Escape closes the dialog" which gains its focus condition, and the exports named `diagram`).
- No new dictionary key is required (the toggle uses the existing Cards button name), no change to the document, the `.ttufx` format, the Rust crates or the parity fixtures.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `unfix-cards`: "The Cards button opens the cards dialog" becomes a toggle that also closes it; "The cards dialog is modal and stays open while cards are added" is removed and replaced by "The cards dialog is docked and leaves the board usable" (non-blocking: board pointer, keys, clipboard and history work, no focus trap, Escape by focus, another dialog replaces it); "The cards dialog holds one tab per deck" gains the statement that a thumbnail is the only way to add one card.
- `export`: "The file is given to the host with a suggested name" is removed and replaced by "The suggested name of an export follows the document" (title, else saved file name, else `TimeToUnfix`; same host contract, cancellation and failure rules). The pure function with its extra part is described in `design.md` (D6) and tested with Vitest; it is not a user-visible scenario.
- `desktop-shell`: "Export uses the native save dialog of the shell" proposes the same name (modified); a new requirement says that the Edit, View and Help menu commands reach the board and the page while the cards dialog is open.

`board-interaction` states no modality of the cards dialog (its Select all requirement speaks of native dialogs of the shell only), so it does not change; the keyboard and pointer scenarios are in `unfix-cards`. `help-dialog` and the other modal dialogs do not change.

## Impact

- Page: `src/app/cards/CardsDialog.tsx` (`show()` instead of `showModal()`, no focus wrap, Escape by focus, toggle), `src/app/ui.css` (stacking of the docked dialog, no backdrop), `src/app/BoardPage.tsx` (the open/close/toggle commands and the "close the cards dialog before another opens" rule, the `dialog[open]` guards that must now mean a modal dialog), `src/app/board/gateway.ts` (the same guard on the keys, the clipboard events and the host commands; the name of the saved file; the export name), `src/app/export/name.ts` (the pure function), `src/host/` (unchanged contract: the name still travels as `Pick<HostFile, 'name' | 'bytes'>`).
- Tests: `e2e/unfix-cards.spec.ts`, `e2e/export*.spec.ts`, `src/app/export/name.test.ts`, `e2e-desktop/`.
- Docs: a decision record `docs/decisions/NNNN-cards-export-polish.md` and its row in the index (at apply).
- Untouched: the Rust crates, the table of definitions, the `.ttufx` format, the parity fixtures, the Electron shell code (the shell already takes the suggested name from the page; only the desktop tests are added).

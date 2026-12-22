# Proposal

## Why

Issue #367 (part of #362, after #365 `zoom-shortcuts-fit`, whose fit command the background menu reuses). The selection already has a context menu (`stacking-order`, "The selection has a context menu with the four commands", with the Lock item of `shape-lock`), but it only reorders and locks, and a right click on an empty place of the board opens nothing. Users of draw.io-like editors expect the clipboard commands and a few board commands under the right button. The owner decided on 2026-12-14 for a richer right-click menu, on a shape and on the background.

## What Changes

- The menu of the selection gains, before the four stacking items and set apart from them by a separator, **Cut**, **Copy**, **Paste**, **Duplicate**, and, after Lock and set apart by a separator, **Delete**. Each item shows its shortcut written as the Help table writes it and does exactly what its shortcut does (`clipboard`, `board-interaction`), as one undo step when its shortcut is one.
- Cut and Delete are disabled when every selected element is locked (`shape-lock`). Paste is disabled when the page can know that the clipboard holds nothing the board can paste (the desktop app, which reads the clipboard of the system without asking); in a browser, which cannot know it without asking, Paste stays enabled and does nothing on an empty clipboard.
- A right click on an empty place of the board clears the selection, as a click there does, and opens a new **board menu**: Paste (at the point of the right click), Select all, Fit to content, Zoom to 100 %. The sentence of `stacking-order` that says a right click on an empty place opens no menu, and its scenario, are lifted.
- Paste from a menu reads the clipboard through the host adapter (the clipboard API of the browser, the clipboard of the shell in the desktop app); Cut and Copy write it the same way. In a browser that refuses the read, the alert of the page says to paste with Cmd+V (Ctrl+V elsewhere) and nothing else changes.
- The menu rules stay: no menu while a text is open, during a gesture, in a dialog or during a presentation; Control and a press keep the lasso; the keyboard opens the selection menu only. On a read-only board (a reader, a phone, a page the participant may not change) the menus show only the items that do not change the document.
- Labels in both languages, the notice of a refused read in both languages, review screenshots of both menus in English and in French.

## Capabilities

### New Capabilities

### Modified Capabilities

- `stacking-order`: the menu requirement lists the new items, their order and separators, and drops the empty-place rule; the disabled-item requirement covers the stacking items only; new requirements for the board menu and for the menus of a read-only board.
- `clipboard`: cut, copy, paste and duplicate from the context menu, the paste point of a menu, the read through the host and the notice of a refused read.
- `shape-lock`: Cut and Delete of the menu are disabled on a fully locked selection.
- `undo-redo`: a command chosen in a menu is the undo step its shortcut is.
- `i18n`: the new items and the notice are named in both languages; "The lock is named in French" names the lock item as the ninth item, after Mettre à l'arrière-plan.
- `desktop-shell`: the menus read and write the clipboard of the system through the shell; Paste is disabled on an empty clipboard; the desktop context-menu requirement lists the ten items and the board menu. Touchy: the desktop suite runs (`npm run build && npm run test:desktop`).
- `review-screenshots`: the four screens of the menus (selection and board, English and French).

## Impact

- Rust core (`crates/board-core`): a right click on an empty place clears the selection and asks for the board menu; the `context_menu` field of the delta says which menu (`"selection"`, `"board"` or none). Tests in `crates/board-core` first; the parity fixtures that hold a right click are replayed, not re-recorded unless a fixture holds a right click on an empty place.
- Page: `src/app/board/stack-menu.ts` (the items as data, pure, Vitest), `src/app/menu/ContextMenu.tsx` (separators), `src/app/BoardPage.tsx`, `src/app/board/gateway.ts` (menu commands, paste at a point, the read result planned by `planPaste`), `src/i18n/` (one new key for the notice; the item labels reuse the Help and zoom words), `e2e/`.
- Host adapter: two new functions, `readClipboard` and `writeClipboardText`, and the flag `peeksClipboard`, in `src/host/` (web, online and Electron wrappers) and in the preload, IPC and handlers of `electron/`.
- No file format change, no protocol change, no new input type: the menu commands send the inputs their shortcuts send.

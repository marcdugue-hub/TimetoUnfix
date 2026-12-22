# 0144 - A richer context menu, on a shape and on the board

**Status**: Proposed (change `board-context-menu`, 2026-12-22; issue #367, part of #362). It lifts the rule of `stacking-order` that a right click on an empty place opens no menu, which the owner lifted on 2026-12-14.

## Decisions of the owner

- The menu of the selection gains, before the stacking items and set apart from them, Cut, Copy, Paste and Duplicate, and after Lock, set apart, Delete; each shows its shortcut as the Help table writes it and does exactly what its shortcut does, as one undo step.
- Cut and Delete are disabled when every selected element is locked; Paste is disabled only where the page knows the clipboard holds nothing to paste.
- A right click on an empty place clears the selection, as a click there does, and opens a board menu: Paste (at the right click), Select all, Fit to content, Zoom to 100 %.
- Paste from a menu reads the clipboard through the host; a browser that refuses the read shows a short notice that names Cmd/Ctrl+V and changes nothing else.
- The other rules of the menu are unchanged (no menu with a text open, during a gesture, in a dialog or a presentation; Control and a press keep the lasso); a read-only board shows only the items that change nothing. Labels in both languages.

## Decisions taken for the change

1. The core says which menu: the delta field `contextMenu` is `"selection"`, `"board"` or absent (`MenuTarget`), replacing a boolean; a right click on an empty place clears the selection and asks for the board menu. No new input, no file or protocol change; the recorded fixtures replay unchanged.
2. The items are data built by the pure `selectionMenu` and `boardMenu` of `src/app/board/stack-menu.ts`, the shortcuts read from the rows of the Help table; the generic `ContextMenu` draws separators (`role="separator"`), which the arrows skip.
3. Every command sends what its shortcut sends: Delete the Delete key's input, Duplicate and Select all the recorded key input of the accelerator with D and A, Fit to content and Zoom to 100 % the camera methods of their keys.
4. The clipboard of the menus goes through the `HostAdapter` (decision 0012): `readClipboard`, `writeClipboardText` and `peeksClipboard`. The browser uses the asynchronous Clipboard API (a refusal reads `'refused'`); the desktop app reads and writes Electron's clipboard in the main process over two validated IPC channels, exposed by the preload. The shortcuts keep their `copy`, `cut` and `paste` event path.
5. The notice is the alert `clipboardRefused` of the page, with the lifetime of the cut-text alert.

## Hypotheses (decided without the owner)

The menus stay in `stacking-order` (no new capability) and the existing scenario names are kept; Delete shows `Delete, Backspace`; the board menu shows its shortcuts; a paste from the menu of the selection also lands where the menu was opened (the right click, or the centre of the selection for the keyboard); read-only menus hide the items rather than disable them, a lost connection included; in the desktop app Paste opens enabled and turns disabled once the shell answers; Copy and Cut also write through the host and a refused write is silent (Cut then deletes nothing); the item labels reuse the words of the Help table and the zoom menu; the review screens are captured online.

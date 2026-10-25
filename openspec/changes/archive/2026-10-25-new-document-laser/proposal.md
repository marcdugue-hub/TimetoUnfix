# Proposal

## Why

Two toolbar gaps remain before the batch ends. Starting a blank board today means either launching the application again or opening a file, and a presenter who shows an unFIX diagram on a screen has no way to point at it: the system cursor is tiny, and every press a presenter makes by accident selects, moves or creates something in the document.

## What Changes

- **New command.** A toolbar button just before Open, the shortcut Cmd+N on macOS and Ctrl+N elsewhere, and a New entry at the top of the File menu of the desktop app open a blank document in a **new window** (a new tab in the web build), without asking anything and without touching the window where the user asked. The window starts on the starting board of `starter-board`: exactly one Fully Integrated Base, an empty history, nothing selected. It has no file until the user saves it. The `HostAdapter` gains the method that opens a blank window, with the same `opened` / `blocked` answer and the same blocked-window link as Open, implemented for the web and for Electron through the preload and IPC.
- **Laser pointer.** A presentation mode that lives only in the page: a toggle tile in a group of its own at the bottom of the palette, below Post-it and Text, and no shape kind, no core change, no document field, no undo step. While it is on, the system cursor over the drawing area gives way to a red dot with an aura, the pointer leaves a trail that fades over 600 ms, each primary press starts a 700 ms radar ring, and the board is inert: presses and editing shortcuts do nothing, while wheel panning, Ctrl and wheel zoom and the zoom controls keep working. Escape or any press on a control leaves the mode and the press still acts. A bottom-left `role="status"` hint says how to leave. The test hook reads the mode, the number of trail points and the number of rings, so no test reads pixels.

## Capabilities

### New Capabilities

- `laser-pointer`: the presentation mode of the page, its tile, pointer, trail, radar rings, inert board, ways out and hint.

### Modified Capabilities

- `document-file`: a New command that opens a blank document in a new window and leaves the current window as it is.
- `desktop-shell`: New at the top of the File menu, with its accelerator shown and not registered.
- `icon-toolbar`: the New button of the toolbar, and the palette group that holds the laser pointer tile.

## Impact

- Page: `src/host/` (`HostAdapter`, web and Electron implementations), `src/app/board/gateway.ts` (New command, blocked-window fallback, Escape and inertness), `src/app/Toolbar.tsx`, `src/app/Palette.tsx`, `src/app/BoardPage.tsx`, a new laser module, `src/app/e2e-hook.ts`, `src/i18n/` (fr, en).
- Shell: `electron/keys.ts`, `electron/labels.ts`, `electron/menu-template.ts`, `electron/ipc.ts`, `electron/preload.ts`, `electron/handlers.ts`, with their tests.
- Assets: two interface pictograms in `assets/pictos/` and their rows in `assets/pictos/README.md`; `src/app/icons/keys.ts`.
- Tests: `e2e/` (New, laser pointer, the updated palette and toolbar counts), `e2e-desktop/` (New from the File menu).
- No change to the Rust crates, the document, the `.ttufx` format (version stays 1), the history, the camera rules or the unFIX model.

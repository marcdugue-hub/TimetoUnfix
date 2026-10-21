# Proposal

## Why

The `electron-spike` change (decision 0017) proved that Electron is sound for this editor and left a seed under `electron/` and `e2e-desktop/`: a window on `app://`, the Edit and undo menu, isolation, the test hook. It ships no product behavior: Save still downloads, Open still shows a browser file input, a new window is a browser tab, and the web build cannot write a file in place (`docs/open-questions.md`). This change builds the shell for real, so that the desktop app opens and saves `.ttufx` files the way a desktop app does.

## What Changes

- A renderer adapter `src/host/electron.ts`, selected in `src/app/main.tsx` when the preload API exists, else `webHost()` (which stays live as the test and dev bench).
- **Save and Save As in place**: the shell shows native Open and Save dialogs, keeps for each window the file it came from or was saved to, and Save writes into it with no dialog; Save As always asks. The page never sees a path: it holds an opaque reference. `HostAdapter` evolves (`HostFile` carries an optional reference, `saveFile` takes a mode and answers with the name written or nothing on cancel). A new shortcut, Cmd+Shift+S (Ctrl+Shift+S), and a File menu entry for Save As. In the web host Save As is the same download as Save.
- `openInNewWindow` is a new `BrowserWindow` and the document is pulled by the new page over IPC (no `postMessage`, no timer, never `blocked`); the window title names the file.
- New alerts for a file that cannot be written or read, in French and English.
- `openExternal` through IPC, with an allow-list of schemes (`http`, `https`, `mailto`) checked again in main.
- The locale comes from the host, and the native menu is written in French or English from it.
- Preload narrowed to the adapter's functions (the spike's `onMenuCommand` channel and `platform` are removed: every menu command has a key, so the menu keeps pressing keys as decision 0017 chose).
- Isolation hardening: every IPC call checks its sender and its arguments.
- Layering tests extended (`src/layering.test.ts`): the renderer never imports from `electron/`, `electron/` never imports from `src/`.
- `npm run dev:desktop`, and the desktop smoke grows to cover the file behavior with stubbed native dialogs (Playwright `_electron`). The main suite stays on the web build.
- Out of scope: auto-update (recorded as an open question), packaging and signing (`desktop-packaging`), a recent-files list, dirty-state tracking and "unsaved changes" prompts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-shell`: the preload exposes the adapter's functions; save, save as and open from the menu and the keyboard use native dialogs; windows are real, handed their document by the shell, titled with the file name; links open outside through an allow-listed channel; the menu follows the host language; IPC calls are validated.
- `document-file`: Save and Open distinguish the web host (download, new tab) from the desktop host (in place, new window); a new Save As requirement; failed writes and reads are reported.
- `icon-toolbar`: the Save and Open buttons keep their behavior on each host; the Open scenario no longer says "replaces the current one" (it opens a new window, since `selection-clipboard`).

## Impact

- Code: new `electron/` modules (IPC, files, windows, labels), `electron/preload.ts`, `electron/menu.ts`, `src/host/electron.ts`, `src/host/index.ts`, `src/host/web.ts`, `src/app/main.tsx`, `src/app/BoardPage.tsx`, `src/app/board/gateway.ts` (save modes, Save As key, two alerts), `src/i18n/` (two keys), `src/layering.test.ts`, `e2e-desktop/` (new specs and a dialog stub helper that replaces the spike's page-level spies), `package.json` script, `AGENTS.md`.
- No Rust, no core and no file-format change.
- Docs: a new decision 0018 (host contract and the file-in-place model), `docs/open-questions.md` (auto-update, per-window language of the menu), decision index.
- CI: the existing `desktop` job runs the larger smoke; dialogs are stubbed, so the runner needs no portal.

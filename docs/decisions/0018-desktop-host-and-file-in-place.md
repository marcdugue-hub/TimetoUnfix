# 0018 - The desktop host: Save in place with an opaque reference, real windows, checked IPC

**Status**: Accepted pending the owner's checks on a Mac listed under "To check by the owner on a Mac" (change `electron-shell`, 2026-10-22). Builds on 0017 (Electron, `app://`, key injection for the menu) and 0016 (Open in a new window).

## Context

0017 left a seed: a window on `app://`, the Edit and undo menu, isolation. Save still downloaded a file, Open showed a browser file input, and a new window was a browser tab. This change makes the desktop app a desktop app, behind the same `HostAdapter` as the web build, which stays the test and dev bench (`webHost()`, `npm run dev`, the main Playwright suite on Chromium).

## Decisions

- **The shell keeps the file of each window; the page holds an opaque reference.** `HostFile` is `{ name, bytes, ref? }`. The desktop `openFile()` answers a name, bytes and a token (32 hex characters, single use, the 16 newest kept, no timer); `openInNewWindow(file)` hands the token back and the shell resolves it to the path. `saveFile(file, mode)` takes `'save'` (in place when the window has a file, else the save dialog) or `'saveAs'` (always the dialog) and answers `{ name }` or `null` on cancel; a failure rejects and the page shows an alert (`error.saveFailed`, `error.readFailed`). The page never learns a path (`The page is isolated from the system > The page never receives a path` reads every value the bridge gives). The web host ignores the mode and the token and downloads.
- **Save As is a keyboard and menu command** (Cmd or Ctrl and Shift and S, File menu), no toolbar button. The gateway's key handler takes the Shift variant of `s`.
- **Atomic write.** The bytes go to a temporary file beside the target (`wx`, mode of the target kept) and are renamed over it; the temporary file is removed on any failure (`electron/files.ts`, tested with an injected failing step and on the real file system). A `.ttufx` extension is added to a chosen name that lacks it, in any case.
- **Windows are pulled, not pushed.** `openInNewWindow` creates the `BrowserWindow` at once and records the document for it; the new page calls `initialFile()` and receives it once. No `postMessage`, no timer, never `blocked`. A window is placed a step (28 px) from the focused one, back at the corner of the work area when it would leave it. The title is `<file name> - unFIX board` (`page-title-updated` is prevented); on macOS the proxy icon follows the file.
- **Every IPC handler checks its sender and its arguments** (`electron/ipc.ts`): the main frame of `app://ttufx/` only; a name of 1 to 255 characters with no separator or NUL; bytes of at most 256 MiB; a mode of two values; a token of the token format; an address of at most 2 048 characters. A failed check rejects with a generic error and does nothing. The preload's channel list is repeated from `ipc.ts` (a sandboxed preload cannot import it) and a unit test compares the two.
- **`openExternal` is checked twice**: the page by the core's rule, the shell again (`http:`, `https:`, `mailto:`, a host for web addresses, the address as the URL parser normalizes it is the address opened).
- **The preload is the adapter and nothing more**: `locale`, `openFile`, `saveFile`, `openInNewWindow`, `initialFile`, `openExternal`. The spike's `onMenuCommand` and `platform` are gone: every menu command has a key (undo, redo, duplicate, save, save as, open press it, 0017 M1); Cut, Copy and Paste are native roles. The channel comes back with the first command that has no key.
- **Locale from the host**: main passes `--ttufx-locale=<tag>` to each window (validated), the preload answers `locale()` synchronously. The menu is written in French (`fr`, `fr-*`) or English from the same locale with the page's rule, two tables in `electron/labels.ts` (duplicated on purpose: the shell never imports `src/`). A language chosen later in a window changes that window only.
- **Layering**: `src/layering.test.ts` checks that no file of `src/` imports `electron/` or the `electron` package, and no file of `electron/` imports `src/`.
- **Dev**: `npm run dev:desktop` builds the page and the shell, then starts Electron on `app://`. Electron never loads the Vite dev server (strict CSP and navigation guards stay); the fast loop is `npm run dev` on the web bench. A View menu with the developer tools exists in an unpackaged app only.
- **Policy choices** (recorded as the orchestrator's choices under the owner's delegation): the last window closed quits on every system (macOS lifecycle decided with packaging: kept, see 0019); no focus of a window that already has the same file (last save wins, two windows on one file overwrite each other silently); no dirty tracking and no "unsaved changes" prompt; no recent files.

## Measures and findings (this Mac, darwin, Electron 45.0.0)

- `--lang=<tag>` moves `app.getLocale()`: the desktop tests start with `--lang=en-US` by default (this Mac is French and gave a French page without it), `fr`, `fr-CA` and `de` in the locale tests. No fallback was needed.
- The size limit is exercised through the bridge itself: a `Uint8Array` of 256 MiB plus one byte is rejected, with no dialog and no file.
- The native dialogs are stubbed by assigning `showOpenDialog` and `showSaveDialog` (`e2e-desktop/helpers/dialogs.ts`, which records each call's options and whether it was attached to a window). `shell.openExternal` is stubbed the same way (`helpers/external.ts`).
- Rename over a folder of the same name fails (`EISDIR` on macOS) and leaves no temporary file: that is the "failed Save keeps the file of the window" scenario.
- The undo and redo e2e suite of the web build and the desktop undo specs pass unchanged: Save, Save As and Open leave no history step (`Undo and redo work from the menu and the keyboard > Save, Save As and Open from the File menu`).
- CI: the `desktop` job on the Linux runner with the larger smoke: see "Result of the pull request" below.

## Carried risks

- Two windows on one file overwrite each other (last save wins); a file changed by another program between Open and Save is overwritten.
- Reloading the page of a window that has a file (only possible from the developer tools) gives it a blank document while the shell keeps the file: a Save would write the blank document. No menu item reloads in a packaged app.
- The atomic rename over a file another process holds open fails on Windows (reported as `saveFailed`); not measured, no Windows machine.
- The symlink at a save path is replaced by the new file, not followed.
- The native dialogs and their focus behavior, the proxy icon and the French application menu role labels are not exercised on CI (dialogs stubbed); the owner checks them.
- The three duplicated lists (preload channels, API shape in `src/host/electron.ts`, menu labels) are pinned by a unit test or the smoke's exact-key check, not by the compiler.

## To check by the owner on a Mac

Run `npm run dev:desktop` and check:

1. Cmd+O shows the real open panel as a sheet of the window, filtered to `.ttufx`; choosing a file opens a second window, titled `<name>.ttufx - unFIX board`, offset from the first; the title bar shows the file's proxy icon.
2. Cmd+S in a window with no file shows the real save panel (suggested name `untitled.ttufx`); then Cmd+S again writes into the same file with no panel.
3. Cmd+Shift+S always shows the panel, suggesting the current file name, and the window follows the new file (title, proxy icon); the old file is left as it was.
4. Type a name with no extension in the panel: the file is written with `.ttufx`.
5. A French macOS menu: File and Edit entries in French, including the application menu (About, Hide, Quit) and the Window menu.
6. A link in a text opened with Cmd+click goes to the default browser, and a `mailto:` link to the mail client; no second window of the app.
7. Two windows on the same file, a file in a folder without write permission (the alert says the file could not be saved, the old file is intact), a file replaced by another program while open.
8. Cut, Copy and Paste from the Edit menu and the real keys still work (0017 list), and Cmd+Z after a Save undoes the last gesture.
9. Quit with Cmd+Q, close with Cmd+W: closing the last window quits (known, decided with packaging: kept, 0019).

The owner's answer is recorded here before the change is archived: *(to fill in)*.

## Result of the pull request

All checks green on the first run (PR #21): the `desktop` job (ubuntu-latest, `xvfb-run`, dialogs stubbed, no sandbox workaround) ran the larger smoke of 50 tests in 1 min 37 s; the Chromium shards took 8 min 13 s and 5 min 34 s, the fluidity job 2 min 25 s, lint/typecheck/build/unit tests 1 min 26 s.

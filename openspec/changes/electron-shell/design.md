# Design

## Context

Decision 0017 and the spike's seed give: `electron/` (main, preload, menu, CSP, path guard, key table, hook switch) built with `tsc` alone, the `app://ttufx/` protocol under a strict CSP, a menu whose commands press the keys the keyboard would (M1: accelerator shown, not registered), a frozen `window.ttufx`, and `e2e-desktop/` driven by Playwright `_electron` (config `playwright.desktop.config.ts`, CI job `desktop`). `HostAdapter` (`src/host/index.ts`) is `openFile`, `saveFile`, `locale`, `openExternal`, `openInNewWindow`, `initialFile`; the web host implements it with a file input, a download and a hand-over by `postMessage`. `BoardGateway` keeps `fileName` and calls the host; `BoardPage` constructs `webHost()` itself. See `proposal.md` for what ships.

Shell-dependent parts, all behind the `HostAdapter`: choosing a file to open, saving (and saving in place), opening a document in a new window and receiving it, the locale, opening an address outside. Not behind it, because they are the same in every shell: pointer and keyboard input, the clock, text measurement. The application menu is the shell's own and never reaches the page except by pressing keys (0017).

## Goals / Non-Goals

**Goals:** a desktop app that opens and saves `.ttufx` files natively, in place; no page change for anything but the adapter and two alerts; the page cannot learn or choose a path; every IPC call is checked.

**Non-Goals:** auto-update, packaging, signing (`desktop-packaging`); recent files; dirty tracking or "unsaved changes" prompts (the spec says Open asks no confirmation, and closing a window is not intercepted); drag and drop of a file on the window; file association (`.ttufx` double click) which needs packaging; a Save As button in the toolbar; Windows-specific measures (carried risk of 0017).

## Decisions

### D1. The shell keeps the file of each window; the page holds an opaque reference

The main process keeps a small record per window (`webContents`): its file path, and the document it was opened for until the page has pulled it. The page never receives a path:

- `HostFile` becomes `{ name, bytes, ref?: string }`. `ref` is an opaque token issued by the host that read the file; only that host understands it. The web host never sets it.
- `openFile()` (desktop): native open dialog, read the file, store `token -> path` (single use, the 16 newest kept, no timer), answer `{ name: basename, bytes, ref: token }`.
- `openInNewWindow(file)`: main resolves `file.ref` (an unknown or used token means the window opens on the bytes with no file), creates the window, records `{ path, document }` for it.
- `saveFile(file, mode)` where `mode` is `'save' | 'saveAs'` and `file` is `{ name, bytes }`: with `'save'` and a path in the record, main writes in place; otherwise it shows the save dialog, suggesting `file.name` (or the current file's name for `saveAs`), writes, stores the path in the record. It answers `{ name }` (the base name actually written) or `null` for a cancel. A failure rejects, and the gateway shows an alert.
- The gateway sets `fileName` from the answer, so the next suggestion and the window title follow the file.

Alternatives: (a) the page holds the path and sends it back on Save: simpler, but a compromised page could make main write any path, and the spec ("the page never receives a path") would be untestable. (b) Main tracks `lastOpened` per sender and matches by bytes: fragile. (c) A "handle" object as in the File System Access API: not transferable through the context bridge. Rejected. The web host answers `saveFile` with `{ name: file.name }` and ignores the mode.

### D2. The preload is the adapter, nothing more

`window.ttufx` (frozen) has `locale()` (synchronous, see D6), `openFile()`, `saveFile(file, mode)`, `openInNewWindow(file)`, `initialFile()`, `openExternal(url)`. The spike's `platform` and `onMenuCommand` are removed: the page does not need the platform (the gateway already reads the accelerator from the keyboard event) and no menu command lacks a key (undo, redo, duplicate, save, save as, open press keys; Cut, Copy and Paste are native roles). Decision 0017 kept the channel for commands without a key; there is none yet, so it goes, and comes back with the first such command. `src/host/electron.ts` is a thin wrapper around `window.ttufx` that adapts it to `HostAdapter`, caches `initialFile()` as the web host does (React runs the effect twice in development), and holds the type of the API; `main.tsx` picks `electronHost()` when `window.ttufx` exists, else `webHost()`, and passes the host to `BoardPage` (which no longer builds it).

The preload runs sandboxed and cannot import the shell's other files: channel names are repeated in it (as in the seed), and a Vitest test reads both files and checks that the two lists are equal. The API's shape is repeated in `src/host/electron.ts` for the same reason (layering, D8); the desktop smoke ("exactly the documented functions") pins it.

### D3. Every IPC handler checks its sender and its arguments

`ipcMain.handle` handlers go through one wrapper: the sender frame is the main frame and its URL starts with `app://ttufx/` (`isOwnPage`, pure, Vitest); arguments are validated by pure functions (`name`: string of 1 to 255 characters with no separator or NUL; `bytes`: `Uint8Array` of at most `MAX_FILE_BYTES`, 256 MiB, a value to confirm at apply; `mode`: one of two strings; `ref`: a string of the token format; `url`: string of at most 2 048 characters). A call that fails a check rejects with a generic error and does nothing. Handlers never trust `file.name` as a path: it is only a suggestion shown in a dialog.

### D4. Files: dialogs, extension, atomic write

Native dialogs are attached to the window that asked (`BrowserWindow.fromWebContents`), with a `.ttufx` filter and `openFile` only. A chosen save path without the extension `.ttufx` (any case) gets it (`withExtension`, pure). A write goes to a temporary file in the same folder and is renamed over the target, and the temporary file is removed on failure (`writeAtomic`, tested in Vitest with an injected failing step), so a failed save leaves the previous file intact. A read larger than `MAX_FILE_BYTES` fails like an unreadable file. Both failures reject, and the gateway sets one of two new alerts, `saveFailed` and `readFailed`, with texts in `src/i18n/` (French and English; the dictionary parity test covers them). Tests stub the dialogs with `electronApp.evaluate`, assigning `dialog.showOpenDialog` and `showSaveDialog` (verified by the spike, 0017 (e)); `e2e-desktop/helpers/dialogs.ts` queues answers and records each call's options.

Alternative for the write: `fs.writeFile` straight onto the target, simpler and smaller, but a failure in the middle truncates the user's file. Rejected: this is the user's work.

### D5. Windows: pull, not push

`openInNewWindow` creates the `BrowserWindow` at once (no popup rule, never `blocked`), records the document for it and answers `'opened'`. The new page calls `initialFile()`, which invokes main and receives the record's document once. There is no message to a window that may not be listening yet, so no timer and no race. A window position is cascaded from the focused window (`cascade(bounds, workArea)`, pure, Vitest) so that windows do not stack exactly. The title is set by main to `<file name> - unFIX board` after an open or a save, and `page-title-updated` is prevented so that the page's own title does not overwrite it. Quit on last window closed stays as in the seed for all platforms (see Open Questions).

### D6. Locale from the host, menu in French or English

Main passes `app.getLocale()` to each window as `webPreferences.additionalArguments: ['--ttufx-locale=<tag>']`; the preload reads it from `process.argv` and `locale()` returns it synchronously (no synchronous IPC). The tag is validated against a BCP 47 pattern, else `'en'`. The page keeps its own rule (`detectLanguage`): French for `fr` and `fr-*`, English otherwise. The menu labels are two small tables in `electron/labels.ts` with the same rule (`fr` or `fr-*`), a Vitest test checking both tables have the same keys and the rule's cases. The tables are duplicated on purpose: `electron/` never imports `src/` (D8), and menu strings are not page strings. Tests start the app with `--lang=fr` or `--lang=de` (Chromium's switch; verified at apply: if it does not move `app.getLocale()`, the launch switch becomes an environment variable honored only when unpackaged, like the hook). A language chosen later with the language control changes that window only; the menu follows the host.

### D7. `openExternal` through IPC, checked in main

The page already checks the address with the core's rule before calling the host (`link_address`); main checks again, because the page is not trusted: `new URL(url).protocol` must be `http:`, `https:` or `mailto:`, else nothing. Then `shell.openExternal(url)`; a rejection is swallowed (no alert: the system's own handler answers the user). The adapter's `openExternal` returns `void`, as before. Tests stub `shell.openExternal` through `electronApp.evaluate`.

### D8. Layering and dev command

`src/layering.test.ts` gains two rules, tested first with a failing sample: no file under `src/` imports from `electron/` or from the `electron` package; no file under `electron/` imports from `src/`. The existing rule keeps `src/host/` to types of the core. `electron/` keeps its own `tsconfig` and `tsc`-only build (owner's decision). `npm run dev:desktop` builds the page and the shell and starts Electron on `app://` with `TTUFX_E2E` unset (`npm run build && npm run build:electron && electron .`); the fast loop stays `npm run dev` on the web bench. Loading the Vite dev server in Electron would add HMR but needs a second origin, a looser CSP (`unsafe-eval`, websocket) and a looser navigation guard in dev only; it is not worth weakening the guards that decision 0017 measured.

### D9. What stays as the spike left it

`app://` with the strict CSP, the navigation, window-open and permission denials, the hook switch (`hookAllowed`), M1 key injection for undo, redo, duplicate, save and open, to which Save As is added with its key (Cmd+Shift+S, Ctrl+Shift+S: `keyFor('saveAs')`, the gateway's keydown handler takes the Shift variant). Cut, Copy and Paste stay native roles.

### D10. Save As in the page

The gateway's keydown handler already takes Save and Open with the accelerator and no Shift or Alt; it gains the Shift variant for `s` only, which calls `save('saveAs')` (same `endEdit`, same bytes, same non-effect on the session). In the web build the host ignores the mode, so Save As is the download Save gives. No toolbar button: the toolbar stays icon-only with four commands, and Save As is a keyboard and menu command, as in most desktop editors.

## Risks / Trade-offs

- [Two windows on the same file overwrite each other silently, last save wins] -> accepted in this change: Open always opens a new window (validated requirement) and there is no dirty tracking; noted for a later change (focus the window that already has the file).
- [A file written by another program between Open and Save is overwritten] -> same as above, standard for editors without conflict detection.
- [The three duplicated lists (preload channels, API shape, menu labels) can drift] -> a Vitest test per list or the desktop smoke's exact-key check.
- [Atomic write on Windows: rename over a file that another process holds open fails] -> reported as `saveFailed`; unmeasured (no Windows machine), checked by the owner and by `desktop-packaging`.
- [A rename replaces the file's permissions and hard links] -> temporary file created with the target's mode when it exists; an editor of one user's documents does not need more.
- [`--lang` may not move `app.getLocale()`] -> fallback in D6.
- [Dialogs are stubbed, so the native sheet and its focus behavior are not exercised on CI] -> checks by the owner on a Mac (task 9.3), as for the keyboard in 0017.
- [IPC copies up to 256 MiB of bytes twice] -> the limit; real documents are small until assets arrive (a later change may stream).

## Open Questions

- Auto-update: out of scope here and for `desktop-packaging`; recorded in `docs/open-questions.md` (needs signing first, owner's choice of unsigned builds).
- Language of the menu: it follows the host, not the language control of the focused window. Following the page would need the preload to tell main the language and a menu rebuilt on window focus. Recommendation: not now; revisit if users change the page language often.
- Application lifecycle on macOS: the seed quits when the last window closes, on every system. The macOS convention keeps the app alive with no window, with a "New" command and a dock click that opens a blank window. Recommendation: keep the seed's behavior in this change, decide with packaging.
- Open the same file twice: focus the existing window instead of opening a second? Recommendation: no, see Risks.
- Dev tools: a View menu with "Toggle developer tools" only when the app is unpackaged, for `dev:desktop`. Recommendation: yes, a role entry, absent from any packaged build (tested by the pure `isPackaged` switch).

## Notes from apply

- `MAX_FILE_BYTES` (256 MiB) confirmed: a file of 256 MiB plus one byte is rejected through the bridge in the desktop smoke.
- `--lang` does move `app.getLocale()` (measured), so the fallback of D6 was not needed. The desktop tests start with `--lang=en-US` by default, because the owner's machine is French.
- Dialogs get no `title`: the system's own, localized, titles are better than two more strings. The save dialog suggests `<folder of the current file>/<name>` when the window has a file (Save As beside the file) and the bare name otherwise. This detail was not in the design; it does not change a scenario.
- The menu's application and Window entries have explicit labels in the two tables (About, Hide, Hide Others, Show All, Quit, Close Window, Minimize, Zoom), so that the whole menu follows the host locale and not the operating system's language.
- On macOS `setRepresentedFilename` gives the proxy icon of the file; it is in the owner's Mac checks (decision 0018), not tested.
- Added tests beyond the spec scenarios: a new window is not placed exactly over the focused one, a window holds the bytes it was opened with, a failed Open alert goes away with the next Open, a regional French locale gives French.

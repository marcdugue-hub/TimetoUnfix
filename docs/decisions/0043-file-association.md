# 0043 — Behave like a desktop application with its files

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values, and the owner's check of the
  Windows association on a Windows machine
- **Change**: `file-association` (issue #80, eighteenth change of the UI batch 2026-10-26)
- **Builds on** 0012 (the `.ttufx` file), 0017 (the Electron shell), 0018 (the opaque file
  reference, the per-window record), 0019 (packaging, amended here), 0041 (`menuLanguage`), 0042
  (the window's file, the path index, the close and quit questions)
- **Amends** 0019 (the macOS life cycle; the document type added to the packages)

## Context

Decision 0042 gave the shell a path-to-window index, one file in at most one window, and the
questions of a close and a quit. It deliberately left two things out: the Open command never reused
the blank window, and nothing declared `.ttufx` to the operating system, so a double click on a
document did nothing and a second launch of the application told the running copy nothing. The File
menu also remembered nothing, and on macOS the application still quit with its last window, which is
not how an application holding documents behaves there.

Decision 0019 chose that life cycle and wrote "revisit with file association". This is that
revision, on macOS only: Windows and Linux keep quitting with their last window.

The page still holds no path (decision 0018): the paths this change adds come from outside the
page (the system, the recent list), so the shell reads those files itself and opens the windows
itself. No function of the preload was added, and `src/` changed by one line (see decision 8 below).

## Decisions

1. **One "open this path" entry point, in the shell.** `openHandedPath(path)` in `electron/main.ts`
   normalizes the path, then, in order: focuses the window that already holds it (`bringToFront`,
   which restores a minimized window); reads the file, with the size limit of the open handler
   (`MAX_FILE_BYTES`); hands the document to the only window when that window is blank and untouched
   (decision 3); opens a window otherwise. A path it cannot read (missing, not a file, over the
   limit) opens no window, shows one native message and leaves the recent list. Its callers are the
   `open-file` event, the launch arguments of the first and of a second instance, and the click of a
   recent entry. The Open dialog keeps its page round trip: the page's `check_file` is what makes "A
   refused file opens no window" true for the dialog, and the shell cannot run that check.
2. **The extension is read from a launch argument, without Electron.** `fileFromArgs(argv,
   resolvedMain)` in `electron/arguments.ts` takes the first argument that is not a switch, ends with
   `.ttufx` in any case, and is neither the main script nor the executable; it strips the quotes a
   Windows shell may keep and returns an absolute path. Pure, so the rule has a unit test.
3. **The only blank untouched window takes the document, by being reloaded.** `Windows.isBlank(
   contents)` is true when the shell opened the window (`opened`), it holds no path and no file name,
   and its page does not report a modification — a window that has not reported yet counts as
   unmodified, as it does for the close question (0042). The shell then calls `windows.prepare`,
   `nameWindow` and `contents.reload()`: the same window, the same bounds, the same id, and a fresh
   page that pulls the document through `initialFile` as any window opened for a file does. No new
   IPC, no event bus, and the reused window starts with an empty history, as an opened file does.
   Rejected: closing the blank window and opening another one at the same bounds (two window events
   and a flicker for one gesture), and a shell-to-page event (the preload exposes the host adapter,
   and a document opened in place needs the page's history and state anyway).
4. **One instance, and the files of the second launch.** `app.requestSingleInstanceLock()` runs
   before anything else; a second launch calls `app.quit()` at once, with no window and no menu. The
   running instance reads the second launch's arguments in `second-instance` and opens the file by
   decision 1.
5. **The paths handed before the application is ready wait in a queue.** The `open-file` event is
   registered before `whenReady` and collects its paths in `PendingOpens` (`electron/arguments.ts`),
   which keeps each path once (a double click can arrive as the event and as the command line) and
   drains once, in the order it arrived, after the first window is opened. A launch with no file
   opens one window, exactly as before.
6. **The recent list is a file of the shell, in the user data folder.** `electron/recent.ts` holds
   the list without Electron: `readRecent` and `writeRecent` over an injected `fs`, `pushRecent`
   (normalize with `resolve`, drop the duplicate, unshift, keep ten) and `withoutRecent`. The file is
   `join(app.getPath('userData'), 'recent-files.json')`, in the shape `{ "version": 1, "files": […] }`.
   A missing, unreadable or malformed file reads as an empty list, and the application never refuses
   to start because of it; a failed write costs one entry. Every path the shell opens or writes goes
   in: `openInNewWindow` (the page accepted the file), `openHandedPath`, and the save handler after a
   successful write. A canceled dialog, a failed write and a refused file add nothing. The list is
   never written into a document or into a `.ttufx`; the page still holds no path.
7. **The File menu grows one submenu, built from that list as data.** `menuTemplate` gains, after
   Open and before Save, an entry `id: 'recent'` whose submenu is one item per file (`recent-0`…,
   label = the base name with `&` doubled, so Windows reads no accelerator), then a separator and
   `id: 'clearRecent'`, disabled while the list is empty and the only entry when there is none.
   `refreshMenu(win, { rebuild: true })` bypasses the "same language, no rebuild" shortcut, so a file
   just opened or saved appears at once; a focus change still rebuilds only when the language differs.
   Two files with the same base name look the same in the submenu — accepted, the shell holds the
   paths.
8. **A refused file says why in its window, from one line of the page.** The design expected the
   page's existing alert to show the refusal of a file the shell hands it. It did not: a window opened
   for an invalid file has drawn nothing yet, so the gateway had no delta to publish and the alert
   never reached the page (`publish()` returns early without one). `BoardGateway.accept` now emits
   `board.full_delta()` on a refusal, which is the untouched session's first delta — the same delta
   every other page gets at its first input or open. This is the only change in `src/`, it adds no
   state and no path, and it makes "A file handed to the application opens in a window: the window of
   an invalid file says why" true. Alternative rejected: showing the refusal as a native message —
   the file is a document, and the page already owns that sentence (`error.invalidFile`, both
   languages).
9. **The document type is declared once, in `electron-builder.yml`.** A top-level
   `fileAssociations` entry (`ext: ttufx`, name and description "unFIX board document",
   `role: Editor`, `mimeType: application/x-ttufx`) covers the three systems: electron-builder writes
   the document types into the bundle's `Info.plist` on macOS, the `APP_ASSOCIATE` entries of the
   NSIS installer on Windows, and a shared-mime-info file (glob `*.ttufx`) plus `MimeType=` in the
   desktop entry on Linux. No icon is named, so the association uses the icon of the application and
   nothing can point at a missing file. No second mechanism (`extendInfo`, `mac.fileAssociations`, a
   `mime.types` package) is added, and a Vitest test reads the file as text to pin the declaration.
10. **Windows keeps the per-user install.** The `APP_ASSOCIATE` macro of electron-builder writes under
    `SHELL_CONTEXT`, which is `HKCU\Software\Classes` for a per-user install and the machine's classes
    only for a per-machine one. `nsis.perMachine` stays `false`, the one-click installer asks for no
    administrator, and the install model of 0019 does not change. The whole-machine reading of the
    spec sentence is therefore **not** what this change implements: the type is registered for the
    user who installed the application, which is the install model the brief and decision 0019
    choose. The owner confirms on a Windows machine that a double click opens a `.ttufx` after a
    per-user install.
11. **The macOS life cycle.** `window-all-closed` quits everywhere except macOS; `app.on('activate')`
    (a click on the Dock icon) opens a blank window when there is none; the menu's New opens a window
    when there is none (`pressKeyInFocusedWindow` gains that fallback for New only), and the other
    page commands do nothing, as they do today. With no window the recent entries open their file by
    decision 1, quitting asks nothing (no modified document) and quits at once, and the menu is
    rebuilt in the language of the host when the last window closes. Windows and Linux are unchanged.
12. **The words of the shell, in both tables.** `electron/labels.ts` gains `openRecent`,
    `clearRecent`, `fileMissing` and `fileUnreadable` beside `acknowledge`, in both languages. The
    language of the submenu and of a message is `menuLanguage` for the window the entry was chosen
    from (the focused one), with the host locale as the fallback. `src/i18n/` gains nothing: no word
    of the recent menu or of these messages reaches the page or the document.
13. **No document field, no format bump, no parity fixture.** The recent list belongs to the shell,
    nothing of the document changed, the format version stays 1, and no record was regenerated.

## Tests

- Unit (`npm run test:unit`): `electron/recent.test.ts` (read, write, push, dedupe, ten, without),
  `electron/arguments.test.ts` (`fileFromArgs`, `PendingOpens`), `electron/registry.test.ts`
  (`isBlank`), `electron/labels.test.ts` (the four words), `electron/menu-template.test.ts` (the
  submenu, its ids, the disabled clear entry, the doubled `&`, the two clicks) and
  `electron/associations.test.ts` (the declaration of the type, `perMachine: false`).
- Desktop (`e2e-desktop/`, `_electron`): `file-association.spec.ts` (a launch argument, an
  `open-file` event, a file handed before the start, a second launch, the reuse of the blank window,
  the windows that are not replaced, the file already open, the path that cannot be read, the invalid
  file), `recent-files.spec.ts` (the submenu after an Open and after a Save, choosing an entry, the
  file already open, the missing file, Clear menu, the list in the user data folder, the ten, the
  canceled and failed saves, the refused file, the restart), `macos-lifecycle.spec.ts` (the last
  window closed, the Dock click, New with no window, a recent file with no window, Windows and Linux
  quitting, the menu in the host language with no window) and four scenarios in `locale.spec.ts` (the
  recent words of the focused window, a missing file and an unreadable file in the window's language,
  two windows in turn).
- Packaged (`e2e-packaged/`): the Info.plist of the bundle declares `ttufx`, its name and the editor
  role.

## Tests this change edits, with the same intention

- The packaged smoke was **already failing on `main`**: `editorReady` and `placeShape` waited for
  `palette-base`, a test id the palette reorganisation (decision 0032) renamed
  `palette-baseStronglyAligned`. Both now use the current id; the intention — the package starts, its
  core answers, a tile places a shape — is unchanged.
- `e2e-packaged/helpers/app.ts` now gives each packaged launch a user data folder of its own
  (`--user-data-dir`, removed when the application closes) and answers the close question "Don't
  Save" by default, as the unpackaged `launch` already does. Without it, a packaged test that places
  a shape leaves a real native "save your changes" dialog open at close and the test hangs; and the
  packaged smoke wrote its recent files into the user's real application folder.
- `e2e-desktop/locale.spec.ts`: its local `focusWindow` helper moved to `e2e-desktop/helpers/menu.ts`
  so that `macos-lifecycle.spec.ts` uses the same one. No assertion changed.

## Rejected alternatives

- **Routing the Open dialog through the same entry point** by answering the page with a token and
  letting it ask for a window by path: the page has no path by decision 0018, and a new answer shape
  for one caller.
- **Keeping the recent list in the page** (`localStorage`): it would give the page a path, against
  decision 0018, and the menu is the shell's.
- **Closing the blank window instead of reloading it**: two window events for one gesture, and a
  flicker.
- **Declaring the type a second time** (`extendInfo`, a per-platform `fileAssociations`): one source
  of the declaration is worth more than a field macOS would only partly carry.
- **Windows jump list and macOS Dock recent menu**: out of scope, and both would be a second source
  of the same list.
- **Reopening the windows of the last session**: a different feature, and it needs a document field.

## Consequences

- **A path handed by the system is not validated by the shell**: the shell has no codec (decision
  0012). An invalid file opens a window that says why (decision 8); a file over the limit shows a
  native message instead.
- **Reusing the only window replaces the starting board** of a fresh start. That is the brief's rule,
  and nothing is lost: the rule requires the page to report no modification.
- **A moved or renamed file leaves a stale entry**: choosing it reports it and removes it.
- **The Windows association is not run here**: a per-user install writes the type under the current
  user's classes; the owner checks one double click on a Windows machine.
- **Linux on a copied AppImage**: the deb registers the mime type; an AppImage carries it in its
  desktop entry but not in the mime database, so "Open with… unFIX board" may be needed once. The
  README says so.
- **A real Dock click and a real double click are not automated**: the `open-file` and `activate`
  events are emitted in the main process, which runs the same handlers.
- **The recent list holds paths of the user's disk** in the user data folder: a local convenience
  list, never in a document, and **Clear menu** empties it.

## Amendment of decision 0019

- **macOS life cycle** (was: "unchanged, the last window closed quits the app on every system"):
  replaced by decision 11 above. On macOS the application stays alive without windows, a Dock click
  opens a blank window, New and the recent files work with no window, and the menu falls back to the
  language of the host. The reason 0019 kept the old behaviour — a menu whose Open, Save and Undo
  would look enabled and do nothing — is answered by the menu of this change: New and the recent
  files work, and a command that needs a page still does nothing, as before.
- **Document type**: the packages now declare `.ttufx` (decision 9), and the packaged smoke checks
  the declaration on macOS. The per-user NSIS install of 0019 is what registers the type for its
  user.

# Design

## Context

See `proposal.md` for the motivation. The shell of decision 0017 owns the windows, the menu and the
native dialogs, and decision 0018 keeps every path out of the page: a window's file is a
`BrowserWindow` record in `electron/registry.ts` (`Windows`), the page holds an opaque reference and
never learns a path. The Open command is a round trip: the page asks for a file
(`ttufx:open-file`), the shell shows the dialog, reads the bytes and answers a name, bytes and a
token; the page checks the file with the core (`check_file`) and asks for a window
(`ttufx:open-in-new-window`), which returns the token to the path. Decision 0042 added the path index
of the open windows (`Windows.windowForPath`), the one-window-per-file rule, the modified state and
the "quit when the last window closes" of decision 0019 — the last one specifically to be revisited
here.

The paths this change adds come from outside the page, so they cannot follow that round trip: the
system hands a path, not bytes. The shell has to read the file itself and open the window itself. The
page still validates the bytes of any document it opens (`openInitial` → `board.open`), and already
shows the refusal of `document-file` in the alert of its window, so a file the shell cannot check is
still checked — one window later.

No part of this change goes through the `HostAdapter`, and `src/` is untouched: the recent list, the
association and the life cycle are the shell's, the page holds no path, and the preload still exposes
exactly the host adapter's functions. The only page-side behavior involved already exists: its alert
for a refused file, its initial-file pull, and its modified report.

## Goals / Non-Goals

**Goals:**

- One shell entry point that opens a path it did not receive from the page, shared by the OS handoff
  and the recent menu, with the rules of Open.
- A single instance of the application, so that a double click reaches the running copy.
- The recent files in the shell's user data folder, and the menu that shows them.
- The macOS life cycle without windows, and the three declared document types.
- A test story that runs on Linux CI and on a Mac, with no real OS dialog and no real Dock click.

**Non-Goals:**

- No new page API, no new preload function, no event channel from the shell to the page.
- No change in `crates/` or in the `.ttufx` format; no migration of any document.
- No "Open" or "Save" with no window on macOS: only New, the recent files and a file handed by the
  system work with no window (the brief asks for New; the others fall out of the same entry point).
- No Windows jump list, no macOS Dock recent menu, no "reopen the windows of the last session".
- No real native-dialog or real Dock-click automation: the shell's handlers are exercised from the
  main process (see the tests below), and the platform-specific specs keep the `TTUFX_OS_KEYS`
  style opt-in only where a real OS gesture is needed.

## Decisions

### D1. One "open this path" entry point, in the shell

`openHandedPath(path)` in `electron/main.ts`, next to `openWindow` (where decision 0042 put the quit
walk), does, in this order: normalize the path with `resolve`; look it up in
`Windows.windowForPath` and, on a hit, bring that window to the front (`bringToFront`, which restores
it first); else, when the application has exactly one window and `Windows.isBlank` says it is blank
and untouched, hand the document to that window (D3); else read the file (size limit of
`MAX_FILE_BYTES`, same as the open handler) and `openWindow({ name, bytes }, path)`. A failure to
read (`stat`/`readFile` throws, or the file is too large) shows one native message and opens nothing;
a path that came from the recent list is also removed from it. It records the path in the recent list
(D4) and rebuilds the menu.

Its callers: the `open-file` event, the launch arguments of the first and of a second instance, and
the `click` of a recent entry. The Open dialog keeps its page round trip unchanged: the page's
`check_file` is what makes "A refused file opens no window" true for the dialog, and the shell cannot
run that check. `openInNewWindow` records the path it opens in the recent list, so only a file the
page accepted is recorded.

Alternative rejected: route the dialog path through `openHandedPath` too, by answering the page's
`openFile` with a token and letting the page ask for a window by path — the page has no path by
decision 0018, and telling it that the shell already opened the window would need a new answer shape
for one caller.

### D2. The document type is declared once, in `electron-builder.yml`

A top-level `fileAssociations` entry (`ext: ttufx`, `name` and `description` "unFIX board document",
`role: Editor`, `mimeType: application/x-ttufx`) covers the three systems: electron-builder writes
`CFBundleDocumentTypes` (extension, name, editor role, icon) into `Info.plist` on macOS, the
`APP_ASSOCIATE` registry entries into the NSIS installer on Windows, and a shared-mime-info file (with
the glob `*.ttufx`) into the deb plus `MimeType=` into the desktop entry on Linux. The mime type is
the only field that macOS does not carry into the bundle. The icon is the application icon
(electron-builder's default for a file association), so nothing points at a file that could go
missing. No second mechanism (`extendInfo`, `mac.fileAssociations`, a `mime.types` package) is added,
so the declaration has one source.

**Windows keeps the per-user install.** The `APP_ASSOCIATE` macro of electron-builder
(`node_modules/app-builder-lib/templates/nsis/include/FileAssociation.nsh`) writes the entries under
`SHELL_CONTEXT`, which follows the install mode: `HKCU\Software\Classes` for a per-user install, and
the machine's classes only for a per-machine one (the header of the file documents both layouts).
`nsis.perMachine` therefore stays `false`, the one-click installer asks for no administrator, and the
install model of decision 0019 does not change. The coordinator checked this in the installed
electron-builder; the packaged Windows installer is not run on this machine, so the owner confirms on
a Windows machine that a double click opens a `.ttufx` after a per-user install.

Known limit on Linux: the deb registers the mime type and its glob; an AppImage carries the type in
its desktop entry but no mime database entry, so a copied AppImage may still need "Open with…" once.
The README says so, with the unsigned-build note of decision 0019.

### D3. The only blank untouched window is reused by reloading it

A window is *blank and untouched* when the shell opened it for no document (`Windows.prepare` was
never called for it), it holds no path and no file name, and its page reports no modification
(`modifiedOf`). `Windows.isBlank(contents)` is that predicate, pure and tested. On the reuse, the
shell calls `windows.prepare(contents, file, path)`, `nameWindow(...)` and `contents.reload()`: the
same `BrowserWindow`, the same bounds, the same id, a fresh page that pulls the document through
`initialFile` as any window opened for a file does. No new IPC, no event bus, nothing added to the
preload.

Alternatives rejected: closing the blank window and opening a new one at the same bounds (two window
events for one user gesture, and a flicker); a shell→page event (`the preload exposes exactly the
host adapter's functions`, and a document opened in place needs the history and the page state
anyway).

A window whose page has not reported yet counts as unmodified, exactly as the close question treats
it (decision 0042, D7): the risk is to reuse a window the user typed into in the few milliseconds
before its first report, and the alternative — refusing to reuse a window that has not reported —
would make the rule untestable and would never fire in practice.

### D4. The recent list is a JSON file of the shell, in the user data folder

`electron/recent.ts` holds the list, without Electron: `read(path)` and `write(path, files)` over an
injected `fs`, `push(files, path)` (normalize with `resolve`, drop the duplicate, unshift, keep 10)
and `without(files, path)`. The file is `join(app.getPath('userData'), 'recent-files.json')`, in the
shape `{ "version": 1, "files": ["…"] }`. It is read once before the menu is installed and written
after every change, synchronously or with a fire-and-forget promise: a lost write costs one entry,
never an error to the user. A missing, unreadable or malformed file reads as an empty list, and the
app never refuses to start because of it.

Every path the shell opens or writes goes in: `openInNewWindow` (the page accepted the file),
`openHandedPath`, and the save handler after a successful write. A canceled or failed write, and a
refused file, add nothing.

Alternative rejected: keep the list in the page (`localStorage`) — it would give the page a path,
against decision 0018, and the menu is the shell's.

### D5. The menu grows one submenu, built from the list

`menuTemplate` gains, after Open and before the first separator, one item `id: 'recent'`, label
`labels.openRecent`, whose submenu is: one item per file (`id: 'recent-0'`… `'recent-9'`, label =
the base name of the file with `&` doubled so Windows does not read an accelerator, click =
`openHandedPath(path)`), then a separator and `id: 'clearRecent'`, label `labels.clearRecent`,
disabled when the list is empty, click = clear the list and rebuild. The recent list is passed into
`menuTemplate` as data, so the template stays pure and its shape is unit-tested.

`refreshMenu` keeps its "same language, no rebuild" shortcut for focus changes, but a change of the
recent list must rebuild even when the language did not change: `refreshMenu(win, { rebuild: true })`
(for the list changes) bypasses the shortcut. The submenu is therefore at once one of the ten newest
after an Open or a Save, and in the language of the focused window after a focus change.

Base names can repeat (two `plan.ttufx` in two folders); the entries then look the same, and the
shell opens the right one because it holds the paths. Accepted: the menu of a recent list shows
names, not folders. (An alternative — the folder as the second line of a label — is not supported by
a plain menu item on every platform.)

### D6. One instance, and the launch arguments

`app.requestSingleInstanceLock()` runs before anything else; a second launch calls `app.quit()` at
once (no window, no menu) and its arguments travel to the running instance through
`second-instance`. `fileFromArgs(argv, resolvedMain)` in `electron/arguments.ts` takes the first
argument that is not a switch, ends with `.ttufx` (case-insensitive), is not the main script and is
not the executable, and strips the quotes a Windows shell may keep. It is pure and unit-tested.

On macOS the `open-file` event is registered before `whenReady` and collects its paths in a queue
(`PendingOpens`, pure and unit-tested); the queue is drained at ready, after the first window is
opened, and a path already queued is not queued twice (the first launch of a double click also
carries the path in `argv` on some systems). The launch arguments are read at start too, on every
platform, because a command line `electron . plan.ttufx` is how the tests and the users on Windows
and Linux start the app with a file.

Order at start: lock → `open-file`/argv collected → ready → menu (recent list read) → the paths
collected (each by `openHandedPath`, which reuses the only blank window) → if no path was collected,
one blank window as before.

### D7. The macOS life cycle

`window-all-closed` quits everywhere but macOS; on macOS it does nothing. `app.on('activate')` opens a
blank window (`openWindow()`) when there is no window, which is also what a Dock click does. With no
window: the menu's New opens a window (the command of the page has no page to reach), the recent
entries open their file through `openHandedPath`, and the other page commands do nothing, as they do
today. `pressKeyInFocusedWindow` gains an `openWindow` fallback for New only. When the last window
closes, `refreshMenu()` runs again so that the menu falls back to the language of the host (D8).

Quitting is unchanged: the walk of `before-quit` asks for each modified window and quits; with no
window it quits at once. Playwright's `electronApp.close()` calls `app.quit()` in the main process,
so the fixture keeps working without a window.

### D8. The words of the shell, in both tables

`electron/labels.ts` gains `openRecent`, `clearRecent`, `fileMissing`, `fileUnreadable`, beside
`acknowledge`, in both tables: "Open Recent"/"Ouvrir un fichier récent", "Clear menu"/"Effacer le
menu", "This file no longer exists."/"Ce fichier n'existe plus.", "This file could not be
opened."/"Ce fichier n'a pas pu être ouvert.". `src/i18n/` gains nothing: no word of the recent menu
or of the messages reaches the page or the document.

### D9. Tests: how the OS hands a file without the OS

- `e2e-desktop/helpers/app.ts`: `launch` gains `userData` (a `mkdtemp` folder passed as
  `--user-data-dir`, returned so a test can restart with it) and `args` (a file path to hand the
  app). A per-test user data folder isolates the recent list and the single-instance lock between
  tests, which the lock makes necessary.
- `secondInstance(path, userData)` starts the Electron binary of the project with `spawn` (the path
  the `electron` package exports), with the main script, the file and the same `--user-data-dir`,
  awaits its exit and closes it whatever happened: a second instance quits at once, so Playwright's
  `_electron.launch` — which waits for a debugger connection a quitting process cannot serve — is the
  wrong tool for it.
- `handOver(app, path)` emits `open-file` in the main process, which is what macOS does after a
  double click; the "before ready" case is covered by the unit test of `PendingOpens`.
- `menuItems` in `e2e-desktop/helpers/menu.ts` already walks submenus and returns ids; the submenu
  and its entries get ids (`recent`, `recent-0`…, `clearRecent`) so a test reads them, and
  `chooseMenuItem` clicks an entry like the user does.
- The recent list itself is read from `join(userData, 'recent-files.json')`.
- Unit tests (`npm run test:unit`): `electron/recent.test.ts` (read/write, push and dedupe, the ten,
  without), `electron/arguments.test.ts` (`fileFromArgs`), `electron/registry.test.ts`
  (`isBlank`), `electron/labels.test.ts` (the four words), `electron/menu-template.test.ts` (the
  submenu and its entries, the disabled clear, the doubling of `&`), `electron/associations.test.ts`
  (the declaration in `electron-builder.yml`, read as text so no YAML dependency is added).
- `e2e-packaged/packaged.spec.ts` gains the macOS check of `Contents/Info.plist`, guarded by the
  platform like the edited-state test; the Linux and Windows packages are checked structurally by
  the packaging workflows, which already read the deb and the AppImage contents.

### D10. What the tests edit

No existing scenario changes its intention. `launch` now passes `--user-data-dir` and
`--lang`-style arguments only; the desktop fixture's teardown keeps answering "Don't Save" and
closing the app. The one visible consequence of D7 in the fixture is that a macOS app without windows
must still be closed through `app.close()` (which calls `app.quit()`), which it is.

## Risks / Trade-offs

- **A second copy on the same user data folder shares the lock** — a test that forgets its own
  `--user-data-dir` would see its app quit at once. Mitigation: `launch` always sets one, and the
  second-instance test passes the same folder on purpose.
- **A path handed by the system is not validated by the shell.** An invalid file still opens a window,
  which shows the refusal alert. Accepted: the shell has no codec (decision 0012), and the page's
  alert is the one the Open command already uses. A large file shows a native message instead.
- **Reusing the only window replaces the starting board** of a fresh start. That is exactly the
  brief's "reuses the blank untouched window when it is the only one"; nothing is lost because the
  rule requires the page to report no modification.
- **The recent list holds paths of the user's disk** in the user data folder. Accepted: it is a local
  convenience list, never in the document, never in a `.ttufx`, and the "Clear menu" entry empties it.
- **A moved or renamed file leaves a stale entry.** Choosing it reports it and removes it.
- **Windows labels and `&`**: doubling the character keeps a file name intact in the menu.
- **The Windows association is not run here.** The per-user install writes the type under the
  current user's classes (D2); no installer is executed on this machine, so the README names it as
  to be checked on a Windows machine, and a Vitest check pins `nsis.perMachine: false`.
- **Linux association on a copied AppImage**: the deb registers the mime type; an AppImage may need
  "Open with…" once. The README says how to make the app the default of the type.
- **A real Dock click is not automated**: the `activate` event is emitted from the main process, which
  runs the same handler.

## Migration Plan

Nothing to migrate: no document field, no format change, the version stays 1. The recent list appears
empty on the first start of this version; a user who downgrades keeps an unused
`recent-files.json` in the user data folder, which is ignored. Rollback is a revert of the shell and
of `electron-builder.yml`; the declaration lives in the installers, so an older build installed again
drops it.

## Decisions taken during apply

- **Windows registers the type for the installing user, not for the whole machine.** The requirement
  of `desktop-packaging` says the type is declared "for the user who installed it and, on Windows,
  for every user of the machine"; D2 and the brief keep the per-user install, whose `SHELL_CONTEXT`
  is `HKCU`. The brief of the owner wins ("the NSIS macro registers the type under the classes of the
  install context, which is the current user for the per-user install"): the implementation, the
  README and decision 0043 say one user, and a Vitest check pins `nsis.perMachine: false`. The
  sentence of the requirement is left as it is for the coordinator to reconcile.
- **One line in `src/app/board/gateway.ts`.** The design states that the page "already shows the
  refusal of `document-file` in the alert of its window". It did not for a window opened for an
  invalid file: `publish()` returns while no delta has been drawn, so the alert of `accept()` never
  reached the page. `accept()` now emits `board.full_delta()` on a refusal — the untouched session's
  first delta — which shows the alert. Without it the scenario "The window of an invalid file says
  why" could not pass, and showing the refusal as a native message would take the sentence away from
  the page that owns it. Nothing else in `src/` changed.
- **The packaged smoke was already broken on `main`.** `editorReady` and `placeShape` waited for
  `palette-base`, renamed `palette-baseStronglyAligned` by the palette reorganisation (decision
  0032). The two references are updated with the same intention. The packaged helper now gives each
  launch its own `--user-data-dir` (the recent list and the single-instance lock live there) and
  answers the close question "Don't Save" by default, as the unpackaged `launch` already does — a
  packaged test that places a shape otherwise leaves a real native dialog open at close and hangs.

# Proposal

## Why

The application is still not a normal desktop application with its files. On macOS, Windows and
Linux the system does not know that `.ttufx` files belong to it, so a double click on a document
does nothing, and a second launch started with a file cannot reach the running application. The File
menu remembers nothing either: a file the user worked on yesterday has to be found in the file system
again. And on macOS the application quits with its last window, which is not how an application
holding documents behaves on that system.

## What Changes

- **File association.** The package declares the `.ttufx` document type on macOS, Windows and Linux
  (extension, name, editor role, icon, and the mime type `application/x-ttufx` where the system has
  one), and the README says how the system hands a file to the application. A double click on a
  document opens it: on macOS through the `open-file` event (also when it arrives before the
  application is ready), on Windows and Linux through the path in the launch arguments. A
  single-instance lock makes a second launch hand its file to the running instance instead of
  starting a second copy of the application.
- **A file handed to the application opens in a window.** It follows the rules the Open command
  already has: a file another window holds focuses that window, and otherwise the file opens in a new
  window — except that the only window is reused when it is blank and untouched. A path that cannot
  be read is reported in a native message and opens no window; a file that is not a valid document
  opens its window, which says why it refuses it.
- **Open Recent.** The File menu gains an `Open Recent` submenu with the last ten files, most recent
  first, a separator and a `Clear menu` entry. The list lives in the user data folder of the shell,
  never in the document or in the `.ttufx` file, and is updated by every Open, Save and Save As.
  Choosing an entry follows the same path as Open (an already open file focuses its window); an entry
  whose file no longer exists is removed from the menu and reported in a native message. The menu
  entries are written in the language of the focused window.
- **The macOS life cycle.** On macOS the application stays alive when its last window closes, a click
  on the Dock icon opens a blank window, and the File menu's New and the recent files work with no
  window. Windows and Linux keep quitting when the last window closes. This replaces the "quit when
  the last window closes" of decision 0019 on macOS only, recorded as an amendment in the new
  decision record.
- Nothing new is written in the document or in the `.ttufx` file: the recent list belongs to the
  shell, and the format version stays 1.
- **BREAKING** for the Windows install model, not for any document: the association is registered
  under the machine's classes, so the one-click NSIS installer becomes per-machine and asks for the
  administrator once, for every user of the machine, instead of the per-user install of decision
  0019. The package, the documents and the other systems are unchanged.

## Capabilities

### New Capabilities

None: the file handed by the system and the window it opens belong to `desktop-shell`, the recent
list to `document-file`, the declaration in the package to `desktop-packaging`, and the words of the
menu and of the messages to `i18n`.

### Modified Capabilities

- `desktop-shell`: the application receives the paths the system hands it (double click, second
  launch), with the single-instance lock, the reuse of the only blank untouched window, the macOS
  life cycle without windows, and the File menu's `Open Recent` submenu with its clear entry.
- `document-file`: the shell remembers the files it opened and saved, for the recent menu, in its own
  user data folder and never in the document; a file that no longer exists is reported and forgotten.
- `desktop-packaging`: the package declares the `.ttufx` document type on each system, and the
  packaged smoke checks that declaration on the system that exposes it in the package itself.
- `i18n`: the words of the `Open Recent` submenu and of the messages about a file that cannot be
  read are written in the language of the focused window, in both languages.

## Impact

- **Shell** (`electron/`): a single "open this path" entry point (focus an open window, reuse the
  only blank window, read the file, open a window) used by the open dialog's confirmation, by the
  recent entries and by the system; the recent list module and its JSON file in the user data folder;
  the `open-file`, `second-instance` and `activate` handlers, `requestSingleInstanceLock`, and a
  `window-all-closed` that quits everywhere except macOS; the new items of the menu template and
  their words in `electron/labels.ts`; the path filter of the launch arguments. No new function of
  the preload, no new page API.
- **Package** (`electron-builder.yml`): a `fileAssociations` entry with the extension, the mime type,
  the role and the icon of `build/`, and `nsis.perMachine` (the Windows association needs it); the
  README's install and association section; decision 0019 amended, a new decision record.
- **Tests**: new Playwright desktop specs (a path in the launch arguments, a second instance, a
  simulated `open-file`, the recent menu after Open and Save, a missing recent file, the macOS
  lifecycle), new Vitest tests for the recent list, the launch-argument filter, the blank-window rule
  and the association declaration, and one check in the packaged smoke.
- No change in `crates/` and none in `src/` (the page never learns a path, decision 0018).

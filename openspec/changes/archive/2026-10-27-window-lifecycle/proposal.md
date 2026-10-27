# Proposal

## Why

The desktop app can open the same file in two windows, so two copies of one document can be
edited and the last Save silently wins over the other. It also gives no sign that a window holds
changes that were never saved, and closing a window — or quitting — throws that work away without a
word. Two windows on one file and an invisible change are the two ways this editor can lose a
person's work today.

## What Changes

- **One window per file (desktop only).** The shell remembers which window holds which path. Asking
  to open a file that a window already holds — through Open in the menu, the toolbar or the
  keyboard, which all end in the same chooser — brings that window to the front (restoring it when
  it is minimized) and opens no second window. Save As onto a path that another window holds is
  refused, with a message, and changes nothing. The page still never sees a path: the shell matches
  by the path it already keeps (decision 0018). The web build, a test and dev bench, is not
  concerned.
- **A modified marker.** A document is *modified* when it has changed since the last Save or Open:
  any recorded history step, any change of a document setting (the seven switches, the language,
  the title, the author, the description). Undoing back to the state of the last Save or Open clears
  it, because the history keeps a saved revision marker. A modified window shows a dot before its
  title (`• title`), and on macOS the document-edited state of the window as well; in the web build
  the same dot is written in `document.title`. Saving clears it; a Save As clears it too.
- **Close and quit ask about unsaved work.** Closing a modified window, and quitting with modified
  windows, asks **Save**, **Don't Save** or **Cancel** in a native dialog, in the language of the
  document of the window: Save runs the Save command (Save As for a window that never saved) and
  then closes, Don't Save closes and writes nothing, Cancel keeps the window (and keeps the
  application running). An unmodified window closes without asking, and a quit with no modified
  window shows no dialog. No autosave is added.
- Opening a file never reuses the blank window of a start: Open keeps opening a new window, as it
  does today, and this change deliberately does not add a reuse rule (design D8).
- Nothing new is written in the document or in the `.ttufx` file: the marker is session state, and
  the format version stays 1.

## Capabilities

### New Capabilities

None: every subject of this change already has its capability. The window and its dialogs belong to
`desktop-shell`, the file of a window to `document-file`, the revision marker to `undo-redo`, and
the words of the dialogs to `i18n`.

### Modified Capabilities

- `desktop-shell`: a file is held by at most one window (Open focuses it instead of opening a second
  one; Save As onto a path held elsewhere is refused); a modified window shows a dot in its title
  and macOS's edited state; closing a modified window and quitting with modified windows ask Save,
  Don't Save or Cancel, and an unmodified window closes silently.
- `document-file`: the desktop host of Save As never takes over the file of another window, and Open
  never gives a second window to a file that is already open; the file of a window is released when
  that window closes.
- `undo-redo`: the document records whether it has changed since the last Save or Open, through a
  saved revision marker kept by the history, and that state is what the window title shows.
- `i18n`: the native dialogs the shell shows about unsaved work (close, quit, refusal of a file
  held elsewhere) are written in the language of the document of the window, and the page title of
  the web build carries the same dot whatever the language.

## Impact

- **Core** (`crates/board-core`): the saved revision marker in `history.rs` and the modified state
  in `editor.rs`, exposed in `Delta` (`modified`); a `save` that does not clear the marker and one
  explicit "the file was written" command. No document field, no file format change, no parity
  fixture change.
- **Page** (`src/`): `UiState.modified` read from the delta and reported to the host through a new
  `HostAdapter.setDocumentModified`, plus the web title composed from it; `src/i18n/` keeps no new
  word (the dialogs are the shell's).
- **Shell** (`electron/`): a path index of the open windows with the `closed` cleanup, the Open and
  Save As checks, the `close` handler of each window, a `before-quit` sequence, the macOS
  `setDocumentEdited` state, the title's dot in `electron/window.ts`, the dialog words in
  `electron/labels.ts`, a new channel for the modified state, and the `preload.ts` / `ipc.ts` /
  `handlers.ts` wiring.
- **Tests**: new Playwright scenarios in `e2e-desktop/` (windows, close, quit, refusal, edited
  state), new web scenarios for the dot in `document.title` and the marker, new Vitest tests for
  the title composition, the labels and the path index, and a stubbed `dialog.showMessageBox` in
  `e2e-desktop/helpers/dialogs.ts`.

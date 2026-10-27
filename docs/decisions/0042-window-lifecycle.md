# 0042 — The window life cycle: one file, one window, and unsaved work

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `window-lifecycle` (issue #79, seventeenth change of the UI batch 2026-10-26)
- **Builds on** 0012 (the `.ttufx` file), 0017 (the Electron shell), 0018 (the opaque file
  reference, the per-window record and the title rule), 0040 (`titleFor`, the document title),
  0041 (`menuLanguage`, the language of the window's document)

## Context

Nothing stopped a user from opening the same file twice: two windows then wrote into one file, the
later save silently winning. And nothing told the user, nor the shell, that a document had changed
since its last Save: every window closed at once and the work was gone. The brief gives the shell
the map it was missing — a path to a window — and gives the page the state it already knew — whether
the history stands where the last save left it.

The page still never learns a path (decision 0018): the shell holds the paths, the page holds one
opaque reference and one boolean.

## Decisions

1. **The modified state is the saved revision marker of the history plus a snapshot of what the
   history does not hold.** `History` (`crates/board-core/src/history.rs`) gains `saved: usize`, read
   by `saved_depth()` and set by `mark_saved()` to the current undo count; a seed and an open mark
   the fresh history. `Editor` keeps a snapshot of the seven settings, the three properties
   (`meta.title`, `meta.author`, `description`) and the language, taken by the same mark, and
   `modified()` answers `undo_count() != saved_depth() || settings != saved.settings ||
   properties != saved.properties || language != saved.language`. A depth identifies a state exactly
   because the history is linear (a new entry clears the redo stack), and comparing the snapshot makes
   "turn a switch off and on again" leave no marker. A boolean flag could not do the undo part; a
   comparison of the shapes on every pointer move of a drag would cost the document.
2. **The marker deliberately leaves out the counter of ids and the assets.** Creating a shape and
   undoing the creation does not lower `next_id`, so counting it would keep a document modified
   forever after that gesture while every visible shape is back as it was. The counter is invisible in
   the drawing, which the owner's rule — an undo back to the saved state clears the marker — wins
   over. Assets are added by an input that is not an undo step and are not part of the drawing either.
3. **The mark is set after the host confirms the write, never by `save()`.** `Board.mark_saved()`
   (WASM) is called by the page only when a Save really wrote, so a canceled dialog and a failed
   write leave the document modified. It is a `Board` method and not an `Input`, so it enters neither
   the event log nor the parity fixtures. `Delta.modified` carries the state in every delta and in
   `full_delta()`.
4. **The page publishes one boolean through the host adapter.** `HostAdapter.setDocumentModified(
   modified: boolean)` is reported when the value changes and once at the end of every save attempt —
   written, canceled or failed. The shell's "Save then close" waits for that report, and a canceled
   save must resolve the wait with `true`. The web implementation composes `document.title` from one
   `applyTitle()` — `(modified ? '• ' : '') + title - application`, so the dot survives a title change
   and a title survives the dot; the desktop one sends `ttufx:set-document-modified`, validated by
   `parseModified` and stored in the window's record.
5. **The dot is one composition rule in the shell.** `titleFor(documentTitle, fileName, modified)` in
   `electron/window.ts` prefixes `• ` to the title the window already composed. `nameWindow` reads the
   flag from `Windows`, so every renaming path (open, save, title change, modified change) composes it
   the same way, and on macOS it also calls `win.setDocumentEdited(modified)`: the close button shows
   the change, and only macOS has that state (the other platforms skip the call).
6. **The path index lives in `Windows`, keyed by a normalized path.** `Windows` keeps
   `Map<string, object>` from `resolve(path)` to the `webContents`; `setPath` removes the previous path
   first (a Save As moves the window), `windowForPath` answers it, and `forget` drops it, called from
   `win.on('closed')`. Every consumer checks `isDestroyed()`, so a dead entry is never focused. A
   symlink or a case variant of one file is a known limit: the shell probes no filesystem beyond what
   the dialogs answered.
7. **Open focuses the window that already holds the file, and answers `null`.** The handler reads the
   path, looks it up before reading the file, calls `restore()` when the window is minimized and
   `focus()` always, and answers `null` — the page's existing answer for a canceled dialog. Nothing
   opens, no alert is raised, the window that asked is untouched, and no token is spent on a file that
   is already open. **Save As refuses the file of another window** with `dialog.showMessageBox`
   attached to the caller (a warning, the file name as detail, one `OK`), writes nothing, moves
   neither window, and answers `null` too, so the document stays modified and the page raises no
   second message. A plain Save in place can never conflict: its target is the window's own path.
8. **Close and quit ask with the page's own Save.** `win.on('close')` allows the close when the window
   is unmodified, when this process is quitting, or when the window was marked as closing by this very
   flow; otherwise it prevents it and asks Save, Don't Save or Cancel (the default is Save, the cancel
   id is Cancel, the title of the window is the detail). **Save** presses the Save key in that window
   with `webContents.sendInputEvent` — the same key the menu presses — and waits for the next modified
   report: `false` closes it, `true` leaves it open, each failure already having its own message.
   **Don't Save** marks the window as closing and closes it. **Cancel**, or a dismissed dialog, does
   nothing. `app.on('before-quit')` walks the live windows in creation order, asks only the modified
   ones, and closes each after its answer; a Cancel ends the walk, leaves the application running and
   keeps the windows already closed closed; at the end it sets the quitting flag and quits, so the
   close handler is silent and `window-all-closed` reaches the quit as before.
9. **The words of the dialogs stay in the shell.** `electron/labels.ts` gains `dontSave`, `cancel`,
   `saveQuestion`, `fileInUse` and `acknowledge` beside the menu's words, in both tables, and the
   language comes from `menuLanguage(app.getLocale(), windows.languageOf(window))` — the rule the
   application menu already uses, so a window whose document records a language asks in it without a
   reload, and the host locale is the fallback. `src/i18n/` is untouched: these dialogs belong to the
   shell and put no word into the document or into the file.
10. **Open does not reuse the blank window.** The brief left the reuse of the single blank untouched
    window to the simplest reading; this change does not add one. "Blank and untouched" would need a
    definition (an empty document, the starting board, a history undone to nothing), would contradict
    "Open leaves the current window as it is" and "A window is never blocked", and solves neither
    problem of the change. It can be added later without a format or shell migration.
11. **No file association.** `electron-builder.yml` declares none, so the operating system cannot hand
    a `.ttufx` file to the application: there is no `open-file` event and no second-instance argument
    to serve. The check lives in the single handler that opens a window on a path, so the day an
    association is added it inherits the rule.
12. **No document field, no format bump, no parity fixture.** The marker is session state that
    disappears with the process; an older build opens the same files and has no marker again. No
    gesture of the board changed, so no fixture was regenerated.

## Tests this change edits, with the same intention

- One scenario contradicts the new rules and changes with the same intention: `desktop-shell`, "A
  window is never blocked", opened the **same** file ten times and expected ten windows; it now opens
  **ten different** valid files and keeps its name and its assertions (ten windows, no alert, each
  shows its document). The requirement gains the sentence that a file another window holds is not
  opened again.
- `e2e-desktop/dialogs.spec.ts` and `e2e-desktop/file-errors.spec.ts`: two titles become `• unFIX
  board`, because the shapes those tests draw before the canceled or failed dialogs mark the document
  modified. Same intention: the canceled save changed nothing in the document or its history, and the
  title follows the modified state.
- `e2e-desktop/undo-menu.spec.ts` and `e2e-desktop/native-keys.spec.ts`: the tests that end with a
  modified document answer the close question "Don't Save" before they close the app. Same intention:
  the test is over and its document is discarded; the assertions of each test are untouched.
- The desktop dialog stub: `launch()` installs a message box that answers "Don't Save", so a test that
  does not look at the question never waits on it; `stubDialogs` keeps that state installed and reads
  its record from one file, so a test can read the calls even after the application has quit; the
  session fixture answers "Don't Save" before it closes the app. None of this weakens an assertion:
  the tests that check the question answer it themselves.

## Rejected alternatives

- **A boolean dirty flag instead of a revision marker**: a flag cannot tell that an undo went back to
  the saved state, which the brief requires.
- **Comparing the whole document on every delta**: it costs a full comparison on every pointer move of
  a drag.
- **Marking saved inside `save()`**: the core produces the bytes before the shell writes them, so a
  canceled or failed write would clear a marker it must keep.
- **Asking the page whether it holds a file**: the page has no path by decision 0018, and the shell
  already keeps the path for the title and the proxy icon.
- **A `'focused'` answer of `HostAdapter.openFile`**: it adds a page branch whose only effect is what
  `null` already does, and a shape every host must implement.
- **Rejecting the conflicting Save As IPC call and mapping it to a page alert**: it would show two
  messages for one event, add a page string for a condition the page cannot see, and lose the name of
  the file in the message.
- **A new IPC pair "the shell asks the page to save, the page answers"**: the Save command already
  ends an edit session, builds the bytes, asks for a path when the window has none, writes and renames
  the window; a second path would duplicate every one of those rules, and the preload exposes the host
  adapter, not an event bus.

## Consequences

- A wait for a save that no report resolves leaves the window open: the safe failure, but the user
  sees a frozen question. Mitigation: the gateway reports at the end of every save attempt, including
  a canceled and a failed one, and a destroyed window drops its resolver.
- Two spellings of one file (a symlink, a different case on a case-insensitive disk) are two index
  entries, and the same file could then open twice. Accepted as a known limit.
- The dots and the questions depend on the page reporting; a window that never reports is treated as
  unmodified, so it closes without asking. The page reports at its first delta and after every save.
- No autosave, no recovery file and no file association: a crash still loses unsaved work, as before.

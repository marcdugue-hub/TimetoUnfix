# Design

## Context

See `proposal.md` for the motivation, `specs/` for the requirements. The state this change builds on:

- **The core owns the document and its history.** `crates/board-core/src/editor.rs` holds the
  `Document`, its `History` (`history.rs`, one `Entry` per completed gesture) and the session state
  (selection, camera, armed tool, editing). Every gesture ends in a `Delta` (`delta.rs`) that the
  page applies; `Delta.can_undo` / `can_redo` already tell the page what the history holds.
- **The page knows nothing of files or windows.** `src/app/board/gateway.ts` asks the `HostAdapter`
  (`src/host/index.ts`) for bytes and hands it bytes back; the web host downloads and uses a file
  input, the desktop host goes through the preload (`electron/preload.ts`), the validated IPC
  handlers (`electron/handlers.ts`, `electron/ipc.ts`) and the native dialogs. A window's file, its
  title and the language of its document are remembered by the shell per window
  (`electron/registry.ts`, `Windows`), and the page never sees a path (decision 0018).
- **The title of a window is composed by the shell.** `electron/window.ts` has `titleFor(title,
  fileName)`, used by `nameWindow` in `electron/main.ts` after an open, a save and a new document
  title. The web host composes `document.title` in `src/host/web.ts`.
- **Nothing of this change involves unFIX semantics.** No shape, kind, colour, containment rule or
  diagram convention changes, so `unfix/` and the `unfix-model` skill are not narrowed or extended
  here; the visual norm is untouched.
- **`app.on('window-all-closed', () => app.quit())`** is the only quit path today; every window
  closes silently, and no `close` or `before-quit` handler exists.

## Goals / Non-Goals

**Goals:**

- One path, one window, in the shell, with the page still blind to paths.
- A modified state owned by the core, exact under undo and redo, cheap on every delta.
- The dot in the desktop title and in the web page title, from one composition rule.
- A close and a quit that ask in the language of the window, with Save reusing the page's own Save.
- No document field, no `.ttufx` change, no format bump, no parity fixture change.

**Non-Goals:**

- No autosave, no recovery file, no "save a copy", no recent files, no reopen-at-start.
- No reuse of the blank start window by Open (D8), no file association or double-click handler (D9).
- No new page text and no new `src/i18n/` key: every dialog of this change belongs to the shell.
- No path ever reaching the page, and no change to the preload's shape beyond one more boolean
  function of the host adapter.

## Decisions

### D1: The modified state is the saved revision marker plus the document's settings

`History` (`crates/board-core/src/history.rs`) gains a saved revision marker: `mark_saved()` sets
`saved = undos.len()`, and `saved_depth()` reads it; `clear()` for a seed or an open also marks the
new empty history. `Editor` keeps a snapshot of the parts of the document that are not in the
history — the seven settings, the three properties (`meta.title`, `meta.author`,
`description`) and the language — taken by the same mark. `Editor::modified()` is then:

```text
history.undo_count() != history.saved_depth()
  || doc.settings != saved.settings
  || doc.properties() != saved.properties
  || doc.language != saved.language
```

Why this and not a boolean flag: the brief asks that undoing back to the saved state clear the
marker, which a flag cannot tell. Why the marker is a depth and not a copy of the shapes: the
history is linear (a new entry clears redo), so the depth identifies the state exactly, and the
check costs seven booleans and three short strings instead of a document comparison on every
pointer move of a drag. Comparing the saved settings and properties instead of setting a flag is
what makes "turn a switch off and on again" leave no marker, and it is what keeps the language, the
title and the description — which are not undo steps (`undo-redo`) — inside the same rule.

`Editor.dirty` already names the set of ids changed for the next delta; the new state is called
`modified` throughout, and `Delta.modified: bool` carries it in every delta and in `full_delta()`.

What the marker deliberately leaves out is the counter of ids (`next_id`) and the assets: creating a
shape and undoing the creation does not lower the counter, so comparing it would keep a document
modified forever after that gesture, while the drawing and every shape are back as they were. The
brief's rule — the undo that returns to the saved state clears the marker — wins, and the counter is
a number no shape shows.

The mark is set at `seed` and `open` (a fresh session equals a just-opened file) and by a new
`Board.mark_saved()` on the wasm binding, which the page calls **after** the host confirms the
write. It is deliberately not set inside `save()`: the core produces the bytes before the shell
writes them, and a canceled or failed write must leave the document modified. `mark_saved` is a
`Board` method, not an `Input`, so it enters neither the event log nor the parity fixtures (which
record inputs and end states, never deltas).

### D2: The page publishes the modified state through the host adapter

`HostAdapter` gains one member:

```ts
/** The document has changed since its last Save or Open (spec `undo-redo`, `desktop-shell`). */
setDocumentModified(modified: boolean): void
```

- The gateway reads `state.modified` from every delta, keeps the last value it reported, and calls
  the host when it changes; it also calls it once at the end of every save attempt — written,
  canceled or failed — because the shell's "save then close" waits for the report that follows its
  Save command (D7).
- The web host composes `document.title` (D11); the desktop host sends
  `ttufx:set-document-modified` over the preload, the handler validates the argument with a new
  `parseModified` (`typeof value === 'boolean'`, anything else ignored like every other call) and
  writes it into `Windows` for that `webContents`.
- Why the page and not the shell: the marker is the history's, and the shell has no document. Why
  one boolean and not the count: the shell only needs "does closing this window need a question".

### D3: The dot is one composition rule, in the shell and in the web host

`titleFor(documentTitle, fileName, modified)` in `electron/window.ts` becomes
`(modified ? `• ` : '') + (documentTitle ? `${documentTitle} - ${APP_TITLE}` : fileName ? `${fileName}
- ${APP_TITLE}` : APP_TITLE)`. `nameWindow` (`electron/main.ts`) reads the flag from `Windows`, so
every renaming path — open, save, title change, modified change — composes the title the same way.
On macOS `nameWindow` also calls `win.setDocumentEdited(modified)`; on the other platforms the call
is skipped, since only macOS has that state. The web host applies the same prefix in `applyTitle`.

Alternative rejected: writing the dot in the page's `setDocumentTitle` call. The page composes no
title (the shell does, with the file name it alone knows), and two compositions would drift.

### D4: The path index lives in `Windows`

`Windows` keeps its per-window record in the existing `WeakMap`, and gains a
`Map<string, object>` from a normalized path (`node:path` `resolve`, so `..` and a relative answer
cannot give two keys) to the window object. `setPath` removes the previous path from the index
before adding the new one, `windowForPath(path)` answers the window or nothing, and `forget(window)`
drops the record and its path; `main.ts` calls it from `win.on('closed')`. Every consumer checks
`isDestroyed()` before using the window it found, so a dead entry can never be focused.

Alternative rejected: asking the page whether it holds the file. The page has no path by decision
0018, and the shell already keeps the path for the title and the proxy icon.

### D5: Opening a file another window holds focuses that window and answers `null`

`handlers.openFile` reads the path from the dialog as today, then looks it up before it reads the
file: a live window on that path gets `restore()` when it is minimized, `focus()` always, and the
handler answers `null`. `null` already means "the user canceled the dialog" to the page, and the
page's behavior for it is exactly the specified one: nothing opens, no alert, nothing published, the
window that asked is untouched. The path is tokenised only when a window is really going to be
opened, so no token is spent on a file that is already open.

Alternative rejected: an answer union (`'focused'`) in `HostAdapter.openFile`. It would add a page
branch whose only effect is what `null` already does, and a shape every host must implement.

### D6: Save As refuses the file of another window with a native message

In `handlers.saveFile`, once `target` is known (the window's own path for `save`, the dialog's answer
for `saveAs`, after `withExtension`), a live window other than the caller holding that path stops
the handler: it shows `dialog.showMessageBox` attached to the caller (type `warning`, the labels of
D10, `defaultId` and `cancelId` 0, one `OK` button) and answers `null`. `null` is the page's
"canceled" answer, so the page changes nothing: no file is written, the alert of a failed save is
not raised, the file of the window stays, and the marker stays (the document is still modified).
A plain Save in place can never conflict, because its target is the window's own path.

Alternative rejected: rejecting the IPC call and mapping the rejection to a new page alert. It
would show two messages for one event, add a page string for a condition the page cannot see, and
lose the name of the window in the message.

### D7: Close and quit ask through the page's own Save

- **Close.** `win.on('close', (event) => ...)`: the handler allows the close when `quitting` is set,
  when the window has been marked as closing by this flow, or when its document is not modified.
  Otherwise it prevents the close and runs `ask(win)`:
  - `dialog.showMessageBox(win, {...})` with the three answers of D10, `defaultId: 0`,
    `cancelId: 2`, `noLink: true`, the question and the window title as `detail`;
  - **Save** → press the save key in **that** window (`webContents.sendInputEvent`, the same way the
    menu presses a command, decision 0017), then wait for the next modified-state report of that
    window: `false` closes it, `true` leaves it open (a canceled save dialog, a refused target, a
    failed write — each already has its own message);
  - **Don't Save** → mark the window as closing and `win.close()`;
  - **Cancel**, or the dialog dismissed → nothing.
- **Quit.** `app.on('before-quit', (event) => ...)`: allow when `quitting` is set or when no live
  window is modified. Otherwise prevent it, set `quitting`, and walk `BrowserWindow.getAllWindows()`
  (creation order) asking only the modified windows, skipping destroyed ones; a **Cancel** (or a Save
  that does not write) ends the walk with `quitting = false` and the application keeps running; the
  windows already answered were saved and closed in their turn. At the end `app.quit()` runs with
  `quitting` set, so the close handler is silent and `window-all-closed` reaches the quit.
- The wait for a save is a resolver on the window's record in `Windows`, resolved by the
  `set-document-modified` handler; it is dropped if the window is destroyed. Modal dialogs are
  attached to their window, so the page receives no gesture between the key press and the end of the
  save; and the gateway reports at the end of *every* save attempt, including a canceled dialog,
  which is what makes a cancel resolve the wait instead of leaving it forever.
- Why not a new IPC pair ("the shell asks the page to save", "the page answers"): the Save command
  already ends an open edit session, builds the bytes, asks for a path when the window has none,
  writes and renames the window. A second path would duplicate every one of those rules, and the
  preload exposes the host adapter, not an event bus.

### D8: Open does not reuse the blank window

The brief leaves the reuse of the single blank untouched window to the simplest reading. This change
does not add one: Open keeps opening a new window for every file that no window holds, as
`document-file` and `desktop-shell` already state, so the window where the user asked — blank,
starting board or full board — is never touched. Reusing would need a definition of "blank and
untouched" (an empty document, the starting board, a history undone to nothing), would contradict
"Open leaves the current window as it is" and "A window is never blocked", and solves none of the
two problems this change exists for. The behavior may be added later without a format or shell
migration if the owner wants it.

### D9: No file association, so no double-click path

`electron-builder.yml` declares no `fileAssociations`, so the operating system cannot hand a
`.ttufx` file to the application today: there is no `open-file` event and no second-instance
argument to serve. "A later double click" of the brief is the future route to the same rule, and the
one-window-per-file check lives in the single handler that opens a window on a path, so the day an
association is added it inherits the rule. Out of scope here, and recorded as such.

### D10: The words of the shell's dialogs, in the two languages of the menu

`electron/labels.ts` gains five entries, next to the menu's words (the shell never imports
`src/i18n/`): `dontSave`, `cancel`, `saveQuestion`, `fileInUse`, `acknowledge`; `save` already
exists for the menu. The language is `menuLanguage(app.getLocale(), windows.languageOf(win))` — the
same pure rule that picks the menu's table, so a window whose document records a language asks in
it, and the host's locale is the fallback.

- Question: message "Do you want to save the changes?" / "Voulez-vous enregistrer les
  modifications ?", detail the title of the window (content, not translated), buttons "Save",
  "Don't Save", "Cancel" / "Enregistrer", "Ne pas enregistrer", "Annuler".
- Refusal: message "This file is open in another window." / "Ce fichier est ouvert dans une autre
  fenêtre.", detail the file name (content), one button "OK".

The page shows no dialog of this change, so `src/i18n/en.ts` and `fr.ts` are untouched; the
dictionary test that checks the two tables stay in step therefore sees no change.

### D11: The web host composes the page title in one place

`src/host/web.ts` keeps `title: string | null` and `modified: boolean` in its closure and writes
`document.title` from one `applyTitle()`: `(modified ? '• ' : '') + (title ? `${title} - ${APP_TITLE}`
: APP_TITLE)`. `setDocumentTitle` and `setDocumentModified` both call it, so the dot survives a
title change and a title survives the dot. Nothing else uses `document.title` in the page.

### D12: The shell parts, and what crosses the HostAdapter

Only one new function crosses the boundary — `setDocumentModified(boolean)` (D2). Everything else
is shell-internal and never reaches the page: the path index (D4), the Open and Save As checks
(D5, D6), the close and quit sequences (D7), the macOS edited state (D3) and the dialog words (D10).
The page keeps calling `openFile`, `saveFile`, `setDocumentTitle` and `setDocumentLanguage` as it
does, and the shell keeps answering them with names, bytes and opaque references. The shell asks for
a save by pressing the page's key, not by a call.

### D13: The tests this change edits, and why

Only one existing scenario contradicts the new rules, and it changes with the same intention:

- `desktop-shell`, "A window is never blocked": the scenario's point is that the desktop host never
  blocks a window, unlike a browser's popup blocker. Ten Open commands on the **same** file now give
  one window, by "A file is open in at most one window"; the scenario opens **ten different** valid
  files and keeps its name and its assertion (ten windows, no alert, each shows its document). The
  requirement gains the sentence that a file another window holds is not opened again.

No other existing test opens one path twice in one app; each desktop test starts its own app, so the
`plan.ttufx` of one test never meets the `plan.ttufx` of another. The marker is a new delta field
and changes no existing assertion: the web title keeps its shape, since an unmodified document shows
no dot, and the desktop titles of unmodified windows are what they are today.

New tests:

- **Core** (`cargo test`): `history.rs` — the saved depth survives undo and redo and is cleared by
  a new entry; `editor.rs` / `editor_tests.rs` — modified after a step, after a setting, after a
  property, after a language, unmodified at a seed and at an open, unmodified after undo back,
  modified again after undo past or after a redo.
- **Vitest**: `electron/window.test.ts` (`titleFor` with and without the dot, with a document title,
  with a file and with neither), `electron/registry.test.ts` (the path index: set, move, forget,
  duplicate), `electron/labels.test.ts` (the five words in both tables), `electron/ipc.test.ts` (the
  new channel in both lists and `parseModified`), `src/host/web.test.ts` (the page title with the
  dot, from `setDocumentModified` before and after `setDocumentTitle`).
- **Web e2e** (`e2e/undo-redo.spec.ts`, new describe "The document knows whether it has changed
  since it was saved"): every scenario of that requirement, through real gestures, the page title
  being the observable.
- **Desktop e2e**: a new `e2e-desktop/window-lifecycle.spec.ts` for the three `desktop-shell`
  requirements and for the i18n requirement's dialogs; `e2e-desktop/helpers/dialogs.ts` gains a
  `dialog.showMessageBox` stub (the answers are queued, and every call is recorded with its
  `buttons`, `message`, `detail`, `defaultId`, `cancelId` and whether it was attached) and
  `e2e-desktop/helpers/session.ts` gains `closeWindow`, `quitApp`, `modifyWindow`, and an
  `askOpen` that answers the dialog without waiting for a window (the counterpart of `openThrough`
  for a file that must not open one).

The suite must not wait on a question it does not check. `launch()` therefore installs a message box
that answers "Don't Save", and the session fixture queues the same answer before it closes the app,
on the stub the test actually holds (`stubDialogs` keeps the installed state and one record file, so
a test reads its calls after the application has quit). A test that checks the question replaces the
answer and answers it itself; no test ends with a dialog open, and no timeout was raised.

## Risks / Trade-offs

- **The path comparison is textual.** Two spellings of one file (a symlink, a different case on a
  case-insensitive disk) are two entries, and the same file could then open twice. Mitigation:
  every path is normalized with `resolve` before it enters the index; symlink and case aliases are
  accepted as a known limit, in the spirit of decision 0018 (an opaque reference, no filesystem
  probing beyond what a dialog answered).
- **A wait that no report resolves.** If the page never reports after a Save in the close flow, the
  window stays open — the safe failure — but the user sees a frozen question. Mitigation: the
  gateway reports at the end of every save attempt, including a canceled and a failed one, and a
  destroyed window drops its resolver.
- **Focus in a headless session.** `restore()` and `focus()` may not move the window server's focus
  under `xvfb`. Mitigation: the scenario asserts "no second window, the file's window is the
  focused one" through `expect.poll` on `BrowserWindow.getFocusedWindow()`, which Electron updates
  from the window's own focus event; the minimized case is asserted with `isMinimized()`.
- **A dot in a title asserted on macOS only.** The edited state exists only on macOS, and the CI
  desktop smoke runs on Linux. Mitigation: the title's dot is asserted on every platform and the
  edited state only where the platform has one (`isDocumentEdited()`), which is the same conditional
  the spec states; no test is skipped.
- **A quit sequence that closes some windows before a Cancel.** The first windows are saved and
  closed before the question of the second, as the spec states. Mitigation: the spec says so
  explicitly, and the scenario "Cancel on a window stops the quit" pins it.
- **A marker that ignores the counter of ids.** Creating and undoing a shape leaves the marker
  clear while `next_id` moved, so the next save writes a different counter. Mitigation: the counter
  is invisible in the drawing, the brief rules that the undo back to the saved state clears the
  marker, and no scenario asserts a byte equality with the saved file after such a gesture.
- **The one existing scenario that changes** ("A window is never blocked") could hide a regression
  of the popup-blocker rule. Mitigation: it still opens ten valid files and still asserts ten
  windows and no alert; only the file names differ, and the rule itself is stated in the
  requirement.

## Migration Plan

No data migration: no document field, no file-format change, no default, no version bump. The
marker is session state and disappears with the process; a document opened by an older build simply
has no marker again. The change lands as one pull request on `change/window-lifecycle`; a reverted
merge leaves every `.ttufx` file and the web build exactly as they were.

## Open Questions

None that change the specs, the approach or the tasks: the brief's optional rule (reuse of the blank
window) is decided against in D8, the double-click route is out of scope with its reason in D9, and
the two platform questions (the macOS edited state, the headless focus) are settled with the
conditional assertions described above.

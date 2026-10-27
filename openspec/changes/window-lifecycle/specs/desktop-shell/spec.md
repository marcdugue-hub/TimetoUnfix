# Spec Delta

## MODIFIED Requirements

### Requirement: Windows are real windows that know their file

The system SHALL open a document in a new application window, to which the shell hands the document
without delay and without any dependence on a browser's popup rules, so that the answer is never
`blocked`. A file that an open window of the application already holds SHALL NOT be opened again:
the shell brings that window forward and opens nothing (see "A file is open in at most one window"),
and every other valid file SHALL open its own window. A new window that was not opened for a
document SHALL start on the starting board of `starter-board`, not on an empty document. When the
test hook is on, such a window SHALL start blank, so that a test controls its document from an
empty board. The title of a window SHALL name the title of its document when the document has one,
and otherwise its file, then the name of the application (see "The document title reaches the
window title"); a window is named after its file until its page gives it a title.

#### Scenario: Open gives a real window

- **WHEN** the user opens a valid file through the native dialog
- **THEN** a second application window shows the document of the file and the first window is
  unchanged

#### Scenario: A window is never blocked

- **WHEN** the user opens ten different valid files in a row
- **THEN** ten windows are opened, the alert for a blocked window is never shown, and each shows the
  document of its file

#### Scenario: A window opened without a document starts blank

- **WHEN** the application starts with the test hook on and no document
- **THEN** the window holds a new, empty document and its title is the name of the application

#### Scenario: A window opened without a document starts on the starting board

- **WHEN** the application starts normally, with no document and no test hook
- **THEN** the window holds the starting document of `starter-board`, one Fully Integrated Base, and
  its title is the name of the application

#### Scenario: The title names the file

- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the
  save

## ADDED Requirements

### Requirement: A file is open in at most one window

The shell SHALL remember, for each window, the file it was opened from or last saved to, and SHALL
keep the path of a file to at most one open window. When a file is asked for through the Open
command — the File menu, the toolbar button and the keyboard shortcut, which all end in the same
native dialog — and the path that the dialog answers is already the file of an open window, the
shell SHALL open no window and no document: it SHALL bring that window to the front, restoring it
first when it is minimized, and SHALL give the page that asked no file, exactly as a canceled dialog
does. The page SHALL still never learn or hold a path (decision 0018): the shell matches the file by
the path it already keeps for each window. The file of a window SHALL leave that map when the window
closes, and when a Save As moves the window to another file, so that a released file opens again in
a new window. Asking to save the document of a window onto a path that another open window holds
SHALL be refused: the shell SHALL show a message attached to the window that asked, SHALL write no
file, SHALL leave the file of both windows as they were, and SHALL keep the document of the window
that asked modified. The web build SHALL NOT be concerned, since no window of it holds a path.

#### Scenario: Opening a file that is already open focuses its window

- **WHEN** in the desktop app a window shows the file `plan.ttufx`, and the user chooses Open in
  another window and the dialog answers the path of `plan.ttufx`
- **THEN** no second window on that file is opened, the window that already showed it has the focus
  and is restored if it was minimized, and the document of the window where the user asked is
  unchanged

#### Scenario: A closed window releases its file

- **WHEN** in the desktop app the user closes the window of `plan.ttufx` without changing anything,
  and then opens `plan.ttufx` again
- **THEN** a new window shows its document and goes by its name, its title is `plan.ttufx - unFIX
  board`, and Save in it writes into `plan.ttufx` with no dialog

#### Scenario: Save As onto a file another window holds is refused

- **WHEN** in the desktop app one window holds `plan.ttufx` and another window holds `other.ttufx`,
  and the user chooses Save As in the first and the dialog answers the path of `other.ttufx`
- **THEN** a message says that the file is already open in another window, neither file is written,
  the first window keeps `plan.ttufx` and a document that is still modified, and the second window
  still shows its own document

#### Scenario: Save As works again once a free path is chosen

- **WHEN** the refusal of "Save As onto a file another window holds is refused" was shown, and the
  user chooses Save As again and the dialog answers the path of a file no window holds
- **THEN** the document is written at that path, no message is shown, and the window goes by its new
  file

### Requirement: A modified window shows it in its title

The system SHALL show that a window holds a document modified since its last Save or Open with a
dot in the title of that window: the text `• ` and then the title the window already composes — the
title of its document, else the name of its file, then the name of the application (see "The
document title reaches the window title") — so that the two states are `• Plan 2027 - unFIX board`
and `Plan 2027 - unFIX board`. On macOS the shell SHALL also set the document-edited state of the
window, so that its close button shows the change, and SHALL clear that state with the dot. The
shell SHALL take the state from the page through one function of the host adapter, remember it for
the window that asked, and name the window again when it changes. The state SHALL change nothing
else: not the title the document holds, not the name of its file, not the document, its settings,
its selection or its history, and it SHALL NOT be a step of the history. A window that has not said
yet, and a value that is not a boolean, SHALL leave the window as it is, with no dot. A save that
writes the file SHALL clear the dot; a save the user cancels, and a save that fails, SHALL keep it.

#### Scenario: Editing marks the title of the window

- **WHEN** in the desktop app the user opens `plan.ttufx`, drags a Base, and the document of the file
  holds no title
- **THEN** the title of that window is `• plan.ttufx - unFIX board`, and the window where the user
  asked still shows no dot

#### Scenario: Saving clears the dot

- **WHEN** in the desktop app the title of a window shows the dot and the user presses Save in that
  window, which has a file
- **THEN** no dialog is shown and the title of the window is its title with no dot

#### Scenario: Opening a file shows no dot

- **WHEN** in the desktop app the user opens a valid file
- **THEN** the title of the new window shows no dot, and neither does the window where the user
  asked

#### Scenario: A failed save keeps the dot

- **WHEN** in the desktop app a window has a modified document and its file is replaced by a folder
  of the same name, and the user presses Save
- **THEN** an alert says that the file could not be saved and the title of the window still shows
  the dot

#### Scenario: The edited state of the window follows the dot

- **WHEN** in the desktop app on a platform that has an edited state for a window the user drags a
  Base in a window that has a file, and then presses Save
- **THEN** the edited state of that window is on with the dot and off after the save, and the title
  of the window shows the dot with it and none after the save, on every platform

### Requirement: Closing a modified window asks

When the user closes a window whose document is modified, the shell SHALL ask before closing it,
with a native dialog attached to that window and three answers: Save, Don't Save and Cancel, in the
language of the document of that window (see `i18n`). Save SHALL be the default answer and SHALL run
the Save command of the window — the one the save button and the save shortcut run, which is Save As
when the window has no file — and SHALL close the window only once the file was written: a save
dialog that the user cancels, and a save that fails, SHALL keep the window open, with its document
modified. Don't Save SHALL close the window and write nothing. Cancel, and closing the dialog without
answering, SHALL keep the window, with its document, its history, its file and its dot exactly as
they were. A window whose document is not modified SHALL close at once, with no dialog. Closing a
window SHALL NOT add an undo step, SHALL NOT change the document and SHALL NOT open another window.

#### Scenario: Closing a modified window asks for its changes

- **WHEN** in the desktop app a window has a file, the user drags a Base and closes the window
- **THEN** exactly one dialog with the three answers Save, Don't Save and Cancel is shown, attached
  to that window, no other window is opened, and the window is still open while the dialog waits

#### Scenario: Save in the question writes and closes

- **WHEN** in the desktop app the user closes a modified window of `plan.ttufx` and answers Save
- **THEN** `plan.ttufx` holds the changed document, no save dialog was shown, the window is closed,
  and the other window of the application still shows its own document

#### Scenario: Don't Save in the question closes without writing

- **WHEN** in the desktop app the user closes a modified window of `plan.ttufx` and answers Don't
  Save
- **THEN** the window is closed and `plan.ttufx` still holds the document it had before the changes

#### Scenario: Cancel in the question keeps the window

- **WHEN** in the desktop app the user closes a modified window and answers Cancel
- **THEN** the window is still open, shows its changed document, keeps its file and its history, and
  its title still shows the dot

#### Scenario: Save in the question of a window without a file asks where

- **WHEN** in the desktop app the user closes a modified window that has no file, answers Save, and
  the save dialog answers a path
- **THEN** the save dialog was shown once and the document is written at that path before the window
  closes

#### Scenario: Canceling the save dialog of the question keeps the window

- **WHEN** in the desktop app the user closes a modified window that has no file, answers Save, and
  cancels the save dialog
- **THEN** no file is written, no window is closed, and the document of the window is still modified

#### Scenario: An unmodified window closes without asking

- **WHEN** in the desktop app the user opens a valid file, changes nothing, and closes its window
- **THEN** no dialog is shown and the window is closed

### Requirement: Quitting with modified windows asks for each

When the user quits the application — the Quit entry of the application menu, the File menu on Linux
and Windows, the quit shortcut of the platform, or the quit the system asks for — and at least one
window holds a modified document, the shell SHALL NOT quit at once: it SHALL ask for each modified
window in turn, in the order the windows were opened, with the same question, the same three
answers, the same language and the same effect as closing that window, and SHALL close a window in
the same way. Answering Cancel in any question SHALL stop the whole quit: no further question is
asked, the windows still open stay as they are, those already closed stay closed, and the
application keeps running. When every modified window has been answered, the application SHALL quit. A quit with no modified window SHALL quit at once, with no dialog. No
autosave is added: a window that nobody answered writes nothing.

#### Scenario: Quitting with two modified windows asks for each

- **WHEN** in the desktop app two windows hold modified documents and the user quits the application,
  answering Save to the first question and Don't Save to the second
- **THEN** two dialogs were shown in the order the windows were opened, the file of the first window
  holds its changed document, the file of the second still holds its document from before the
  changes, and the application has quit

#### Scenario: Cancel on a window stops the quit

- **WHEN** in the desktop app two windows hold modified documents and the user quits the application,
  answering Save to the first question and Cancel to the second
- **THEN** the first window was saved and closed, the second window is still open with its changes
  and its dot, and the application is still running

#### Scenario: Quitting without changes asks nothing

- **WHEN** in the desktop app two windows show documents that are not modified and the user quits the
  application
- **THEN** no dialog is shown and the application has quit

# desktop-shell Specification

## Purpose

Defines what the desktop window must keep true so that the editor behaves in it as it does in the browser: the built editor starts with its core, the keyboard and the application menu reach the board, the page cannot reach the system, and the test hook never exists in a release. The seed of this change proves these properties; the shell change builds the rest on them.

## Requirements

### Requirement: The editor runs in a desktop window

The system SHALL open the built editor in a desktop window, with the core loaded and running, from a privileged application protocol and not from the file system. The window SHALL behave as the web page does for pointer gestures. The window SHALL load nothing from the network.

#### Scenario: The built editor starts with its core
- **WHEN** the desktop app starts
- **THEN** one window opens, the board is drawn, the core answers, and the page reports no loading error

#### Scenario: A drag works in the window
- **WHEN** the user presses on a shape of the window and drags it with real mouse events
- **THEN** the shape follows the pointer and ends where it was released, as in the browser

#### Scenario: Nothing is loaded from the network
- **WHEN** the desktop app starts and the board is used
- **THEN** every request of the page is for the application protocol, and none is for a network address

### Requirement: The Edit commands reach the board

The system SHALL provide an application menu with an Edit menu whose Copy, Cut and Paste commands make the page receive the `copy`, `cut` and `paste` events on its document, with the clipboard data of the system, so that the board's clipboard behavior is the same as in the browser (see "clipboard"). The Edit menu SHALL NOT use a native Undo or Redo command, because those would act on the page's text and not on the history of the board.

#### Scenario: Copy and paste from the Edit menu
- **WHEN** a shape is selected, the user chooses Copy then Paste in the Edit menu
- **THEN** the page receives a `copy` event and a `paste` event, and the document holds a copy of the shape

#### Scenario: Cut from the Edit menu
- **WHEN** a shape is selected and the user chooses Cut in the Edit menu
- **THEN** the page receives a `cut` event and the shape is removed, in one undoable step

#### Scenario: Paste does not need a selection
- **WHEN** nothing is selected and the user chooses Copy in the Edit menu
- **THEN** the page still receives the `copy` event, and the clipboard is left as it was

### Requirement: Undo and redo work from the menu and the keyboard

The system SHALL keep undo and redo working through the keyboard (Cmd+Z and Cmd+Shift+Z on macOS, Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y elsewhere) and through the application menu, whatever the platform does with menu accelerators. A menu command SHALL do exactly what the keyboard shortcut does: one gesture is one undoable step, with the same effect on selection and on the editing of a text. The same SHALL hold for Duplicate, Save, Save As and Open: each menu entry SHALL do what its shortcut does, once. Save, Save As and Open SHALL leave no step in the history.

#### Scenario: Undo from the keyboard
- **WHEN** the user moves a shape with a drag, then presses the undo shortcut of the platform
- **THEN** the shape is back where it was, and one step is left to redo

#### Scenario: Redo from the keyboard
- **WHEN** the user has undone a drag and presses the redo shortcut of the platform
- **THEN** the shape is where the drag left it

#### Scenario: Undo and redo from the menu
- **WHEN** the user moves a shape with a drag, then chooses Undo and then Redo in the Edit menu
- **THEN** the shape goes back, then returns to where the drag left it, one step each

#### Scenario: The shortcut is not run twice
- **WHEN** the user presses the undo shortcut once after two drags
- **THEN** exactly one drag is undone

#### Scenario: Duplicate, Save and Open from the keyboard
- **WHEN** the user presses the Duplicate, Save and Open shortcuts of the platform
- **THEN** Duplicate does what its command does in the browser, once; Save and Open each ask the shell for exactly one native dialog (a first Save, with no file yet), and the page shows no file chooser or download of its own

#### Scenario: Save, Save As and Open from the File menu
- **WHEN** the user chooses Save, Save As and Open in the File menu
- **THEN** each does what its shortcut does, once, and the history is unchanged

### Requirement: The page is isolated from the system

The system SHALL run the page without access to Node.js, with context isolation and the renderer sandbox on, and SHALL expose to the page only a small named set of functions through the preload: those of the host adapter (`document-file`) and nothing else. The page SHALL NOT be able to navigate away from the application protocol, open other windows, or obtain a permission such as the camera, the microphone or the location. The page SHALL NOT be able to learn or choose a path of the file system: a file it receives carries a name, bytes and an opaque reference that only the shell understands, and the shell decides where a file is read or written, from the dialogs the user answers. There are two exceptions, both only shown to the user: the answer of the install of the agent skill (see "The host adapter installs the agent skill") carries the path of the folder the shell wrote, and the state of the live mode (see "The host adapter carries the live mode") carries the configuration of `agent-mcp`, which holds the path of `ttufx` and of the socket; the page still cannot choose a path. The shell SHALL ignore a call that does not come from its own page, or whose arguments are not of the expected kind and size.

#### Scenario: The page has no Node.js
- **WHEN** the page reads `require`, `process` and `module`
- **THEN** none is defined

#### Scenario: The preload exposes only its named API
- **WHEN** the page lists what the preload exposed
- **THEN** it finds exactly the documented functions (the host adapter's) and nothing else, and the object is frozen

#### Scenario: The window cannot leave the application
- **WHEN** the page tries to navigate to a web address, or to open a new window
- **THEN** nothing happens: the window still shows the editor and no other window exists

#### Scenario: The page never receives a path
- **WHEN** the user opens a file through the native dialog and saves it in place, and the page reads every value it was given
- **THEN** none contains the path or the folder of the file: the name is the file name alone, and the reference is not a path

#### Scenario: A malformed call is ignored
- **WHEN** the page calls a preload function with arguments of the wrong kind (bytes that are not bytes, an unknown save mode, an address that is not a string, bytes over the size limit)
- **THEN** the call fails or does nothing, no dialog is shown and no file is written

### Requirement: The test hook never exists in a release

The system SHALL offer the page's test hook (`window.__e2e`) only when the app is not packaged and the launch asks for it. A normal start, and any packaged build, SHALL have no hook.

#### Scenario: A normal start has no hook
- **WHEN** the desktop app starts without the test launch setting
- **THEN** `window.__e2e` is not defined

#### Scenario: The test launch setting gives the hook
- **WHEN** the unpackaged app starts with the test launch setting
- **THEN** `window.__e2e` is defined and ready

### Requirement: Save and Open use the native dialogs of the shell

The system SHALL show, for Save (when the window has no file yet), Save As and Open, the native save and open dialogs of the operating system, attached to the window that asked, and SHALL offer `.ttufx` files in them. A path that is chosen without the extension `.ttufx` SHALL get it. A file SHALL be written in a way that leaves the previous file intact when the write fails. A dialog that is canceled SHALL change nothing.

#### Scenario: The dialogs offer .ttufx files
- **WHEN** the user chooses Open, and then Save As, with the dialogs stubbed
- **THEN** the open dialog and the save dialog are each shown once, with a filter for the extension `ttufx`, and the save dialog suggests the name of the document

#### Scenario: A name without the extension gets it
- **WHEN** the user saves and the dialog answers a path whose name is `plan`
- **THEN** the file is written as `plan.ttufx`, and the window is named `plan.ttufx`

#### Scenario: A canceled dialog changes nothing
- **WHEN** the user chooses Save As or Open and cancels the dialog
- **THEN** no file is written, no window is opened, and the document, its history and the name of its file are as they were

### Requirement: The File menu starts a new document

The system SHALL put a New command at the top of the File menu of the desktop app, before Open, with the accelerator `CmdOrCtrl+N` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the window, so New has one path and never opens two windows. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "New" in English and "Nouveau" in French, like the other entries of the menu. The window it opens SHALL be a real application window, to which the shell hands no document and no file: it starts on the starting board of `starter-board`, the shell shows no native dialog for it, it is never blocked, and the window where the user asked stays as it is. Under the test hook, a window the shell opens without a document starts blank, and the New window follows that rule.

#### Scenario: New from the File menu opens a window

- **WHEN** in the desktop app the user chooses New in the File menu
- **THEN** a second application window opens on exactly one Strongly Aligned Base, no native dialog is shown, and the first window still shows its own document

#### Scenario: The File menu shows the accelerator of New

- **WHEN** the application menu is read
- **THEN** the first item of the File menu is New, it shows `CmdOrCtrl+N`, and it does not register its accelerator

#### Scenario: The French File menu names New

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the first entry of the File menu is written "Nouveau"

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
- **THEN** the window holds the starting document of `starter-board`, one Strongly Aligned Base, and its title is the name of the application

#### Scenario: The title names the file
- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the save

### Requirement: Links open outside the application

The system SHALL open an address that a text holds in the system's own application (the browser or the mail client), when the user presses the accelerator key on the link, and SHALL open no address whose scheme is not `http`, `https` or `mailto`, whatever asks. The scheme SHALL be checked again by the shell, because the page is not trusted to check it. No application window SHALL be opened for a link.

#### Scenario: A link opens outside
- **WHEN** the user presses the accelerator key on a link of a text
- **THEN** the shell asks the system to open that address once, and no other window of the application exists

#### Scenario: Another scheme is refused by the shell
- **WHEN** the page asks the shell to open an address with the scheme `file`, `javascript`, `ftp` or an unknown one
- **THEN** nothing is opened

### Requirement: Group and Ungroup reach the board from the Edit menu

The system SHALL add a Group command and an Ungroup command to the Edit menu of the desktop app, after Duplicate, with their accelerators shown and not registered, in the pattern of Undo and Redo (`electron/menu-template.ts`, with its test): the key goes to the page and the page's own handler runs, so a command has one path and never runs twice. The menu SHALL write them in French when the focused window records French and in English otherwise, like the other entries (see "The menu follows the language of the document of the focused window, English by default"). Choosing one with the mouse SHALL press its key in the focused window, so that it does exactly what the shortcut does, once, and each is one undoable step of the history of the board. While a shape is open for editing, the two commands belong to its text as the keys do.

#### Scenario: Group and Ungroup from the Edit menu
- **WHEN** two Crew bars are selected, the user chooses Group in the Edit menu, then chooses Ungroup
- **THEN** the two bars belong to one group after Group, the group is gone after Ungroup, and the history holds two steps

#### Scenario: The menu shows the accelerators of Group and Ungroup
- **WHEN** the application menu is read
- **THEN** the Group item shows `CmdOrCtrl+G` and does not register its accelerator, and the Ungroup item shows `Shift+CmdOrCtrl+G` and does not register its accelerator

#### Scenario: The French menu names Group and Ungroup
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two Edit menu entries are written "Grouper" and "Dégrouper"

#### Scenario: A group command from the menu is one undo step
- **WHEN** the user chooses Group in the Edit menu for two selected bars and then presses undo once
- **THEN** the document holds no group and the two bars are free again

### Requirement: Select All reaches the board from the Edit menu

The system SHALL add a Select All command to the Edit menu of the desktop app, after Paste and before the separator that precedes Duplicate, with the accelerator `CmdOrCtrl+A` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler selects every shape (see "Selecting every shape with the keyboard" in `board-interaction`), so the command has one path and never runs twice. Choosing the entry with the mouse SHALL press its key in the focused window, and it SHALL do exactly what the shortcut does, once, without adding an undo step. The entry SHALL be written "Select All" in English and "Tout sélectionner" in French, like the other entries of the menu, with the same rule of language as the page (`i18n`). While a shape is open for editing, the command SHALL belong to its text, as the key does.

#### Scenario: Select All from the Edit menu selects every shape

- **WHEN** in the desktop app the document holds two Bases and the user chooses Select All in the Edit menu
- **THEN** both Bases are selected and the history holds no step

#### Scenario: The menu shows the accelerator of Select All

- **WHEN** the application menu is read
- **THEN** the Select All item shows `CmdOrCtrl+A`, does not register its accelerator, and comes after Paste in the Edit menu

#### Scenario: The French Edit menu names Select All

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the entry is written "Tout sélectionner"

### Requirement: The Help menu opens the Help dialog

The system SHALL give the application menu a **Help menu**, last in the menu bar on every platform,
which holds one entry today. The entry SHALL be written "Help" in English and "Aide" in French, with
the same rule of language as the rest of the menu: English for a window whose document records no
language, and the menu of each window follows the language of its own window afterwards. Choosing the entry SHALL open the
Help dialog of `help-dialog` in the focused window, exactly as the Help button and the `?` key do,
once: in the pattern of the other commands (`electron/menu-template.ts`, with its test) the entry
SHALL send the `?` key to the page of the focused window, whose own handler opens the dialog, so the
command has one path and can never open two dialogs. The entry SHALL show no accelerator and SHALL
register none, since the `?` key is a character and not a combination. Choosing it SHALL open no
application window, SHALL leave the document, the selection and the history as they were, and SHALL
add no undo step.

#### Scenario: Help from the menu opens the dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu
- **THEN** the Help dialog opens on the Shortcuts tab in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The Help menu is the last menu of the bar

- **WHEN** the application menu is read
- **THEN** a Help menu is the last menu of the bar, it holds one entry named "Help", and that entry shows no accelerator

#### Scenario: The French menu names Help

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the last menu of the bar is named "Aide" and its entry is written "Aide"

#### Scenario: The dialog of the menu is one dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu twice
- **THEN** exactly one Help dialog is open in the window, and it stays on the tab it was showing

### Requirement: The document title reaches the window title

The system SHALL give the page one function of the host adapter to name the title of its document,
and nothing else: the page sends the title of the document as a text, or nothing when the document
has none, and the shell SHALL remember it for the window that asked. The shell SHALL write the title
of that window as the title of the document, then the name of the application, joined by " - ", when
the document has a title; and otherwise as the name of its file, then the name of the application,
which is the title the window had before this change (`electron/window.ts`, with its test). A window
with neither a document title nor a file SHALL be named the application, as before. A save SHALL NOT
drop the title of the document from the title of the window. A call whose argument is neither `null`
nor a text of at most 200 characters, and a call that does not come from the page of the
application, SHALL be ignored, as every call of the preload is (`electron/ipc.ts`). The page SHALL
never learn or send a path of the file system.

#### Scenario: Desktop: the window title follows the document title
- **WHEN** in the desktop app the user sets the Title to "Plan 2027" in the Properties dialog and presses Apply
- **THEN** the title of that window is "Plan 2027 - TimeToUnfix", no other window is opened, and the document and the history are unchanged

#### Scenario: Desktop: an opened file names its window after its title
- **WHEN** in the desktop app the user opens a file whose manifest names the title "Plan 2027"
- **THEN** the title of the new window is "Plan 2027 - TimeToUnfix"

#### Scenario: Desktop: a save keeps the document title
- **WHEN** in the desktop app the window has the file `plan.ttufx` and the document the title "Plan 2027", and the user presses Save
- **THEN** the document is written into `plan.ttufx`, no dialog is shown, and the title of the window is still "Plan 2027 - TimeToUnfix"

#### Scenario: Desktop: removing the title restores the file name
- **WHEN** in the desktop app the window has the file `plan.ttufx` and the document the title "Plan 2027", and the user erases the Title in the Properties dialog and presses Apply
- **THEN** the title of the window is "plan.ttufx - TimeToUnfix"

#### Scenario: Desktop: the shell ignores a title it cannot use
- **WHEN** the page of the desktop app sends a number, and then a text of 201 characters, as the title of its document
- **THEN** the title of the window does not change and no error reaches the user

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
document title reaches the window title") — so that the two states are `• Plan 2027 - TimeToUnfix`
and `Plan 2027 - TimeToUnfix`. On macOS the shell SHALL also set the document-edited state of the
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
- **THEN** the title of that window is `• plan.ttufx - TimeToUnfix`, and the window where the user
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
application keeps running. When every modified window has been answered, the application SHALL quit.
A quit with no modified window SHALL quit at once, with no dialog. No autosave is added: a window
that nobody answered writes nothing.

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

### Requirement: The application receives the files of the system

The system SHALL receive the path of a document from the system, on every platform where the package
declares the `.ttufx` type (see `desktop-packaging`): through the `open-file` event on macOS, which
the shell SHALL also honour when it arrives before the application is ready, and through the first
launch argument that names a `.ttufx` file on Windows and Linux. The application SHALL hold a single
instance: a second launch SHALL hand the files of its own launch arguments to the running instance
through the second-instance notification and SHALL end without showing a window, so that one document
never gets two copies of the application. A launch with no file SHALL open one window, exactly as
before this change. Every path received this way SHALL be opened by the rule of "A file handed to the
application opens in a window", SHALL show no native file dialog, and SHALL change no other window,
no document and no history.

#### Scenario: A launch argument opens the file

- **WHEN** the desktop app is started with the path of a valid `.ttufx` file as its launch argument
- **THEN** one window shows the document of that file, its title names the file, and no native dialog is shown

#### Scenario: An open-file event opens the file

- **WHEN** the running application is handed the path of a valid `.ttufx` file through the `open-file` event of the system
- **THEN** a window shows the document of that file, and no other window changes its document

#### Scenario: A file handed before the start is opened once

- **WHEN** the system hands the path of a valid `.ttufx` file before the application is ready
- **THEN** exactly one window on that document opens once the application is ready, and the file is not opened a second time

#### Scenario: A second launch opens its file in the running instance

- **WHEN** the application is running with one window, and a second launch of the application is started with the path of a valid `.ttufx` file
- **THEN** a window of the running instance shows that document, and the second launch shows no window and has ended

#### Scenario: A launch with no file opens one window

- **WHEN** the desktop app is started with no file
- **THEN** exactly one window is open, as before this change

### Requirement: A file handed to the application opens in a window

The shell SHALL open a path it is handed — by the system, or by an entry of the recent files — with
the rules of the Open command: a file that an open window already holds SHALL open no second window,
SHALL bring that window to the front and restore it first when it is minimized (see "A file is open
in at most one window"), and every other valid file SHALL open its own window. When the application
has exactly one window, and that window was opened for no document, holds no file and its page
reports no modification — a window that is blank and untouched — the shell SHALL hand the document
to that same window instead of opening a second one; a window that holds a document, a saved or
modified one, SHALL NOT be replaced. The path SHALL be checked before any window opens: a path that
does not exist, a file that cannot be read and a file over the size limit SHALL open no window and
SHALL be reported in one native message, attached to the focused window when there is one, in the
language of that window (see `i18n`): the message SHALL say whether the file no longer exists or
could not be opened. A path chosen in the recent files SHALL also leave their list (see
`document-file`). A file that is read but is not a valid document SHALL open its window, which shows
the refusal of `document-file`, and SHALL leave the other windows as they are. Opening a file this
way SHALL NOT show a file chooser, SHALL NOT change an existing document, its history or its
selection, SHALL NOT add an undo step, and SHALL put the file at the top of the recent files.

#### Scenario: The only blank window takes the file

- **WHEN** the application has one window that was opened for no document and that nobody changed, and it is handed the path of a valid `.ttufx` file
- **THEN** the application still has one window, and that window shows the document of the file and goes by its name

#### Scenario: A window that holds a document is not replaced

- **WHEN** the application has one window that shows the document of a file, and it is handed the path of another valid `.ttufx` file
- **THEN** a second window shows the second document, and the first window still shows its own document

#### Scenario: A modified window is not replaced

- **WHEN** the application has one window whose document was changed since it was opened, and it is handed the path of a valid `.ttufx` file
- **THEN** a second window shows the document of that file, and the first window still shows its changed document

#### Scenario: A file already open comes to the front

- **WHEN** a window of the application shows `plan.ttufx` and the application is handed the path of `plan.ttufx` again
- **THEN** no second window on that file is opened, that window has the focus and is restored if it was minimized, and no other document changes

#### Scenario: A path that cannot be read opens no window

- **WHEN** the application is handed the path of a file that does not exist
- **THEN** no window is opened by it, the windows that exist are unchanged, and one message says in the language of the window that the file no longer exists

#### Scenario: The window of an invalid file says why

- **WHEN** the application is handed the path of a file that is not a valid document
- **THEN** a window opens on that file and says there that it is not a valid document, and the windows that exist are unchanged

### Requirement: The File menu opens the recent files

The File menu SHALL hold an **Open Recent** submenu after Open and before Save, which lists the
files that `document-file` remembers, most recent first, each written as the name of its file, then a
separator and a **Clear menu** entry; the clear entry SHALL be disabled while the list is empty.
Choosing an entry SHALL do what a file handed to the application does (see "A file handed to the
application opens in a window"): it SHALL follow the same path as Open, so a file another window
holds focuses that window, the only blank untouched window takes the document, and a file that no
longer exists is reported and removed from the list. **Clear menu** SHALL empty the submenu and the
list of the shell, and SHALL change nothing else: no window, no document, no file and no undo step.
The submenu SHALL be written in the language of the focused window (see `i18n`), and it SHALL be
rebuilt when the list changes and when the focused window changes, so that a file just opened or
saved appears at once and two windows of two languages show the submenu in their own words in turn.

#### Scenario: Open Recent lists the file of an Open

- **WHEN** in the desktop app the user opens `plan.ttufx` through the Open dialog
- **THEN** the Open Recent submenu of the File menu holds one entry, written `plan.ttufx`, and it comes after Open and before Save

#### Scenario: Open Recent lists the file of a Save

- **WHEN** in the desktop app the user saves a new document as `plan.ttufx`, then changes it and saves it as `other.ttufx`
- **THEN** the Open Recent submenu holds `other.ttufx` first and `plan.ttufx` second

#### Scenario: Choosing a recent file opens it

- **WHEN** the user chooses an entry of the Open Recent submenu whose file exists
- **THEN** a window shows the document of that file, no native dialog is shown, and the entry stays first in the submenu

#### Scenario: A recent file that is already open focuses its window

- **WHEN** a window of the application shows `plan.ttufx` and the user chooses its entry in the Open Recent submenu of another window
- **THEN** no second window on that file is opened, the window that shows it has the focus, and the document of the window where the user chose is unchanged

#### Scenario: A recent file that no longer exists is removed with a message

- **WHEN** the file of an entry of the Open Recent submenu is deleted, and the user chooses that entry
- **THEN** one message says that the file no longer exists, no window is opened, and the entry is gone from the submenu

#### Scenario: Clear menu empties the recent files

- **WHEN** the Open Recent submenu holds files and the user chooses Clear menu
- **THEN** the submenu holds no file, its clear entry is disabled, and no window is opened, no document changes and no file is written

### Requirement: The application outlives its windows on macOS

On macOS the shell SHALL keep the application running when its last window closes, so that the menu
bar still answers, and it SHALL open a blank window — by the rule of a window opened without a
document (`starter-board`, or the blank window of the test hook) — when the user activates the
application with no window, as a click on its Dock icon does. The **New** command SHALL work with no
window: choosing it SHALL open a window on the starting board, exactly as it does with a window open.
A file handed to the application with no window SHALL open in a new window (see "A file handed to the
application opens in a window"), and an entry of the recent files SHALL too. Quitting SHALL still
work with no window, and SHALL quit at once when no document is modified. On Windows and Linux the
application SHALL still quit when its last window closes. Closing the last window SHALL NOT write a
file, SHALL NOT add an undo step and SHALL NOT change the document of that window, which the question
of "Closing a modified window asks" already protects.

#### Scenario: macOS: the last window closed keeps the application running

- **WHEN** in the desktop app on macOS the user closes the only window, whose document is not modified
- **THEN** no dialog is shown, the window is closed, and the application is still running with no window

#### Scenario: macOS: a Dock click opens a blank window

- **WHEN** the desktop app on macOS has no window and the system activates the application
- **THEN** one window opens, on the starting board (exactly one Strongly Aligned Base, in view) or blank under the test hook, and its title is the name of the application

#### Scenario: macOS: New works with no window

- **WHEN** the desktop app on macOS has no window and the user chooses New in the File menu
- **THEN** one window opens on exactly one Strongly Aligned Base, and no native dialog is shown

#### Scenario: macOS: a recent file opens with no window

- **WHEN** the desktop app on macOS has no window and the user chooses an entry of the Open Recent submenu
- **THEN** one window opens on the document of that file, and the application still holds one window

#### Scenario: Windows and Linux quit with the last window

- **WHEN** in the desktop app on Windows or on Linux the user closes the only window, whose document is not modified
- **THEN** the application has quit

### Requirement: Import image uses the native open dialog of the shell

The system SHALL show, for the Import image command (see `image-import`), the native open dialog of the operating system, attached to the window that asked, with a filter for the extensions `jpg`, `jpeg`, `png` and `svg` and with the selection of several files allowed. The shell SHALL read the chosen files itself and SHALL give the page, for each, its name (the file name alone) and its bytes, and nothing else: no path, no folder, no reference to the file system, as for Open (see "The page is isolated from the system"). The shell SHALL NOT read into memory a file larger than 20 MiB (20 971 520 bytes): for such a file it SHALL give the page the name and the information that the file is too large, so that the page refuses it with its message. A file that cannot be read when the shell opens it SHALL be reported to the page as a file that cannot be read, and SHALL NOT stop the other files of the same selection. A dialog that is canceled SHALL change nothing. The shell SHALL ignore a call to this function that does not come from its own page.

#### Scenario: The dialog offers images and several files
- **WHEN** the user presses the Import image button with the dialogs stubbed
- **THEN** the open dialog is shown once, attached to the window, with a filter for `jpg`, `jpeg`, `png` and `svg`, and it allows several files to be chosen

#### Scenario: The chosen files become images
- **WHEN** the user presses the Import image button and the dialog answers the paths of a PNG and a JPEG
- **THEN** two images are added to the document of the window that asked and the other windows are unchanged

#### Scenario: A canceled dialog changes nothing
- **WHEN** the user presses the Import image button and cancels the dialog
- **THEN** no shape is added, the history holds no new step and no alert is shown

#### Scenario: The page never receives a path
- **WHEN** the user imports a PNG through the dialog and the page reads every value it was given
- **THEN** none contains the path or the folder of the file: the name is the file name alone

#### Scenario: A file over 20 MiB is not read into the page
- **WHEN** the dialog answers the path of a file of 20 MiB plus one byte
- **THEN** the page is given the name of the file and the information that it is too large, and no bytes of the file, and an alert says that the file is too large

#### Scenario: A file that cannot be read is reported
- **WHEN** the dialog answers a path that no longer exists
- **THEN** an alert says that the file is not a supported image that can be read, and no shape is added

#### Scenario: A malformed call is ignored
- **WHEN** the page calls the import function with arguments of the wrong kind
- **THEN** the call fails or does nothing, and no dialog is shown

### Requirement: The page may show images from its own blobs and from nowhere else

The system SHALL allow the page of the desktop app to load an image from a `blob:` address that the page itself created, so that an imported picture can be drawn, and SHALL NOT widen the Content Security Policy in any other way: images from a web address, from a `data:` address and from a file stay blocked, as does every other kind of resource that the policy blocks today. An imported SVG SHALL be shown as an image under this policy, and SHALL NOT be able to load a resource of its own.

#### Scenario: An imported picture is drawn under the policy
- **WHEN** the user imports a PNG and an SVG in the desktop app
- **THEN** both pictures are loaded and drawn, and the page reports no policy violation

#### Scenario: Other image sources stay blocked
- **WHEN** the page tries to load an image from a web address, from a `data:` address and from a `file:` address
- **THEN** none of the three loads and each is reported as a policy violation

#### Scenario: The policy is widened for images only
- **WHEN** the Content Security Policy of the page is read
- **THEN** its image directive lists `'self'` and `blob:` and every other directive is as it was before this change

### Requirement: The Edit menu pastes what the application did not copy

The system SHALL make the Paste command of the Edit menu paste a picture or a text that the application did not copy, as the paste shortcut does (see "Pasting what this application did not copy" in `clipboard` and "A picture on the system clipboard is pasted as an image" in `image-import`): the page SHALL receive the `paste` event with the data of the system clipboard, including the picture files it holds, so that the same rules apply in the desktop app as in the browser, and the page SHALL read no path and no file system reference to do so (see "The page is isolated from the system"). The menu SHALL stay as "The Edit commands reach the board" states it, with no new item and no native Undo or Redo. A paste from the menu with a text open for editing SHALL belong to the text, and the menu SHALL paste nothing in the laser mode. The Paste item SHALL need no selection and SHALL act on the window that has the focus only.

#### Scenario: A picture on the system clipboard is pasted from the Edit menu
- **WHEN** the system clipboard holds an image written by the shell (not a stub) and the user chooses Paste in the Edit menu
- **THEN** one image is added to the document of the focused window, with the size of the picture, and the other windows are unchanged

#### Scenario: A picture pasted from the menu is centered on the view without a pointer
- **WHEN** the pointer has not been over the board of the window, the system clipboard holds an image, and the user chooses Paste in the Edit menu
- **THEN** the center of the new image is the center of the visible board

#### Scenario: A text on the system clipboard is pasted from the Edit menu
- **WHEN** the system clipboard holds the text "Plan" and the user chooses Paste in the Edit menu
- **THEN** one free Text "Plan" is added to the document of the focused window

#### Scenario: The application's own copy still pastes shapes from the menu
- **WHEN** a Crew bar is selected, the user chooses Copy then Paste in the Edit menu
- **THEN** the document holds a second Crew bar and no free Text

#### Scenario: A paste from the menu while a text is open belongs to the text
- **WHEN** a post-it is open for editing, the system clipboard holds an image and the user chooses Paste in the Edit menu
- **THEN** no image is added to the document

#### Scenario: The page never receives a path with a pasted picture
- **WHEN** the user pastes an image from the menu and the page reads every value of the paste event
- **THEN** none of them contains a path or a folder

### Requirement: Export uses the native save dialog of the shell

The system SHALL show, for an export (see `export`), the native save dialog of the operating system, attached to the window that asked, with a filter for the extension of the chosen format (`svg` or `png`) and the name that the page suggests (the title of the document, else the name of the saved file without its extension, else `TimeToUnfix`, see `export`), and SHALL write the bytes that the page gives it into the file that the user chooses. The page SHALL give the shell the bytes of the file, a format (`svg` or `png`) and a suggested name, and nothing else; the shell SHALL NOT read a file, SHALL NOT interpret or alter the bytes, and SHALL give the page back the name of the file that was written, the file name alone, and no path, no folder and no reference to the file system, as for Save (see "The page is isolated from the system"). A path that is chosen without the extension of the format SHALL get it. A file SHALL be written in a way that leaves a previous file of the same name intact when the write fails. An export SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. A dialog that is canceled SHALL write nothing and change nothing. The shell SHALL ignore a call that does not come from its own page, SHALL ignore a call whose arguments are of the wrong kind, a format other than `svg` and `png` or a suggested name that is not a file name alone, and SHALL write no file larger than 512 MiB (536 870 912 bytes): such a call fails and writes nothing. The dialog title and the names of the two filters SHALL follow the language of the window (see `i18n`).

#### Scenario: The dialog offers the chosen format
- **WHEN** in the desktop app the user confirms the Export dialog with the format PNG and then with the format SVG, with the dialogs stubbed
- **THEN** the save dialog is shown once each time, attached to the window, with a filter for the extension `png` the first time and `svg` the second time, and it suggests the same base name with that extension each time

#### Scenario: Desktop: the dialog suggests the title
- **WHEN** in the desktop app the title of the document is "Plan 2027", the window holds `workshop.ttufx`, and the user confirms the Export dialog with the format SVG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `Plan 2027.svg`

#### Scenario: Desktop: the dialog suggests the saved file when there is no title
- **WHEN** in the desktop app the document has no title, the window holds `workshop.ttufx`, and the user confirms the Export dialog with the format PNG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `workshop.png`

#### Scenario: Desktop: a document never saved suggests TimeToUnfix
- **WHEN** in the desktop app a new window holds an untitled document that was never saved, and the user confirms the Export dialog with the format SVG, with the dialogs stubbed
- **THEN** the save dialog suggests the name `TimeToUnfix.svg`

#### Scenario: The shell writes the bytes the page built
- **WHEN** in the desktop app the user exports an SVG and the dialog answers a path
- **THEN** the file at that path holds exactly the bytes of the SVG that the page built, and it parses as XML

#### Scenario: A name without the extension gets it
- **WHEN** the user exports a PNG and the dialog answers a path whose name is `slide`
- **THEN** the file is written as `slide.png`

#### Scenario: The page never receives a path from an export
- **WHEN** the user exports an SVG and the page reads every value the host gave it
- **THEN** none contains the path or the folder of the file, and the name is the file name alone

#### Scenario: A canceled dialog writes nothing
- **WHEN** the user confirms the Export dialog and cancels the native dialog
- **THEN** no file is written, no window is opened, and the document, its history and the name of its file are as they were

#### Scenario: A write that fails leaves the previous file
- **WHEN** a file of the chosen name exists, the write of the export fails, and the page reports the failure
- **THEN** the previous file is intact and an alert says that the file could not be written

#### Scenario: A malformed call is ignored
- **WHEN** the page calls the export function with a format `pdf`, with a suggested name that holds a folder, or with bytes of the wrong kind
- **THEN** the call fails or does nothing, no dialog is shown and no file is written

#### Scenario: The sender is checked
- **WHEN** a frame that is not the page of the application calls the export function
- **THEN** the call is ignored, no dialog is shown and no file is written

### Requirement: The File menu opens the Export dialog

The system SHALL put an **Export** command in the File menu of the desktop app, immediately after Save As, with the accelerator `CmdOrCtrl+Shift+X` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the dialog, so the command has one path and never opens two dialogs. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "Export" in English and "Exporter" in French, with the same rule of language as the rest of the menu. The shell has no knowledge of the content of the document, so the entry stays enabled whatever the document holds, and the page decides with the rule of the Export button (see "The Export button and its shortcut open the Export dialog from any page" in `export`): on a document where no page holds a shape other than frames the page SHALL ignore the key, and on an empty page of a document whose another page holds such a shape the key SHALL open the dialog on that page (see "The Export dialog opened on an empty page exports the other pages" in `export`). Choosing it SHALL open no application window, SHALL change nothing in the document, the current page, the selection or the history, and SHALL add no undo step.

#### Scenario: Export from the File menu opens the dialog
- **WHEN** in the desktop app a window holds a Crew bar and the user chooses Export in the File menu
- **THEN** the Export dialog opens in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The File menu shows Export after Save As
- **WHEN** the application menu is read
- **THEN** the item that follows Save As in the File menu is Export, it shows `CmdOrCtrl+Shift+X`, and it does not register its accelerator

#### Scenario: The French File menu names Export
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the entry of the File menu is written "Exporter"

#### Scenario: The menu entry opens one dialog
- **WHEN** in the desktop app the user chooses Export in the File menu twice
- **THEN** exactly one Export dialog is open in the window

#### Scenario: The menu entry on an empty document does nothing
- **WHEN** in the desktop app the focused window holds no shape and the user chooses Export in the File menu
- **THEN** no dialog opens and no window is created

#### Scenario: The menu entry on an empty page opens the dialog
- **WHEN** in the desktop app the focused window holds a document whose first page holds a Crew bar and whose second page, empty, is current, and the user chooses Export in the File menu
- **THEN** the Export dialog opens in the focused window and shows the message "Nothing to export", the second page is still current, no other application window exists, and the document and the history are unchanged

### Requirement: Exporting widens no policy of the page

The system SHALL NOT widen the Content Security Policy of the page for the export: the policy SHALL be the one that "The page may show images from its own blobs and from nowhere else" states, with the directives it has before this change. The export of an SVG and the rasterization of a PNG SHALL work under that policy in the desktop app, with the fonts and the pictures embedded in the file itself, and SHALL load nothing from the network, from a `data:` address of the page or from a file.

#### Scenario: The policy is as it was
- **WHEN** the Content Security Policy of the page is read after this change
- **THEN** its image directive still lists `'self'` and `blob:` only, its font directive lists `'self'` only, and every other directive is as before this change

#### Scenario: A PNG is exported under the policy
- **WHEN** in the desktop app the user exports a PNG of a document with a Post-it in the font Lora and an imported image
- **THEN** a file is written, it decodes as a PNG, the text is drawn in Lora in it, the picture is drawn in it, and the page reports no policy violation

### Requirement: The application is called TimeToUnfix

The system SHALL call the product **TimeToUnfix**, written that way (one word), wherever the shell
shows its name: the title of a window that has no document title and no file (see "The document
title reaches the window title"), the first menu of the application menu on macOS and its About,
Hide and Quit entries, and the name that the application reports (`app.name`). The shell SHALL
set that name with `app.setName` before the application is ready, in the packaged app and in the
unpackaged one, and the menu SHALL be built from the name the application reports, so that the
words of the menu never disagree with it. On macOS the application, which outlives its windows
(see "The application outlives its windows on macOS"), SHALL be called TimeToUnfix in the Dock, in
the menu bar, in the application switcher and in Activity Monitor, with a window open and with
none, in the packaged app and in the development launch (`npm run dev:desktop`, and the desktop
smoke `npm run test:desktop`). macOS takes these names from two places: the menu bar and the
application switcher show the name LaunchServices registers for the bundle (its bundle name),
and the Dock labels a running application by the file name of the bundle it was started from.
The development launch SHALL get both from a step that names the Electron bundle in
`node_modules`: it patches the bundle name of that bundle, and it gives the bundle a second path
whose last component is `TimeToUnfix.app`, leaving the files of the Electron package themselves
(the bundle `Electron.app` and the file that tells the package where its executable is) as they
are. The development launch and the desktop smoke SHALL start Electron through that second path
on macOS, and SHALL start Electron as the Electron package gives it when that path does not exist
and on any other system. The step is idempotent (a second run changes nothing), does nothing on a
system other than macOS, tolerates the absence of the Electron binary (it downloads it when it
can, and otherwise leaves the launch as it was and says so, without failing), and leaves no file
under version control changed. The name of the application SHALL NOT change the name of the
document (`.ttufx`), the application protocol (`app://`) or the application id. The word "unFIX"
SHALL stay in every place where it names the organization model.

#### Scenario: The application reports its name
- **WHEN** the desktop app starts
- **THEN** the application reports the name `TimeToUnfix`, in the unpackaged launch of the desktop smoke as in the packaged app

#### Scenario: A window without a document is named after the product
- **WHEN** in the desktop app a window shows a new document that has no title and no file
- **THEN** the title of that window is `TimeToUnfix`, and the title of the page of the web build is `TimeToUnfix` as well

#### Scenario: The menu carries the name the application reports
- **WHEN** the desktop app, whose `app.name` is replaced by `TimeToUnfix` for the check, builds its application menu for macOS
- **THEN** the first menu is labeled `TimeToUnfix`, its About entry is labeled `About TimeToUnfix`, and no label of the menu holds another product name

#### Scenario: macOS: the first menu of the running application is TimeToUnfix
- **WHEN** in the desktop app on macOS the application menu is read, with a window open and then with the last window closed
- **THEN** the first menu is labeled `TimeToUnfix` both times

#### Scenario: macOS: the system names the development launch TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, in a graphical login session (the only kind of session in which the system registers a running application and reports its name; outside one there is no name to read, and the check is reported as skipped with that reason, never as passed)
- **THEN** the name that the system reports for the running application (the name of its bundle as LaunchServices knows it, the one the menu bar and the application switcher show) is `TimeToUnfix`, and not `Electron`, whatever the format in which the system tool of the running macOS version writes it

#### Scenario: macOS: the development launch starts from a bundle named TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, in a graphical login session (outside one the check is reported as skipped with the same reason as above, never as passed)
- **THEN** the bundle path that the system reports for the running application ends with `/TimeToUnfix.app`, and not with `/Electron.app`

#### Scenario: macOS: the Dock names the development launch TimeToUnfix
- **WHEN** the desktop app is started on macOS from the development launch, with the OS-level checks enabled (`TTUFX_OS_KEYS=1`, the terminal holding the Accessibility permission; otherwise the check is reported as skipped with that reason), and the labels of the Dock tiles are read before the start and while the app runs
- **THEN** while the app runs the Dock holds one more tile labeled `TimeToUnfix` than before the start, and no more tiles labeled `Electron` than before the start

#### Scenario: The naming step changes only the name and can be repeated
- **WHEN** the naming step runs twice on the information file of a macOS Electron bundle, and on a folder with no Electron binary
- **THEN** after the first run the display name and the bundle name of the file are `TimeToUnfix` and every other entry is as it was, the second run leaves the file byte for byte as the first run left it, and on the folder with no binary it ends without an error and without creating a file

#### Scenario: The naming step gives the development bundle a path named TimeToUnfix
- **WHEN** the naming step runs twice on macOS on a repository whose Electron package holds the bundle `Electron.app`
- **THEN** after the first run `TimeToUnfix.app` exists beside `Electron.app` and leads to it through a relative link, `Electron.app` is still a folder and the file that tells the Electron package where its executable is reads as before, and the second run reports no change and leaves the link as the first run left it

#### Scenario: The development launch starts through the named bundle
- **WHEN** the executable of the development launch is chosen on macOS with the path `TimeToUnfix.app` present, on macOS without it, and on Windows and on Linux
- **THEN** on macOS with the path it is the Electron executable inside `TimeToUnfix.app`, and in the other cases it is the executable the Electron package gives, and the launch passes it the application folder and the arguments it was given, in that order

#### Scenario: The naming step touches nothing off macOS
- **WHEN** the naming step runs on Windows or on Linux
- **THEN** it ends without an error, changes no file and creates no `TimeToUnfix.app`

### Requirement: The View menu holds a Language submenu

The system SHALL give the application menu a **View menu**, between the Edit menu and the Window
menu, in every build, packaged or not. It SHALL be written "View" in English and "Affichage" in
French, with the same rule of language as the rest of the menu (see "The menu follows the language
of the document of the focused window, English by default"). Its first entry SHALL be a **Language** submenu, written
"Language" in English and "Langue" in French, holding two radio items: **English** and
**Français**, each written in its own language whatever the language of the menu (see `i18n`). The
checked item SHALL be the language of the window that has the focus, that is the language that its
document records and, when it records none, English (see `i18n`; the locale of the host chooses
nothing), so that the menu always shows the language that the interface uses. The menu is rebuilt
when the focus moves between windows and when the language of the focused window changes (see "The
menu follows the language of the document of the focused window, English by default"), so that it shows the checked
item of the window the user is looking at. Choosing an item SHALL change the language of the
document of the focused window, and of that window only, through the command channel (see "A menu
command with no key reaches the page through a typed command channel"), with the effect that the
language selector of the Properties dialog has (see `document-properties`): the document records
the chosen language (see `document-file`), the interface of the window, the menu, the legend and
the dialogs of the shell are written in it at once and without a reload, and the shapes, the
settings, the selection, the armed tool, the camera and an open text stay exactly as they were.
Choosing a language SHALL NOT be an undo step and SHALL put nothing in the history, SHALL mark the
document modified as every change of its language does (see `undo-redo`), and SHALL open no window.
A language chosen while a modal dialog of the page is open (Properties, Help, Cards) SHALL change
nothing, and the menu SHALL go on showing the language that the window uses. When the application
has no window, which macOS allows, the two items SHALL be disabled. After the Language submenu the
View menu SHALL hold a separator and then the two entries that change the page (see "The View menu
changes the page"). The entry that opens the developer tools SHALL stay in the View menu, after
another separator, in an unpackaged application only, and SHALL be absent from a packaged one.

#### Scenario: The View menu exists in a packaged application
- **WHEN** the application menu of a packaged application is read
- **THEN** a View menu sits between the Edit menu and the Window menu, its first entry is the Language submenu, then come a separator, Previous page and Next page, and it holds no developer tools entry

#### Scenario: The developer tools stay in the unpackaged View menu
- **WHEN** the application menu of an unpackaged application is read
- **THEN** the View menu holds the Language submenu, then a separator, Previous page and Next page, then a separator, then the developer tools entry

#### Scenario: The View menu holds two radio items and checks the current one
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language, and the Language submenu is read
- **THEN** it holds two radio items named "English" and "Français", "English" is checked and "Français" is not, and the View menu and the submenu are written "View" and "Language"

#### Scenario: The items carry their own names
- **WHEN** the Language submenu is read on a host whose locale is French and then on a host whose locale is English
- **THEN** the two items are named "English" and "Français" both times, and only the names of the View menu and of the submenu change

#### Scenario: Choosing a language in the menu changes the document, the interface, the menu and the legend
- **WHEN** in the desktop app on a host whose locale is French a window holds a legend and a Governance Crew, and the user chooses Français in the Language submenu of the View menu
- **THEN** the document of the window records `fr`, the interface of the window is in French, the menu entries are written in French with "Français" checked, the legend reads "Légende" and "Crew gouvernance", and no other application window exists

#### Scenario: Choosing a language in the menu leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed, the camera has moved and a Governance Crew is open for editing, and the user chooses the other language in the menu
- **THEN** the selection, the armed tool, the camera, the shapes, the settings and the open text are as they were, and the document records the chosen language

#### Scenario: Choosing a language in the menu is not an undo step
- **WHEN** the user drags a Base, saves, and chooses the other language in the menu, and then presses undo once
- **THEN** the history held one step before and after the choice, the document was marked modified by the choice, the undo took the Base back, and the document still records the chosen language

#### Scenario: With two windows the menu follows the focused window
- **WHEN** a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other and back
- **THEN** "Français" is the checked item while the first window has the focus and "English" while the second has it, and neither document changes

#### Scenario: The menu acts on the focused window only
- **WHEN** two windows record French, the second has the focus, and the user chooses English in the menu
- **THEN** the second window records English and its interface is in English, and the first window still records French and is still in French

#### Scenario: A language chosen under a modal dialog changes nothing
- **WHEN** the Properties dialog is open in a window that records French and the user chooses English in the menu
- **THEN** the document still records French, the interface is still in French, the dialog is still open, and "Français" is still the checked item

#### Scenario: The Properties selector and the menu agree
- **WHEN** in the desktop app the user chooses Français in the menu and then opens the Properties dialog, and then applies English in the dialog
- **THEN** the Language selector showed "Français" when the dialog opened, and after Apply the document records `en` and "English" is the checked item of the menu

#### Scenario: macOS: the language items are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the Language submenu is read
- **THEN** the two items are disabled

### Requirement: A menu command with no key reaches the page through a typed command channel

The system SHALL carry a menu command that has no key to the page of the focused window through one channel from the shell to the page, and the channel SHALL be typed and closed: a command SHALL be one of a short list of names, each with an argument of a fixed kind, and the list holds three commands today: **set the language**, whose argument is one of the two codes `fr` and `en`, **step the page**, whose argument is one of the two directions `previous` and `next` (see "The View menu changes the page"), and **present**, whose argument is one of the two starts `first` and `here` (see "The View menu starts the presentation"). The commands that have a key (undo, redo, duplicate, group, ungroup, select all, save, save as, open, export, help) SHALL keep reaching the page as key presses and SHALL NOT use the channel (decision 0017). The two page entries and the entry Present are the exceptions the owner chose: their keys, Page Up, Page Down and the presentation shortcut, belong to the page when it has the focus, but the entries of the menu SHALL use the channel, so that they act on the window whatever has the focus in it, an open text included. The shell SHALL build a command from the item of the menu that was chosen and from nothing the page sent, SHALL send it to the focused window only, and SHALL send nothing when no window exists. The page SHALL receive commands through one function of the host adapter (`document-file`), so that the preload still exposes exactly the functions of the host adapter and nothing else, frozen (see "The page is isolated from the system"); the page SHALL check every command it receives, name and argument, before acting, and SHALL ignore a command whose name is not in the list, whose argument is not of the expected kind, or that carries a field the list does not give it, without changing the document, the history or the interface, and without a message. While a presentation runs, the page SHALL ignore every command of the channel. A command SHALL carry no path, no file, no bytes and no free text, so the page still never learns a path. In the web build, which has no menu, the channel SHALL never deliver a command. A command SHALL act through the same gateway method as the control it replaces and SHALL add no input to the editor that the Properties dialog, the page list or the Presentation panel does not also use.

#### Scenario: A valid command is applied
- **WHEN** the shell sends the set-language command with `fr` to a window whose document records English
- **THEN** the document of the window records `fr` and its interface is in French

#### Scenario: A valid step-page command is applied
- **WHEN** the shell sends the step-page command with `next` to a window whose document holds two pages, the first current
- **THEN** the second page is current in that window, and the history holds no new step

#### Scenario: A valid present command is applied
- **WHEN** the shell sends the present command with `first` to a window whose document holds a frame
- **THEN** the presentation runs in that window and shows the first slide, and the history holds no new step

#### Scenario: An unknown command is ignored
- **WHEN** the page receives a command named `reload`, or a set-language command whose argument is `de`, a number or nothing, or a step-page command whose argument is `up`, a number or nothing, or a present command whose argument is `last`, a number or nothing, or a command of any of these names that carries an extra field
- **THEN** the document, the current page, the history and the interface of the window are unchanged, no presentation runs, and no message is shown

#### Scenario: The channel is silent during a presentation
- **WHEN** a presentation runs in a window and the shell sends it the set-language command with `fr` and the step-page command with `next`
- **THEN** the presentation still shows the same slide, and after Escape the document still records its language and the current page is the one before the presentation

#### Scenario: The channel reaches the focused window only
- **WHEN** two windows are open, the second has the focus, and the user chooses a language in the menu
- **THEN** only the second window receives the command and changes its language

#### Scenario: The preload still exposes only the host adapter
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds exactly the functions of the host adapter, including the one that receives commands, nothing else, and the object is frozen

#### Scenario: A command carries no path
- **WHEN** the user chooses a language and then Next page in the menu, and the page reads every value that the channel gave it
- **THEN** each value is a command name with a language code or a direction, and none contains a path, a folder, bytes or free text

#### Scenario: The commands with a key still press it
- **WHEN** the user chooses Undo in the Edit menu
- **THEN** the page receives the key press of the shortcut and receives no command through the channel

#### Scenario: The web build receives no command
- **WHEN** the board is opened in the web build
- **THEN** the host adapter never delivers a command, the language changes only through the Properties dialog, and the page changes only through the page list and the keys

### Requirement: The menu follows the language of the document of the focused window, English by default

The page SHALL tell the shell the language that the document of its window records, or nothing when
the document records none, through one function of the host adapter, and the shell SHALL remember it
for the window that asked, as it remembers the title of that document. The application menu SHALL be
written in the language that the document of the focused window records, and in English when that
window records none, with the two tables of `electron/labels.ts` and the same rule as the page
(`i18n`: the locale of the host chooses nothing). The shell
SHALL rebuild the menu when the focused window changes and when the document of the focused window
changes its language, so that each window shows the menu of its own document and two windows SHALL
show two menus in turn as the focus moves between them. When the application has no window — which
macOS allows (see "The application outlives its windows on macOS") — the menu SHALL be written in
English, and it SHALL be rebuilt in English when the last window closes, whatever the language the
closed window recorded and whatever the locale of the host. A call
whose argument is neither `null` nor one of the two codes `fr` and `en`, and a call that does not
come from the page of the application, SHALL be ignored, as every call of the preload is
(`electron/ipc.ts`). Rebuilding the menu SHALL open no window, change no document, add no undo step
and read or write no file.

#### Scenario: A French host gives an English menu and page
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language
- **THEN** the menu entries File, Edit, Open, Save, Save As, Undo, Redo and Duplicate are written in English and the controls of the page are in English

#### Scenario: Another locale gives English
- **WHEN** the application starts on a host whose locale is German, on a window whose document records no language
- **THEN** the menu entries and the controls of the page are in English

#### Scenario: Desktop: the menu follows the language of the document
- **WHEN** in the desktop app on a host whose locale is French the user chooses Français in the Language submenu of the View menu of the window
- **THEN** the menu entries Open, Save, Save As, Undo, Redo and Duplicate are written in French, the page is in French, and no other window is opened

#### Scenario: Desktop: an opened file brings its menu language
- **WHEN** in the desktop app on a host whose locale is French the user opens a file whose document records French, and that new window has the focus
- **THEN** the menu is written in French, and it is written in English again when the first window, which records no language, takes the focus back

#### Scenario: Desktop: the menu of a window without a language is English
- **WHEN** in the desktop app on a host whose locale is French a window shows a document that records no language
- **THEN** the menu is written in English, and it is still in English after the user chooses English in the Language submenu of the View menu and the document records it

#### Scenario: Desktop: two windows show two menus in turn
- **WHEN** in the desktop app a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the menu is written in French while the first window has the focus and in English while the second has it, and neither document changes

#### Scenario: macOS: the menu with no window speaks English
- **WHEN** in the desktop app on a macOS host whose locale is French a window whose document records French closes, and it was the last window
- **THEN** the application is still running and the menu is written in English

### Requirement: The menu commands reach the board while the cards dialog is open

The system SHALL let the commands of the application menu act on the window while its cards dialog is open (see `unfix-cards`), because that dialog does not silence the board: the Edit commands (Undo, Redo, Copy, Cut, Paste, Duplicate, Select All, Group and Ungroup) act on the board, the View menu switches the language of the window, and the Help menu opens the Help dialog, which replaces the cards dialog. A menu command SHALL do what it does with the dialog closed, with the same undo steps. A modal dialog of the page SHALL still silence them, as before.

#### Scenario: Desktop: Undo from the Edit menu works while the cards dialog is open
- **WHEN** in the desktop app the user opens the cards dialog, adds a card and chooses Undo in the Edit menu
- **THEN** the card is removed, one step is left to redo, and the cards dialog is still open

#### Scenario: Desktop: Copy and Paste from the Edit menu work while the cards dialog is open
- **WHEN** in the desktop app the cards dialog is open and a card is selected, and the user chooses Copy and then Paste in the Edit menu
- **THEN** the document holds two cards, the pasted card is selected and the cards dialog is still open

#### Scenario: Desktop: the language menu reaches the open cards dialog
- **WHEN** in the desktop app the cards dialog is open in English and the user chooses French in the Language submenu of the View menu
- **THEN** the dialog is still open and its tabs and thumbnails are named in French

#### Scenario: Desktop: Help from the menu replaces the cards dialog
- **WHEN** in the desktop app the cards dialog is open and the user chooses Help in the Help menu
- **THEN** the Help dialog is open, the cards dialog is closed, and no other window exists

### Requirement: The View menu changes the page

The system SHALL give the View menu of the desktop app two entries after the Language submenu and a separator: **Previous page** and **Next page**, written "Page précédente" and "Page suivante" in French, with the same rule of language as the rest of the menu. They SHALL show the accelerators `PageUp` and `PageDown` and SHALL NOT register them, so that the keys go to the page, whose own handler applies them (see `pages`, "Page Up and Page Down change the page"), and a key never runs twice. Choosing an entry SHALL send the step-page command, `previous` or `next`, through the command channel (see "A menu command with no key reaches the page through a typed command channel") to the window it was chosen in, else to the focused window, and to that window only. The page SHALL then switch to the page before or after the current page, as Page Up and Page Down do, with no wrap at the ends: on the first page Previous page, and on the last page Next page, SHALL do nothing. Unlike the keys, the entries SHALL act while a shape is open for editing or the focus is in a text field: the page ends the edit first (see `pages`, "Switching the current page"), then switches. An entry chosen while a modal dialog of the page is open SHALL change nothing. Choosing an entry SHALL NOT be an undo step, SHALL NOT mark the document as changed and SHALL open no window. When the application has no window, which macOS allows, the two entries SHALL be disabled.

#### Scenario: Desktop: Next page and Previous page from the View menu
- **WHEN** in the desktop app a window holds a document of two pages with the first current, and the user chooses Next page in the View menu and then Previous page
- **THEN** the second page is current after Next page and the first page after Previous page, the page control shows their names, the history holds no new step, and no other window exists

#### Scenario: The View menu shows the page entries and their accelerators
- **WHEN** the application menu is read
- **THEN** the View menu holds, after the Language submenu and a separator, the entries Previous page and Next page, in that order, showing `PageUp` and `PageDown`, and neither registers its accelerator

#### Scenario: The French View menu names the page entries
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two entries are written "Page précédente" and "Page suivante"

#### Scenario: Desktop: a page entry ends an open text
- **WHEN** in the desktop app a post-it of the first page of two is open for editing with the text "Plan", and the user chooses Next page in the View menu
- **THEN** no shape is open for editing, the second page is current, and the post-it of the first page holds "Plan"

#### Scenario: Desktop: a page entry under a modal dialog changes nothing
- **WHEN** in the desktop app the Help dialog is open on the first page of two and the user chooses Next page in the View menu
- **THEN** the first page is still current and the dialog is still open

#### Scenario: Desktop: Previous page on the first page does nothing
- **WHEN** in the desktop app the first page of two is current and the user chooses Previous page in the View menu
- **THEN** the first page is still current and the history holds no new step

#### Scenario: macOS: the page entries are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the View menu is read
- **THEN** Previous page and Next page are disabled

### Requirement: Exporting all pages uses the native folder chooser of the shell

The system SHALL show, for an export of all pages (see "The All pages checkbox exports every page, one file each" in `export`), the native folder chooser of the operating system, attached to the window that asked, that chooses one folder and may create one, opened in the folder of the file of the window when the window has a file, with a title and a confirm button in the language of the window (see `i18n`): "Export all pages" and "Export" in English, "Exporter toutes les pages" and "Exporter" in French. The page SHALL give the shell, in one call, the list of the files (for each, a file name alone and the bytes the page built) and the format (`svg` or `png`), and nothing else. The shell SHALL write every file of the list into the chosen folder, under its name, in the order of the list, without reading, interpreting or altering the bytes; a file of the same name already in the folder SHALL be replaced, and each file SHALL be written in a way that leaves a previous file of the same name intact when its write fails. A write that fails SHALL stop the writing at that file: the files written before it stay, no later file is written, and the shell SHALL answer the names written and the name of the file that failed. The shell SHALL give the page back only file names, never a path, a folder or a reference to the file system (see "The page is isolated from the system"). A folder chooser that is canceled SHALL write nothing and change nothing. An export of all pages SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. The shell SHALL ignore a call that does not come from its own page, and SHALL refuse, writing nothing and showing no chooser, a call whose list is empty or holds more than 1 000 files, whose format is other than `svg` and `png`, a file whose name is not a file name alone or does not end with the extension of the format, two files whose names are equal without regard to case, bytes of the wrong kind, or a file larger than 512 MiB (536 870 912 bytes). The policy of the page is not widened (see "Exporting widens no policy of the page").

#### Scenario: Desktop: All pages asks for a folder and writes one file per page
- **WHEN** in the desktop app a document titled "Plan" holds the pages "Today" and "Target", each with a shape, the user checks All pages, confirms the Export dialog with the format SVG, and the stubbed folder chooser answers a folder
- **THEN** the folder chooser was shown once, attached to the window, choosing a folder, with the title "Export all pages", no save dialog was shown, and the folder holds exactly `Plan-Today.svg` and `Plan-Target.svg`, each holding the bytes of the SVG the page built for its page and parsing as XML

#### Scenario: Desktop: the folder chooser opens beside the file of the window
- **WHEN** in the desktop app the window holds `workshop.ttufx` and the user exports all pages
- **THEN** the folder chooser starts in the folder of `workshop.ttufx`

#### Scenario: Desktop: a canceled folder chooser writes nothing
- **WHEN** in the desktop app the user confirms an export of all pages and cancels the folder chooser
- **THEN** no file is written, the Export dialog is closed, no alert is shown, and the document, its history, its modified state and the name of the file of the window are as they were

#### Scenario: Desktop: a file of the same name is replaced
- **WHEN** in the desktop app the chosen folder already holds a file `Plan-Today.svg` and the user exports all pages of a document titled "Plan" whose first page is "Today"
- **THEN** `Plan-Today.svg` holds the new SVG and no other file of that name was created

#### Scenario: Desktop: a folder that cannot be written is reported
- **WHEN** in the desktop app the chosen folder cannot be written and the user exports all pages of a document titled "Plan" whose pages are "Today" and "Target"
- **THEN** an alert says `Plan-Today.svg: The export could not be written.`, no file was written in the folder, and the document is as it was

#### Scenario: Desktop: an export of all pages is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx` and the user exports all pages into a folder
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, and the recent files hold none of the exported files

#### Scenario: Desktop: the French folder chooser
- **WHEN** in the desktop app the document of the window is in French and the user exports all pages
- **THEN** the folder chooser has the title "Exporter toutes les pages"

#### Scenario: The page never receives a path from an export of all pages
- **WHEN** the user exports all pages into a folder and the page reads every value the host gave it
- **THEN** none contains the path of the folder or of a file, and every name is a file name alone

#### Scenario: A malformed export of all pages is refused
- **WHEN** the page calls the function of the export of all pages with an empty list, with a format `pdf`, with a name that holds a folder, with a name without the extension of the format, with the two names `a.svg` and `A.svg`, or with bytes of the wrong kind
- **THEN** each call fails, no folder chooser is shown and no file is written

#### Scenario: The sender of an export of all pages is checked
- **WHEN** a frame that is not the page of the application calls the function of the export of all pages
- **THEN** the call is ignored, no folder chooser is shown and no file is written

### Requirement: Pages leave the window title and the close question as they are

The system SHALL compose the title of a window from the title of its document or the name of its file, the modified dot and the name of the application, as "The document title reaches the window title" and "A modified window shows it in its title" say, and SHALL never put the name of a page or the position of the current page in it: a switch of page SHALL leave the title as it was, and a page operation SHALL change it only by the modified dot. A page operation that records an undo step (create, rename, delete, duplicate, reorder, see `pages`) SHALL make the window modified, so that closing it asks as "Closing a modified window asks" says; a switch of page alone SHALL NOT. Save from the question SHALL write every page, in their order, with their names.

#### Scenario: Desktop: switching the page leaves the window title
- **WHEN** in the desktop app a window holds `plan.ttufx`, whose document is titled "Plan 2027" and holds two pages, and the user switches to the second page
- **THEN** the title of the window is still exactly "Plan 2027 - TimeToUnfix"

#### Scenario: Desktop: a renamed page does not reach the window title
- **WHEN** in the desktop app a window holds `plan.ttufx`, whose document is titled "Plan 2027", and the user creates a page and renames it "Target"
- **THEN** the title of the window is "• Plan 2027 - TimeToUnfix" and holds neither "Target" nor "Page 2"

#### Scenario: Desktop: closing a window after a page operation asks
- **WHEN** in the desktop app a window holds `plan.ttufx` with one page, the user creates a page, closes the window and answers Don't Save
- **THEN** exactly one dialog with the answers Save, Don't Save and Cancel was shown, attached to that window, the window is closed, and `plan.ttufx` still holds one page

#### Scenario: Desktop: a page switch alone closes without asking
- **WHEN** in the desktop app the user opens a file of two pages, switches to the second page and closes the window
- **THEN** no dialog is shown and the window is closed

#### Scenario: Desktop: Save in the question keeps the pages
- **WHEN** in the desktop app a window holds `plan.ttufx` with one page named "Page 1", the user creates a page, renames it "Target", moves it before "Page 1", closes the window and answers Save
- **THEN** `plan.ttufx` holds two pages, "Target" then "Page 1", and the window is closed

### Requirement: The context menu and the stacking keys work in the desktop app

The system SHALL open, in the desktop app, the context menu of the page (see `stacking-order`) on a right click on the selection, and the board menu on a right click on an empty place, and SHALL show no native context menu of the shell over the board, so that the board has one context menu on every system. The four keys of `stacking-order` (`]`, Alt+], Alt+[, `[`) and the keys that open the menu (Shift+F10, the Menu key) SHALL reach the page of the focused window as in the browser: the application menu SHALL register no accelerator for them. The commands of the menus SHALL NOT be added to the application menu by this change; the stacking commands need no `HostAdapter` call and no message of the shell, and Copy, Cut and Paste use the clipboard functions of "The menus use the clipboard of the system in the desktop app".

#### Scenario: A right click opens the page's context menu in the desktop app
- **WHEN** in the desktop app a Post-it is selected and the user right clicks it
- **THEN** the page's context menu shows its ten items, Cut, Copy, Paste, Duplicate, the four stacking commands, Lock and Delete, and no native menu of the shell is open

#### Scenario: The bracket key reorders in the desktop app
- **WHEN** in the desktop app a Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is after the image in the paint order, and one undo puts it back before the image

### Requirement: The View menu starts the presentation

The system SHALL give the View menu of the desktop app two entries after the page entries and a separator: **Present** and **Present from here**, written "Présenter" and "Présenter à partir d'ici" in French, with the same rule of language as the rest of the menu. Present SHALL show the accelerator of the presentation shortcut, `CmdOrCtrl+Enter`, and SHALL NOT register it, so that the key goes to the page, whose own handler applies it, and a key never runs twice; Present from here SHALL show no accelerator. Choosing an entry SHALL send the present command, `first` for Present and `here` for Present from here, through the command channel (see "A menu command with no key reaches the page through a typed command channel") to the window it was chosen in, else to the focused window, and to that window only; the page SHALL then start the presentation as `presentation` defines ("The presentation starts from the panel, the keyboard and the menu"). An entry chosen while a modal dialog of the page is open, while a presentation runs, or when the document holds no frame SHALL change nothing. Choosing an entry SHALL NOT be an undo step, SHALL NOT mark the document as changed and SHALL open no window. When the application has no window, which macOS allows, the two entries SHALL be disabled.

#### Scenario: The View menu shows the presentation entries
- **WHEN** the application menu is read
- **THEN** the View menu holds, after Previous page, Next page and a separator, the entries Present and Present from here, in that order; Present shows `CmdOrCtrl+Enter` and does not register it, and Present from here shows no accelerator

#### Scenario: The French View menu names the presentation entries
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two entries are written "Présenter" and "Présenter à partir d'ici"

#### Scenario: Desktop: Present from the View menu
- **WHEN** in the desktop app a window holds the frames "A" and "B", the frame "B" is selected, and the user chooses Present from here in the View menu, presses Escape, and chooses Present
- **THEN** the presentation shows "B" after Present from here, the board is shown again after Escape, and the presentation shows "A" after Present, and the history holds no new step

#### Scenario: Desktop: a presentation entry ends an open text
- **WHEN** in the desktop app a window holds a frame and a post-it open for editing with the text "Plan", and the user chooses Present in the View menu
- **THEN** the presentation runs, and after Escape no shape is open for editing and the post-it holds "Plan"

#### Scenario: Desktop: a presentation entry under a modal dialog changes nothing
- **WHEN** in the desktop app the Help dialog is open on a document that holds a frame and the user chooses Present in the View menu
- **THEN** no presentation runs and the dialog is still open

#### Scenario: macOS: the presentation entries are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the View menu is read
- **THEN** Present and Present from here are disabled

### Requirement: The window goes full screen for a presentation

The system SHALL let the page of a window ask its host to put that window full screen and to take it out of full screen, through one function of the host adapter whose argument is a boolean and which answers whether the window was full screen before the call, and SHALL tell the page through one other function of the host adapter, a listener, when the window leaves full screen, whatever made it leave. The desktop shell SHALL put the window that asked, and only that window, full screen or out of it, and SHALL ignore a call whose argument is not a boolean or that does not come from the page of the application. The web build SHALL ask the browser to put the page full screen and to leave it, SHALL answer whether the page was full screen before, and SHALL tolerate a refusal of the browser: the call then resolves, with no error and no message. The page SHALL ask for full screen when a presentation starts and SHALL ask to leave it when the presentation ends, unless the window was already full screen when it started; a window that leaves full screen while a presentation runs SHALL end that presentation (see `presentation`, "Escape ends the presentation and gives the session back"). Full screen SHALL change neither the document, nor the history, nor the title of the window, nor the menu.

#### Scenario: Presenting asks the host for full screen and Escape gives it back
- **WHEN** with a host that records its calls the user starts the presentation and presses Escape
- **THEN** the host was asked for full screen once when the presentation started and asked to leave it once when it ended

#### Scenario: A window already full screen stays full screen
- **WHEN** with a host that answers that the window was already full screen the user starts the presentation and presses Escape
- **THEN** the host was asked for full screen once and was never asked to leave it

#### Scenario: The host tells the page that the window left full screen
- **WHEN** a presentation runs and the host tells the page that the window left full screen
- **THEN** the presentation no longer runs, the interface is shown again, and the host is not asked to leave full screen again

#### Scenario: A refused full screen resolves
- **WHEN** in the web build the browser refuses to put the page full screen and the page asks for full screen
- **THEN** the call resolves with no error, answers that the page was not full screen, and no message is shown

#### Scenario: Desktop: the window goes full screen and back
- **WHEN** in the desktop app a window holds a frame, the user starts the presentation and then presses Escape
- **THEN** the window is full screen while the presentation runs and is no longer full screen after Escape, and no other window changed

#### Scenario: A malformed full screen call is ignored
- **WHEN** the page calls the full screen function of the preload with a string or a number
- **THEN** the window does not change and no error reaches the shell

#### Scenario: The preload exposes the full screen functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the full screen function and the full screen listener among the functions of the host adapter, and nothing else beyond them

### Requirement: A PDF is printed by the shell from the pages the page built

The system SHALL write a PDF export (see "A PDF holds the pages of its scope, drawn as the SVG export draws them" in `export`) in the desktop app from what the page gives the shell in one call, and nothing else: the list of the pages, each an SVG document as text with its width and its height in points, and a suggested file name. The shell SHALL show the native save dialog of the operating system, attached to the window that asked, with the title of the export dialog ("Export" in English, "Exporter" in French), a filter for the extension `pdf` named "PDF document" in English and "Document PDF" in French (see `i18n`), and the suggested name, in the folder of the file of the window when the window has a file. A dialog that is canceled SHALL print nothing, write nothing and change nothing. When the user chooses a path the shell SHALL print the pages, in the order of the list, into one PDF file of one page per page of the list, each page of its own width and height, with no margin, no header and no footer, the SVG drawn as it is given, its texts kept as text; and SHALL write the bytes into the chosen file, in a way that leaves a previous file of the same name intact when the write fails. A path chosen without the extension `.pdf` SHALL get it. The pages SHALL be printed in a window of the shell that is never shown, that runs no script of the document it prints, that shares no storage and no session with the windows of the application, that loads nothing but the document of the pages it prints and the `data:` addresses that the SVG holds (the fonts and the pictures the SVG needs are embedded in it, see `export`): no resource from the network, from a file or from the files of the application, that cannot navigate or open a window, and that is closed when the print has ended, whether it succeeded or failed. The print SHALL start once the fonts and the pictures of the document are loaded, so that every text is printed in its own font. The shell SHALL give the page back the name of the file written, the file name alone, never a path, a folder or a reference to the file system (see "The page is isolated from the system"); a print or a write that fails SHALL make the call fail, and the page reports it (see `export`). A PDF export SHALL NOT become the file of the window, SHALL NOT be added to the recent files, SHALL NOT change the title of the window and SHALL NOT change its modified state. The shell SHALL ignore a call that does not come from its own page, and SHALL refuse, showing no dialog, printing nothing and writing nothing, a call whose list is empty or holds more than 1 000 pages, a page whose SVG is not a text or whose width or height is not a finite number greater than 0 and at most 14 400, SVG texts larger than 512 MiB (536 870 912 bytes) in all, or a suggested name that is not a file name alone ending with `.pdf`. The Content Security Policy of the page SHALL stay as it is (see "Exporting widens no policy of the page"): the print window has a policy of its own, and the page widens nothing to export a PDF.

#### Scenario: Desktop: the save dialog offers a PDF
- **WHEN** in the desktop app the title of the document is "Plan 2027", the window holds `workshop.ttufx`, and the user exports the whole drawing as a PDF, with the dialogs stubbed
- **THEN** the save dialog is shown once, attached to the window, with the title "Export", one filter named "PDF document" for the extension `pdf`, and the suggested path `Plan 2027.pdf` in the folder of `workshop.ttufx`

#### Scenario: Desktop: the French save dialog of a PDF
- **WHEN** in the desktop app the document of the window is in French and the user exports the whole drawing as a PDF
- **THEN** the save dialog has the title "Exporter" and a filter named "Document PDF"

#### Scenario: Desktop: the shell prints one page per page given
- **WHEN** the page of the desktop app calls the PDF export function with two SVG pages of 960 by 540 points, the first holding the text "First" and the second the text "Second", and the dialog answers a path
- **THEN** the file at that path begins with `%PDF-`, holds two pages of 960 by 540 points, within one point, and the text of the first page holds "First" and the text of the second holds "Second"

#### Scenario: Desktop: a PDF name without the extension gets it
- **WHEN** the user exports a PDF and the dialog answers a path whose name is `slides`
- **THEN** the file is written as `slides.pdf`

#### Scenario: Desktop: the page never receives a path from a PDF export
- **WHEN** the user exports a PDF and the page reads every value the host gave it
- **THEN** none contains the path or the folder of the file, and the name is the file name alone

#### Scenario: Desktop: the print window loads nothing from outside
- **WHEN** the page of the desktop app calls the PDF export function with an SVG page that holds an image whose address is a web address of a local test server and a style rule that imports a sheet from that server, and the dialog answers a path
- **THEN** the server receives no request, no window of the shell is shown other than the window of the application, and the file is written as a PDF of one page

#### Scenario: Desktop: a PDF that cannot be written is reported
- **WHEN** in the desktop app the user exports a PDF and the dialog answers a path in a folder that does not exist
- **THEN** an alert written in the language of the interface says that the file could not be written, the Export dialog is closed, no window of the shell is left open other than the window of the application, and the document is as it was

#### Scenario: Desktop: a PDF export is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx`, the user exports a PDF, and the native dialog answers a path whose name is `plan.pdf`
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, a Save writes into `plan.ttufx`, and the recent files hold no `plan.pdf`

#### Scenario: Desktop: a PDF export reports no policy violation
- **WHEN** in the desktop app the user exports, as a PDF, a page with a Post-it in the font Lora and an imported image
- **THEN** a PDF file is written, the page reports no policy violation, and the Content Security Policy of the page is the one it had before the export

#### Scenario: A malformed PDF export is refused
- **WHEN** the page calls the PDF export function with an empty list, with a page whose SVG is a number, with a width of 0, of -5, of 20 000 or not a number, with a suggested name that holds a folder or that ends with `.svg`
- **THEN** each call fails, no dialog is shown and no file is written

#### Scenario: The sender of a PDF export is checked
- **WHEN** a frame that is not the page of the application calls the PDF export function
- **THEN** the call is ignored, no dialog is shown and no file is written

### Requirement: The render mode is a hidden instance of its own

The app started with `--render=<request>` SHALL run as an instance of its own: it SHALL NOT take or ask for the single-instance lock, SHALL use a temporary profile folder that it removes before it exits, SHALL build no application menu, read or write no recent file, open no window for a launch argument, and show no window, no Dock icon and no taskbar entry. Every other launch SHALL behave as before.

#### Scenario: The render window is never shown
- **WHEN** the options of the window of the render mode and the activation of the render mode on macOS are read
- **THEN** the window is created hidden, kept out of the taskbar and not focusable, its page paints while hidden and is not throttled, and on macOS the application takes no Dock icon and no menu bar

#### Scenario: Desktop: a render does not reach the running instance
- **WHEN** the desktop app runs with one window, and the app is started again with a valid render request
- **THEN** the render exits with 0 and writes its output, the running app received no second launch, and it still holds one window with its document

#### Scenario: Desktop: the temporary profile of a render is removed
- **WHEN** a valid render is run with a temporary folder of its own as the temporary folder of the system
- **THEN** it exits with 0 and that folder holds nothing afterwards

### Requirement: The render mode loads only its document and writes only its output

The render mode SHALL read the one document its request names, SHALL load the page from the application protocol and nothing from the network or a file (a request of its page for another address SHALL be canceled), SHALL hand the page no path, and SHALL write the files the page built at the output of the request only: one file written as a Save writes, or the files of the slides in the output folder, or the PDF printed as a PDF export prints it.

#### Scenario: The render mode cancels every other request
- **WHEN** the rule of the render mode is asked about an address of the application protocol, a `blob:` and a `data:` address, and about an `https:`, an `http:`, a `file:` and a `ws:` address
- **THEN** it lets the first three through and cancels the four others

#### Scenario: The job of a render carries no path
- **WHEN** the page of a render window reads the job and the document the shell gave it
- **THEN** none of their values holds the path or the folder of the document or of the output

#### Scenario: A malformed render request is refused
- **WHEN** the app is started with a render request that is not base64, that is not JSON, that has no output, a relative path, an unknown format, a scale of 5 or an unknown kind of target
- **THEN** the request is refused before any window, with the status of a malformed request, and no file is written

### Requirement: The render mode ends with a documented status

The render mode SHALL exit with 0 once every file is written, and otherwise with one status per cause, which `ttufx` maps to its exit codes: 64 a malformed request, 65 a document that cannot be read or opened, 66 a target that the document does not hold, 67 a PNG over the size limits, 68 nothing to export, 69 an output that cannot be written, 70 a render that failed or passed its time limit of 120 seconds.

#### Scenario: Each cause has its status
- **WHEN** the status of the render mode is asked for success and for each cause, and `ttufx` maps each status
- **THEN** the statuses are 0, 64, 65, 66, 67, 68, 69 and 70 in that order, and `ttufx` maps them to 0, 4, 3, 1, 1, 1, 3 and 4, and any other status to 4

#### Scenario: Desktop: a PNG too large is reported
- **WHEN** a file whose page has an export box of 5 000 by 3 000 document units is rendered with `--page 1 --scale 4 --json`
- **THEN** it exits with 1 with the code `tooLarge`, and no output file exists

### Requirement: The host adapter carries the job and the result of a render

The host adapter SHALL give the page two functions: one that answers the render job of its window (the target by ids, the format, the scale and Background the run sets), `null` outside a render window and in the web build; and one that hands the shell the files built, the pages of a PDF, or a failure code. The shell SHALL ignore a result from a window that is not a render window, or that breaks the limits of the export functions.

#### Scenario: A normal window has no render job
- **WHEN** the page of a window of the desktop app, and the page of the web build, ask for their render job
- **THEN** each answer is `null`

#### Scenario: The preload exposes the render functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the two render functions among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: A result outside a render window is ignored
- **WHEN** the page of a normal window hands the shell a render result with one PNG file
- **THEN** no file is written and the window is unchanged

### Requirement: The host adapter installs the agent skill

The host adapter SHALL give the page, in the desktop app only, one function that installs the skill of `agent-skill` at one of two destinations, Claude Code or a folder; the page sends nothing else. The shell SHALL choose the folder, ask before replacing, copy, and answer the path written, nothing when the user canceled, or a failure.

#### Scenario: The preload exposes the install function
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the function that installs the skill among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: The web build has no install function
- **WHEN** the host adapter of the web build is read
- **THEN** it has no function that installs the skill

#### Scenario: A malformed install is refused
- **WHEN** the page calls the install function with no destination, with a destination other than Claude Code and a folder, or with a destination and a path
- **THEN** each call fails, no folder chooser and no question is shown, and nothing is written

#### Scenario: The sender of an install is checked
- **WHEN** a frame that is not the page of the application calls the install function
- **THEN** the call is ignored, no folder chooser is shown and nothing is written

#### Scenario: Desktop: the folder chooser of the install
- **WHEN** in the desktop app the user chooses "Copy to a folder…" in the Agent skill dialog, in a window whose document records no language, and then in one whose document records French
- **THEN** the folder chooser was shown each time attached to the window, choosing one folder and allowing a new one, with the title "Copy the agent skill" and the button "Copy", then "Copier le skill pour agent" and "Copier"

#### Scenario: Desktop: the replacement question
- **WHEN** in the desktop app the destination already holds a folder `timetounfix` and the user installs the skill there
- **THEN** a native question attached to the window says "Replace the agent skill?", names the path of that folder in its detail, offers "Replace" and "Cancel", and Cancel is its default answer and its cancel answer

#### Scenario: Desktop: an install is not a save
- **WHEN** in the desktop app a window holds `plan.ttufx` and the user copies the skill to a folder
- **THEN** the window is still named `plan.ttufx`, its title shows no dot, and the recent files are as they were

### Requirement: The host adapter carries the live mode

The host adapter SHALL give the page, in the desktop app only, the functions of the live mode of `agent-mcp`: read its state (the preference, the token and the configuration when it is on, the client names of the open sessions), turn it on or off, regenerate the token, copy the token or the configuration to the clipboard of the system, disconnect every agent, follow the changes of its state, and receive the requests of the agents for its window and answer each one. The shell SHALL hold the preference, the token, the socket and the sessions; the page SHALL only show the state, ask for changes and answer the requests of its own window. The shell SHALL refuse a call whose arguments are not of the expected kind, and ignore an answer to a request it did not send to that window.

#### Scenario: The preload exposes the live mode functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the functions of the live mode among the functions of the host adapter, and nothing else beyond them, and the object is frozen

#### Scenario: The web build has no live mode
- **WHEN** the host adapter of the web build is read
- **THEN** it has none of the functions of the live mode

#### Scenario: A malformed live mode call is refused
- **WHEN** the page turns the live mode on with a value that is not a boolean, or asks to copy something other than the token or the configuration
- **THEN** each call fails, the preference is unchanged and the clipboard is unchanged

#### Scenario: The sender of a live mode call is checked
- **WHEN** a frame that is not the page of the application asks to turn the live mode on
- **THEN** the call is ignored and the live mode stays off

#### Scenario: An answer to no request is ignored
- **WHEN** the page of a window answers a request id the shell never sent to it
- **THEN** the answer is dropped and no agent receives it

### Requirement: The menus use the clipboard of the system in the desktop app

The host adapter SHALL give the page, in the desktop app, one function that reads the clipboard of the system (its plain text, its HTML and its picture, without asking the user) and one that writes a plain text on it, both done by the shell; the menus of `stacking-order` SHALL use them for Copy, Cut and Paste. Paste SHALL be disabled when the clipboard holds nothing the board can paste.

#### Scenario: Paste from the menu pastes the clipboard of the system in the desktop app
- **WHEN** in the desktop app the clipboard of the system holds the text "Plan", the user right clicks an empty place of the board and chooses Paste
- **THEN** one free Text whose text is "Plan" is added, centered on the point of the right click, and it is the only selected shape

#### Scenario: Copy from the menu fills the clipboard of the system in the desktop app
- **WHEN** in the desktop app the user selects a Post-it, right clicks it and chooses Copy
- **THEN** the clipboard of the system holds a text that this application recognizes as a copy of one Post-it

#### Scenario: Paste is disabled on an empty clipboard in the desktop app
- **WHEN** in the desktop app the clipboard of the system is empty and the user right clicks an empty place of the board
- **THEN** the item Paste of the board menu is disabled, and pressing it leaves the menu open

#### Scenario: The shell passes on no item of the clipboard over the file limit
- **WHEN** in the desktop app the clipboard of the system holds a picture larger than the largest file the shell reads (`MAX_FILE_BYTES`) and a text, and the page reads the clipboard
- **THEN** the read holds the text and no picture, and the shell never reads the bytes of the picture

#### Scenario: The preload exposes the clipboard functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the functions that read and write the clipboard among the functions of the host adapter, and nothing else beyond them, and the object is frozen

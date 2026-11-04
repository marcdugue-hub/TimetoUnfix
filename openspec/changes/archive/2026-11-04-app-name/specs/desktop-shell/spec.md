## MODIFIED Requirements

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

## ADDED Requirements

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
smoke `npm run test:desktop`). The development launch SHALL get that name from a step that patches
the name of the Electron bundle in `node_modules`, which is idempotent (a second run changes
nothing), does nothing on a system other than macOS, tolerates the absence of the Electron binary
(it downloads it when it can, and otherwise leaves the launch as it was and says so, without
failing), and leaves no file under version control changed. The name of the application SHALL NOT
change the name of the document (`.ttufx`), the application protocol (`app://`) or the application
id. The word "unFIX" SHALL stay in every place where it names the organization model.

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
- **WHEN** the desktop app is started on macOS from the development launch
- **THEN** the name that the system reports for the running application (the name of its bundle as LaunchServices knows it, the one the Dock, the application switcher and Activity Monitor show) is `TimeToUnfix`, and not `Electron`

#### Scenario: The naming step changes only the name and can be repeated
- **WHEN** the naming step runs twice on the information file of a macOS Electron bundle, and on a folder with no Electron binary
- **THEN** after the first run the display name and the bundle name of the file are `TimeToUnfix` and every other entry is as it was, the second run leaves the file byte for byte as the first run left it, and on the folder with no binary it ends without an error and without creating a file

#### Scenario: The naming step touches nothing off macOS
- **WHEN** the naming step runs on Windows or on Linux
- **THEN** it ends without an error and changes no file

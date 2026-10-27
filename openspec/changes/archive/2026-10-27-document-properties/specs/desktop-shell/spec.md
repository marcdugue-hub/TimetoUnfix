# Spec Delta

## ADDED Requirements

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
- **THEN** the title of that window is "Plan 2027 - unFIX board", no other window is opened, and the document and the history are unchanged

#### Scenario: Desktop: an opened file names its window after its title

- **WHEN** in the desktop app the user opens a file whose manifest names the title "Plan 2027"
- **THEN** the title of the new window is "Plan 2027 - unFIX board"

#### Scenario: Desktop: a save keeps the document title

- **WHEN** in the desktop app the window has the file `plan.ttufx` and the document the title "Plan 2027", and the user presses Save
- **THEN** the document is written into `plan.ttufx`, no dialog is shown, and the title of the window is still "Plan 2027 - unFIX board"

#### Scenario: Desktop: removing the title restores the file name

- **WHEN** in the desktop app the window has the file `plan.ttufx` and the document the title "Plan 2027", and the user erases the Title in the Properties dialog and presses Apply
- **THEN** the title of the window is "plan.ttufx - unFIX board"

#### Scenario: Desktop: the shell ignores a title it cannot use

- **WHEN** the page of the desktop app sends a number, and then a text of 201 characters, as the title of its document
- **THEN** the title of the window does not change and no error reaches the user

## MODIFIED Requirements

### Requirement: Windows are real windows that know their file

The system SHALL open a document in a new application window, to which the shell hands the document without delay and without any dependence on a browser's popup rules, so that the answer is never `blocked`. A new window that was not opened for a document SHALL start on the starting board of `starter-board`, not on an empty document. When the test hook is on, such a window SHALL start blank, so that a test controls its document from an empty board. The title of a window SHALL name the title of its document when the document has one, and otherwise its file, then the name of the application (see "The document title reaches the window title"); a window is named after its file until its page gives it a title.

#### Scenario: Open gives a real window

- **WHEN** the user opens a valid file through the native dialog
- **THEN** a second application window shows the document of the file and the first window is unchanged

#### Scenario: A window is never blocked

- **WHEN** the user opens a valid file ten times in a row
- **THEN** ten windows are opened, the alert for a blocked window is never shown, and each shows the document of the file

#### Scenario: A window opened without a document starts blank

- **WHEN** the application starts with the test hook on and no document
- **THEN** the window holds a new, empty document and its title is the name of the application

#### Scenario: A window opened without a document starts on the starting board

- **WHEN** the application starts normally, with no document and no test hook
- **THEN** the window holds the starting document of `starter-board`, one Fully Integrated Base, and its title is the name of the application

#### Scenario: The title names the file

- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the save

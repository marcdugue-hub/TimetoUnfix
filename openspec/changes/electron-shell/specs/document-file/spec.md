# Spec Delta

## MODIFIED Requirements

### Requirement: Saving a document

The system SHALL offer a Save command, from a button of the toolbar and from the keyboard with Cmd+S on macOS and Ctrl+S elsewhere, that gives the user the whole document as one file with the extension `.ttufx`. The keyboard shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for saving the page. When a shape is open for editing, Save SHALL first end the edit session as a click outside the shape would, so that the file holds what was typed. The suggested name SHALL be `untitled.ttufx` for a document that was not opened from a file, and the name of the file otherwise. The file SHALL be produced by the core from the document and handed to the host as bytes; the page SHALL NOT interpret or alter them. Saving SHALL NOT change the document, its history, its selection or its camera, except for the end of an edit session described above. The web host cannot write in place: every Save downloads a file. The desktop host remembers the file of a window, the one it was opened from or last saved to: Save in a window that has a file SHALL write the document into that file, with no dialog, and in a window that has none SHALL show the native save dialog with the suggested name, after which the chosen file is the file of the window.

#### Scenario: Save gives a .ttufx file
- **WHEN** the user creates a shape and chooses Save
- **THEN** the host receives a file named `untitled.ttufx`

#### Scenario: Save keeps the name of the opened file
- **WHEN** the user opens a file named `plan.ttufx` and chooses Save in the window where the file was opened
- **THEN** the host receives a file named `plan.ttufx`

#### Scenario: Save changes nothing in the session
- **WHEN** the user draws a shape, selects it, chooses Save, and presses undo
- **THEN** the selection was kept by the save and the undo removes the shape, as if no save had happened

#### Scenario: Save from the keyboard
- **WHEN** the user creates a shape and presses the save shortcut
- **THEN** the host receives the same file as from the Save button, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Save while a text is open keeps the text
- **WHEN** the user types "Plan" in a post-it without leaving it and presses the save shortcut
- **THEN** the file that the host receives holds the text "Plan" in that post-it

#### Scenario: Desktop: the first Save asks where
- **WHEN** in the desktop app the user creates a shape in a window that has no file and chooses Save, and the dialog answers a path
- **THEN** the save dialog was shown once with the suggested name `untitled.ttufx`, and the file at that path holds the document

#### Scenario: Desktop: Save writes in place
- **WHEN** in the desktop app the user opens a file, changes the document in the new window, and chooses Save
- **THEN** no dialog is shown and the opened file now holds the changed document

#### Scenario: Desktop: Save twice asks once
- **WHEN** in the desktop app the user saves a new document, changes it, and saves again
- **THEN** the save dialog was shown once, and the file holds the document as of the second save

#### Scenario: Desktop: Saving in place keeps the session
- **WHEN** in the desktop app the user draws a shape, selects it, saves in place, and presses undo
- **THEN** the selection was kept by the save and the undo removes the shape

#### Scenario: Desktop: Canceling the save dialog writes nothing
- **WHEN** in the desktop app the user chooses Save in a window that has no file and cancels the dialog
- **THEN** no file is written, the document is unchanged, and the next Save shows the dialog again

### Requirement: Opening a document in a new window

The system SHALL offer an Open command, from a button of the toolbar and from the keyboard with Cmd+O on macOS and Ctrl+O elsewhere, that asks the host for a file and opens the document in it in a new window, without asking for confirmation. The shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for opening a file. The window where the user asked SHALL stay as it is, with its document, history, selection, tool and camera. In the web build the new window is a new browser tab; the desktop shell gives a real window (`desktop-shell`). The opened document SHALL equal the saved one exactly: the shapes, their paint order, their parents, the settings, the counter of ids and the assets, with every number identical bit for bit. The new window SHALL start a fresh session: the history is empty, nothing is selected, no tool is armed and the camera is at its default position. Ids issued after opening SHALL continue from the saved counter. When the user cancels the file chooser, no window SHALL be opened. The file SHALL be checked before any window is opened (see "Files that are refused"). The new window SHALL remember the name of the file, for Save; on the desktop host it SHALL remember the file itself, so that Save writes into it. When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the document in a new window with one click; the alert goes away when the link is used. The desktop host never blocks a window.

#### Scenario: Open restores the saved document
- **WHEN** the user creates a Base, a Crew bar inside it and a Turf, saves, and opens the saved file
- **THEN** the document of the new window equals the document that was saved

#### Scenario: Fractional positions are exact
- **WHEN** the user drags a Base by a distance that is not a whole number, saves, and opens the file
- **THEN** every position and size in the document of the new window is identical to the saved one

#### Scenario: The setting travels with the file
- **WHEN** the user turns the non-overlap switch off, saves, and opens the file
- **THEN** the switch is off in the new window

#### Scenario: Open starts a fresh session in the new window
- **WHEN** a file is opened from a window where shapes are selected, a tool is armed, the history holds steps and the camera has moved
- **THEN** in the new window nothing is selected, no tool is armed, undo and redo do nothing, and the camera is at its default position

#### Scenario: Open leaves the current window as it is
- **WHEN** a file is opened from a window where a shape is selected, the history holds a step and the camera has moved
- **THEN** in the window where the user asked, the document, the selection, the camera and the history are exactly as they were, and undo still reverts the step

#### Scenario: Ids continue after opening
- **WHEN** the user creates a shape, deletes it, saves, opens the file and creates another shape in the new window
- **THEN** the new shape has an id different from the deleted one

#### Scenario: Open does not replace the current document
- **WHEN** the user draws a shape and then opens a file holding another document
- **THEN** the current window still shows only its own shapes, and the new window shows only the shapes of the file

#### Scenario: Open asks for no confirmation
- **WHEN** the current document has changes that were never saved and the user opens a file
- **THEN** no confirmation is asked and the file opens in a new window

#### Scenario: Open from the keyboard
- **WHEN** the user presses the open shortcut and chooses a valid file
- **THEN** a new window opens on that document, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Canceling the chooser opens nothing
- **WHEN** the user presses the open shortcut and cancels the file chooser
- **THEN** no new window is opened and the current window is unchanged

#### Scenario: The new window remembers the name of the file
- **WHEN** the user opens a file named `plan.ttufx` and chooses Save in the new window
- **THEN** the host receives a file named `plan.ttufx`

#### Scenario: A blocked window offers a link
- **WHEN** the browser refuses to open the new window for a valid file
- **THEN** an alert in the window where the user asked says that the window was blocked and holds a link, and using the link opens the document in a new window and removes the alert

#### Scenario: Desktop: Open shows the native dialog and a real window
- **WHEN** in the desktop app the user chooses Open and the dialog answers a valid file
- **THEN** the open dialog was shown once, a second application window shows the document, and no file chooser of the page was used

#### Scenario: Desktop: A refused file opens no window
- **WHEN** in the desktop app the user chooses Open and the dialog answers a file that is not a valid document
- **THEN** an alert in the window where the user asked says that the file is not a valid document, and no second window exists

## ADDED Requirements

### Requirement: Saving under another name

The system SHALL offer a Save As command from the keyboard with Cmd+Shift+S on macOS and Ctrl+Shift+S elsewhere, and from the File menu of the desktop app, and SHALL NOT add a button for it to the toolbar. Save As SHALL do what Save does (end an open edit session, produce the same bytes, change nothing in the session) and SHALL cancel the key event so that the browser shows no dialog of its own. The web host SHALL give the same download as Save. The desktop host SHALL always show the native save dialog, suggesting the name of the current file, and when a file is chosen SHALL write the document there and make it the file of the window; the previous file SHALL be left as it was. A canceled dialog SHALL change nothing.

#### Scenario: Save As from the keyboard gives the same file in the browser
- **WHEN** in the web build the user creates a shape and presses the save-as shortcut
- **THEN** the host receives the same file as from Save, and the key event is canceled by the page so that the browser shows no dialog of its own

#### Scenario: Desktop: Save As asks even when the window has a file
- **WHEN** in the desktop app the user opens `plan.ttufx` in a window and chooses Save As
- **THEN** the save dialog is shown once, suggesting the name `plan.ttufx`

#### Scenario: Desktop: Save As moves the window to the new file
- **WHEN** in the desktop app the user opens `plan.ttufx`, saves it as `other.ttufx`, changes the document, and chooses Save
- **THEN** `other.ttufx` holds the changed document, `plan.ttufx` holds the document it had before, and no dialog was shown for the last Save

#### Scenario: Desktop: Canceling Save As keeps the file of the window
- **WHEN** in the desktop app the user opens `plan.ttufx`, chooses Save As and cancels, changes the document, and chooses Save
- **THEN** `plan.ttufx` holds the changed document and the save dialog was shown once

### Requirement: A file that cannot be written or read is reported

The system SHALL tell the user, in an alert in the window where they asked, in the interface language, when the host cannot write the file of a Save or Save As, or cannot read the file of an Open, and SHALL change nothing else: the document, its history, its selection and its camera, the file of the window, the previous content of the file that failed to be written, and the windows that exist. The alert SHALL go away when the user saves or opens again with success, like the alert of a refused file.

#### Scenario: Desktop: A file that cannot be written is reported
- **WHEN** in the desktop app the user chooses Save As and the dialog answers a path in a folder that does not exist
- **THEN** an alert says that the file could not be saved, the document and the history are unchanged, and the window has no file

#### Scenario: Desktop: A failed Save keeps the file of the window
- **WHEN** in the desktop app a window has a file, the file is replaced by a folder of the same name, and the user chooses Save
- **THEN** an alert says that the file could not be saved, and the window keeps its file

#### Scenario: Desktop: A file that cannot be read is reported
- **WHEN** in the desktop app the user chooses Open and the dialog answers a path that does not exist
- **THEN** an alert says that the file could not be read and no window is opened

#### Scenario: Desktop: The alert goes away
- **WHEN** an alert for a file that could not be written is shown and the user saves to a valid path
- **THEN** the alert is no longer shown

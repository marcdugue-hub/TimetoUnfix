# Spec Delta

## MODIFIED Requirements

### Requirement: Saving a document

The system SHALL offer a Save command, from a button of the toolbar and from the keyboard with Cmd+S on macOS and Ctrl+S elsewhere, that gives the user the whole document as one file with the extension `.ttufx`. The keyboard shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for saving the page. When a shape is open for editing, Save SHALL first end the edit session as a click outside the shape would, so that the file holds what was typed. The suggested name SHALL be `untitled.ttufx` for a document that was not opened from a file, and the name of the file otherwise. The file SHALL be produced by the core from the document and handed to the host as bytes; the page SHALL NOT interpret or alter them. Saving SHALL NOT change the document, its history, its selection or its camera, except for the end of an edit session described above.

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

### Requirement: Files that are refused

The system SHALL refuse to open a file written with a format version newer than the one it knows, and SHALL refuse a file that is not a valid `.ttufx`: not a ZIP archive, missing `manifest.json` or `document.json`, a manifest or document that cannot be read, a shape of a kind that has no definition, or an asset that is declared but missing or whose content does not match its declared identity. The file SHALL be checked before a window is opened. A refused file SHALL open no window and SHALL leave the current document, history, selection and camera exactly as they were. The user SHALL be told in an alert, in the interface language, in the window where they asked to open it, whether the file comes from a newer version or is not a valid document.

#### Scenario: A file from a newer format is refused
- **WHEN** the user opens a file whose manifest has a format version greater than 1
- **THEN** an alert says that the file was written by a newer version of the application, no window is opened, and the document is unchanged

#### Scenario: A file that is not an archive is refused
- **WHEN** the user opens a file that is not a ZIP archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file without a document is refused
- **WHEN** the user opens an archive that has a manifest but no `document.json`
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with an unknown kind is refused
- **WHEN** the user opens a file whose document holds a shape of a kind that is not defined
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A file with a missing asset is refused
- **WHEN** the user opens a file whose document declares an asset that is not in the archive
- **THEN** an alert says that the file is not a valid document, no window is opened, and the document is unchanged

#### Scenario: A refused file leaves the session untouched
- **WHEN** a shape is selected, the history holds a step, and the user opens a refused file
- **THEN** the shape is still selected and undo still reverts the step

#### Scenario: The alert goes away
- **WHEN** the alert of a refused file is shown and the user opens a valid file
- **THEN** the alert is no longer shown in the window where the user asked

## ADDED Requirements

### Requirement: Opening a document in a new window

The system SHALL offer an Open command, from a button of the toolbar and from the keyboard with Cmd+O on macOS and Ctrl+O elsewhere, that asks the host for a file and opens the document in it in a new window, without asking for confirmation. The shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for opening a file. The window where the user asked SHALL stay as it is, with its document, history, selection, tool and camera. In the web build the new window is a new browser tab; the desktop shell gives a real window. The opened document SHALL equal the saved one exactly: the shapes, their paint order, their parents, the settings, the counter of ids and the assets, with every number identical bit for bit. The new window SHALL start a fresh session: the history is empty, nothing is selected, no tool is armed and the camera is at its default position. Ids issued after opening SHALL continue from the saved counter. When the user cancels the file chooser, no window SHALL be opened. The file SHALL be checked before any window is opened (see "Files that are refused"). The new window SHALL remember the name of the file, for Save. When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the document in a new window with one click; the alert goes away when the link is used.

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

## REMOVED Requirements

### Requirement: Opening a document
**Reason**: Open no longer replaces the current document. It opens the file in a new window, so the current document is never lost and no confirmation is needed (`docs/ux-optimisations.md`).
**Migration**: See "Opening a document in a new window". Every scenario of the old requirement has its counterpart there, restated for the new window: "Open restores the saved document", "Fractional positions are exact", "The setting travels with the file", "Open starts a fresh session in the new window", "Ids continue after opening"; "Open replaces the current document" becomes "Open does not replace the current document".

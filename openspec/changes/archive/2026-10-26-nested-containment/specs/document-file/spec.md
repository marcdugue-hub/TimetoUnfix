# Spec Delta

## MODIFIED Requirements

### Requirement: Opening a document in a new window

The system SHALL offer an Open command, from a button of the toolbar and from the keyboard with Cmd+O on macOS and Ctrl+O elsewhere, that asks the host for a file and opens the document in it in a new window, without asking for confirmation. The shortcut SHALL do what the button does, and the page SHALL keep the browser from showing its own dialog for opening a file. The window where the user asked SHALL stay as it is, with its document, history, selection, tool and camera. In the web build the new window is a new browser tab; the desktop shell gives a real window (`desktop-shell`). The opened document SHALL equal the saved one exactly — the shapes, their paint order, the settings, the counter of ids and the assets, with every number identical bit for bit — except the parents, which are recomputed once in memory as "The parents of an opened document are recomputed" states, and the file SHALL stay as it was until the next save. The new window SHALL start a fresh session: the history is empty, nothing is selected, no tool is armed and the camera is at its default position. Ids issued after opening SHALL continue from the saved counter. When the user cancels the file chooser, no window SHALL be opened. The file SHALL be checked before any window is opened (see "Files that are refused"). The new window SHALL remember the name of the file, for Save; on the desktop host it SHALL remember the file itself, so that Save writes into it. When the browser blocks the new window, the window where the user asked SHALL say so in an alert, in the interface language, with a link that opens the document in a new window with one click; the alert goes away when the link is used. The desktop host never blocks a window.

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

### Requirement: The parents of an opened document are recomputed

When a document is opened, the system SHALL recompute once, in memory, the parent of every shape that can be contained, from the bottom of the paint order to the top, by the rule of "Membership of a created shape" in `shape-lifecycle`, so that a file written before this change, or edited by hand, opens with the tree that its drawing shows. The recomputation SHALL NOT change the position, the size, the kind, the text, the fill, the style or the groups of a shape, SHALL NOT change the paint order, SHALL NOT be an undo step and SHALL NOT put anything in the history. The file SHALL be written again only at the next save, with the recomputed parents, and the format version SHALL stay 1: the `parent` field keeps its meaning and a file written before this change already holds it. A `parent` that names a shape the file does not hold, or that does not follow the rule of "Membership of a created shape", SHALL be replaced by the parent the place gives, without an error and without refusing the file.

#### Scenario: Opening an older file recomputes the parents
- **WHEN** a `.ttufx` file holds a Base and a Crew bar whose center lies inside the Base, and the Crew bar has no parent
- **THEN** the opened document gives the Crew bar that Base as its parent, and dragging the Base moves the Crew bar

#### Scenario: A parent that names an unknown shape is replaced
- **WHEN** a `.ttufx` file gives a Crew bar a parent `no-such-shape`
- **THEN** the document opens without an error and the Crew bar has the parent its place gives

#### Scenario: A parent that the place does not give is replaced
- **WHEN** a `.ttufx` file gives a Crew bar outside every container a Base as its parent
- **THEN** the document opens without an error and the Crew bar has no parent

#### Scenario: Saving after an open writes the recomputed parents
- **WHEN** a `.ttufx` file whose Crew bar has no parent is opened and saved again
- **THEN** the `document.json` of the new file gives the Crew bar the Base that its place gives

#### Scenario: The recomputation is not an undo step
- **WHEN** a file whose parents are recomputed at the open is opened and the user presses undo
- **THEN** nothing changes: the history of the new window is empty

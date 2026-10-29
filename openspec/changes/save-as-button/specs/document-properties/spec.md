## MODIFIED Requirements

### Requirement: The Properties dialog opens from the File group

The system SHALL add a **Properties** button to the File group of the top bar, immediately after
Save As and before any later command (see `icon-toolbar`), with a pictogram from the open-license set of
`assets/pictos/`, no visible word, and an accessible name and a tooltip in the language of the
interface ("Properties" in English, "Propriétés" in French, see `i18n`). Pressing the button SHALL
open a modal dialog named after the command, holding three fields filled with the current properties
of the document: **Title** and **Author**, single-line text fields, and **Description**, a rich text
field (`rich-text`). The dialog SHALL be the only one at a time: a second Properties command while it
is open SHALL change nothing. It SHALL be closed by its Apply button, by its Cancel button and by
Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open — Tab from its
last control SHALL reach its first one and Shift and Tab from its first SHALL reach its last — and
closing it SHALL put the focus back on the Properties button, whatever opened it. While the dialog is
open the board SHALL take no pointer event and no key, as it does for `help-dialog`. Opening the
dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the
history.

#### Scenario: The Properties button opens the dialog

- **WHEN** the board is opened and the user presses the Properties button of the File group
- **THEN** a modal dialog named "Properties" is shown, holding a Title field, an Author field and a Description field, and it is the only dialog of the page

#### Scenario: The dialog shows the current values

- **WHEN** a file that names the title "Plan 2027", the author "Alice" and the description "La revue de **mars**" is opened, and the user presses the Properties button of the new window
- **THEN** the Title field holds "Plan 2027", the Author field holds "Alice", and the Description field shows "La revue de" with "mars" in bold

#### Scenario: A file without properties opens the dialog empty

- **WHEN** a `.ttufx` file whose manifest names no author and no title and whose document holds no description is opened, and the user presses the Properties button
- **THEN** the three fields are empty

#### Scenario: A second Properties command opens nothing new

- **WHEN** the Properties dialog is open and the user presses the Properties button again
- **THEN** exactly one dialog is shown, with the values it was showing, and the document and the history are unchanged

#### Scenario: Escape closes the Properties dialog

- **WHEN** the Properties dialog is open and the user presses Escape
- **THEN** the dialog is closed and the focus is on the Properties button

#### Scenario: The focus stays inside the Properties dialog

- **WHEN** the Properties dialog is open and the user presses Tab until the last control of the dialog has the focus and then Tab again
- **THEN** the focus is on the first control of the dialog, and Shift and Tab from it reaches the last one

#### Scenario: The keyboard of the board does nothing while the Properties dialog is open

- **WHEN** a shape is selected, the Properties dialog is open, and the user presses Delete and then the select-all shortcut
- **THEN** the shape is still selected, the document and the history are unchanged, and the dialog is still open

#### Scenario: Opening the Properties dialog leaves the session as it is

- **WHEN** a shape is selected, a creation tool is armed, the camera has moved and the history holds a step, and the user opens the Properties dialog and closes it with Escape
- **THEN** the selection, the armed tool, the camera and the history are exactly as they were, and undo still reverts the step

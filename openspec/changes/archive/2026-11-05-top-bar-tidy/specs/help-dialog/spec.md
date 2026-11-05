# Spec Delta

## MODIFIED Requirements

### Requirement: The Help dialog opens from the top bar and from the question mark key

The system SHALL show a modal Help dialog that can be opened three ways and always shows the same
content: with the Help button of the File group of the top bar (see `icon-toolbar`), with the
Help entry of the application menu of the desktop app (see `desktop-shell`), and with the `?` key.
The `?` key SHALL open the dialog only when no shape is open for editing and no dialog is open; a
`?` typed while a shape is open SHALL stay in the text of that shape and SHALL open nothing. The
dialog SHALL be named "Help" in English and "Aide" in French (see `i18n`), and its Help button SHALL
carry the same name in the language of the interface. Opening the dialog SHALL NOT change the
document, the selection, the armed tool, the camera or the history. The Help button is a control of
the page, so a press on it ends a shape that is open for editing exactly as a press on any other
control of the page does (see `rich-text`). Only one dialog SHALL exist at a time: a second help
command while it is open SHALL change nothing.

#### Scenario: The Help button opens the dialog

- **WHEN** the board is opened and the user presses the Help button of the File group
- **THEN** the Help dialog is shown, it is named "Help", and it holds the Shortcuts tab and the Licenses and credits tab

#### Scenario: The question mark key opens the dialog

- **WHEN** the board is opened, no shape is open for editing and no dialog is open, and the user presses the `?` key
- **THEN** the Help dialog is shown on the Shortcuts tab

#### Scenario: A question mark typed in a text stays in the text

- **WHEN** a post-it is open for editing and the user types `?`
- **THEN** no dialog is shown and the post-it holds the character `?`

#### Scenario: A question mark does not open a second dialog

- **WHEN** the Help dialog is open and the user presses the `?` key
- **THEN** exactly one dialog is shown and it stays on the tab it was showing

#### Scenario: Opening the dialog leaves the session as it is

- **WHEN** a shape is selected, a creation tool is armed and the user presses the Help button
- **THEN** the shape is still selected, the tool is still armed, the document and the history are unchanged, and the dialog is shown

### Requirement: The Help dialog is modal and leaves the board and its history untouched

The system SHALL make the Help dialog modal: while it is open, a press on the board SHALL NOT reach
it and SHALL change neither the selection nor the document, and the keys and the clipboard events of
the board SHALL NOT act on the board or on its history. The dialog SHALL be closed by Escape and by
its close button, named "Close" in English and "Fermer" in French, and by nothing else. The focus
SHALL stay inside the dialog while it is open — Tab from its last control SHALL reach its first one
and Shift and Tab from its first SHALL reach its last — and closing the dialog SHALL put the focus
back on the Help button of the File group, whatever opened it. Opening and closing the dialog
SHALL add no undo step and SHALL change nothing in the document, the selection or the history.

#### Scenario: Escape closes the dialog

- **WHEN** the Help dialog is open and the user presses Escape
- **THEN** the dialog is closed, the focus is on the Help button, and the document and the history are unchanged

#### Scenario: The close button closes the dialog

- **WHEN** the Help dialog is open and the user presses its close button
- **THEN** the dialog is closed and the focus is on the Help button

#### Scenario: The focus stays inside the dialog

- **WHEN** the Help dialog is open and the user presses Tab until the last control of the dialog has the focus and then Tab again
- **THEN** the focus is on the first control of the dialog, and Shift and Tab from it reaches the last one

#### Scenario: The keyboard of the board does nothing while the dialog is open

- **WHEN** a shape is selected, the Help dialog is open and the user presses Delete and then the select-all shortcut
- **THEN** the shape is still selected, the document and the history are unchanged, and the dialog is still open

#### Scenario: A press on the board does not reach it while the dialog is open

- **WHEN** the Help dialog is open and the user presses the empty board
- **THEN** the selection is unchanged, the dialog is still open and no shape was created

#### Scenario: The dialog adds no undo step

- **WHEN** the user opens the Help dialog, presses its two tabs and closes it, and then presses the undo shortcut
- **THEN** the document and the history are as they were before the dialog was opened, with no step for the dialog

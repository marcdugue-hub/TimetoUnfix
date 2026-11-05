# Spec Delta

## MODIFIED Requirements

### Requirement: The Export button opens the Export dialog

The system SHALL offer an Export command as a button of the File group (see `icon-toolbar`), after Properties and before Help, icon only, with an accessible name and a tooltip in the language of the interface (see `i18n`), and from the keyboard with Cmd+Shift+X on macOS and Ctrl+Shift+X elsewhere. The button and the key SHALL do the same thing, and the page SHALL keep the browser from acting on the key, also while a text is open (the key is no shortcut of the text editor). Pressing the button, or the key, SHALL end an open text edit session first, as Save does (see `document-file`), then open a modal **Export dialog** named after the command. The dialog SHALL be the only one at a time: a second Export command while it is open SHALL change nothing. It SHALL be closed by its Export button after the file is given to the host, by its Cancel button and by Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open (Tab from its last control reaches its first, Shift and Tab from its first reaches its last), closing it SHALL put the focus back on the Export button, and every control SHALL be reachable and operable with the keyboard. While the dialog is open the board SHALL take no pointer event and no key, as for `help-dialog`. Opening or closing the dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the history. When the document holds no shape the button SHALL be disabled, SHALL stay in the File group and SHALL show a tooltip that says there is nothing to export, and the key SHALL do nothing. The export of a selection, of a frame and a PDF file are not offered.

#### Scenario: The Export button is the last of the File group and opens the dialog
- **WHEN** the board holds a Crew bar and the user presses the Export button
- **THEN** the Export dialog opens, the Export button is the button immediately to the right of Properties and the one immediately to the left of Help (the scenario keeps its name, the last button of the group is now Help), and nothing in the document has changed

#### Scenario: The shortcut opens the dialog
- **WHEN** the board holds a Crew bar and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the Export dialog opens, and the browser shows no dialog of its own

#### Scenario: An empty document disables the button
- **WHEN** the board holds no shape
- **THEN** the Export button is disabled and its tooltip says that there is nothing to export, and pressing the shortcut opens no dialog

#### Scenario: The button is enabled with the first shape
- **WHEN** the board is empty and the user creates one shape
- **THEN** the Export button is enabled, and it is disabled again after the user undoes the creation

#### Scenario: Escape closes the dialog and writes nothing
- **WHEN** the Export dialog is open and the user presses Escape
- **THEN** the dialog closes, the focus is back on the Export button, no file is given to the host, and the document is as it was

#### Scenario: Cancel closes the dialog and writes nothing
- **WHEN** the user changes the format and the scale in the dialog and presses Cancel
- **THEN** the dialog closes, no file is given to the host, and the document records no export choice

#### Scenario: The dialog is operable with the keyboard
- **WHEN** the Export dialog is open and the user presses Tab from its last control, then Shift and Tab from its first control
- **THEN** the focus goes to the first control, then back to the last, and never leaves the dialog

#### Scenario: A second Export command changes nothing
- **WHEN** the Export dialog is open and the user presses Cmd+Shift+X or Ctrl+Shift+X again
- **THEN** exactly one Export dialog is open

#### Scenario: The key works while a text is open
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses Cmd+Shift+X on macOS or Ctrl+Shift+X elsewhere
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

#### Scenario: The command ends an open text edit
- **WHEN** a Post-it is open for editing with the text "Alpha" typed and the user presses the Export button
- **THEN** the text edit session has ended, the Post-it holds "Alpha", and the Export dialog is open

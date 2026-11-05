## ADDED Requirements

### Requirement: The Properties dialog sets the language of a document that starts in English

The Properties dialog SHALL hold a **Language** selector that offers exactly two choices, **English**
and **Français**, each written in its own language whatever the language of the interface, and
that changes the language of the document, so that the web build, which has no native menu, keeps a
way to change it (see `i18n`). When the dialog opens, the selector SHALL show the language of the
window: the language that the document records and, when it records none, English (the locale of
the host chooses nothing). Apply SHALL write the language that the selector holds into the document
only when it differs from the one that the selector showed at opening, with the same effect as the
Language submenu of the View menu (see `desktop-shell`) and the same field of the document
(`document-file`): the interface, the legend, the menu of the shell and the dialogs of the shell are
written in the chosen language at once and without a reload, and the shapes, the settings, the
selection, the armed tool, the camera and an open text stay exactly as they were. Apply with the
selector left as it was SHALL write no language, so that a document that records none still records
none and the application never invents one. Cancel and Escape SHALL write no language. Applying a
language SHALL NOT be an undo step and SHALL put nothing in the history, SHALL mark the document
modified as every change of its language does (see `undo-redo`), and, the dialog being modal and
closed by Apply, the dialog SHALL open again in the new language. The selector SHALL be a control
with an accessible name of its own and SHALL be reachable and operable with the keyboard.

#### Scenario: The selector offers the two languages
- **WHEN** the Properties dialog is open
- **THEN** it holds a Language selector whose choices are "English" and "Français", in that order, and it holds no other choice

#### Scenario: The selector shows the language of the window
- **WHEN** a window opens a file whose document records French on a host whose locale is English, and the user presses the Properties button
- **THEN** the selector shows "Français"

#### Scenario: A window without a language shows English
- **WHEN** the board is opened on a new document with a French locale and the user presses the Properties button
- **THEN** the selector shows "English" and the document records no language

#### Scenario: Apply with another language changes the language of the document
- **WHEN** in the web build the interface is in English, a legend is on the board, and the user chooses "Français" in the selector and presses Apply
- **THEN** the dialog is closed, the document records `fr`, the interface is in French, the legend reads "Légende", and the Properties button is named "Propriétés"

#### Scenario: The web build changes language through Properties
- **WHEN** in the web build the user presses the Properties button, chooses a language and presses Apply
- **THEN** the language of the interface is the chosen one, although the page holds no language control and no native menu

#### Scenario: A selector left alone records no language
- **WHEN** a new document records no language, the user types the Title "Plan" in the Properties dialog, presses Apply, saves, and reads `document.json` of the file
- **THEN** the document has no `language` field

#### Scenario: Cancel keeps the language
- **WHEN** the user chooses the other language in the selector and presses Cancel, and then opens the dialog again
- **THEN** the interface and the document are in the language they had, and the selector shows it

#### Scenario: Escape keeps the language
- **WHEN** the user chooses the other language in the selector and presses Escape
- **THEN** the dialog is closed, the interface and the document are in the language they had, and the history holds the same steps

#### Scenario: The dialog opens again in the new language
- **WHEN** the interface is in English, and the user applies "Français" in the Properties dialog and presses the Properties button again
- **THEN** the dialog is named "Propriétés" and its selector shows "Français"

#### Scenario: Applying a language leaves the session as it is
- **WHEN** a shape is selected, a creation tool is armed, the camera has moved and the history holds a step, and the user applies the other language in the Properties dialog
- **THEN** the selection, the armed tool, the camera, the shapes and the settings are as they were, and the document records the chosen language

#### Scenario: Applying a language is not an undo step
- **WHEN** the user drags a Base, saves, applies the other language in the Properties dialog, and presses undo once
- **THEN** the history held one step before and after the Apply, the Apply marked the document modified, the undo took the Base back, and the document still records the chosen language

#### Scenario: The selector works with the keyboard
- **WHEN** the focus is on the Language selector and the user changes its value with the keyboard and presses Apply
- **THEN** the document records the chosen language

## MODIFIED Requirements

### Requirement: The Properties dialog opens from the File group

The system SHALL add a **Properties** button to the File group of the top bar, immediately after
Save As and before any later command (see `icon-toolbar`), with a pictogram from the open-license set of
`assets/pictos/`, no visible word, and an accessible name and a tooltip in the language of the
interface ("Properties" in English, "Propriétés" in French, see `i18n`). Pressing the button SHALL
open a modal dialog named after the command, holding three fields filled with the current properties
of the document: **Title** and **Author**, single-line text fields, and **Description**, a rich text
field (`rich-text`), and a **Language** selector, placed between Author and Description (see "The
Properties dialog sets the language of a document that starts in English"). The dialog SHALL be the only one at a time: a second Properties command while it
is open SHALL change nothing. It SHALL be closed by its Apply button, by its Cancel button and by
Escape, and by nothing else. The focus SHALL stay inside the dialog while it is open — Tab from its
last control SHALL reach its first one and Shift and Tab from its first SHALL reach its last — and
closing it SHALL put the focus back on the Properties button, whatever opened it. While the dialog is
open the board SHALL take no pointer event and no key, as it does for `help-dialog`. Opening the
dialog SHALL change nothing in the document, the selection, the armed tool, the camera or the
history.

#### Scenario: The Properties button opens the dialog

- **WHEN** the board is opened and the user presses the Properties button of the File group
- **THEN** a modal dialog named "Properties" is shown, holding a Title field, an Author field, a Language selector and a Description field, and it is the only dialog of the page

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

## REMOVED Requirements

### Requirement: The Properties dialog sets the language of the document
**Reason**: A window without a language shows English, not the language of the host, so the scenario of the host language is replaced.
**Migration**: Read "The Properties dialog sets the language of a document that starts in English".

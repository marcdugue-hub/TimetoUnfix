# document-properties Specification

## Purpose
Gives the document three properties of its own — a title, an author and a free description — edited
in one modal dialog, shown in the title of the window, and carried by the file, so that a saved board
says what it is and who made it without a shape on the board.

## Requirements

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

### Requirement: The properties are written when the dialog is applied

Applying the dialog SHALL write the three fields into the document as the user left them: the title
and the author as single-line texts with their surrounding spaces removed, and the description as the
text of the format of `rich-text`, produced from what its editor holds. A field left empty after
those spaces are removed SHALL be absent from the document, so that the application never invents a
title, an author or a description, and a field emptied that held a value SHALL be removed. Applying
SHALL close the dialog, SHALL put the focus back on the Properties button, SHALL change the window
title as "The window title shows the title of the document" states, SHALL NOT be an undo step and
SHALL NOT put anything in the history (see `undo-redo`). Cancel and Escape SHALL close the dialog
without writing anything. The description SHALL be drawn nowhere on the board and SHALL be exported
as no shape: it belongs to the document and not to its drawing.

#### Scenario: Apply writes the three fields

- **WHEN** the user fills the Title with "Plan 2027", the Author with "Alice" and the Description with "La revue de mars", presses Apply, and opens the dialog again
- **THEN** the three fields hold those values, and the dialog is the only one of the page

#### Scenario: Apply writes the description in the format of a text

- **WHEN** the user writes "La revue de mars" in the Description, selects "mars" and presses the bold button of the toolbar of the dialog, presses Apply, and opens the dialog again
- **THEN** the Description field shows "mars" in bold

#### Scenario: Cancel changes nothing

- **WHEN** the Title holds "Plan 2027", the user types another title, another author and another description, and presses Cancel, and then opens the dialog again
- **THEN** the three fields hold the values they had before the dialog was opened

#### Scenario: Escape changes nothing

- **WHEN** the user types a title, an author and a description in the dialog and presses Escape, and then opens the dialog again
- **THEN** the three fields hold the values they had before the dialog was opened, and the history holds the same steps

#### Scenario: An emptied field is absent

- **WHEN** the document holds the title "Plan 2027", the user erases the Title field, presses Apply, saves the document and reads `manifest.json` of the file
- **THEN** the manifest has no `title` field

#### Scenario: The title and the author are single-line fields

- **WHEN** the Properties dialog is open
- **THEN** the Title field and the Author field are single-line text fields, each with its own name, and the Description field is a rich text editor with a toolbar

#### Scenario: The description is drawn nowhere

- **WHEN** the user writes a description, presses Apply, and reads the board and `document.json` of the saved file
- **THEN** the board shows the same shapes as before, and no shape of `document.json` holds the text of the description

### Requirement: The description is formatted with the text toolbar

The dialog SHALL give the Description the formatting of a text: the same stored format, the same
writing rules and the same button row as the toolbar of an open text — bold, italic, underline,
strikethrough, heading 1, 2 and 3, bullet list, link, and align left, center and right — with the
same effect as their shortcuts (the strikethrough button, which has no shortcut, with the effect of
"Strikethrough" in `rich-text`), each with an accessible name and a tooltip in the language of the interface, and a
button shown pressed when the caret or the selection has that format. The board's formatting
shortcuts SHALL act inside the Description field while the dialog is open, as they do in an open
text. The row SHALL NOT change the size or the place of the dialog. The font sub-menu and the text
colour sub-menu of a shape's toolbar SHALL NOT be shown: they style a shape, and the description holds
no shape (see `text-style` and `rich-text`).

#### Scenario: The toolbar of the dialog formats the description

- **WHEN** the user writes "La revue de mars" in the Description, selects "mars" and presses the bold button of the dialog's toolbar, and presses Apply and then opens the dialog again
- **THEN** the Description shows "mars" in bold, and the bold button is pressed when the caret is inside it

#### Scenario: A heading button makes a heading in the description

- **WHEN** the user writes "Plan" in the Description, with the caret in it and nothing selected, presses the heading 2 button and then the center button, and presses Apply
- **THEN** the description of the document is the line `::center:: ## Plan`

#### Scenario: A link is created in the description

- **WHEN** the user writes "site" in the Description, selects it, presses the link button, types `exemple.org` and presses Enter, and presses Apply
- **THEN** the description of the document holds `[site](https://exemple.org)`

#### Scenario: The description has no font or text colour menu

- **WHEN** the Properties dialog is open
- **THEN** the toolbar of the Description holds the marks (bold, italic, underline and strikethrough), the three headings, the bullet, the link and the three alignments, and holds no font button and no text colour button

#### Scenario: A description read from a file shows its formatting

- **WHEN** a file whose description is `::center:: ## Plan` is opened and the user presses the Properties button
- **THEN** the Description field shows "Plan" as a centered heading 2

#### Scenario: The strikethrough button strikes the description

- **WHEN** the user writes "ancien plan" in the Description, selects "ancien", presses the strikethrough button of the dialog's toolbar, presses Apply, saves and reads `document.json`
- **THEN** the description of the document is `~~ancien~~ plan`, and the strikethrough button is pressed when the caret is inside "ancien" after the dialog is opened again

### Requirement: The window title shows the title of the document

The system SHALL show the title of the document in the title of the window when the document has
one, as the title, then the name of the application, separated by " - ", so that a documented board
is recognizable in the window list. Without a title the window SHALL keep the title it had before:
the name of its file then the name of the application in the desktop app, the name of the
application in the web build (see `desktop-shell`). The window title SHALL follow a title applied in
the dialog and the open of a file whose manifest names one, at once and without a reload, and
removing the title SHALL give the window back the title it had before. In the web build the page
SHALL set `document.title`. Changing the window title SHALL change nothing in the document, its
history, its selection or its camera.

#### Scenario: The window title follows the title

- **WHEN** in the web build the user sets the Title to "Plan 2027" and presses Apply
- **THEN** the title of the page is "Plan 2027 - TimeToUnfix"

#### Scenario: Removing the title restores the window title

- **WHEN** the page shows the title "Plan 2027 - TimeToUnfix", the user erases the Title and presses Apply
- **THEN** the title of the page is "TimeToUnfix"

#### Scenario: An opened file names the window

- **WHEN** a file whose manifest names the title "Plan 2027" is opened in the web build
- **THEN** the title of the new page is "Plan 2027 - TimeToUnfix", and the page where the file was opened keeps its own title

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

### Requirement: The Properties dialog sets the frame ratio of the document

The Properties dialog SHALL hold, after the Description field and before its Apply and Cancel buttons, a **Presentation** section: a heading named in the language of the interface ("Presentation" in English, "Présentation" in French, see `i18n`) and a **Frame ratio** selector that offers exactly two choices, **16:9** and **4:3**, in that order, written the same in both languages. The selector SHALL be a control with an accessible name of its own, reachable and operable with the keyboard, and SHALL keep the focus rules of the dialog. When the dialog opens, the selector SHALL show the frame ratio of the document, 16:9 when the document records none. Apply SHALL write the ratio that the selector holds into the document only when it differs from the one it showed at opening, and SHALL then re-fit every frame of every page (see "The frame ratio of the document re-fits every frame" in `frames`); Apply with the selector left as it was SHALL write no ratio, so that a document that records none still records none. Cancel and Escape SHALL write no ratio. Applying a ratio SHALL NOT be an undo step, SHALL put nothing in the history, SHALL mark the document modified as every change of a setting does (see `undo-redo`), and SHALL leave the selection, the armed tool, the camera and every shape but the frames as they were. The section SHALL be shown whatever the page holds, also when it holds no frame.

#### Scenario: The dialog holds a Presentation section with the ratio
- **WHEN** the Properties dialog is open in English
- **THEN** it holds a section named "Presentation", after the Description field, with a Frame ratio selector whose choices are "16:9" and "4:3", in that order, and no other choice

#### Scenario: The selector shows the ratio of the document
- **WHEN** a file whose document records the frame ratio 4:3 is opened and the user presses the Properties button of the new window
- **THEN** the Frame ratio selector shows "4:3"

#### Scenario: A new document shows 16:9
- **WHEN** the board is opened on a new document and the user presses the Properties button
- **THEN** the Frame ratio selector shows "16:9"

#### Scenario: Apply with 4:3 sets the ratio
- **WHEN** a page holds a frame of 1280 by 720, the user chooses "4:3" in the Frame ratio selector and presses Apply
- **THEN** the dialog is closed, the frame is 1280 by 960, and the dialog opens again with "4:3"

#### Scenario: Cancel keeps the ratio
- **WHEN** a page holds a frame of 1280 by 720, the user chooses "4:3" in the Frame ratio selector and presses Cancel
- **THEN** the frame is still 1280 by 720, and the dialog opens again with "16:9"

#### Scenario: A selector left alone records no ratio
- **WHEN** a new document records no ratio, the user types the Title "Plan" in the Properties dialog, presses Apply, saves, and reads `document.json` of the file
- **THEN** the document records no frame ratio

#### Scenario: Applying a ratio is not an undo step
- **WHEN** the user drags a Base, applies the ratio 4:3 in the Properties dialog, and presses undo once
- **THEN** the history held one step before and after the Apply, the undo took the Base back, and the document still records the ratio 4:3

#### Scenario: The ratio selector works with the keyboard
- **WHEN** the focus is on the Frame ratio selector and the user changes its value with the keyboard and presses Apply
- **THEN** the document records the chosen ratio

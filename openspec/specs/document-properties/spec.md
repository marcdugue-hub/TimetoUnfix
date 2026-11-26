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

### Requirement: The Properties dialog edits six document colors

The Properties dialog SHALL hold, after its Presentation section and before its Apply and Cancel buttons, a **Document colors** section: a heading named in the language of the interface ("Document colors" in English, "Couleurs du document" in French, see `i18n`) and six **slots**, numbered 1 to 6 in that order. A slot is either **empty** or **filled** with one color, a hex `#rrggbb`, and an optional **name**. Each slot SHALL show, on one row: a swatch that shows its color (a checkered empty look when the slot is empty), carries `data-testid="properties-color-<n>"` and opens the color chooser of the system when it is pressed; a single-line **hex field** (`data-testid="properties-color-hex-<n>"`) that holds the hex of the slot, empty for an empty slot; a single-line **name field** (`data-testid="properties-color-name-<n>"`); and a **clear** button (`data-testid="properties-color-clear-<n>"`) that empties the hex and the name of the slot. Each control SHALL have an accessible name of its own that names its slot number, in the language of the interface, and SHALL be reachable and operable with the keyboard within the focus rules of the dialog. When the dialog opens, the six slots SHALL show the document colors of the document; a new document and a document read from a file that holds none SHALL show six empty slots. A color picked in the chooser SHALL be written in the hex field at once, in lower case. A hex typed in the field SHALL be read with its surrounding spaces removed and with or without its upper case letters, and SHALL be kept in lower case. A slot whose hex field is empty after its spaces are removed is empty: its name is then dropped. Apply SHALL write the six slots as the dialog leaves them, under the rules of "Applying the document colors is one undo step that recolors the elements"; Cancel and Escape SHALL write no slot. The section SHALL be shown whatever the document holds. The names are content: they SHALL NOT be translated, and the document holds no other text of the section.

#### Scenario: A new document shows six empty slots
- **WHEN** the board is opened on a new document and the user presses the Properties button
- **THEN** the dialog holds a section named "Document colors" after the Presentation section, with six slots numbered 1 to 6, and every hex field and every name field is empty

#### Scenario: The dialog shows the colors of the document
- **WHEN** a file whose document colors hold `#0a7f5c` named "Brand" in slot 1 and `#c0392b` with no name in slot 4 is opened, and the user presses the Properties button of the new window
- **THEN** slot 1 shows the swatch `#0a7f5c`, the hex `#0a7f5c` and the name "Brand", slot 4 shows the swatch `#c0392b`, the hex `#c0392b` and an empty name, and the four other slots are empty

#### Scenario: Apply fills two slots
- **WHEN** the user types `#0A7F5C` in the hex field of slot 1 and "Brand" in its name field, types `#c0392b` in the hex field of slot 4, presses Apply and opens the dialog again
- **THEN** slot 1 holds `#0a7f5c` and "Brand", slot 4 holds `#c0392b` with no name, and the four other slots are empty

#### Scenario: The color chooser fills the hex field
- **WHEN** the user presses the swatch of slot 2 and picks the color `#336699` in the color chooser of the system
- **THEN** the hex field of slot 2 holds `#336699` and its swatch shows `#336699`, before Apply

#### Scenario: The clear button empties a slot
- **WHEN** slot 3 holds `#336699` named "Sky", the user presses its clear button, presses Apply and opens the dialog again
- **THEN** slot 3 is empty, its hex field and its name field are empty

#### Scenario: A name without a hex is dropped
- **WHEN** the user types "Orphan" in the name field of the empty slot 5, leaves its hex field empty, presses Apply and opens the dialog again
- **THEN** slot 5 is empty and its name field is empty

#### Scenario: Cancel writes no document color
- **WHEN** the user types `#336699` in the hex field of slot 2 and presses Cancel, and then opens the dialog again
- **THEN** slot 2 is empty and the history holds the same steps

#### Scenario: Escape writes no document color
- **WHEN** the user types `#336699` in the hex field of slot 2 and presses Escape, and then opens the dialog again
- **THEN** slot 2 is empty and the history holds the same steps

#### Scenario: The document color controls work with the keyboard
- **WHEN** the Properties dialog is open and the user presses Tab until the hex field of slot 1 has the focus, types `#336699`, presses Tab until the Apply button has the focus and presses Enter
- **THEN** the document holds the color `#336699` in slot 1, and every control of the six slots was reached by Tab with an accessible name that names its slot

### Requirement: An invalid hex code is refused

The system SHALL accept in a hex field of the Document colors section only `#` followed by exactly six hexadecimal digits (upper or lower case), once the surrounding spaces are removed, or an empty field. When the user leaves a hex field that holds anything else, the field SHALL be marked invalid (`aria-invalid="true"`) and a message SHALL be shown beside the slot, in the language of the interface ("Enter a color as #rrggbb." in English, "Saisissez une couleur au format #rrggbb." in French, see `i18n`), linked to the field as its description; the swatch SHALL keep the color the slot had before the edit. The message SHALL go away as soon as the field holds a valid hex or is empty. Apply SHALL write every other field of the dialog as usual and SHALL keep, for a slot whose hex field is invalid, the color and the name that the slot held when the dialog opened: an invalid hex is never written in the document and never recolors an element.

#### Scenario: An invalid hex shows a message
- **WHEN** the user types `#12345g` in the hex field of slot 1 and presses Tab
- **THEN** the field is marked invalid, the message "Enter a color as #rrggbb." is shown beside slot 1, and the swatch of slot 1 still shows an empty slot

#### Scenario: A short hex is refused
- **WHEN** the user types `#fff` in the hex field of slot 2 and presses Tab
- **THEN** the field is marked invalid and the message is shown beside slot 2

#### Scenario: An invalid hex is not applied
- **WHEN** slot 1 holds `#336699`, the user replaces its hex with `blue`, types the Title "Plan" and presses Apply, and opens the dialog again
- **THEN** slot 1 still holds `#336699`, the Title holds "Plan", and the history holds the same steps as before the Apply

#### Scenario: Fixing the hex removes the message
- **WHEN** the hex field of slot 1 is marked invalid with its message shown, and the user replaces its content with `#336699` and presses Tab
- **THEN** the field is no longer marked invalid and no message is shown

### Requirement: Applying the document colors is one undo step that recolors the elements

Apply SHALL compare the six slots that the dialog leaves with the six slots the document holds, and SHALL change the document colors only when a slot differs (a hex, a name, a slot filled or emptied). The change SHALL then be **one undo step** (see `undo-redo`), whatever else the dialog writes: the title, the author, the description, the language and the frame ratio keep their rule and are no part of it. In the same step, for every slot whose hex changed, every element of **every page** whose text color, disc color, stroke, fill or line color **references** that slot (see "A document color picked for an element follows its slot" in `shape-toolbar`) SHALL take the new hex in that field, keeping its reference; for every slot that becomes empty, every element that references it SHALL keep the hex it holds and SHALL lose its reference. A change of the name alone SHALL change no element. Undo SHALL give back both the six slots and every element as they were before the Apply, on every page, and redo SHALL give back both after it. Apply with the six slots left as the document holds them SHALL add no step and SHALL NOT clear the redo stack. The step belongs to no page: its undo and its redo SHALL NOT switch the current page. Like any step, it SHALL mark the document modified, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved" in `undo-redo`).

#### Scenario: Changing a slot recolors every referencing element on every page
- **WHEN** slot 2 holds `#336699`, the first page holds a Post-it whose text color and a rectangle whose stroke reference slot 2, the second page holds a connector whose line color references slot 2, and the user sets the hex of slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the text of the Post-it and the outline of the rectangle are drawn `#aa3300`, the connector of the second page holds the stroke `#aa3300`, and each still references slot 2

#### Scenario: One undo gives back the slot and the elements
- **WHEN** after that Apply the user presses undo once, and then redo once
- **THEN** the undo gives slot 2 back the hex `#336699` and draws the Post-it text, the rectangle outline and the connector of the second page `#336699`, the current page staying the first page, and the redo gives back `#aa3300` for the slot and the three elements

#### Scenario: An element with the same hex but no reference is left alone
- **WHEN** slot 2 holds `#336699`, a rectangle was given the stroke `#336699` by a file and references no slot, and the user sets slot 2 to `#aa3300` and presses Apply
- **THEN** the rectangle is still drawn with the stroke `#336699`

#### Scenario: Clearing a slot keeps the colors and drops the references
- **WHEN** slot 2 holds `#336699`, a Turf whose disc color references slot 2 is on the board, the user presses the clear button of slot 2, presses Apply, and then sets a new slot 2 to `#aa3300` and presses Apply again
- **THEN** after the first Apply the disc is still drawn `#336699` and references no slot, and after the second it is still `#336699`

#### Scenario: Renaming a slot changes no element
- **WHEN** slot 2 holds `#336699` named "Sky", a Post-it text references it, and the user renames the slot "Ocean" and presses Apply, and then presses undo once
- **THEN** the Post-it is still drawn `#336699`, the Apply added one step, and the undo gives the slot back the name "Sky"

#### Scenario: Apply with unchanged colors adds no step
- **WHEN** the user drags a Base, presses undo, opens the Properties dialog, types the Title "Plan" without touching the six slots, presses Apply, and presses redo
- **THEN** the Base is back where the drag left it, which shows that the Apply added no step and kept the redo stack

#### Scenario: The colors are undone and the title is kept
- **WHEN** the user sets the Title to "Plan" and fills slot 1 with `#336699` in the same dialog, presses Apply, and presses undo once
- **THEN** slot 1 is empty again and the Title still holds "Plan"

#### Scenario: Applying document colors marks the document
- **WHEN** the user fills slot 1 with `#336699` and presses Apply in a document that is not modified, and then presses undo once
- **THEN** the document is modified after the Apply and unmodified after the undo

### Requirement: The Properties dialog sets the text sizes of the document

The Properties dialog SHALL hold, after its Document colors section and before its Apply and Cancel buttons, a **Text sizes** section (`data-testid="properties-text-sizes"`): a heading named in the language of the interface ("Text sizes" in English, "Tailles de texte" in French, see `i18n`) and one **row** per text size family of `text-style`, in this order: avatar names, Base marker names, Base and Turf titles, Crew titles, Forum titles, Post-its, free texts, free shapes, connector labels, frame names, legend. Each row SHALL carry `data-testid="properties-text-size-<family>"`, where `<family>` is the name of the family in the file (`avatarName`, `markerName`, `baseTitle`, `crewTitle`, `forumTitle`, `postIt`, `freeText`, `shapeLabel`, `connectorLabel`, `frameName`, `legend`, see `document-file`), and SHALL show the name of its family in the language of the interface, the frame names row adding "(on screen)" because that size is a screen size (see `frames`), and the text size control of `text-style` (minus, the numeric field, plus and Auto, with the same test ids, the same accessible names and tooltips, and the field also named by the row), so that the control is the same as in the toolbars. When the dialog opens, the field of each row SHALL show the size the document gives to its family, and SHALL be empty, with its Auto button pressed, when the document gives none; a new document and a document read from a file that holds no text size SHALL show eleven empty fields. An empty field SHALL show as its greyed placeholder the size the elements of its family take with no size, from which minus and plus start: 8 for the avatar names and the Base marker names, 14 for the Base and Turf titles, the Crew titles, the Forum titles and the connector labels, 72 for the Post-its, 16 for the free texts and the free shapes, 12 for the frame names and the legend (for a fitted family, the largest size of its fit). The control SHALL work as in the toolbars — step 1, bounds 6 and 200, a typed value rounded and brought back within the bounds when the user presses Enter or the field loses the focus, an empty or invalid entry showing the current value of the row again, plus disabled at 200 and minus at 6, Auto emptying the row — but SHALL change only the row, never the document, until Apply. Enter in a field SHALL commit the typed value to its row and SHALL NOT apply the dialog; Escape SHALL close the dialog without writing anything, as everywhere in the dialog. Every control of the section SHALL be reachable and operable with the keyboard within the focus rules of the dialog. Apply SHALL write the eleven rows as the dialog leaves them, an empty row meaning that the document gives no size to its family, under the rules of "Applying the text sizes is one undo step that every element of the family follows"; Cancel and Escape SHALL write no size. The section SHALL be shown whatever the document holds.

#### Scenario: A new document shows every text size empty
- **WHEN** the board is opened on a new document and the user presses the Properties button
- **THEN** the dialog holds a section named "Text sizes" after the Document colors section, with the eleven rows in the order of the families, every field is empty with its Auto button pressed, and the placeholders are 8, 8, 14, 14, 14, 72, 16, 16, 14, 12 and 12

#### Scenario: Apply with every text size empty changes nothing
- **WHEN** the board holds a Post-it holding "Plan", a Governance Crew holding "Ops" and an avatar named "Alice", and the user opens the Properties dialog, types the Title "Plan" and presses Apply
- **THEN** "Plan" is drawn at the size the fit of a Post-it gives it, "Ops" at 14 and "Alice" at 8, as before, and the history holds the same steps

#### Scenario: The dialog shows the text sizes of the document
- **WHEN** a file whose document gives the avatar names the size 12 and the legend the size 10 is opened, and the user presses the Properties button of the new window
- **THEN** the avatar names field shows 12, the legend field shows 10, and the nine other fields are empty

#### Scenario: The frame names row is a screen size
- **WHEN** the Properties dialog is open in English
- **THEN** the frame names row is named "Frame names (on screen)"

#### Scenario: Plus in an empty row starts from its placeholder
- **WHEN** the user opens the Properties dialog and presses the plus button of the avatar names row twice
- **THEN** the avatar names field shows 10, and the avatars of the board are still drawn at 8 until Apply

#### Scenario: A typed text size is brought back within the bounds
- **WHEN** the user types 300 in the Post-its field and presses Enter, then types 2 in the Crew titles field and presses Tab
- **THEN** the Post-its field shows 200, the Crew titles field shows 6, and the dialog is still open

#### Scenario: Auto empties a row
- **WHEN** the document gives the Post-its the size 30, the user opens the Properties dialog, presses the Auto button of the Post-its row and presses Apply, and opens the dialog again
- **THEN** the Post-its field is empty with the placeholder 72 and its Auto button is pressed

#### Scenario: Cancel writes no text size
- **WHEN** the user types 12 in the avatar names field, presses Enter and then presses Cancel, and opens the dialog again
- **THEN** the avatar names field is empty, the avatars are drawn at 8, and the history holds the same steps

#### Scenario: Escape writes no text size
- **WHEN** the user types 12 in the avatar names field and presses Escape
- **THEN** the dialog is closed, the avatars are drawn at 8, and the history holds the same steps

#### Scenario: The text size controls work with the keyboard
- **WHEN** the Properties dialog is open and the user presses Tab until the field of the avatar names row has the focus, types 12, presses Tab until the Apply button has the focus and presses Enter
- **THEN** the document gives the avatar names the size 12, and every control of the eleven rows was reached by Tab with an accessible name

### Requirement: Applying the text sizes is one undo step that every element of the family follows

Apply SHALL compare the eleven rows that the dialog leaves with the text sizes the document holds, and SHALL change the text sizes only when a row differs (a size set, changed or emptied). The change SHALL then be **one undo step** (see `undo-redo`); when the same Apply also changes the document colors (see "Applying the document colors is one undo step that recolors the elements"), the two changes SHALL be that **one same step**, so that one Apply is at most one step. The title, the author, the description, the language and the frame ratio keep their rule and are no part of it. In the same step, every element of **every page** that belongs to a changed family and holds no size of its own SHALL take the new effective size at once (see "The document gives a text size to each family of elements" in `text-style`), on the board, in the open editor and in the exports, and every Post-it and free text among them SHALL take the height its text needs at that size, as the text size control gives it (see `post-it` and `free-text`). Undo SHALL give back both the text sizes and every such height as they were before the Apply, on every page, and redo SHALL give back both after it. Apply with the eleven rows left as the document holds them SHALL add no step and SHALL NOT clear the redo stack. The step belongs to no page: its undo and its redo SHALL NOT switch the current page. Like any step, it SHALL mark the document modified, and an undo back to the saved state SHALL leave it unmodified (see "The document knows whether it has changed since it was saved" in `undo-redo`).

#### Scenario: Avatar names at 12 draw every avatar name at 12
- **WHEN** the first page holds an avatar named "Alice", the second page an avatar named "Bob", and the user types 12 in the avatar names field of the Properties dialog and presses Apply
- **THEN** "Alice" is drawn at 12, and switching to the second page shows "Bob" drawn at 12

#### Scenario: One undo gives back the avatar names at 8
- **WHEN** after that Apply the user presses undo once, and then redo once
- **THEN** the undo draws "Alice" at 8 and empties the avatar names field of the dialog, the current page staying the same, and the redo draws "Alice" at 12 again

#### Scenario: Apply with unchanged text sizes adds no step
- **WHEN** the user drags a Base, presses undo, opens the Properties dialog, types the Title "Plan" without touching the text sizes, presses Apply, and presses redo
- **THEN** the Base is back where the drag left it, which shows that the Apply added no step and kept the redo stack

#### Scenario: Colors and text sizes of one Apply are one step
- **WHEN** a rectangle's stroke references slot 2, which holds `#336699`, and the user sets slot 2 to `#aa3300` and the Post-its size to 30 in the same dialog, presses Apply and presses undo once
- **THEN** the rectangle is drawn `#336699` again, the document gives the Post-its no size, and a redo gives back both `#aa3300` and 30

#### Scenario: Post-its at 30 grow in the same step
- **WHEN** a Post-it of the default size holds eight short paragraphs, which do not fit in it at 30, and the user sets the Post-its size to 30 and presses Apply, and then presses undo once
- **THEN** after the Apply the text is drawn at 30 and the Post-it is higher than before, and after the undo the Post-it has its former height and its text is fitted again

#### Scenario: Applying text sizes marks the document
- **WHEN** the user sets the avatar names size to 12 and presses Apply in a document that is not modified, and then presses undo once
- **THEN** the document is modified after the Apply and unmodified after the undo

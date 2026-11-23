## ADDED Requirements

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

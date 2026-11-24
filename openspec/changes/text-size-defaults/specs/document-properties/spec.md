## ADDED Requirements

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

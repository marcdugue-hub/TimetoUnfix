## ADDED Requirements

### Requirement: The page control shows the current page

The system SHALL show a page control at the top left of the board: in the area of the board, under the top bar and to the right of the palette, overlapping neither, drawn over the board and not moved by a pan or a zoom. The control SHALL be one button that shows the name of the current page followed by a chevron pictogram from the open-license set of `assets/pictos/`, with `aria-haspopup="menu"`, `aria-expanded` set to `false` while the page list is closed and `true` while it is open, an accessible name "Page: <name>" in English and "Page : <name>" in French (see `i18n`), and a tooltip that shows the full name of the current page when the pointer rests on the control or when it has the keyboard focus. The control SHALL show at all times the name of the current page as the document holds it: after a switch, a creation, a duplication, a rename, a deletion, a reorder, an undo, a redo, a New and an Open. In the keyboard path it SHALL come right after the Display group: after its settings button and the switches of the settings panel, which the keyboard focus on that button unfolds (see `icon-toolbar`). Pressing the control SHALL open the page list (see "The page list shows every page and a create row") and pressing it while the list is open SHALL close it. The control SHALL change nothing in the document, the selection, the camera, the armed tool or the history. Like every control of the page, a press on it ends a shape that is open for editing (see `rich-text`).

#### Scenario: The control shows the name of the current page
- **WHEN** the board is opened on a new document
- **THEN** the page control shows "Page 1" and a chevron, its accessible name is "Page: Page 1", `aria-haspopup` is `menu` and `aria-expanded` is `false`

#### Scenario: The control sits at the top left of the board
- **WHEN** the board is opened, and the user pans and zooms the board
- **THEN** the control is under the top bar and to the right of the palette, overlaps neither, and stays at the same place on the screen through the pan and the zoom

#### Scenario: The control follows the current page
- **WHEN** a document holds the pages "Today" and "Target", "Today" is current, and the user chooses "Target" in the page list
- **THEN** the control shows "Target" and its accessible name is "Page: Target"

#### Scenario: The control follows an undo
- **WHEN** the user creates a page from the page list and then presses the undo shortcut
- **THEN** the control showed "Page 2" after the creation and shows "Page 1" after the undo

#### Scenario: The tooltip of the control shows the full name
- **WHEN** the current page is named "Target" and the pointer rests on the control
- **THEN** a tooltip shows "Target"

#### Scenario: The control follows the keyboard path
- **WHEN** the focus is on the settings button of the Display group, which unfolds its panel, and the user presses Tab until the focus leaves the Display group
- **THEN** the focus is on the page control, the first control it reaches after the last switch of the panel

### Requirement: The page list shows every page and a create row

The system SHALL open, when the page control is pressed, a dropdown page list under the control, drawn over the board, exposed as a menu named "Pages". The list SHALL hold one row per page of the document, in the order of the document, each showing the name of its page and a "..." button that opens the actions of that page (see "Each page row has a menu of its actions"), and after them one last row, "Create a new page", with a plus pictogram from `assets/pictos/`. The row of the current page SHALL be checked (`aria-checked="true"`) and highlighted with a background that differs from the other rows; every other page row SHALL be unchecked. The list SHALL follow the document while it is open: a creation, a duplication, a rename, a deletion, a reorder, an undo or a redo is shown at once. The list SHALL close on Escape, which puts the focus back on the control, on Tab, on a press outside the list and the control, and on a press on the control; a press outside that closes the list then acts as it would with the list closed. Every command of the list SHALL leave it open. When the window is too short to show every row, the list SHALL scroll and stay inside the window. Opening and closing the list SHALL change nothing in the document, the selection, the camera, the armed tool or the history.

#### Scenario: The list shows all the pages and the create row
- **WHEN** a document holds the pages "Today", "Target" and "Detail" and the user presses the page control
- **THEN** the page list is shown, `aria-expanded` of the control is `true`, the list holds three page rows named "Today", "Target" and "Detail" in that order, each with a "..." button, and then a last row "Create a new page"

#### Scenario: The row of the current page is checked and highlighted
- **WHEN** "Target" is the current page of three and the user opens the page list
- **THEN** the row of "Target" is checked and its background differs from the background of the two other rows, which are unchecked

#### Scenario: Escape closes the list
- **WHEN** the page list is open and the user presses Escape
- **THEN** the list is closed, `aria-expanded` of the control is `false`, and the focus is on the control

#### Scenario: A press outside closes the list
- **WHEN** the page list is open and the user presses the empty board
- **THEN** the list is closed

#### Scenario: A second press on the control closes the list
- **WHEN** the page list is open and the user presses the page control
- **THEN** the list is closed and `aria-expanded` of the control is `false`

#### Scenario: Opening the list changes nothing
- **WHEN** a Base is selected, the user opens the page list and closes it with Escape
- **THEN** the Base is still selected, and the document, the camera and the history are as they were

#### Scenario: A long list scrolls inside the window
- **WHEN** the window is 480 pixels high, the document holds twenty pages and the user opens the page list
- **THEN** the list is inside the window, and scrolling it shows the row "Create a new page"

### Requirement: Choosing a page in the list switches to it

The system SHALL switch to a page (see "Switching the current page") when the user presses its row in the page list anywhere but on its "..." button, or presses Enter or Space while its row has the focus. The board SHALL then draw that page with the camera and the selection it remembered (see "Each page remembers its camera and its selection"), the control SHALL show its name, its row SHALL become the checked row, and the list SHALL stay open. Choosing the current page SHALL change nothing. Choosing a page SHALL NOT be an undo step and SHALL NOT mark the document as changed. When a shape is open for editing, the press on the control that opens the list ends the edit first, so the switch happens with no text open.

#### Scenario: A click on a row switches the page
- **WHEN** the first page holds a Base, the second page holds a Crew bar, the first page is current, and the user opens the page list and presses the row of the second page
- **THEN** the board draws the Crew bar and not the Base, the control shows the name of the second page, its row is checked, the list is still open, the history holds no new step, and the document is not marked as changed

#### Scenario: A page chosen in the list keeps its view
- **WHEN** the user selects the Base of the first page, zooms the board, chooses the second page in the page list, and then chooses the first page
- **THEN** the Base is selected and the camera is the one the first page had

#### Scenario: Choosing the current page changes nothing
- **WHEN** the page list is open and the user presses the row of the current page
- **THEN** the current page, the selection, the camera and the history are as they were, and the list is still open

#### Scenario: An open text ends before the switch
- **WHEN** a post-it of the first page is open for editing with the text "Plan", and the user presses the page control and chooses the second page
- **THEN** no shape is open for editing, the second page is current, and the post-it of the first page holds "Plan"

### Requirement: Creating a page from the list

The system SHALL create a page (see "Creating a page") when the user presses the row "Create a new page" of the page list, or presses Enter or Space while it has the focus, with no name given, so that the page takes the default name "Page N" of its position. The new page SHALL be the last page and the current page, empty and framed on the origin at 100 %, the control SHALL show its name, and the list SHALL stay open with the new row checked and the focus on the row "Create a new page". The creation SHALL be one undo step (see "Creating, renaming, deleting, duplicating and reordering a page are undo steps" in `undo-redo`).

#### Scenario: Creating a page adds it and switches to it
- **WHEN** a document holds one page with a Base, and the user opens the page list and presses "Create a new page"
- **THEN** the document holds two pages, the second is named "Page 2", it is current and the board draws no shape, the control shows "Page 2", and the list is open with the row "Page 2" checked

#### Scenario: Creating a page from the list is one undo step
- **WHEN** the user creates a page from the page list, presses the undo shortcut and then the redo shortcut
- **THEN** after the undo the document holds one page and "Page 1" is current, and after the redo the page "Page 2" is back, with the same id, and is current

### Requirement: Each page row has a menu of its actions

The system SHALL give every page row of the page list a "..." button, always visible, that opens a menu of the actions of that page next to the row, holding in this order: **Rename**, **Duplicate**, **Delete**, **Move up** and **Move down**. Pressing an action SHALL apply it to the page of the row, whether or not that page is current, and SHALL close the menu of actions, leaving the page list open. The menu of actions SHALL close on Escape, which puts the focus back on its "..." button, and on a press outside it. Opening the menu of actions SHALL NOT switch page. An action that cannot apply SHALL be disabled (`aria-disabled="true"`), SHALL do nothing when pressed, and SHALL say why in its tooltip.

#### Scenario: The menu of actions lists five actions
- **WHEN** a document holds three pages and the user presses the "..." button of the second row
- **THEN** a menu of actions opens next to that row with Rename, Duplicate, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: Escape closes the menu of actions only
- **WHEN** the menu of actions of a row is open and the user presses Escape
- **THEN** the menu of actions is closed, the page list is still open, and the focus is on the "..." button of that row

### Requirement: Renaming a page in the list

The system SHALL let the user rename a page in the page list, by choosing Rename in the menu of actions of its row or by a double click on the name of its row. The name of the row SHALL then become a text field, named "Page name", holding the name of the page, with the focus and with the whole name selected, so that typing replaces it. Enter SHALL validate the field: the page is renamed with the text of the field by the rules of "A page name is free text with a default" and "Renaming a page". Escape SHALL cancel it: the name is unchanged and no step is recorded. A press outside the field SHALL validate it as Enter does. After either, the field SHALL close, the row SHALL show the name of the page, the list SHALL stay open unless the press closed it, and the focus SHALL be on the row. The keys typed in the field SHALL belong to the field: Delete, Backspace, the arrows and the select-all shortcut SHALL act on its text and SHALL NOT reach the board. The first click of a double click on the row of another page switches to it (see "Choosing a page in the list switches to it"). A rename SHALL be one undo step; a rename that keeps the name SHALL be none.

#### Scenario: Rename by a double click and Enter
- **WHEN** the page list is open and the user double-clicks the name of the row "Page 1", types "Today" and presses Enter
- **THEN** the page is named "Today", its row and the control show "Today", the field is closed, the list is still open, and the history holds one more step

#### Scenario: Rename from the menu of actions
- **WHEN** the user opens the menu of actions of the row "Page 2" and chooses Rename
- **THEN** a field named "Page name" holds "Page 2", has the focus and has its whole text selected, and typing "Target" and pressing Enter names the page "Target"

#### Scenario: Escape cancels a rename
- **WHEN** the rename field of the row "Page 1" is open, the user types "Other" and presses Escape
- **THEN** the page is still named "Page 1", the history holds no new step, and the list is still open

#### Scenario: A press outside the field validates the rename
- **WHEN** the rename field of the row "Page 1" is open, the user types "Target" and presses the empty board
- **THEN** the page is named "Target" and the list is closed

#### Scenario: An emptied field gives the default name
- **WHEN** the user renames the second page with an empty field and presses Enter
- **THEN** the page is named "Page 2"

#### Scenario: The keys of the rename field stay in the field
- **WHEN** a Base of the current page is selected, the rename field of its page is open, and the user presses Backspace, the select-all shortcut, the left arrow and types "X"
- **THEN** the Base is still there, at its place, the field holds "X", and the board did not receive the keys

#### Scenario: A rename from the list is one undo step
- **WHEN** the user renames "Page 1" to "Today" in the page list, presses the undo shortcut and then the redo shortcut
- **THEN** the page is named "Page 1" after the undo and "Today" after the redo, and the control follows

### Requirement: Duplicating a page from the list

The system SHALL duplicate a page (see "Duplicating a page") when the user chooses Duplicate in the menu of actions of its row, sending the name of the copy translated in the language of the interface: "<name> copy" in English and "<name> (copie)" in French, which the rules of "A page name is free text with a default" cut at 80 characters. The copy SHALL be right after the original, current, with nothing selected; the control SHALL show its name and the list SHALL stay open with the row of the copy checked. The duplication SHALL be one undo step.

#### Scenario: Duplicate from the menu of actions
- **WHEN** the page "Today" holds a Base and a Crew bar inside it, and the user chooses Duplicate in the menu of actions of its row
- **THEN** a page "Today copy" is right after "Today", it is current and holds a Base and a Crew bar at the same places, the control shows "Today copy", and the list is open with its row checked

#### Scenario: The copy is named in French
- **WHEN** the interface is in French and the user duplicates the page "Aujourd'hui" from the page list
- **THEN** the new page is named "Aujourd'hui (copie)"

#### Scenario: A duplicate from the list is one undo step
- **WHEN** the user duplicates the page "Today" from the page list, presses the undo shortcut and then the redo shortcut
- **THEN** after the undo the copy is gone and "Today" is current, and after the redo the copy is back, current, with the same shape ids as the first time

### Requirement: Deleting a page from the list

The system SHALL delete a page (see "Deleting a page") when the user chooses Delete in the menu of actions of its row. A page that holds no shape SHALL be deleted at once, with no question. A page that holds at least one shape, of any kind, SHALL first show a confirmation dialog inside the page, modal, named "Delete page" in English and "Supprimer la page" in French, whose text names the page, with two buttons, "Delete" and "Cancel" (see `i18n`); the focus SHALL be on "Cancel" when it opens. "Delete" SHALL delete the page and close the dialog; "Cancel" and Escape SHALL close the dialog and change nothing. No alert, confirmation or prompt of the browser or of the shell SHALL be shown. While the dialog is open the board SHALL be silent, as under every modal dialog of the page. After the dialog closes, the page list SHALL still be open and the focus SHALL be in it, on the row of the current page. When the document holds one page, the Delete action SHALL be disabled, SHALL do nothing when pressed, and its tooltip SHALL say "A document keeps at least one page" in English and "Un document garde au moins une page" in French. The page that becomes current after a deletion follows the rule of "Deleting a page". The deletion SHALL be one undo step.

#### Scenario: An empty page is deleted without a question
- **WHEN** the second page of two holds no shape and the user chooses Delete in the menu of actions of its row
- **THEN** no dialog is shown, the document holds one page, and the list is open with one page row

#### Scenario: A page with elements asks before it is deleted
- **WHEN** the second page holds a Base and the user chooses Delete in the menu of actions of its row
- **THEN** a dialog named "Delete page" is shown inside the page, its text names the second page, the focus is on "Cancel", the page is still there, and no dialog of the browser is shown; and when the user presses "Delete", the dialog closes and the document holds one page

#### Scenario: Cancel keeps the page
- **WHEN** the confirmation dialog of the deletion of a page that holds a Base is open and the user presses "Cancel", then deletes again and presses Escape
- **THEN** the dialog is closed both times, the page and its Base are still there, the history holds no new step, and the list is still open

#### Scenario: Delete is disabled on the last page
- **WHEN** a document holds one page and the user opens the menu of actions of its row
- **THEN** Delete is disabled, its tooltip says "A document keeps at least one page", and pressing it shows no dialog and leaves the page and the history as they were

#### Scenario: A deletion from the list is one undo step
- **WHEN** the second page holds a Base, the user deletes it from the page list and confirms, then presses the undo shortcut and then the redo shortcut
- **THEN** after the undo the page is back at its place with its name and its Base and is current, and after the redo it is deleted again

### Requirement: Reordering the pages in the list

The system SHALL let the user reorder the pages (see "Reordering the pages") in two ways. With the mouse, a press on a page row, away from its "..." button and its field, followed by a vertical move of more than 4 pixels SHALL drag the row: a line SHALL show where the row will go, and the release SHALL move the page to that position; a release at the place the row started SHALL change nothing, and Escape during the drag SHALL cancel it. A drag SHALL NOT switch page. With the menu of actions, Move up SHALL move the page one position toward the first and Move down one position toward the last; Move up SHALL be disabled on the first page and Move down on the last, each with a tooltip that says why. A reorder SHALL NOT change the current page, the shapes, the selection or the camera, SHALL leave the list open with its rows in the new order, and SHALL leave the focus on the row of the page that moved. Each reorder SHALL be one undo step, and a reorder that leaves the page where it was SHALL be none.

#### Scenario: A drag moves a row to the front
- **WHEN** a document holds the pages "A", "B" and "C", "A" is current, and the user drags the row "C" above the row "A" in the page list
- **THEN** the pages are "C", "A" and "B" in that order, in the document and in the list, "A" is still current, and the history holds one more step

#### Scenario: A drag released at its place changes nothing
- **WHEN** the user drags the row "B" a little and releases it at its own place
- **THEN** the order is unchanged, the current page is unchanged, and the history holds no new step

#### Scenario: Escape cancels a drag
- **WHEN** the user drags the row "C" above the row "A" and presses Escape before releasing
- **THEN** the order is still "A", "B", "C" and the history holds no new step

#### Scenario: Move up and Move down
- **WHEN** a document holds the pages "A", "B" and "C" and the user chooses Move up in the menu of actions of "C", and then Move down in the menu of actions of "A"
- **THEN** the order is "A", "C", "B" after Move up and "C", "A", "B" after Move down

#### Scenario: Move up and Move down are disabled at the ends
- **WHEN** the user opens the menu of actions of the first row and then of the last row
- **THEN** Move up is disabled on the first row and Move down on the last, each with a tooltip, and pressing one changes nothing

#### Scenario: A reorder from the list is one undo step
- **WHEN** the user drags the row "C" to the front, presses the undo shortcut and the redo shortcut, then chooses Move down for "A" and presses the undo shortcut
- **THEN** the order is "A", "B", "C" after the first undo, "C", "A", "B" after the redo, and "C", "A", "B" again after the last undo

### Requirement: The page list works with the keyboard

The system SHALL make the page control and the page list operable with the keyboard alone. With the focus on the control, Enter, Space and the down arrow SHALL open the list with the focus on the row of the current page, and the up arrow SHALL open it with the focus on the row "Create a new page". In the list, the down and up arrows SHALL move the focus to the next and the previous row, page rows and create row alike, wrapping from the last row to the first and back; Home and End SHALL move it to the first and the last row; Enter and Space SHALL activate the focused row (switch to its page, or create a page). On a page row the right arrow SHALL move the focus to its "..." button and the left arrow SHALL bring it back to the row. On a "..." button, Enter, Space and the down arrow SHALL open the menu of actions with the focus on its first action; in that menu the down and up arrows SHALL move between the actions, wrapping, Enter and Space SHALL activate the focused action, and Escape SHALL close the menu and put the focus back on the "..." button. Escape in the list SHALL close it and put the focus back on the control, and Tab SHALL close it. Every element of the control and of the list that takes the focus SHALL show a visible focus indicator. No type-ahead is offered.

#### Scenario: The keyboard opens the list on the current page
- **WHEN** the second of three pages is current, the focus is on the page control and the user presses Enter
- **THEN** the page list is open and the focus is on the row of the second page

#### Scenario: The arrows, Home and End move between the rows
- **WHEN** a document holds three pages, the list is open with the focus on the first row, and the user presses the down arrow three times, then the down arrow again, then End, then Home, then the up arrow
- **THEN** the focus goes to the second page, the third page, the row "Create a new page", the first page, the row "Create a new page", the first page, and the row "Create a new page"

#### Scenario: Enter chooses the focused page
- **WHEN** the list is open with the focus on the first row and the user presses the down arrow and Enter
- **THEN** the second page is current, the list is still open, and the focus is on the row of the second page

#### Scenario: Enter on the create row creates a page
- **WHEN** a document holds one page, the list is open, and the user presses End and Enter
- **THEN** the document holds two pages, "Page 2" is current, and the focus is on the row "Create a new page"

#### Scenario: Tab closes the list
- **WHEN** the list is open with the focus on a page row and the user presses Tab
- **THEN** the list is closed, `aria-expanded` of the control is `false`, and the current page is unchanged

#### Scenario: The actions are reached with the keyboard
- **WHEN** the focus is on the row "Today", and the user presses the right arrow, Enter, the down arrow and Enter
- **THEN** the menu of actions opened with the focus on Rename, the focus moved to Duplicate, and the page "Today copy" was created and is current

#### Scenario: Rename with the keyboard
- **WHEN** the focus is on the row "Page 1", and the user presses the right arrow and Enter, Enter on Rename, types "Today" and presses Enter
- **THEN** the page is named "Today" and the focus is on its row

#### Scenario: Move up from the keyboard keeps the focus on the page
- **WHEN** the focus is on the row "C" of "A", "B", "C", and the user chooses Move up in its menu of actions with the keyboard, and then does it again
- **THEN** the order is "A", "C", "B" and then "C", "A", "B", and the focus is on the row "C" after each move

#### Scenario: Escape closes the actions and then the list
- **WHEN** the menu of actions of a row is open, and the user presses Escape twice
- **THEN** the first Escape closes the menu of actions with the focus on the "..." button, and the second closes the list with the focus on the page control

#### Scenario: The focus is visible in the list
- **WHEN** the user moves the focus with the keyboard to the control, a page row, a "..." button, the create row and an action
- **THEN** each of them shows a focus indicator that is not shown when it does not have the focus

### Requirement: Page Up and Page Down change the page

The system SHALL switch to the page before the current page when the user presses Page Up, and to the page after it when the user presses Page Down, as "Switching the current page" does: not an undo step, the document not marked as changed, the view of each page kept. On the first page Page Up, and on the last page Page Down, SHALL do nothing: the keys do not wrap. The keys SHALL act only when they are pressed with no modifier: with Shift, Alt, Control or Cmd they SHALL do nothing. They SHALL act when the focus is on the board, on the page itself or on a button of the page (the top bar, the palette, the page control), and SHALL do nothing, leaving the key to its owner, while a shape is open for editing, while the focus is in a text field (the rename field, a field of a dialog, the number field of a badge), while a modal dialog of the page is open, while the focus is inside the page list, and while the laser pointer is on. When they act, the browser SHALL NOT scroll or do anything else with them. The keys are read by their name, not by a character, so every keyboard layout (AZERTY and QWERTY alike) gives them; on a Mac keyboard that has no Page Up and Page Down keys, the system gives them with Fn and the up and down arrows.

#### Scenario: Page Down shows the next page and Page Up the previous one
- **WHEN** a document holds three pages, the first is current and the focus is on the board, and the user presses Page Down twice and then Page Up
- **THEN** the second page, then the third page, then the second page is current, and the control shows its name each time

#### Scenario: The keys stop at the ends
- **WHEN** the first of two pages is current and the user presses Page Up, then presses Page Down twice
- **THEN** the first page is still current after Page Up, and the second page is current after both presses of Page Down

#### Scenario: Changing page with the keys is not an undo step
- **WHEN** a document of two pages was just opened and the user presses Page Down
- **THEN** the second page is current, the history holds no step, and the document is not marked as changed

#### Scenario: The keys belong to an open text
- **WHEN** a post-it of the first page is open for editing and the user presses Page Down
- **THEN** the first page is still current and the post-it is still open for editing

#### Scenario: The keys do nothing under a modal dialog
- **WHEN** the Help dialog is open and the user presses Page Down
- **THEN** the first page is still current and the dialog is still open

#### Scenario: A modifier leaves the keys alone
- **WHEN** the first of two pages is current and the user presses Shift and Page Down, then Alt and Page Down
- **THEN** the first page is still current

#### Scenario: The keys work from a button of the page
- **WHEN** the first of two pages is current, the page list is closed, the focus is on the page control and the user presses Page Down
- **THEN** the second page is current

### Requirement: The page control fits a narrow window

The system SHALL keep the page control compact: at most 200 pixels wide, and never wider than the area of the board less 12 pixels on each side. The name SHALL be written on one line and cut with an ellipsis when it does not fit, while the tooltip and the accessible name of the control SHALL hold the full name. The page list SHALL be at most 320 pixels wide and inside the window, and the name of a row that does not fit SHALL be cut with an ellipsis, the full name being in the tooltip of the row. At every window width from 320 pixels the control and the list SHALL stay whole inside the window, and the control SHALL overlap neither the top bar nor the palette.

#### Scenario: A short name is shown whole
- **WHEN** the board is opened on a new document
- **THEN** the control shows "Page 1" with no ellipsis

#### Scenario: A long name is cut with an ellipsis
- **WHEN** the current page has a name of 80 characters
- **THEN** the control is at most 200 pixels wide, its name is on one line and ends with an ellipsis, and its tooltip and its accessible name hold the 80 characters

#### Scenario: A narrow window keeps the control and the list whole
- **WHEN** the window is 360 pixels wide and 480 pixels high, the current page has a name of 80 characters, and the user opens the page list
- **THEN** the control and the list are whole inside the window, the control is under the top bar and to the right of the palette, and the name in the control ends with an ellipsis

### Requirement: The page control and its list are accessible

The system SHALL expose the page control and its list to assistive technology: the control is a button with `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` naming the list; the list is a menu named "Pages"; each page row is a menu item radio named by the name of its page, with `aria-checked`; each "..." button is a menu item named "Actions for <name>" in English and "Actions de <name>" in French, with `aria-haspopup="menu"` and `aria-expanded`; the menu of actions is a menu whose actions are menu items, a disabled one carrying `aria-disabled="true"`; the row "Create a new page" is a menu item; the rename field is a text box named "Page name". The text of the control, of every row and of every enabled action SHALL have a contrast ratio of at least 4.5:1 against its background, the highlighted row included, and the focus indicator and the pictograms SHALL have a contrast ratio of at least 3:1 against what surrounds them (WCAG 2.1 AA).

#### Scenario: The roles and the names are exposed
- **WHEN** a document holds the pages "Today" and "Target", "Today" is current, and the user opens the page list and the menu of actions of "Target"
- **THEN** the control is a button with `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the list; the list is a menu named "Pages"; the rows are menu item radios named "Today" and "Target", "Today" checked; the "..." button of "Target" is named "Actions for Target" with `aria-expanded="true"`; the menu of actions holds five menu items; and the row "Create a new page" is a menu item

#### Scenario: The colors meet WCAG AA
- **WHEN** the page list is open with the current row highlighted and the focus on another row
- **THEN** the text of the control, of each row and of each enabled action has a contrast ratio of at least 4.5:1 against its background, and the focus indicator has a contrast ratio of at least 3:1 against the background of the list

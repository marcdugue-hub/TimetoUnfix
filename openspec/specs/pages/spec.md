# pages Specification

## Purpose
Defines the pages of a document: a document holds an ordered list of pages, each with its own shapes, so that one file carries several diagrams. This capability covers the model and its six operations (create, rename, delete, duplicate, reorder, switch), the names, the session state each page remembers, the ids, and the rule that every gesture works on the current page only. The undo steps, the file format and the clipboard are in `undo-redo`, `document-file` and `clipboard`. It also covers the controls that drive these operations: the page control and its list, the menu of actions of each page row, renaming in place, the confirmation of a deletion, reordering by drag and by keyboard, Page Up and Page Down, the narrow window and accessibility. The View menu entries of the desktop shell, the Pages group of the Help dialog and the words in both languages are in `desktop-shell`, `help-dialog` and `i18n`.

## Requirements

### Requirement: A document holds an ordered list of pages

The system SHALL hold in a document an ordered list of pages, each with an id, a name and its own shapes, and SHALL hold at least one page at any time. Exactly one page is the current page: the board draws it, and every gesture acts on it (see "A gesture acts on the current page only"). A shape SHALL belong to exactly one page. The settings of the document (the Base non-overlap rule, the member resize rule, the member scaling rule, the shadows, the grid, the magnet, the alignment guides), its properties (title, author, description), its language, its export choices, its counter of ids and its assets SHALL belong to the document and not to a page: changing one of them on a page SHALL change it for every page. A new document SHALL hold one page, named "Page 1", which holds the starting shapes.

#### Scenario: A new document holds one page
- **WHEN** the board is opened on a new document
- **THEN** the document holds one page named "Page 1", it is the current page, and it holds the starting Base

#### Scenario: A document is never without a page
- **WHEN** a document holds two pages, the user deletes one, and deletes the other
- **THEN** the document holds one page

#### Scenario: A setting belongs to the document
- **WHEN** the user creates a second page, turns the grid switch on while it is current, and switches to the first page
- **THEN** the grid switch is still on and the dots are drawn on the first page

#### Scenario: The properties belong to the document
- **WHEN** the user sets a title in the Properties dialog while the second page is current and switches to the first page
- **THEN** the dialog shows the same title

#### Scenario: A shape belongs to one page
- **WHEN** the user draws a Base on the first page, creates a second page and draws a Crew bar on it
- **THEN** the first page holds the Base only and the second page holds the Crew bar only

### Requirement: A page name is free text with a default

The system SHALL accept any text as the name of a page and SHALL trim it of the spaces at both ends. It SHALL keep at most 80 characters of it, cutting what comes after. An empty name, or a name that is only spaces, SHALL give the default name "Page N", where N is the position of the page in the list (1 for the first) at the moment the name is set; the default name is the same in French and in English. Two pages MAY have the same name: the name identifies nothing, the id of the page does.

#### Scenario: A name is trimmed
- **WHEN** the user renames a page "  Target  "
- **THEN** the page is named "Target"

#### Scenario: A long name is cut at 80 characters
- **WHEN** the user renames a page with a text of 100 characters
- **THEN** the name of the page is the first 80 characters of it

#### Scenario: An empty name gives the default
- **WHEN** the user renames the third page with an empty name
- **THEN** the page is named "Page 3"

#### Scenario: A name of spaces gives the default
- **WHEN** the user renames the first page "   "
- **THEN** the page is named "Page 1"

#### Scenario: Two pages may share a name
- **WHEN** the user renames the second page "Target" and the third page "Target"
- **THEN** both pages are named "Target" and each keeps its own shapes

#### Scenario: Characters are counted, not bytes
- **WHEN** the user renames a page with 80 accented letters
- **THEN** the name keeps all 80 letters

### Requirement: Creating a page

The system SHALL offer the operation `createPage`, which adds an empty page at the end of the list, makes it the current page and selects nothing. The page takes the name it is given or, with none, the default name "Page N" with N its position. The new page SHALL be framed on the origin of the document at 100 %. The operation SHALL be recorded as one input, so that a replay reproduces it, and SHALL be one undo step (see "Creating, renaming, deleting, duplicating and reordering a page are undo steps" in `undo-redo`). It SHALL do nothing while a gesture is in progress or a shape is open for editing.

#### Scenario: A created page is last, current and empty
- **WHEN** the user creates a page on a document of one page
- **THEN** the document holds two pages, the second is the current page, it holds no shape, and nothing is selected

#### Scenario: A created page is named by its position
- **WHEN** the user creates two pages
- **THEN** they are named "Page 2" and "Page 3"

#### Scenario: A created page can be given a name
- **WHEN** the user creates a page with the name "Target"
- **THEN** the page is named "Target"

#### Scenario: A created page is framed on the origin
- **WHEN** the user pans and zooms the first page, and creates a page
- **THEN** the camera of the new page is at the origin at 100 %, and the first page keeps its camera (see "Each page remembers its camera and its selection")

#### Scenario: Creating is ignored during a gesture
- **WHEN** the user presses on a Base and, before releasing, a page is created
- **THEN** no page is added

### Requirement: Renaming a page

The system SHALL offer the operation `renamePage`, which gives a page a new name by the rules of "A page name is free text with a default". A page that does not exist SHALL be ignored. A name that, once cleaned, equals the name the page already has SHALL change nothing and SHALL NOT be an undo step. Renaming SHALL NOT change the current page, the shapes, the selection or the camera, and SHALL be one undo step otherwise.

#### Scenario: Renaming changes only the name
- **WHEN** the user renames the second page "Target" while the first page is current
- **THEN** the second page is named "Target", the first page is still current, and no shape, selection or camera changed

#### Scenario: The same name changes nothing
- **WHEN** the user renames the first page "Page 1" while it is named "Page 1"
- **THEN** the history holds no new step

#### Scenario: An unknown page is ignored
- **WHEN** a page that does not exist is renamed
- **THEN** nothing changes and the history holds no new step

### Requirement: Deleting a page

The system SHALL offer the operation `deletePage`, which removes a page with its shapes and its groups. The document SHALL always keep one page: deleting the last page SHALL be refused, changing nothing and recording no step, with no alert. When the deleted page is the current page, the current page becomes the page that was right before it in the list or, when it was the first, the page that was right after it, with the selection and the camera that page remembered; when another page is deleted, the current page stays. The operation SHALL be one undo step, and it SHALL do nothing while a gesture is in progress or a shape is open for editing. The assets of the document SHALL NOT be touched.

#### Scenario: Deleting the current page shows the previous one
- **WHEN** a document has three pages, the second is current, and the user deletes it
- **THEN** the document holds the first and the third pages, and the first page is current

#### Scenario: Deleting the first page shows the next one
- **WHEN** a document has two pages, the first is current, and the user deletes it
- **THEN** the second page is the only page and is current

#### Scenario: Deleting another page keeps the current page
- **WHEN** a document has three pages, the third is current, and the user deletes the first
- **THEN** the third page is still current, with its shapes, its selection and its camera

#### Scenario: Deleting a page deletes its shapes
- **WHEN** the user draws a Base on the second page and deletes that page
- **THEN** the document holds no Base, and the first page is unchanged

#### Scenario: The last page cannot be deleted
- **WHEN** a document holds one page and the user deletes it
- **THEN** the page is still there with its shapes, the history holds no new step, and the document is not marked as changed

### Requirement: Duplicating a page

The system SHALL offer the operation `duplicatePage`, which inserts, right after the page it copies, a new page with a copy of its shapes in the same paint order, at the same places and sizes, with the same kinds, texts and styles, each shape and each group under a new id issued by the counter of the document, the parents and the groups of the copy pointing to the new ids. The assets are shared (the copy names the assets of the original). The new page SHALL be named with the name it is given or, with none, "<name> copy" in English; the page sends that name already translated, and it follows the rules of "A page name is free text with a default". The new page becomes the current page, with nothing selected, framed on the origin at 100 %. The original page SHALL NOT change. A page that holds a legend gives a page that holds a legend. The operation SHALL be one undo step, and it SHALL do nothing while a gesture is in progress or a shape is open for editing.

#### Scenario: A duplicate has the same shapes under new ids
- **WHEN** the first page holds a Base and a Crew bar inside it, and the user duplicates it
- **THEN** the new page is right after the first, it holds a Base and a Crew bar at the same places and sizes, none of their ids is an id of the first page, and the Crew bar is the member of the new Base

#### Scenario: A duplicate is named after its original
- **WHEN** the user duplicates the page "Today" with the name "Today copy"
- **THEN** the new page is named "Today copy"

#### Scenario: A duplicate without a name is named in English
- **WHEN** the page "Today" is duplicated with no name
- **THEN** the new page is named "Today copy"

#### Scenario: The duplicate is current and the original is untouched
- **WHEN** the user duplicates a page whose shapes are selected
- **THEN** the new page is current with nothing selected, and the original page still holds its shapes, ids and camera

#### Scenario: The groups of a duplicate are new groups
- **WHEN** the first page holds a group of two Crew bars and the user duplicates the page
- **THEN** the new page holds a group of its two copies, and its id differs from the id of the first group

#### Scenario: A duplicate keeps the order
- **WHEN** the user duplicates a page of five shapes
- **THEN** the five new shapes are in the paint order of the originals

### Requirement: Reordering the pages

The system SHALL offer the operation `reorderPage`, which moves a page to a position of the list (0 for the first). A position beyond the end SHALL put the page last. A page that does not exist, or a move that leaves the page where it is, SHALL change nothing and SHALL NOT be an undo step. Reordering SHALL NOT change which page is current (it is the same page, at its new position), nor any shape, selection or camera, and SHALL be one undo step otherwise. The default name of a page SHALL NOT change when it moves: "Page N" is a name given at the moment the name is set, not a label of the position.

#### Scenario: A page moves to the front
- **WHEN** a document has three pages "A", "B" and "C" and the user moves "C" to position 0
- **THEN** the order is "C", "A", "B"

#### Scenario: A position beyond the end puts the page last
- **WHEN** the user moves the first of three pages to position 9
- **THEN** it is the last page

#### Scenario: The current page follows its page
- **WHEN** the second page is current and the user moves it to the front
- **THEN** it is the first page and still the current page

#### Scenario: Moving to the same place changes nothing
- **WHEN** the user moves the first page to position 0
- **THEN** the history holds no new step

#### Scenario: A default name does not follow the position
- **WHEN** the pages are named "Page 1", "Page 2" and "Page 3" and the user moves the third to the front
- **THEN** the pages are named "Page 3", "Page 1", "Page 2" in that order

### Requirement: Switching the current page

The system SHALL offer the operation `switchPage`, which makes another page the current page. The board SHALL then draw that page and no other, the selection and the camera SHALL be those that page remembered (see "Each page remembers its camera and its selection"), and no text, text box or gesture of the former page SHALL remain. Switching SHALL NOT be an undo step, SHALL NOT change the document, SHALL NOT mark it as changed, SHALL NOT clear the redo stack, and SHALL NOT change the settings. It SHALL NOT change the armed creation tool either, except that a tool whose family the tool set of the new current page hides for the session (see "Each page has a tool set of four families in two columns") SHALL be disarmed. It is session state like the camera and the selection. A page that does not exist, or the page that is already current, SHALL be ignored. Switching SHALL do nothing while a gesture is in progress or a shape is open for editing: the page ends the edit session first, as a click outside the shape does.

#### Scenario: Switching shows the other page
- **WHEN** the first page holds a Base, the second page holds a Crew bar, and the user switches from the second to the first page
- **THEN** the board draws the Base and not the Crew bar

#### Scenario: Switching to the current page does nothing
- **WHEN** the user switches to the page that is current
- **THEN** nothing changes

#### Scenario: Switching is ignored during a gesture
- **WHEN** the user presses on a Base and, before releasing, a switch to another page is requested
- **THEN** the current page is still the same and the gesture goes on

#### Scenario: Switching leaves the tool armed
- **WHEN** the user arms the Crew tool and switches page
- **THEN** the tool is still armed and a click on the board creates a Crew bar on the new current page

#### Scenario: Switching to a page that hides the family of the armed tool disarms it
- **WHEN** the second page hides the unFIX family in its Owner column, the user arms the Crew tool on the first page of a local document and switches to the second page
- **THEN** no tool is armed, no tile is pressed, and a click on the empty board of the second page creates nothing

### Requirement: Each page remembers its camera and its selection

The system SHALL remember, for each page and for the session, the camera (position and zoom) and the selection it had when it was left, and SHALL give them back when the page becomes current again. A page that was never left, and a page just created or duplicated, SHALL start with nothing selected and the camera on the origin at 100 %. A remembered selection SHALL keep only the shapes the page still holds. The camera and the selection SHALL never be saved in the file, and a file SHALL open on its first page with nothing selected and the camera at its default position. The armed tool, the text open for editing and the gesture in progress belong to the session and to no page.

#### Scenario: The camera is remembered per page
- **WHEN** the user zooms and pans the first page, switches to the second page, zooms and pans it differently, and switches back
- **THEN** the first page shows the camera it had, and switching to the second shows the other

#### Scenario: The selection is remembered per page
- **WHEN** the user selects a Base on the first page, switches to the second page, selects a Crew bar there, and switches back
- **THEN** the Base is selected on the first page and nothing else, and the Crew bar is selected again when the second page is shown

#### Scenario: A new page starts clean
- **WHEN** the user has a selection and a moved camera on the first page, and creates a page
- **THEN** the new page has nothing selected and its camera is at the origin at 100 %

#### Scenario: The remembered selection drops deleted shapes
- **WHEN** the user draws a Base on the first page, so that it is selected, switches to the second page, and presses undo once
- **THEN** the first page is current again, the Base is gone, and nothing is selected (see "An undo or a redo of a step of another page makes that page current" in `undo-redo`)

#### Scenario: Opening a file starts on the first page
- **WHEN** the user saves a document of three pages while the third is current, and a fresh window opens the file
- **THEN** the first page is current, nothing is selected, and the camera is at its default position

### Requirement: Ids are unique across the pages

The system SHALL issue the ids of shapes, groups and pages from the one counter of the document, which only goes up, so that no two shapes of the document share an id whatever their pages, no two groups share an id, and no id is reused after a shape, a group or a page is deleted or its creation undone. A page SHALL have an id of its own that a rename and a move do not change. Redoing the creation of a page, a shape or a group SHALL give back the id it had. The same document and the same sequence of inputs SHALL always give the same ids.

#### Scenario: A shape of another page has a fresh id
- **WHEN** the user draws a Base on the first page, creates a second page and draws a Base on it
- **THEN** the two Bases have different ids

#### Scenario: A deleted page frees no id
- **WHEN** the user draws a Base on the second page, deletes that page, and draws a Base on the first page
- **THEN** the new Base has an id the deleted Base did not have

#### Scenario: Redo gives back the page and its id
- **WHEN** the user creates a page, undoes the creation and redoes it
- **THEN** the page is back with the id and the name it had

#### Scenario: Ids are repeatable
- **WHEN** the same sequence of page operations and creations is played twice from the same starting document
- **THEN** the two documents hold the same page ids and the same shape ids in the same order

### Requirement: A gesture acts on the current page only

The system SHALL make every gesture work on the shapes of the current page and on no other: hit testing, selection (by click, rectangle, lasso and select all), moving, resizing, rotating, duplicating by Alt-drag, the non-overlap rules, alignment guides and snapping to the shapes, containment and the parent of a shape, grouping, composition, deletion, copy, cut, paste, the legend, the text editing, and the export. A shape SHALL never belong to two pages, and a gesture SHALL never move a shape from one page to another: copying through the clipboard and pasting is the way to carry a shape to another page, and the paste issues new ids.

#### Scenario: A Base of another page does not stop a drag
- **WHEN** the first page holds a Base A, the second page holds a Base B at the place where A would collide with it, and the user drags A toward that place on the first page
- **THEN** A follows the pointer without stopping, because the non-overlap rule sees the shapes of the first page only

#### Scenario: A Base of another page holds no member
- **WHEN** the first page holds a Base, and the user creates a Crew bar on the second page with its center at the place of the Base
- **THEN** the Crew bar has no parent, and the Base holds no member

#### Scenario: A click hits the current page only
- **WHEN** the first page holds a Base and the second page holds nothing at that place, and the user clicks there on the second page
- **THEN** nothing is selected

#### Scenario: Select all takes the current page
- **WHEN** the first page holds two shapes, the second page holds three, and the user presses the select-all shortcut on the second page
- **THEN** the three shapes of the second page are selected and the shapes of the first page are not

#### Scenario: Deleting acts on the current page
- **WHEN** the user selects every shape of the second page and presses Delete
- **THEN** the shapes of the first page are still there

#### Scenario: A guide ignores another page
- **WHEN** the first page holds a Crew bar whose left edge is at x = 300 and the user drags a Crew bar of the second page near x = 300
- **THEN** no guide is drawn and the bar does not snap

### Requirement: The board draws the current page and the export takes it

The system SHALL draw the shapes of the current page only, in the paint order of the page, and SHALL draw again the whole page when the current page changes (a switch, or an undo or a redo that makes another page current), so that nothing of the former page stays on the board. What is drawn SHALL be what the page holds. An export (see `export`) SHALL take the shapes of the current page only, unless the user checks the All pages checkbox of the Export dialog: the export then takes every page that holds a shape, one file per page, each file with the shapes of its own page only (see "The All pages checkbox exports every page, one file each" in `export`). An export of all pages SHALL leave the same page current and drawn, with its selection and its camera, SHALL NOT be a switch that the user sees in the page control, and SHALL NOT change the camera or the selection that any page remembers.

#### Scenario: Only the current page is drawn
- **WHEN** the first page holds two shapes, the second holds one, and the second is current
- **THEN** the board draws one shape

#### Scenario: A switch redraws the page
- **WHEN** the user switches from a page of three shapes to a page of one shape
- **THEN** the board draws the one shape and each drawn shape is at its document position and the camera

#### Scenario: An export takes the current page
- **WHEN** the first page holds a Governance Crew, the second a Market Forum, the second is current, and the user exports an SVG
- **THEN** the file holds the Market Forum and no Governance Crew

#### Scenario: An export of all pages keeps what each page remembers
- **WHEN** the user selects a Base on the first page and zooms, switches to the second page and selects a Crew bar there, exports all pages, and switches to the first page
- **THEN** after the export the second page is current with the Crew bar selected, and after the switch the first page shows the Base selected and the camera it had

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

The system SHALL open, when the page control is pressed, a dropdown page list under the control, drawn over the board, exposed as a menu named "Pages". The list SHALL hold one row per page of the document, in the order of the document, each showing the name of its page and a "..." button that opens the actions of that page (see "Each page row has a menu of six actions"), and after them one last row, "Create a new page", with a plus pictogram from `assets/pictos/`. The row of the current page SHALL be checked (`aria-checked="true"`) and highlighted with a background that differs from the other rows; every other page row SHALL be unchecked. The list SHALL follow the document while it is open: a creation, a duplication, a rename, a deletion, a reorder, an undo or a redo is shown at once. The list SHALL close on Escape, which puts the focus back on the control, on Tab, on a press outside the list and the control, and on a press on the control; a press outside that closes the list then acts as it would with the list closed. Every command of the list SHALL leave it open. When the window is too short to show every row, the list SHALL scroll and stay inside the window. Opening and closing the list SHALL change nothing in the document, the selection, the camera, the armed tool or the history.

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

The system SHALL switch to the page before the current page when the user presses Page Up, and to the page after it when the user presses Page Down, as "Switching the current page" does: not an undo step, the document not marked as changed, the view of each page kept. On the first page Page Up, and on the last page Page Down, SHALL do nothing: the keys do not wrap. The keys SHALL act only when they are pressed with no modifier: with Shift, Alt, Control or Cmd they SHALL do nothing. They SHALL act when the focus is on the board, on the page itself or on a button of the page (the top bar, the palette, the page control), and SHALL do nothing, leaving the key to its owner, while a shape is open for editing, while the focus is in a text field (the rename field, a field of a dialog, the number field of a badge), while a modal dialog of the page is open, while the focus is inside the page list, while the laser pointer is on, and while a presentation runs, where Page Up and Page Down go to the previous and the next slide (see `presentation`, "The keys and the click move through the slides"). When they act, the browser SHALL NOT scroll or do anything else with them. The keys are read by their name, not by a character, so every keyboard layout (AZERTY and QWERTY alike) gives them; on a Mac keyboard that has no Page Up and Page Down keys, the system gives them with Fn and the up and down arrows.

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

#### Scenario: The keys belong to a presentation
- **WHEN** the first of two pages holds the frames "A" and "B", the second holds the frame "C", the presentation shows "A" with the transition cut, and the user presses Page Down
- **THEN** the presentation shows "B" and the first page is still current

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

The system SHALL expose the page control and its list to assistive technology: the control is a button with `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` naming the list; the list is a menu named "Pages"; each page row is a menu item radio named by the name of its page, with `aria-checked`; each "..." button is a menu item named "Actions for <name>" in English and "Actions de <name>" in French, with `aria-haspopup="menu"` and `aria-expanded`; the menu of actions is a menu whose six actions are menu items, a disabled one carrying `aria-disabled="true"`; the row "Create a new page" is a menu item; the rename field is a text box named "Page name". The text of the control, of every row and of every enabled action SHALL have a contrast ratio of at least 4.5:1 against its background, the highlighted row included, and the focus indicator and the pictograms SHALL have a contrast ratio of at least 3:1 against what surrounds them (WCAG 2.1 AA).

#### Scenario: The roles and the names are exposed
- **WHEN** a document holds the pages "Today" and "Target", "Today" is current, and the user opens the page list and the menu of actions of "Target"
- **THEN** the control is a button with `aria-haspopup="menu"`, `aria-expanded="true"` and `aria-controls` naming the list; the list is a menu named "Pages"; the rows are menu item radios named "Today" and "Target", "Today" checked; the "..." button of "Target" is named "Actions for Target" with `aria-expanded="true"`; the menu of actions holds six menu items; and the row "Create a new page" is a menu item

#### Scenario: The colors meet WCAG AA
- **WHEN** the page list is open with the current row highlighted and the focus on another row
- **THEN** the text of the control, of each row and of each enabled action has a contrast ratio of at least 4.5:1 against its background, and the focus indicator has a contrast ratio of at least 3:1 against the background of the list

### Requirement: A connector belongs to the page of its elements

The system SHALL keep a connector (see `connectors`) and the shapes its ends are attached to on one page: an end SHALL only be attached to a shape of the page that holds the connector, and no gesture SHALL attach it to a shape of another page. Duplicating a page SHALL copy its connectors with its shapes, each attached end of a copy being attached to the copy of its shape at the same anchor and each free end staying free at the same point, under new ids; the original page SHALL NOT change. A copy pasted on another page SHALL follow "A copied connector keeps the attachments it can" in `clipboard`, and an attachment to another page read from a file SHALL open as a free end (see "A connector travels in the file" in `document-file`).

#### Scenario: Duplicating a page keeps the connectors attached to the copies
- **WHEN** the first page holds two rectangles joined by a connector and a connector with two free ends, and the user duplicates the page
- **THEN** the new page holds two rectangles, a connector attached to them at the same anchors and a connector with the same two free ends, none of their ids is an id of the first page, and the connectors of the first page are still attached to the rectangles of the first page

#### Scenario: Undoing a page duplicate removes its connectors
- **WHEN** the user duplicates a page that holds a connector and presses undo once
- **THEN** the copied page and its connector are gone and the first page still holds its connector, attached as before

### Requirement: A frame belongs to its page

The system SHALL keep each frame (see `frames`) on the page that holds it, as every shape: the board SHALL draw the frames of the current page only, the Export dialog SHALL list the frames of the current page only (see `export`), and the number of the default name of a new frame SHALL be counted on its own page. Duplicating a page SHALL copy its frames with its other shapes, each copy keeping the name, the position and the size of its frame, under a new id, behind every other shape of the new page in the order of the original page; the original page SHALL NOT change. Switching the page SHALL change no frame.

#### Scenario: A frame is drawn on its page only
- **WHEN** the first page holds a frame named "Intro", the second page holds a frame named "Detail", and the second page is current
- **THEN** the board draws one frame, named "Detail"

#### Scenario: Duplicating a page copies its frames
- **WHEN** the first page holds the frames "Intro" and "Detail" and a Crew bar, and the user duplicates the page
- **THEN** the new page holds two frames named "Intro" and "Detail", in that order, before the copy of the Crew bar in the paint order, none of their ids is an id of the first page, and the first page still holds its two frames

### Requirement: The slides follow the operations on the pages

The system SHALL keep the sequence of the slides (see "The document holds one ordered sequence of slides" in `presentation`) in step with the operations on the pages. Duplicating a page SHALL put the slides of the copies of its frames right after the last slide of the page it copies, in the order that the slides of the original frames have in the sequence, and SHALL leave every other slide in its place; a page that holds no frame adds no slide. Deleting a page SHALL take the slides of its frames out of the sequence, the other slides keeping their order. Creating, renaming, reordering and switching the pages SHALL leave the sequence as it is: the order of the slides is its own order and not the order of the pages. The change of the sequence SHALL be part of the undo step of the operation on the page (see "The order of the slides follows undo and redo" in `undo-redo`).

#### Scenario: Duplicating a page puts its slides after the slides of the page
- **WHEN** the sequence is "A" and "B" of the page "Today", then "C" of the page "Target", and the user duplicates the page "Today" from the page list
- **THEN** the sequence is "A", "B", the copy of "A", the copy of "B", then "C", and the copies are frames of the page "Today copy"

#### Scenario: The copies follow the order of the slides, not the paint order
- **WHEN** the page "Today" holds the frames "A" and "B" in that paint order, the sequence is "B", "C", "A" with "C" on another page, and the user duplicates the page "Today"
- **THEN** the sequence is "B", "C", "A", the copy of "B", the copy of "A"

#### Scenario: Deleting a page removes its slides
- **WHEN** the sequence is "A" of the first page, "C" of the second page and "B" of the first page, and the user deletes the second page from the page list and confirms
- **THEN** the sequence is "A", "B"

#### Scenario: Reordering the pages leaves the order of the slides
- **WHEN** the sequence is "A" of the page "Today" then "C" of the page "Target", and the user moves "Target" to the front in the page list
- **THEN** the sequence is still "A", "C"

### Requirement: Each page has a background color

The system SHALL give every page a background color of its own, held by the page and not by the document. A page that holds no background color SHALL have the **default background**, the board grey `#f2f2f2` (V1, `unfix/02-lire-le-schema.md`), so that a document written before this change, and every page of it, reads and draws exactly as before. A page's background color SHALL be a color `#rrggbb` in lower case, or the default; a page set to a color equal to `#f2f2f2` without a reference to a document color SHALL hold no background color, that is the default. The board SHALL draw the current page on its background color: the whole area of the board under every shape, the grid and the shadows, at every pan and zoom; a switch of page, an undo or a redo that makes another page current, a New and an Open SHALL show the background of the page that becomes current at once. Creating a page (see "Creating a page") SHALL give the new page the background color of the page that was current when it was created, with its reference to a document color when it has one (see "A background chosen among the document colors follows its slot"); duplicating a page (see "Duplicating a page") SHALL give the copy the background color and the reference of the page it copies, whatever page is current. A page's background color SHALL change nothing in the shapes, the texts or their colors: no text color is adapted to a dark background. The page list draws no preview of a page, so the background color is shown on the board only.

#### Scenario: A new document has the default background
- **WHEN** the board is opened on a new document
- **THEN** the board is drawn on `#f2f2f2` and the page holds no background color

#### Scenario: Switching page shows its background
- **WHEN** the first page has the background `#ffe2df`, the second page has the default background, and the user switches from the first page to the second and back
- **THEN** the board is drawn on `#f2f2f2` on the second page and on `#ffe2df` again on the first

#### Scenario: A created page takes the background of the current page
- **WHEN** the current page has the background `#d6edfe` and the user creates a page from the page list
- **THEN** the new page is current and the board is drawn on `#d6edfe`, and the first page still has `#d6edfe`

#### Scenario: A duplicated page keeps its own background
- **WHEN** the page "Today" has the background `#ffe2df` and is current, the page "Target" has the background `#ece5fe`, and the user duplicates "Target" from its menu of actions
- **THEN** the page "Target copy" is current and the board is drawn on `#ece5fe`, and "Today" still has `#ffe2df`

#### Scenario: A background changes no text color
- **WHEN** a Post-it holds the text "Plan" in the default text color and the user gives its page the background `#000000`
- **THEN** the text of the Post-it is drawn in the color it had before

### Requirement: Setting the background color of a page from its menu

The system SHALL open, when the user chooses **Background color…** in the menu of actions of a page row (see "Each page row has a menu of six actions"), a dialog inside the page, modal, named after that page (see `i18n`), that sets the background color of that page, whether or not it is current. The dialog SHALL hold, in this order: a **Default** swatch, drawn `#f2f2f2`; the three neutrals and the twelve light tones of the shared palette (see `shape-toolbar`), in the order of the fill picker, each named by its palette name; the **Document colors** row of the filled slots of the document colors (see `document-properties`), in slot order, each named by its name or, with no name, its hex, shown only when a slot is filled; a **free color**, made of a swatch that opens the system color chooser and a hex field that holds the current color of the page as `#rrggbb`; and a Close button. The swatch of the current background SHALL be pressed (`aria-pressed="true"`) and no other: Default for a page with the default background, the swatch of the slot for a background that references a document color, otherwise the palette swatch of the same hex, or none when the color is not in the palette. Pressing a swatch SHALL set the background of the page to its color (Default to the default) and close the dialog. The system color chooser SHALL set the background when the user confirms a color in it, and close the dialog. The hex field SHALL be applied with Enter: a hex `#` followed by six hexadecimal digits, spaces at both ends removed and read in lower case, SHALL set the background and close the dialog; any other text SHALL be refused, with the message "Enter a color as #rrggbb." beside the field (see `i18n`), the field marked invalid (`aria-invalid="true"`, the message linked by `aria-describedby`), the background unchanged, no step recorded, and the dialog left open; editing the field again SHALL remove the message. Escape and the Close button SHALL close the dialog and change nothing. Each change of a background SHALL be **one undo step** (see "Changing the background color of a page is one undo step" in `undo-redo`); a choice of the color, or of the reference, that the page already holds SHALL change nothing and SHALL record no step. Setting the background of a page that is not current SHALL NOT switch page. The focus SHALL be on the pressed swatch when the dialog opens; Tab and Shift+Tab SHALL move through the controls of the dialog and stay in it, Enter and Space SHALL press a swatch, and every control SHALL show a visible focus indicator. While the dialog is open the board SHALL be silent, as under every modal dialog of the page. After the dialog closes, the page list SHALL still be open and the focus SHALL be on the row of the page whose background the dialog set. The dialog SHALL be exposed as a dialog with its name, each swatch as a button with its name and its `aria-pressed`, the Document colors row as a group named "Document colors", and the hex field as a text box with its name; its texts SHALL have a contrast ratio of at least 4.5:1 against their background, and its focus indicator at least 3:1 (WCAG 2.1 AA).

#### Scenario: The background dialog opens from the menu of actions
- **WHEN** the user opens the menu of actions of the row "Page 1" and chooses Background color…
- **THEN** a dialog named after "Page 1" is shown with a Default swatch, three neutral swatches, twelve light tone swatches, no Document colors row, a free color swatch, a hex field holding `#f2f2f2` and a Close button, the Default swatch is pressed and has the focus, and the menu of actions is closed

#### Scenario: Choosing a light tone colors the board
- **WHEN** the user opens the background dialog of the current page and presses the swatch "Light blue"
- **THEN** the dialog is closed, the board is drawn on `#d6edfe`, the page list is open with the focus on the row of the page, and the history holds one more step

#### Scenario: Default gives back the board grey
- **WHEN** the current page has the background `#d6edfe`, the user opens its background dialog and presses Default
- **THEN** the board is drawn on `#f2f2f2` and the page holds no background color

#### Scenario: The current background is pressed
- **WHEN** the current page has the background `#ece5fe` and the user opens its background dialog
- **THEN** the swatch "Light violet" is pressed, has the focus, and no other swatch is pressed, and the hex field holds `#ece5fe`

#### Scenario: A free hex is applied
- **WHEN** the user opens the background dialog of the current page, replaces the text of the hex field with ` #1F2A44 ` and presses Enter
- **THEN** the dialog is closed, the board is drawn on `#1f2a44`, and the history holds one more step

#### Scenario: An invalid hex is refused
- **WHEN** the user opens the background dialog of the current page, types `#12345` in the hex field and presses Enter
- **THEN** the message "Enter a color as #rrggbb." is shown beside the field, the field is marked invalid, the dialog is still open, the board is still drawn on `#f2f2f2`, and the history holds no new step

#### Scenario: Editing the hex removes the message
- **WHEN** the message of an invalid hex is shown and the user types a character in the field
- **THEN** the message is gone and the field is no longer marked invalid

#### Scenario: The color chooser applies its color
- **WHEN** the user opens the background dialog of the current page and confirms the color `#336699` in the system color chooser of the free color
- **THEN** the dialog is closed, the board is drawn on `#336699`, and the history holds one more step

#### Scenario: The background of another page is set without switching
- **WHEN** "Page 1" is current and the user sets the background of "Page 2" to "Light red" from the menu of actions of its row
- **THEN** "Page 1" is still current and drawn on `#f2f2f2`, and switching to "Page 2" shows the board on `#ffe2df`

#### Scenario: Escape closes the background dialog without a change
- **WHEN** the user opens the background dialog of the current page and presses Escape, then opens it again and presses Close
- **THEN** the dialog is closed both times, the board is still drawn on `#f2f2f2`, the history holds no new step, and the page list is open with the focus on the row of the page

#### Scenario: Choosing the current background adds no step
- **WHEN** the current page has the background `#d6edfe`, the user undoes a step, opens the background dialog and presses "Light blue", and then presses redo
- **THEN** the background is still `#d6edfe` and the redo brings the undone step back

#### Scenario: The background dialog works with the keyboard
- **WHEN** the user opens the background dialog of the current page with the keyboard from the menu of actions, presses Tab until the swatch "Light green" has the focus and presses Enter
- **THEN** the board is drawn on `#d9f2d3` and the focus is on the row of the page

#### Scenario: The background dialog shows the document colors
- **WHEN** slot 1 holds `#0a7f5c` named "Brand" and slot 4 holds `#c0392b`, and the user opens the background dialog of the current page
- **THEN** after the light tones the dialog holds a group named "Document colors" with two swatches named "Brand" and "#c0392b", in that order

#### Scenario: The background dialog exposes its roles and names
- **WHEN** the user opens the background dialog of the page "Target"
- **THEN** it is a dialog named after "Target", each swatch is a button with a name and `aria-pressed`, the hex field is a text box named "Hex code", and the dialog is modal: a press on the board behind it selects nothing

### Requirement: A background chosen among the document colors follows its slot

The system SHALL record, when the user sets the background of a page with a swatch of the Document colors row of the background dialog, the hex of that slot as the background color of the page together with a **reference** to the slot, as an element does (see "A document color picked for an element follows its slot" in `shape-toolbar`). Every other choice of the dialog — Default, a palette swatch, the color chooser and the hex field, even with the hex of a slot — SHALL remove the reference. When an Apply of the Properties dialog changes the hex of a slot (see "Applying the document colors is one undo step that recolors the elements" in `document-properties`), every page of the document whose background references that slot SHALL take the new hex, keeping its reference, in the same undo step as the elements that follow the slot; when the slot becomes empty, every page that references it SHALL keep its background color and lose its reference. A page whose background holds the hex of a slot without a reference SHALL NOT follow it. A background that references a slot whose hex is `#f2f2f2` SHALL be kept as that color with its reference, and not read as the default.

#### Scenario: Choosing a document color references its slot
- **WHEN** slot 2 holds `#336699` and the user presses its swatch in the background dialog of the current page, and opens the dialog again
- **THEN** the board is drawn on `#336699`, and the swatch of slot 2 is pressed in the dialog and no other

#### Scenario: Changing the slot recolors the background of every page that references it
- **WHEN** slot 2 holds `#336699`, the backgrounds of "Page 1" and "Page 2" reference it, "Page 1" is current, and the user sets slot 2 to `#aa3300` in the Properties dialog and presses Apply
- **THEN** the board is drawn on `#aa3300`, "Page 1" is still current, and switching to "Page 2" shows the board on `#aa3300`

#### Scenario: Clearing the slot keeps the background
- **WHEN** the background of the current page references slot 2, which holds `#336699`, and the user clears slot 2 in the Properties dialog and presses Apply, then sets a new slot 2 to `#aa3300` and presses Apply
- **THEN** the board is drawn on `#336699` after both

#### Scenario: Another choice drops the reference
- **WHEN** the background of the current page references slot 2, the user presses "Light red" in its background dialog, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the board is still drawn on `#ffe2df`

#### Scenario: A matching hex without a reference does not follow the slot
- **WHEN** slot 2 holds `#336699`, the user sets the background of the current page to `#336699` with the hex field, and then sets slot 2 to `#aa3300` and presses Apply
- **THEN** the board is still drawn on `#336699`

### Requirement: A duplicated page takes ids of the author seed

The system SHALL issue the id of a page made by `duplicatePage`, and the ids of the shapes and groups of its copy, in the form of the author seed of the session (see "New ids carry the author seed of the session" in `board-core`), whatever the form of the ids of the original page.

#### Scenario: A duplicated page carries the author seed
- **GIVEN** a page whose session has the author seed `ab` and a document whose page `page-0` holds a Base `base-1` and a group `group-2`
- **WHEN** the user duplicates the page from the page control
- **THEN** the new page id starts with `page-ab-`, and its Base and its group have ids that start with `base-ab-` and `group-ab-`

### Requirement: Page operations travel as patch operations

The system SHALL give, in the patch of a step (see "A recorded step gives a patch" in `board-core`), one operation per page operation: a created or duplicated page SHALL be one operation holding the whole page, its shapes in paint order, its groups and its tool set, and its place in the list; a rename, a move in the list, a background, a change of the tool set and a deletion SHALL each be one operation naming the page, the change of the tool set holding both columns of the page after the change. A remote page operation SHALL change the list of pages as written and SHALL NOT change the current page, except that a remote deletion of the current page makes current the page that a deletion from the list would (see "Deleting a page"); a remote deletion of the only page SHALL change nothing. A remote change of the tool set of the current page SHALL apply at once to the tools the page offers (see `icon-toolbar`, "The palette offers the families of the tool set of the current page").

#### Scenario: A duplicated page is one operation with its content
- **GIVEN** a page holding a Base with a Crew bar inside it and a group of two Post-its
- **WHEN** the user duplicates the page from its menu
- **THEN** the patch holds one operation, which creates the copy right after the original with its four shapes, under their new ids, and its group

#### Scenario: A remote created page does not become current
- **GIVEN** a document of one page holding a Base
- **WHEN** a remote patch creates the page "Ideas" holding a Post-it
- **THEN** the page list shows "Ideas" second, the first page is still current, and switching to "Ideas" draws the Post-it

#### Scenario: A remote rename, move and background change the page list
- **GIVEN** a document of the pages "One" and "Two", "One" current
- **WHEN** a remote patch renames "Two" to "Board", moves it first and gives it a background
- **THEN** the page list shows "Board" then "One", "One" is still current, and switching to "Board" shows its background

#### Scenario: A remote deletion of the current page shows the previous one
- **GIVEN** a document of three pages, the second current
- **WHEN** a remote patch deletes the second page
- **THEN** the document holds the first and the third pages, and the first page is current

#### Scenario: A change of the tool set is one operation naming the page
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", "Today" current
- **WHEN** the owner turns the Diagram switch of the Participants column off in the Tools dialog of "Target"
- **THEN** the patch holds one operation naming "Target" with the Diagram family hidden in its Participants column and nothing hidden in its Owner column, and "Today" is still current

#### Scenario: A version restore brings back the tool sets
- **GIVEN** a stored document whose page "Today" offers every family, and a version of it whose page "Today" hides the Diagram family in its Owner column
- **WHEN** the patch that replaces the document with that version is applied
- **THEN** "Today" hides the Diagram family in its Owner column and nothing in its Participants column

#### Scenario: A remote change of the tool set of the current page applies at once
- **GIVEN** a signed-in owner Ada on its board of one page and a second signed-in owner Cy on the same page, the palette of Cy showing the Shapes group
- **WHEN** Ada turns the Diagram switch of the Owner column off in the Tools dialog of the page
- **THEN** the palette of Cy shows no Shapes group, and the current page of Cy is unchanged

### Requirement: The page list of a guest or a reader offers no page operation

A page joined to an online board as a guest or a reader SHALL show in its page list the shared pages only, in their order, with no "..." button and no "Create a new page" row; choosing a row SHALL still switch to that page. Page Up and Page Down SHALL move among the shared pages only.

#### Scenario: A guest's page list holds the shared pages only
- **GIVEN** a signed-in owner on its board of the pages "Today", "Target" and "Detail", and a guest who joined with the guest link sharing "Today" and "Detail"
- **WHEN** the guest opens the page list
- **THEN** the list holds two rows, "Today" and "Detail", with no "..." button and no row "Create a new page"

#### Scenario: A guest switches between its shared pages
- **GIVEN** a guest who joined with a guest link sharing "Today" and "Detail", showing "Today"
- **WHEN** it presses Page Down
- **THEN** the page control shows "Detail"

### Requirement: A page the facilitator leads to joins the page list of a guest

When the facilitator of an online board leads a guest or a reader to a page it did not share (spec `facilitation`), the page list of that participant SHALL gain the page, in the order of the document's pages, with no "..." button, and Page Up and Page Down SHALL reach it like the other shared pages.

#### Scenario: The led page takes its place in the guest's page list
- **GIVEN** a board of the pages "Today", "Target" and "Detail", a guest link sharing "Today" and "Detail", Ada leading and Bob, a guest of the link, on "Today"
- **WHEN** Ada switches to "Target"
- **THEN** Bob's page list holds "Today", "Target" and "Detail" in that order, with no "..." button

#### Scenario: Page Down reaches the led page
- **GIVEN** Bob was led to "Target", which takes its place between "Today" and "Detail" in his page list
- **WHEN** Bob chooses "Today" in his page list and presses Page Down
- **THEN** Bob's page control shows "Target"

### Requirement: Each page row has a menu of seven actions

The system SHALL give every page row of the page list a "..." button, always visible, that opens a menu of the actions of that page next to the row, holding in this order: **Rename**, **Duplicate**, **Background color…**, **Tools…**, **Delete**, **Move up** and **Move down**. On a page joined to an online board as a signed-in owner (a session of the server, a co-owner included), the menu SHALL hold an eighth action, **Export as template**, between **Tools…** and **Delete**, which makes a personal template of that page (see `personal-templates`, "Export as template makes a personal template of a page"); it SHALL be absent on a local document, on the desktop, for an owner of a trusted address without a session, and in the template editor. Pressing an action SHALL apply it to the page of the row, whether or not that page is current, and SHALL close the menu of actions, leaving the page list open; Background color… applies by opening the background dialog of that page (see "Setting the background color of a page from its menu"), and Tools… by opening the Tools dialog of that page (see "Setting the tool set of a page from its menu"). The menu of actions SHALL close on Escape, which puts the focus back on its "..." button, and on a press outside it. Opening the menu of actions SHALL NOT switch page. An action that cannot apply SHALL be disabled (`aria-disabled="true"`), SHALL do nothing when pressed, and SHALL say why in its tooltip. The "..." button and its menu are shown only where page management is a confirmed capability (see "Page management is offered only for a confirmed capability").

#### Scenario: The menu of actions lists seven actions
- **WHEN** a document holds three pages and the user presses the "..." button of the second row
- **THEN** a menu of actions opens next to that row with Rename, Duplicate, Background color…, Tools…, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: Escape closes the menu of actions only
- **WHEN** the menu of actions of a row is open and the user presses Escape
- **THEN** the menu of actions is closed, the page list is still open, and the focus is on the "..." button of that row

#### Scenario: The menu of a signed-in owner's online page holds Export as template
- **GIVEN** a signed-in owner A on its online board of the pages "Today" and "Target"
- **WHEN** A opens the page list and presses the "..." button of "Target"
- **THEN** the menu of actions holds Rename, Duplicate, Background color…, Tools…, Export as template, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: A local document offers no Export as template
- **WHEN** the user opens the page list of a local document and presses the "..." button of the first row
- **THEN** the menu of actions holds the seven actions and no Export as template

#### Scenario: Export as template speaks French
- **GIVEN** a signed-in owner A on its online board in French, with the page "Crews"
- **WHEN** A opens the menu of actions of the page row "Crews" and chooses "Exporter comme modèle"
- **THEN** the menu held "Exporter comme modèle" between "Outils…" and "Supprimer", and the page shows "« Crews » a été exporté dans vos modèles."

### Requirement: Each page has a tool set of four families in two columns

The system SHALL give every page a **tool set**: for each of two columns, **Owner** and **Participants**, which of four **tool families** the page offers. The families SHALL be, in this order: **unFIX** — the tiles of the Base and Turf, Crews, Forums, Avatars and Annotations groups and the Legend and Cards buttons, that is the unFIX symbols, avatars, annotations, cards and legend (see `unfix/02-lire-le-schema.md`); **Common** — the Post-it tile, the Text tile and the Import image button, and the Post-it button of the touch toolbar of a tablet; **Diagram** — the tiles of the Shapes group and the connection handles that draw a connector (see `connectors`, "A selected element shows four connection handles"); **Presentation** — the Frame tile and the Presentation button of the Display group (see `presentation`). The **Owner** column SHALL apply to a page of a local document that is not view-only and to a page joined to an online board as an owner, a co-owner included; the **Participants** column SHALL apply to a page joined as a guest; a reader, and every view-only mode (a phone), SHALL be offered no family whatever the columns (see `icon-toolbar`, "A reader is offered no creation tool"). A page that holds no tool set — every page of a document written before this change, and the page of a new document — SHALL offer the four families in both columns. Any combination SHALL be allowed, the four families hidden in a column included. The tool set SHALL be a visibility preference of the page and nothing else: it SHALL NOT change the shapes, the symbols of the table, the existing elements of any page, the rights of a role, or what a role may do to an existing element (see `icon-toolbar`, "Existing elements stay editable whatever the tool set"). The laser pointer and the Hand tool SHALL NOT belong to any family. A created page SHALL take both columns of the tool set of the page that was current when it was created; a duplicated page SHALL take both columns of the page it copies, whatever page is current.

#### Scenario: Every tile belongs to one family
- **WHEN** the family of each kind of the table of definitions is read
- **THEN** every kind of the Base, Turf, Crew, Forum, Avatar, Annotation and teaming families is in the unFIX family, the Post-it and the Text are in the Common family, the free shapes are in the Diagram family and the Frame is in the Presentation family

#### Scenario: A new document offers every family
- **WHEN** the board is opened on a new document and the user opens the Tools dialog of "Page 1"
- **THEN** the eight switches are on, and the palette shows its seven groups

#### Scenario: Hiding a family in the Owner column changes the palette of a local document
- **WHEN** the user turns the unFIX switch of the Owner column off in the Tools dialog of the current page of a local document
- **THEN** the palette shows no Base and Turf, Crews, Forums, Avatars or Annotations group, and no Legend or Cards button, and the Post-it, Text and Frame tiles, the Import image button and the Shapes group are still shown

#### Scenario: The Participants column does not change a local document
- **WHEN** the user turns the four switches of the Participants column off in the Tools dialog of the current page of a local document
- **THEN** the palette still shows its seven groups and its three buttons

#### Scenario: All four families can be hidden
- **WHEN** the user turns the four switches of the Owner column off in the Tools dialog of the current page of a local document
- **THEN** no palette is drawn, no Presentation button is shown, and the laser pointer toggle and the Hand tool button of the zoom cluster are still shown

#### Scenario: The tool set belongs to its page
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of "Page 1", creates a page from the list, turns the Diagram switch of the Owner column on in the Tools dialog of "Page 2", and switches to "Page 1"
- **THEN** the palette shows no Shapes group on "Page 1", and switching to "Page 2" shows the Shapes group

#### Scenario: A created page takes the tool set of the current page
- **WHEN** the current page hides the Diagram family in its Owner column and the Common family in its Participants column, and the user creates a page from the page list
- **THEN** the new page is current, the palette shows no Shapes group, and its Tools dialog shows the Diagram switch of the Owner column and the Common switch of the Participants column off and the six others on

#### Scenario: A duplicated page keeps the tool set of its original
- **WHEN** "Today" is current with every family shown, "Target" hides the Presentation family in its Owner column and the unFIX family in its Participants column, and the user duplicates "Target" from its menu of actions
- **THEN** "Target copy" is current, the palette shows no Frame tile, its Tools dialog shows the Presentation switch of the Owner column and the unFIX switch of the Participants column off, and "Today" still shows every family

#### Scenario: Hiding a family changes no element
- **WHEN** the current page holds a Base, a Post-it, a rectangle and a frame, and the user turns the four switches of the Owner column off
- **THEN** the page still holds the Base, the Post-it, the rectangle and the frame at the same places, with the same texts and styles

### Requirement: Setting the tool set of a page from its menu

The system SHALL open, when the user chooses **Tools…** in the menu of actions of a page row (see "Each page row has a menu of seven actions"), a **Tools dialog** inside the page, modal, named after that page (see `i18n`), with the test id `page-tools-dialog`, that sets the tool set of that page, whether or not it is current. The dialog SHALL hold a table of four rows, one per family in the order unFIX, Common, Diagram, Presentation, each named by its family, and two columns, **Owner** then **Participants**, each named by its column, with in each cell one switch (`role="switch"`, `aria-checked` true when the family is offered in that column), whose accessible name holds the name of its family and of its column and whose test id is `page-tools-<family>-<column>` with `<family>` one of `unfix`, `common`, `diagram`, `presentation` and `<column>` one of `owner`, `participants`; and, after the table, a Close button. Pressing a switch, or pressing Space or Enter while it has the focus, SHALL turn that family on or off in that column at once, SHALL record **one undo step** (see "Changing the tool set of a page is one undo step" in `undo-redo`), and SHALL leave the dialog open with the focus on the switch, so that the board behind it already shows the change. Setting the tool set of a page that is not current SHALL NOT switch page. Escape and the Close button SHALL close the dialog and change nothing more. The focus SHALL be on the first switch (unFIX, Owner) when the dialog opens; Tab and Shift+Tab SHALL move through the switches, row by row, and the Close button, and stay in the dialog; every control SHALL show a visible focus indicator. While the dialog is open the board SHALL be silent, as under every modal dialog of the page. After the dialog closes, the page list SHALL still be open and the focus SHALL be on the row of the page whose tool set the dialog set. The dialog SHALL be exposed as a dialog with its name; its texts SHALL have a contrast ratio of at least 4.5:1 against their background, and its focus indicator and the parts of a switch that show its state at least 3:1 (WCAG 2.1 AA).

#### Scenario: The Tools dialog opens from the menu of actions
- **WHEN** the user opens the menu of actions of the row "Page 1" and chooses Tools…
- **THEN** a dialog named after "Page 1" is shown with four rows named unFIX, Common, Diagram and Presentation, two columns named Owner and Participants, eight switches all on, and a Close button, the switch unFIX of the Owner column has the focus, and the menu of actions is closed

#### Scenario: A switch applies at once and leaves the dialog open
- **WHEN** the user opens the Tools dialog of the current page and presses the Diagram switch of the Owner column
- **THEN** the switch is off, the dialog is still open with the focus on that switch, the palette behind it shows no Shapes group, and the history holds one more step

#### Scenario: A switch turned on again shows the family again
- **WHEN** the current page hides the Diagram family in its Owner column, and the user opens its Tools dialog and presses the Diagram switch of the Owner column
- **THEN** the switch is on and the palette shows the Shapes group again

#### Scenario: The tool set of another page is set without switching
- **WHEN** "Page 1" is current and the user turns the unFIX switch of the Owner column off in the Tools dialog of "Page 2", then closes the dialog
- **THEN** "Page 1" is still current and its palette shows the Crews group, and switching to "Page 2" shows a palette without the Crews group

#### Scenario: Escape and Close close the Tools dialog without a change
- **WHEN** the user opens the Tools dialog of the current page and presses Escape, then opens it again and presses Close
- **THEN** the dialog is closed both times, the history holds no new step, and the page list is open with the focus on the row of the page

#### Scenario: The Tools dialog works with the keyboard
- **WHEN** the user opens the Tools dialog of the current page with the keyboard from the menu of actions, presses Tab until the Common switch of the Owner column has the focus and presses Space
- **THEN** the switch is off, the palette shows no Post-it tile, no Text tile and no Import image button, and pressing Escape closes the dialog with the focus on the row of the page

#### Scenario: The Tools dialog is modal
- **WHEN** the Tools dialog is open and the user presses a Post-it of the board behind it
- **THEN** nothing is selected and the dialog is still open

### Requirement: Page management is offered only for a confirmed capability

The system SHALL show the "..." button of a page row and the row "Create a new page" only when the page has the confirmed capability to manage pages: a page of a local document that is not view-only, and a page joined to an online board whose server confirmed the owner role (a co-owner included). They SHALL be absent while a page that opens an online board has not received its role yet, on a page joined as a guest or as a reader, and in every view-only mode (a page of the phone class, see `touch-input`, "A phone is view only"), and they SHALL appear only once the owner role is confirmed. The lost-connection read-only state of an online owner (see `online-client`, "A lost connection makes the board read-only") is not a view-only mode for this rule: its page list keeps them while it reconnects, and a page command there changes nothing, as any gesture. Where they are absent, no command of the page SHALL rename, duplicate, delete, reorder, create or set the background or the tool set of a page (no drag of a row, no rename on a double click), and choosing a row and Page Up and Page Down SHALL still switch among the pages the page may see: the pages shared with the participant and the pages the facilitator led it to (see "A page the facilitator leads to joins the page list of a guest"). The server SHALL keep refusing every page operation and every change of a tool set that a guest or a reader sends (see `sharing`, "Only an owner changes the tool set of a page").

#### Scenario: The page list of a local document offers page management
- **WHEN** the user opens the page list of a local document on a desktop
- **THEN** every page row has a "..." button and the last row is "Create a new page"

#### Scenario: A page awaiting its role offers no page management
- **GIVEN** a server that holds back the role of a join
- **WHEN** a page opens the address of an online board and the user opens the page list before the role is received
- **THEN** the list holds no "..." button and no row "Create a new page", and once the server confirms the owner role the list holds a "..." button on every row and the row "Create a new page"

#### Scenario: A reader switches pages without managing them
- **GIVEN** a signed-in owner on its board of the pages "Today" and "Target", and a reader who joined with the reader link sharing both
- **WHEN** the reader opens the page list and chooses "Target"
- **THEN** the list holds two rows with no "..." button and no row "Create a new page", and the page control shows "Target"

#### Scenario: A phone offers no page management
- **GIVEN** a local document of two pages opened on a page of the phone class
- **WHEN** the user opens the page list and chooses the second page
- **THEN** the list holds no "..." button and no row "Create a new page", and the page control shows the second page

#### Scenario: A guest cannot rename a page by a double click
- **GIVEN** a guest who joined with a guest link sharing "Today" and "Detail"
- **WHEN** the guest opens the page list and double clicks the row "Detail"
- **THEN** no rename field is shown and the page "Detail" keeps its name on the owner's page

### Requirement: Inserting a template page

The system SHALL offer an operation that appends, at the end of the page list, a page made of a template's page (spec `document-file`, "A page exported as a template is a self-contained one-page file"): its name, background, tool set, shapes in paint order, groups and connectors at their places, every shape, group and the page under ids issued in the form of the author seed, parents, groups and connector ends pointing to the new ids, the images under their asset ids. Frames and the slide sequence of the template SHALL be left out; the sequence of slides of the board SHALL NOT change. The new page becomes current with nothing selected, framed on the origin at 100 %. It SHALL be one undo step, travel as one operation holding the whole page (see "Page operations travel as patch operations"), and do nothing while a gesture is in progress or a shape is open for editing.

#### Scenario: An inserted page is appended under new ids
- **GIVEN** a session with the author seed `ab` on a document of the page "Today", and a template whose page "Teams" holds a Base `base-1`, a Crew bar `crew-2` inside it, a group `group-3` of two Post-its and a connector between the two Post-its
- **WHEN** the template is inserted twice
- **THEN** the document holds "Today", "Teams" and "Teams", the last current with nothing selected; each inserted page holds a Base, a Crew bar that is its member, two Post-its in a group and a connector attached to both, the page id starting with `page-ab-`, the Base id with `base-ab-` and the group id with `group-ab-`, and no id is shared between the two inserted pages or with the template

#### Scenario: Frames of a template are left out and the slides of the board stay
- **GIVEN** a document whose page "Today" holds a frame "A" with the sequence of slides "A", and a template whose page holds a frame "Intro" around a Post-it and a Base outside it, with the sequence "Intro"
- **WHEN** the template is inserted
- **THEN** the inserted page holds the Post-it and the Base at their places and no frame, and the sequence of slides is "A"

#### Scenario: An inserted page keeps the look of its template
- **GIVEN** a template whose document colour slot 2 is `#123456` and whose Post-it text size is 24, its page holding a Post-it whose fill follows slot 2 and whose text follows the document size, and a document whose colour slot 2 is `#ff0000` and whose Post-it text size is 12
- **WHEN** the template is inserted into the document
- **THEN** the inserted Post-it has the fill `#123456` and the text size 24 with no reference to a slot

#### Scenario: An inserted page is one patch operation
- **GIVEN** a document of one page and a template whose page holds a Base and a Post-it
- **WHEN** the template is inserted
- **THEN** the patch of the step holds one operation, which creates the page at the end of the list with its two shapes under their new ids

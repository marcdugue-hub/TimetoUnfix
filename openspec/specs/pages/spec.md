# pages Specification

## Purpose
Defines the pages of a document: a document holds an ordered list of pages, each with its own shapes, so that one file carries several diagrams. This capability covers the model and its six operations (create, rename, delete, duplicate, reorder, switch), the names, the session state each page remembers, the ids, and the rule that every gesture works on the current page only. The undo steps, the file format and the clipboard are in `undo-redo`, `document-file` and `clipboard`. The controls (tabs, menus, dialogs) belong to a later change, `pages-ui`: until then the operations are driven through the test hook of the page, and every other gesture of a scenario is a real mouse or keyboard gesture.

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

The system SHALL offer the operation `switchPage`, which makes another page the current page. The board SHALL then draw that page and no other, the selection and the camera SHALL be those that page remembered (see "Each page remembers its camera and its selection"), and no text, text box or gesture of the former page SHALL remain. Switching SHALL NOT be an undo step, SHALL NOT change the document, SHALL NOT mark it as changed, SHALL NOT clear the redo stack, and SHALL NOT change the settings or the armed creation tool. It is session state like the camera and the selection. A page that does not exist, or the page that is already current, SHALL be ignored. Switching SHALL do nothing while a gesture is in progress or a shape is open for editing: the page ends the edit session first, as a click outside the shape does.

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

The system SHALL draw the shapes of the current page only, in the paint order of the page, and SHALL draw again the whole page when the current page changes (a switch, or an undo or a redo that makes another page current), so that nothing of the former page stays on the board. What is drawn SHALL be what the page holds. An export (see `export`) SHALL take the shapes of the current page only. The export of all the pages is not part of this capability.

#### Scenario: Only the current page is drawn
- **WHEN** the first page holds two shapes, the second holds one, and the second is current
- **THEN** the board draws one shape

#### Scenario: A switch redraws the page
- **WHEN** the user switches from a page of three shapes to a page of one shape
- **THEN** the board draws the one shape and each drawn shape is at its document position and the camera

#### Scenario: An export takes the current page
- **WHEN** the first page holds a Governance Crew, the second a Market Forum, the second is current, and the user exports an SVG
- **THEN** the file holds the Market Forum and no Governance Crew

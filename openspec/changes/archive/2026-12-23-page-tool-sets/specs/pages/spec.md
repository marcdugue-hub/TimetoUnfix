## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Each page row has a menu of seven actions

The system SHALL give every page row of the page list a "..." button, always visible, that opens a menu of the actions of that page next to the row, holding in this order: **Rename**, **Duplicate**, **Background color…**, **Tools…**, **Delete**, **Move up** and **Move down**. Pressing an action SHALL apply it to the page of the row, whether or not that page is current, and SHALL close the menu of actions, leaving the page list open; Background color… applies by opening the background dialog of that page (see "Setting the background color of a page from its menu"), and Tools… by opening the Tools dialog of that page (see "Setting the tool set of a page from its menu"). The menu of actions SHALL close on Escape, which puts the focus back on its "..." button, and on a press outside it. Opening the menu of actions SHALL NOT switch page. An action that cannot apply SHALL be disabled (`aria-disabled="true"`), SHALL do nothing when pressed, and SHALL say why in its tooltip. The "..." button and its menu are shown only where page management is a confirmed capability (see "Page management is offered only for a confirmed capability").

#### Scenario: The menu of actions lists seven actions
- **WHEN** a document holds three pages and the user presses the "..." button of the second row
- **THEN** a menu of actions opens next to that row with Rename, Duplicate, Background color…, Tools…, Delete, Move up and Move down in that order, all enabled, and the current page is unchanged

#### Scenario: Escape closes the menu of actions only
- **WHEN** the menu of actions of a row is open and the user presses Escape
- **THEN** the menu of actions is closed, the page list is still open, and the focus is on the "..." button of that row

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

## REMOVED Requirements

### Requirement: Each page row has a menu of six actions
**Reason**: The menu gains a seventh action, Tools…, between Background color… and Delete; the scenario that lists six actions no longer holds.
**Migration**: Read "Each page row has a menu of seven actions"; the test `Each page row has a menu of six actions › The menu of actions lists six actions` becomes `Each page row has a menu of seven actions › The menu of actions lists seven actions`, and `Escape closes the menu of actions only` moves under the new requirement unchanged.

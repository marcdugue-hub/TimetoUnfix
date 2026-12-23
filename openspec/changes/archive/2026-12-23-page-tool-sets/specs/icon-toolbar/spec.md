## ADDED Requirements

### Requirement: The palette offers the families of the tool set of the current page

The system SHALL draw in the palette only the tiles and the buttons of the families that the tool set of the current page offers in the column of the session (see "Each page has a tool set of four families in two columns" in `pages`): the Owner column on a local document and for an online owner, the Participants column for a guest. A hidden **unFIX** family SHALL remove the tiles of the Base and Turf, Crews, Forums, Avatars and Annotations groups and the Legend and Cards buttons; a hidden **Common** family the Post-it tile, the Text tile and the Import image button; a hidden **Diagram** family the tiles of the Shapes group; a hidden **Presentation** family the Frame tile. The tiles and buttons that remain SHALL keep their groups, their order and their layout of "The palette is a side panel of tiles in family groups", a button following the last tile its group still shows. A group left with no tile and no button SHALL NOT be drawn, neither its name nor its separation; a palette left with no group SHALL NOT be drawn at all. The palette SHALL follow the tool set at once: a switch of the Tools dialog, an undo or a redo of it, a remote change of it, a switch of page and the join of an online board SHALL redraw it with no reload. When the unFIX family becomes hidden while the cards dialog is open, the cards dialog SHALL close.

#### Scenario: Hiding unFIX leaves the Common, Diagram and Presentation tools
- **WHEN** the current page of a local document hides the unFIX family in its Owner column
- **THEN** the palette holds two groups, Facilitation tools then Shapes, the first holding the Post-it, the Text and the Frame tiles and then the Import image button, and the palette shows 9 tiles in all

#### Scenario: Hiding Common leaves the Legend and Cards buttons after the Frame tile
- **WHEN** the current page of a local document hides the Common family in its Owner column
- **THEN** the palette shows 33 tiles, the Facilitation tools group holds the Frame tile and then the Legend and Cards buttons, and no Import image button is shown

#### Scenario: Hiding Diagram removes the Shapes group
- **WHEN** the current page of a local document hides the Diagram family in its Owner column
- **THEN** the palette shows six groups, from Base and Turf to Facilitation tools, and 29 tiles

#### Scenario: Hiding Presentation removes the Frame tile
- **WHEN** the current page of a local document hides the Presentation family in its Owner column
- **THEN** the palette shows 34 tiles, and the Legend button follows the Text tile

#### Scenario: Hiding unFIX closes the cards dialog
- **WHEN** the cards dialog is open and the user turns the unFIX switch of the Owner column off in the Tools dialog of the current page and closes the Tools dialog
- **THEN** the cards dialog is closed and no Cards button is shown

#### Scenario: The palette follows an undo of the tool set
- **WHEN** the user turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and presses undo once
- **THEN** the palette shows the Shapes group again

### Requirement: Hiding a family disarms its armed tool

The system SHALL disarm the armed creation tool when the tool set of the current page stops offering its family to the session — by a switch of the Tools dialog, an undo or a redo, a remote change or a switch of page (see "Switching the current page" in `pages`) — and SHALL then mark no tile as pressed. The family of a tool SHALL be the family of its tile: unFIX for a Base, a Turf, a Crew, a Forum, an avatar, a star, a lifecycle badge and a teaming option; Common for the Post-it and the Text; Diagram for the free shapes; Presentation for the Frame. Disarming SHALL change nothing in the document, the selection or the history. A tool of a family that stays offered SHALL stay armed. A gesture that is running SHALL NOT be cut by a remote change of the tool set: it ends as it would have.

#### Scenario: Hiding the family of the armed tool disarms it
- **WHEN** the user arms the rectangle tool, opens the Tools dialog of the current page, turns the Diagram switch of the Owner column off, closes the dialog and the page list, and clicks the empty board
- **THEN** no tile is pressed, no rectangle is created, and the history holds the one step of the switch

#### Scenario: Hiding another family keeps the tool armed
- **WHEN** the user arms the Post-it tool, turns the Diagram switch of the Owner column off in the Tools dialog of the current page, closes the dialog and the page list, and clicks the empty board
- **THEN** a Post-it is created at the click

#### Scenario: An undo that hides the family of the armed tool disarms it
- **WHEN** the user turns the Diagram switch of the Owner column off and on again in the Tools dialog of the current page, closes the dialog and the page list, arms the rectangle tool and presses undo once
- **THEN** no tile is pressed, the palette shows no Shapes group, and a click on the empty board creates nothing

#### Scenario: A tool of a hidden family cannot be armed
- **GIVEN** the current page hides the Diagram family in the column of the session
- **WHEN** the core is asked to arm the rectangle tool
- **THEN** no tool is armed

### Requirement: Hiding the Diagram family hides the connection handles

The system SHALL draw no connection handle (see `connectors`, "A selected element shows four connection handles") while the tool set of the current page does not offer the Diagram family to the session, and a press where a connection handle would be SHALL then act as a press on that place of the board without a handle. The end handles of a selected connector, the editing of the path and of the label of an existing connector, and the moving of a connector SHALL stay as they are.

#### Scenario: No connection handle without the Diagram family
- **WHEN** the current page of a local document hides the Diagram family in its Owner column and the user selects a rectangle alone
- **THEN** no connection handle is drawn, and the resize handles of the rectangle are drawn

#### Scenario: A drag from the place of a handle draws no connector
- **WHEN** the current page hides the Diagram family in its Owner column, a rectangle of 160 by 100 at (100, 100) is the only selected shape at 100 % zoom, and the user drags from (274, 150) to (500, 400)
- **THEN** the page holds no connector

#### Scenario: An existing connector stays editable without the Diagram family
- **WHEN** the current page holds a connector between two rectangles and hides the Diagram family in its Owner column, and the user selects the connector and drags its free end 100 pixels to the right
- **THEN** the two end handles of the connector were drawn and its end moved by 100 units

### Requirement: Existing elements stay editable whatever the tool set

The system SHALL keep every element of a page selectable and editable within the rights of the role whatever the tool set of the page: selecting, moving, resizing, turning, editing the text, the style toolbars and toolbars of a kind (`base-toolbar`, `shape-toolbar`), the context menu, copy, cut, paste, duplicate and delete SHALL act on an element of a hidden family as they do with the family offered, and a paste or a duplicate of an element of a hidden family SHALL create it. The tool set SHALL hide creation tools and SHALL NOT be enforced as a permission.

#### Scenario: A Crew bar stays editable with unFIX hidden
- **WHEN** the current page holds a Crew bar, hides the unFIX family in its Owner column, and the user double clicks the Crew bar, types "Payments" and clicks the empty board
- **THEN** the Crew bar holds "Payments"

#### Scenario: A rectangle of a hidden family is duplicated
- **WHEN** the current page holds a rectangle and hides the Diagram family in its Owner column, and the user selects the rectangle and presses Cmd+D on macOS or Ctrl+D elsewhere
- **THEN** the page holds two rectangles

### Requirement: A tablet's Post-it button follows the Common family

The system SHALL show the "Post-it" button of the touch toolbar of a tablet (see `touch-input`, "A tablet has a minimal touch toolbar") only while the tool set of the current page offers the Common family to the session; the "Edit text", "Undo" and "Redo" buttons SHALL stay whatever the tool set.

#### Scenario: The Post-it button goes with the Common family
- **GIVEN** a tablet page of a local document whose current page hides the Common family in its Owner column
- **WHEN** the board is shown
- **THEN** the touch toolbar holds the Edit text, Undo and Redo buttons and no Post-it button

### Requirement: A reader is offered no creation tool

A page joined to an online board as a reader, and a page in a view-only mode (the phone class), SHALL be offered no family whatever the tool set: no tile, no Import image button, no Presentation button, no connection handle and no touch toolbar. A reader today already has no Presentation button and no touch toolbar, and a phone no palette. A desktop reader SHALL keep the two buttons of the palette that create nothing for it, whatever the tool set of the current page and behaving as today: the Legend button, which for a reader selects and centers an existing legend and inserts none, and the Cards button, which opens the cards dialog to browse the cards and adds none (see `legend` and `unfix-cards`); its palette SHALL then hold the Facilitation tools group alone, with these two buttons and no tile. A phone SHALL keep showing no palette. The lost-connection read-only state of `online-client` is not a view-only mode for this rule: the session keeps its column while it reconnects. A reader SHALL still switch among its pages, zoom and pan as before, and the zoom cluster SHALL keep what it shows a reader today.

#### Scenario: A reader sees no creation tool
- **GIVEN** a signed-in owner on its board of one page offering every family, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board and the reader clicks a rectangle of the page
- **THEN** the reader's palette shows no tile and no Import image button, and the reader's page draws no connection handle

#### Scenario: A reader keeps the Legend and Cards buttons
- **GIVEN** a signed-in owner on its board of one page whose tool set hides the unFIX family in both columns, and a reader who joined with the reader link
- **WHEN** the reader's page shows the board
- **THEN** the reader's palette holds the Facilitation tools group alone with the Legend and Cards buttons, and a click on the Cards button opens the cards dialog

### Requirement: The laser pointer and the Hand tool do not follow the tool set

The system SHALL keep the laser pointer toggle and the Hand tool button of the zoom cluster (see `zoom-controls`) whatever the tool set of the current page, for every role that has them today.

#### Scenario: The laser pointer stays with every family hidden
- **WHEN** the current page of a local document hides the four families in its Owner column and the user presses the laser pointer toggle and moves the pointer over the board
- **THEN** the laser pointer mode is on and its trail is drawn
